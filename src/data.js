// Sample data for the demo. Every client, figure and meeting here is made up.

// The demo runs on a fixed date so ages, deadlines and "in August this year" always agree.
export const TODAY = '2026-12-23';
export const ADVISER = 'Sam Whitfield'; // signs the drafts; a real build would use the person signed in

export const STAGES = ['Fact-find', 'Research', 'Recommendation', 'Application', 'Offer'];

const pryce = `
00:12 Adviser: Thanks both for your time. I'm recording this so I can complete your fact-find. Are you both happy with that?
00:19 Hannah: Yes, that's fine.
00:20 Owen: Yep, fine with me.
00:31 Adviser: Let's start with the basics. Full names and dates of birth, please.
00:36 Hannah: Hannah Louise Pryce, 14 May 1995.
00:41 Owen: Owen Pryce, 2 February 1992.
00:52 Adviser: Are you both UK citizens, and is there anyone who depends on you?
00:58 Hannah: Both British, yes. We have one little girl, she's three.
01:06 Adviser: Where are you living now, and since when?
01:10 Owen: We rent a flat in Beeston. We moved in June 2024.
01:22 Adviser: And the place you're buying?
01:25 Hannah: It's a three-bed semi in Arnold. We offered £285,000 and they accepted last week.
01:34 Adviser: Is it freehold?
01:36 Hannah: Freehold, yes. Built in the sixties, I think.
01:44 Adviser: How much deposit do you have?
01:48 Owen: £42,750 altogether. My parents are giving us £20,000 of that, the rest is our savings.
01:59 Adviser: Is your parents' money a gift or a loan?
02:02 Owen: It's a gift. They don't want it back.
02:11 Adviser: Let's talk about work. Hannah?
02:14 Hannah: I'm a physiotherapist at an NHS trust, permanent, since March 2021. My basic is £38,500.
02:25 Adviser: Any overtime or allowances?
02:28 Hannah: Overtime, about £200 a month, but it isn't guaranteed.
02:37 Adviser: And Owen, what do you do?
02:39 Owen: I'm a site supervisor for a building firm, £34,000 a year. I only started in August this year, so I'm on probation until February.
02:53 Adviser: Is there a bonus?
02:55 Owen: They said up to £3,000 a year, but I haven't had one yet.
03:08 Adviser: What goes out each month? Loans, cards, car finance, childcare.
03:14 Owen: Car finance, £245 a month. It ends in August 2028.
03:21 Hannah: Nursery is £620 a month. And I've got about £1,200 on a credit card.
03:33 Adviser: Any missed payments, defaults or court judgments in the last six years?
03:39 Owen: I missed a phone bill in April this year. I paid it the month after. Nothing else.
03:50 Adviser: How long would you like to pay the mortgage over?
03:54 Hannah: 35 years, to keep the payments down.
04:01 Adviser: And when do you each plan to stop working?
04:05 Owen: 68, when the state pension starts.
04:08 Hannah: Same for me.
04:17 Adviser: Would you rather know exactly what you'll pay, or are you comfortable with payments moving up and down?
04:24 Hannah: Fixed, definitely. Five years if we can.
04:29 Owen: We can't go much over £1,350 a month.
04:40 Adviser: Do you expect anything to change? Family, jobs, moving again?
04:45 Hannah: We might try for a second baby in the next couple of years.
05:02 Adviser: Do you have life cover, or cover if one of you is too ill to work?
05:07 Hannah: I get death in service through the NHS. Owen has nothing.
05:16 Adviser: Thanks. I'll send you a list of documents and anything I still need.`;

const osei = `
00:09 Adviser: Morning Daniel. I'm recording this so I can fill in your file. Is that OK?
00:14 Daniel: Yes, go ahead.
00:21 Adviser: Can you confirm your full name and date of birth?
00:25 Daniel: Daniel Kwame Osei, 23 September 1984.
00:34 Adviser: And your residency status?
00:37 Daniel: I have indefinite leave to remain.
00:45 Adviser: Does anyone depend on you financially?
00:48 Daniel: Two kids, nine and six. They're with me half the week. I pay their mum £350 a month.
01:02 Adviser: Tell me about the mortgage you have now.
01:06 Daniel: I owe £268,000 and the fixed rate ends on 31 March 2027.
01:17 Adviser: Is there an early repayment charge?
01:20 Daniel: Yes, 1% until the end of March.
01:28 Adviser: What do you think the property is worth?
01:31 Daniel: About £410,000. It's a two-bed flat in Leeds, leasehold, with 78 years left on the lease.
01:44 Adviser: Do you want to borrow any more?
01:47 Daniel: £25,000, for a new kitchen and bathroom.
01:58 Adviser: What do you do for work?
02:01 Daniel: I'm a self-employed electrician. I went out on my own in May 2025.
02:09 Adviser: What did your first accounts show?
02:12 Daniel: Net profit of £52,400 for the period to 5 April 2026. Before that I was employed doing the same job.
02:26 Adviser: Any loans, cards or car finance?
02:29 Daniel: Van finance, £310 a month, it finishes in November 2027. No cards.
02:41 Adviser: Any problems with credit?
02:44 Daniel: One default from 2022, £480. I settled it in 2023.
02:55 Adviser: How long is left on the mortgage?
02:58 Daniel: 21 years. I'd like to keep it the same.
03:06 Adviser: When do you want to retire?
03:08 Daniel: 65, ideally.
03:15 Adviser: Fixed or variable?
03:18 Daniel: Fixed, but only two years. I might sell when the kids change schools.
03:29 Adviser: What could you comfortably pay each month?
03:33 Daniel: £1,900 at the most.
03:41 Adviser: Is there anything going on that makes this harder for you, so I can adjust how we do things?
03:48 Daniel: My dad died in September, so please put everything in writing. I'm not taking much in.
04:01 Adviser: I'm sorry to hear that. I'll put everything in writing.
04:09 Adviser: Do you have any life cover?
04:12 Daniel: A policy for £150,000 from when I bought the flat.
04:21 Adviser: Thank you. I'll send you a list of what I need.`;

// Fact-find templates are plain data. A firm can switch fields off, rename them or add its own
// without a code change. `each` repeats a field for every applicant.
export const TEMPLATES = [
  {
    id: 'purchase', name: 'Purchase, full fact-find',
    sections: [
      { title: 'Applicants', fields: [
        { id: 'consent', label: 'Agreed to recording', required: true },
        { id: 'name', label: 'Full name', each: true, required: true },
        { id: 'dob', label: 'Date of birth', each: true, required: true },
        { id: 'residency', label: 'Nationality or residency', required: true },
        { id: 'dependants', label: 'Dependants', required: true },
        { id: 'address', label: 'Current home', required: true },
        { id: 'addressSince', label: 'Living there since', required: true },
        { id: 'prevAddress', label: 'Previous address', required: true, ask: 'Where did you live before this, and from when? We need three years of addresses.' } ] },
      { title: 'Property and loan', fields: [
        { id: 'propertyType', label: 'Property', required: true },
        { id: 'tenure', label: 'Tenure', required: true },
        { id: 'price', label: 'Purchase price', required: true },
        { id: 'deposit', label: 'Total deposit', required: true },
        { id: 'gift', label: 'Gifted part of deposit', required: false },
        { id: 'term', label: 'Term', required: true },
        { id: 'deal', label: 'Preferred deal', required: true },
        { id: 'budget', label: 'Highest comfortable payment', required: true } ] },
      { title: 'Work and income', fields: [
        { id: 'job', label: 'Job', each: true, required: true },
        { id: 'employment', label: 'Employment status', each: true, required: true },
        { id: 'start', label: 'Started', each: true, required: true },
        { id: 'basic', label: 'Basic income', each: true, required: true },
        { id: 'extra', label: 'Overtime, bonus or commission', each: true, required: false },
        { id: 'retire', label: 'Planned retirement age', each: true, required: true } ] },
      { title: 'Commitments and credit', fields: [
        { id: 'vehicle', label: 'Vehicle finance', required: false },
        { id: 'childcare', label: 'Childcare', required: false },
        { id: 'cards', label: 'Credit cards', required: true },
        { id: 'studentLoan', label: 'Student loans', required: true, ask: 'Do either of you repay a student loan? If so, which plan?' },
        { id: 'credit', label: 'Credit history', required: true } ] },
      { title: 'Plans, protection and support', fields: [
        { id: 'changes', label: 'Expected changes', required: true },
        { id: 'cover', label: 'Life and illness cover', required: true },
        { id: 'will', label: 'Wills', required: false },
        { id: 'support', label: 'Support needs', required: true, ask: 'Is there anything going on at the moment that makes this harder for you, or a way you would like us to keep in touch?' } ] },
    ],
  },
  {
    id: 'remortgage', name: 'Remortgage, short form',
    sections: [
      { title: 'Applicants', fields: [
        { id: 'consent', label: 'Agreed to recording', required: true },
        { id: 'name', label: 'Full name', each: true, required: true },
        { id: 'dob', label: 'Date of birth', each: true, required: true },
        { id: 'residency', label: 'Nationality or residency', required: true },
        { id: 'dependants', label: 'Dependants', required: true } ] },
      { title: 'Current mortgage and property', fields: [
        { id: 'balance', label: 'Balance owed', required: true },
        { id: 'rateEnds', label: 'Current rate ends', required: true },
        { id: 'erc', label: 'Early repayment charge', required: true },
        { id: 'price', label: 'Estimated value', required: true },
        { id: 'propertyType', label: 'Property', required: true },
        { id: 'tenure', label: 'Tenure', required: true },
        { id: 'lease', label: 'Years left on lease', required: false },
        { id: 'borrowMore', label: 'Extra borrowing', required: false },
        { id: 'term', label: 'Term', required: true },
        { id: 'deal', label: 'Preferred deal', required: true },
        { id: 'budget', label: 'Highest comfortable payment', required: true } ] },
      { title: 'Work and income', fields: [
        { id: 'job', label: 'Job', each: true, required: true },
        { id: 'employment', label: 'Employment status', each: true, required: true },
        { id: 'start', label: 'Started', each: true, required: true },
        { id: 'profit', label: 'Net profit', each: true, required: false },
        { id: 'retire', label: 'Planned retirement age', each: true, required: true } ] },
      { title: 'Commitments and credit', fields: [
        { id: 'vehicle', label: 'Vehicle finance', required: false },
        { id: 'maintenance', label: 'Child maintenance', required: false },
        { id: 'cards', label: 'Credit cards', required: true },
        { id: 'credit', label: 'Credit history', required: true } ] },
      { title: 'Protection and support', fields: [
        { id: 'cover', label: 'Life and illness cover', required: true },
        { id: 'buildings', label: 'Buildings insurance', required: true, ask: 'Who insures the building, you or the freeholder?' },
        { id: 'support', label: 'Support needs', required: true } ] },
    ],
  },
];

const known = (o) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value, status: 'accepted', by: 'Entered by adviser' }]));

export const CASES = [
  {
    id: 'pryce', title: 'Hannah and Owen Pryce', applicants: ['Hannah', 'Owen'], kind: 'First-time buyers, purchase',
    template: 'purchase', stage: 0, met: '2026-12-22', transcript: pryce.trim(), facts: {},
    actions: [{ text: 'Review the fact-find from the 22 December meeting', due: '2026-12-23' }],
    log: [['2026-12-22 10:05', 'System', 'Meeting saved, 5 min 21 s, 3 speakers']],
  },
  {
    id: 'osei', title: 'Daniel Osei', applicants: ['Daniel'], kind: 'Remortgage with extra borrowing',
    template: 'remortgage', stage: 0, met: '2026-12-21', transcript: osei.trim(), facts: {}, autofill: true,
    actions: [{ text: 'Send the document list by email, not by phone', due: '2026-12-24' }],
    log: [['2026-12-21 15:40', 'System', 'Meeting saved, 4 min 26 s, 2 speakers']],
  },
  {
    id: 'kowalczyk', title: 'Marta Kowalczyk', applicants: ['Marta'], kind: 'Home mover, purchase',
    template: 'purchase', stage: 2, met: '2026-12-10', transcript: '',
    facts: known({ consent: 'Yes', 'name.0': 'Marta Kowalczyk', 'dob.0': '8 November 1988', residency: 'Settled status', dependants: 'None', address: 'Owns a flat in Reading', addressSince: 'April 2019', prevAddress: 'Not needed', propertyType: 'Two-bed terrace in Reading', tenure: 'Freehold', price: '£340,000', deposit: '£119,000', term: '25 years', deal: 'Fixed, 5 years', budget: '£1,500 a month', 'job.0': 'Accountant', 'employment.0': 'Permanent', 'start.0': 'January 2018', 'basic.0': '£58,200', 'retire.0': '66', cards: 'None', studentLoan: 'None', credit: 'No missed payments', changes: 'None expected', cover: 'Life cover for £200,000', support: 'None raised' }),
    actions: [{ text: 'Approve the recommendation letter', due: '2026-12-23' }],
    log: [['2026-12-10 11:30', 'Adviser', 'Fact-find completed by hand'], ['2026-12-17 16:12', 'Adviser', 'Stage changed to Recommendation']],
  },
  {
    id: 'reid', title: 'Callum Reid', applicants: ['Callum'], kind: 'Remortgage',
    template: 'remortgage', stage: 1, met: '2026-12-15', transcript: '',
    facts: known({ consent: 'Yes', 'name.0': 'Callum Reid', 'dob.0': '19 March 1979', residency: 'British', dependants: '1 child, aged 14', balance: '£131,500', rateEnds: '28 February 2027', erc: 'None after 28 February', price: '£265,000', propertyType: 'Three-bed semi in Derby', tenure: 'Freehold', term: '14 years', deal: 'Fixed, 3 years', budget: '£1,150 a month', 'job.0': 'Train driver', 'employment.0': 'Permanent', 'start.0': 'September 2009', 'retire.0': '62', cards: '£400', credit: 'No missed payments', cover: 'None', buildings: 'Own policy', support: 'None raised' }),
    actions: [{ text: 'Shortlist products before the rate ends', due: '2026-12-30' }],
    log: [['2026-12-15 09:45', 'Adviser', 'Fact-find completed by hand'], ['2026-12-18 14:02', 'Adviser', 'Stage changed to Research']],
  },
  {
    id: 'rahman', title: 'Aisha Rahman and Tom Whitlock', applicants: ['Aisha', 'Tom'], kind: 'Home movers, purchase',
    template: 'purchase', stage: 3, met: '2026-11-24', transcript: '',
    facts: known({ consent: 'Yes, both', 'name.0': 'Aisha Rahman', 'name.1': 'Tom Whitlock', 'dob.0': '30 July 1990', 'dob.1': '11 January 1989', residency: 'Both British', dependants: '2 children, aged 5 and 1', address: 'Own a house in Stockport', addressSince: 'October 2020', prevAddress: 'Not needed', propertyType: 'Four-bed detached in Marple', tenure: 'Freehold', price: '£465,000', deposit: '£139,500', term: '30 years', deal: 'Fixed, 5 years', budget: '£2,000 a month', 'job.0': 'Solicitor', 'job.1': 'Teacher', 'employment.0': 'Permanent', 'employment.1': 'Permanent', 'start.0': 'May 2016', 'start.1': 'September 2014', 'basic.0': '£67,000', 'basic.1': '£43,600', 'retire.0': '68', 'retire.1': '68', childcare: '£980 a month', cards: 'None', studentLoan: 'Aisha, Plan 1', credit: 'No missed payments', changes: 'None expected', cover: 'Joint policy for £300,000', support: 'None raised' }),
    actions: [{ text: 'Chase the lender for a valuation date', due: '2026-12-29' }],
    log: [['2026-12-14 10:20', 'Adviser', 'Stage changed to Application']],
  },
  {
    id: 'adeyemi', title: 'Grace Adeyemi', applicants: ['Grace'], kind: 'First-time buyer, purchase',
    template: 'purchase', stage: 4, met: '2026-10-29', transcript: '',
    facts: known({ consent: 'Yes', 'name.0': 'Grace Adeyemi', 'dob.0': '4 June 1997', residency: 'British', dependants: 'None', address: 'Rents a flat in Croydon', addressSince: 'February 2022', prevAddress: 'Not needed', propertyType: 'One-bed flat in Croydon', tenure: 'Leasehold', price: '£248,000', deposit: '£37,200', term: '33 years', deal: 'Fixed, 5 years', budget: '£1,250 a month', 'job.0': 'Data analyst', 'employment.0': 'Permanent', 'start.0': 'August 2021', 'basic.0': '£46,500', 'retire.0': '67', cards: 'None', studentLoan: 'Plan 2', credit: 'No missed payments', changes: 'None expected', cover: 'None', support: 'None raised' }),
    actions: [{ text: 'Talk through life cover before exchange', due: '2027-01-06' }],
    log: [['2026-12-16 13:15', 'Adviser', 'Stage changed to Offer']],
  },
];
