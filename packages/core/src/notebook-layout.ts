/**
 * A notebook's layout is an A2UI document (ADR-0047's catalog): any
 * components, bound to the notebook's data (`/notebook/...`), so its page can
 * be whatever fits what it's for: a shortlist to choose from, a briefing
 * before a meeting, a report. Presets are documents too; a notebook keeps its
 * own, a template carries its notebook's, and sua can draw a new one.
 *
 * Two notebook extensions, resolved when the page is drawn (before the
 * document is validated and sent):
 *
 * - `when: "<flag>"` (or `"!<flag>"`) on any component: drawn only when
 *   the notebook has it (`map`: a price and a measure; `funnel`: 2+ steps or
 *   stages…). A component left out leaves its parent's children, a Columns
 *   loses its width, and a container left empty goes too.
 * - `{ "path": "/notebook/layout/<key>" }` as a prop value: replaced by that
 *   notebook-derived setting (the map's axis labels, the shortlist's sort,
 *   filters, CSV link…), or dropped when the notebook has none. Settings a
 *   component takes only as a plain value can still come from the notebook.
 */
import { resolvePointer, type ViewComponent } from './a2ui/view.js';
import { resolveLayout, checkLayout, hasSomething, layoutPathPattern, type ListCap } from './layout-resolve.js';

/**
 * What a part of a runbook is for, so a page lays it out like a recipe
 * (AnswerSections `roles`): what to have ready first, the method, what goes
 * wrong, then the rest (the guides it rests on, background).
 */
export type NotebookRunbookRole = 'ready' | 'method' | 'trouble' | 'background';
export const RUNBOOK_ROLES: readonly NotebookRunbookRole[] = ['ready', 'method', 'trouble', 'background'];

/** The title of the list of who publishes an answer's sources (the Agenda's own default, "Talking points", is wrong there). */
const SOURCES_TITLE = 'By publisher';
/** What sua searched and what each search found: not its sources (those are "Where its sources are from"). */
const SEARCH_LOG = 'Search log';

/**
 * Every page shows where what it says comes from: a page without the sources
 * list (a ready-made one other than Answer and Runbook, or one sua drew)
 * gets it, before the part holding the search log (or last), once it has
 * learned from any page (`add`). A page saved when the
 * search log was called "Where sua looked" says Search log. Pure.
 */
export function withSourcesList(given: readonly ViewComponent[], add = true): ViewComponent[] {
  const renamed = given.map((c) => ((c.label === 'Where sua looked' || c.title === 'Where sua looked') ? { ...c, ...(c.label === 'Where sua looked' ? { label: SEARCH_LOG } : {}), ...(c.title === 'Where sua looked' ? { title: SEARCH_LOG } : {}) } : c));
  if (!add || renamed.some((c) => (c.points as { path?: unknown } | undefined)?.path === '/notebook/sources')) return renamed;
  const root = renamed.find((c) => c.id === 'root');
  if (!root || !Array.isArray(root.children)) return renamed;
  const ids = new Set(renamed.map((c) => c.id));
  let pid = 'sources_p'; let lid = 'sources';
  for (let i = 2; ids.has(pid) || ids.has(lid); i++) { pid = `sources_p${String(i)}`; lid = `sources${String(i)}`; }
  const kids = root.children as string[];
  // Before the part of the page that holds the search log (folded research, "Search log"), else last.
  const byId = new Map(renamed.map((c) => [c.id, c]));
  const holds = (id: string, seen = new Set<string>()): boolean => {
    const c = byId.get(id);
    if (!c || seen.has(id)) return false;
    seen.add(id);
    if (c.component === 'Coverage') return true;
    const under = [...(Array.isArray(c.children) ? c.children as string[] : []), ...(typeof c.child === 'string' ? [c.child] : [])];
    return under.some((k) => holds(k, seen));
  };
  const at = kids.findIndex((k) => holds(k));
  const children = at >= 0 ? [...kids.slice(0, at), pid, ...kids.slice(at)] : [...kids, pid];
  return [
    ...renamed.map((c) => (c === root ? { ...c, children } : c)),
    panel(pid, 'Where its sources are from', lid, { path: '/notebook/sourcesNote' }),
    { id: lid, component: 'Agenda', title: SOURCES_TITLE, points: { path: '/notebook/sources' }, questions: { path: '/notebook/sourceCautions' }, questionsLabel: 'To weigh', maxQuestions: 3, check: false },
  ];
}


/** What `when` can test. */
export const NOTEBOOK_LAYOUT_FLAGS = {
  map: 'It has a price and a measure, so its options can be mapped.',
  funnel: 'It has 2+ steps or stages, so a funnel says how far options got.',
  steps: 'Its work is in steps.',
  options: 'It has options.',
  decided: 'It has a decision.',
  about: 'It knows who it\'s about: a profile step learned about a person or company.',
  person: 'It knows the person it\'s about.',
  company: 'It knows their company (or the company it\'s about).',
  competitors: 'It knows its company\'s competitors (a profile step named them).',
  affiliations: 'It knows other companies the person leads, founded or works with.',
  answered: 'It has a written answer (a write step that answers its question).',
  planned: 'It has a written plan (a write step that makes its plan).',
  written: 'It has a written answer or plan: its parts (/notebook/section/<key>) are there to place.',
  numbers: 'It has a money or number field its options can be led, barred and compared by (/notebook/numbers/lead, layout leadField).',
  bars: 'It has numbers but no map (no price and measure both): bars by the deciding field stand in for the map.',
  lesson: 'Its runbook was written as a lesson (ADR-0097): goals, what you\'ll need, a final check, key points and a self-check.',
  needs: 'Its runbook says what to have ready, as items to tick.',
  scored: 'It scores its options on weighted criteria (/notebook/scorecard, and each option\'s suitability and feasibility for a 2x2).',
} as const;
export type NotebookLayoutFlag = keyof typeof NOTEBOOK_LAYOUT_FLAGS;

/** The settings `/notebook/layout/<key>` gives, from the notebook. */
export const NOTEBOOK_LAYOUT_VALUES = {
  mapNote: 'The map panel\'s note ("price by miles · your limits shaded").',
  xLabel: 'The map\'s measure label.', yLabel: 'The map\'s price label.',
  xFormat: 'number | money, for the measure.', yFormat: 'number | money, for the price.',
  xBetter: 'higher | lower, when the measure has a better way.', yBetter: 'higher | lower, for the price (lower unless said).',
  sort: 'The shortlist\'s sort: the fit score, else price.',
  filters: 'What the shortlist can be filtered by.',
  csvHref: 'The shortlist CSV link.',
  evidenceLayout: 'grid when any source has a picture of its own (so the pictures show as cards), else table.',
  stageChips: 'false when its steps say how far each got (no stage chips).',
  onlyChosen: 'true once decided: show the chosen ones first.',
  leadField: 'The deciding field\'s key (the score, else the price, else the first money or number field): what Bars and Compare go by.',
  leadLabel: 'The deciding field\'s label ("Price", "APY").',
} as const;
export type NotebookLayoutValueKey = keyof typeof NOTEBOOK_LAYOUT_VALUES;

export interface NotebookLayout {
  /** The preset it started from ("shortlist"), if any. */
  preset?: string;
  /** An A2UI component list with a `root`, plus the `when` and `/notebook/layout/` extensions. */
  components: ViewComponent[];
  /** Why the page looks like this, when sua drew it ("a briefing: who they are, what they said, what to ask"). */
  about?: string;
}

export interface NotebookLayoutPreset {
  id: string;
  /** Its kind's name, as the Answers shelf and Edit page show it ("Meeting brief"). */
  label: string;
  /** Names it had before (an edit that names one still picks it). */
  was?: readonly string[];
  /** When it fits, for sua and the Edit page. */
  when: string;
  layout: NotebookLayout;
}

const L = (key: NotebookLayoutValueKey) => ({ path: `/notebook/layout/${key}` });
const panel = (id: string, title: string, child: string, note?: unknown): ViewComponent =>
  ({ id, component: 'Panel', title, child, ...(note !== undefined ? { note } : {}) });

/** The parts an answer was asked for (a rubric, the steps), in a feature panel: `id` and its AnswerSections. */
const answerSectionsPart = (id: string, of: 'answer' | 'plan' = 'answer'): ViewComponent[] => [
  { ...panel(id, of === 'plan' ? 'Also for the plan' : 'The details', `${id}_s`), treatment: 'feature', when: of === 'plan' ? 'planned' : 'answered' },
  { id: `${id}_s`, component: 'AnswerSections', sections: { path: of === 'plan' ? '/notebook/planSections' : '/notebook/answerSections' } },
];

/**
 * Every notebook's page until now, as a document: where it stands beside
 * done-when, the map beside the funnel, the shortlist, the checklist beside
 * the timeline, coverage beside the limits. For choosing among many options.
 * Once the field is written up (a write step, shape writeup), the write-up's
 * lay of the land leads in place of the formula (which moves under the strip),
 * and its parts and what it rests on follow the head-to-head.
 */
const SHORTLIST: ViewComponent[] = [
  // The answer first (the answer prototype): where it stands or the write-up's lay of the land, the options, the write-up and
  // what it rests on with its sources; the charts, head to head, the checklist, the timeline, the search log and the limits under one fold.
  { id: 'root', component: 'Column', children: ['top', 'shortlist_panel', 'writeup_p', 'rests_p', 'detail_d'] },
  { id: 'detail_d', component: 'Disclosure', label: 'Charts, checks and how it was found', child: 'detail' },
  { id: 'detail', component: 'Column', children: ['mid', 'head_p', 'low', 'ctx'] },
  { id: 'top', component: 'Columns', children: ['story', 'rail'], widths: [2, 1] },
  // The story: the write-up's lay of the land once there is one, else where it stands; the strip; written up, the counts under it.
  { id: 'story', component: 'Column', children: ['lay', 'callout', 'stats', 'numbers_p'] },
  // The rail: done-when, then the one number that matters (and how many have one), so it runs as long as the story beside it.
  { id: 'rail', component: 'Column', children: ['steps_panel', 'leads'] },
  { id: 'lay', component: 'Callout', label: { path: '/notebook/answer/label' }, text: { path: '/notebook/answer/text' }, next: { path: '/notebook/answer/next' }, nextLabel: { path: '/notebook/answer/nextLabel' }, when: 'answered' },
  { id: 'callout', component: 'Callout', label: 'Where it stands', text: { path: '/notebook/summary' }, next: { path: '/notebook/next' }, when: '!answered' },
  // Written up, the counts keep a place under the strip, so the story runs as long as the rail.
  { ...panel('numbers_p', 'By the numbers', 'numbers', { path: '/notebook/next' }), treatment: 'aside', when: 'answered' },
  { id: 'numbers', component: 'Text', text: { path: '/notebook/summary' } },
  // The one number that matters, set large: the best by the deciding field, and how many have one.
  { id: 'leads', component: 'Columns', children: ['lead_best', 'lead_count'], widths: [1, 1], when: 'numbers' },
  { id: 'lead_best', component: 'Lead', stat: { path: '/notebook/numbers/lead/best' } },
  { id: 'lead_count', component: 'Lead', stat: { path: '/notebook/numbers/lead/count' } },
  { id: 'stats', component: 'StatStrip', items: { path: '/notebook/statItems' } },
  panel('steps_panel', 'Done when', 'steps'),
  { id: 'steps', component: 'Steps', steps: { path: '/notebook/steps' }, label: 'Progress' },
  { id: 'mid', component: 'Columns', children: ['map_panel', 'bars_p', 'funnel_panel'], widths: [2, 2, 1] },
  { ...panel('map_panel', 'Where they sit', 'map', L('mapNote')), when: 'map' },
  // No map (no price and measure both): the options as bars by the deciding field instead.
  { ...panel('bars_p', 'Side by side', 'bars', L('leadLabel')), when: 'bars' },
  { id: 'bars', component: 'Bars', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, by: L('leadField'), top: 8 },
  {
    id: 'map', component: 'Scatter', points: { path: '/notebook/options' }, x: 'measure', y: 'price', label: 'name', href: 'page',
    xLabel: L('xLabel'), yLabel: L('yLabel'), xFormat: L('xFormat'), yFormat: L('yFormat'),
    xBand: { path: '/notebook/bands/measure' }, yBand: { path: '/notebook/bands/price' },
    xBetter: L('xBetter'), yBetter: L('yBetter'),
  },
  { ...panel('funnel_panel', 'How far they got', 'funnel', 'hover a stage for why'), when: 'funnel' },
  { id: 'funnel', component: 'Funnel', stages: { path: '/notebook/funnel' } },
  panel('shortlist_panel', 'Shortlist', 'shortlist', { path: '/notebook/shortlistNote' }),
  {
    id: 'shortlist', component: 'OptionGrid', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, stages: { path: '/notebook/stages' },
    layout: 'grid', sort: L('sort'), actions: true, filters: L('filters'), stageChips: L('stageChips'), csvHref: L('csvHref'), onlyChosen: L('onlyChosen'),
  },
  // The top three by the deciding field, their facts ruled line by line.
  { ...panel('head_p', 'Head to head', 'head', 'the top three'), treatment: 'feature', when: 'numbers' },
  { id: 'head', component: 'Compare', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, by: L('leadField'), top: 3 },
  // The write-up's parts (the field in groups, the top three and why, what to do next) and what it rests on.
  ...answerSectionsPart('writeup_p').map((c) => (c.id === 'writeup_p' ? { ...c, title: 'The write-up' } : { ...c, rubric: 'auto' })),
  { ...panel('rests_p', 'What it rests on', 'rests'), treatment: 'feature', when: 'answered' },
  {
    id: 'rests', component: 'Agenda', title: 'Key findings', points: { path: '/notebook/findings' }, questions: { path: '/notebook/openQuestions' },
    questionsLabel: 'Still open', maxQuestions: 5, check: false, empty: 'No findings yet.',
  },
  { id: 'low', component: 'Columns', children: ['check_panel', 'time_panel'], widths: [1, 2], align: 'start' },
  panel('check_panel', 'Before you decide', 'checklist', 'for the top two'),
  { id: 'checklist', component: 'Checklist', groups: { path: '/notebook/checklist' }, actions: true },
  panel('time_panel', 'How we got here', 'timeline', 'newest first'),
  { id: 'timeline', component: 'Timeline', events: { path: '/notebook/timeline' }, maxItems: 8, filters: true, search: true },
  { id: 'ctx', component: 'Columns', children: ['cov_panel', 'lim_panel'], widths: [1, 1] },
  panel('cov_panel', SEARCH_LOG, 'coverage', { path: '/notebook/coverage/when' }),
  { id: 'coverage', component: 'Coverage', sources: { path: '/notebook/coverage/sources' } },
  panel('lim_panel', 'Limits', 'limits', { path: '/notebook/limitsNote' }),
  { id: 'limits', component: 'ChipList', items: { path: '/notebook/limitChips' } },
];

/**
 * A briefing before meeting someone, as a magazine spread (DESIGN.md
 * "Notebook pages"): who they are as a cover beside what's known, what to
 * talk about as the feature beside their company, what they said, and the
 * research folded at the end. Each part waits for what it shows.
 */
/** A company's competitors as a table: each a link to its site, how it competes, the page that names it. */
export const COMPETITORS_TABLE: ViewComponent = {
  id: 'rivals', component: 'Table', rows: { path: '/notebook/competitors' },
  columns: [
    { key: 'competitor', label: 'Competitor', format: 'link' },
    { key: 'how', label: 'How it competes' },
    { key: 'source', label: 'Named on', format: 'link' },
  ],
};

/** A person's other companies as a table: each a link to its site, their role there, the page that says so. */
export const AFFILIATIONS_TABLE: ViewComponent = {
  id: 'also', component: 'Table', rows: { path: '/notebook/affiliations' },
  columns: [
    { key: 'company', label: 'Company', format: 'link' },
    { key: 'role', label: 'Their role' },
    { key: 'what', label: 'What it does' },
    { key: 'source', label: 'Said on', format: 'link' },
  ],
};

const DOSSIER: ViewComponent[] = [
  { id: 'root', component: 'Column', children: ['header', 'cover_row', 'also_p', 'talk_row', 'rivals_p', 'said_p', 'more'] },
  { id: 'header', component: 'NotebookHeader', subtitle: 'Meeting briefing', steps: 'fold', cover: 'none' },
  { id: 'cover_row', component: 'Columns', children: ['who_p', 'facts_p'], widths: [2, 1], align: 'start' },
  { ...panel('who_p', 'Who they are', 'who'), treatment: 'lede', when: 'person' },
  {
    id: 'who', component: 'ProfileCard', variant: 'cover', name: { path: '/notebook/person/name' }, role: { path: '/notebook/person/role' }, org: { path: '/notebook/person/org' },
    about: { path: '/notebook/person/about' }, image: { path: '/notebook/person/image' }, links: { path: '/notebook/person/links' }, quote: { path: '/notebook/leadQuote' }, quoteFrom: { path: '/notebook/leadQuoteFrom' }, quoteBy: { path: '/notebook/leadQuoteBy' },
    imageFrom: { path: '/notebook/person/imageFrom' }, imageWhy: { path: '/notebook/person/imageWhy' }, rejectHref: { path: '/notebook/person/rejectHref' },
  },
  { ...panel('facts_p', 'What we know', 'facts'), treatment: 'aside', when: 'person' },
  { id: 'facts', component: 'FactSheet', facts: { path: '/notebook/personFacts' }, missing: { path: '/notebook/notFound' }, variant: 'ruled' },
  { id: 'talk_row', component: 'Columns', children: ['company_p', 'agenda_p'], widths: [1, 2], align: 'start' },
  { ...panel('company_p', 'Their company', 'company_col'), treatment: 'aside', when: 'company' },
  { id: 'company_col', component: 'Column', children: ['company', 'company_facts'] },
  { id: 'company_facts', component: 'FactSheet', facts: { path: '/notebook/companyFacts' }, variant: 'ruled' },
  {
    id: 'company', component: 'ProfileCard', name: { path: '/notebook/company/name' }, role: { path: '/notebook/company/role' }, org: { path: '/notebook/company/org' },
    about: { path: '/notebook/company/about' }, image: { path: '/notebook/company/image' }, links: { path: '/notebook/company/links' },
  },
  { ...panel('agenda_p', 'What to talk about', 'agenda'), treatment: 'feature' },
  { id: 'agenda', component: 'Agenda', points: { path: '/notebook/talkingPoints' }, questions: { path: '/notebook/questions' }, watch: { path: '/notebook/watch' }, variant: 'numerals' },
  { ...panel('also_p', 'Also runs', 'also'), treatment: 'band', when: 'affiliations' },
  AFFILIATIONS_TABLE,
  { ...panel('rivals_p', 'Their competitors', 'rivals'), treatment: 'band', when: 'competitors' },
  COMPETITORS_TABLE,
  { ...panel('said_p', 'In their words', 'quotes', 'grouped by theme'), treatment: 'feature', when: 'options' },
  { id: 'quotes', component: 'QuoteList', items: { path: '/notebook/otherQuotes' }, maxItems: 4 },
  { id: 'more', component: 'Columns', children: ['time_d', 'cov_d'], widths: [1, 1], align: 'start' },
  { id: 'time_d', component: 'Disclosure', label: 'Research activity', child: 'timeline' },
  { id: 'timeline', component: 'Timeline', events: { path: '/notebook/timeline' }, filters: true },
  { id: 'cov_d', component: 'Disclosure', label: SEARCH_LOG, child: 'coverage' },
  { id: 'coverage', component: 'Coverage', sources: { path: '/notebook/coverage/sources' }, note: { path: '/notebook/coverage/when' } },
];

/**
 * A company on its own (a prospect, a partner, a competitor, an employer):
 * the story down the left (who it is, then what the research found: the
 * answer and how sure, the findings it rests on, what's still open) beside
 * its facts, so a long fact sheet never leaves a hole under a short
 * profile; then its competitors, the sources as a table, and the research
 * folded at the end.
 */
const COMPANY: ViewComponent[] = [
  { id: 'root', component: 'Column', children: ['header', 'top', 'rivals_p', 'evidence_p', 'more'] },
  { id: 'header', component: 'NotebookHeader', subtitle: 'Company briefing', steps: 'fold', cover: 'none' },
  { id: 'top', component: 'Columns', children: ['story', 'facts_p'], widths: [2, 1], align: 'start' },
  { id: 'story', component: 'Column', children: ['company_p', 'answer', 'findings_p'] },
  { ...panel('company_p', 'Who they are', 'company'), treatment: 'lede', when: 'about' },
  {
    id: 'company', component: 'ProfileCard', variant: 'cover', name: { path: '/notebook/company/name' }, role: { path: '/notebook/company/role' }, org: { path: '/notebook/company/org' },
    about: { path: '/notebook/company/about' }, image: { path: '/notebook/company/image' }, links: { path: '/notebook/company/links' },
    imageFrom: { path: '/notebook/company/imageFrom' }, imageWhy: { path: '/notebook/company/imageWhy' }, rejectHref: { path: '/notebook/company/rejectHref' },
  },
  { ...panel('facts_p', 'Company facts', 'facts'), treatment: 'aside', when: 'about' },
  { id: 'facts', component: 'FactSheet', facts: { path: '/notebook/facts' }, missing: { path: '/notebook/notFound' }, variant: 'ruled' },
  { ...panel('rivals_p', 'Competitors', 'rivals'), treatment: 'band', when: 'competitors' },
  COMPETITORS_TABLE,
  { id: 'answer', component: 'Callout', label: { path: '/notebook/answer/label' }, text: { path: '/notebook/answer/text' }, next: { path: '/notebook/answer/next' }, nextLabel: { path: '/notebook/answer/nextLabel' } },
  { ...panel('findings_p', 'What the briefing rests on', 'findings'), treatment: 'feature', when: 'answered' },
  { id: 'findings', component: 'Agenda', points: { path: '/notebook/findings' }, questions: { path: '/notebook/openQuestions' }, questionsLabel: 'Still open', maxQuestions: 5, check: false },
  { ...panel('evidence_p', 'Sources and evidence', 'evidence'), treatment: 'feature', when: 'options' },
  {
    id: 'evidence', component: 'OptionGrid', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, stages: { path: '/notebook/stages' },
    layout: L('evidenceLayout'), sort: L('sort'), actions: true, csvHref: L('csvHref'),
  },
  { id: 'more', component: 'Columns', children: ['time_d', 'cov_d'], widths: [1, 1], align: 'start' },
  { id: 'time_d', component: 'Disclosure', label: 'Research activity', child: 'timeline' },
  { id: 'timeline', component: 'Timeline', events: { path: '/notebook/timeline' }, filters: true },
  { id: 'cov_d', component: 'Disclosure', label: SEARCH_LOG, child: 'coverage' },
  { id: 'coverage', component: 'Coverage', sources: { path: '/notebook/coverage/sources' }, note: { path: '/notebook/coverage/when' } },
];

/**
 * An answer to a question (the header says the question): the answer
 * (until there is one, where it stands), how sure and why, the findings it rests on (each linked to its
 * sources) with what's still open, beside the steps; then the evidence sua
 * found as a table, and the research folded at the end.
 */
const ANSWER: ViewComponent[] = [
  { id: 'root', component: 'Column', children: ['header', 'top', 'sections_p', 'findings_p', 'sources_p', 'evidence_p', 'more'] },
  { id: 'header', component: 'NotebookHeader', subtitle: 'Answer', steps: 'fold', cover: 'none' },
  // The answer full width; "Done when" is in the header's Steps and details, its unmet one the next step (ADR-0112).
  { id: 'top', component: 'Column', children: ['answer'] },
  { id: 'answer', component: 'Callout', label: { path: '/notebook/answer/label' }, text: { path: '/notebook/answer/text' }, next: { path: '/notebook/answer/next' }, nextLabel: { path: '/notebook/answer/nextLabel' }, image: { path: '/notebook/answer/cover' } },
  // The parts it was asked for lead the page, full width: a rubric as ruled rows, a diagram large.
  ...answerSectionsPart('sections_p').map((c) => (c.id === 'sections_p' ? { ...c, hero: true } : { ...c, rubric: 'auto' })),
  { ...panel('findings_p', 'What it rests on', 'findings'), treatment: 'feature', when: 'answered' },
  {
    id: 'findings', component: 'Agenda', title: 'Key findings', points: { path: '/notebook/findings' }, questions: { path: '/notebook/openQuestions' },
    questionsLabel: 'Still open', maxQuestions: 5, maxPoints: 3, check: false, empty: 'No findings yet.',
  },
  // Who its pages are from (ADR-0081): each publisher, whose own or from outside, linked to its pages.
  { ...panel('sources_p', 'Where its sources are from', 'sources', { path: '/notebook/sourcesNote' }), when: 'answered' },
  {
    id: 'sources', component: 'Agenda', title: SOURCES_TITLE, points: { path: '/notebook/sources' }, questions: { path: '/notebook/sourceCautions' },
    questionsLabel: 'To weigh', maxQuestions: 3, maxPoints: 3, check: false, empty: 'No pages yet.',
  },
  { ...panel('evidence_p', 'The evidence', 'evidence', 'what sua found and checked'), treatment: 'feature', when: 'options' },
  {
    id: 'evidence', component: 'OptionGrid', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, stages: { path: '/notebook/stages' },
    layout: L('evidenceLayout'), sort: L('sort'), actions: false, sources: true, csvHref: L('csvHref'),
  },
  { id: 'more', component: 'Columns', children: ['time_d', 'cov_d'], widths: [1, 1], align: 'start' },
  { id: 'time_d', component: 'Disclosure', label: 'Research activity', child: 'timeline' },
  { id: 'timeline', component: 'Timeline', events: { path: '/notebook/timeline' }, filters: true },
  { id: 'cov_d', component: 'Disclosure', label: SEARCH_LOG, child: 'coverage' },
  { id: 'coverage', component: 'Coverage', sources: { path: '/notebook/coverage/sources' }, note: { path: '/notebook/coverage/when' } },
];

/**
 * A plan (a trip, a week, a project; the header says what for): the plan in
 * a sentence (until there is one, where it stands), then the plan day by
 * day with what to do first and what's open, beside the steps; then what
 * it draws on (the places and things found) and the research, folded.
 */
const PLAN: ViewComponent[] = [
  { id: 'root', component: 'Column', children: ['header', 'top', 'days_p', 'plan_sections_p', 'found_p', 'more'] },
  { id: 'header', component: 'NotebookHeader', subtitle: 'Plan', steps: 'fold', cover: 'none' },
  { id: 'top', component: 'Columns', children: ['intro', 'steps_panel'], widths: [2, 1], align: 'start' },
  { id: 'intro', component: 'Callout', label: { path: '/notebook/planIntro/label' }, text: { path: '/notebook/planIntro/text' }, next: { path: '/notebook/planIntro/next' }, image: { path: '/notebook/planIntro/cover' } },
  // The plan day by day leads the page, full width; its other parts after it.
  { ...panel('days_p', 'Day by day', 'days'), treatment: 'feature', hero: true, when: 'planned' },
  ...answerSectionsPart('plan_sections_p', 'plan').map((c) => (c.component === 'AnswerSections' ? { ...c, rubric: 'auto' } : c)),
  { id: 'days', component: 'Itinerary', title: 'Itinerary', days: { path: '/notebook/planDays' }, before: { path: '/notebook/planBefore' }, open: { path: '/notebook/planOpen' } },
  panel('steps_panel', 'Done when', 'steps'),
  { id: 'steps', component: 'Steps', steps: { path: '/notebook/steps' }, label: 'Progress' },
  { ...panel('found_p', 'What it draws on', 'found', 'places and things sua found'), treatment: 'feature', when: 'options' },
  {
    id: 'found', component: 'OptionGrid', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, stages: { path: '/notebook/stages' },
    layout: 'grid', sort: L('sort'), actions: true,
  },
  { id: 'more', component: 'Columns', children: ['time_d', 'cov_d'], widths: [1, 1], align: 'start' },
  { id: 'time_d', component: 'Disclosure', label: 'Research activity', child: 'timeline' },
  { id: 'timeline', component: 'Timeline', events: { path: '/notebook/timeline' }, filters: true },
  { id: 'cov_d', component: 'Disclosure', label: SEARCH_LOG, child: 'coverage' },
  { id: 'coverage', component: 'Coverage', sources: { path: '/notebook/coverage/sources' }, note: { path: '/notebook/coverage/when' } },
];

/**
 * Keeping watch (prices, listings, openings): what changed since the search
 * before the latest first (new, price changes, gone, not seen lately),
 * beside the steps; then everything it's watching, and the research folded.
 */
const WATCH: ViewComponent[] = [
  { id: 'root', component: 'Column', children: ['header', 'top', 'all_p', 'more'] },
  { id: 'header', component: 'NotebookHeader', subtitle: 'Watch', steps: 'fold', cover: 'none' },
  { id: 'top', component: 'Columns', children: ['changes_col', 'steps_panel'], widths: [2, 1], align: 'start' },
  { id: 'changes_col', component: 'Column', children: ['intro_row', 'changes_p'] },
  // What changed, beside the one number a watch is about: the lowest (or best) now.
  { id: 'intro_row', component: 'Columns', children: ['intro', 'lead_low'], widths: [2, 1], align: 'start' },
  { id: 'intro', component: 'Callout', label: { path: '/notebook/changesIntro/label' }, text: { path: '/notebook/changesIntro/text' }, next: { path: '/notebook/changesIntro/next' } },
  { id: 'lead_low', component: 'Lead', stat: { path: '/notebook/numbers/lead/best' }, when: 'numbers' },
  { ...panel('changes_p', 'What changed', 'changes'), treatment: 'feature', when: 'options' },
  { id: 'changes', component: 'Changes', items: { path: '/notebook/changes' }, empty: 'Nothing changed since the search before.' },
  panel('steps_panel', 'Done when', 'steps'),
  { id: 'steps', component: 'Steps', steps: { path: '/notebook/steps' }, label: 'Progress' },
  { ...panel('all_p', 'Everything it\'s watching', 'all', { path: '/notebook/shortlistNote' }), treatment: 'feature', when: 'options' },
  {
    id: 'all', component: 'OptionGrid', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, stages: { path: '/notebook/stages' },
    layout: 'grid', sort: L('sort'), actions: true, filters: L('filters'), csvHref: L('csvHref'),
  },
  { id: 'more', component: 'Columns', children: ['time_d', 'cov_d'], widths: [1, 1], align: 'start' },
  { id: 'time_d', component: 'Disclosure', label: 'Research activity', child: 'timeline' },
  { id: 'timeline', component: 'Timeline', events: { path: '/notebook/timeline' }, filters: true },
  { id: 'cov_d', component: 'Disclosure', label: SEARCH_LOG, child: 'coverage' },
  { id: 'coverage', component: 'Coverage', sources: { path: '/notebook/coverage/sources' }, note: { path: '/notebook/coverage/when' } },
];

/**
 * A briefing on one named thing (ADR-0080): who or what it is (its profile
 * and facts, when it is an organization or a person and was looked up),
 * the briefing's short lead, its parts (what it is, what it offers, how it
 * works, what others say), what that rests on, who it competes with, then
 * its sources as cards with their own pictures, and the research folded.
 */
const SUBJECT: ViewComponent[] = [
  { id: 'root', component: 'Column', children: ['header', 'who_row', 'answer', 'sections_p', 'findings_p', 'rivals_p', 'evidence_p', 'more'] },
  { id: 'header', component: 'NotebookHeader', subtitle: 'Briefing', steps: 'fold', cover: 'none' },
  { id: 'who_row', component: 'Columns', children: ['who_col', 'facts_p'], widths: [2, 1], align: 'start', when: 'about' },
  { id: 'who_col', component: 'Column', children: ['person_p', 'company_p'] },
  { ...panel('person_p', 'Who they are', 'person'), treatment: 'lede', when: 'person' },
  {
    id: 'person', component: 'ProfileCard', variant: 'cover', name: { path: '/notebook/person/name' }, role: { path: '/notebook/person/role' }, org: { path: '/notebook/person/org' },
    about: { path: '/notebook/person/about' }, image: { path: '/notebook/person/image' }, links: { path: '/notebook/person/links' },
    imageFrom: { path: '/notebook/person/imageFrom' }, imageWhy: { path: '/notebook/person/imageWhy' }, rejectHref: { path: '/notebook/person/rejectHref' },
  },
  { ...panel('company_p', 'Who they are', 'company'), treatment: 'lede', when: 'company' },
  {
    id: 'company', component: 'ProfileCard', variant: 'cover', name: { path: '/notebook/company/name' }, role: { path: '/notebook/company/role' }, org: { path: '/notebook/company/org' },
    about: { path: '/notebook/company/about' }, image: { path: '/notebook/company/image' }, links: { path: '/notebook/company/links' },
    imageFrom: { path: '/notebook/company/imageFrom' }, imageWhy: { path: '/notebook/company/imageWhy' }, rejectHref: { path: '/notebook/company/rejectHref' },
  },
  { ...panel('facts_p', 'What we know', 'facts'), treatment: 'aside', when: 'about' },
  { id: 'facts', component: 'FactSheet', facts: { path: '/notebook/facts' }, missing: { path: '/notebook/notFound' }, variant: 'ruled' },
  { id: 'answer', component: 'Callout', label: { path: '/notebook/answer/label' }, text: { path: '/notebook/answer/text' }, next: { path: '/notebook/answer/next' }, nextLabel: { path: '/notebook/answer/nextLabel' }, image: { path: '/notebook/answer/cover' } },
  ...answerSectionsPart('sections_p').map((c) => (c.id === 'sections_p' ? { ...c, hero: true } : { ...c, rubric: 'auto' })),
  { ...panel('findings_p', 'What the briefing rests on', 'findings'), treatment: 'feature', when: 'answered' },
  { id: 'findings', component: 'Agenda', title: 'Key findings', points: { path: '/notebook/findings' }, questions: { path: '/notebook/openQuestions' }, questionsLabel: 'Not known', maxQuestions: 5, check: false, empty: 'Nothing written yet.' },
  { ...panel('rivals_p', 'Competitors', 'rivals'), treatment: 'band', when: 'competitors' },
  COMPETITORS_TABLE,
  { ...panel('evidence_p', 'Sources', 'evidence', 'the pages this rests on'), treatment: 'feature', when: 'options' },
  {
    id: 'evidence', component: 'OptionGrid', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, stages: { path: '/notebook/stages' },
    layout: L('evidenceLayout'), sort: L('sort'), actions: true, csvHref: L('csvHref'),
  },
  { id: 'more', component: 'Columns', children: ['time_d', 'cov_d'], widths: [1, 1], align: 'start' },
  { id: 'time_d', component: 'Disclosure', label: 'Research activity', child: 'timeline' },
  { id: 'timeline', component: 'Timeline', events: { path: '/notebook/timeline' }, filters: true },
  { id: 'cov_d', component: 'Disclosure', label: SEARCH_LOG, child: 'coverage' },
  { id: 'coverage', component: 'Coverage', sources: { path: '/notebook/coverage/sources' }, note: { path: '/notebook/coverage/when' } },
];

/**
 * A runbook (a primer, a how-to, a lesson): what you'll have at the end
 * beside done-when, then its parts full width in the order written (what to
 * have ready, the steps with how, what you'll see and if not, what to copy,
 * what goes wrong), then what it rests on and its sources.
 */
/**
 * A runbook, laid out like a recipe: what you'll have at the end beside the
 * runbook at a glance (how long, how many steps, for whom); what to have
 * ready; then the steps, each a card (how, what you'll see, what to do if
 * not, and the thing to copy inside the step that uses it); what goes wrong,
 * symptom to fix; why it's done this way (the findings and the guides it
 * rests on); and how sua researched it, folded. The parts are placed by what
 * each is for (`roles`, core runbookRole), so a rewrite that renames them
 * keeps its place.
 */
const RUNBOOK_SECTIONS = { path: '/notebook/answerSections' };
const RUNBOOK: ViewComponent[] = [
  // A lesson (ADR-0097): what you'll make and be able to do beside the card, what you'll need, the steps, what goes wrong, how you know you're done; how sua knows it, folded.
  { id: 'root', component: 'Column', children: ['header', 'top', 'needs_p', 'method_p', 'trouble_p', 'finish_p', 'knows_d'] },
  { id: 'header', component: 'NotebookHeader', subtitle: 'Runbook', steps: 'fold', cover: 'none' },
  { id: 'top', component: 'Columns', children: ['open_p', 'glance_p'], widths: [2, 1], align: 'start' },
  { ...panel('open_p', 'What you’ll make', 'opening'), treatment: 'lede', when: 'answered' },
  { id: 'opening', component: 'RunbookLesson', part: 'opening', lesson: { path: '/notebook/runbook/lesson' }, outcome: { path: '/notebook/answer/text' } },
  { ...panel('glance_p', 'At a glance', 'glance'), when: 'answered' },
  { id: 'glance', component: 'KeyValue', items: { path: '/notebook/runbook/glance' } },
  { ...panel('needs_p', 'What you’ll need', 'needs'), treatment: 'aside', when: 'needs' },
  { id: 'needs', component: 'RunbookLesson', part: 'needs', lesson: { path: '/notebook/runbook/lesson' } },
  { ...panel('method_p', 'The steps', 'method'), treatment: 'feature', hero: true, when: 'answered' },
  { id: 'method', component: 'AnswerSections', sections: RUNBOOK_SECTIONS, roles: ['method'], style: 'runbook' },
  { ...panel('trouble_p', 'If something goes wrong', 'trouble'), treatment: 'feature', when: 'answered' },
  { id: 'trouble', component: 'AnswerSections', sections: RUNBOOK_SECTIONS, roles: ['trouble'], style: 'runbook' },
  { ...panel('finish_p', 'Finish', 'finish'), treatment: 'feature', when: 'lesson' },
  { id: 'finish', component: 'RunbookLesson', part: 'finish', lesson: { path: '/notebook/runbook/lesson' } },
  // How sua knows it: the answer and how sure, why it's done this way, what it rests on, its sources and the research, folded, not removed.
  { id: 'knows_d', component: 'Disclosure', label: 'How sua knows this', child: 'knows' },
  { id: 'knows', component: 'Column', children: ['answer', 'why_p', 'sources_p', 'evidence_d', 'more'] },
  { id: 'answer', component: 'Callout', label: { path: '/notebook/answer/label' }, text: { path: '/notebook/answer/text' }, next: { path: '/notebook/answer/next' }, nextLabel: { path: '/notebook/answer/nextLabel' } },
  { ...panel('why_p', 'Why it’s done this way', 'why'), treatment: 'feature', when: 'answered' },
  { id: 'why', component: 'Column', children: ['ready', 'background', 'findings'] },
  // A runbook written before lessons kept what to have ready as a paragraph: it's said here too (its items are above).
  { id: 'ready', component: 'AnswerSections', sections: RUNBOOK_SECTIONS, roles: ['ready'], when: '!lesson' },
  { id: 'background', component: 'AnswerSections', sections: RUNBOOK_SECTIONS, roles: ['background'] },
  {
    id: 'findings', component: 'Agenda', title: 'What it rests on', points: { path: '/notebook/findings' }, questions: { path: '/notebook/openQuestions' },
    questionsLabel: 'Still open', maxQuestions: 5, check: false, empty: 'No findings yet.',
  },
  { ...panel('sources_p', 'Where its sources are from', 'sources', { path: '/notebook/sourcesNote' }), when: 'answered' },
  {
    id: 'sources', component: 'Agenda', title: SOURCES_TITLE, points: { path: '/notebook/sources' }, questions: { path: '/notebook/sourceCautions' },
    questionsLabel: 'To weigh', maxQuestions: 3, check: false, empty: 'No pages yet.',
  },
  { id: 'more', component: 'Columns', children: ['time_d', 'cov_d'], widths: [1, 1], align: 'start' },
  { id: 'evidence_d', component: 'Disclosure', label: 'The evidence sua checked', child: 'evidence' },
  {
    id: 'evidence', component: 'OptionGrid', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, stages: { path: '/notebook/stages' },
    layout: L('evidenceLayout'), sort: L('sort'), actions: true, csvHref: L('csvHref'),
  },
  { id: 'time_d', component: 'Disclosure', label: 'Research activity', child: 'timeline' },
  { id: 'timeline', component: 'Timeline', events: { path: '/notebook/timeline' }, filters: true },
  { id: 'cov_d', component: 'Disclosure', label: SEARCH_LOG, child: 'coverage' },
  { id: 'coverage', component: 'Coverage', sources: { path: '/notebook/coverage/sources' }, note: { path: '/notebook/coverage/when' } },
];

/**
 * A comparison (the evaluate-software skill): where it stands, then the
 * scorecard worked out in code (weighted criteria, gates, a range out of 100,
 * how much is known), the 2x2 of suitability by feasibility, the write-up
 * (recommendation, implementation brief, proof plan) and what it rests on;
 * the options' evidence, the timeline and the search log under one fold.
 */
const COMPARISON: ViewComponent[] = [
  { id: 'root', component: 'Column', children: ['top', 'score_p', 'grid_p', 'writeup_p', 'rests_p', 'detail_d'] },
  { id: 'top', component: 'Columns', children: ['story', 'rail'], widths: [2, 1] },
  { id: 'story', component: 'Column', children: ['lay', 'callout'] },
  { id: 'rail', component: 'Column', children: ['steps_panel'] },
  { id: 'lay', component: 'Callout', label: { path: '/notebook/answer/label' }, text: { path: '/notebook/answer/text' }, next: { path: '/notebook/answer/next' }, nextLabel: { path: '/notebook/answer/nextLabel' }, when: 'answered' },
  { id: 'callout', component: 'Callout', label: 'Where it stands', text: { path: '/notebook/summary' }, next: { path: '/notebook/next' }, when: '!answered' },
  panel('steps_panel', 'Done when', 'steps'),
  { id: 'steps', component: 'Steps', steps: { path: '/notebook/steps' }, label: 'Progress' },
  { ...panel('score_p', 'Scorecard', 'scorecard', 'weighted, out of 100; — is unknown'), treatment: 'feature', when: 'scored' },
  { id: 'scorecard', component: 'Scorecard', card: { path: '/notebook/scorecard' }, options: { path: '/notebook/options' } },
  { ...panel('grid_p', 'Fit and feasibility', 'grid', 'where each falls, not a decision'), treatment: 'feature', when: 'scored' },
  {
    id: 'grid', component: 'Scatter', points: { path: '/notebook/options' }, x: 'feasibility', y: 'suitability', label: 'name', href: 'page',
    xLabel: 'Feasibility', yLabel: 'Suits the job', domain: 'percent', xMid: 50, yMid: 50, xBetter: 'higher', yBetter: 'higher',
    quadrants: ['Suits, hard to adopt', 'Suits, easy to adopt', 'Neither', 'Easy, suits less'], bestBy: 'leader', bestLabel: 'leader',
  },
  ...answerSectionsPart('writeup_p').map((c) => (c.id === 'writeup_p' ? { ...c, title: 'Recommendation and proof plan' } : { ...c, rubric: 'auto' })),
  { ...panel('rests_p', 'What it rests on', 'rests'), treatment: 'feature', when: 'answered' },
  {
    id: 'rests', component: 'Agenda', title: 'Key findings', points: { path: '/notebook/findings' }, questions: { path: '/notebook/openQuestions' },
    questionsLabel: 'Still open', maxQuestions: 5, check: false, empty: 'No findings yet.',
  },
  { id: 'detail_d', component: 'Disclosure', label: 'Each option, its evidence and how it was found', child: 'detail' },
  { id: 'detail', component: 'Column', children: ['options_p', 'time_panel', 'cov_panel'] },
  panel('options_p', 'Options', 'options', { path: '/notebook/shortlistNote' }),
  {
    id: 'options', component: 'OptionGrid', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, stages: { path: '/notebook/stages' },
    layout: 'table', sort: L('sort'), actions: true, stageChips: L('stageChips'), csvHref: L('csvHref'),
  },
  panel('time_panel', 'How we got here', 'timeline', 'newest first'),
  { id: 'timeline', component: 'Timeline', events: { path: '/notebook/timeline' }, maxItems: 8, filters: true, search: true },
  panel('cov_panel', SEARCH_LOG, 'coverage', { path: '/notebook/coverage/when' }),
  { id: 'coverage', component: 'Coverage', sources: { path: '/notebook/coverage/sources' } },
];

export const NOTEBOOK_LAYOUT_PRESETS: readonly NotebookLayoutPreset[] = [
  {
    id: 'shortlist',
    label: 'Shortlist',
    when: 'Choosing among many options (a car, a job, a place, accounts to call): ranks them, maps them, narrows them to a pick.',
    layout: { preset: 'shortlist', components: SHORTLIST },
  },
  {
    id: 'dossier',
    label: 'Meeting brief',
    was: ['Meeting briefing'],
    when: 'Getting ready to meet or work with someone (a person, or their company when you\'re meeting them): who they are, what\'s known, what they said, what to talk about.',
    layout: { preset: 'dossier', components: DOSSIER },
  },
  {
    id: 'company',
    label: 'Company brief',
    was: ['Company briefing'],
    when: 'Getting to know a company on its own (a prospect, a partner, a competitor, an employer), with no meeting to prepare: who it is and its facts, its competitors, what the research found and how sure, then the sources.',
    layout: { preset: 'company', components: COMPANY },
  },
  {
    id: 'subject',
    label: 'Topic brief',
    was: ['Subject briefing'],
    when: 'Learning about one named thing with nothing to choose between and no meeting to prepare ("tell me about Acme", "what is roadschooling"): who or what it is, the briefing in parts (what it is, what it offers, how it works, what others say), what it rests on, then its sources with their pictures.',
    layout: { preset: 'subject', components: SUBJECT },
  },
  {
    id: 'answer',
    label: 'Explainer',
    was: ['Answer'],
    when: 'Answering a question or finding something out (what\'s true, what\'s best practice, what it costs, how something works): the answer and how sure, the findings it rests on with their sources, what\'s still open, then the evidence.',
    layout: { preset: 'answer', components: ANSWER },
  },
  {
    id: 'runbook',
    label: 'How-to',
    was: ['Runbook'],
    when: 'Teaching or doing something step by step (a primer, a how-to, a lesson, "how do I…", "teach someone to…"): what you\'ll have at the end, what to have ready, each step with how to do it, what you\'ll see and what to do if not, what to copy, what goes wrong, then the guides it rests on.',
    layout: { preset: 'runbook', components: RUNBOOK },
  },
  {
    id: 'plan',
    label: 'Plan',
    when: 'Making a plan in order (a trip or itinerary, a week of meals or workouts, a move, a project): the plan day by day or step by step, what to book or do first, what\'s still open, then what it draws on.',
    layout: { preset: 'plan', components: PLAN },
  },
  {
    id: 'comparison',
    label: 'Comparison',
    when: 'Choosing software, a vendor or a path against a rubric (weighted criteria, must-pass gates, evidence for each score): the scorecard, fit against feasibility, the recommendation and how to prove it.',
    layout: { preset: 'comparison', components: COMPARISON },
  },
  {
    id: 'watch',
    label: 'Watch',
    when: 'Keeping an eye on something over time (prices, new listings or openings, whether something comes back in stock): what changed since the last search first (new, price changes, gone), then everything it\'s watching.',
    layout: { preset: 'watch', components: WATCH },
  },
];

/**
 * A layout's own words (what it's about, its titles and labels) through `f`:
 * a template swaps its subject for `{subject}`, and a notebook made from it
 * fills it in. Bindings and ids are left alone.
 */
export function layoutWords(layout: NotebookLayout, f: (text: string) => string): NotebookLayout {
  const WORDS = ['title', 'label', 'subtitle', 'note', 'text', 'empty', 'questionsLabel'];
  return {
    ...layout,
    ...(layout.about ? { about: f(layout.about) } : {}),
    components: layout.components.map((c) => {
      const out: ViewComponent = { ...c };
      for (const k of WORDS) if (typeof out[k] === 'string') out[k] = f(out[k] as string);
      return out;
    }),
  };
}

/**
 * A page header's kind line as it reads now: the names the kinds had before
 * ("Meeting briefing", "Runbook") read as their new ones, so a page drawn
 * then says the same as one drawn now. Anything else is kept.
 */
export function kindLine(subtitle: string): string {
  for (const p of NOTEBOOK_LAYOUT_PRESETS) for (const w of p.was ?? []) {
    if (subtitle === w) return p.label;
    if (subtitle.startsWith(`${w} ·`)) return `${p.label}${subtitle.slice(w.length)}`;
  }
  return subtitle;
}

export function layoutPreset(id: string): NotebookLayoutPreset | undefined {
  return NOTEBOOK_LAYOUT_PRESETS.find((p) => p.id === id);
}

/** A notebook with no layout of its own uses this. */
export const DEFAULT_NOTEBOOK_LAYOUT = NOTEBOOK_LAYOUT_PRESETS[0].layout;

/** The layout a notebook draws: its own, else the default (the shortlist). */
export function notebookLayoutOf(nb: { layout?: NotebookLayout }): NotebookLayout {
  // The Runbook page as it is now: a notebook that picked it gets its improvements (ADR-0097) without picking it again. A page changed from it no longer says "runbook".
  if (nb.layout?.preset === 'runbook') return { ...nb.layout, components: RUNBOOK };
  // The Shortlist page as it is now (answer first): a notebook that kept it gets it without picking it again.
  if (nb.layout?.preset === 'shortlist') return { ...nb.layout, components: SHORTLIST };
  return nb.layout ? withQuoteSource(nb.layout) : DEFAULT_NOTEBOOK_LAYOUT;
}

/** A page kept before the pull quote carried its source: the quote says where it was said. */
function withQuoteSource(layout: NotebookLayout): NotebookLayout {
  const lead = (c: ViewComponent) => (c as { quote?: { path?: unknown } }).quote?.path === '/notebook/leadQuote' && !('quoteFrom' in c);
  if (!layout.components.some(lead)) return layout;
  return { ...layout, components: layout.components.map((c) => (lead(c) ? { ...c, quoteFrom: { path: '/notebook/leadQuoteFrom' }, quoteBy: { path: '/notebook/leadQuoteBy' } } : c)) };
}

const LAYOUT_PATH = layoutPathPattern('/notebook');
const SECTION_PATH = /^\/notebook\/section\/([a-z0-9-]+)(?:\/|$)/;

/** The keys of the written parts a page places on its own: AnswerSections `only` lists, and anything bound to `/notebook/section/<key>`. */
function placedSectionKeys(components: readonly ViewComponent[]): Set<string> {
  const out = new Set<string>();
  const collect = (v: unknown) => {
    if (Array.isArray(v)) { v.forEach(collect); return; }
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    if (typeof o.path === 'string' && Object.keys(o).length === 1) { const m = SECTION_PATH.exec(o.path); if (m) out.add(m[1]); return; }
    Object.values(o).forEach(collect);
  };
  for (const c of components) {
    if (c.component === 'AnswerSections' && Array.isArray(c.only)) for (const k of c.only as unknown[]) if (typeof k === 'string') out.add(k);
    collect(c);
  }
  return out;
}

/**
 * A part bound to written parts that aren't there: an AnswerSections whose
 * `only` keys are all missing, or whose `skip` leaves nothing, or any other
 * part bound to `/notebook/section/<key>` paths that are all empty. Pure.
 */
function sectionPartEmpty(c: ViewComponent, data: unknown, placed: ReadonlySet<string>, placedRoles: ReadonlySet<string> = new Set()): boolean {
  if (c.component === 'AnswerSections') {
    const all = resolvePointer(data, (c.sections as { path?: string } | undefined)?.path ?? '');
    const roles = Array.isArray(c.roles) ? c.roles as unknown[] : undefined;
    // By role: the parts with those roles (a part to copy drawn inside a runbook's step isn't one on its own).
    const ofRole = (s: unknown) => !roles || (roles.includes((s as { role?: unknown }).role) && !(c.style === 'runbook' && (s as { inStep?: unknown }).inStep === true));
    const keys = new Set((Array.isArray(all) ? all : []).filter(ofRole).map((s) => (s as { key?: unknown }).key).filter((k): k is string => typeof k === 'string'));
    if (roles && !Array.isArray(c.skip) && c.rest !== true) return keys.size === 0;
    if (Array.isArray(c.only)) return !(c.only as unknown[]).some((k) => typeof k === 'string' && keys.has(k));
    const skip = Array.isArray(c.skip) ? c.skip as unknown[] : c.rest === true ? [...placed] : undefined;
    if (skip) {
      const byRole = new Set((Array.isArray(all) ? all : []).filter((s) => placedRoles.has((s as { role?: string }).role ?? '')).map((s) => (s as { key?: unknown }).key));
      return ![...keys].some((k) => !skip.includes(k) && !byRole.has(k));
    }
    return false;
  }
  const paths: string[] = [];
  const collect = (v: unknown) => {
    if (Array.isArray(v)) { v.forEach(collect); return; }
    if (!v || typeof v !== 'object') return;
    const o = v as Record<string, unknown>;
    if (typeof o.path === 'string' && Object.keys(o).length === 1) { if (SECTION_PATH.test(o.path)) paths.push(o.path); return; }
    Object.values(o).forEach(collect);
  };
  collect(c);
  return paths.length > 0 && !paths.some((p) => hasSomething(resolvePointer(data, p)));
}

/**
 * How long a list part may run, so no one part takes over the page: a
 * default when the layout doesn't say, and a most it may show before "Show N
 * more". (The shortlist's own grid isn't capped: it's the page.)
 */
export const NOTEBOOK_LIST_CAPS: Readonly<Record<string, ListCap>> = {
  QuoteList: { prop: 'maxItems', default: 4, max: 6 },
  Agenda: { prop: 'maxQuestions', default: 3, max: 5 },
  Timeline: { prop: 'maxItems', default: 6, max: 8 },
  Table: { prop: 'maxRows', default: 8, max: 12 },
};

/**
 * A page that shows the answer shows the parts it was asked for too (the
 * rubric, the steps), just after the answer: pages drawn before answers had
 * them get the panel, once. A page that already has it is left as it is.
 */
/**
 * Whether a table reads as a rubric (If… / Then… / Why): 2 or 3 columns, the
 * first a condition. For `rubric: "auto"` on AnswerSections and Figure; the
 * client (assets/a2ui-sua.js) has the same test.
 */
export function looksLikeRubric(columns: readonly unknown[]): boolean {
  return columns.length >= 2 && columns.length <= 3 && typeof columns[0] === 'string' && /^(if|when|need|you|your)\b/i.test(columns[0].trim());
}

export function withAnswerSections(given: readonly ViewComponent[]): ViewComponent[] {
  const bound = (v: unknown, path: string) => (v as { path?: unknown } | undefined)?.path === path;
  const isAnswer = (c: ViewComponent) => c.component === 'Callout' && bound(c.text, '/notebook/answer/text');
  const isPlanIntro = (c: ViewComponent) => c.component === 'Callout' && bound(c.text, '/notebook/planIntro/text');
  // Its drawing beside the answer or plan too, unless the page shows who it's about (their photo or logo is the picture).
  let components = given.some((c) => c.component === 'ProfileCard') ? [...given]
    : given.map((c) => (c.image === undefined && (isAnswer(c) || isPlanIntro(c)) ? { ...c, image: { path: isAnswer(c) ? '/notebook/answer/cover' : '/notebook/planIntro/cover' } } : c));
  const has = (path: string) => components.some((c) => c.component === 'AnswerSections' && bound(c.sections, path));
  const parentOf = (id: string) => components.find((c) => Array.isArray(c.children) && (c.children as string[]).includes(id));
  // Just after `after` in its row or column, once.
  const insert = (after: ViewComponent | undefined, base: string, of: 'answer' | 'plan') => {
    const parent = after && parentOf(after.id);
    if (!after || !parent) return;
    let id = base;
    while (components.some((c) => c.id === id || c.id === `${id}_s`)) id = `${id}_`;
    const children = [...(parent.children as string[])];
    children.splice(children.indexOf(after.id) + 1, 0, id);
    components = [...components.map((c) => (c === parent ? { ...c, children } : c)), ...answerSectionsPart(id, of)];
  };
  // An answer's parts after the answer; a plan's after its days (the panel the Itinerary is in, else the Itinerary).
  if (!has('/notebook/answerSections')) insert(components.find(isAnswer), 'answer_sections_p', 'answer');
  if (!has('/notebook/planSections')) {
    const days = components.find((c) => c.component === 'Itinerary');
    insert(days && (components.find((c) => c.child === days.id) ?? days), 'plan_sections_p', 'plan');
  }
  return components;
}

/**
 * An agenda of the notebook's talking points shows what to watch for too,
 * an Edit link once sua has written them, and Replace on each (pages drawn
 * before there was any of these).
 */
function withWatch(c: ViewComponent): ViewComponent {
  if (c.component !== 'Agenda') return c;
  const points = c.points as { path?: unknown } | undefined;
  if (points?.path !== '/notebook/talkingPoints') return c;
  return { ...c, ...(c.watch === undefined ? { watch: { path: '/notebook/watch' } } : {}), ...(c.editHref === undefined ? { editHref: { path: '/notebook/talkingPointsEdit' } } : {}), ...(c.replaceHref === undefined ? { replaceHref: { path: '/notebook/talkingPointsReplace' } } : {}) };
}

/**
 * A page with a place for the TL;DR card: as it is when it has one (a Picture
 * of /notebook/picture), else with a full-width "In short" panel of it
 * leading the page, under its header (before the answer and the rest). For a
 * card you set to Always on a page that has no place for it (a ready-made page). Pure.
 */
export function withTldrCardSlot(components: readonly ViewComponent[]): ViewComponent[] {
  const has = components.some((c) => { const b = c.picture as { path?: unknown; '@path'?: unknown } | undefined; return c.component === 'Picture' && (b?.path === '/notebook/picture' || b?.['@path'] === '/notebook/picture'); });
  const root = components.find((c) => c.id === 'root');
  const kids = Array.isArray(root?.children) ? (root!.children as string[]) : undefined;
  if (has || !root || !kids || components.some((c) => c.id === 'tldr_card_p')) return [...components];
  const header = new Set(components.filter((c) => c.component === 'NotebookHeader').map((c) => c.id));
  const first = kids.findIndex((id) => !header.has(id));
  const at = first < 0 ? kids.length : first;
  return [
    ...components.map((c) => (c === root ? { ...c, children: [...kids.slice(0, at), 'tldr_card_p', ...kids.slice(at)] } : c)),
    { ...panel('tldr_card_p', 'In short', 'tldr_card'), treatment: 'feature' },
    { id: 'tldr_card', component: 'Picture', picture: { path: '/notebook/picture' } },
  ];
}

/**
 * An answer's page without a framed "Done when" (a Panel holding Steps of
 * /notebook/steps): it's in the header's Steps and details, and the one not
 * met is the answer's next step (ADR-0112). A row it sat in loses its width
 * with it. Pure.
 */
export function withoutDoneWhenPanel(components: readonly ViewComponent[]): ViewComponent[] {
  const steps = new Set(components.filter((c) => c.component === 'Steps' && (c.steps as { path?: unknown } | undefined)?.path === '/notebook/steps').map((c) => c.id as string));
  const gone = new Set(components.filter((c) => c.component === 'Panel' && typeof c.child === 'string' && steps.has(c.child)).map((c) => c.id as string));
  if (!gone.size) return [...components];
  return components.filter((c) => !gone.has(c.id as string) && !steps.has(c.id as string)).map((c) => {
    if (!Array.isArray(c.children)) return c;
    const kids = c.children as string[];
    const keep = kids.map((k, i) => [k, i] as const).filter(([k]) => !gone.has(k));
    if (keep.length === kids.length) return c;
    const widths = Array.isArray(c.widths) && c.widths.length === kids.length ? keep.map(([, i]) => (c.widths as number[])[i]!) : undefined;
    return { ...c, children: keep.map(([k]) => k), ...(widths ? { widths } : {}) };
  });
}

/**
 * An answer's page with its next step (ADR-0112): how sure it is and why,
 * and the one thing still to settle with Ask this, right after the TL;DR
 * card (else after the header), whoever drew the page. A page that places
 * it itself keeps its own. Pure.
 */
export function withAnswerNextSlot(components: readonly ViewComponent[]): ViewComponent[] {
  const root = components.find((c) => c.id === 'root');
  const kids = Array.isArray(root?.children) ? (root!.children as string[]) : undefined;
  if (!root || !kids || components.some((c) => c.component === 'AnswerNext')) return [...components];
  const isCard = (id: string) => { const c = components.find((x) => x.id === id); if (!c) return false; if (c.id === 'tldr_card_p') return true; const child = components.find((x) => x.id === c.child); const b = child?.picture as { path?: unknown } | undefined; return child?.component === 'Picture' && b?.path === '/notebook/picture'; };
  const header = new Set(components.filter((c) => c.component === 'NotebookHeader').map((c) => c.id));
  const card = kids.findIndex(isCard);
  const first = kids.findIndex((id) => !header.has(id));
  const at = card >= 0 ? card + 1 : first < 0 ? kids.length : first;
  return [
    ...components.map((c) => (c === root ? { ...c, children: [...kids.slice(0, at), 'answer_next', ...kids.slice(at)] } : c)),
    { id: 'answer_next', component: 'AnswerNext', sure: { path: '/notebook/answer/sure' }, unsure: { path: '/notebook/answer/unsure' }, todo: { path: '/notebook/answer/todo' }, ask: { path: '/notebook/answer/ask' }, when: 'answered' },
  ];
}

/**
 * A layout as plain A2UI for one notebook: components whose `when` doesn't
 * hold are left out (with everything under them), parents lose them (a
 * Columns its width too; one left takes the whole row), containers left
 * empty go, and `/notebook/layout/<key>` values are filled in. With `data`
 * (the notebook's data model), a panel or fold with nothing in it yet (every
 * part under it bound to data that's empty) goes the same way, so a drawn
 * page has no empty boxes: its notes before there are any, its decision
 * before it's decided.
 */
export function resolveNotebookLayout(
  components: readonly ViewComponent[],
  flags: Partial<Record<NotebookLayoutFlag, boolean>>,
  values: Partial<Record<NotebookLayoutValueKey, unknown>>,
  opts: {
    data?: unknown;
    /** A step is running: an empty Panel keeps its place as a skeleton (`pending`) instead of going, so the page's shape shows from the first minute. */
    pending?: boolean;
    /** Components this notebook can never fill (a QuoteList with nothing to quote): their panels go when empty, running or not. */
    cantFill?: ReadonlySet<string>;
    /** It has learned from pages (`/notebook/sources` has some): a page without the sources list gets one. Defaults to what `data` says. */
    sources?: boolean;
  } = {},
): ViewComponent[] {
  // A sources list saved before it had a title of its own (it read "Talking points", the Agenda's default) gets one.
  const sources = (opts.data as { notebook?: { sources?: unknown } } | undefined)?.notebook?.sources;
  const all = withAnswerSections(withSourcesList(components, opts.sources ?? (Array.isArray(sources) && sources.length > 0))).map((c) => (c.component === 'Agenda' && c.title === undefined && (c.points as { path?: unknown } | undefined)?.path === '/notebook/sources' ? { ...c, title: SOURCES_TITLE } : c));
  const byId = new Map(all.map((c) => [c.id, c]));
  const placed = placedSectionKeys(all);
  const placedRoles = new Set(all.flatMap((x) => (x.component === 'AnswerSections' && Array.isArray(x.roles) ? x.roles as string[] : [])));
  return resolveLayout(all, {
    prefix: '/notebook',
    flags,
    values,
    ...(opts.data !== undefined ? { data: opts.data } : {}),
    caps: NOTEBOOK_LIST_CAPS,
    // A Panel kept as a skeleton while a step runs: empty by its data, but not "the parts I didn't place" (that one is rightly empty when everything is placed).
    skeleton: (c) => {
      if (!opts.pending || c.component !== 'Panel' || typeof c.child !== 'string') return false;
      const kid = byId.get(c.child);
      if (kid && opts.cantFill?.has(kid.component)) return false;
      return !(kid?.component === 'AnswerSections' && (kid.rest === true || Array.isArray(kid.skip)));
    },
    emptyPart: (c, data) => sectionPartEmpty(c, data, placed, placedRoles),
    part: (c) => {
      const { rest: wantsRest, ...rest } = c;
      // "The parts I didn't place": the written parts no other part of the page binds.
      if (c.component === 'AnswerSections' && wantsRest === true && !Array.isArray(c.only)) {
        rest.skip = [...placed];
        // …and not the runbook parts placed by what they're for.
        const roles = [...new Set(all.flatMap((x) => (x.component === 'AnswerSections' && x !== c && Array.isArray(x.roles) ? x.roles as string[] : [])))];
        if (roles.length) rest.skipRoles = roles;
      }
      return withWatch(rest);
    },
    // The header's side part: drawn if it holds, else the header goes without it.
    after: (c, next, visit) => { if (c.component === 'NotebookHeader' && typeof c.side === 'string' && !visit(c.side)) delete next.side; },
  });
}

/**
 * A drawn page's header, taken out of its layout: the page draws the header
 * itself (its buttons are forms), as the `NotebookHeader` says, with its
 * `side` part as a small layout of its own. `rest` is the page without them.
 * No header: the page's usual one.
 */
export function splitNotebookHeader(components: readonly ViewComponent[]): { header?: ViewComponent; side?: ViewComponent[]; rest: ViewComponent[] } {
  const header = components.find((c) => c.component === 'NotebookHeader');
  if (!header) return { rest: [...components] };
  const byId = new Map(components.map((c) => [c.id, c]));
  const under = (id: string, into: Set<string>) => {
    const c = byId.get(id);
    if (!c || into.has(id)) return;
    into.add(id);
    for (const k of Array.isArray(c.children) ? c.children as string[] : []) under(k, into);
    if (typeof c.child === 'string') under(c.child, into);
  };
  const sideIds = new Set<string>();
  if (typeof header.side === 'string') under(header.side, sideIds);
  const rest = components
    .filter((c) => c.id !== header.id && !sideIds.has(c.id))
    .map((c) => (Array.isArray(c.children) && (c.children as string[]).includes(header.id) ? { ...c, children: (c.children as string[]).filter((k) => k !== header.id) } : c));
  const side = typeof header.side === 'string' && sideIds.size
    ? [{ id: 'root', component: 'Column', children: [header.side] }, ...components.filter((c) => sideIds.has(c.id))]
    : undefined;
  return { header, ...(side ? { side } : {}), rest };
}

/** Row shapes a drawn page may use (DESIGN.md "Notebook pages"): full width, or these Columns widths. */
const ROW_SHAPES = new Set(['2:1', '1:2', '3:2', '2:3', '1:1', '1:1:1']);
const LONG_LISTS = new Set(['QuoteList', 'Table', 'Timeline', 'OptionGrid']);

/**
 * Where a drawn page breaks the editorial rhythm (DESIGN.md "Notebook
 * pages"): too many framed parts, more than one lede, a long list in an
 * aside, a row shape off the list, or two rows in a row with the same shape.
 * Empty when it reads well. Advice for whoever draws it, not a check every
 * page must pass (the shortlist is all frames).
 */
export function pageRhythm(components: readonly ViewComponent[]): string[] {
  const byId = new Map(components.map((c) => [c.id, c]));
  const out: string[] = [];
  const panels = components.filter((c) => c.component === 'Panel');
  const framed = panels.filter((c) => !c.treatment || c.treatment === 'plain');
  if (framed.length > 3) out.push(`${String(framed.length)} parts are framed (plain); at most 3. Give the others a treatment: lede, feature, aside or band.`);
  const ledes = panels.filter((c) => c.treatment === 'lede');
  if (ledes.length > 1) out.push(`${String(ledes.length)} ledes (${ledes.map((c) => c.id).join(', ')}); a page has one.`);
  // A page composed around written parts leads with one hero, full width.
  const heroes = panels.filter((c) => c.hero === true);
  const composed = components.some((c) => c.component === 'Figure' || (c.component === 'AnswerSections' && Array.isArray(c.only)));
  if (heroes.length > 1) out.push(`${String(heroes.length)} heroes (${heroes.map((c) => c.id).join(', ')}); a page leads with one.`);
  if (composed && !heroes.length) out.push('The page places written parts but none is the hero; mark the one that says the most ("hero": true on its Panel, full width, near the top).');
  const rootKids = (byId.get('root')?.children as string[] | undefined) ?? [];
  for (const h of heroes) if (!rootKids.includes(h.id)) out.push(`${h.id} is the hero but sits inside a row; a hero takes a full-width row of its own.`);
  for (const h of heroes) if (h.treatment === 'aside' || h.treatment === 'band') out.push(`${h.id} is the hero as an ${h.treatment}; a hero is a lede or a feature.`);
  const holds = (id: unknown, seen = new Set<string>()): string | undefined => {
    const c = typeof id === 'string' ? byId.get(id) : undefined;
    if (!c || seen.has(c.id)) return undefined;
    seen.add(c.id);
    if (LONG_LISTS.has(c.component)) return c.component;
    for (const k of [...(Array.isArray(c.children) ? c.children as string[] : []), ...(typeof c.child === 'string' ? [c.child] : [])]) {
      const found = holds(k, seen);
      if (found) return found;
    }
    return undefined;
  };
  for (const a of panels.filter((c) => c.treatment === 'aside')) {
    const list = holds(a.child);
    if (list) out.push(`${a.id} is an aside holding a ${list}; long lists go in a feature or a fold.`);
  }
  const ratio = (w: unknown[]) => {
    const n = w.map((x) => Number(x) || 1);
    const g = n.reduce((a, b) => { let x = a; let y = b; while (y) [x, y] = [y, x % y]; return x; });
    return n.map((x) => String(x / g)).join(':');
  };
  // A short part beside a long one leaves a hole under the short one (a cover beside a long agenda).
  const SHORT = new Set(['ProfileCard', 'Callout', 'StatStrip', 'ChipList', 'Metric', 'Badge', 'KeyValue', 'Text', 'Image', 'Link', 'Lead']);
  const kinds = (id: unknown, seen = new Set<string>()): Set<string> => {
    const c = typeof id === 'string' ? byId.get(id) : undefined;
    const out = new Set<string>();
    if (!c || seen.has(c.id)) return out;
    seen.add(c.id);
    out.add(c.component);
    for (const k of [...(Array.isArray(c.children) ? c.children as string[] : []), ...(typeof c.child === 'string' ? [c.child] : [])]) for (const x of kinds(k, seen)) out.add(x);
    return out;
  };
  const isLong = (id: string) => [...kinds(id)].some((k) => LONG_LISTS.has(k) || k === 'Agenda' || k === 'Checklist');
  const isShort = (id: string) => { const k = [...kinds(id)].filter((x) => !['Panel', 'Column', 'Row', 'Card'].includes(x)); return k.length > 0 && k.every((x) => SHORT.has(x)); };
  for (const c of components.filter((x) => x.component === 'Columns' && Array.isArray(x.children))) {
    const kids = c.children as string[];
    const short = kids.find(isShort);
    const long = kids.find(isLong);
    if (short && long) out.push(`${c.id} puts a short part (${short}) beside a long one (${long}), which leaves a hole under ${short}. Pair ${short} with facts or other short parts, and give ${long} a row or a column of its own.`);
  }
  const rows = ((byId.get('root')?.children as string[] | undefined) ?? []).map((id) => byId.get(id)).filter((c): c is ViewComponent => !!c && c.component !== 'NotebookHeader');
  let last = '';
  for (const r of rows) {
    const shape = r.component === 'Columns' ? ratio(Array.isArray(r.widths) ? r.widths as unknown[] : (r.children as unknown[]).map(() => 1)) : 'full';
    if (shape !== 'full' && !ROW_SHAPES.has(shape)) out.push(`${r.id} is ${shape}; rows are full width, 2:1, 1:2, 3:2, 2:3, 1:1 or 1:1:1.`);
    if (shape !== 'full' && shape === last) out.push(`${r.id} has the same shape (${shape}) as the row before it; vary them.`);
    last = shape;
  }
  return out;
}

const SAMPLE_FLAGS = Object.fromEntries(Object.keys(NOTEBOOK_LAYOUT_FLAGS).map((k) => [k, true])) as Record<NotebookLayoutFlag, boolean>;
const SAMPLE_VALUES: Record<NotebookLayoutValueKey, unknown> = {
  mapNote: 'price by measure', xLabel: 'Measure', yLabel: 'Price', xFormat: 'number', yFormat: 'money',
  xBetter: 'higher', yBetter: 'lower', sort: 'price', filters: ['added'], csvHref: '/notebooks/x/shortlist.csv',
  stageChips: false, onlyChosen: true, leadField: 'price', leadLabel: 'Price', evidenceLayout: 'grid',
};

/**
 * Check a layout: as a notebook with everything would draw it, it must be a
 * valid A2UI view (the catalog's components and props, a root, nothing
 * dangling), and every `when` must name a known flag.
 */
export function checkNotebookLayout(components: unknown): { ok: true; components: ViewComponent[] } | { ok: false; errors: string[] } {
  return checkLayout(components, {
    knownFlag: (w) => w in NOTEBOOK_LAYOUT_FLAGS,
    flagsAre: `one of ${Object.keys(NOTEBOOK_LAYOUT_FLAGS).join(', ')}`,
    extra: (cs) => {
      const errors: string[] = [];
      for (const c of cs) {
        if (!c || typeof c !== 'object') continue;
        if (c.only !== undefined && (!Array.isArray(c.only) || !c.only.length || !c.only.every((k) => typeof k === 'string' && SECTION_PATH.test(`/notebook/section/${k}`)))) errors.push(`${String(c.id)}: "only" is a list of section keys (lowercase words and dashes, as the notebook's written parts are keyed).`);
        if (c.roles !== undefined && (!Array.isArray(c.roles) || !c.roles.length || !c.roles.every((r) => typeof r === 'string' && (RUNBOOK_ROLES as readonly string[]).includes(r)))) errors.push(`${String(c.id)}: "roles" is a list of what runbook parts are for: ${RUNBOOK_ROLES.join(', ')}.`);
        if (c.roles !== undefined && c.only !== undefined) errors.push(`${String(c.id)}: "roles" and "only" don't go together; "only" names the parts, "roles" picks them by what they're for.`);
        if (c.only !== undefined && c.rest !== undefined) errors.push(`${String(c.id)}: "only" and "rest" don't go together; "only" names the parts, "rest" means the ones nothing else places.`);
      }
      const headers = cs.filter((c) => c && c.component === 'NotebookHeader');
      if (headers.length > 1) errors.push('A page has at most one NotebookHeader.');
      for (const h of headers) {
        if (h.side !== undefined && !cs.some((c) => c && c.id === h.side)) errors.push(`${String(h.id)}: its side "${String(h.side)}" isn't a component of the page.`);
      }
      return errors;
    },
    resolve: (cs) => resolveNotebookLayout(cs, SAMPLE_FLAGS, SAMPLE_VALUES),
  });
}

/**
 * What makes a drawn page a wall of text, checked when an agent draws one
 * (ADR-0110), never on load (a saved page keeps working): each rule says what
 * to do instead, so the agent can draw it again. Sections fold and clip
 * themselves wherever they're placed; these are what a layout could still
 * do around them. Pure.
 */
export function lintNotebookDensity(components: readonly ViewComponent[]): string[] {
  const errors: string[] = [];
  const byId = new Map(components.filter((c) => c && typeof c.id === 'string').map((c) => [c.id as string, c]));
  const parent = new Map<string, string>();
  for (const c of components) {
    const kids = [...(typeof c.child === 'string' ? [c.child] : []), ...(Array.isArray(c.children) ? c.children.filter((k): k is string => typeof k === 'string') : [])];
    for (const k of kids) parent.set(k, c.id as string);
  }
  const ancestors = (id: string): ViewComponent[] => { const out: ViewComponent[] = []; let at = parent.get(id); const seen = new Set<string>(); while (at && !seen.has(at)) { seen.add(at); const c = byId.get(at); if (c) out.push(c); at = parent.get(at); } return out; };
  const folded = (id: string) => ancestors(id).some((a) => a.component === 'Disclosure' && a.open !== true);
  const heroes = components.filter((c) => c.hero === true);
  if (heroes.length > 1) errors.push(`${heroes.map((h) => String(h.id)).join(', ')}: a page has one hero; make the others plain or feature Panels.`);
  for (const c of components) {
    const id = String(c.id);
    // Every part at once (no "only", no "rest") is the wall; the leftovers ("rest") come folded to a line each, so they can sit anywhere.
    if (c.component === 'AnswerSections' && !Array.isArray(c.only) && c.rest !== true && !ancestors(id).some((a) => (a.component === 'Panel' && a.treatment === 'feature') || a.component === 'Disclosure'))
      errors.push(`${id}: the written parts all together (no "only" or "rest") go in a feature Panel or a Disclosure, low on the page; lead with one part by "only" instead.`);
    if (c.component === 'Disclosure' && c.open === true && ancestors(id).some((a) => a.component === 'Disclosure' && a.open === true))
      errors.push(`${id}: an open Disclosure inside another open one is a wall; leave the inner one closed.`);
    if ((c.component === 'Table' && !(typeof c.maxRows === 'number' && c.maxRows <= 5)) && !folded(id))
      errors.push(`${id}: a Table outside a closed Disclosure shows at most 5 rows: give it "maxRows": 5, or put it in a Disclosure.`);
    if ((c.component === 'QuoteList' && !(typeof c.maxItems === 'number' && c.maxItems <= 5)) && !folded(id))
      errors.push(`${id}: a QuoteList outside a closed Disclosure shows at most 5 quotes: give it "maxItems": 5, or put it in a Disclosure.`);
    for (const k of ['text', 'title', 'label', 'note', 'body', 'subtitle', 'caption', 'empty'] as const) {
      const v = c[k];
      if (typeof v === 'string' && v.split(/\s+/).filter(Boolean).length > 40) errors.push(`${id}: its "${k}" is over 40 words; a page's own words are labels and lines, and what it says comes from the notebook (bind a path).`);
    }
  }
  const openNow = components.filter((c) => c.component === 'Disclosure' && c.open === true);
  if (openNow.length > 1) errors.push(`${openNow.map((d) => String(d.id)).join(', ')}: at most one Disclosure starts open.`);
  const placed = new Map<string, string>();
  for (const c of components) {
    for (const k of Array.isArray(c.only) ? c.only : []) {
      if (typeof k !== 'string') continue;
      if (placed.has(k)) errors.push(`${String(c.id)}: the part "${k}" is already placed by ${placed.get(k)!}; place each part once.`);
      else placed.set(k, String(c.id));
    }
  }
  return errors;
}

/**
 * A layout as given: a preset id, `{ preset }`, or `{ components }` (sua's
 * or a template's). Kept only when it checks out (checkNotebookLayout).
 */
export function cleanLayout(raw: unknown): NotebookLayout | undefined {
  if (typeof raw === 'string') return layoutPreset(raw.trim())?.layout;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as { preset?: unknown; components?: unknown; about?: unknown };
  const preset = typeof r.preset === 'string' ? layoutPreset(r.preset) : undefined;
  if (r.components === undefined) return preset?.layout;
  const v = checkNotebookLayout(r.components);
  if (!v.ok) return undefined;
  const about = typeof r.about === 'string' ? r.about.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
  return { ...(preset ? { preset: preset.id } : {}), components: v.components, ...(about ? { about } : {}) };
}

/** What a layout can bind to under `/notebook/...` (the page's data; add paths, never rename them). */
export const NOTEBOOK_LAYOUT_DATA: Readonly<Record<string, string>> = {
  '/notebook/title': 'Its title.',
  '/notebook/statement': 'What it\'s for.',
  '/notebook/status': 'active | decided | stopped.',
  '/notebook/decision': 'The decision, once decided.',
  '/notebook/summary': 'Where it stands, a paragraph (markdown), written for a shortlist (in the running, the best lead).',
  '/notebook/next': 'The next thing to do, one line, written for a shortlist.',
  '/notebook/statItems': 'A shortlist\'s stats (in the running, best price or fit, furthest along, ruled out) as [{label, value, sub?}] (StatStrip, KeyValue).',
  '/notebook/stats': '{active, best, bestLabel, furthest, ruledOut} as text.',
  '/notebook/steps': 'Done-whens as [{text, met}] (Steps).',
  '/notebook/progress': '{met, total} done-whens.',
  '/notebook/limits': 'Its limits, as text.',
  '/notebook/limitChips': 'Limits as chips, disagreeing ones flagged (ChipList).',
  '/notebook/fields': 'The facts each option notes: [{key, label, type, role?}].',
  '/notebook/stages': 'The stages options move through by hand, in order, as text (OptionGrid stages).',
  '/notebook/options': 'Options, best first then ruled out: {id, name, title, body, fields: {<key>: value}, price?, measure?, score?, org?, place?, link?, image?, when?, stage?, ruledOut?, chosen?, page, facets?}. Rows for OptionGrid, Table, Scatter.',
  '/notebook/funnel': 'How far options got, per step or stage (Funnel).',
  '/notebook/checklist': 'Checks on the top two (Checklist).',
  '/notebook/timeline': 'Searches, runs, rulings, notes, newest first (Timeline).',
  '/notebook/notes': 'Notes: [{title, body, by, at}].',
  '/notebook/evidence': 'Evidence entries: [{title, body, by, at}].',
  '/notebook/decisions': 'Decisions: [{title, body, by, at}].',
  '/notebook/coverage/sources': 'Where the last search looked (Coverage).',
  '/notebook/coverage/when': 'When that was.',
  '/notebook/bands/price': 'The price limits as {min, max} (Scatter yBand).',
  '/notebook/bands/measure': 'The measure limits as {min, max} (Scatter xBand).',
  '/notebook/quotes': 'What each option says (its quote field: evidence, what they said), chosen first, grouped by its short label (QuoteList items).',
  '/notebook/talkingPoints': 'The talking points sua wrote (a write step), each with why it matters and what they said it rests on; before then, the chosen options (else the first 5) with their questions (Agenda points).',
  '/notebook/questions': 'Questions to ask: the ones sua wrote, else the other options\' (their ask field) (Agenda questions).',
  '/notebook/watch': 'What to watch for in the meeting, from what sua wrote (Agenda watch).',
  '/notebook/answer/question': 'The question the notebook answers (what it\'s for) (a Panel note).',
  '/notebook/answer/label': 'The answer\'s label with how sure ("Answer · fairly sure"); before there is one, "Where it stands" (Callout label).',
  '/notebook/answer/text': 'The answer a write step wrote; before then, where the notebook stands (Callout text).',
  '/notebook/answer/next': 'Why that confidence; before an answer, what\'s next (Callout next).',
  '/notebook/answer/nextLabel': '"How sure:" with an answer, else "Next:" (Callout nextLabel).',
  '/notebook/findings': 'The findings the answer rests on, each linked to the options (sources) it came from (Agenda points).',
  '/notebook/answer/cover': 'A small drawing of what the question is about, beside the answer (Callout image).',
  '/notebook/planIntro/cover': 'A small drawing of what the plan is for, beside it (Callout image).',
  '/notebook/planSections': 'The parts a plan was asked for besides its days: a cost table, how the budget splits, steps to get ready (AnswerSections).',
  '/notebook/answerSections': 'The parts the answer was asked for: steps (an SOP), tables (a rubric, a comparison) and a short explanation, each step and row linked to its sources (AnswerSections). Each has a `key`; an AnswerSections with `only: ["key"]` draws just those, in that order, and one with `rest: true` draws the ones no other part of the page places. In a runbook each part also has a `role` (ready, method, trouble, background): an AnswerSections with `roles: ["method"], style: "runbook"` draws the steps as cards with the part to copy inside the step that uses it, so a page placed by role keeps its shape when a rewrite renames the parts.',
  '/notebook/runbook/glance': 'A runbook at a glance, as KeyValue items [{label, value}]: how long it takes in all, how many steps, who it is for, what you end with. Empty until the answer has steps.',
  '/notebook/runbook/lesson': 'A runbook as a lesson (ADR-0097): {goals, needs, done?, keyPoints, next?, selfCheck: [{q, a}], written}. goals: what the reader will be able to do; needs: what to have ready, one item each (from its ready part when the writer gave none); done: how they know they are done; keyPoints: what to remember; next: what to try after; selfCheck: questions with their answers. written is false for a runbook written before lessons.',
  '/notebook/numbers': 'The notebook\'s numbers by field key, worked out from the options in the running: /notebook/numbers/<field>/best (the best by that field\'s better way), /high, /low and /count, each {value, label, note, href?} (Lead stat). Only money and number fields.',
  '/notebook/picture': 'The notebook\'s TL;DR picture ({src, alt, href, caption}: Picture picture): one image of the best lead or who it\'s about, the numbers and the options, as it was last redrawn. Always there. A summary card of the page, not a photo of anything.',
  '/notebook/photo': 'A real photo of what the notebook is about ({src, alt, href, caption}: Picture picture), kept from one of its sources (a briefing\'s own site first; else an example photo sua found for a source), credited to where it\'s from. Never a logo, a drawing or the TL;DR card. Missing when no source has one; a Panel holding only it is then left out.',
  '/notebook/numbers/lead': 'The deciding field\'s numbers ({best, high, low, count}: the same as /notebook/numbers/<leadField>): a fixed path for a page that can\'t know the field\'s key (the ready-made shortlist and watch).',
  '/notebook/section': 'One written part by its key, /notebook/section/<key> (an answer\'s or a plan\'s), the same shape as an answerSections item; a page composed around what was written binds parts this way, and a key that\'s gone leaves its part out. A diagram with what-ifs (the written part says "whatIf") draws its own sliders; nothing to add.',
  '/notebook/experiment': 'For a notebook that shows an experiment (ADR-0078): {label, headline, rests, figures: [{label, value, sub, tone?}] (StatStrip), conditions, changes and items (Table rows), href, runs}. Counted from the experiment\'s runs; empty rows before it has run.',
  '/notebook/openQuestions': 'What the answer leaves open: questions it couldn\'t settle or what to do next (Agenda questions).',
  '/notebook/sourcesNote': 'One line over the sources list: how many pages from how many publishers, and how many quotes were found on their page (a Panel note).',
  '/notebook/sources': 'Who publishes the pages an answer learned from (ADR-0081): one point per publisher, saying whose own pages they are or that they\'re from outside the subjects, what kind of source and how many pages, each linked to its pages (Agenda points).',
  '/notebook/sourceCautions': 'What to weigh about where an answer\'s sources come from: when every page it rests on is the subjects\' own, or only one publisher is from outside them (Agenda questions).',
  '/notebook/planIntro/label': '"The plan" once a write step wrote one; before, "Where it stands" (Callout label).',
  '/notebook/planIntro/text': 'The plan in a sentence or two; before then, where the notebook stands (Callout text).',
  '/notebook/planIntro/next': 'Before a plan, what\'s next (Callout next).',
  '/notebook/planDays': 'The plan by day, week or slot, in order: [{when, items: [{text, note, refs}]}] (Itinerary days).',
  '/notebook/planBefore': 'What to book, buy or do before the plan starts (Itinerary before).',
  '/notebook/planOpen': 'What the plan leaves open, still to decide (Itinerary open).',
  '/notebook/changesIntro/label': '"Since <the search before> · checked <the latest>"; a first look; before any search, "Where it stands" (Callout label).',
  '/notebook/changesIntro/text': 'What changed in a line ("2 new, 1 price change"), or that nothing did (Callout text).',
  '/notebook/changesIntro/next': 'Before any search, what\'s next (Callout next).',
  '/notebook/changes': 'What changed since the search before the latest: [{kind: new | price | changed | gone | missing, title, detail, href, tone}] (Changes items).',
  '/notebook/talkingPointsEdit': 'Where to edit the talking points sua wrote, once there are some (Agenda editHref).',
  '/notebook/talkingPointsReplace': 'Where to strike one talking point and have sua write a new one in its place (Agenda replaceHref).',
  '/notebook/person': 'Who it\'s about, once a profile step learned it: {name, role?, org?, about?, image?, imageFrom?, imageWhy?, rejectHref?, links, asOf} (ProfileCard props, each bound to its own path: /notebook/person/name, /notebook/person/role…; bind imageFrom, imageWhy and rejectHref with image so the photo says where it came from and can be refused).',
  '/notebook/company': 'Their company (or the company it\'s about), the same shape (ProfileCard).',
  '/notebook/facts': 'What was learned about them, each {label, value, url, group} (FactSheet facts).',
  '/notebook/notFound': 'What was looked for about them and not found (FactSheet missing).',
  '/notebook/leadQuote': 'The first thing they said (the top quote), as text: a cover\'s pull quote.',
  '/notebook/leadQuoteFrom': 'The address of the page the pull quote was said on (ProfileCard quoteFrom), when it is known.',
  '/notebook/leadQuoteBy': 'That page\'s name (ProfileCard quoteBy).',
  '/notebook/otherQuotes': 'The quotes after that one (QuoteList items, when the pull quote is shown).',
  '/notebook/personFacts': 'What was learned about the person only (FactSheet facts beside their cover).',
  '/notebook/companyFacts': 'What was learned about their company only (FactSheet facts beside its card).',
  '/notebook/affiliations': 'The other companies the person leads, founded or works with, each {company: {label, url?}, role, what (what it does, its industry and stage), source: {label, url}} (Table rows; link columns).',
  '/notebook/competitors': 'The company\'s competitors, each {competitor: {label, url?}, how, source: {label, url}} (Table rows: the competitor linked to its site, how it competes, the page that names it; link columns).',
  '/notebook/shortlistNote': 'How the shortlist is ranked.',
  '/notebook/limitsNote': 'How many limits disagree.',
};

/**
 * How to draw a notebook's page, for sua: the shape, what it can bind to,
 * the `when` flags and `/notebook/layout/` settings, and the components.
 */
export function notebookLayoutGuide(components: ReadonlyArray<{ name: string; summary: string; example?: Record<string, unknown> }>): string {
  const line = (k: string, v: string) => `- ${k}: ${v}`;
  // Each component's own example shows its props by name: a guessed name ("items" for Steps) fails the check.
  const props = (c: { example?: Record<string, unknown> }) => {
    if (!c.example) return '';
    const { id: _id, component: _c, ...rest } = c.example;
    return ` Props, e.g. ${JSON.stringify(rest)}`;
  };
  return `## A notebook's page (its layout): an A2UI document
A flat list of components; \`root\` is the top; children/child name other ids. Each prop is a literal or { "path": "/notebook/..." }.
Functions, in any value as { call: NAME, args: { … } } (an arg may be a path): formatString (value: "\${count(value:\${/notebook/options})} in the running · \${count(value:\${/notebook/findings})} findings"), formatNumber, formatCurrency, formatDate, pluralize, join (a list as words), relativeTime ("3 days ago"), formatRange (min, max, currency: "$120K–$140K"), count (a list's length).
Agent functions, answered by sua from this notebook (the page asks as you use it): findOptions (args q, limit: the options whose name or facts have every word of q, best first, as Table rows with id, name, page, link and each field key) and optionFacts (args id: {label, value} rows for a KeyValue). A search box: { "id": "q", "component": "TextField", "label": "Search", "value": { "path": "/form/q" } } and a Table with rows { "call": "findOptions", "args": { "q": { "path": "/form/q" } } }.

Data (bind with { "path": ... }):
${Object.entries(NOTEBOOK_LAYOUT_DATA).map(([k, v]) => line(k, v)).join('\n')}

Notebook settings, filled in per notebook: { "path": "/notebook/layout/<key>" }:
${Object.entries(NOTEBOOK_LAYOUT_VALUES).map(([k, v]) => line(k, v)).join('\n')}

"when" on any component draws it only when the notebook has it ("!flag" for not):
${Object.entries(NOTEBOOK_LAYOUT_FLAGS).map(([k, v]) => line(k, v)).join('\n')}

Components: Text (text, variant: h3 / body / caption), Row, Column, Card (child), Tabs (tabs: [{ title, child }]), Divider, Image (url), plus sua's:
${components.map((c) => line(c.name, c.summary.split(/(?<=[.!?])\s/)[0] + props(c))).join('\n')}

Rules:
- The header (title, status, buttons, steps) is always drawn by the page. To shape it, put a NotebookHeader first in root's children: a subtitle that says what the page is ("Meeting briefing"), cover "none" when the lead option's picture isn't what the notebook is about, steps "fold" once the work is mostly done, and a short \`side\` part (a StatStrip, a short Agenda, a Callout) for what matters at a glance. Don't repeat its title, what it's for, its steps or its done-whens elsewhere.
- Draw it like a magazine page, not a grid of boxes: give each Panel a treatment. One lede opens it (no frame, a teal eyebrow), a feature carries the main story (a rule above), asides hold facts and context beside it (a hairline on the left), a band is a full-width strip; plain (a frame) is for tools, at most 3. Rows are full width or Columns of 2:1, 1:2, 3:2, 2:3, 1:1 or 1:1:1, and two rows in a row never share a shape. Long lists go in a feature or a fold, never an aside. For a person: ProfileCard variant "cover" with a pull quote (/notebook/leadQuote); Agenda variant "numerals"; FactSheet variant "ruled" in an aside; QuoteList lead: true when its first quote should be set large.
- Vary the page: open with a row of 2–3 short parts side by side (Columns), never two long lists stacked at the top. Never put a short part (a cover, a callout, a few stats) beside a long one (an agenda, quotes, a table): it leaves a hole. Pair a cover with the facts about them. A list longer than about 6 rows goes lower, or in a Disclosure. Lists are cut to a few rows with "Show N more" (QuoteList 4–6, Agenda questions 3–5, Timeline 6–8, Table 8–12).
- Lead with what the notebook is for (a briefing leads with what to talk about and what they said; a shortlist with where it stands), then the detail. Summary, next and the stats are written for a shortlist: use them only on one.
- Panel (title, child, note) frames a part; Columns (children, widths) puts parts side by side.
- Once the notebook is written (its "written" part lists the answer's or plan's parts, each with a key, kind and size), compose the page around them: pick ONE hero (its diagram, its rubric table, or the answer itself) and give it a full-width Panel of its own near the top, "hero": true, treatment lede or feature, titled with the part's title, holding a Figure size "hero" bound to /notebook/section/<key> (rubric: true for an If/Then/Why table); place each other part where it reads best with an AnswerSections whose "only" names its key (one key: the Panel's title is the part's title; rubric: true for a table of decisions); fold a long table (over 8 rows) in a Disclosure or put it low; and end the written parts with one AnswerSections with "rest": true, so a part written later still shows. The answer's Callout, "what it rests on" (findings, Agenda) and the evidence (OptionGrid) stay; keep the evidence and the research low or folded.
- Say it with a number or a drawing when one carries the point: a Lead for the one number that matters (/notebook/numbers/<field>/best when a money or number field decides it: the highest APY, the lowest price), Bars by that field when the options differ on it (by: its key), Compare for the top two or three; a Scatter takes any two numeric fields as fields.<key>. These draw from the options as they are now; never type a value in.
- To lead with a picture of the thing itself ("a picture of a hot dog", "show me what it is", "a photo of it"): a Picture bound to /notebook/photo in a full-width Panel of its own at the top, "hero": true, treatment lede, title "" (a Panel always has a title; "" shows none). Never /notebook/picture for this: that's a summary card of the page, not a picture of anything, so the page would open on a copy of itself. With no source photo the Panel is left out; say so, and don't send them to redraw the TL;DR picture for one.
- To lead with the TL;DR picture ("lead with the TL;DR picture", "make it visual", "open with the summary image"): a Picture bound to /notebook/picture in a full-width Panel of its own at the top, "hero": true, treatment lede, title "". It already shows the best lead, the numbers and the options, so don't put a Lead, a StatStrip of the same numbers or Bars right under it: follow it with the story (where it stands, the write-up, the list).
- Page shapes, from the top: "hero + rail" (the hero full width, then a 2:1 row: the story beside the facts), "story + rail" (a feature column with asides beside it), or a "band" opener (a Lead or StatStrip row, then the story). Pick one; keep the rows below varied as above.
- Bind to paths; never type a value from today's data into the layout: it is redrawn as the notebook changes.
- Use each component's props exactly as named above; a prop it doesn't have fails the whole page. "when" takes only the flags above.
- Keep every id unique (short word characters), at most about 60 components.`;
}

/** One line per component for a change preview: "Panel “Shortlist”", "Timeline". */
function componentLabel(c: ViewComponent): string {
  const t = typeof c.title === 'string' ? c.title : typeof c.label === 'string' ? c.label : '';
  return t ? `${c.component} “${t}”` : c.component;
}

/**
 * What a layout change does, for its card: the parts it adds, removes and
 * changes, by id; and whether the top-level order moved.
 */
export function describeLayoutChange(before: NotebookLayout, after: NotebookLayout): Array<{ what: string; before: string; after: string }> {
  const b = new Map(before.components.map((c) => [c.id, c]));
  const a = new Map(after.components.map((c) => [c.id, c]));
  const added = after.components.filter((c) => !b.has(c.id)).map(componentLabel);
  const removed = before.components.filter((c) => !a.has(c.id)).map(componentLabel);
  const changed = after.components.filter((c) => b.has(c.id) && JSON.stringify(b.get(c.id)) !== JSON.stringify(c)).map(componentLabel);
  const order = (l: NotebookLayout) => ((l.components.find((c) => c.id === 'root')?.children as string[] | undefined) ?? []).join(' → ');
  const out: Array<{ what: string; before: string; after: string }> = [];
  if (after.preset !== before.preset && after.preset) out.push({ what: 'layout', before: before.preset ?? 'custom', after: after.preset });
  if (order(before) !== order(after)) out.push({ what: 'top to bottom', before: order(before) || '—', after: order(after) || '—' });
  if (added.length) out.push({ what: 'adds', before: '—', after: added.slice(0, 12).join(', ') + (added.length > 12 ? ` and ${String(added.length - 12)} more` : '') });
  if (removed.length) out.push({ what: 'removes', before: '—', after: removed.slice(0, 12).join(', ') + (removed.length > 12 ? ` and ${String(removed.length - 12)} more` : '') });
  if (changed.length) out.push({ what: 'changes', before: '—', after: changed.slice(0, 12).join(', ') + (changed.length > 12 ? ` and ${String(changed.length - 12)} more` : '') });
  return out.length ? out : [{ what: 'layout', before: '—', after: 'no change' }];
}
