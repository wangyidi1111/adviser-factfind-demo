// Points for the adviser to research. These are prompts, not lender criteria and not advice.
// Each one is worked out from the fact-find, so it changes when an answer changes.
import { TODAY } from './data.js';

export const money = (s) => { const m = String(s ?? '').match(/£([\d,]+(?:\.\d+)?)(k)?/i); return m ? Number(m[1].replace(/,/g, '')) * (m[2] ? 1000 : 1) : null; };
export const gbp = (n) => '£' + Math.round(n).toLocaleString('en-GB');
export const parseDate = (s) => { const m = String(s ?? '').match(/(?:(\d{1,2}) )?([A-Z][a-z]+) (\d{4})/); if (!m) return null; const d = new Date(`${m[1] || 1} ${m[2]} ${m[3]} 12:00`); return isNaN(d) ? null : d; };
const now = () => new Date(TODAY + 'T12:00');
const yearsBetween = (a, b) => { let y = b.getFullYear() - a.getFullYear(); if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) y--; return y; };
export const monthsSince = (d) => (now().getFullYear() - d.getFullYear()) * 12 + now().getMonth() - d.getMonth();

// The four figures at the top of a case.
export function figures(v) {
  const price = money(v.price);
  const loan = v.balance ? money(v.balance) + (money(v.borrowMore) || 0) : price && money(v.deposit) != null ? price - money(v.deposit) : null;
  return { price, deposit: money(v.deposit), loan, ltv: price && loan ? (loan / price) * 100 : null, purchase: !v.balance };
}

export function considerations(v, applicants) {
  const out = [];
  const add = (id, title, why, keys) => out.push({ id, title, why, keys });
  const f = figures(v);
  const term = parseInt(v.term, 10);

  if (f.ltv >= 80.05) {
    const step = [95, 90, 85, 80].find((s) => s < f.ltv - 0.05);
    const more = f.loan - (f.price * step) / 100;
    add('ltv', `Loan to value is ${f.ltv.toFixed(1)}%`, `${f.purchase ? `Another ${gbp(more)} of deposit` : `Borrowing ${gbp(more)} less`} would bring it to ${step}%. Compare products at both levels.`, ['price', f.purchase ? 'deposit' : 'balance']);
  }
  if (v.gift) add('gift', `${v.gift.replace(/^(\S+) from (.+)$/, '$1 of the deposit is a gift from $2')}`, 'Check each lender\'s rules on gifted deposits, and ask for their gift form and the giver\'s ID.', ['gift']);
  applicants.forEach((name, i) => {
    const dob = parseDate(v[`dob.${i}`]);
    const retire = parseInt(v[`retire.${i}`], 10);
    if (dob && term) {
      const end = now(); end.setFullYear(end.getFullYear() + term);
      const age = yearsBetween(dob, end);
      if (retire && age > retire) add(`age${i}`, `The term runs until ${name} is ${age}`, `Planned retirement is ${retire}. Check each lender's maximum age and whether they want evidence of retirement income.`, ['term', `dob.${i}`, `retire.${i}`]);
    }
    if (/probation/i.test(v[`employment.${i}`] || '')) add(`prob${i}`, `${name} is ${v[`employment.${i}`].toLowerCase().replace(/([a-z]+)$/, (m) => m.charAt(0).toUpperCase() + m.slice(1))}`, 'Lenders differ on probation. Check policy now, or time the application for when it ends.', [`employment.${i}`, `start.${i}`]);
    if (/self-employed/i.test(v[`employment.${i}`] || '')) {
      const start = parseDate(v[`start.${i}`]);
      if (start && monthsSince(start) < 24) add(`self${i}`, `${name} has traded for ${monthsSince(start)} months`, 'Many lenders ask for two years of accounts. Look for those that accept one, and note the earlier employment in the same trade if there was any.', [`employment.${i}`, `start.${i}`, `profit.${i}`]);
    }
    if (v[`extra.${i}`]) add(`extra${i}`, `${name}: ${v[`extra.${i}`].charAt(0).toLowerCase() + v[`extra.${i}`].slice(1)}`, 'Lenders count different shares of variable income. Check whether the case still works on basic pay alone.', [`extra.${i}`, `basic.${i}`]);
  });
  const since = parseDate(v.addressSince);
  if (since && monthsSince(since) < 36 && !v.prevAddress) add('address', `${monthsSince(since)} months at the current address`, 'Three years of address history is usually needed. The previous address is missing.', ['addressSince']);
  if (/missed|default|arrears|judg|ccj|late/i.test(v.credit || '') && !/^no missed/i.test(v.credit)) add('credit', 'There is an adverse credit entry', 'Get a credit report before choosing a lender, and match the date and amount to each lender\'s policy.', ['credit']);
  if (v.lease && parseInt(v.lease, 10) < 85) add('lease', `${v.lease} years left on the lease`, 'Check each lender\'s minimum lease at the end of the term, and whether an extension should come first.', ['lease', 'tenure']);
  const ends = parseDate(v.rateEnds);
  if (ends && ends > now()) add('rate', `The current rate ends in ${Math.round((ends - now()) / 864e5)} days`, `${/\d%/.test(v.erc || '') ? `The early repayment charge is ${v.erc}. Plan completion for after that date.` : 'Plan completion so the case does not fall onto the standard variable rate.'}`, ['rateEnds', 'erc']);
  if (/baby|pregnan|maternity|leave work|redundan|reduce.*hours|part.time/i.test(v.changes || '')) add('changes', 'Household income may change', 'Record how payments would be met on a lower income or with higher childcare costs.', ['changes']);
  if (/in writing|died|bereave|ill|diagnos|divorce|separat|struggl|not taking much in/i.test(v.support || '')) add('support', 'The client has asked for support', 'Record the need and how you will meet it. Keep to the client\'s preferred way of being contacted at every step.', ['support']);
  return out;
}
