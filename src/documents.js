// Drafts built from the fact-find. The adviser edits and approves them; nothing is sent from here.
import { figures, gbp, considerations } from './rules.js';
import { ADVISER } from './data.js';

const longDate = (iso) => new Date(iso + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const first = (c) => c.applicants.join(' and ');
const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const para = (parts) => parts.filter(Boolean).map((p) => (/[.!?]"?$/.test(p) ? p : p + '.')).join(' '); // one sentence per part
const said = (s) => (s && /\b(I|I'm|I'd|we|my|our)\b/i.test(s) ? `"${s}"` : s); // the client's own words go in quotes

export const DOCS = [
  { id: 'note', name: 'Compliance note', build: note },
  { id: 'letter', name: 'Recommendation letter', build: letter },
  { id: 'email', name: 'Email to client', build: email },
];

function note(c, v, missing) {
  const f = figures(v);
  const pick = (label, value) => (value ? `${label}: ${value}` : null);
  const people = c.applicants.map((a, i) => {
    const at = (k) => v[`${k}.${i}`];
    const work = [at('job'), at('employment') && lower(at('employment')).replace(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/, cap), at('start') && `since ${at('start')}`].filter(Boolean).join(', ');
    return para([(at('name') || a) + (at('dob') ? `, born ${at('dob')}` : ''), work && cap(work), at('basic') && `Basic income ${at('basic')}`, at('profit') && `Net profit ${at('profit')}`, at('extra')]);
  });
  return [
    `File note: ${c.title}`,
    `Meeting on ${longDate(c.met)}. Recording agreed: ${v.consent || 'not confirmed'}.`,
    '# Circumstances', ...people,
    para([pick('Residency', v.residency), pick('Dependants', v.dependants), pick('Home', v.address && v.address + (v.addressSince ? `, since ${v.addressSince}` : ''))]),
    '# Objectives',
    [f.purchase ? pick('Buying', v.propertyType) : pick('Property', v.propertyType), f.price && `${f.purchase ? 'price' : 'value'} ${gbp(f.price)}`, f.loan && `loan ${gbp(f.loan)}`, f.ltv && `${f.ltv.toFixed(1)}% loan to value`, v.term && `over ${v.term}`].filter(Boolean).join(', ') + '.',
    para([pick('Preferred deal', v.deal), pick('Highest comfortable payment', v.budget), pick('Expected changes', said(v.changes))]),
    '# Commitments and credit',
    para([pick('Vehicle finance', v.vehicle), pick('Childcare', v.childcare), pick('Child maintenance', v.maintenance), pick('Credit cards', v.cards), pick('Credit history', said(v.credit)), pick('Life and illness cover', said(v.cover))]),
    '# Support needs', said(v.support) || 'Not covered in the meeting. To be asked.',
    '# To research', ...considerations(v, c.applicants).map((x) => `- ${x.title}. ${x.why}`),
    '# Still missing', ...(missing.length ? missing.map((m) => `- ${m.label}${m.person ? ` (${m.person})` : ''}`) : ['Nothing. All required answers are recorded.']),
  ];
}

function letter(c, v) {
  const f = figures(v);
  const why = [
    v.deal && /fixed/i.test(v.deal) && `You asked for a fixed rate${/\d+ years/.test(v.deal) ? ` for ${v.deal.match(/\d+ years/)[0]}` : ''}.`,
    v.budget && `You told me the most you could comfortably pay is about ${v.budget}.`,
    v.term && f.purchase && `You would like to repay over ${v.term}.`,
    v.term && !f.purchase && `You would like to keep the remaining term of ${v.term}.`,
    v.borrowMore && !/^none/i.test(v.borrowMore) && `You would like to borrow an extra ${v.borrowMore}.`,
    v.changes && !/^none/i.test(v.changes) && `You told me about possible changes ahead: "${v.changes.replace(/\.$/, '')}".`,
  ].filter(Boolean);
  return [
    'Your mortgage recommendation',
    `Dear ${first(c)},`,
    `Thank you for meeting me on ${longDate(c.met)}. This letter records what you told me, what I recommend and why.`,
    '# What you asked for',
    f.purchase ? `You are buying a property${v.propertyType ? ` (${lower(v.propertyType)})` : ''}${f.price ? ` for ${gbp(f.price)}` : ''}${f.deposit ? ` with a deposit of ${gbp(f.deposit)}` : ''}${f.loan ? `, so you need a loan of ${gbp(f.loan)}` : ''}.` : `You would like to replace your current mortgage${v.rateEnds ? `, whose rate ends on ${v.rateEnds}` : ''}${f.loan ? `, with a loan of ${gbp(f.loan)}` : ''}.`,
    ...why.map((w) => `- ${w}`),
    '# What I recommend',
    '[Adviser to complete: lender, product, rate, fees and monthly payment]',
    '# Why this suits you',
    '[Adviser to complete: how this product meets each point above, and what was considered and set aside]',
    '# What to watch for',
    '[Adviser to complete: early repayment charges, what happens when the deal ends, and the firm\'s risk warnings]',
    'Please read this with your mortgage illustration, and tell me if anything here is not right.',
    'Kind regards,', ADVISER, 'Mortgage adviser',
  ];
}

function email(c, v, missing) {
  const docs = ['Photo ID and a proof of address for each applicant'];
  c.applicants.forEach((a, i) => {
    if (/self-employed/i.test(v[`employment.${i}`] || '')) docs.push(`${a}: tax calculation and tax year overview for each year of trading`);
    else if (v[`job.${i}`]) docs.push(`${a}: last three payslips${/bonus/i.test(v[`extra.${i}`] || '') ? ' and the page of your contract about the bonus' : ''}`);
  });
  docs.push('Last three months of bank statements');
  if (v.deposit) docs.push('Proof of savings for the deposit');
  if (v.gift) docs.push(`A signed gift letter and ID for your ${v.gift.replace(/^.* from /, '')}`);
  if (v.balance) docs.push('Your latest mortgage statement');
  if (v.lease) docs.push('The lease, or the page that shows how many years are left');
  return [
    'Next steps for your mortgage',
    `Hi ${first(c)},`,
    'Thanks for your time. Here is what I need from you to move forward.',
    ...(missing.length ? ['# Questions we did not cover', ...missing.map((m) => `- ${m.ask || `${m.label}${m.person ? ` (${m.person})` : ''}`}`)] : []),
    '# Documents', ...docs.map((d) => `- ${d}`),
    'You can reply to this email with your answers. Please don\'t email the documents: I will send you a secure upload link.',
    'Kind regards,', ADVISER, 'Mortgage adviser',
  ];
}

// Drafts are kept as plain lines: "# " is a heading, "- " a list item, the first line is the title.
export function toHtml(lines) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  let html = '', list = false;
  lines.forEach((l, i) => {
    const item = l.startsWith('- ');
    if (item !== list) { html += item ? '<ul>' : '</ul>'; list = item; }
    const t = esc(l.replace(/^(# |- )/, '')).replace(/\[Adviser[^\]]*\]/g, (m) => `<mark>${m}</mark>`);
    html += item ? `<li>${t}</li>` : i === 0 ? `<h2>${t}</h2>` : l.startsWith('# ') ? `<h3>${t}</h3>` : `<p>${t}</p>`;
  });
  return html + (list ? '</ul>' : '');
}
