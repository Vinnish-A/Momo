'use strict';
// Shared, dependency-free corpus IO, schema checks and candidate-only template matching.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ROOT = path.resolve(__dirname, '../..');
const cp = (s) => Array.from(s);
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex');
const read = (p) => fs.readFileSync(path.resolve(ROOT, p), 'utf8');
const json = (p) => JSON.parse(read(p));
const jsonl = (p) => read(p).split(/\r?\n/u).flatMap((line, i) => {
  if (!line.trim()) return [];
  try { return [JSON.parse(line)]; } catch (e) { throw new Error(`${p}:${i + 1}: ${e.message}`); }
});
const stringify = (v) => JSON.stringify(v, null, 2) + '\n';
const lines = (v) => v.map((x) => JSON.stringify(x)).join('\n') + (v.length ? '\n' : '');
function write(p, text) {
  const target = path.resolve(ROOT, p);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = target + `.tmp-${process.pid}`;
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, target);
}
function loadCorpus(root = ROOT) {
  const savedRoot = root;
  const at = (p) => path.resolve(savedRoot, p);
  const j = (p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));
  const jl = (p) => fs.readFileSync(at(p), 'utf8').split(/\r?\n/u).filter((x) => x.trim()).map((x, i) => {
    try { return JSON.parse(x); } catch (e) { throw new Error(`${p}:${i + 1}: ${e.message}`); }
  });
  const manifest = j('corpus/manifest.json');
  const p = manifest.paths;
  const collect = (paths) => paths.flatMap(jl);
  return { root, manifest, entries: collect(p.entries), templates: j(p.templates),
    patterns: j(p.patterns), imports: collect(p.imports), examples: collect(p.examples),
    evaluation: collect(p.evaluation), sources: j(p.sources), relations: j(p.relations),
    lexicon: j(p.lexicon), legacy: j('corpus/legacy-manifest.json'),
    negatives: j('corpus/legacy-negatives.json'), legacyTests: j('corpus/legacy-tests.json') };
}

// Implements exactly the JSON Schema keywords used in records.schema.json.
// Business rules (references, spans, split leakage and source identity) live in corpus_validate.js.
function schemaErrors(value, schema, document, at = '$') {
  if (schema === true) return [];
  if (schema === false) return [`${at}: property is not allowed`];
  if (schema.$ref) {
    const parts = schema.$ref.replace(/^#\//u, '').split('/').map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
    let target = document;
    for (const part of parts) target = target?.[part];
    if (!target) throw new Error(`Unknown schema reference ${schema.$ref}`);
    return schemaErrors(value, target, document, at);
  }
  const errors = [];
  const is = (type) => type === 'null' ? value === null : type === 'array' ? Array.isArray(value)
    : type === 'object' ? value !== null && typeof value === 'object' && !Array.isArray(value)
    : type === 'integer' ? Number.isInteger(value) : type === 'number' ? Number.isFinite(value) : typeof value === type;
  if (schema.type && ![].concat(schema.type).some(is)) return [`${at}: expected ${schema.type}`];
  if (schema.enum && !schema.enum.some((x) => JSON.stringify(x) === JSON.stringify(value))) errors.push(`${at}: invalid enum value ${JSON.stringify(value)}`);
  if ('const' in schema && JSON.stringify(value) !== JSON.stringify(schema.const)) errors.push(`${at}: expected ${JSON.stringify(schema.const)}`);
  if (schema.anyOf && !schema.anyOf.some((s) => !schemaErrors(value, s, document, at).length)) errors.push(`${at}: no anyOf variant matched`);
  if (schema.oneOf && schema.oneOf.filter((s) => !schemaErrors(value, s, document, at).length).length !== 1) errors.push(`${at}: expected one schema variant`);
  for (const sub of schema.allOf || []) errors.push(...schemaErrors(value, sub, document, at));
  if (typeof value === 'string') {
    if (schema.minLength != null && cp(value).length < schema.minLength) errors.push(`${at}: too short`);
    if (schema.maxLength != null && cp(value).length > schema.maxLength) errors.push(`${at}: too long`);
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) errors.push(`${at}: invalid format`);
  }
  if (typeof value === 'number') {
    if (schema.minimum != null && value < schema.minimum) errors.push(`${at}: below minimum`);
    if (schema.maximum != null && value > schema.maximum) errors.push(`${at}: above maximum`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems != null && value.length < schema.minItems) errors.push(`${at}: too few items`);
    if (schema.maxItems != null && value.length > schema.maxItems) errors.push(`${at}: too many items`);
    if (schema.uniqueItems && new Set(value.map((x) => JSON.stringify(x))).size !== value.length) errors.push(`${at}: duplicate items`);
    value.forEach((v, i) => {
      const sub = schema.prefixItems?.[i] ?? schema.items;
      if (sub !== undefined) errors.push(...schemaErrors(v, sub, document, `${at}[${i}]`));
    });
  }
  if (is('object')) {
    for (const k of schema.required || []) if (!Object.hasOwn(value, k)) errors.push(`${at}: missing ${k}`);
    for (const [k, v] of Object.entries(value)) {
      const sub = schema.properties?.[k] ?? schema.additionalProperties;
      if (sub !== undefined) errors.push(...schemaErrors(v, sub, document, `${at}.${k}`));
    }
  }
  return errors;
}

// Fold only for candidate lookup. All annotation spans continue to index the original text.
const OMIT = /[\s\p{P}\u200B-\u200D\uFEFF]/u;
const SEGMENTS = new Intl.Segmenter('zh', { granularity: 'grapheme' });
function folded(text) {
  return foldedMap(String(text)).text;
}
function foldedMap(text) {
  const chars = [], map = [];
  let offset = 0;
  // A grapheme may expand under NFKC or contain several Unicode code points.
  const segments = SEGMENTS.segment(text);
  for (const { segment } of segments) {
    const end = offset + cp(segment).length;
    for (const c of cp(segment.normalize('NFKC').toLowerCase())) if (!OMIT.test(c)) {
      chars.push(c); map.push([offset, end]);
    }
    offset = end;
  }
  return { text: chars.join(''), map };
}
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function templatePattern(t) {
  const seen = new Set();
  const parts = t.skeleton.filter((part) => part.slot || folded(part.literal));
  return parts.map((part, index) => {
    if (Object.hasOwn(part, 'literal')) return escapeRegex(folded(part.literal));
    const name = part.slot, spec = t.slots[name];
    if (!spec || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name)) throw new Error(`${t.id}: invalid slot ${name}`);
    if (seen.has(name)) return `\\k<${name}>`;
    seen.add(name);
    // A terminal slot consumes the remaining bounded target instead of returning one character.
    return `(?<${name}>[\\s\\S]{${spec.min_chars},${spec.max_chars}}${index === parts.length - 1 ? '' : '?'})`;
  }).join('');
}
function matchTemplate(t, raw) {
  if (cp(raw).length > 8192) return null;
  const input = foldedMap(raw);
  const m = new RegExp(templatePattern(t), 'u').exec(input.text);
  if (!m || !m[0]) return null;
  const start = cp(input.text.slice(0, m.index)).length, end = start + cp(m[0]).length;
  const span = [input.map[start][0], input.map[end - 1][1]];
  return { id: t.id, decision: 'candidate', context_required: t.context_required,
    span, text: cp(raw).slice(...span).join(''), slots_normalized: { ...(m.groups || {}) } };
}
function inputKey(sample) {
  // Context is part of the input: the same answer can have opposite meanings in different conversations.
  return hash(JSON.stringify({ text: folded(sample.text), context: sample.context.map((c) => ({ speaker: c.speaker, text: folded(c.text) })) }));
}
function catalogSamples(corpus) {
  return [...corpus.templates, ...corpus.patterns].flatMap((item) => {
    const pattern = !item.skeleton;
    return [['positive', item.examples], ['negative', item.negative_examples]].flatMap(([polarity, examples]) => examples.map((text, index) => ({
      id: `catalog_${item.id}_${polarity}_${index + 1}`, text, context: [], group_id: `catalog:${item.id}`,
      split: 'train', annotations: [],
      expected: { entity_ids: polarity === 'positive' ? [item.id] : [],
        decision: polarity === 'negative' ? 'literal' : (pattern || item.context_required) ? 'ambiguous' : 'meme',
        task: pattern ? 'pattern-candidate' : 'template-candidate' },
      origin: { type: 'authored', source_id: item.source_refs[0].source_id, locator: item.source_refs[0].item_id },
      review: item.review,
    })));
  });
}
function legacyRuntime(c) {
  return JSON.stringify({ ...c.legacy.metadata, entries: c.entries.filter((e) => e.runtime).map((e) => e.runtime) }, null, c.legacy.serialization.indent)
    + (c.legacy.serialization.trailing_newline ? '\n' : '');
}
module.exports = { ROOT, cp, hash, read, json, jsonl, stringify, lines, write, loadCorpus,
  schemaErrors, folded, foldedMap, escapeRegex, templatePattern, matchTemplate, inputKey, catalogSamples, legacyRuntime };
