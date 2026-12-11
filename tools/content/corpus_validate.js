#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const L = require('./corpus_lib.js');

function validate(c) {
  const schema = JSON.parse(fs.readFileSync(path.join(c.root, 'corpus/schema/records.schema.json'), 'utf8'));
  const errors = [], warnings = [];
  const fail = (message) => errors.push(message);
  const schemaCheck = (items, kind) => items.forEach((item, i) => errors.push(...L.schemaErrors(item, { $ref: `#/$defs/${kind}` }, schema, `${kind}[${i}]:${item?.id || '?'}`)));
  schemaCheck(c.entries, 'entry'); schemaCheck(c.templates, 'template'); schemaCheck(c.patterns, 'pattern');
  schemaCheck(c.imports, 'source_item'); schemaCheck(c.sources, 'source'); schemaCheck(c.relations, 'relation');
  schemaCheck(c.examples.concat(c.evaluation), 'sample');
  errors.push(...L.schemaErrors(c.lexicon, { $ref: '#/$defs/lexicon' }, schema, 'lexicon'));
  // Do not run semantic checks on structurally invalid inputs.
  if (errors.length) return { ok: false, errors, warnings, counts: {} };
  function index(items, label) {
    const map = new Map();
    for (const item of items) { if (map.has(item.id)) fail(`${label}: duplicate id ${item.id}`); map.set(item.id, item); }
    return map;
  }
  const entities = index([...c.entries, ...c.templates, ...c.patterns], 'entity');
  const entryIds = new Set(c.entries.map((e) => e.id));
  const sources = index(c.sources, 'source');
  index(c.imports, 'import'); index(c.relations, 'relation');
  const importsBySource = new Map(c.imports.map((i) => [`${i.source_id}:${i.item_id}`, i]));
  const sourceItems = new Set(importsBySource.keys());
  if (sourceItems.size !== c.imports.length) fail('source_id/item_id must be unique');
  const known = (id, at) => { if (!entities.has(id)) fail(`${at}: missing entity ${id}`); };
  function sourceRef(ref, at) {
    if (!sources.has(ref.source_id)) fail(`${at}: missing source ${ref.source_id}`);
    if (ref.item_id && !sourceItems.has(`${ref.source_id}:${ref.item_id}`)) fail(`${at}: missing source item ${ref.source_id}:${ref.item_id}`);
  }
  for (const e of entities.values()) for (const ref of e.source_refs) sourceRef(ref, e.id);
  for (const source of c.sources) {
    if (source.path && source.sha256) {
      const bytes = fs.readFileSync(path.join(c.root, source.path));
      if (L.hash(bytes) !== source.sha256) fail(`${source.id}: source snapshot hash differs`);
    }
    if (source.verification === 'verified' && !source.url) fail(`${source.id}: verified provenance requires an evidence URL`);
  }
  const linked = new Set(), mapped = new Set();
  for (const item of c.imports) {
    if (!sources.has(item.source_id)) fail(`${item.id}: unknown source`);
    for (const mapping of item.mappings || []) { known(mapping.entity_id, item.id); mapped.add(mapping.entity_id); }
    for (const id of [...(item.templates || []), ...(item.patterns || [])]) {
      known(id, item.id); linked.add(id);
      if (entities.has(id) && !entities.get(id).source_refs.some((r) => r.source_id === item.source_id && r.item_id === item.item_id)) fail(`${item.id}: ${id} lacks a matching reverse source reference`);
    }
    for (const id of item.templates || []) if (!c.templates.some((t) => t.id === id)) fail(`${item.id}: ${id} is not a template`);
    for (const id of item.patterns || []) if (!c.patterns.some((p) => p.id === id)) fail(`${item.id}: ${id} is not a pattern`);
    if (item.source_id === 'copypasta_60' && !(item.templates.length + item.patterns.length)) fail(`${item.id}: source item has no representation`);
  }
  for (const [source, count] of Object.entries(c.manifest.expected_imports)) {
    const items = c.imports.filter((i) => i.source_id === source);
    if (items.length !== count) fail(`${source}: expected ${count} source records, got ${items.length}`);
  }
  for (let i = 1; i <= 60; i++) if (!sourceItems.has(`copypasta_60:D${String(i).padStart(2, '0')}`)) fail(`missing D${i}`);
  for (let i = 1; i <= 600; i++) if (!sourceItems.has(`gemini_604:${String(i).padStart(3, '0')}`)) fail(`missing Gemini ${i}`);
  for (const id of ['core_sifeng', 'core_gunmu', 'core_leiting', 'core_shunen']) if (!sourceItems.has(`gemini_604:${id}`)) fail(`missing Gemini ${id}`);
  if (c.manifest.policy.span_unit !== 'unicode_code_point' || c.manifest.policy.span_interval !== 'half_open' || c.manifest.policy.eval_in_exports !== false || c.manifest.policy.template_max_input_code_points !== 8192) fail('manifest policy differs from the implemented corpus contract');
  const lexiconIds = new Set();
  for (const rule of c.lexicon.rules) {
    if (lexiconIds.has(rule.id)) fail(`duplicate lexicon rule ${rule.id}`);
    lexiconIds.add(rule.id);
    for (const id of rule.entity_ids) known(id, rule.id);
    if (!sources.has(rule.source_id)) fail(`${rule.id}: unknown lexicon source`);
    if (rule.from === rule.to) fail(`${rule.id}: transformation has no effect`);
  }
  if (!sources.has(c.lexicon.pinyin_source_id) || sources.get(c.lexicon.pinyin_source_id).path !== c.lexicon.pinyin_source) fail('lexicon pinyin source path does not match source metadata');
  for (const e of c.entries) {
    if (e.runtime && e.runtime.id !== e.id) fail(`${e.id}: runtime id differs`);
    if (!e.runtime && !mapped.has(e.id)) fail(`${e.id}: imported entity is not referenced by any source mapping`);
  }
  for (const t of [...c.templates, ...c.patterns]) {
    if (!linked.has(t.id)) fail(`${t.id}: orphan template/pattern`);
    for (const ref of t.source_refs) {
      if (ref.source_id === 'copypasta_60' && ref.item_id) {
        const item = importsBySource.get(`${ref.source_id}:${ref.item_id}`);
        if (item && ![...(item.templates || []), ...(item.patterns || [])].includes(t.id)) fail(`${t.id}: source item ${ref.item_id} does not link back`);
      }
    }
    for (const id of t.linked_memes) if (!entryIds.has(id)) fail(`${t.id}: linked meme ${id} is not an entry`);
    if (!t.skeleton) continue;
    const used = new Set(); let previousSlot = false, literalLength = 0;
    for (const part of t.skeleton.filter((p) => p.slot || L.folded(p.literal))) {
      if (part.slot) {
        if (previousSlot) fail(`${t.id}: adjacent slots have no boundary`);
        if (!t.slots[part.slot]) fail(`${t.id}: undeclared slot ${part.slot}`);
        used.add(part.slot); previousSlot = true;
      } else { literalLength += L.cp(L.folded(part.literal)).length; previousSlot = false; }
    }
    if (!literalLength) fail(`${t.id}: skeleton has no fixed text`);
    for (const [slot, bounds] of Object.entries(t.slots)) {
      if (!used.has(slot)) fail(`${t.id}: unused slot ${slot}`);
      if (bounds.min_chars > bounds.max_chars) fail(`${t.id}: inverted slot bounds ${slot}`);
    }
    try {
      const pattern = L.templatePattern(t);
      if (new RegExp(pattern, 'u').test('')) fail(`${t.id}: template matches empty input`);
      for (const text of t.examples) if (!L.matchTemplate(t, text)) fail(`${t.id}: positive example does not fit its skeleton: ${text}`);
      for (const text of t.negative_examples) if (L.matchTemplate(t, text)) {
        if (!t.context_required) fail(`${t.id}: negative also fits an unconditional skeleton: ${text}`);
        else warnings.push(`${t.id}: lexical overlap with negative requires context`);
      }
    } catch (e) { fail(`${t.id}: ${e.message}`); }
  }
  const relations = new Set(), descendants = new Map();
  for (const r of c.relations) {
    known(r.from, r.id); known(r.to, r.id);
    if (r.from === r.to) fail(`${r.id}: self relation`);
    for (const ref of r.source_refs) sourceRef(ref, r.id);
    const symmetric = ['related_to', 'confusable_with', 'same_origin'].includes(r.type);
    if (symmetric && r.from > r.to) fail(`${r.id}: symmetric endpoints must be sorted`);
    const key = `${r.from}|${r.type}|${r.to}`;
    if (relations.has(key)) fail(`${r.id}: duplicate relation`); relations.add(key);
    if (['derived_from', 'variant_of'].includes(r.type)) {
      if (!descendants.has(r.from)) descendants.set(r.from, []);
      descendants.get(r.from).push(r.to);
    }
  }
  const visiting = new Set(), visited = new Set();
  function visit(id) {
    if (visiting.has(id)) { fail(`derivation cycle at ${id}`); return; }
    if (visited.has(id)) return;
    visiting.add(id); for (const next of descendants.get(id) || []) visit(next); visiting.delete(id); visited.add(id);
  }
  for (const id of descendants.keys()) visit(id);

  const samples = c.examples.concat(L.catalogSamples(c), c.evaluation);
  schemaCheck(L.catalogSamples(c), 'sample');
  const sampleIds = index(samples, 'sample'), groups = new Map(), texts = new Map();
  for (const s of samples) {
    if (!sources.has(s.origin.source_id)) fail(`${s.id}: unknown origin source`);
    for (const id of s.expected.entity_ids) known(id, s.id);
    const chars = L.cp(s.text);
    for (const a of s.annotations) {
      if (a.span[0] >= a.span[1] || a.span[1] > chars.length || chars.slice(...a.span).join('') !== a.text) fail(`${s.id}: invalid original-text span ${a.span}`);
      for (const id of a.entity_ids) known(id, s.id);
    }
    if (groups.has(s.group_id) && groups.get(s.group_id) !== s.split) fail(`${s.id}: group crosses splits ${s.group_id}`);
    groups.set(s.group_id, s.split);
    const key = L.inputKey(s), prev = texts.get(key);
    if (prev && prev.split !== s.split && (['dev', 'test'].includes(prev.split) || ['dev', 'test'].includes(s.split))) fail(`${s.id}: evaluation input exposed by ${prev.id}`);
    texts.set(key, s);
    if (s.origin.parent_id) {
      const parent = sampleIds.get(s.origin.parent_id);
      if (!parent) fail(`${s.id}: missing synthetic parent ${s.origin.parent_id}`);
      else if (parent.split !== s.split || parent.group_id !== s.group_id) fail(`${s.id}: synthetic lineage crosses split/group`);
    }
    if (['synthetic', 'llm'].includes(s.origin.type)) {
      for (const key of ['parent_id', 'generator', 'seed']) if (s.origin[key] === undefined) fail(`${s.id}: generated origin needs ${key}`);
      if (s.origin.type === 'synthetic' && !s.origin.transforms?.length) fail(`${s.id}: synthetic origin needs transforms`);
      if (s.origin.type === 'llm') for (const key of ['generated_by', 'job_id']) if (!s.origin[key]) fail(`${s.id}: llm origin needs ${key}`);
      if (s.review.status === 'reviewed' && s.review.reviewer === (s.origin.generated_by || s.origin.generator)) fail(`${s.id}: generator cannot independently review its own sample`);
    }
  }
  const lineageDone = new Set();
  for (const sample of samples) {
    const chain = new Set(); let current = sample;
    while (current && !lineageDone.has(current.id)) {
      if (chain.has(current.id)) { fail(`${sample.id}: cyclic sample lineage`); break; }
      chain.add(current.id); current = sampleIds.get(current.origin.parent_id);
    }
    for (const id of chain) lineageDone.add(id);
  }
  for (const s of c.evaluation) {
    if (!['dev', 'test'].includes(s.split)) fail(`${s.id}: evaluation record is not held out`);
    if (s.review.status !== 'reviewed') fail(`${s.id}: evaluation record needs review`);
    if (s.origin.type === 'legacy') fail(`${s.id}: exposed legacy sample is not independent evaluation`);
  }
  const legacyEntries = c.entries.filter((e) => e.runtime);
  const runtime = L.legacyRuntime(c);
  if (L.hash(runtime) !== c.legacy.files.memes.sha256) fail('legacy projection differs from the frozen runtime snapshot');
  if (legacyEntries.length !== c.legacy.counts.entries) fail('legacy entry count differs');
  if (c.examples.filter((s) => s.origin.type === 'legacy').length !== c.legacy.counts.samples) fail('legacy sample count differs');
  for (const [key, spec] of Object.entries(c.legacy.files)) {
    const bytes = fs.readFileSync(path.join(c.root, spec.path));
    if (L.hash(bytes) !== spec.sha256) fail(`runtime drift in ${spec.path}; run python3 tools/content/corpus_import_legacy.py --sync for admin additions`);
    const snapshot = key === 'negatives' ? 'corpus/legacy-negatives.json' : key === 'tests' ? 'corpus/legacy-tests.json' : null;
    if (snapshot && L.hash(fs.readFileSync(path.join(c.root, snapshot))) !== spec.sha256) fail(`${snapshot}: snapshot differs`);
  }
  return { ok: errors.length === 0, errors, warnings,
    counts: { entries: c.entries.length, legacy_entries: legacyEntries.length,
      imported_entries: c.entries.length - legacyEntries.length, templates: c.templates.length,
      patterns: c.patterns.length, source_items: c.imports.length, relations: c.relations.length,
      legacy_examples: c.examples.filter((s) => s.origin.type === 'legacy').length,
      catalog_examples: L.catalogSamples(c).length, evaluation: c.evaluation.length,
      legacy_negatives: c.negatives.length, sources: c.sources.length } };
}

if (require.main === module) {
  try {
    const report = validate(L.loadCorpus());
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.ok ? 0 : 1;
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
module.exports = { validate };
