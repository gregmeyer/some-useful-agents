/**
 * The sua A2UI catalog (protocol v0.9): the A2UI basic catalog plus the
 * components a dashboard widget needs that the basic one lacks (metrics,
 * tables, key/value lists, badges, links, code, sanitized HTML).
 *
 * The component APIs are the SAME objects the A2UI renderer uses
 * (`@a2ui/web_core`, pinned), so validating a view here and drawing it in the
 * browser can't disagree. The browser-side elements for the sua components
 * live in the dashboard (`assets/a2ui-sua.js`); their props must match these
 * schemas. See docs/adr/0047-a2ui-views.md.
 */
// A2UI protocol v1.0 (ADR-0084): web_core vendored from the A2UI repo, the same code the browser draws with.
import { BASIC_FUNCTIONS, Catalog, CommonSchemas, basicCatalog, z, zodToJsonSchema } from '../../vendor/a2ui-web-core-v1.mjs';

export const SUA_CATALOG_ID = 'https://some-useful-agents.dev/a2ui/catalogs/sua/v1.json';
export const A2UI_PROTOCOL_VERSION = '1.0';

// Untyped on purpose: zod v3's types for A2UI's recursive dynamic values
// overflow TypeScript ("excessively deep"). The schemas are checked at
// runtime by the A2UI processor, which is the point.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CS = CommonSchemas as any;
/** Props every component may carry (accessibility, weight), minus the envelope `id`. */
const Common = CS.ComponentCommon.omit({ id: true });
const Str = CS.DynamicString;
const Tone = Str.describe('neutral | ok | warn | err');

export interface SuaComponentDoc {
  name: string;
  summary: string;
  example: Record<string, unknown>;
}

/** sua's own components: name, zod (v3) schema, and a one-line doc for prompts. */
const SUA_COMPONENTS = [
  {
    name: 'Metric',
    summary: 'A big number with a label; optional unit, delta line and tone.',
    example: { id: 'temp', component: 'Metric', label: 'Now', value: { path: '/outputs/temp' }, unit: '°C', tone: 'ok' },
    schema: Common.extend({
      label: Str,
      value: Str,
      unit: Str.optional(),
      delta: Str.optional(),
      tone: Tone.optional(),
    }).strict(),
  },
  {
    name: 'Badge',
    summary: 'A short status pill.',
    example: { id: 'state', component: 'Badge', text: { path: '/outputs/status' }, tone: 'warn' },
    schema: Common.extend({ text: Str, tone: Tone.optional() }).strict(),
  },
  {
    name: 'KeyValue',
    summary: 'Label/value rows from an array of {label, value} objects.',
    example: { id: 'facts', component: 'KeyValue', items: { path: '/outputs/facts' } },
    schema: Common.extend({ items: CS.DynamicValue }).strict(),
  },
  {
    name: 'Table',
    summary: 'Rows (an array of objects) shown in named columns; link columns render the value as a link (`linkText` names the row field to show as its text; a cell can also be {label, url}). Optional sortColumns/defaultSort, filterColumns/filterPlaceholder and pageSize make it sortable, filterable and paged in the browser.',
    example: {
      id: 'jobs', component: 'Table', rows: { path: '/outputs/jobs' },
      columns: [{ key: 'title', label: 'Role' }, { key: 'url', label: 'Link', format: 'link', linkText: 'company' }],
    },
    schema: Common.extend({
      rows: CS.DynamicValue,
      columns: z.array(z.object({
        key: z.string().min(1).max(64),
        // Empty is fine: the first column of a comparison is often the row headings.
        label: z.string().max(80),
        format: z.enum(['text', 'link']).optional(),
        /** For a link column: the row field whose value is the link's text (e.g. "name"). */
        linkText: z.string().min(1).max(64).optional(),
      }).strict()).min(1).max(12),
      maxRows: z.number().int().min(1).max(200).optional(),
      /** Columns the viewer can sort by (click the header); `defaultSort` is "col" or "col desc". */
      sortColumns: z.array(z.string().min(1).max(64)).max(12).optional(),
      defaultSort: z.string().max(80).optional(),
      /** Columns a filter box searches (case-insensitive substring). */
      filterColumns: z.array(z.string().min(1).max(64)).max(12).optional(),
      filterPlaceholder: z.string().max(80).optional(),
      /** Rows per page, with a pager when there are more. */
      pageSize: z.number().int().min(1).max(200).optional(),
      /**
       * Clicking a row sends this action with the row's fields as inputs:
       * `{ name: 'run-agent', agent?, inputs: { LEAGUE: 'league' } }` sends
       * `in_LEAGUE` = the row's `league`. Plain strings (not bindings), so the
       * renderer leaves them to the Table, which reads the clicked row.
       */
      rowAction: z.object({
        name: z.string().min(1).max(64),
        agent: z.string().min(1).max(128).optional(),
        inputs: z.record(z.string().min(1).max(64), z.string().min(1).max(64)).optional(),
      }).strict().optional(),
    }).strict(),
  },
  {
    name: 'Disclosure',
    summary: 'A collapsible section: a label that shows or hides its child component.',
    example: { id: 'more', component: 'Disclosure', label: 'More details', child: 'more_body', open: false },
    schema: Common.extend({ label: Str, child: CS.ComponentId, open: z.boolean().optional() }).strict(),
  },
  {
    name: 'Link',
    summary: 'A link that opens in a new tab (http/https, or a dashboard path starting with /).',
    example: { id: 'src', component: 'Link', text: 'Source', url: { path: '/outputs/url' } },
    schema: Common.extend({ text: Str, url: Str }).strict(),
  },
  {
    name: 'Code',
    summary: 'Preformatted text in a monospace block.',
    example: { id: 'log', component: 'Code', text: { path: '/result' } },
    schema: Common.extend({ text: Str, language: z.string().max(32).optional() }).strict(),
  },
  {
    name: 'VegaChart',
    summary: 'Any chart from a Vega-Lite spec; its data in the spec or bound to a path (nothing is fetched).',
    example: { id: 'chart', component: 'VegaChart', height: 240, spec: { data: { values: { path: '/outputs/rows' } }, mark: 'bar', encoding: { x: { field: 'name', type: 'nominal' }, y: { field: 'count', type: 'quantitative' } } } },
    schema: Common.extend({ spec: CS.DynamicValue, height: CS.DynamicNumber.optional() }).strict(),
  },
  {
    name: 'Sparkline',
    summary: 'A small line chart of a series of numbers, with an optional label and current value.',
    example: { id: 'trend', component: 'Sparkline', values: { path: '/series/stars' }, label: 'Stars, run by run', current: { path: '/outputs/stars' } },
    schema: Common.extend({ values: CS.DynamicValue, label: Str.optional(), current: Str.optional() }).strict(),
  },
  {
    name: 'Funnel',
    summary: 'Stages as decreasing bars, from an array of {label, value}.',
    example: { id: 'signup', component: 'Funnel', stages: { path: '/outputs/stages' } },
    schema: Common.extend({ stages: CS.DynamicValue }).strict(),
  },
  {
    name: 'OptionGrid',
    summary: 'Candidates as cards (photo, rank, price, facts, stage) or a table, with a Grid/Table switch; from an array of options shaped like a notebook\'s (title, fields, price, measure, place, link, image, stage, ruledOut). `fields` (the field list) formats the facts; `actions` adds Move / Rule out buttons that send `notebook-option` actions.',
    example: { id: 'shortlist', component: 'OptionGrid', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, stages: { path: '/notebook/stages' }, layout: 'grid', sort: 'price' },
    schema: Common.extend({
      options: CS.DynamicValue,
      fields: CS.DynamicValue.optional(),
      stages: CS.DynamicValue.optional(),
      layout: z.enum(['grid', 'table']).optional(),
      /** A field key, or `price` / `measure`, optionally followed by ` desc`. */
      sort: z.string().max(80).optional(),
      /** Ruled-out options: hidden, or shown at the end (default). */
      ruledOut: z.enum(['show', 'hide']).optional(),
      actions: z.boolean().optional(),
      maxItems: z.number().int().min(1).max(100).optional(),
      /** A CSV link for exactly the options shown (`?rows=all&ids=…` is added): a same-site path. */
      csvHref: z.string().max(300).regex(/^\/[^\s"'<>?#]*$/).optional(),
      // Show only the chosen ones at first (once decided); the person's own toggle wins.
      onlyChosen: z.boolean().optional(),
      /** true: the options are an answer's sources, counted as sources, with no "best price" (an answer's evidence). */
      sources: z.boolean().optional(),
      /** false: no stage chips, stage column, stage filter or Move buttons (a notebook whose steps say how far each got). */
      stageChips: z.boolean().optional(),
      /**
       * What it can be filtered by: field keys, or `stage` / `seen` (still
       * listed vs not seen lately), as a key or {key, label}. Each shows as a
       * row of chips for the values the options have (hidden when they don't differ).
       */
      filters: z.array(z.union([z.string().min(1).max(64), z.object({ key: z.string().min(1).max(64), label: z.string().max(60).optional() }).strict()])).max(8).optional(),
    }).strict(),
  },
  {
    name: 'Scatter',
    summary: 'Items as dots on two numeric axes, with optional shaded ranges (a budget, a mileage band) and the best one highlighted; from an array of objects.',
    example: { id: 'map', component: 'Scatter', points: { path: '/notebook/options' }, x: 'measure', y: 'price', xLabel: 'Miles', yLabel: 'Price', yFormat: 'money', xBand: { path: '/notebook/bands/measure' }, yBand: { path: '/notebook/bands/price' } },
    schema: Common.extend({
      points: CS.DynamicValue,
      /** Keys into each item (dotted for nested: `fields.year`). */
      x: z.string().min(1).max(64),
      y: z.string().min(1).max(64),
      label: z.string().max(64).optional(),
      /** Key into each item for its link (a path on this dashboard, like `/notebooks/…`): a click on the dot opens it. */
      href: z.string().max(64).optional(),
      xLabel: Str.optional(),
      yLabel: Str.optional(),
      xFormat: z.enum(['number', 'money']).optional(),
      yFormat: z.enum(['number', 'money']).optional(),
      /** {min, max} ranges to shade, and which way is better on each axis (for "best"). */
      xBand: CS.DynamicValue.optional(),
      yBand: CS.DynamicValue.optional(),
      xBetter: z.enum(['higher', 'lower']).optional(),
      yBetter: z.enum(['higher', 'lower']).optional(),
      /** A 2x2: both axes 0–100 (`percent`), lines at xMid/yMid, a word in each corner (top-left, top-right, bottom-left, bottom-right), the point marked by `bestBy` (e.g. `leader`). */
      domain: z.enum(['data', 'percent']).optional(),
      xMid: z.number().optional(),
      yMid: z.number().optional(),
      quadrants: z.array(z.string().max(40)).length(4).optional(),
      bestBy: z.string().max(64).optional(),
      bestLabel: Str.optional(),
    }).strict(),
  },
  {
    name: 'Columns',
    summary: 'Children side by side with relative widths (e.g. [3, 2]); they stack on a narrow screen. `align: start` lets each keep its own height (default: stretch to the tallest).',
    example: { id: 'cols', component: 'Columns', children: ['cols_a', 'cols_b'], widths: [3, 2] },
    schema: Common.extend({ children: CS.ChildList, widths: z.array(z.number().min(1).max(12)).max(6).optional(), align: z.enum(['stretch', 'start']).optional() }).strict(),
  },
  {
    name: 'Panel',
    summary: 'A titled part of a page: a mono title, an optional note on the right, and its child. `treatment` sets how it reads: plain (a frame, the default), lede (no frame, a teal eyebrow: the opening part), feature (no frame, a rule above: the main story), aside (a hairline rule on its left: facts and context), band (full width, tinted: a strip). `hero: true` marks the one part a composed page leads with (its title set in display type); a page has at most one.',
    example: { id: 'p', component: 'Panel', title: 'Shortlist', note: 'ranked by price', child: 'p_body', treatment: 'plain' },
    schema: Common.extend({ title: Str, note: Str.optional(), child: CS.ComponentId, treatment: z.enum(['plain', 'lede', 'feature', 'aside', 'band']).optional(), /** The one part a composed notebook page leads with: its title in display type. */ hero: z.boolean().optional(), /** Set by the page while a step runs and the part has nothing yet: its title and a skeleton in place of its child. Never written by a model. */ pending: z.boolean().optional() }).strict(),
  },
  {
    name: 'Callout',
    summary: 'A highlighted paragraph with a small label (e.g. "Where it stands"), and an optional "Next:" line (`nextLabel` renames it, e.g. "How sure:"); text may use **bold**; `image`, a small drawing beside it (sua\'s own, a data: SVG).',
    example: { id: 'c', component: 'Callout', label: 'Where it stands', text: { path: '/notebook/summary' }, next: { path: '/notebook/next' } },
    schema: Common.extend({ label: Str.optional(), text: Str, next: Str.optional(), nextLabel: Str.optional(), image: Str.optional() }).strict(),
  },
  {
    name: 'StatStrip',
    summary: 'A row of boxed stats from an array of {label, value, tone?, sub?}.',
    example: { id: 's', component: 'StatStrip', items: { path: '/notebook/statItems' } },
    schema: Common.extend({ items: CS.DynamicValue }).strict(),
  },
  {
    name: 'Steps',
    summary: 'Progress as a ring plus a path of steps, from an array of {text, met, note?}; the first unmet step is "now".',
    example: { id: 'st', component: 'Steps', steps: { path: '/notebook/criteria' }, label: 'Done when' },
    schema: Common.extend({ steps: CS.DynamicValue, label: Str.optional() }).strict(),
  },
  {
    name: 'Coverage',
    summary: 'Where a search looked: a bar per source from an array of {name, found, status: found | none | blocked | skipped, note?}.',
    example: { id: 'cov', component: 'Coverage', sources: { path: '/notebook/coverage/sources' }, note: { path: '/notebook/coverage/when' } },
    schema: Common.extend({ sources: CS.DynamicValue, note: Str.optional() }).strict(),
  },
  {
    name: 'Checklist',
    summary: 'Groups of checkboxes from an array of {id, title, items: [{text, done}]}; ticking sends a `notebook-option` check action.',
    example: { id: 'chk', component: 'Checklist', groups: { path: '/notebook/checklist' } },
    schema: Common.extend({ groups: CS.DynamicValue, actions: z.boolean().optional() }).strict(),
  },
  {
    name: 'Timeline',
    summary: 'Events newest first from an array of {at, title, body?, kind?, who?, faded?, tag?, link?}. `filters` adds chips by kind (searches, notes, decisions and rulings, moves); `search` a search box (on by default past 8 events). The same event again in a row (same kind, title, who, no body) folds into one row with ×N. Past `maxItems` rows, Show N more.',
    example: { id: 'tl', component: 'Timeline', events: { path: '/notebook/timeline' }, filters: true },
    schema: Common.extend({ events: CS.DynamicValue, maxItems: z.number().int().min(1).max(50).optional(), filters: z.boolean().optional(), search: z.boolean().optional() }).strict(),
  },
  {
    name: 'ProfileCard',
    summary: 'Who a person or company is: a photo or logo (else their initials), the name, a role and org line, a one-liner, link chips (an array of web addresses or {label, url}) and an "as of" date.',
    example: { id: 'who', component: 'ProfileCard', name: { path: '/outputs/name' }, role: { path: '/outputs/title' }, org: { path: '/outputs/company' }, about: { path: '/outputs/summary' }, links: { path: '/outputs/links' } },
    schema: Common.extend({
      name: Str,
      role: Str.optional(),
      org: Str.optional(),
      about: Str.optional(),
      image: Str.optional(),
      /** The page their photo is on, and why it's taken to be them (shown under it). */
      imageFrom: Str.optional(),
      imageWhy: Str.optional(),
      /** A same-site path a "Not them" button posts to. */
      rejectHref: Str.optional(),
      links: CS.DynamicValue.optional(),
      asOf: Str.optional(),
      /** cover: a large portrait and the name in display type, for the lead of a briefing. */
      variant: z.enum(['card', 'cover']).optional(),
      /** A pull quote under them (cover). */
      quote: Str.optional(),
      /** Where the pull quote was said: the page's address, and its name. */
      quoteFrom: Str.optional(),
      quoteBy: Str.optional(),
    }).strict(),
  },
  {
    name: 'FactSheet',
    summary: 'What is known, from an array of {label, value, url?, from?, at?, estimate?, group?}: rows under their group, each with its source ↗ (or `from`, when it came from something given, not a page) and date, estimates marked ≈; `missing` (an array of strings) lists what wasn\'t found.',
    example: { id: 'facts', component: 'FactSheet', facts: { path: '/outputs/facts' }, missing: { path: '/outputs/not_found' } },
    schema: Common.extend({ facts: CS.DynamicValue, missing: CS.DynamicValue.optional(), variant: z.enum(['grid', 'ruled']).optional() }).strict(),
  },
  {
    name: 'QuoteList',
    summary: 'What someone said or wrote, from an array of {quote, title?, href?, source?, sourceText?, at?, ask?, group?, chosen?}: grouped by `group` (grouped: false for one list), each with its source ↗, date and an "Ask:" line; a search box past 8, Show N more past `maxItems` (default 4).',
    example: { id: 'said', component: 'QuoteList', items: { path: '/notebook/quotes' }, maxItems: 4 },
    schema: Common.extend({
      items: CS.DynamicValue,
      grouped: z.boolean().optional(),
      maxItems: z.number().int().min(1).max(50).optional(),
      search: z.boolean().optional(),
      /** Set its first quote large, as a pull quote. */
      lead: z.boolean().optional(),
    }).strict(),
  },
  {
    name: 'Changes',
    summary: 'What changed since last time, by kind. `items` [{kind: new|price|changed|gone|missing, title, detail?, href?, tone?: ok|warn}].',
    example: { id: 'changes', component: 'Changes', items: { path: '/notebook/changes' } },
    schema: Common.extend({
      items: CS.DynamicValue,
      title: Str.optional(),
      /** What it says when nothing changed. */
      empty: Str.optional(),
      /** Items shown per kind before "Show N more" (default 5). */
      maxItems: z.number().int().min(1).max(50).optional(),
    }).strict(),
  },
  {
    name: 'Stories',
    summary: 'Articles or posts: a thumbnail, the title linked, a line of summary, then source · date. `items` [{title, url?, summary?, image?, source?, at?}]; the source\'s initials stand in for a missing image; Show N more past `maxItems` (default 10).',
    example: { id: 'news', component: 'Stories', items: { path: '/outputs/headlines' } },
    schema: Common.extend({
      items: CS.DynamicValue,
      title: Str.optional(),
      /** What it says with no stories. */
      empty: Str.optional(),
      /** Stories shown before "Show N more" (default 10). */
      maxItems: z.number().int().min(1).max(50).optional(),
      /** hide: no thumbnail column (a feed with no pictures). */
      thumbs: z.enum(['show', 'hide']).optional(),
    }).strict(),
  },
  {
    name: 'Itinerary',
    summary: 'A plan in order, day by day. `days` [{when, items: [{text, note?, refs?}]}]; `before` (do first) and `open` (to decide) lists; Copy as text.',
    example: { id: 'plan', component: 'Itinerary', days: { path: '/notebook/planDays' }, before: { path: '/notebook/planBefore' }, open: { path: '/notebook/planOpen' } },
    schema: Common.extend({
      days: CS.DynamicValue,
      before: CS.DynamicValue.optional(),
      open: CS.DynamicValue.optional(),
      title: Str.optional(),
      /** Headings for the before and open lists (default "Before you start", "Still open"), and what it says with nothing yet. */
      beforeLabel: Str.optional(),
      openLabel: Str.optional(),
      empty: Str.optional(),
      copy: z.boolean().optional(),
    }).strict(),
  },
  {
    name: 'AnswerSections',
    summary: 'The parts an answer was asked for, in order: `sections` [{key, title, kind: steps|table|text|diagram, items: [{text, detail?, refs?}] | columns + rows: [{cells, refs?}] + note? | body | diagram (laid out by sua: ladder, split or flow) + caption?}]; steps numbered, tables as a table, **bold** in text, diagrams drawn as bars; refs [{label, href}] link what each rests on. Each part comes with a fold and a closed line (`gist`) sua set (ADR-0110): the answer\'s lead parts open, a read\'s details and anything past ~500 words folded, each folded part still saying its point in a line; tables show 5 rows, then "Show N more"; long cells and prose are clipped, the rest one press away; printing opens everything. `open: ["key"]` (two at most) opens a folded part this page leads with. A table with a `shape` draws as that (ADR-0111): "compare" as numbered before → after rows with Why one press away; "checks" as ✓ ○ ✗ lines (an outside source, only the page\'s own word or one click away, nothing); "chips" as words, the ones not explained first. `only: ["key"]` draws just those parts, in that order (one key: without its own title, the Panel\'s says it); `rest: true` draws the parts no other part of the page places. A runbook\'s parts can be placed by what each is for: `roles: ["ready"]` (what to have ready), `["method"]` (the steps and what to copy), `["trouble"]` (what goes wrong), `["background"]` (the guides, the why); `style: "runbook"` draws steps as cards (a big number, how, a ✓ what you\'ll see, an if-not aside, a box to tick, and the part to copy inside the step that uses it) and a what-goes-wrong table as symptom → fix rows.',
    example: { id: 'details', component: 'AnswerSections', sections: { path: '/notebook/answerSections' } },
    schema: Common.extend({
      sections: CS.DynamicValue,
      title: Str.optional(),
      /** What it says with nothing yet. */
      empty: Str.optional(),
      /** Only these parts, by key, in this order. A part placed by key shows open. */
      only: z.array(Str).optional(),
      /** At most two parts, by key, to show open though sua folded them (ADR-0110): the part this page leads with. */
      open: z.array(Str).max(2).optional(),
      /** The parts no other part of the page places (a notebook page resolves it to `skip`). */
      rest: z.boolean().optional(),
      /** Every part but these, by key. */
      skip: z.array(Str).optional(),
      /** Draw tables as ruled decision rows (if… → then…, why beneath) instead of a grid: for a rubric. "auto": only a table whose first column is a condition (If…, When…). */
      rubric: z.union([z.boolean(), z.literal('auto')]).optional(),
      /** Only the parts for these runbook roles (core runbookRole): ready, method, trouble, background. */
      roles: z.array(z.enum(['ready', 'method', 'trouble', 'background'])).optional(),
      /** "runbook": steps as cards with the part to copy inside its step; what goes wrong as symptom → fix rows. */
      style: z.literal('runbook').optional(),
      /** Runbook roles another part of the page places (a notebook page sets it for `rest`). */
      skipRoles: z.array(Str).optional(),
    }).strict(),
  },
  {
    name: 'RunbookLesson',
    summary: 'A runbook read as a lesson (ADR-0097), from `lesson` (/notebook/runbook/lesson): `part` "opening" (what you\'ll make, from `outcome`, then "You\'ll be able to" and its goals), "needs" (what you\'ll need, a box to tick for each, kept in this browser) or "finish" (you\'re done when…, key points, what\'s next, and a self-check with its answers folded).',
    example: { id: 'finish', component: 'RunbookLesson', part: 'finish', lesson: { path: '/notebook/runbook/lesson' } },
    schema: Common.extend({ lesson: CS.DynamicValue, part: z.enum(['opening', 'needs', 'finish']), outcome: Str.optional() }).strict(),
  },
  {
    name: 'Figure',
    summary: 'One written part on its own (`section`: /notebook/section/<key>, the same shape as an AnswerSections item), drawn large when `size` is "hero" (a ladder with tall bars, a split as a wide band, a rubric as ruled rows); `caption` under it; `rubric: true` for a table of decisions. Its title comes from the Panel around it.',
    example: { id: 'fig', component: 'Figure', section: { path: '/notebook/section/one-way-to-ladder-25-000' }, size: 'hero' },
    schema: Common.extend({ section: CS.DynamicValue, size: z.enum(['hero', 'inline']).optional(), caption: Str.optional(), rubric: z.union([z.boolean(), z.literal('auto')]).optional(), style: z.literal('runbook').optional() }).strict(),
  },
  {
    name: 'Lead',
    summary: 'The one number that matters, set large in display type with a small label and a line under it: `stat` {value, label, note?, href?, tone?} from the notebook (/notebook/numbers/<field>/best, /high, /low, /count), or `value`, `label`, `note` given.',
    example: { id: 'lead', component: 'Lead', stat: { path: '/notebook/numbers/apy/best' } },
    schema: Common.extend({ stat: CS.DynamicValue.optional(), value: Str.optional(), label: Str.optional(), note: Str.optional(), tone: Tone.optional(), href: Str.optional() }).strict(),
  },
  {
    name: 'Picture',
    summary: 'The notebook\'s TL;DR picture, as it was last drawn or redrawn: one image made from the notebook\'s own data (the best lead or who it\'s about, the numbers, the options as bars or picture tiles). `picture` {src, alt, href, caption} from /notebook/picture; or, bound to /notebook/photo, a real photo of what it\'s about from one of its sources, credited. The opener for a page meant to be looked at or shared; one per page, full width or the wide side of a row.',
    example: { id: 'pic', component: 'Picture', picture: { path: '/notebook/picture' } },
    schema: Common.extend({ picture: CS.DynamicValue, caption: Str.optional() }).strict(),
  },
  {
    name: 'Bars',
    summary: 'Options as horizontal bars by one numeric field (`by`: a field key; APY by account, salary by role, price by listing), best first and marked, from `options` and `fields` (/notebook/options, /notebook/fields); `top` (default 8); ruled-out options left out.',
    example: { id: 'bars', component: 'Bars', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, by: 'apy', top: 8 },
    schema: Common.extend({ options: CS.DynamicValue, fields: CS.DynamicValue.optional(), by: z.string().min(1).max(64), top: z.number().int().min(2).max(20).optional(), label: z.string().max(64).optional(), empty: Str.optional() }).strict(),
  },
  {
    name: 'DayBars',
    summary: 'One number on each of the last days, as columns with the value over each and the day under it, the latest marked: `days` is an array of {label, value, text?} oldest first (label: "Mon" or "Today"; text: the value as it should read, "6" or "-1.46%"). `title` says what is counted ("Matches, last 7 days"). For a count that changes from day to day; needs three or more days.',
    example: { id: 'week', component: 'DayBars', days: { path: '/board/figures/lead/days' }, title: 'Matches, last 7 days' },
    schema: Common.extend({ days: CS.DynamicValue, title: Str.optional() }).strict(),
  },
  {
    name: 'Scorecard',
    summary: 'A comparison\'s scorecard, worked out in code: options by weighted criteria (each 0–4, or — when unknown, never zero), the gates (passes ✓, fails ✗, not known ?), the score as a range out of 100, how much is known, provisional and ruled-out rows with why, the leader, and weights that would put another option first. Bind `card` to /notebook/scorecard and `options` to /notebook/options (for each score\'s source).',
    example: { id: 'score', component: 'Scorecard', card: { path: '/notebook/scorecard' }, options: { path: '/notebook/options' } },
    schema: Common.extend({ card: CS.DynamicValue, options: CS.DynamicValue.optional(), empty: Str.optional() }).strict(),
  },
  {
    name: 'Compare',
    summary: 'Two or three options side by side, their facts ruled line by line: the `top` (default 2) as the notebook ranks them, or by one field (`by`); `facts` names the field keys to show (else every short fact they have).',
    example: { id: 'cmp', component: 'Compare', options: { path: '/notebook/options' }, fields: { path: '/notebook/fields' }, top: 2 },
    schema: Common.extend({ options: CS.DynamicValue, fields: CS.DynamicValue.optional(), top: z.number().int().min(2).max(3).optional(), by: z.string().max(64).optional(), facts: z.array(z.string().max(64)).max(8).optional(), empty: Str.optional() }).strict(),
  },
  {
    name: 'AnswerNext',
    summary: 'An answer\'s next step (ADR-0112): how sure it is (`sure`, e.g. "not sure yet") and why (`unsure`), then the one thing still to settle (`todo`) with an Ask this button that asks it as a follow-up (`ask`, where it posts). sua places it after the TL;DR card on every answer page; a page that places it keeps its own.',
    example: { id: 'answer_next', component: 'AnswerNext', sure: { path: '/notebook/answer/sure' }, unsure: { path: '/notebook/answer/unsure' }, todo: { path: '/notebook/answer/todo' }, ask: { path: '/notebook/answer/ask' } },
    schema: Common.extend({ sure: CS.DynamicValue.optional(), unsure: CS.DynamicValue.optional(), todo: CS.DynamicValue.optional(), ask: CS.DynamicValue.optional() }).strict(),
  },
  {
    name: 'Agenda',
    summary: 'What to talk about: numbered `points` (strings or {text, note?, refs?: [{label, href}]}) to tick off as you go (kept in this browser), then `questions` to ask and things to `watch` for (strings or {text}), with Copy as text, Edit when `editHref` is given, and Replace on each point when `replaceHref` is (it posts the point\'s place `at` and `text` there).',
    example: { id: 'agenda', component: 'Agenda', points: { path: '/notebook/talkingPoints' }, questions: { path: '/notebook/questions' }, maxQuestions: 3 },
    schema: Common.extend({
      points: CS.DynamicValue,
      questions: CS.DynamicValue.optional(),
      /** Questions shown before "Show N more" (default 3). */
      maxQuestions: z.number().int().min(1).max(20).optional(),
      /** Points shown before "Show N more" (default: all). Printed whole. */
      maxPoints: z.number().int().min(1).max(50).optional(),
      watch: CS.DynamicValue.optional(),
      title: Str.optional(),
      check: z.boolean().optional(),
      copy: z.boolean().optional(),
      /** A page to edit the points on (shown as Edit beside Copy as text). */
      editHref: Str.optional(),
      /** Where Replace on a point posts (`at`, `text`): strike it and write a new one in its place. */
      replaceHref: Str.optional(),
      /** numerals: large teal numbers instead of small circles. */
      variant: z.enum(['list', 'numerals']).optional(),
      /** Headings for the questions and watch lists (default "Questions to ask", "Watch out for"), and what it says with nothing yet. */
      questionsLabel: Str.optional(),
      watchLabel: Str.optional(),
      empty: Str.optional(),
    }).strict(),
  },
  {
    name: 'NotebookHeader',
    summary: 'A notebook page\'s header (notebook pages only, first in root): its title, status and buttons, drawn by the page; the layout says its cover (lead: the lead option\'s picture; none), a subtitle, whether it shows what it\'s for, whether its steps are shown or folded, and a `side` component drawn on its right.',
    example: { id: 'header', component: 'NotebookHeader', subtitle: 'Meeting briefing', steps: 'fold', side: 'glance' },
    schema: Common.extend({
      cover: z.enum(['lead', 'none']).optional(),
      subtitle: Str.optional(),
      statement: z.boolean().optional(),
      steps: z.enum(['show', 'fold']).optional(),
      side: CS.ComponentId.optional(),
    }).strict(),
  },
  {
    name: 'ChipList',
    summary: 'Short chips from an array of strings or {text, tone?, title?}; a warn chip stands out.',
    example: { id: 'lim', component: 'ChipList', items: { path: '/notebook/limitChips' } },
    schema: Common.extend({ items: CS.DynamicValue }).strict(),
  },
  {
    name: 'SanitizedHtml',
    summary: 'Agent-written HTML, passed through sua\'s allowlist sanitizer before display (no scripts).',
    example: { id: 'card', component: 'SanitizedHtml', html: { path: '/outputs/html' } },
    schema: Common.extend({ html: Str }).strict(),
  },
] as const;

/**
 * Board-only components (docs/boards.md): the layout and tiles of a canvas
 * board. They're in the sua catalog so the browser draws them, but agent views
 * can't use them (validateViewComponents refuses them unless it's validating a
 * board) and they're left out of the component docs agents see for views.
 */
const BOARD_COMPONENTS = [
  {
    name: 'Grid',
    summary: 'Tiles in responsive columns (each at least minWidth px wide, default 280); wrap a child in Cell to span columns or rows.',
    example: { id: 'today_grid', component: 'Grid', children: ['cell_weather', 'cell_news'], minWidth: 280 },
    schema: Common.extend({ children: CS.ChildList, minWidth: z.number().int().min(120).max(800).optional() }).strict(),
  },
  {
    name: 'Cell',
    summary: 'A Grid child that spans several columns (span, 1–4) and/or rows (rows, 1–4).',
    example: { id: 'cell_weather', component: 'Cell', child: 'tile_weather', span: 2 },
    schema: Common.extend({ child: CS.ComponentId, span: z.number().int().min(1).max(4).optional(), rows: z.number().int().min(1).max(4).optional() }).strict(),
  },
  {
    name: 'Section',
    summary: 'A titled group of the board.',
    example: { id: 'today', component: 'Section', title: 'Today', child: 'today_grid' },
    schema: Common.extend({ title: Str, child: CS.ComponentId }).strict(),
  },
  {
    name: 'AgentTile',
    summary: "An agent's tile: its latest result drawn with its own view, with Run and the tile's controls. `chrome: bare` drops the frame and header (inside a Panel that titles it, on a composed page).",
    example: { id: 'tile_weather', component: 'AgentTile', agentId: 'weather-forecast' },
    schema: Common.extend({
      agentId: z.string().min(1).max(128),
      palette: z.enum(['default', 'dark', 'light', 'accent-teal', 'accent-red', 'accent-green']).optional(),
      chrome: z.enum(['card', 'bare']).optional(),
    }).strict(),
  },
  {
    name: 'SystemTile',
    summary: 'One of the health tiles (runs today, failure rate, average duration, agents, scheduler).',
    example: { id: 'tile_runs', component: 'SystemTile', tileId: '_system-runs-today' },
    schema: Common.extend({
      tileId: z.string().regex(/^_[a-z0-9_-]+$/i),
      palette: z.enum(['default', 'dark', 'light', 'accent-teal', 'accent-red', 'accent-green']).optional(),
    }).strict(),
  },
] as const;

/**
 * Components only a notebook's TL;DR card may use (ADR-0096): the card's
 * own renderer draws them (dashboard views/notebook-tldr.ts), as the PNG,
 * the page's card and the brief's. Pictures, credits, names and numbers are
 * bound from the card's data at /tldr/…, never written in.
 */
const TLDR_COMPONENTS = [
  {
    name: 'PhotoCover',
    summary: 'A photo full-bleed with words over it on a scrim: `photo` bound to /tldr/photo or /tldr/photos/N (never an address); `kicker`, `headline`, `takeaway` (bind /tldr/title, /tldr/headline, /tldr/takeaway, or a short label); `scrim` dark | light | none; `align` where the words sit (top | center | bottom); `focus` the part of the photo kept (top | center | bottom); `height` short | tall. Its credit is drawn on it.',
    example: { id: 'cover', component: 'PhotoCover', photo: { path: '/tldr/photo' }, kicker: { path: '/tldr/title' }, headline: { path: '/tldr/headline' }, scrim: 'dark', align: 'bottom' },
    schema: Common.extend({
      photo: CS.DynamicValue,
      kicker: Str.optional(), headline: Str.optional(), takeaway: Str.optional(),
      scrim: z.enum(['dark', 'light', 'none']).optional(),
      align: z.enum(['top', 'center', 'bottom']).optional(),
      focus: z.enum(['top', 'center', 'bottom']).optional(),
      height: z.enum(['short', 'tall']).optional(),
    }).strict(),
  },
  {
    name: 'PhotoGrid',
    summary: 'Up to four of the card\'s photos side by side, each credited under it: `photos` bound to /tldr/photos; `count` 1–4; `ratio` 4:3 | 1:1 | 16:10.',
    example: { id: 'grid', component: 'PhotoGrid', photos: { path: '/tldr/photos' }, count: 3, ratio: '4:3' },
    schema: Common.extend({ photos: CS.DynamicValue, count: z.number().int().min(1).max(4).optional(), ratio: z.enum(['4:3', '1:1', '16:10']).optional() }).strict(),
  },
  {
    name: 'TldrPart',
    summary: 'One of the standard card\'s parts, drawn as it always is from the notebook\'s data: `part` header (TL;DR, the date, the title or headline and takeaway) | lead (the lead and its facts) | hero (one thing very large) | stats (up to three numbers) | bars (the options as ranked bars) | points (the first findings) | photos (a strip of its photos, credited) | foot (where it\'s from).',
    example: { id: 'nums', component: 'TldrPart', part: 'stats' },
    schema: Common.extend({ part: z.enum(['header', 'lead', 'hero', 'stats', 'bars', 'points', 'photos', 'foot']) }).strict(),
  },
] as const;

/** Components only a TL;DR card may use. */
export const TLDR_COMPONENT_NAMES: readonly string[] = TLDR_COMPONENTS.map((c) => c.name);

/** The TL;DR card's own components with a summary and an example, for the TL;DR agent. */
export function tldrComponentDocs(): SuaComponentDoc[] {
  return TLDR_COMPONENTS.map(({ name, summary, example }) => ({ name, summary, example: { ...example } }));
}

/** Components only a board may use. */
export const BOARD_COMPONENT_NAMES: readonly string[] = BOARD_COMPONENTS.map((c) => c.name);

/** Basic catalog component APIs (Text, Image, Row, Column, List, Card, Button, …). */
function basicComponentApis(): Array<{ name: string; schema: unknown }> {
  return [...basicCatalog.components.values()].map((v) => { const c = v as { name: string; schema: unknown }; return { name: c.name, schema: c.schema }; });
}

/**
 * sua's own A2UI functions (ADR-0087), as the server validates them: name,
 * return type, args. What each does runs in the browser
 * (dashboard assets/sua-functions.js, the same names and args; a test keeps
 * them in step); here it never runs.
 */
const suaFn = (name: string, returnType: string, description: string, args: Record<string, unknown>) =>
  ({ name, returnType, description, allowedCallers: 'rendererOnly', schema: z.object(args).strict(), execute: () => undefined });
export const SUA_FUNCTIONS = [
  suaFn('join', 'string', 'A list as words: "hotel, rental" (separator ", " unless given; last, e.g. " and ", before the last item).', { value: CS.DynamicValue, separator: z.string().optional(), last: z.string().optional() }),
  suaFn('relativeTime', 'string', 'A date or time as how long ago or until: "3 days ago", "in 2 hours".', { value: CS.DynamicString }),
  suaFn('formatRange', 'string', 'Two numbers as a range: "$120K–$140K" with a currency code, "120–140" without; one end when they match or one is missing.', { min: CS.DynamicValue, max: CS.DynamicValue, currency: z.string().optional() }),
  suaFn('count', 'number', 'How many items a list has (0 when it has none or isn\'t a list).', { value: CS.DynamicValue }),
];
export const SUA_FUNCTION_NAMES: readonly string[] = SUA_FUNCTIONS.map((f) => f.name);

/**
 * sua's agent functions (ADR-0088): declared here and in the browser with no
 * implementation, so the A2UI 1.0 renderer sends each call to the dashboard
 * (callAgentFunction) and draws the answer. They answer only on a notebook's
 * own page, about that notebook (dashboard lib/a2ui-agent-functions.ts).
 */
const agentFn = (name: string, returnType: string, description: string, args: Record<string, unknown>) =>
  ({ name, returnType, description, allowedCallers: 'rendererOnly', schema: z.object(args).strict() });
export const SUA_AGENT_FUNCTIONS = [
  agentFn('findOptions', 'array', "The notebook's options in the running whose name or facts have every word of q, best first, as rows for a Table: {id, name, page, link, and a value per field key}. Empty q: the best. limit: at most this many (10 unless given, 50 at most).", { q: CS.DynamicString, limit: CS.DynamicValue.optional() }),
  agentFn('optionFacts', 'array', "One option's facts as {label, value} rows for a KeyValue: id is the option's id (a findOptions row's id).", { id: CS.DynamicString }),
];
export const SUA_AGENT_FUNCTION_NAMES: readonly string[] = SUA_AGENT_FUNCTIONS.map((f) => f.name);

let catalog: Catalog<never> | undefined;

/** The sua catalog, built once. */
export function suaCatalog(): Catalog<never> {
  if (!catalog) {
    const components = [...basicComponentApis(), ...[...SUA_COMPONENTS, ...BOARD_COMPONENTS, ...TLDR_COMPONENTS].map(({ name, schema }) => ({ name, schema }))];
    catalog = new Catalog(SUA_CATALOG_ID, '1.0', components as never[], [...BASIC_FUNCTIONS, ...SUA_FUNCTIONS, ...SUA_AGENT_FUNCTIONS] as never[]) as Catalog<never>;
  }
  return catalog;
}

/** Component names in the sua catalog, basic first. */
export function suaCatalogComponentNames(): string[] {
  return [...suaCatalog().components.keys()];
}

/** The sua-only components with a one-line summary and an example, for docs and prompts. */
export function suaComponentDocs(): SuaComponentDoc[] {
  return SUA_COMPONENTS.map(({ name, summary, example }) => ({ name, summary, example: { ...example } }));
}

/** The board-only components with a summary and an example, for board prompts (board-place, the board builder). */
export function boardComponentDocs(): SuaComponentDoc[] {
  return BOARD_COMPONENTS.map(({ name, summary, example }) => ({ name, summary, example: { ...example } }));
}

/** What the sua catalog is for, for an agent drawing with it (the catalog document's `instructions`). */
export const SUA_CATALOG_INSTRUCTIONS = [
  'sua draws agent results, notebooks and boards with this catalog: the A2UI v1.0 basic components plus sua\'s own.',
  'Bind a value to the surface\'s data with {"@path": "/a/b"}; inside a List template, a path without a leading slash is relative to the item. Write a literal when it never changes.',
  'One component has id "root". Ids are identifiers (letters, digits and _). A container lists its children by id, or repeats a template over a list: {"path": "/items", "componentId": "row"}.',
  'Prefer sua\'s components for what they are for (Metric for a number, Table for rows, Bars for a ranking, Callout for the answer) over composing them from Text, Row and Column.',
  'Board pages only: Grid, Cell, Section, AgentTile and SystemTile.',
  'A notebook\'s TL;DR card only: PhotoCover, PhotoGrid and TldrPart.',
].join(' ');

/** A zod-derived JSON schema with A2UI's REF markers made $refs to common types, and its generic "Represents a …" notes dropped. */
function catalogJson(n: unknown): unknown {
  if (Array.isArray(n)) return n.map(catalogJson);
  if (!n || typeof n !== 'object') return n;
  const o = n as Record<string, unknown>;
  const m = typeof o.description === 'string' ? /^REF:([^|]+)(?:\|([\s\S]*))?$/.exec(o.description) : null;
  if (m) {
    const ref = m[1].trim();
    const note = m[2]?.trim();
    return { $ref: ref.startsWith('#/$defs/') ? `common_types.json${ref}` : ref, ...(note && !/^Represents an? /.test(note) ? { description: note } : {}) };
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (k === 'description' && typeof v === 'string' && /^Represents an? /.test(v)) continue;
    if (k === '$schema') continue;
    out[k] = catalogJson(v);
  }
  return out;
}

let catalogDocument: Record<string, unknown> | undefined;

/**
 * The sua catalog as an A2UI v1.0 catalog document (ADR-0085), what its
 * `catalogId` names: the basic components and functions as A2UI publishes
 * them, and sua's own, each with its props (from its schema), a one-line
 * description and an example. A2UI's own loader (`Catalog.fromJson`) reads
 * it back; the dashboard serves it at /a2ui/catalogs/sua/v1.json. Built once.
 */
export function suaCatalogDocument(): Record<string, unknown> {
  if (catalogDocument) return structuredClone(catalogDocument);
  const doc = suaCatalog().toJson();
  const components = (doc.components ?? {}) as Record<string, unknown>;
  const docs = new Map<string, { summary: string; example: Record<string, unknown>; board: boolean; tldr?: boolean }>([...SUA_COMPONENTS.map((c) => ({ ...c, board: false })), ...BOARD_COMPONENTS.map((c) => ({ ...c, board: true })), ...TLDR_COMPONENTS.map((c) => ({ ...c, board: false, tldr: true }))].map((c) => [c.name as string, c]));
  for (const api of suaCatalog().components.values() as Iterable<{ name: string; schema: unknown }>) {
    const d = docs.get(api.name);
    if (!d) continue;
    const j = zodToJsonSchema(api.schema, { target: 'jsonSchema2019-09', $refStrategy: 'none' });
    const all = (catalogJson(j.properties ?? {}) ?? {}) as Record<string, unknown>;
    const props = Object.fromEntries(Object.entries(all).filter(([k]) => k !== 'id' && k !== 'component' && !k.startsWith('@')));
    const required = (Array.isArray(j.required) ? j.required as string[] : []).filter((r) => r !== 'id' && r !== 'component');
    components[api.name] = { type: 'object', description: `${d.summary}${d.board ? ' Board pages only.' : ''}${d.tldr ? ' A notebook\'s TL;DR card only.' : ''}`, properties: { component: { const: api.name }, ...props }, required: ['component', ...required], examples: [d.example] };
  }
  catalogDocument = {
    $id: SUA_CATALOG_ID, ...doc, components,
    title: 'sua', description: 'The components sua draws agent results, notebooks and boards with: A2UI v1.0\'s basic catalog plus sua\'s own.',
    instructions: SUA_CATALOG_INSTRUCTIONS,
  };
  return structuredClone(catalogDocument);
}

