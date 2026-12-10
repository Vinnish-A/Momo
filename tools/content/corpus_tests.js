#!/usr/bin/env node
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('./corpus_lib.js');
const { validate } = require('./corpus_validate.js');
const { compile } = require('./corpus_build.js');
const { generate } = require('./corpus_synthetic.js');
const { makeJobs, ingest, review } = require('./corpus_llm.js');
const { score } = require('./corpus_evaluate.js');
const base = L.loadCorpus();
const clone = () => structuredClone(base);
const template = (skeleton, slots = {}) => ({ id: 'fixture', skeleton, slots, context_required: true });
function invalid(change, fragment) {
  const c = clone(); change(c);
  const result = validate(c);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((x) => x.includes(fragment)), result.errors.join('\n'));
}

test('complete corpus, exact frozen runtime and admin newline mode', () => {
  const report = validate(base);
  assert.equal(report.ok, true, report.errors.join('\n'));
  assert.equal(report.counts.legacy_entries, 2131);
  assert.equal(base.imports.filter((i) => i.source_id === 'gemini_604').length, 604);
  assert.equal(base.imports.filter((i) => i.source_id === 'copypasta_60').length, 60);
  const runtime = L.legacyRuntime(base);
  assert.equal(runtime, L.read('v5/site/data/memes.json'));
  const c = clone(); c.legacy.serialization.trailing_newline = false;
  assert.equal(L.legacyRuntime(c), runtime.replace(/\n$/u, ''));
});
test('exports reproduce deterministically and exclude evaluation', () => {
  const a = compile(base), b = compile(base);
  assert.deepEqual(a, b);
  const rows = a.get('training/examples.jsonl').trim().split('\n').map(JSON.parse);
  const evaluation = new Set(base.evaluation.map(L.inputKey));
  assert.ok(rows.length > 0);
  assert.ok(rows.every((s) => s.split === 'train' && s.review.status === 'reviewed' && !evaluation.has(L.inputKey(s))));
  assert.equal(JSON.parse(a.get('build-report.json')).evaluation_records_exported, 0);
});
test('rejected templates leave knowledge, candidate index, graph and training exports', () => {
  const c = clone(), id = c.templates[0].id;
  c.templates[0].review.status = 'rejected';
  const out = compile(c);
  assert.ok(!out.get('agent/knowledge.jsonl').trim().split('\n').map(JSON.parse).some((x) => x.id === id));
  assert.ok(!JSON.parse(out.get('local/template-index.json')).templates.some((x) => x.id === id));
  assert.ok(!JSON.parse(out.get('agent/relations.json')).some((x) => x.from === id || x.to === id));
  assert.ok(!out.get('training/examples.jsonl').trim().split('\n').map(JSON.parse).some((x) => x.group_id === `catalog:${id}`));
});
test('Unicode normalization maps back to exact original code-point spans', () => {
  const t = template([{ literal: '你好' }, { slot: 'value' }, { literal: '结束' }], { value: { min_chars: 1, max_chars: 20 } });
  const raw = '🧑‍💻 你　好，ＡＢＣ结束！';
  const hit = L.matchTemplate(t, raw);
  assert.equal(hit.text, '你　好，ＡＢＣ结束');
  assert.equal(L.cp(raw).slice(...hit.span).join(''), hit.text);
  assert.equal(hit.slots_normalized.value, 'abc');
  for (const raw of ['ΟΣ', 'ＡＢＣ', 'e\u0301', '👩‍💻甲', '①']) assert.equal(L.folded(raw), L.foldedMap(raw).text);
});
test('slot boundaries, repeated names and terminal values', () => {
  const t = template([{ literal: '开始' }, { slot: 'thing' }, { literal: '还是' }, { slot: 'thing' }], { thing: { min_chars: 1, max_chars: 12 } });
  assert.ok(L.matchTemplate(t, '开始西瓜还是西瓜'));
  assert.equal(L.matchTemplate(t, '开始西瓜还是南瓜'), null);
  const terminal = template([{ literal: '我选择' }, { slot: 'value' }], { value: { min_chars: 1, max_chars: 12 } });
  assert.equal(L.matchTemplate(terminal, '我选择红苹果').slots_normalized.value, '红苹果');
  const kira = base.templates.find((t) => t.id === 'tpl_kira_introduction');
  assert.equal(L.matchTemplate(kira, kira.examples[0]).slots_normalized.identity, '闹钟3');
  invalid((c) => { c.templates[0].skeleton = [{ literal: '起' }, { slot: 'a' }, { literal: '，' }, { slot: 'b' }]; c.templates[0].slots = { a: { min_chars: 1, max_chars: 4 }, b: { min_chars: 1, max_chars: 4 } }; }, 'adjacent slots');
});
test('cross references and source reverse mappings reject drift', () => {
  invalid((c) => { c.templates[0].linked_memes.push('missing_entity'); }, 'missing_entity');
  invalid((c) => { const a = c.imports.find((i) => i.item_id === 'D01'); const b = c.imports.find((i) => i.item_id === 'D02'); [a.templates[0], b.templates[0]] = [b.templates[0], a.templates[0]]; }, 'reverse source reference');
});
test('evaluation leakage, invalid spans and split-crossing groups are rejected', () => {
  invalid((c) => { c.evaluation[0].annotations[0].span[0]++; }, 'invalid original-text span');
  invalid((c) => { c.examples.push({ ...structuredClone(c.evaluation[0]), id: 'leak_fixture', split: 'train', group_id: 'leak-fixture' }); }, 'evaluation input exposed');
  invalid((c) => { c.evaluation[0].group_id = c.examples[0].group_id; }, 'group crosses splits');
});
test('generated samples need complete, acyclic lineage', () => {
  invalid((c) => { c.examples[0].origin = { type: 'synthetic', source_id: 'editorial_v1' }; }, 'generated origin needs');
  invalid((c) => { c.examples[0].origin.parent_id = c.examples[0].id; }, 'cyclic sample lineage');
});
test('mechanical variants have reproducible IDs, pending review and no stale spans', () => {
  const recipe = L.json('corpus/synthetic/recipes.json'), rows = generate(base, recipe);
  assert.deepEqual(rows, generate(base, recipe));
  assert.ok(rows.length > 0);
  assert.ok(rows.every((s) => s.review.status === 'pending' && s.split === 'train' && !s.annotations.length));
  assert.ok(rows.some((s) => s.origin.transforms.includes('lexicon:shuodedaoli_pinyin')));
  const c = clone(), target = rows.find((s) => s.origin.transforms[0].startsWith('lexicon:'));
  c.evaluation.push({ ...target, id: 'heldout_collision', split: 'test' });
  assert.ok(!generate(c, recipe).some((s) => L.inputKey(s) === L.inputKey(target)));
});
test('offline LLM jobs retain negative concepts and intake requires independent review', () => {
  const jobs = makeJobs(base, { limit: 500 });
  assert.ok(jobs.every((j) => !base.evaluation.some((e) => e.id === j.parent_id)));
  const negative = jobs.find((j) => j.parent.expected.entity_ids.length === 0);
  assert.ok(negative.concepts.length);
  const job = jobs[0], proposal = { text: '雷霆嘎巴，这张练习纸又开始绕圈了。', context: [], annotations: [], expected: { entity_ids: ['leiting'], decision: 'meme', task: 'fixture-generation' } };
  const rows = ingest(base, [job], [{ job_id: job.job_id, candidates: [proposal] }], 'generator_fixture');
  assert.equal(rows[0].review.status, 'pending');
  const decisions = [{ candidate_id: rows[0].id, decision: 'accept', notes: 'fixture independent check' }];
  assert.throws(() => review(base, rows, decisions, 'generator_fixture'), /must differ/u);
  assert.equal(review(base, rows, decisions, 'reviewer_fixture')[0].review.status, 'reviewed');
  assert.throws(() => ingest(base, [job], [{ job_id: job.job_id, candidates: [{ ...proposal, text: base.evaluation[0].text, context: base.evaluation[0].context }] }], 'generator_fixture'), /overlaps evaluation/u);
});
test('evaluator scores distinct decisions, entities, abstention and optional span coverage', () => {
  const samples = [
    { id: 'fixture_a', text: '甲', expected: { entity_ids: ['leiting'], decision: 'meme', task: 'fixture' }, annotations: [{ span: [0, 1], text: '甲', entity_ids: ['leiting'], usage: ['meme'] }] },
    { id: 'fixture_b', text: '乙', expected: { entity_ids: [], decision: 'literal', task: 'fixture' }, annotations: [] },
  ];
  const predictions = [{ id: 'fixture_a', entity_ids: ['leiting'], decision: 'meme', annotations: samples[0].annotations }, { id: 'fixture_b', entity_ids: [], decision: 'abstain' }];
  const result = score(samples, predictions, new Set(['leiting']));
  assert.equal(result.entity_micro.f1, 1);
  assert.equal(result.decision_accuracy, 0.5);
  assert.equal(result.abstention_rate, 0.5);
  assert.equal(result.annotation_evaluation.coverage, 0.5);
  assert.throws(() => score(samples, predictions.slice(0, 1)), /Missing/u);
  assert.throws(() => score(samples, [{ ...predictions[0], decision: 'abstain' }, predictions[1]]), /empty entities/u);
  assert.equal(score([samples[1]], [{ id: 'fixture_b', entity_ids: [], decision: 'literal' }]).entity_micro.f1, null);
});
