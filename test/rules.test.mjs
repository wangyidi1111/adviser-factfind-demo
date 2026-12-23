import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, TEMPLATES } from '../src/data.js';
import { parseTranscript, prefill, expand } from '../src/extract.js';
import { figures, considerations } from '../src/rules.js';
import { DOCS, toHtml } from '../src/documents.js';

const load = (id) => {
  const c = CASES.find((x) => x.id === id);
  const fields = expand(TEMPLATES.find((t) => t.id === c.template), c.applicants);
  const v = c.transcript ? Object.fromEntries(Object.entries(prefill(parseTranscript(c.transcript), c.applicants, fields, c.met)).map(([k, h]) => [k, h.value])) : Object.fromEntries(Object.entries(c.facts).map(([k, f]) => [k, f.value]));
  return { c, v, fields, missing: fields.filter((f) => f.required && !v[f.key]) };
};

test('loan and loan to value', () => {
  const p = figures(load('pryce').v);
  assert.equal(p.loan, 242250); assert.equal(p.ltv.toFixed(1), '85.0');
  const o = figures(load('osei').v);
  assert.equal(o.loan, 293000); assert.equal(o.ltv.toFixed(1), '71.5');
});

test('Pryce: the points an adviser should look at', () => {
  const { v, c } = load('pryce');
  const got = Object.fromEntries(considerations(v, c.applicants).map((x) => [x.id, x]));
  assert.deepEqual(Object.keys(got).sort(), ['address', 'age1', 'changes', 'credit', 'extra0', 'extra1', 'gift', 'ltv', 'prob1'].sort());
  assert.match(got.ltv.why, /£14,250 of deposit would bring it to 80%/);
  assert.equal(got.age1.title, 'The term runs until Owen is 69');
  assert.equal(got.prob1.title, 'Owen is on probation until February');
  assert.equal(got.address.title, '30 months at the current address');
});

test('Osei: the points an adviser should look at', () => {
  const { v, c } = load('osei');
  const got = Object.fromEntries(considerations(v, c.applicants).map((x) => [x.id, x]));
  assert.deepEqual(Object.keys(got).sort(), ['credit', 'lease', 'rate', 'self0', 'support'].sort());
  assert.equal(got.self0.title, 'Daniel has traded for 19 months');
  assert.equal(got.rate.title, 'The current rate ends in 98 days');
});

test('questions the meeting did not cover', () => {
  assert.deepEqual(load('pryce').missing.map((m) => m.key), ['prevAddress', 'studentLoan', 'support']);
  assert.deepEqual(load('osei').missing.map((m) => m.key), ['buildings']);
  for (const id of ['kowalczyk', 'reid', 'rahman', 'adeyemi']) assert.deepEqual(load(id).missing.map((m) => m.key), [], id);
});

test('drafts have no gaps and leave the recommendation to the adviser', () => {
  for (const x of CASES) {
    const { c, v, missing } = load(x.id);
    for (const d of DOCS) {
      const lines = d.build(c, v, missing);
      assert.ok(!/undefined|null|NaN/.test(lines.join('\n')), `${x.id} ${d.id}`);
      if (d.id === 'letter') assert.equal(lines.filter((l) => l.startsWith('[Adviser to complete')).length, 3);
    }
  }
});

test('client text cannot inject markup into a draft', () => {
  assert.ok(!toHtml(['T', '- <img src=x onerror=alert(1)>']).includes('<img'));
});

test('drafts are punctuated cleanly, with the client\'s own words in quotes', () => {
  for (const x of CASES) {
    const { c, v, missing } = load(x.id);
    for (const d of DOCS) for (const l of d.build(c, v, missing)) assert.ok(!/\.\.|\."\.|,\.|\.,| {2}|: \.|^\.$/.test(l), `${x.id} ${d.id}: ${l}`);
  }
  assert.ok(DOCS[0].build(load('osei').c, load('osei').v, []).some((l) => l.includes('Credit history: "One default from 2022, £480. I settled it in 2023." Life and illness cover:')));
});
