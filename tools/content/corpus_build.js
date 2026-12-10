#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const L = require('./corpus_lib.js');
const { validate } = require('./corpus_validate.js');

function compile(c) {
  const report = validate(c);
  if (!report.ok) throw new Error(report.errors.join('\n'));
  const sourceById = new Map(c.sources.map((s) => [s.id, s]));
  const provenance = (refs) => refs.map((ref) => ({ ...ref, verification: sourceById.get(ref.source_id).verification }));
  const importedFor = new Map();
  for (const item of c.imports.filter((item) => item.review.status === 'reviewed')) for (const mapping of item.mappings || []) {
    if (!importedFor.has(mapping.entity_id)) importedFor.set(mapping.entity_id, []);
    importedFor.get(mapping.entity_id).push({ source_id: item.source_id, item_id: item.item_id, relation: mapping.relation,
      verification: sourceById.get(item.source_id).verification, review_status: item.review.status });
  }
  const acceptedEntries = c.entries.filter((e) => ['reviewed', 'inherited'].includes(e.review.status));
  const acceptedTemplates = c.templates.filter((e) => e.review.status === 'reviewed');
  const acceptedPatterns = c.patterns.filter((e) => e.review.status === 'reviewed');
  const acceptedIds = new Set([...acceptedEntries, ...acceptedTemplates, ...acceptedPatterns].map((e) => e.id));
  for (const t of [...acceptedTemplates, ...acceptedPatterns]) for (const id of t.linked_memes) if (!acceptedIds.has(id)) throw new Error(`${t.id}: reviewed record links to an unreviewed entry ${id}`);
  const knowledge = acceptedEntries.map((e) => ({ record_type: 'entry', id: e.id, canonical: e.canonical,
    kind: e.kind, definition: e.definition, aliases: e.aliases, source_refs: provenance(e.source_refs),
    imported_refs: importedFor.get(e.id) || [], review: e.review,
    legacy: e.runtime ? { since_claim: e.runtime.since, samples: e.runtime.samples,
      chain: e.runtime.chain || [], kind: e.runtime.kind, note_claim: e.runtime.note } : null }));
  for (const t of acceptedTemplates) knowledge.push({ record_type: 'template', ...t, source_refs: provenance(t.source_refs) });
  for (const p of acceptedPatterns) knowledge.push({ record_type: 'pattern', ...p, source_refs: provenance(p.source_refs) });
  const local = { schema_version: 1, version: c.manifest.version, decision: 'candidate_only',
    normalization: 'NFKC and lowercase per grapheme; omit whitespace, punctuation and zero-width characters',
    slot_length_unit: 'normalized_unicode_code_point', span_unit: 'original_unicode_code_point',
    max_input_code_points: c.manifest.policy.template_max_input_code_points,
    templates: acceptedTemplates.map((t) => ({ id: t.id, name: t.name, regex: L.templatePattern(t),
      flags: 'u', anchors: t.anchors, context_required: t.context_required,
      linked_memes: t.linked_memes, source_refs: t.source_refs })),
    lexicon: c.lexicon };
  const exports = new Map();
  exports.set(c.manifest.exports.runtime, L.legacyRuntime(c));
  exports.set('legacy/meme_negatives.json', fs.readFileSync(path.join(c.root, 'corpus/legacy-negatives.json'), 'utf8'));
  exports.set('legacy/memes_tests.json', fs.readFileSync(path.join(c.root, 'corpus/legacy-tests.json'), 'utf8'));
  exports.set(c.manifest.exports.agent, L.lines(knowledge));
  exports.set('agent/source-items.jsonl', L.lines(c.imports));
  exports.set('agent/sources.json', L.stringify(c.sources));
  exports.set('agent/relations.json', L.stringify(c.relations.filter((r) => r.review.status === 'reviewed' && acceptedIds.has(r.from) && acceptedIds.has(r.to))));
  exports.set(c.manifest.exports.local, L.stringify(local));
  // Explicit allowlist: no evaluation, dev/test or pending generated data enters an export.
  const training = [...c.examples, ...L.catalogSamples(c)].filter((s) => s.split === 'train' && s.review.status === 'reviewed' && [...s.expected.entity_ids, ...s.annotations.flatMap((a) => a.entity_ids)].every((id) => acceptedIds.has(id)));
  exports.set('training/examples.jsonl', L.lines(training));
  const outputHashes = Object.fromEntries([...exports].map(([name, contents]) => [name, L.hash(contents)]));
  exports.set('build-report.json', L.stringify({ version: c.manifest.version, schema_version: 1,
    counts: report.counts, runtime_sha256: L.hash(exports.get(c.manifest.exports.runtime)),
    exported_counts: { knowledge: knowledge.length, templates: acceptedTemplates.length, training: training.length },
    runtime_identical: L.hash(exports.get(c.manifest.exports.runtime)) === c.legacy.files.memes.sha256,
    evaluation_records_exported: 0, output_sha256: outputHashes,
    source_claim_verification: 'Preserved per source; editorial review does not verify historical origin.',
    warnings: report.warnings }));
  return exports;
}
function main(argv = process.argv.slice(2)) {
  if (argv.some((arg) => !['--check'].includes(arg))) throw new Error('Usage: node tools/content/corpus_build.js [--check]');
  const c = L.loadCorpus();
  const outputs = compile(c), dir = c.manifest.exports.directory;
  const missing = [];
  for (const [name, contents] of outputs) {
    const target = path.join(dir, name);
    if (argv.includes('--check')) {
      if (!fs.existsSync(path.join(c.root, target)) || fs.readFileSync(path.join(c.root, target), 'utf8') !== contents) missing.push(target);
    } else L.write(target, contents);
  }
  if (missing.length) throw new Error('Generated output differs: ' + missing.join(', '));
  console.log(JSON.stringify({ files: outputs.size, directory: dir, mode: argv.includes('--check') ? 'check' : 'build', runtime_identical: true, evaluation_records_exported: 0 }));
}
if (require.main === module) { try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; } }
module.exports = { compile, main };
