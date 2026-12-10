#!/usr/bin/env node
'use strict';
// Offline job preparation and reviewed-result intake. No model or network is called here.
const path = require('node:path');
const L = require('./corpus_lib.js');

function parents(c) {
  return new Map([...c.examples, ...L.catalogSamples(c)]
    .filter((s) => s.split === 'train' && s.review.status === 'reviewed').map((s) => [s.id, s]));
}
function makeJobs(c, { seed = 20261210, limit = 100, max_outputs = 4 } = {}) {
  if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(max_outputs) || max_outputs < 1 || max_outputs > 20) throw new Error('Invalid job limits');
  const entities = new Map([...c.entries, ...c.templates, ...c.patterns].map((e) => [e.id, e]));
  return [...parents(c).values()].slice(0, limit).map((parent) => ({
    job_id: `llm_${L.hash(`${c.manifest.version}:${seed}:${JSON.stringify(parent)}`).slice(0, 24)}`,
    parent_id: parent.id, seed, max_outputs,
    instruction: '基于 parent 编写自然的新表达、语境对照或困难反例。保持目标概念范围；逐条判断实际用法，不照抄父标签。引用、字面表达和有歧义用法分别标注。原文 span 为 Unicode 码点半开区间。返回 {job_id,candidates:[{text,context,annotations,expected}]}；每条 expected 含 entity_ids、decision、task。不要编造出处。',
    parent: { text: parent.text, context: parent.context, expected: parent.expected },
    concepts: [...new Set([...parent.expected.entity_ids, ...parent.annotations.flatMap((a) => a.entity_ids),
      ...(parent.group_id.startsWith('catalog:') ? [parent.group_id.slice('catalog:'.length)] : [])])].map((id) => {
      const e = entities.get(id);
      if (!e) throw new Error(`Unknown parent entity ${id}`);
      return { id, name: e.canonical || e.name, kind: e.kind || (e.skeleton ? 'template' : 'pattern'),
        definition: e.definition, skeleton: e.skeleton, slots: e.slots, anchors: e.anchors,
        features: e.features, context_required: e.context_required };
    }),
  }));
}
function checkCandidate(c, row) {
  const schema = L.json('corpus/schema/records.schema.json');
  const errors = L.schemaErrors(row, { $ref: '#/$defs/sample' }, schema, row.id);
  if (errors.length) throw new Error(errors.join('\n'));
  for (const key of ['parent_id', 'generator', 'seed']) if (row.origin[key] === undefined) throw new Error(`${row.id}: generated origin needs ${key}`);
  if (row.origin.type === 'llm') for (const key of ['generated_by', 'job_id']) if (!row.origin[key]) throw new Error(`${row.id}: llm origin needs ${key}`);
  if (row.origin.type === 'synthetic' && !row.origin.transforms?.length) throw new Error(`${row.id}: synthetic origin needs transforms`);
  if (!c.sources.some((s) => s.id === row.origin.source_id)) throw new Error(`${row.id}: unknown origin source`);
  const ids = new Set([...c.entries, ...c.templates, ...c.patterns].map((e) => e.id));
  for (const id of [...row.expected.entity_ids, ...row.annotations.flatMap((a) => a.entity_ids)]) if (!ids.has(id)) throw new Error(`${row.id}: unknown entity ${id}`);
  const chars = L.cp(row.text);
  for (const a of row.annotations) if (a.span[0] >= a.span[1] || a.span[1] > chars.length || chars.slice(...a.span).join('') !== a.text) throw new Error(`${row.id}: invalid original-text span`);
  const parent = parents(c).get(row.origin.parent_id);
  if (!parent || parent.group_id !== row.group_id || row.split !== 'train') throw new Error(`${row.id}: invalid train lineage`);
  const heldOut = new Set(c.evaluation.map(L.inputKey));
  if (heldOut.has(L.inputKey(row))) throw new Error(`${row.id}: candidate overlaps evaluation input`);
}
function ingest(c, jobs, responses, generatedBy) {
  if (!generatedBy?.trim()) throw new Error('Provide a generator identity');
  const byId = new Map(jobs.map((j) => [j.job_id, j]));
  if (byId.size !== jobs.length) throw new Error('Duplicate job IDs');
  const sourceParents = parents(c), seenJobs = new Set(), seenText = new Set(), rows = [];
  for (const response of responses) {
    const job = byId.get(response.job_id), parent = job && sourceParents.get(job.parent_id);
    if (!job || !parent || seenJobs.has(job.job_id)) throw new Error(`Unknown, stale or repeated job ${response.job_id}`);
    if (JSON.stringify(job.parent) !== JSON.stringify({ text: parent.text, context: parent.context, expected: parent.expected })) throw new Error(`${job.job_id}: parent changed; rebuild jobs`);
    seenJobs.add(job.job_id);
    if (!Array.isArray(response.candidates) || !response.candidates.length || response.candidates.length > job.max_outputs) throw new Error(`${job.job_id}: invalid candidate count`);
    for (const proposal of response.candidates) {
      const identity = L.hash(`${job.job_id}:${JSON.stringify(proposal)}`).slice(0, 24);
      const row = { id: `llm_sample_${identity}`, ...proposal, group_id: parent.group_id, split: parent.split,
        origin: { type: 'llm', source_id: 'editorial_v1', parent_id: parent.id, job_id: job.job_id,
          generated_by: generatedBy, generator: generatedBy, seed: job.seed },
        review: { status: 'pending', reviewer: 'unassigned', notes: '生成候选，待独立复核语义、上下文与原文跨度。' } };
      // Only the four content fields belong to a model response; identity and lineage are assigned here.
      if (Object.keys(proposal).some((k) => !['text', 'context', 'annotations', 'expected'].includes(k))) throw new Error(`${job.job_id}: unexpected proposal property`);
      checkCandidate(c, row);
      const key = L.inputKey(row);
      if (seenText.has(key)) throw new Error(`${job.job_id}: duplicate candidate input`);
      seenText.add(key); rows.push(row);
    }
  }
  return rows;
}
function review(c, candidates, decisions, reviewer) {
  if (!reviewer?.trim()) throw new Error('Provide a reviewer identity');
  const byId = new Map(decisions.map((d) => [d.candidate_id, d]));
  if (byId.size !== decisions.length || byId.size !== candidates.length || new Set(candidates.map((x) => x.id)).size !== candidates.length) throw new Error('Review needs exactly one decision per candidate');
  return candidates.map((row) => {
    checkCandidate(c, row);
    if (!['llm', 'synthetic'].includes(row.origin.type) || row.review.status !== 'pending') throw new Error(`${row.id}: expected a pending generated candidate`);
    if (reviewer === (row.origin.generated_by || row.origin.generator)) throw new Error(`${row.id}: generator and reviewer must differ`);
    const d = byId.get(row.id);
    if (!d || !['accept', 'reject'].includes(d.decision) || !d.notes?.trim()) throw new Error(`${row.id}: invalid review decision`);
    return { ...row, review: { status: d.decision === 'accept' ? 'reviewed' : 'rejected', reviewer, notes: d.notes } };
  });
}
function main(args = process.argv.slice(2)) {
  const c = L.loadCorpus(), dir = path.join(c.manifest.exports.directory, 'llm');
  let rows, target;
  if (args[0] === 'jobs' && args.length <= 2) {
    rows = makeJobs(c, { limit: args[1] === undefined ? 100 : Number(args[1]) }); target = path.join(dir, 'jobs.jsonl');
  } else if (args[0] === 'ingest' && args.length === 4) {
    rows = ingest(c, L.jsonl(args[1]), L.jsonl(args[2]), args[3]); target = path.join(dir, 'pending.jsonl');
  } else if (args[0] === 'review' && args.length === 4) {
    rows = review(c, L.jsonl(args[1]), L.jsonl(args[2]), args[3]); target = path.join(dir, 'reviewed.jsonl');
  } else throw new Error('Usage: corpus_llm.js jobs [limit] | ingest JOBS RESPONSES GENERATOR | review CANDIDATES DECISIONS REVIEWER');
  L.write(target, L.lines(rows));
  console.log(JSON.stringify({ operation: args[0], records: rows.length, output: target, model_calls: 0 }));
}
if (require.main === module) { try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; } }
module.exports = { makeJobs, checkCandidate, ingest, review, main };
