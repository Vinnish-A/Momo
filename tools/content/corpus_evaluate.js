#!/usr/bin/env node
'use strict';
const path = require('node:path');
const L = require('./corpus_lib.js');
const DECISIONS = new Set(['meme', 'slang', 'literal', 'mention', 'ambiguous', 'unknown', 'abstain']);
const ratio = (n, d) => d ? n / d : null;
function counts(gold, predicted) {
  const g = new Set(gold), p = new Set(predicted);
  const tp = [...p].filter((x) => g.has(x)).length;
  return { tp, fp: p.size - tp, fn: g.size - tp };
}
function metrics({ tp, fp, fn }) {
  return { tp, fp, fn, precision: ratio(tp, tp + fp), recall: ratio(tp, tp + fn), f1: ratio(2 * tp, 2 * tp + fp + fn) };
}
function score(samples, predictions, knownIds) {
  const byId = new Map();
  for (const p of predictions) {
    if (!p || typeof p.id !== 'string' || byId.has(p.id)) throw new Error(`Invalid or duplicate prediction ID ${p?.id}`);
    if (!DECISIONS.has(p.decision) || !Array.isArray(p.entity_ids) || p.entity_ids.some((id) => typeof id !== 'string' || (knownIds && !knownIds.has(id))) || new Set(p.entity_ids).size !== p.entity_ids.length) throw new Error(`${p.id}: invalid prediction`);
    if (p.decision === 'abstain' && (p.entity_ids.length || (p.annotations !== undefined && (!Array.isArray(p.annotations) || p.annotations.length)))) throw new Error(`${p.id}: abstention requires empty entities and annotations`);
    byId.set(p.id, p);
  }
  const expectedIds = new Set(samples.map((s) => s.id));
  for (const id of byId.keys()) if (!expectedIds.has(id)) throw new Error(`Unknown evaluation sample ${id}`);
  const missing = samples.filter((s) => !byId.has(s.id)).map((s) => s.id);
  if (missing.length) throw new Error(`Missing ${missing.length} predictions; use decision=abstain and entity_ids=[] for explicit abstention`);
  const total = { tp: 0, fp: 0, fn: 0 }, spans = { tp: 0, fp: 0, fn: 0 }, perTask = {};
  let decisionCorrect = 0, exactEntities = 0, abstentions = 0, literalCount = 0, falseMeme = 0, spanSamples = 0;
  const confusion = {};
  for (const s of samples) {
    const p = byId.get(s.id), hit = counts(s.expected.entity_ids, p.entity_ids);
    for (const k of Object.keys(total)) total[k] += hit[k];
    const decisionHit = p.decision === s.expected.decision;
    decisionCorrect += Number(decisionHit); exactEntities += Number(!hit.fp && !hit.fn);
    abstentions += Number(p.decision === 'abstain');
    const cell = `${s.expected.decision}->${p.decision}`; confusion[cell] = (confusion[cell] || 0) + 1;
    if (['literal', 'slang', 'mention'].includes(s.expected.decision)) { literalCount++; falseMeme += Number(p.decision === 'meme'); }
    const task = perTask[s.expected.task] ||= { samples: 0, decision_correct: 0, tp: 0, fp: 0, fn: 0 };
    task.samples++; task.decision_correct += Number(decisionHit);
    for (const k of Object.keys(total)) task[k] += hit[k];
    if (p.annotations !== undefined) {
      if (!Array.isArray(p.annotations)) throw new Error(`${p.id}: annotations must be an array`);
      const schema = L.json('corpus/schema/records.schema.json');
      for (const a of p.annotations) {
        if (L.schemaErrors(a, { $ref: '#/$defs/annotation' }, schema).length || a.span[0] >= a.span[1] || a.span[1] > L.cp(s.text).length || L.cp(s.text).slice(...a.span).join('') !== a.text || (knownIds && a.entity_ids.some((id) => !knownIds.has(id)))) throw new Error(`${p.id}: invalid annotation span or entity`);
      }
      const keys = (rows) => rows.flatMap((a) => a.entity_ids.flatMap((id) => a.usage.map((usage) => `${a.span.join(':')}|${id}|${usage}`)));
      const sh = counts(keys(s.annotations), keys(p.annotations));
      for (const k of Object.keys(spans)) spans[k] += sh[k];
      spanSamples++;
    }
  }
  return { samples: samples.length, predictions: predictions.length,
    entity_micro: metrics(total), exact_entity_accuracy: ratio(exactEntities, samples.length),
    decision_accuracy: ratio(decisionCorrect, samples.length), abstentions, abstention_rate: ratio(abstentions, samples.length),
    non_meme_cases: literalCount, false_meme_decisions: falseMeme, false_meme_rate: ratio(falseMeme, literalCount),
    annotation_evaluation: { samples: spanSamples, coverage: ratio(spanSamples, samples.length),
      span_entity_usage_micro: spanSamples ? metrics(spans) : null },
    by_task: Object.fromEntries(Object.entries(perTask).map(([name, t]) => [name, { samples: t.samples, decision_accuracy: ratio(t.decision_correct, t.samples), entity_micro: metrics(t) }])),
    decision_confusion: confusion,
    notes: 'Entity IDs and final use decisions are scored separately. Span scoring requires an explicit annotations field and reports coverage. A zero denominator is null.' };
}
function main(args = process.argv.slice(2)) {
  const c = L.loadCorpus();
  if (args.length === 1 && args[0] === '--inputs') {
    const target = path.join(c.manifest.exports.directory, 'eval/inputs.jsonl');
    L.write(target, L.lines(c.evaluation.map((s) => ({ id: s.id, text: s.text, context: s.context }))));
    console.log(JSON.stringify({ samples: c.evaluation.length, output: target, gold_labels_exported: false }));
  } else if (args.length === 2 && args[0] === '--score') {
    console.log(JSON.stringify(score(c.evaluation, L.jsonl(args[1]), new Set([...c.entries, ...c.templates, ...c.patterns].map((e) => e.id))), null, 2));
  } else throw new Error('Usage: corpus_evaluate.js --inputs | --score PREDICTIONS.jsonl');
}
if (require.main === module) { try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; } }
module.exports = { score, main };
