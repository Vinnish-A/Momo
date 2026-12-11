#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const L = require('./corpus_lib.js');

function generate(c, recipe) {
  if (!Number.isSafeInteger(recipe.max_records) || recipe.max_records < 1) throw new Error('max_records must be a positive integer');
  const parents = [...c.examples, ...L.catalogSamples(c)].filter((s) => s.split === 'train' && s.review.status === 'reviewed');
  const seen = new Set(parents.map((s) => JSON.stringify([s.text, s.context]))), out = [];
  const heldOut = new Set(c.evaluation.map(L.inputKey));
  for (const parent of parents) {
    // Every proposed transformation has deterministic provenance. Labels remain proposals until reviewed.
    const transformations = recipe.transforms.flatMap((name) => name === 'lexicon'
      ? c.lexicon.rules.filter((r) => parent.text.includes(r.from) && parent.expected.entity_ids.some((id) => r.entity_ids.includes(id))).map((rule) => ({ name, rule }))
      : [{ name }]);
    for (const { name: transform, rule } of transformations) {
      const chars = L.cp(parent.text), stride = 3 + parseInt(L.hash(`${recipe.seed}:${parent.id}:${transform}`).slice(0, 6), 16) % 5;
      let text;
      if (transform === 'spacing' || transform === 'zero_width') {
        const separator = transform === 'spacing' ? ' ' : '\u200b';
        text = chars.map((ch, i) => ch + (i && i < chars.length - 1 && i % stride === 0 ? separator : '')).join('');
      } else if (transform === 'fullwidth_ascii') {
        text = chars.map((ch) => /[A-Za-z0-9]/.test(ch) ? String.fromCodePoint(ch.codePointAt(0) + 0xFEE0) : ch).join('');
      } else if (transform === 'lexicon') {
        text = parent.text.replace(rule.from, rule.to);
      } else throw new Error(`Unknown transform: ${transform}`);
      if (text === parent.text) continue;
      if (heldOut.has(L.inputKey({ text, context: parent.context }))) continue;
      const key = JSON.stringify([text, parent.context]); if (seen.has(key)) continue; seen.add(key);
      // Span labels are intentionally cleared after edits; no stale original offsets survive.
      const transformId = rule ? `lexicon:${rule.id}` : transform;
      out.push({ id: `syn_${L.hash(`${recipe.seed}:${parent.id}:${transformId}`).slice(0, 20)}`, text,
        context: parent.context, group_id: parent.group_id, split: parent.split, annotations: [], expected: parent.expected,
        origin: { type: 'synthetic', source_id: 'editorial_v1', parent_id: parent.id,
          generator: 'deterministic-v1', seed: recipe.seed, transforms: [transformId] },
        review: { status: 'pending', reviewer: 'unassigned', notes: '机械变体候选；语义、自然度及跨度需独立复核。' } });
      if (out.length >= recipe.max_records) return out;
    }
  }
  return out;
}
function main(argv = process.argv.slice(2)) {
  if (argv.some((x) => x !== '--check')) throw new Error('Usage: node tools/content/corpus_synthetic.js [--check]');
  const c = L.loadCorpus(), recipe = L.json('corpus/synthetic/recipes.json');
  const rows = generate(c, recipe), target = path.join(c.manifest.exports.directory, 'synthetic/variants.jsonl'), text = L.lines(rows);
  if (argv.includes('--check')) {
    if (!fs.existsSync(path.join(L.ROOT, target)) || L.read(target) !== text) throw new Error('Synthetic output differs; regenerate before checking');
  } else L.write(target, text);
  console.log(JSON.stringify({ records: rows.length, seed: recipe.seed, review_status: 'pending', output: target }));
}
if (require.main === module) { try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; } }
module.exports = { generate, main };
