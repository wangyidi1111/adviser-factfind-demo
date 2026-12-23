// Turns a meeting transcript into suggested fact-find answers.
//
// Every suggestion carries the line it came from and the exact words, so the adviser can check it
// in one click. Nothing is guessed: if no rule matches, the field stays empty and shows as missing.
//
// This demo uses fixed rules. In a production build a language model would do the reading, and
// `prefill` would return the same shape, so the screens and the review step would not change.

const MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December';
const MONEY = '£\\d[\\d,]*(?:\\.\\d{1,2})?k?';
const NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
const num = (w) => NUMBER[String(w).toLowerCase()] ?? Number(w);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const re = (s, f = 'i') => new RegExp(s, f);

// "01:25 Hannah: We offered £285,000" -> { at: '01:25', who: 'Hannah', text: 'We offered £285,000' }
export function parseTranscript(raw) {
  const lines = [];
  for (const row of String(raw).split(/\r?\n/)) {
    const text = row.trim();
    if (!text) continue;
    const m = text.match(/^\[?(\d{1,2}:\d{2}(?::\d{2})?)?\]?\s*([A-Z][\w' -]{0,30}):\s*(.+)$/);
    if (m) lines.push({ at: m[1] || '', who: m[2].trim(), text: m[3] });
    else if (lines.length) lines[lines.length - 1].text += ' ' + text; // a wrapped line belongs to the speaker above
  }
  return lines;
}

export function prefill(lines, applicants, fields, meetingDate = '2026-12-22') {
  const isAdviser = (l) => /^advis[eo]r$/i.test(l.who);
  const out = {};

  // First match among the clients' own words.
  const say = (pattern, build, who) => {
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (isAdviser(l) || (who && l.who !== who)) continue;
      const m = l.text.match(pattern);
      const value = m && build(m, l, i);
      if (value) return { value, line: i, quote: m[0].trim() };
    }
    return null;
  };

  // First match among the replies to a question the adviser asked.
  const answer = (question, pattern, build, who) => {
    for (let i = 0; i < lines.length; i++) {
      if (!isAdviser(lines[i]) || !question.test(lines[i].text)) continue;
      for (let k = i + 1; k < lines.length && !isAdviser(lines[k]); k++) {
        if (who && lines[k].who !== who) continue;
        const m = lines[k].text.match(pattern);
        const value = m && build(m, lines[k], k);
        if (value) return { value, line: k, quote: m[0].trim() };
      }
    }
    return null;
  };

  const whole = (question) => answer(question, /^.+$/, (m) => m[0].replace(/^(yes|no), /i, (s) => cap(s)));
  const withYear = (month) => { // "in August" said in December 2026 means August 2026
    const [y, mo] = meetingDate.split('-').map(Number);
    return `${month} ${MONTHS.split('|').indexOf(month) + 1 > mo ? y - 1 : y}`;
  };
  const WORK = /\b(work|job|what do you do|do for a living)\b/i;

  const rules = {
    consent: () => {
      const q = lines.findIndex((l) => isAdviser(l) && /record/i.test(l.text));
      if (q < 0) return null;
      const yes = [];
      let k = q + 1;
      for (; k < lines.length && !isAdviser(lines[k]); k++) if (/^(yes|yep|yeah|sure|fine|of course|go ahead)\b/i.test(lines[k].text)) yes.push(k);
      if (!yes.length) return null;
      const all = applicants.every((a) => yes.some((i) => lines[i].who === a));
      const names = yes.map((i) => lines[i].who).join(', ');
      return { value: all ? (applicants.length > 1 ? 'Yes, both' : 'Yes') : `${names} only`, line: yes[0], quote: lines[yes[0]].text, also: yes.slice(1).map((i) => ({ line: i, quote: lines[i].text })) };
    },
    name: (who) => answer(/\bnames?\b/i, /^(?:(?:[Ii]t's|[Ii]'m|[Mm]y name is) )?([A-Z][a-z'-]+(?: [A-Z][A-Za-z'-]+)+)/, (m) => m[1], who),
    dob: (who) => say(re(`\\b(\\d{1,2}) (${MONTHS}) ((?:19|20)\\d{2})\\b`), (m, l, i) => (i > 0 && lines.slice(Math.max(0, i - 3), i).some((p) => isAdviser(p) && /birth/i.test(p.text)) ? m[0] : null), who),
    residency: () => say(/\b(both )?(british|irish|indefinite leave to remain|pre-settled status|settled status|(?:skilled worker|spouse|family|student) visa)\b/i, (m) => (m[1] ? 'Both ' + cap(m[2].toLowerCase()) : cap(m[2].toLowerCase()))),
    dependants: () => answer(/\bdepend/i, /\b(one|two|three|four|five|\d) (?:little |young |grown-up )?(girl|boy|kid|child|son|daughter|children|kids|girls|boys|sons|daughters)s?\b(.*?)(?:\.|$)/i, (m) => {
      const n = num(m[1]);
      const ages = (m[3].match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2})\b/gi) || []).map(num);
      return `${n} ${n === 1 ? 'child' : 'children'}${ages.length ? ', aged ' + ages.join(' and ') : ''}`;
    }) || answer(/\bdepend/i, /\b(no|none|nobody|no one|just (?:me|us))\b/i, () => 'None'),
    address: () => answer(/\bliving\b|current address/i, /\b(rent|own|live in|living in|living with)\b (?:(?:a|an|our|my) )?(\w+(?:[ -]bed)?(?: flat| house)?)(?: in ([A-Z]\w+(?: [A-Z]\w+)*))?/i, (m) => `${{ rent: 'Renting a', own: 'Own a' }[m[1].toLowerCase()] || cap(m[1])} ${m[2]}${m[3] ? ' in ' + m[3] : ''}`),
    addressSince: () => answer(/\bliving\b|current address/i, re(`(?:moved in|since|from)(?: in)? ((?:${MONTHS}) \\d{4})`), (m) => m[1]),
    propertyType: () => say(/\b((?:one|two|three|four|five|six|\d)-bed(?:room)?) (semi-detached house|semi|detached house|detached|terraced house|terrace|bungalow|maisonette|flat|house)\b(?: in ([A-Z]\w+(?: [A-Z]\w+)*))?/i, (m) => cap(m[1].toLowerCase()) + ' ' + m[2].toLowerCase() + (m[3] ? ' in ' + m[3] : '')),
    tenure: () => say(/\b(share of freehold|freehold|leasehold)\b/i, (m) => cap(m[1].toLowerCase())),
    lease: () => say(/\b(\d{2,3}) years left on (?:the|our|my) lease\b/i, (m) => m[1]),
    price: () => say(re(`(?:offered|offer of|agreed|asking price is|price is) (${MONEY})`), (m) => m[1]) || answer(/\bworth\b|\bvalue\b|purchase price/i, re(MONEY), (m) => m[0]),
    deposit: () => answer(/\bdeposit\b/i, re(MONEY), (m) => m[0]),
    gift: () => say(re(`my (parents|mum and dad|mum|dad|mother|father|grandparents|aunt|uncle|brother|sister) (?:are|is) (?:giving|gifting)(?: us| me)? (${MONEY})`), (m) => `${m[2]} from ${m[1].toLowerCase()}`),
    balance: () => say(re(`\\b(?:owe|outstanding is|balance is) (?:about )?(${MONEY})`), (m) => m[1]) || say(re(`(${MONEY}) (?:left|outstanding|to go)`), (m) => m[1]),
    rateEnds: () => say(re(`(?:rate|deal|fix) (?:ends|finishes|runs out)(?: on| in)? ((?:\\d{1,2} )?(?:${MONTHS}) \\d{4})`), (m) => m[1]),
    erc: () => answer(/early repayment/i, /\d(?:\.\d+)?%[^.]*/, (m) => m[0]) || answer(/early repayment/i, /^no\b/i, () => 'None'),
    borrowMore: () => answer(/\bborrow\b.*\bmore\b|extra borrowing/i, re(`${MONEY}[^.]*`), (m) => m[0]) || answer(/\bborrow\b.*\bmore\b|extra borrowing/i, /^no\b/i, () => 'None'),
    term: () => answer(/\bhow long\b|\bterm\b/i, /\b(\d{1,2}) years\b/i, (m) => m[0]),
    deal: () => {
      const q = /\bfixed\b|\bvariable\b|\btracker\b|know exactly/i;
      const kind = answer(q, /\b(fixed|variable|tracker|discount)\b/i, (m) => m[1]);
      if (!kind) return null;
      const text = lines[kind.line].text;
      const y = text.match(/\b(one|two|three|four|five|seven|ten|\d{1,2}) years?\b/i);
      return { ...kind, value: cap(kind.value.toLowerCase()) + (y ? `, ${num(y[1])} years` : ''), quote: y ? text.slice(text.search(/fixed|variable|tracker|discount/i), text.indexOf(y[0]) + y[0].length) : kind.quote };
    },
    budget: () => say(re(`(?:over|above|more than|maximum of|up to) (${MONEY}) a month`), (m, l) => (/can't|cannot|not|max|most/i.test(l.text) ? `${m[1]} a month` : null)) || answer(/comfortably pay|afford/i, re(MONEY), (m) => `${m[0]} a month`),
    job: (who) => say(/\bI'm an? (?:self-employed |freelance )?([a-z][a-z -]+?)(?= at | for | with | in |,|\.|$)/i, (m) => cap(m[1].trim()), who),
    employment: (who) => {
      const trial = say(re(`on probation(?: until (?:${MONTHS})(?: \\d{4})?)?`), (m) => cap(m[0]), who);
      return trial || say(/\b(self-employed|permanent|fixed-term|agency|zero-hours|contractor)\b/i, (m) => cap(m[1].toLowerCase()), who);
    },
    start: (who) => say(re(`(?:since|started in|on my own in|joined in) ((?:${MONTHS}))( \\d{4})?`), (m) => m[1] + (m[2] || '') || null, who),
    basic: (who) => say(re(`basic (?:salary |pay )?is (${MONEY})`), (m) => m[1], who) || say(re(`(up to )?(${MONEY}) a year`), (m) => (m[1] ? null : m[2]), who),
    profit: (who) => say(re(`net profit (?:of|was) (${MONEY}[^.]*)`), (m) => m[1], who),
    extra: (who) => {
      const q = /overtime|bonus|commission|allowance/i;
      const hit = answer(q, re(`(?:(about|up to|around) )?(${MONEY}) a (month|year)`), (m) => `${m[1] ? m[1] + ' ' : ''}${m[2]} a ${m[3]}`, who);
      if (!hit) return null;
      const line = lines[hit.line].text;
      const asked = lines.slice(0, hit.line).filter(isAdviser).pop().text;
      const type = (line.match(q) || asked.match(q))[0];
      const note = /isn't guaranteed|not guaranteed/i.test(line) ? ', not guaranteed' : /haven't had|not had/i.test(line) ? ', none received yet' : '';
      return { ...hit, value: `${cap(type.toLowerCase())}, ${hit.value}${note}` };
    },
    retire: (who) => {
      const q = /stop working|retire/i;
      const own = answer(q, /\b(5\d|6\d|7\d)\b/, (m) => m[1], who);
      if (own) return own;
      return answer(q, /^same (?:for me|here)\b/i, (m, l, i) => { // "Same for me" repeats the answer just before it
        for (let k = i - 1; k >= 0 && !isAdviser(lines[k]); k--) { const a = lines[k].text.match(/\b(5\d|6\d|7\d)\b/); if (a) return a[1]; }
        return null;
      }, who);
    },
    vehicle: () => say(re(`\\b(car|van) finance, (${MONEY}) a month`), (m, l) => {
      const end = l.text.match(re(`(?:ends|finishes) in ((?:${MONTHS}) \\d{4})`));
      return `${cap(m[1].toLowerCase())}, ${m[2]} a month${end ? ' until ' + end[1] : ''}`;
    }),
    childcare: () => say(re(`\\b(nursery|childminder|childcare|after-school club)\\b[^£.]*(${MONEY}) a month`), (m) => `${cap(m[1].toLowerCase())}, ${m[2]} a month`),
    maintenance: () => say(re(`\\bpay (?:their|her|his) (?:mum|dad|mother|father) (${MONEY}) a month`), (m) => `${m[1]} a month`),
    cards: () => say(re(`(${MONEY}) on (?:a|my|our) credit cards?`), (m) => m[1]) || say(/\bno (?:credit )?cards\b/i, () => 'None'),
    studentLoan: () => say(re(`\\bstudent loan\\b[^.]*`), (m) => cap(m[0])),
    credit: () => whole(/missed payments|\bdefaults?\b|with credit|credit history/i),
    changes: () => whole(/expect anything to change|likely to change|any changes/i),
    cover: () => whole(/life cover|life insurance/i),
    will: () => whole(/\bwills?\b.*\b(made|have|written)\b|\b(made|have|written)\b.*\bwills?\b/i),
    buildings: () => whole(/buildings insurance|insures the building/i),
    support: () => whole(/harder for you|support you need|adjust how we/i),
    prevAddress: () => answer(/before (?:this|that)|previous address/i, /^.+$/, (m) => m[0]),
  };

  for (const f of fields) {
    const who = f.each ? f.key.split('.')[1] : null;
    let hit = null;
    if (rules[f.id]) hit = rules[f.id](who == null ? undefined : applicants[Number(who)]);
    else if (f.listen) hit = custom(f.listen, whole, say); // a field the firm added itself
    if (!hit) continue;
    if (f.id === 'start' && !/\d{4}/.test(hit.value)) hit.value = withYear(hit.value);
    out[f.key] = hit;
  }
  return out;
}

// Firm-specific fields: listen for the adviser's question first, then for the words in an answer.
function custom(words, whole, say) {
  const list = words.split(',').map((w) => w.trim()).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!list.length) return null;
  const any = re(`\\b(?:${list.join('|')})\\b`);
  return whole(any) || say(re(`[^.]*\\b(?:${list.join('|')})\\b[^.]*\\.?`), (m) => m[0].trim());
}

// One entry per field on screen: per-applicant fields become name.0, name.1 and so on.
export function expand(template, applicants) {
  const rows = [];
  for (const s of template.sections) for (const f of s.fields) {
    if (f.off) continue;
    if (f.each) applicants.forEach((a, i) => rows.push({ ...f, key: `${f.id}.${i}`, section: s.title, person: applicants.length > 1 ? a : '' }));
    else rows.push({ ...f, key: f.id, section: s.title, person: '' });
  }
  return rows;
}
