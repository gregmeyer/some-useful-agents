/**
 * A notebook's pipeline (goal surfaces G2–G3): run each agent in order with
 * the notebook's goal as context, then have the notebook keeper turn what it
 * found into entries (options, evidence, notes, ruled-out decisions), skipping
 * anything the notebook already has. Entries carry the agent and run they came
 * from. One pipeline run per notebook at a time.
 */
import { NAMED_PAGE_LABEL } from './notebook-named-page.js';
import { CARRIED_BY } from './notebook-carry.js';
import { randomUUID } from 'node:crypto';
import { inBackground } from './background.js';
import { keeperParts } from './keeper-parts.js';
import { subjectHost,
  NotebookStore, SYSTEM_AGENT_IDS, notebookViewData, rankOptions, checksLeft, splitFacts, groundFacts, executeAgentDag, extractTaggedJson, entryKey, cleanData, cleanSources, optionFingerprint, NOTEBOOK_ENTRY_KINDS, type NotebookSearchSource,
  type Agent, type Notebook, type NotebookEntry, type NotebookField, type NotebookStep, type NotebookEntryKind, type NotebookPassKind,
  trackedFacts, stepFacts,
} from '@some-useful-agents/core';
import { ANSWER_OUTSIDE_PUBLISHERS, asksForPick, answerSubjects, evidenceOrigin, sourceSpread, givenBrief, givenWaitingReason, notebookClosedReason } from '@some-useful-agents/core';
import { givenReadingReason } from './notebook-given-read.js';
import { parseJsonFromOutput } from '../views/output-widgets.js';
import type { getContext } from '../context.js';
import { runDispatchedAgentToTerminal } from '../routes/inbox-engine.js';
import { ensureSystemAgentCurrent } from '../routes/inbox-catalog.js';
import { buildLlmSettingsSnapshot } from './llm-settings-snapshot.js';
import { startListingPhotos } from './notebook-photos.js';
import { startNotebookPictures } from './notebook-pictures.js';

type Ctx = ReturnType<typeof getContext>;

export const NOTEBOOK_KEEPER_ID = 'notebook-keeper';
/** The "agent" a setup pass is kept as: no search, just the goal and what the notebook has. */
export const NOTEBOOK_SETUP = 'notebook-setup';
const OUTPUT_CAP = 12_000;
const MAX_ENTRIES_PER_RUN = 12;
/** A run that files its own structured block (no keeper in between) may add more. */
const MAX_DIRECT_ENTRIES = 50;

/** Options named in a brief, at most; the rest are counted. */
const BRIEF_OPTIONS = 40;

/**
 * What the notebook already has, for a search agent: the options in the
 * running (so it doesn't bring them again) and, for each, the facts the
 * notebook tracks that it's still missing (so an agent can fill those in,
 * by the option's name, instead of only finding new ones). Best first.
 */
export function notebookGaps(nb: Notebook, entries: readonly NotebookEntry[]): string {
  const options = rankOptions(nb, notebookViewData(nb, entries).notebook.options);
  if (!options.length) return '';
  const tracked = trackedFacts(nb);
  const missing = (o: (typeof options)[number]) => tracked.filter((f) => o.fields[f.key] === undefined || o.fields[f.key] === '').map((f) => f.label.toLowerCase());
  const shown = options.slice(0, BRIEF_OPTIONS);
  const gaps = shown.filter((o) => missing(o).length);
  const more = options.length - shown.length;
  return [
    `It has ${String(options.length)} option${options.length === 1 ? '' : 's'} in the running; don't add these again: ${shown.map((o) => o.name).join('; ')}${more ? `; and ${String(more)} more` : ''}.`,
    gaps.length ? `Facts still missing (find them, with a source, and give them under the option's name):\n${gaps.map((o) => `- ${o.name} — ${missing(o).join(', ')}`).join('\n')}` : '',
  ].filter(Boolean).join('\n');
}

/** Options per run for a check step: each is looked up on the web, so a few at a time. */
export const CHECK_BATCH = 8;

/**
 * The options in the running, best first, as JSON for an agent that works
 * on them: id, name, facts by label, sources and its own notes, and (for a
 * check step) the checks it still needs, only those options, a few at a time.
 */
export function optionsInput(nb: Notebook, entries: readonly NotebookEntry[], forChecks = false, top?: number): string {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const ranked = rankOptions(nb, notebookViewData(nb, entries).notebook.options);
  // A check step on the top N checks only those.
  let options = (top ? ranked.slice(0, top) : ranked).map((o) => ({ o, left: checksLeft(nb, o) }));
  if (forChecks) options = options.filter((x) => x.left.length).slice(0, CHECK_BATCH);
  else options = options.slice(0, BRIEF_OPTIONS);
  return JSON.stringify(options.map(({ o, left }) => {
    const facts: Record<string, unknown> = {};
    for (const f of nb.fields) if (o.fields[f.key] !== undefined && o.fields[f.key] !== '') facts[f.label] = o.fields[f.key];
    const sources = [...new Set([o.link, ...Object.values(o.factMeta ?? {}).map((m) => m.source)].filter((u): u is string => !!u))].slice(0, 6);
    return { id: o.id, name: o.name, facts, sources, text: (byId.get(o.id)?.body ?? '').replace(/\s+/g, ' ').slice(0, 1500), ...(forChecks ? { left } : {}) };
  }));
}

/**
 * A question in parts (ADR-0106): each is looked into on its own, where it
 * says to look, and each source says which part(s) it answers.
 */
export function partsBrief(nb: Pick<Notebook, 'parts'>): string {
  if (!nb.parts?.length) return '';
  return `It's a question in ${String(nb.parts.length)} parts. Look into each on its own, where it says to look, and give each source "parts": the ids of the parts it answers (one or more):\n${nb.parts.map((p) => `- ${p.id}: ${p.question}${p.where ? ` (look: ${p.where})` : ''}`).join('\n')}`;
}

/** The page the question named: what it's about, so a namesake elsewhere isn't taken for it. */
export function namedPageBrief(nb: Pick<Notebook, 'given'>): string {
  const pages = (nb.given ?? []).filter((g) => g.state === 'given' && g.label.startsWith(NAMED_PAGE_LABEL) && g.text).map((g) => g.text!.split('\n')[0]);
  return pages.length ? `It's about what's at ${pages.join(' and ')} (read above, in its own words): pages about something else with the same name don't count, and a source about a different buyer or market doesn't support a claim about it.` : '';
}

/**
 * Pages cited in the conversation the notebook came from that no check has
 * found a quote on yet: a step reads each and files what it actually says,
 * with a quote, rather than trusting what was said about it.
 */
export function carriedBrief(entries: readonly NotebookEntry[]): string {
  const open = entries.filter((e) => e.kind === 'evidence' && e.by === CARRIED_BY && e.fingerprint && e.trace?.status !== 'found');
  if (!open.length) return '';
  return `Pages cited in the conversation this came from, not checked yet (what was said about them may be wrong): read each, and file what it actually says with a quote from the page, or say it doesn't support the claim.\n${open.slice(0, 8).map((e) => `- ${e.fingerprint} (said: ${e.body.replace(/^From the conversation, not checked yet: /, '').slice(0, 200)})`).join('\n')}`;
}

/** A step being worked on, and what it still needs (stepProgress's `missing`). */
export interface StepJob { step: Pick<NotebookStep, 'title' | 'kind' | 'facts' | 'top'>; want: number; have: number; missing: readonly string[] }

/**
 * The job a step gives its agent, in a line or a short list: what this run
 * is for, so an agent that does many things does this one ("for these
 * options only, find the missing facts"). The agent itself is never changed.
 */
export function stepLine(nb: Notebook, job: StepJob): string {
  const list = (xs: readonly string[]) => `${xs.slice(0, 40).map((x) => `- ${x}`).join('\n')}${xs.length > 40 ? `\n- and ${String(xs.length - 40)} more` : ''}`;
  const head = `This step: ${job.step.title}.`;
  if (job.step.kind === 'find') return `${head} Find ${String(Math.max(1, job.want - job.have))} more options that fit (the notebook wants ${String(job.want)} in the running and has ${String(job.have)}). Don't bring back ones it already has. Give each one's own page (the listing, posting or product page itself), not a search-results page that lists many.${job.missing.some((m) => !/^\d+ more$/.test(m)) ? `\nStill needed:\n${list(job.missing)}` : ''}`;
  if (job.step.kind === 'source') return `${head} Don't look for new options. For these options only, find the missing facts${job.step.facts?.length ? ` (only ${stepFacts(nb, job.step).map((f) => f.label.toLowerCase()).join(', ')})` : ''}, each with a source${stepFacts(nb, job.step).some((f) => f.role === 'link') ? `; for ${nb.fields.find((f) => f.role === 'link')!.label.toLowerCase()}, each one's own page (its listing, posting or product page), not a search page` : ''}:\n${list(job.missing)}`;
  if (job.step.kind === 'check') return `${head} Don't look for new options. Check each of these options against what's listed after it (${nb.checks.join('; ')}), and say whether it's met, quoting the source:\n${list(job.missing)}`;
  return head;
}

/** The notebook in a few lines, for an agent's goal-like inputs; with `entries`, also what it has and what's missing; with a step, that step's job first. */
/** A page's address without its scheme, www, fragment or trailing slash, to tell one page from another. */
const pageKey = (u: string) => u.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').split('#')[0].replace(/\/+$/, '');

/** How many of a subject briefing's sources should come from somewhere other than the subject's own site. */
export const SUBJECT_OUTSIDE_SOURCES = 3;

/**
 * What a subject briefing's agents are told about staying on the subject
 * (ADR-0080): who or what it is, its own site, and that the sources are
 * pages ABOUT it, some of them not its own. None for any other notebook. Pure.
 */
export function subjectBrief(nb: Pick<Notebook, 'briefOn'>): string[] {
  const s = nb.briefOn;
  if (!s) return [];
  const host = subjectHost(s);
  const what = s.kind === 'topic' ? 'a topic' : s.kind === 'product' ? 'a product' : s.kind === 'person' ? 'a person' : 'an organization';
  return [
    `This is a briefing on ONE subject: ${s.name} (${what}).${host ? ` Its own site is ${s.site ?? host}.` : ''}`,
    `Every search and every result is about ${s.name} itself: pages that describe it, what it offers, who it's for, how it works, what it costs, who is behind it, and what others say about it. A page that doesn't name ${s.name} is not a result.`,
    s.kind === 'topic'
      ? `Use several kinds of source (a reference or explainer, a reputable guide, an organization in the field, press), no more than two from one site.`
      : `Cover its own site${host ? ` (${host}: its about, offerings and pricing pages)` : ''} AND at least ${String(SUBJECT_OUTSIDE_SOURCES)} sources that are NOT its own site: press, reviews, directories or listings, interviews, its social or podcast pages. Say so when fewer exist.`,
    `Do NOT add general guidance, law or how-to pages on the wider topic${s.kind === 'topic' ? ' beyond what explains the subject itself' : ''}: no "learn" searches. Note each page's own picture address in the picture field when the page has one.`,
  ];
}

/**
 * What an answer notebook's finder is told about who its sources come from
 * so far (SIFT, ADR-0081): its subjects, how many publishers it has and how
 * many are from outside them, and, short of two outside ones, to make one
 * learn search an independent one that stays off the subjects' own sites
 * (only for a find; `find` false leaves that out).
 * None for a briefing on one subject (it has its own rule) or a notebook
 * that names no subjects. Pure.
 */
export function answerSourcesBrief(nb: Notebook, entries: readonly NotebookEntry[], find = true): string[] {
  if (nb.briefOn || !(nb.steps ?? []).some((s) => s.kind === 'write' && s.shape === 'answer')) return [];
  const subjects = answerSubjects(nb);
  if (!subjects.length) return [];
  const pages = new Map<string, NonNullable<ReturnType<typeof evidenceOrigin>>>();
  for (const e of entries) { if (e.kind !== 'evidence') continue; const o = evidenceOrigin(e, subjects); if (o && e.fingerprint) pages.set(pageKey(e.fingerprint), o); }
  const spread = sourceSpread([...pages.values()]);
  const outside = spread.byPublisher.filter((p) => !p.whose).map((p) => p.publisher);
  // Their own sites, by address, so a search can leave them out (-site:copilotkit.ai).
  const ownSites = [...new Set([...pages.entries()].filter(([, o]) => o.whose).map(([k]) => k.split('/')[0]).filter((h) => h && !/^(github|gitlab)\.com$/.test(h)))].slice(0, 6);
  const lines = [`What it's about: ${subjects.join(', ')}. A page one of them publishes about itself (its site, docs, repo, blog) is its own, not a confirmation of what it says.`];
  if (spread.pages) lines.push(`Its sources so far: ${String(spread.pages)} page${spread.pages === 1 ? '' : 's'} from ${String(spread.publishers)} publisher${spread.publishers === 1 ? '' : 's'}; ${outside.length ? `${String(outside.length)} from outside them (${outside.slice(0, 5).join(', ')})` : 'none from outside them'}.`);
  if (find && outside.length < ANSWER_OUTSIDE_PUBLISHERS) {
    lines.push(`It needs independent sources: make ONE of the learn searches an independent one ("kind": "learn", "independent": true) for third-party comparisons, analyses, engineering write-ups, standards bodies or press that name ${subjects.join(' or ')} but aren't published by ${subjects.length === 1 ? 'it' : 'any of them'}${ownSites.length ? `, leaving out their own sites (${ownSites.map((h) => `-site:${h}`).join(' ')})` : ''}.`);
  }
  return lines;
}

export function notebookBrief(nb: Notebook, entries?: readonly NotebookEntry[], job?: StepJob): string {
  return [
    job ? stepLine(nb, job) : '',
    nb.statement || nb.title,
    // A meeting notebook finds for what you want out of the meeting.
    nb.meeting?.goal ? `The meeting is for: ${nb.meeting.goal}. Find what bears on that.` : '',
    nb.params.length ? `Parameters: ${nb.params.join('; ')}` : '',
    nb.criteria.length ? `Done when: ${nb.criteria.map((c) => c.text).join('; ')}` : '',
    // What it depends on from you: its text, or that you went on without it (so no step fills it in).
    givenBrief(nb),
    // A briefing on one named thing: every search stays on it, and looks beyond its own site.
    ...subjectBrief(nb),
    // A notebook that ends in a written answer or plan needs pages that explain, not only options.
    nb.briefOn ? ''
    : (nb.steps ?? []).some((s) => s.kind === 'write' && (s.shape === 'answer' || s.shape === 'plan'))
      ? `It ends with a written ${(nb.steps ?? []).some((s) => s.kind === 'write' && s.shape === 'plan') ? 'plan' : 'answer'}: besides options, it needs sources that explain how it works and what to weigh.`
      : (nb.steps ?? []).some((s) => s.kind === 'write' && s.shape === 'writeup')
        ? 'Its shortlist gets written up: besides options, a page or two that explain what to weigh help.'
        : '',
    // An answer's sources: who they're from so far, and an independent search when too few are from outside its subjects.
    ...(entries ? answerSourcesBrief(nb, entries, !job || job.step.kind === 'find') : []),
    // A recommendation: facts first and ranked once at the end, searched by variant, with what ones like these sold for.
    ...(asksForPick(nb) && (!job || job.step.kind === 'find') ? pickBrief(nb) : []),
    entries ? notebookGaps(nb, entries) : '',
    entries ? carriedBrief(entries) : '',
    namedPageBrief(nb),
    partsBrief(nb),
  ].filter(Boolean).join('\n');
}

/**
 * What a recommendation's find step is told beyond the search itself: note
 * facts and leave ranking to the end (a first search once called three
 * options "buy picks" before any had been checked), search the variants of
 * what's asked, and bring back what ones like these sold for, apart from
 * what's being asked. Pure.
 */
export function pickBrief(nb: Pick<Notebook, 'fields'>): string[] {
  const priced = nb.fields.some((f) => f.role === 'price');
  return [
    'They want a recommendation, written once everything is found and checked. Note facts only, as each page gives them: never call one a pick, a best buy, a winner or a runner-up, and never rank them. What a seller says about it ("authentic", "vintage", "1990s") is the seller\'s claim: write it as one.',
    'Search by the obvious variants of what they asked for, a search each, not only the same words on different sites: the models, players or names it comes in; its makers or brands; its years or eras; the size written the ways sellers write it (M, Medium, the number).',
    ...(priced ? ['It needs price context: make ONE of the searches a learn search ("kind": "learn") for what ones like these SOLD for recently (sold or completed listings, auction results, price guides), and say in its "why" that it wants sold prices with sale dates. A sold price is never an option, and an asking price is never a sold price.'] : []),
  ];
}

/**
 * What a pipeline agent is given: the notebook as its goal, in whichever
 * goal-like inputs it declares. Everything else keeps its default.
 */
/** How many searches a find try makes for `need` more options: about one per two, 2 to 5 (each is a paid run). */
export function findSearches(need: number): number {
  return Math.max(2, Math.min(5, Math.ceil(Math.max(1, need) / 2)));
}

export function pipelineInputs(agent: Pick<Agent, 'inputs'>, nb: Notebook, entries?: readonly NotebookEntry[], job?: StepJob): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of Object.keys(agent.inputs ?? {})) {
    const n = name.toUpperCase();
    if (n === 'NOTEBOOK' || n === 'NOTEBOOK_CONTEXT' || n === 'GOAL' || n === 'BRIEF') out[name] = notebookBrief(nb, entries, job);
    // A step's job goes first in the topic too: an agent with only a topic still learns what this run is for.
    else if (n === 'TOPIC' || n === 'QUERY' || n === 'QUESTION' || n === 'SEARCH') out[name] = job ? `${stepLine(nb, job)}\n\n${nb.statement || nb.title}` : nb.statement || nb.title;
    else if (n === 'STEP' && job) out[name] = stepLine(nb, job);
    else if (n === 'CHECKS') out[name] = JSON.stringify(nb.checks);
    // A find try sized to what's still needed: a top-up of 2 makes 2 searches, not 5.
    // A recommendation searches as widely as it can each try: the best one is often under a variant (a player, a maker) a narrow try never searches.
    else if (n === 'SEARCHES' && job?.step.kind === 'find') out[name] = String(asksForPick(nb) ? 5 : findSearches(job.want - job.have));
    else if (n === 'OPTIONS' && entries) out[name] = optionsInput(nb, entries, job?.step.kind === 'check', job?.step.top);
    // An agent that files directly needs the notebook's field keys and roles.
    else if (n === 'FIELDS' || n === 'NOTEBOOK_FIELDS') out[name] = JSON.stringify(nb.fields.map((f) => ({ key: f.key, label: f.label, type: f.type, ...(f.role ? { role: f.role } : {}), ...(f.unit ? { unit: f.unit } : {}), ...(f.weight !== undefined ? { weight: f.weight, ...(f.anchors ? { anchors: f.anchors } : {}), ...(f.axis ? { axis: f.axis } : {}) } : {}) })));
  }
  return out;
}

/** Inputs that give an agent the whole notebook (it works on many options at once). */
const NOTEBOOK_LEVEL = /^(NOTEBOOK|NOTEBOOK_CONTEXT|GOAL|BRIEF|OPTIONS|FIELDS|NOTEBOOK_FIELDS|TOPIC|QUERY|QUESTION|SEARCH|STEP|CHECKS)$/i;

/**
 * An agent that reads one item's own page a run (listing-page-facts): it
 * takes a page address (PAGE_URL, URL, ITEM_URL, LISTING_URL or LINK) and
 * nothing about the notebook. Its page input, and the one that says which
 * facts to read (WANT or FACTS) when it has one. Undefined for any other agent.
 */
export function perItemInputs(agent: Pick<Agent, 'inputs'>): { page: string; want?: string } | undefined {
  const names = Object.keys(agent.inputs ?? {});
  if (names.some((n) => NOTEBOOK_LEVEL.test(n))) return undefined;
  const page = names.find((n) => /^(PAGE_URL|URL|ITEM_URL|LISTING_URL|LINK)$/i.test(n));
  if (!page) return undefined;
  const want = names.find((n) => /^(WANT|FACTS)$/i.test(n));
  return { page, ...(want ? { want } : {}) };
}

/**
 * A page reader's answer for one option: what the page said (ok, blocked or
 * gone) and the facts it gave, as the notebook's own field keys (matched by
 * key or label; empty values and 0 for a number left out, since the reader
 * leaves out what the page doesn't show). Pure.
 */
export function readItemAnswer(raw: string, fields: readonly NotebookField[]): { status: 'ok' | 'blocked' | 'gone'; facts: Record<string, string | number | boolean> } {
  const v = parseJsonFromOutput(raw);
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { status: 'blocked', facts: {} };
  const o = v as Record<string, unknown>;
  const st = String(o.status ?? 'ok').toLowerCase();
  const status = st === 'gone' ? 'gone' : st === 'blocked' ? 'blocked' : 'ok';
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const byName = new Map<string, NotebookField>();
  for (const f of fields) { byName.set(norm(f.key), f); byName.set(norm(f.label), f); }
  const facts: Record<string, string | number | boolean> = {};
  for (const [k, x] of Object.entries(o)) {
    const f = byName.get(norm(k));
    if (!f || f.role === 'link' || f.role === 'image' || f.type === 'image' || k === 'status' || k === 'url') continue;
    if (x === null || x === undefined || x === '' || (typeof x === 'number' && x === 0 && (f.type === 'money' || f.type === 'number'))) continue;
    if (typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean') facts[f.key] = typeof x === 'string' ? x.trim() : x;
  }
  return { status, facts };
}

export interface KeeperOutcome {
  /** New entries: options, notes and decisions. */
  added: number;
  /** Of them, new options (a note isn't something found). */
  options?: number;
  /** Found again, but already ruled out. */
  ruledOutSeen?: number;
  /** New ones the agent ruled out itself ("Unfit: …"). */
  ruledOutNew?: number;
  /** Where its search looked and what each place gave (a search's own sources). */
  sources?: NotebookSearchSource[];
  /** Options the notebook already had, found again and refreshed. */
  refreshed?: number;
  /** Setup: options given their facts. */
  factsSet?: number;
  /** Numbers the keeper gave that its source doesn't state: left out, never guessed. */
  factsDropped?: number;
  /** The run gave its own <notebook> block, filed as is (no keeper model). */
  direct?: boolean;
  /** Checks ticked on options (only from an agent's own code, which confirmed each with a quote). */
  checksMet?: number;
  /** Options ruled out because they fail a check. */
  checksFailed?: number;
  /** Checks failed by options you chose (kept, with a note). */
  checksKept?: number;
  skipped: number;
  criteriaMet: number;
  summary?: string;
  error?: string;
  /**
   * The run did no work because it depends on something the notebook refers
   * to but doesn't contain (a profile, a résumé): what that is. Nothing was
   * searched or filed.
   */
  needs?: string;
}

/**
 * Apply the keeper's <notebook> block: add new entries (skipping titles the
 * notebook already has), tick criteria it showed are met (with a note saying
 * why). Pure apart from the store, so it's tested without a model.
 */
export function applyKeeperResult(store: NotebookStore, nb: Notebook, agentId: string, runId: string, raw: string, opts: { maxEntries?: number; trusted?: boolean; source?: string } = {}): KeeperOutcome {
  const block = extractTaggedJson(raw, 'notebook');
  if (!block) return { added: 0, skipped: 0, criteriaMet: 0, error: 'The keeper gave no <notebook> block.' };
  let parsed: { entries?: unknown; criteriaMet?: unknown; summary?: unknown; fields?: unknown; stages?: unknown; facts?: unknown; checks?: unknown; sources?: unknown; needs?: unknown };
  try { parsed = JSON.parse(block) as typeof parsed; } catch { return { added: 0, skipped: 0, criteriaMet: 0, error: "The keeper's block wasn't JSON." }; }
  // It needed something the notebook doesn't have: nothing was searched, so nothing is filed and no search is counted.
  if (typeof parsed.needs === 'string' && parsed.needs.trim()) {
    const needs = parsed.needs.replace(/\s+/g, ' ').trim().slice(0, 200);
    return { added: 0, skipped: 0, criteriaMet: 0, needs, ...(typeof parsed.summary === 'string' ? { summary: parsed.summary.slice(0, 200) } : {}) };
  }
  const searchAt = new Date().toISOString();
  // A notebook's fields are set once, by the first run that finds options.
  if (nb.fields.length === 0 && Array.isArray(parsed.fields) && parsed.fields.length > 0) {
    nb = store.setFields(nb.id, parsed.fields);
    store.backfillOptions(nb.id);
  }
  // Stages too, once; existing options start at the first.
  if (nb.stages.length === 0 && Array.isArray(parsed.stages) && parsed.stages.length > 0) {
    nb = store.setStages(nb.id, parsed.stages);
  }
  if (nb.checks.length === 0 && Array.isArray(parsed.checks) && parsed.checks.length > 0) {
    nb = store.setChecks(nb.id, parsed.checks);
  }
  // A model's numbers must be in what it read: the run's output (and, for an
  // option it already has, that option's own text). Code's own block is trusted.
  let factsDropped = 0;
  const grounded = (data: Record<string, unknown> | undefined, text: string) => {
    if (!data || opts.trusted || opts.source === undefined) return data;
    const g = groundFacts(data, text);
    factsDropped += g.dropped.length;
    return g.data;
  };
  const byId = new Map(store.entries(nb.id, 1000).map((e) => [e.id, e]));
  // Facts for options the notebook already has, by id: setup's, and a run's
  // figures for an option it already has (a company's revenue and headcount).
  let factsSet = 0;
  let checksMet = 0;
  let checksFailed = 0;
  let checksKept = 0;
  for (const f of Array.isArray(parsed.facts) ? parsed.facts.slice(0, 100) : []) {
    const x = f as { id?: unknown; data?: unknown; fingerprint?: unknown; checked?: unknown; ruleOut?: unknown };
    if (typeof x.id !== 'string') continue;
    // Checks are ticked, and options ruled out for failing one, only by an
    // agent's own code (it confirmed the quote); a model's say-so isn't a check.
    const own0 = byId.get(x.id);
    if (opts.trusted && own0?.kind === 'option') {
      for (const c of Array.isArray(x.checked) ? x.checked : []) {
        const check = typeof c === 'string' ? nb.checks.find((k) => k.toLowerCase() === c.trim().toLowerCase()) : undefined;
        if (check && !(own0.checked ?? []).some((d) => d.toLowerCase() === check.toLowerCase())) { store.checkOption(nb.id, x.id, check, true); checksMet++; }
      }
      if (typeof x.ruleOut === 'string' && x.ruleOut.trim() && !own0.ruledOut) {
        // One you chose stays chosen (that's your call): the failed check is a note on it instead.
        if (own0.chosenAt) {
          // The failed check is recorded on it (so the check step counts it as checked) and noted once.
          const named = /^Fails "(.+?)":/.exec(x.ruleOut.trim())?.[1];
          const check = named ? nb.checks.find((k) => k.toLowerCase() === named.toLowerCase()) : undefined;
          const title = `${own0.title.slice(0, 120)}: ${x.ruleOut.trim()}`.slice(0, 300);
          const fresh = check ? store.failCheck(nb.id, x.id, check, x.ruleOut.trim()) : !store.entries(nb.id, 1000).some((e) => e.kind === 'note' && e.title === title);
          if (fresh) { store.addEntry(nb.id, { kind: 'note', title, body: 'You chose this one, so it stays chosen; rule it out yourself if this changes your mind.', by: `agent:${agentId}`, runId }); checksKept++; }
        } else { store.ruleOut(nb.id, x.id, x.ruleOut.trim().slice(0, 300), `agent:${agentId}`); checksFailed++; }
      }
    }
    if (!x.data || typeof x.data !== 'object') continue;
    const own = byId.get(x.id);
    const data = grounded(x.data as Record<string, unknown>, `${own ? `${own.title}\n${own.body}\n` : ''}${opts.source ?? ''}`) ?? {};
    // Nothing left after grounding (every number was missing from the output): nothing to set.
    if (!Object.keys(data).length && typeof x.fingerprint !== 'string') continue;
    if (store.setOptionFacts(nb.id, x.id, data, typeof x.fingerprint === 'string' ? x.fingerprint : undefined)) factsSet++;
  }
  const had = store.entries(nb.id, 1000);
  const seen = new Set(had.map((e) => entryKey(e.title)));
  const subjects = answerSubjects(nb);
  const evidencePages = new Set(had.filter((e) => e.kind === 'evidence' && e.fingerprint).map((e) => pageKey(e.fingerprint!)));
  let added = 0;
  let refreshed = 0;
  let skipped = 0;
  let ruledOutSeen = 0;
  let options = 0;
  let ruledOutNew = 0;
  for (const e of (Array.isArray(parsed.entries) ? parsed.entries : []).slice(0, opts.maxEntries ?? MAX_ENTRIES_PER_RUN)) {
    const x = e as { kind?: unknown; title?: unknown; body?: unknown; data?: unknown; fingerprint?: unknown; ruleOut?: unknown; origin?: unknown };
    if (typeof x.title !== 'string' || !(NOTEBOOK_ENTRY_KINDS as readonly string[]).includes(String(x.kind))) { skipped++; continue; }
    const body = typeof x.body === 'string' ? x.body : '';
    const key = entryKey(x.title);
    if (x.kind === 'option') {
      const data = grounded(x.data && typeof x.data === 'object' ? x.data as Record<string, unknown> : undefined, opts.source ?? '');
      const fingerprint = typeof x.fingerprint === 'string' ? x.fingerprint : undefined;
      // With a fingerprint (or a link) the store decides new vs. seen again; without, fall back to the title,
      // except an organization the notebook has by name, whose facts are refreshed (findOrgOption).
      const values = cleanData(splitFacts(data).values, nb.fields);
      if (!optionFingerprint(fingerprint, values, nb.fields) && (!key || seen.has(key)) && !store.findOrgOption(nb.id, { title: x.title, data: values })) { skipped++; continue; }
      const r = store.upsertOption(nb.id, { title: x.title, body, data, fingerprint, by: `agent:${agentId}`, runId, trustedFacts: opts.trusted });
      // The agent rules it out itself ("Unfit: …"): kept, so the next search doesn't bring it back.
      if (!r.ruledOut && typeof x.ruleOut === 'string' && x.ruleOut.trim()) {
        store.ruleOut(nb.id, r.entry.id, x.ruleOut.replace(/\s+/g, ' ').trim().slice(0, 300), `agent:${agentId}`);
        if (!r.seenAgain) { added++; options++; ruledOutNew++; } else refreshed++;
        continue;
      }
      if (r.ruledOut) { skipped++; ruledOutSeen++; }
      else if (r.seenAgain) refreshed++;
      else { added++; options++; seen.add(key); }
      continue;
    }
    if (!key || seen.has(key)) { skipped++; continue; }
    // Evidence from a page it already has evidence from is a repeat (a search run again).
    const source = x.kind === 'evidence' && typeof x.fingerprint === 'string' && /^https?:\/\//i.test(x.fingerprint) ? x.fingerprint : undefined;
    if (source && evidencePages.has(pageKey(source))) { skipped++; continue; }
    // "Ruled out: Vena, …" about an option the notebook has: a model's text
    // can't rule it out (you decide those, and it may be chosen), and a
    // ruling that didn't happen only contradicts the page. Left out.
    if (!opts.trusted && x.kind === 'decision' && rulesOutExisting(store, nb, x.title)) { skipped++; continue; }
    seen.add(key);
    // A page it learned from says who publishes it and whether it's one of the subjects' own (ADR-0081).
    const origin = source && x.kind === 'evidence' ? { origin: (x.origin && typeof x.origin === 'object' ? x.origin : {}) as { publisher?: unknown; kind?: unknown; whose?: unknown }, subjects } : {};
    store.addEntry(nb.id, { kind: x.kind as NotebookEntryKind, title: x.title, body, by: `agent:${agentId}`, runId, ...(source ? { source } : {}), ...origin });
    if (source) evidencePages.add(pageKey(source));
    added++;
  }
  // The search counts even when everything it found was known: that's how a
  // later "not in the last 2 searches" knows someone looked.
  const sources = cleanSources(parsed.sources);
  if (agentId !== NOTEBOOK_SETUP) store.recordSearch(nb.id, agentId, runId, added + refreshed + ruledOutSeen, searchAt, sources);
  let criteriaMet = 0;
  for (const c of Array.isArray(parsed.criteriaMet) ? parsed.criteriaMet : []) {
    const x = c as { index?: unknown; why?: unknown };
    const i = Number(x.index);
    const cur = store.get(nb.id);
    if (!cur || !Number.isInteger(i) || !cur.criteria[i] || cur.criteria[i].met) continue;
    store.markCriterion(nb.id, i, true);
    store.addEntry(nb.id, { kind: 'note', title: `Met: ${cur.criteria[i].text}`, body: typeof x.why === 'string' ? x.why : '', by: `agent:${agentId}`, runId });
    criteriaMet++;
  }
  return { added, options, ...(ruledOutSeen ? { ruledOutSeen } : {}), ...(ruledOutNew ? { ruledOutNew } : {}), ...(sources.length ? { sources } : {}), ...(refreshed ? { refreshed } : {}), ...(factsSet ? { factsSet } : {}), ...(checksMet ? { checksMet } : {}), ...(checksFailed ? { checksFailed } : {}), ...(checksKept ? { checksKept } : {}), ...(factsDropped ? { factsDropped } : {}), skipped, criteriaMet, ...(typeof parsed.summary === 'string' ? { summary: parsed.summary.slice(0, 200) } : {}) };
}

/** A "Ruled out: <name>, …" title naming an option the notebook already has (by title, or its organization's name). */
export function rulesOutExisting(store: NotebookStore, nb: Notebook, title: string): boolean {
  const m = /^\s*ruled out\s*[:\-–—]\s*([^,;:(]+)/i.exec(title);
  if (!m) return false;
  const name = m[1].trim();
  if (!name) return false;
  const orgF = nb.fields.find((f) => f.role === 'org');
  return !!store.findOption(nb.id, name) || !!(orgF && store.findOrgOption(nb.id, { title: name, data: { [orgF.key]: name } }));
}

/** Run the keeper over one agent's output; returns what it added. */
/** File one run into a notebook, as its own pass (from its conversation, or Add to notebook). */
export async function keepIntoNotebook(ctx: Ctx, nb: Notebook, agentId: string, runId: string, output: string, kind: NotebookPassKind = 'conversation'): Promise<KeeperOutcome> {
  const store = NotebookStore.fromHandle(ctx.runStore.databaseHandle());
  const passId = store.startPass(nb.id, kind);
  store.addRunToPass(passId, runId);
  try {
    const out = await keep(ctx, store, nb, agentId, runId, output);
    store.finishPass(passId, passNote(agentId, out));
    return out;
  } catch (err) {
    store.finishPass(passId, `${agentId}: ${err instanceof Error ? err.message.slice(0, 80) : 'failed'}`);
    throw err;
  }
}

/** "car-sweep: 3 new, 2 seen again" (or what went wrong). */
export function passNote(agentId: string, out: KeeperOutcome): string {
  const opts = out.options ?? out.added;
  const notes = out.added - opts;
  if (out.needs) return `${agentId}: nothing searched; it needs ${out.needs}, which the notebook doesn't have`;
  return out.error ? `${agentId}: ran, but ${out.error}` : `${agentId}: ${String(opts)} new${notes > 0 ? `, ${String(notes)} note${notes === 1 ? '' : 's'}` : ''}${out.refreshed ? `, ${String(out.refreshed)} seen again` : ''}${out.factsSet && agentId !== NOTEBOOK_SETUP ? `, ${String(out.factsSet)} updated` : ''}${out.criteriaMet ? `, ${String(out.criteriaMet)} criteria met` : ''}${out.checksMet ? `, ${String(out.checksMet)} check${out.checksMet === 1 ? '' : 's'} met` : ''}${out.checksFailed ? `, ${String(out.checksFailed)} ruled out on a check` : ''}${out.checksKept ? `, ${String(out.checksKept)} failed on ones you chose (kept)` : ''}${out.factsDropped ? `, ${String(out.factsDropped)} number${out.factsDropped === 1 ? '' : 's'} not in its output left out` : ''}${out.direct ? ' (filed directly)' : ''}`;
}

/**
 * A run's own <notebook> block, when it gives one that parses and has
 * entries (the shape the keeper writes); else undefined and the keeper reads it.
 */
export function directBlock(output: string): string | undefined {
  const block = extractTaggedJson(output, 'notebook');
  if (!block) return undefined;
  try {
    const v = JSON.parse(block) as { entries?: unknown; facts?: unknown; needs?: unknown };
    // It did nothing because it needs something the notebook doesn't have: its own word on that, never a keeper's reading.
    if (typeof v.needs === 'string' && v.needs.trim()) return `<notebook>${block}</notebook>`;
    // Entries, or checks or facts on options it already has (a checker's or a scorer's own verified block).
    const checks = Array.isArray(v.facts) && v.facts.some((f) => !!f && typeof f === 'object' && ('checked' in f || 'ruleOut' in f || (!!(f as { data?: unknown }).data && typeof (f as { data?: unknown }).data === 'object' && Object.keys((f as { data: object }).data).length > 0)));
    return (Array.isArray(v.entries) && v.entries.length > 0) || checks ? `<notebook>${block}</notebook>` : undefined;
  } catch { return undefined; }
}

const SUMS = ['added', 'options', 'ruledOutSeen', 'ruledOutNew', 'refreshed', 'factsSet', 'factsDropped', 'checksMet', 'checksFailed', 'checksKept', 'skipped', 'criteriaMet'] as const;

/** What several parts of one output filed, as one outcome. A part that failed leaves its error only when nothing else was filed. */
export function mergeOutcomes(a: KeeperOutcome, b: KeeperOutcome): KeeperOutcome {
  const out: KeeperOutcome = { ...a, added: 0, skipped: 0, criteriaMet: 0 };
  for (const k of SUMS) { const n = (a[k] ?? 0) + (b[k] ?? 0); if (n || k === 'added' || k === 'skipped' || k === 'criteriaMet') out[k] = n; }
  const sources = [...(a.sources ?? []), ...(b.sources ?? [])];
  if (sources.length) out.sources = sources; else delete out.sources;
  const summary = [a.summary, b.summary].filter(Boolean).join(' ');
  if (summary) out.summary = summary; else delete out.summary;
  const error = a.error && b.error ? a.error : undefined;
  const partial = !error && (a.error ?? b.error);
  if (error) out.error = error; else delete out.error;
  if (partial) out.summary = `${out.summary ? `${out.summary} ` : ''}(Part of the output could not be read: ${partial})`;
  return out;
}

/** One keeper run over one part of an output. `output` is the whole of it, which the keeper's numbers are checked against. */
async function keepPart(ctx: Ctx, store: NotebookStore, nb: Notebook, agentId: string, runId: string, part: string, output: string, setup: boolean): Promise<KeeperOutcome> {
  // Setup needs each option's id and text, to give it its facts.
  // Each option with its id, so facts this run gives about one it already has go onto it ("facts"); setup also gets its text.
  const existing = store.entries(nb.id, 200).map((e) => `${e.kind}: ${e.title}${e.kind === 'option' ? ` [id: ${e.id}]${setup && e.body ? ` — ${e.body.replace(/\s+/g, ' ').slice(0, 400)}` : ''}` : ''}${e.fingerprint ? ` [fingerprint: ${e.fingerprint}]` : ''}${e.ruledOut ? ` — RULED OUT: ${e.ruledOut.reason}` : e.stage ? ` (stage: ${e.stage})` : ''}`).join('\n');
  const inputs = {
    NOTEBOOK: JSON.stringify({ title: nb.title, statement: nb.statement, params: nb.params, criteria: nb.criteria.map((c, index) => ({ index, text: c.text, met: c.met })), fields: nb.fields }),
    SOURCE_AGENT: agentId,
    RUN_OUTPUT: part,
    EXISTING: existing || '(nothing yet)',
  };
  let result: string | undefined;
  if (ctx.notebookKeeperRun) {
    result = await ctx.notebookKeeperRun(inputs);
  } else {
    if (!ensureSystemAgentCurrent(ctx, NOTEBOOK_KEEPER_ID, 'notebook pipeline')) return { added: 0, skipped: 0, criteriaMet: 0, error: 'The notebook keeper agent is missing.' };
    const keeper = ctx.agentStore.getAgent(NOTEBOOK_KEEPER_ID);
    if (!keeper) return { added: 0, skipped: 0, criteriaMet: 0, error: 'The notebook keeper agent is missing.' };
    const keepRunId = randomUUID();
    const ac = new AbortController();
    ctx.activeRuns.set(keepRunId, ac);
    try {
      // No onRunFailure: a keeper hiccup shouldn't open an inbox thread.
      await executeAgentDag(keeper, { triggeredBy: 'dashboard', runId: keepRunId, signal: ac.signal, inputs }, {
        runStore: ctx.runStore,
        secretsStore: ctx.secretsStore,
        variablesStore: ctx.variablesStore,
        dataRoot: ctx.agentStore.dataRoot,
        llmSettings: buildLlmSettingsSnapshot(ctx),
        spawnNode: ctx.workflowSpawnNode,
      });
    } finally {
      ctx.activeRuns.delete(keepRunId);
    }
    const run = ctx.runStore.getRun(keepRunId);
    if (!run || run.status !== 'completed' || !run.result) return { added: 0, skipped: 0, criteriaMet: 0, error: run?.error ?? 'The keeper did not finish.' };
    result = run.result;
  }
  if (!result) return { added: 0, skipped: 0, criteriaMet: 0, error: 'The keeper did not finish.' };
  // Check the keeper's numbers against the whole output (setup: against each option's own text).
  return applyKeeperResult(store, store.get(nb.id) ?? nb, agentId, runId, result, { source: setup ? '' : output });
}

export async function keep(ctx: Ctx, store: NotebookStore, nb: Notebook, agentId: string, runId: string, output: string): Promise<KeeperOutcome> {
  // A run that already speaks the notebook's language files directly: its
  // <notebook> block, cleaned the same way, with no keeper model, no 12k cap.
  const direct = agentId !== NOTEBOOK_SETUP ? directBlock(output) : undefined;
  if (direct) {
    const out = applyKeeperResult(store, store.get(nb.id) ?? nb, agentId, runId, direct, { maxEntries: MAX_DIRECT_ENTRIES, trusted: true });
    keepPhotosLater(ctx, store, nb.id);
    return { ...out, direct: true };
  }
  const setup = agentId === NOTEBOOK_SETUP;
  // A long output is read a part at a time (whole items each), not cut off: every option it covers gets filed.
  const parts = keeperParts(output, OUTPUT_CAP);
  let out: KeeperOutcome | undefined;
  for (const part of parts) {
    const now = store.get(nb.id) ?? nb;
    const one = await keepPart(ctx, store, now, agentId, runId, part, output, setup);
    out = out ? mergeOutcomes(out, one) : one;
    // Nothing read at all (the keeper is missing or failed on the first part): stop here.
    if (one.error && parts.length === 1) return one;
  }
  if (!out) return { added: 0, skipped: 0, criteriaMet: 0, error: 'The keeper did not finish.' };
  keepPhotosLater(ctx, store, nb.id);
  return out;
}

/**
 * Photos for what it found, then a representative picture or a drawing for
 * the rest: in the background, so the step says how it went without waiting
 * on other sites' pages (each preview is a page fetch). The page shows them
 * as they land ("Finding photos…"). A slow or failing site never fails the keep.
 */
function keepPhotosLater(ctx: Ctx, store: NotebookStore, notebookId: string): void {
  try {
    // Pictures for those still without a photo once the photos are in (or at once, with none to look for).
    const pictures = () => { startNotebookPictures(ctx, notebookId); };
    if (!startListingPhotos(ctx, store, notebookId, pictures)) pictures();
  } catch { /* photos are a nicety */ }
}

export function pipelineRunning(ctx: Ctx, notebookId: string) {
  return ctx.notebookPipelines?.get(notebookId);
}

/**
 * Run the notebook's pipeline once, start to finish. Returns false when it's
 * already running (or there's nothing to run). Errors become the run's note;
 * nothing throws to the caller.
 */
export function startNotebookPipeline(ctx: Ctx, notebookId: string, opts: { scheduled?: boolean } = {}): { started: boolean; reason?: string } {
  const store = NotebookStore.fromHandle(ctx.runStore.databaseHandle());
  const nb = store.get(notebookId);
  if (!nb) return { started: false, reason: 'No such notebook.' };
  const closed = notebookClosedReason(nb, 'run its pipeline') ?? givenWaitingReason(nb) ?? givenReadingReason(ctx, nb);
  if (closed) return { started: false, reason: closed };
  if (nb.pipeline.length === 0) return { started: false, reason: 'Add agents to the pipeline under Edit first.' };
  ctx.notebookPipelines ??= new Map();
  if (ctx.notebookPipelines.has(notebookId)) return { started: false, reason: 'Its pipeline is already running.' };
  ctx.notebookPipelines.set(notebookId, { agentId: nb.pipeline[0], step: 1, of: nb.pipeline.length, startedAt: Date.now() });
  inBackground(ctx, 'runPipeline', runPipeline(ctx, store, nb, opts).finally(() => ctx.notebookPipelines?.delete(notebookId)));
  return { started: true };
}

async function runPipeline(ctx: Ctx, store: NotebookStore, nb: Notebook, opts: { scheduled?: boolean } = {}): Promise<void> {
  const notes: string[] = [];
  let total = 0;
  // One pass for the whole pipeline: every agent's run, failed ones too.
  const passId = store.startPass(nb.id, 'pipeline', undefined, opts);
  for (const [i, agentId] of nb.pipeline.entries()) {
    ctx.notebookPipelines?.set(nb.id, { agentId, step: i + 1, of: nb.pipeline.length, startedAt: Date.now() });
    const agent = ctx.agentStore.getAgent(agentId);
    if (!agent || agent.status === 'archived') { notes.push(`${agentId}: not installed`); continue; }
    try {
      // What the notebook has now (an earlier agent in this pass may have added some).
      const run = await runDispatchedAgentToTerminal(ctx, agent, pipelineInputs(agent, nb, store.entries(nb.id, 1000)));
      store.addRunToPass(passId, run.id);
      if (run.status !== 'completed') { notes.push(`${agentId}: ${run.status}${run.error ? ` (${run.error.slice(0, 80)})` : ''}`); continue; }
      const out = await keep(ctx, store, nb, agentId, run.id, run.result ?? '');
      total += out.added;
      notes.push(passNote(agentId, out));
    } catch (err) {
      notes.push(`${agentId}: ${err instanceof Error ? err.message.slice(0, 80) : 'failed'}`);
    }
  }
  const note = `${String(total)} new entr${total === 1 ? 'y' : 'ies'} · ${notes.join(' · ')}`;
  store.finishPass(passId, note);
  store.noteRun(nb.id, note);
}

/**
 * Set a notebook up (fields, stages, and facts for the options it already
 * has) with one keeper pass and no search. Runs in the background, once per
 * notebook at a time; marks the notebook so a page visit doesn't retry it.
 */
export function startNotebookSetup(ctx: Ctx, notebookId: string, opts: { onDone?: () => void } = {}): boolean {
  const store = NotebookStore.fromHandle(ctx.runStore.databaseHandle());
  const nb = store.get(notebookId);
  if (!nb || nb.fields.length > 0) return false;
  ctx.notebookSetups ??= new Set();
  if (ctx.notebookSetups.has(notebookId)) return false;
  ctx.notebookSetups.add(notebookId);
  store.markSetup(notebookId);
  inBackground(ctx, 'keep', keep(ctx, store, nb, NOTEBOOK_SETUP, randomUUID(), '(Nothing was searched: set this notebook up from its goal and the entries it already has.)')
    .catch(() => { /* the page still works without fields */ })
    .finally(() => {
      ctx.notebookSetups?.delete(notebookId);
      try { opts.onDone?.(); } catch { /* a greeting is a nicety */ }
    }));
  return true;
}

/** Being set up: what it tracks, or (just after) the page it decides on (lib/notebook-page.ts). */
export function setupRunning(ctx: Ctx, notebookId: string): boolean {
  return !!ctx.notebookSetups?.has(notebookId) || !!ctx.notebookPages?.has(notebookId);
}

// ── Runs not in the notebook yet ──
// Only a run started from the notebook's conversation (or its pipeline) is
// filed automatically. A run of one of its agents started anywhere else (its
// Run button, a schedule) is offered on the page: Add to notebook.

const UNFILED_DAYS = 14;

export interface UnfiledRun { id: string; agentId: string; startedAt: string }

/** Finished runs of this notebook's agents, from the last two weeks, that aren't in it yet (newest first). */
export function unfiledRuns(ctx: Ctx, nb: Notebook, limit = 5): UnfiledRun[] {
  const s = NotebookStore.fromHandle(ctx.runStore.databaseHandle());
  const { agents, runIds } = s.runSources(nb.id);
  const filed = new Set([...runIds, ...s.skippedRunIds(nb.id)]);
  // A run already filed into another notebook belongs there (an agent can feed several).
  const candidates: string[] = [];
  const since = Date.now() - UNFILED_DAYS * 86_400_000;
  const out: UnfiledRun[] = [];
  for (const agentId of agents) {
    // The answer poster draws the answer; it doesn't find anything to file.
    if (agentId === NOTEBOOK_SETUP || agentId === 'answer-poster' || SYSTEM_AGENT_IDS.has(agentId)) continue;
    for (const r of ctx.runStore.listRuns({ agentName: agentId, status: 'completed', limit: 10 })) {
      // A run another agent started is part of its parent's search, not one to file on its own.
      if (filed.has(r.id) || r.parentRunId || !r.result || Date.parse(r.startedAt) < since) continue;
      candidates.push(r.id);
      out.push({ id: r.id, agentId, startedAt: r.startedAt });
    }
  }
  const elsewhere = new Set(s.notebooksForRuns(candidates).filter((x) => x.notebookId !== nb.id).map((x) => x.runId));
  return out.filter((r) => !elsewhere.has(r.id)).sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, limit);
}

/** Stop offering these runs on the notebook (they don't belong in it). Only ones it offers count. */
export function skipUnfiledRuns(ctx: Ctx, nb: Notebook, runIds: readonly string[] | 'all'): number {
  const offered = unfiledRuns(ctx, nb, 50).map((r) => r.id);
  const ids = runIds === 'all' ? offered : offered.filter((id) => runIds.includes(id));
  NotebookStore.fromHandle(ctx.runStore.databaseHandle()).skipRuns(nb.id, ids);
  return ids.length;
}

/** Runs being added to a notebook right now (run id), so a second click doesn't add one twice. */
export function addingRun(ctx: Ctx, runId: string): boolean {
  return !!ctx.notebookAddingRuns?.has(runId);
}

/** File one of the notebook's unfiled runs into it, in the background. */
export function addRunToNotebook(ctx: Ctx, notebookId: string, runId: string): { started: boolean; reason?: string } {
  const s = NotebookStore.fromHandle(ctx.runStore.databaseHandle());
  const nb = s.get(notebookId);
  if (!nb) return { started: false, reason: 'No such notebook.' };
  // Decided or stopped still takes what you add (anything learned since is worth keeping); archived doesn't.
  if (nb.archivedAt) return { started: false, reason: 'This notebook is archived. Bring it back to add to it.' };
  const run = unfiledRuns(ctx, nb, 50).find((r) => r.id === runId);
  if (!run) return { started: false, reason: 'That run is already in the notebook, or it isn\'t one of its agents\' finished runs.' };
  if (addingRun(ctx, runId)) return { started: false, reason: 'That run is being added already.' };
  const result = ctx.runStore.getRun(runId)?.result ?? '';
  (ctx.notebookAddingRuns ??= new Set()).add(runId);
  inBackground(ctx, 'keepIntoNotebook', keepIntoNotebook(ctx, nb, run.agentId, runId, result, 'added')
    .catch(() => undefined)
    .finally(() => { ctx.notebookAddingRuns?.delete(runId); }));
  return { started: true };
}
