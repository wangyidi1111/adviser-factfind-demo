// Screens and state. No framework and no network calls: the whole demo runs in the browser.
import { CASES, TEMPLATES, STAGES, TODAY } from './data.js';
import { parseTranscript, prefill, expand } from './extract.js';
import { figures, considerations, gbp } from './rules.js';
import { DOCS, toHtml } from './documents.js';

const STORE = 'factfind-demo-1';
const $ = (s, root = document) => root.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const copy = (o) => JSON.parse(JSON.stringify(o));
const day = (iso, long) => new Date(iso + 'T12:00').toLocaleDateString('en-GB', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' });
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const SMOOTH = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

/* ---------- state ---------- */

let state;
let justFilled = false; // plays the fill-in animation once
let editing = null; // 'transcript' or a document id

function fresh() {
  const s = { cases: copy(CASES), templates: copy(TEMPLATES) };
  for (const c of s.cases) { c.docs = {}; if (c.autofill) runPrefill(c, s.templates); }
  return s;
}
function load() {
  try { const s = JSON.parse(localStorage.getItem(STORE)); if (s?.cases?.length && s?.templates?.length) return s; } catch { /* start fresh */ }
  return fresh();
}
function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* private window: keep going without saving */ } }

const templateOf = (c, list = state.templates) => list.find((t) => t.id === c.template);
const rowsOf = (c, list) => expand(templateOf(c, list), c.applicants);
const valuesOf = (c) => Object.fromEntries(Object.entries(c.facts).filter(([, f]) => f.value).map(([k, f]) => [k, f.value]));
function log(c, who, text) { const t = new Date(); c.log.unshift([`${TODAY} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`, who, text]); }

function runPrefill(c, list) {
  const lines = parseTranscript(c.transcript);
  const hits = prefill(lines, c.applicants, rowsOf(c, list), c.met);
  let n = 0;
  for (const [key, f] of Object.entries(c.facts)) {
    const h = hits[key];
    if (f.status === 'suggested') { if (!h) delete c.facts[key]; continue; }
    // A checked answer is never overwritten. If the meeting now says something else, the adviser decides.
    if (h && h.value !== f.value && h.value !== f.said) f.other = { value: h.value, line: h.line, at: lines[h.line].at, quote: h.quote }; else delete f.other;
    if (!f.quote) continue;
    const i = lines[f.line]?.text.includes(f.quote) ? f.line : lines.findIndex((l) => l.text.includes(f.quote)); // the line may have moved
    if (i < 0) { delete f.line; delete f.at; delete f.quote; } else Object.assign(f, { line: i, at: lines[i].at });
  }
  for (const [key, h] of Object.entries(hits)) {
    if (c.facts[key] && c.facts[key].status !== 'suggested') continue;
    c.facts[key] = { value: h.value, said: h.value, status: 'suggested', line: h.line, at: lines[h.line].at, quote: h.quote, also: h.also };
    n++;
  }
  c.filled = true;
  log(c, 'System', `Fact-find pre-filled from the meeting: ${plural(n, 'answer')} to review`);
  return n;
}

function summary(c) {
  const rows = rowsOf(c);
  const review = rows.filter((r) => c.facts[r.key]?.status === 'suggested');
  const clash = rows.filter((r) => c.facts[r.key]?.other);
  const missing = rows.filter((r) => r.required && !c.facts[r.key]?.value);
  const required = rows.filter((r) => r.required);
  const done = required.filter((r) => ['accepted', 'edited'].includes(c.facts[r.key]?.status)).length;
  return { rows, review, clash, open: review.length + clash.length, missing, done, total: required.length, started: c.filled || Object.keys(c.facts).length > 0 };
}

// Changes whenever an answer or an open question changes, so an edited or approved draft can say it is out of date.
const stamp = (c) => JSON.stringify([valuesOf(c), summary(c).missing.map((m) => m.key)]);

/* ---------- screens ---------- */

function caseTable(list) {
  return `<table class="stack cases"><thead><tr><th>Client</th><th>Stage</th><th class="n">Loan</th><th class="n">Loan to value</th><th>Fact-find</th></tr></thead><tbody>${list.map((c) => {
    const f = figures(valuesOf(c)); const s = summary(c);
    const state = !s.started ? 'Not started' : s.open ? `${s.open} to review` : s.missing.length ? `${s.missing.length} missing` : 'Complete';
    return `<tr><td data-l="Client"><a href="#/case/${c.id}"><b>${esc(c.title)}</b></a><small>${esc(c.kind)}</small></td><td data-l="Stage">${STAGES[c.stage]}</td><td class="n" data-l="Loan">${f.loan ? gbp(f.loan) : 'Not known'}</td><td class="n" data-l="Loan to value">${f.ltv ? f.ltv.toFixed(1) + '%' : 'Not known'}</td><td data-l="Fact-find"><span class="meter" style="--w:${(s.done / s.total) * 100}%"></span>${state}</td></tr>`;
  }).join('')}</tbody></table>`;
}

function today() {
  const first = state.cases.find((c) => c.transcript && !c.filled);
  const next = first || state.cases.find((c) => summary(c).open) || state.cases.find((c) => c.stage === 0 && summary(c).missing.length);
  const due = state.cases.flatMap((c) => c.actions.map((a, i) => ({ ...a, c, i }))).filter((a) => !a.done).sort((a, b) => a.due.localeCompare(b.due));
  const s = next && summary(next);
  const head = !next ? 'No fact-finds are waiting for you.' : first ? `${next.title}: the meeting is ready to turn into a fact-find.` : s.open ? `${next.title}: ${plural(s.open, 'answer')} to review.` : `${next.title}: ${plural(s.missing.length, 'question')} still to ask.`;
  return `<header class="hero"><div><p class="date">${day(TODAY, true)}</p><h1>${esc(head)}</h1>${next ? `<a class="btn hi" href="#/case/${next.id}">${first ? 'Open the meeting' : 'Open the case'}</a>` : ''}</div>
  <figure class="sample" aria-label="Example: words from the meeting become answers in the fact-find">
    <blockquote><b>Hannah</b> We <mark>offered £285,000</mark> and they accepted last week.</blockquote><dl><dt>Purchase price</dt><dd>£285,000</dd></dl>
    <blockquote><b>Owen</b> I only started in August this year, so I'm <mark>on probation until February</mark>.</blockquote><dl><dt>Employment status</dt><dd>On probation until February</dd></dl>
  </figure></header>
  <div class="cols"><section><h2>Cases</h2>${caseTable(state.cases)}</section>
  <section><h2>To do</h2>${due.length ? `<ul class="todo">${due.map((a) => `<li><label><input type="checkbox" data-act="done" data-case="${a.c.id}" data-i="${a.i}"><span>${esc(a.text)}<small><a href="#/case/${a.c.id}">${esc(a.c.title)}</a>, ${a.due <= TODAY ? '<em>today</em>' : day(a.due)}</small></span></label></li>`).join('')}</ul>` : '<p>Nothing is due.</p>'}</section></div>`;
}

function casesPage(q = '') {
  const list = state.cases.filter((c) => (c.title + c.kind + STAGES[c.stage]).toLowerCase().includes(q.toLowerCase()));
  return `<div class="pad"><h1>Cases</h1><label class="search" for="q">Find a client, case type or stage<input id="q" type="search" value="${esc(q)}" autocomplete="off"></label><div id="results">${list.length ? caseTable(list) : '<p>No case matches. Try a shorter word.</p>'}</div>
  <form class="newcase" data-form="case"><h2>New case</h2><label for="new-names">First names, as they appear in the transcript<input id="new-names" required maxlength="60" placeholder="Priya, Ben" autocomplete="off"></label><label for="new-tpl">Template<select id="new-tpl">${state.templates.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label><button class="btn" type="submit">Create case</button></form></div>`;
}

function transcriptHtml(c) {
  const lines = parseTranscript(c.transcript);
  const spans = {}; // line -> pieces of text that are the source of an answer
  for (const r of rowsOf(c)) {
    const fact = c.facts[r.key]; const f = fact?.other || fact;
    if (f?.line == null) continue;
    for (const { line, quote } of [f, ...(f.also || [])]) {
      const from = lines[line]?.text.indexOf(quote) ?? -1;
      if (from >= 0) (spans[line] ||= []).push({ from, to: from + quote.length, keys: [r.key], open: !!fact.other || fact.status === 'suggested' });
    }
  }
  return `<ol class="lines">${lines.map((l, i) => {
    const merged = [];
    for (const s of (spans[i] || []).sort((a, b) => a.from - b.from)) {
      const last = merged[merged.length - 1];
      if (last && s.from < last.to) { last.to = Math.max(last.to, s.to); last.keys.push(...s.keys); last.open ||= s.open; } else merged.push({ ...s });
    }
    let html = '', at = 0;
    for (const s of merged) { html += esc(l.text.slice(at, s.from)) + `<mark class="${s.open ? '' : 'done'}" role="button" tabindex="0" data-act="to-field" data-keys="${s.keys.join(' ')}" style="--i:${i}">${esc(l.text.slice(s.from, s.to))}</mark>`; at = s.to; }
    return `<li id="line-${i}" class="${/^advis/i.test(l.who) ? 'adv' : ''}"><time>${esc(l.at)}</time><p><b>${esc(l.who)}</b> ${html}${esc(l.text.slice(at))}</p></li>`;
  }).join('')}</ol>`;
}

function fieldRow(c, r, i) {
  const f = c.facts[r.key] || {};
  const gap = !f.value && c.filled && r.required;
  const status = f.status === 'suggested' ? 'review' : f.value ? 'checked' : gap ? 'gap' : 'blank';
  const id = 'f-' + r.key.replace('.', '-');
  const long = (f.value || '').length > 34;
  const input = long ? `<textarea id="${id}" data-key="${r.key}" rows="${Math.ceil(f.value.length / 36)}">${esc(f.value)}</textarea>` : `<input id="${id}" data-key="${r.key}" value="${esc(f.value)}" autocomplete="off">`;
  const word = { review: '', checked: f.status === 'edited' ? 'Edited by you' : f.by || 'Accepted', gap: 'Not covered in the meeting', blank: r.required ? '' : 'Optional' }[status];
  return `<div class="field ${status}" id="row-${r.key.replace('.', '-')}" style="--i:${f.line ?? i}"><label for="${id}">${esc(r.label)}${r.person ? ` <i>${esc(r.person)}</i>` : ''}</label><div class="val">${input}</div><div class="meta">${f.line != null ? `<button type="button" class="src" data-act="to-line" data-key="${r.key}" aria-label="Show where ${esc(r.label)} was said">${esc(f.at || 'Source')}</button>` : ''}${status === 'review' ? `<button type="button" class="ok" data-act="accept" data-key="${r.key}" aria-label="Accept ${esc(r.label)} ${esc(r.person)}">Accept</button>` : `<span>${esc(word)}</span>`}</div>${f.other ? `<p class="clash"><span>The meeting now says <b>${esc(f.other.value)}</b></span><button type="button" class="ok" data-act="use-new" data-key="${r.key}">Use it</button><button type="button" class="quiet" data-act="keep" data-key="${r.key}">Keep mine</button></p>` : ''}</div>`;
}

function factfind(c) {
  const s = summary(c);
  const groups = [...new Set(s.rows.map((r) => r.section))];
  const bar = c.transcript && !c.filled
    ? `<p><b>Nothing filled in yet.</b> The meeting has ${parseTranscript(c.transcript).length} lines.</p><button type="button" class="btn hi" data-act="prefill">Pre-fill from meeting</button>`
    : !s.started ? '<p><b>Nothing filled in yet.</b> Paste a transcript, or type the answers yourself.</p>'
    : `<p>${s.open ? `<b>${plural(s.open, 'answer')} to review.</b> ` : '<b>Every answer is reviewed.</b> '}${s.missing.length ? `<a href="#/case/${c.id}/checks">${plural(s.missing.length, 'required answer')} missing</a>` : 'Nothing required is missing.'}</p>${s.review.length > 1 ? `<button type="button" class="btn" data-act="accept-all">Accept all ${s.review.length}</button>` : ''}`;
  const meeting = editing === 'transcript' || !c.transcript
    ? `<form class="paste" data-form="transcript"><label for="paste">One line per speaker, for example <code>01:25 Hannah: We offered £285,000.</code> Call the adviser "Adviser", and use made-up details only.</label><textarea id="paste" rows="18" spellcheck="false">${esc(c.transcript)}</textarea><div class="btns"><button class="btn" type="submit">Save and pre-fill</button>${c.transcript ? '<button type="button" class="quiet" data-act="cancel">Cancel</button>' : ''}</div></form>`
    : transcriptHtml(c);
  return `<div class="split ${justFilled ? 'filling' : ''}"><section class="meeting" aria-label="Meeting transcript"><div class="bar"><h2>${c.transcript ? `Meeting, ${day(c.met)}` : 'No meeting saved'}</h2>${c.transcript && editing !== 'transcript' ? '<button type="button" class="quiet" data-act="edit-transcript">Edit or paste</button>' : ''}</div>${meeting}</section>
  <section class="form" aria-label="Fact-find"><div class="bar sticky">${bar}</div>
  <div class="tools"><label for="tpl">Template <select id="tpl" data-act="template">${state.templates.map((t) => `<option value="${t.id}" ${t.id === c.template ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label><span><button type="button" class="quiet" data-act="csv">Export CSV</button><button type="button" class="quiet" data-act="json">Export JSON</button></span></div>
  ${groups.map((g) => `<fieldset><legend>${esc(g)}</legend>${s.rows.filter((r) => r.section === g).map((r, i) => fieldRow(c, r, i)).join('')}</fieldset>`).join('')}</section></div>`;
}

function checks(c) {
  const s = summary(c); const list = considerations(valuesOf(c), c.applicants);
  const has = (t) => c.actions.some((a) => a.text === t);
  const source = (keys) => keys.map((k) => [k, c.facts[k]]).filter(([, f]) => f?.line != null).map(([k, f]) => `<button type="button" class="src" data-act="to-line" data-key="${k}" aria-label="Show source at ${esc(f.at)}">${esc(f.at)}</button>`).join('');
  return `<div class="two"><section><h2>${s.missing.length ? `${plural(s.missing.length, 'question')} the meeting did not cover` : 'The meeting covered every required question'}</h2>${s.missing.length ? `<ul class="asks">${s.missing.map((m) => `<li><b>${esc(m.label)}${m.person ? ` (${esc(m.person)})` : ''}</b><p>${esc(m.ask || 'Ask the client and add the answer to the fact-find.')}</p></li>`).join('')}</ul><a class="btn" href="#/case/${c.id}/documents/email">See them in the client email</a>` : ''}</section>
  <section><h2>${list.length ? `${plural(list.length, 'point')} to research` : 'Nothing stands out to research'}</h2><p class="hint">Prompts worked out from the fact-find. They are not lender criteria and not advice.</p><ul class="points">${list.map((x) => `<li><div><b>${esc(x.title)}</b><p>${esc(x.why)}</p></div><div class="acts">${source(x.keys)}<button type="button" class="quiet" data-act="todo" data-id="${x.id}" ${has(x.title) ? 'disabled' : ''}>${has(x.title) ? 'On the list' : 'Add to to-do'}</button></div></li>`).join('')}</ul></section></div>`;
}

const docLines = (c, d) => c.docs[d.id]?.lines || d.build(c, valuesOf(c), summary(c).missing);

function documents(c, which) {
  const d = DOCS.find((x) => x.id === which) || DOCS[0]; const doc = c.docs[d.id] || {}; const s = summary(c); const lines = docLines(c, d);
  const open = lines.filter((l) => l.startsWith('[Adviser to complete')).length;
  const block = s.open ? `${plural(s.open, 'answer')} still to review in the fact-find.` : open ? `${plural(open, 'part')} still for the adviser to write.` : '';
  const edit = editing === d.id; const stale = doc.lines && doc.basis !== stamp(c);
  return `<div class="docs"><ul class="doclist">${DOCS.map((x) => `<li><a href="#/case/${c.id}/documents/${x.id}" ${x.id === d.id ? 'aria-current="page"' : ''}>${x.name}<small>${c.docs[x.id]?.approved ? `Approved, version ${c.docs[x.id].version}` : c.docs[x.id]?.lines ? 'Draft, edited' : 'Draft'}</small></a></li>`).join('')}</ul>
  <div><div class="bar">${doc.approved ? `<p><b>Approved.</b> Version ${doc.version} is locked.</p><button type="button" class="quiet" data-act="reopen" data-doc="${d.id}">Make a new version</button>` : `<p>${block ? `<b>Not ready to approve.</b> ${block}` : '<b>Ready to approve.</b> Read it through first.'}</p><button type="button" class="btn" data-act="approve" data-doc="${d.id}" ${block || edit ? 'disabled' : ''}>Approve</button>`}</div>
  <div class="tools"><span>${doc.approved ? '' : edit ? `<button type="button" class="btn" data-act="save-doc" data-doc="${d.id}">Save changes</button><button type="button" class="quiet" data-act="cancel">Cancel</button>` : `<button type="button" class="quiet" data-act="edit-doc" data-doc="${d.id}">Edit</button>${doc.lines ? `<button type="button" class="quiet" data-act="rebuild" data-doc="${d.id}">Rebuild from fact-find</button>` : ''}`}</span><span><button type="button" class="quiet" data-act="copy" data-doc="${d.id}">Copy text</button><button type="button" class="quiet" data-act="word" data-doc="${d.id}">Word file</button><button type="button" class="quiet" data-act="print">Print or PDF</button></span></div>
  ${stale ? `<p class="warn">The fact-find has changed since this version was ${doc.approved ? 'approved' : 'edited'}. ${doc.approved ? 'Make a new version, then rebuild it,' : 'Rebuild it from the fact-find'} if the change matters.</p>` : ''}<article class="paper" id="paper" ${edit ? 'contenteditable="true" role="textbox" aria-multiline="true" aria-label="Edit the draft"' : ''}>${toHtml(lines)}</article></div></div>`;
}

const historyTab = (c) => `<ol class="log">${c.log.map(([t, who, text]) => `<li><time>${day(t.slice(0, 10))}, ${t.slice(11)}</time><b>${esc(who)}</b><p>${esc(text)}</p></li>`).join('')}</ol>`;

function casePage(c, tab = 'factfind', sub) {
  const f = figures(valuesOf(c)); const s = summary(c); const points = considerations(valuesOf(c), c.applicants).length + s.missing.length;
  const cell = (label, value) => `<div><dt>${label}</dt><dd>${value || 'Not known'}</dd></div>`;
  const tabs = [['factfind', 'Fact-find'], ['checks', `Checks${s.started ? ` (${points})` : ''}`], ['documents', 'Documents'], ['history', 'History']];
  const body = tab === 'factfind' ? factfind(c) : !s.started ? `<p class="pad">Pre-fill the fact-find first. <a href="#/case/${c.id}">Open the meeting</a></p>` : tab === 'checks' ? checks(c) : tab === 'documents' ? documents(c, sub) : historyTab(c);
  return `<header class="case"><div class="who"><h1>${esc(c.title)}</h1><p>${esc(c.kind)}</p></div>
  <dl class="figs">${cell(f.purchase ? 'Purchase price' : 'Estimated value', f.price && gbp(f.price))}${f.purchase ? cell('Deposit', f.deposit != null && gbp(f.deposit)) : ''}${cell('Loan', f.loan && gbp(f.loan))}${cell('Loan to value', f.ltv && f.ltv.toFixed(1) + '%')}</dl>
  <ol class="stages" aria-label="Case stage">${STAGES.map((x, i) => `<li><button type="button" data-act="stage" data-i="${i}" class="${i < c.stage ? 'past' : ''}" ${i === c.stage ? 'aria-current="step"' : ''}>${x}</button></li>`).join('')}</ol></header>
  <nav class="tabs" aria-label="Case sections">${tabs.map(([id, name]) => `<a href="#/case/${c.id}/${id}" ${id === tab ? 'aria-current="page"' : ''}>${name}</a>`).join('')}</nav>
  <div class="body">${body}</div>`;
}

function templatesPage(id) {
  const t = state.templates.find((x) => x.id === id) || state.templates[0];
  return `<div class="pad"><h1>Fact-find templates</h1><p class="lede">Each firm can switch questions off, rename them or add its own. Changes apply at once to every case that uses the template.</p>
  <nav class="tabs plain" aria-label="Templates">${state.templates.map((x) => `<a href="#/templates/${x.id}" ${x.id === t.id ? 'aria-current="page"' : ''}>${esc(x.name)}</a>`).join('')}</nav>
  <div class="two wide"><div>${t.sections.map((s, si) => `<fieldset class="tpl"><legend>${esc(s.title)}</legend>${s.fields.map((f, fi) => `<div class="${f.off ? 'off' : ''}"><input aria-label="Name of the question" data-act="rename" data-t="${t.id}" data-s="${si}" data-f="${fi}" value="${esc(f.label)}"><label><input type="checkbox" data-act="use" data-t="${t.id}" data-s="${si}" data-f="${fi}" ${f.off ? '' : 'checked'}>Ask</label><label><input type="checkbox" data-act="require" data-t="${t.id}" data-s="${si}" data-f="${fi}" ${f.required ? 'checked' : ''} ${f.off ? 'disabled' : ''}>Required</label></div>`).join('')}</fieldset>`).join('')}</div>
  <form class="add" data-form="field" data-t="${t.id}"><h2>Add a question</h2><label for="n-label">Question name<input id="n-label" required maxlength="60" placeholder="Smoker"></label><label for="n-listen">Words to listen for, separated by commas<input id="n-listen" maxlength="120" placeholder="smoke, smoker, vape"></label><label for="n-sec">Section<select id="n-sec">${t.sections.map((s, i) => `<option value="${i}">${esc(s.title)}</option>`).join('')}</select></label><label class="check"><input type="checkbox" id="n-req">Required</label><button class="btn" type="submit">Add question</button><button type="button" class="quiet" data-act="tpl-json" data-t="${t.id}">Download template as JSON</button></form></div></div>`;
}

const about = () => `<div class="pad about"><h1>What this demo shows, and what it leaves out</h1><p class="lede">It covers one path from start to finish: a client meeting becomes a fact-find that an adviser has checked, with the open questions and first drafts that follow from it.</p>
  <div class="two"><section><h2>Working now</h2><ul><li>Pre-filling 2 sample meetings, with the exact words behind each answer</li><li>Editing the transcript, or pasting another one, and filling the form again</li><li>Accepting and correcting answers, with a history of every change</li><li>Asking again when a changed transcript contradicts an answer that was already checked</li><li>Templates that a firm can change without a developer</li><li>Missing questions and points to research, worked out from the answers</li><li>Drafts that cannot be approved while answers are unreviewed</li><li>Export to CSV, JSON, Word and PDF</li></ul></section>
  <section><h2>Simplified here, built properly in the MVP</h2><ul><li>Reading the meeting uses fixed rules, so it copes well with the two samples and only partly with other wording. The MVP would use a language model behind the same screens, with the same source links and the same review step.</li><li>It starts from a finished transcript. The MVP would create one from a recording.</li><li>There is one user and no login. The MVP needs accounts, roles and separate data for each firm.</li><li>Data sits in this browser. The MVP needs a database, encryption, backups and a retention policy.</li></ul></section></div>
  <p>All people, figures and meetings are made up, and the demo's date is fixed at 23 December 2026. The prompts and drafts are examples for an adviser to check, not mortgage advice. Built by ACHENG STUDIO.</p></div>`;

/* ---------- routing ---------- */

function route() { const [page = 'today', a, b, d] = location.hash.replace(/^#\//, '').split('/').map(decodeURIComponent); return { page: page || 'today', a, b, d }; }
// Finds the same control again after the page has been redrawn.
const selectorOf = (el) => (!el || el === document.body ? '' : el.id ? '#' + CSS.escape(el.id) : Object.entries(el.dataset).map(([k, v]) => `[data-${k}="${CSS.escape(v)}"]`).join(''));
function render(keep) {
  const r = route(); const y = scrollY; const box = $('.meeting .lines')?.scrollTop;
  const had = keep && document.activeElement; const key = selectorOf(had); const caret = had?.selectionStart != null && [had.selectionStart, had.selectionEnd];
  const typed = editing === 'transcript' ? $('#paste')?.value : null; const drafted = editing && $('#paper[contenteditable]')?.innerHTML;
  const c = r.page === 'case' && state.cases.find((x) => x.id === r.a);
  $('#main').innerHTML = c ? casePage(c, r.b, r.d) : r.page === 'cases' ? casesPage() : r.page === 'templates' ? templatesPage(r.a) : r.page === 'about' ? about() : today();
  document.title = c ? `${c.title} | Fact-find demo` : 'Fact-find demo';
  for (const l of document.querySelectorAll('[data-nav]')) { if (l.dataset.nav === (c ? 'cases' : r.page)) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current'); }
  if (!keep) { scrollTo(0, 0); return; }
  if (typed != null && $('#paste')) $('#paste').value = typed;
  if (drafted && $('#paper[contenteditable]')) $('#paper').innerHTML = drafted;
  if (box && $('.meeting .lines')) $('.meeting .lines').scrollTop = box;
  const el = key && $(key);
  if (el) { el.focus({ preventScroll: true }); if (caret && el.selectionStart != null) el.setSelectionRange(...caret); }
  scrollTo(0, y);
}
const current = () => state.cases.find((x) => x.id === route().a);
let toastTimer;
function toast(text) { const t = $('#live'); t.textContent = text; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200); }
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast(`${name} downloaded`); }
function done(text) { save(); render(true); if (text) toast(text); }
// After typing, wait until the click or Tab that ended it has landed. Redrawing at once would swallow it.
let pressed = false;
addEventListener('pointerdown', () => { pressed = true; }, true);
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { pressed = false; }, true);
function later(text) { save(); if (text) toast(text); const go = () => setTimeout(() => render(true)); if (pressed) addEventListener('pointerup', go, { once: true }); else go(); }

function showLine(key) {
  const fact = current().facts[key]; const line = $(`#line-${(fact.other || fact).line}`); if (!line) return;
  document.querySelectorAll('.now').forEach((e) => e.classList.remove('now'));
  const box = $('.lines');
  const stacked = matchMedia('(max-width: 860px)').matches; // the meeting sits above the form, so bring it back into view
  box.scrollTo({ top: line.offsetTop - box.clientHeight / 3, behavior: stacked ? 'auto' : SMOOTH });
  if (stacked) $('.meeting').scrollIntoView({ block: 'start', behavior: SMOOTH });
  line.querySelector(`mark[data-keys~="${key}"]`)?.classList.add('now');
  $(`#row-${key.replace('.', '-')}`)?.classList.add('now');
}
function showField(key) {
  document.querySelectorAll('.now').forEach((e) => e.classList.remove('now'));
  const row = $(`#row-${key.replace('.', '-')}`); if (!row) return;
  row.classList.add('now'); row.scrollIntoView({ block: 'center', behavior: SMOOTH }); row.querySelector('input,textarea').focus({ preventScroll: true });
}

function answers(c) { return rowsOf(c).map((r) => { const f = c.facts[r.key] || {}; return { section: r.section, applicant: r.person, question: r.label, answer: f.value || '', status: f.value ? f.status : 'missing', said_at: f.at || '', words: f.quote || '' }; }); }

/* ---------- events ---------- */

const actions = {
  reset() { localStorage.removeItem(STORE); state = fresh(); editing = null; location.hash = '#/today'; render(); toast('The demo is back to its starting point'); },
  prefill() { const c = current(); const n = runPrefill(c); justFilled = true; done(`${plural(n, 'answer')} filled in from the meeting`); setTimeout(() => { justFilled = false; $('.split')?.classList.remove('filling'); }, 3000); },
  accept(el) { const c = current(); const r = rowsOf(c).find((x) => x.key === el.dataset.key); c.facts[r.key].status = 'accepted'; log(c, 'Adviser', `Accepted ${r.label.toLowerCase()}${r.person ? ` (${r.person})` : ''}: ${c.facts[r.key].value}`); done();
    const rows = [...document.querySelectorAll('.field')]; const at = rows.findIndex((x) => x.id === 'row-' + r.key.replace('.', '-'));
    const next = [...rows.slice(at + 1), ...rows.slice(0, at)].find((x) => x.classList.contains('review'));
    if (next) { next.scrollIntoView({ block: 'nearest' }); $('.ok', next).focus({ preventScroll: true }); } },
  'use-new'(el) { const c = current(); const r = rowsOf(c).find((x) => x.key === el.dataset.key); const f = c.facts[r.key]; log(c, 'Adviser', `Changed ${r.label.toLowerCase()}${r.person ? ` (${r.person})` : ''} from ${f.value} to ${f.other.value}, as the meeting now says`); c.facts[r.key] = { ...f.other, said: f.other.value, status: 'accepted' }; done('Answer updated'); },
  keep(el) { const c = current(); const r = rowsOf(c).find((x) => x.key === el.dataset.key); const f = c.facts[r.key]; log(c, 'Adviser', `Kept ${r.label.toLowerCase()}${r.person ? ` (${r.person})` : ''} as ${f.value}, although the meeting now says ${f.other.value}`); f.said = f.other.value; delete f.other; done('Your answer is kept'); },
  'accept-all'() { const c = current(); const list = summary(c).review; list.forEach((r) => { c.facts[r.key].status = 'accepted'; }); log(c, 'Adviser', `Accepted ${plural(list.length, 'answer')} together`); done(`${plural(list.length, 'answer')} accepted`); },
  'to-line'(el) { const c = current(); if (route().b && route().b !== 'factfind') { location.hash = `#/case/${c.id}`; setTimeout(() => showLine(el.dataset.key), 60); } else showLine(el.dataset.key); },
  'to-field'(el) { showField(el.dataset.keys.split(' ')[0]); },
  'edit-transcript'() { editing = 'transcript'; render(true); $('#paste').focus(); },
  cancel() { editing = null; render(true); },
  stage(el) { const c = current(); const i = Number(el.dataset.i); if (i === c.stage) return; c.stage = i; log(c, 'Adviser', `Stage changed to ${STAGES[i]}`); done(`Stage changed to ${STAGES[i]}`); },
  todo(el) { const c = current(); const x = considerations(valuesOf(c), c.applicants).find((k) => k.id === el.dataset.id); c.actions.push({ text: x.title, due: '2026-12-29' }); log(c, 'Adviser', `Added to to-do: ${x.title}`); done('Added to the to-do list'); },
  csv() { const c = current(); const q = (s) => `"${String(s).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`; const rows = answers(c); download(`${c.id}-fact-find.csv`, '\ufeff' + [Object.keys(rows[0]).join(','), ...rows.map((r) => Object.values(r).map(q).join(','))].join('\r\n'), 'text/csv'); log(c, 'Adviser', 'Exported the fact-find as CSV'); save(); },
  json() { const c = current(); download(`${c.id}-fact-find.json`, JSON.stringify({ case: c.title, type: c.kind, stage: STAGES[c.stage], template: templateOf(c).name, met: c.met, answers: answers(c) }, null, 2), 'application/json'); log(c, 'Adviser', 'Exported the fact-find as JSON'); save(); },
  approve(el) { const c = current(); const d = DOCS.find((x) => x.id === el.dataset.doc); const old = c.docs[d.id] || {}; c.docs[d.id] = { lines: docLines(c, d), approved: true, version: (old.version || 0) + 1, basis: stamp(c) }; log(c, 'Adviser', `Approved ${d.name.toLowerCase()}, version ${c.docs[d.id].version}`); done(`${d.name} approved and locked`); },
  reopen(el) { const c = current(); c.docs[el.dataset.doc].approved = false; log(c, 'Adviser', `Opened a new version of ${DOCS.find((x) => x.id === el.dataset.doc).name.toLowerCase()}`); done(); },
  'edit-doc'(el) { editing = el.dataset.doc; render(true); $('#paper').focus(); },
  'save-doc'(el) { const c = current(); const lines = []; for (const n of $('#paper').children) { if (n.tagName === 'UL') for (const li of n.children) for (const t of li.innerText.split('\n')) { if (t.trim()) lines.push('- ' + t.trim()); } else for (const t of n.innerText.split('\n')) if (t.trim()) lines.push((n.tagName === 'H3' ? '# ' : '') + t.trim()); } editing = null; c.docs[el.dataset.doc] = { ...c.docs[el.dataset.doc], lines, basis: stamp(c) }; log(c, 'Adviser', `Edited ${DOCS.find((x) => x.id === el.dataset.doc).name.toLowerCase()}`); done('Changes saved'); },
  rebuild(el) { const c = current(); const { version } = c.docs[el.dataset.doc]; c.docs[el.dataset.doc] = version ? { version } : {}; log(c, 'Adviser', `Rebuilt ${DOCS.find((x) => x.id === el.dataset.doc).name.toLowerCase()} from the fact-find`); done('Draft rebuilt from the fact-find'); },
  async copy(el) { const c = current(); const text = docLines(c, DOCS.find((x) => x.id === el.dataset.doc)).map((l) => l.replace(/^# /, '\n')).join('\n'); try { await navigator.clipboard.writeText(text); toast('Text copied'); } catch { toast('Your browser blocked copying. Select the text instead.'); } },
  word(el) { const c = current(); const d = DOCS.find((x) => x.id === el.dataset.doc); download(`${c.id}-${d.id}.doc`, `<html><head><meta charset="utf-8"><style>body{font:11pt Calibri,Arial}h2{font-size:16pt}h3{font-size:12pt}</style></head><body>${toHtml(docLines(c, d))}</body></html>`, 'application/msword'); },
  print() { window.print(); },
  'tpl-json'(el) { const t = state.templates.find((x) => x.id === el.dataset.t); download(`${t.id}-template.json`, JSON.stringify(t, null, 2), 'application/json'); },
};

document.addEventListener('click', (e) => { const el = e.target.closest('[data-act]'); if (el && !el.matches('input,select') && actions[el.dataset.act]) actions[el.dataset.act](el); });
document.addEventListener('keydown', (e) => { if (e.target.matches?.('mark') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); actions['to-field'](e.target); } });
document.addEventListener('change', (e) => {
  const el = e.target; const d = el.dataset;
  if (d.key) { // an answer was typed or corrected
    const c = current(); const old = c.facts[d.key] || {}; const value = el.value.trim(); if (value === (old.value || '')) return;
    const r = rowsOf(c).find((x) => x.key === d.key); const name = r.label.toLowerCase() + (r.person ? ` (${r.person})` : '');
    if (value) { c.facts[d.key] = { ...old, value, status: 'edited' }; delete c.facts[d.key].by; delete c.facts[d.key].other; } else delete c.facts[d.key];
    log(c, 'Adviser', !value ? `Cleared ${name}` : old.value ? `Changed ${name} from ${old.value} to ${value}` : `Added ${name}: ${value}`); later();
  } else if (d.act === 'done') { const c = state.cases.find((x) => x.id === d.case); c.actions[d.i].done = true; log(c, 'Adviser', `Done: ${c.actions[d.i].text}`); later('Marked as done'); }
  else if (d.act === 'template') { const c = current(); c.template = el.value; log(c, 'Adviser', `Template changed to ${templateOf(c).name}`); if (c.filled) runPrefill(c); later(`Now using ${templateOf(c).name}`); }
  else if (['rename', 'use', 'require'].includes(d.act)) {
    const f = state.templates.find((t) => t.id === d.t).sections[d.s].fields[d.f];
    if (d.act === 'rename') f.label = el.value.trim() || f.label; else if (d.act === 'use') f.off = !el.checked; else f.required = el.checked;
    later('Template saved');
  }
});
document.addEventListener('input', (e) => { if (e.target.id === 'q') { const q = e.target.value; const box = document.createElement('div'); box.innerHTML = casesPage(q); $('#results').replaceWith($('#results', box)); } });
document.addEventListener('submit', (e) => {
  e.preventDefault(); const form = e.target;
  if (form.dataset.form === 'transcript') {
    const c = current(); const text = $('#paste').value.trim();
    if (!parseTranscript(text).length) { toast('No lines found. Start each line with a name and a colon.'); return; }
    c.transcript = text; editing = null; log(c, 'Adviser', 'Changed the transcript'); runPrefill(c); const { open } = summary(c); done(open ? `${plural(open, 'answer')} to review` : 'Nothing new to review in this transcript');
  } else if (form.dataset.form === 'case') {
    const names = $('#new-names').value.split(',').map((n) => n.trim()).filter(Boolean).slice(0, 2); if (!names.length) return;
    const t = state.templates.find((x) => x.id === $('#new-tpl').value);
    const c = { id: 'c' + Date.now().toString(36), title: names.join(' and '), applicants: names, kind: t.name, template: t.id, stage: 0, met: TODAY, transcript: '', facts: {}, docs: {}, actions: [], log: [] };
    log(c, 'Adviser', 'Case created'); state.cases.unshift(c); save(); location.hash = `#/case/${c.id}`;
  } else if (form.dataset.form === 'field') {
    const t = state.templates.find((x) => x.id === form.dataset.t); const label = $('#n-label').value.trim(); if (!label) return;
    t.sections[$('#n-sec').value].fields.push({ id: 'own' + Date.now().toString(36), label, listen: $('#n-listen').value.trim(), required: $('#n-req').checked });
    for (const c of state.cases) if (c.template === t.id && c.filled) runPrefill(c);
    done(`"${label}" added to ${t.name}`);
  }
});
document.addEventListener('paste', (e) => { if (e.target.closest?.('#paper')) { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); } });
addEventListener('hashchange', () => { editing = null; render(); $('#main').focus({ preventScroll: true }); });

state = load(); save(); render();
