import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, TEMPLATES } from '../src/data.js';
import { parseTranscript, prefill, expand } from '../src/extract.js';

const run = (id, edit = (t) => t) => {
  const c = CASES.find((x) => x.id === id);
  const lines = parseTranscript(edit(c.transcript));
  const hits = prefill(lines, c.applicants, expand(TEMPLATES.find((t) => t.id === c.template), c.applicants), c.met);
  return { hits, lines, v: Object.fromEntries(Object.entries(hits).map(([k, h]) => [k, h.value])) };
};

test('Pryce meeting: every answer that was given is found, and nothing else', () => {
  assert.deepEqual(run('pryce').v, {
    consent: 'Yes, both', 'name.0': 'Hannah Louise Pryce', 'name.1': 'Owen Pryce', 'dob.0': '14 May 1995', 'dob.1': '2 February 1992',
    residency: 'Both British', dependants: '1 child, aged 3', address: 'Renting a flat in Beeston', addressSince: 'June 2024',
    propertyType: 'Three-bed semi in Arnold', tenure: 'Freehold', price: '£285,000', deposit: '£42,750', gift: '£20,000 from parents',
    term: '35 years', deal: 'Fixed, 5 years', budget: '£1,350 a month',
    'job.0': 'Physiotherapist', 'job.1': 'Site supervisor', 'employment.0': 'Permanent', 'employment.1': 'On probation until February',
    'start.0': 'March 2021', 'start.1': 'August 2026', 'basic.0': '£38,500', 'basic.1': '£34,000',
    'extra.0': 'Overtime, about £200 a month, not guaranteed', 'extra.1': 'Bonus, up to £3,000 a year, none received yet',
    'retire.0': '68', 'retire.1': '68', vehicle: 'Car, £245 a month until August 2028', childcare: 'Nursery, £620 a month', cards: '£1,200',
    credit: 'I missed a phone bill in April this year. I paid it the month after. Nothing else.',
    changes: 'We might try for a second baby in the next couple of years.',
    cover: 'I get death in service through the NHS. Owen has nothing.',
  });
});

test('Osei meeting: every answer that was given is found, and nothing else', () => {
  assert.deepEqual(run('osei').v, {
    consent: 'Yes', 'name.0': 'Daniel Kwame Osei', 'dob.0': '23 September 1984', residency: 'Indefinite leave to remain',
    dependants: '2 children, aged 9 and 6', balance: '£268,000', rateEnds: '31 March 2027', erc: '1% until the end of March', price: '£410,000',
    propertyType: 'Two-bed flat in Leeds', tenure: 'Leasehold', lease: '78', borrowMore: '£25,000, for a new kitchen and bathroom',
    term: '21 years', deal: 'Fixed, 2 years', budget: '£1,900 a month', 'job.0': 'Electrician', 'employment.0': 'Self-employed', 'start.0': 'May 2025',
    'profit.0': '£52,400 for the period to 5 April 2026', 'retire.0': '65', vehicle: 'Van, £310 a month until November 2027', maintenance: '£350 a month',
    cards: 'None', credit: 'One default from 2022, £480. I settled it in 2023.',
    cover: 'A policy for £150,000 from when I bought the flat.',
    support: 'My dad died in September, so please put everything in writing. I\'m not taking much in.',
  });
});

test('every source quote is really in the line it points to', () => {
  for (const id of ['pryce', 'osei']) {
    const { hits, lines } = run(id);
    for (const [key, h] of Object.entries(hits)) assert.ok(lines[h.line].text.includes(h.quote), `${id} ${key}: "${h.quote}"`);
    for (const h of Object.values(hits)) assert.notEqual(lines[h.line].who, 'Adviser');
    assert.deepEqual([hits.consent, ...hits.consent.also].map((x) => lines[x.line].who), id === 'pryce' ? ['Hannah', 'Owen'] : ['Daniel']);
  }
});

test('changing the transcript changes the answer', () => {
  assert.equal(run('pryce', (t) => t.replace('£285,000', '£291,500')).v.price, '£291,500');
  assert.equal(run('pryce', (t) => t.replace('My basic is £38,500', 'My basic is £41,250')).v['basic.0'], '£41,250');
  assert.equal(run('osei', (t) => t.replace('78 years left', '112 years left')).v.lease, '112');
});

test('an answer that was never given stays empty', () => {
  const v = run('pryce', (t) => t.split('\n').filter((l) => !/deposit|42,750/.test(l)).join('\n')).v;
  assert.equal(v.deposit, undefined);
  assert.equal(run('pryce').v.support, undefined);
  assert.equal(run('pryce').v.studentLoan, undefined);
  assert.deepEqual(prefill([], ['Hannah'], expand(TEMPLATES[0], ['Hannah'])), {});
});

test('a field the firm adds itself is filled from its keywords', () => {
  const lines = parseTranscript('00:01 Adviser: Do you have any pets?\n00:04 Hannah: Two cats.\n00:09 Hannah: The survey is booked for January.');
  const fields = [{ id: 'x1', key: 'x1', listen: 'pets, animals' }, { id: 'x2', key: 'x2', listen: 'survey' }, { id: 'x3', key: 'x3', listen: 'solar panels' }, { id: 'x4', key: 'x4', listen: 'c++ (' }];
  const hits = prefill(lines, ['Hannah'], fields);
  assert.equal(hits.x1.value, 'Two cats.');
  assert.equal(hits.x2.value, 'The survey is booked for January.');
  assert.equal(hits.x3, undefined);
  assert.equal(hits.x4, undefined);
});

test('a meeting with other wording is read as far as the rules go', () => {
  const lines = parseTranscript("Adviser: Could I take your names and dates of birth?\nPriya: Priya Nair, 3 March 1990.\nBen: I'm Ben Carter, 21 July 1988.\nAdviser: And the deposit?\nBen: We've saved £46k between us.\nAdviser: Do you repay a student loan?\nPriya: Yes, a student loan on Plan 1.");
  const v = Object.fromEntries(Object.entries(prefill(lines, ['Priya', 'Ben'], expand(TEMPLATES[0], ['Priya', 'Ben']))).map(([k, h]) => [k, h.value]));
  assert.deepEqual(v, { 'name.0': 'Priya Nair', 'name.1': 'Ben Carter', 'dob.0': '3 March 1990', 'dob.1': '21 July 1988', deposit: '£46k', studentLoan: 'Student loan on Plan 1' });
});

test('odd or hostile transcripts never break the reader', () => {
  const words = 'I we £ £1,2 % 0 yes no none same for me both British since August retire 67 a month a year deposit name birth ( ) [ ] * + ? \\ $& <b> " \' overtime fixed two years depend three'.split(' ');
  let seed = 7;
  const next = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const fields = expand(TEMPLATES[0], ['Hannah', 'Owen']).concat(expand(TEMPLATES[1], ['Hannah', 'Owen']), [{ id: 'z', key: 'z', listen: 'a, $&, (' }]);
  for (let i = 0; i < 400; i++) {
    const raw = Array.from({ length: next(12) }, () => `${['Adviser', 'Hannah', 'Owen', 'Someone else'][next(4)]}: ${Array.from({ length: 1 + next(14) }, () => words[next(words.length)]).join(' ')}`).join('\n');
    const lines = parseTranscript(raw);
    for (const [key, h] of Object.entries(prefill(lines, ['Hannah', 'Owen'], fields))) assert.ok(h.value && lines[h.line].text.includes(h.quote), key + ' in ' + raw);
  }
});

test('transcripts without times, with brackets, or with wrapped lines still load', () => {
  assert.deepEqual(parseTranscript('Adviser: Hello\n[00:05] Hannah: We offered\n£285,000 last week.'), [
    { at: '', who: 'Adviser', text: 'Hello' }, { at: '00:05', who: 'Hannah', text: 'We offered £285,000 last week.' }]);
});
