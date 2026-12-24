/**
 * A notebook's conversation with sua: as you talk, sua adds what you said to
 * the notebook (notes, options, evidence, ruled-out decisions, parameters,
 * criteria) with a `notebook-add` action, and suggests a pipeline with a
 * `notebook-pipeline` card you approve. Triage sees the notebook it's in.
 */
import { readWithResearch } from './notebook-site-read.js';
import { templateOfNotebook, draftTemplate } from './notebook-template-action.js';
import { meetingWhenWords } from './notebook-edit.js';
import {
  NotebookStore, entryKey, NOTEBOOK_ENTRY_KINDS, validateScheduleInterval, cronToHuman, notebookViewData, rankOptions,
  type InboxActionMeta, type Notebook, type NotebookEntryKind, type NotebookFieldValue, type NotebookField, type NotebookStep,
  notebookLayoutOf, isMeetingNotebook, cleanMeeting, openConflicts, notebookReadoutText, type NotebookMeeting,
  answerSectionLines,
} from '@some-useful-agents/core';
import { answerConfidence, givenMissing } from '@some-useful-agents/core';
import { experimentDataFor } from './experiment-notebook.js';
import type { getContext } from '../context.js';
import { draftSteps } from './notebook-draft.js';
import { formatFieldValue } from '../views/notebooks.js';
import { suaStepAgent, suaStepAgentName } from './notebook-step-agents.js';
import { waitingStepCard } from './notebook-step-queue.js';
import { fitStepAgents, startNotebookStep } from './notebook-steps.js';

type Ctx = ReturnType<typeof getContext>;

export const notebooksOf = (ctx: Ctx) => NotebookStore.fromHandle(ctx.runStore.databaseHandle());

const strList = (v: unknown, max: number): string[] =>
  (Array.isArray(v) ? v : []).filter((x): x is string => typeof x === 'string').map((s) => s.trim()).filter(Boolean).slice(0, max);

export interface NotebookAdd {
  /** Options may carry their facts (by the notebook's field keys) and a fingerprint. */
  entries: Array<{ kind: NotebookEntryKind; title: string; body: string; data?: Record<string, unknown>; fingerprint?: string }>;
  params: string[];
  criteria: string[];
  statement?: string;
  /** The params given are the whole new list (they replace limits they contradict). */
  replaceParams?: boolean;
  /** The meeting (when, goal, notes), merged with what it has. */
  meeting?: NotebookMeeting;
  /** The steps options go through (replaces the list). */
  stages?: string[];
  /** Options to move to a stage, named by title (or part of it), fingerprint or id. */
  moves: Array<{ option: string; stage: string }>;
  /** Options to rule out, with why ("no callback", "didn't like it"). */
  ruleOut: Array<{ option: string; reason: string }>;
  /** Ruled-out options to bring back. */
  reinstate: string[];
  /** Options that aren't available any more (sold, filled, taken down). */
  gone: string[];
  /** sua's picks for the decision (replacing its earlier ones), so Decide… can tick them. */
  picks?: string[];
  /** Options that are the same one: each copy is merged into `option` (on their word, or the same listing). */
  merge?: Array<{ option: string; copies: string[] }>;
  /** Done-when criteria now met, by their text (or part of it). */
  met: string[];
  /** Corrections to an option's facts, on their word: {option, data: {price: 136.64}}. */
  update: Array<{ option: string; data: Record<string, unknown> }>;
}

/** CHANGES as sua sends it: {entries?, params?, criteria?, statement?}. */
export function parseNotebookAdd(raw: string): { add?: NotebookAdd; error?: string } {
  let v: unknown;
  try { v = JSON.parse(raw); } catch { return { error: 'CHANGES is not JSON.' }; }
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { error: 'CHANGES must be an object.' };
  const o = v as { entries?: unknown; params?: unknown; criteria?: unknown; statement?: unknown; stages?: unknown; moves?: unknown; ruleOut?: unknown; reinstate?: unknown };
  const refs = <K extends string>(list: unknown, key: K): Array<{ option: string } & Record<K, string>> =>
    (Array.isArray(list) ? list.slice(0, 20) : [])
      .map((x) => x as { option?: unknown } & Record<K, unknown>)
      .filter((x) => typeof x.option === 'string' && x.option.trim() && typeof x[key] === 'string')
      .map((x) => ({ option: String(x.option).trim(), [key]: String(x[key]).trim() }) as { option: string } & Record<K, string>);
  const entries: NotebookAdd['entries'] = [];
  for (const e of Array.isArray(o.entries) ? o.entries.slice(0, 12) : []) {
    const x = e as { kind?: unknown; title?: unknown; body?: unknown; data?: unknown; fingerprint?: unknown };
    if (typeof x.title !== 'string' || !x.title.trim() || !(NOTEBOOK_ENTRY_KINDS as readonly string[]).includes(String(x.kind))) continue;
    entries.push({
      kind: x.kind as NotebookEntryKind, title: x.title.trim(), body: typeof x.body === 'string' ? x.body : '',
      ...(x.kind === 'option' && x.data && typeof x.data === 'object' && !Array.isArray(x.data) ? { data: x.data as Record<string, unknown> } : {}),
      ...(x.kind === 'option' && typeof x.fingerprint === 'string' && x.fingerprint.trim() ? { fingerprint: x.fingerprint } : {}),
    });
  }
  const add: NotebookAdd = {
    entries,
    params: strList(o.params, 10),
    criteria: strList(o.criteria, 10),
    ...(typeof o.statement === 'string' && o.statement.trim() ? { statement: o.statement.trim().slice(0, 500) } : {}),
    ...((o as { replaceParams?: unknown }).replaceParams === true ? { replaceParams: true } : {}),
    ...(() => { const m = cleanMeeting((o as { meeting?: unknown }).meeting); return m ? { meeting: m } : {}; })(),
    ...(Array.isArray(o.stages) && strList(o.stages, 8).length ? { stages: strList(o.stages, 8) } : {}),
    moves: refs(o.moves, 'stage'),
    ruleOut: refs(o.ruleOut, 'reason'),
    reinstate: strList(o.reinstate, 20),
    met: strList((o as { met?: unknown }).met, 10),
    gone: strList((o as { gone?: unknown }).gone, 20),
    ...(strList((o as { picks?: unknown }).picks, 30).length ? { picks: strList((o as { picks?: unknown }).picks, 30) } : {}),
    ...((): { merge?: NotebookAdd['merge'] } => {
      const m = (Array.isArray((o as { merge?: unknown }).merge) ? (o as { merge: unknown[] }).merge.slice(0, 10) : [])
        .map((x) => x as { option?: unknown; copies?: unknown })
        .filter((x) => typeof x.option === 'string' && x.option.trim() && strList(x.copies, 10).length)
        .map((x) => ({ option: String(x.option).trim(), copies: strList(x.copies, 10) }));
      return m.length ? { merge: m } : {};
    })(),
    update: (Array.isArray((o as { update?: unknown }).update) ? (o as { update: unknown[] }).update.slice(0, 20) : [])
      .map((x) => x as { option?: unknown; data?: unknown })
      .filter((x) => typeof x.option === 'string' && x.option.trim() && x.data && typeof x.data === 'object' && !Array.isArray(x.data) && Object.keys(x.data).length)
      .map((x) => ({ option: String(x.option).trim(), data: x.data as Record<string, unknown> })),
  };
  if (!add.entries.length && !add.params.length && !add.criteria.length && !add.statement && !add.stages && !add.moves.length && !add.ruleOut.length && !add.reinstate.length && !add.met.length && !add.gone.length && !add.update.length && !add.picks?.length && !add.merge?.length && !add.meeting) return { error: 'Nothing to add.' };
  return { add };
}

/** Apply it: new entries (skipping ones it has), parameters, criteria, and the statement if it had none. */
export function applyNotebookAdd(store: NotebookStore, notebookId: string, add: NotebookAdd, by = 'sua'): { added: string[]; skipped: number } {
  const nb = store.get(notebookId);
  if (!nb) throw new Error(`No notebook "${notebookId}".`);
  const seen = new Set(store.entries(nb.id, 1000).map((e) => entryKey(e.title)));
  const added: string[] = [];
  let skipped = 0;
  for (const e of add.entries) {
    const k = entryKey(e.title);
    if (!k || seen.has(k)) { skipped++; continue; }
    seen.add(k);
    // An option with facts is filed as data (and found again by its fingerprint).
    if (e.kind === 'option') {
      const r = store.upsertOption(nb.id, { title: e.title, body: e.body, by, ...(e.data ? { data: e.data } : {}), ...(e.fingerprint ? { fingerprint: e.fingerprint } : {}) });
      if (r.seenAgain) { skipped++; continue; }
    } else {
      store.addEntry(nb.id, { kind: e.kind, title: e.title, body: e.body, by });
    }
    added.push(`${e.kind}: ${e.title}`);
  }
  if (add.replaceParams && add.params.length) {
    // The new list replaces the old: say what changed, not just what's new.
    const was = new Set(nb.params.map((p) => p.toLowerCase()));
    store.update(nb.id, { params: add.params });
    for (const p of add.params) if (!was.has(p.toLowerCase())) added.push(`parameter: ${p}`);
    const now = new Set(add.params.map((p) => p.toLowerCase()));
    for (const p of nb.params) if (!now.has(p.toLowerCase())) added.push(`dropped parameter: ${p}`);
  }
  const before = { params: (add.replaceParams && add.params.length ? add.params : nb.params).length, criteria: nb.criteria.length };
  const after = store.extend(nb.id, { params: add.replaceParams ? [] : add.params, criteria: add.criteria });
  for (const p of after.params.slice(before.params)) added.push(`parameter: ${p}`);
  for (const c of after.criteria.slice(before.criteria)) added.push(`done when: ${c.text}`);
  if (add.statement && !nb.statement) { store.update(nb.id, { statement: add.statement }); added.push(`what it's for: ${add.statement}`); }
  // The meeting: merged with what it has; said only when it changes something.
  if (add.meeting && JSON.stringify({ ...nb.meeting, ...add.meeting }) !== JSON.stringify(nb.meeting ?? {})) {
    store.setMeeting(nb.id, { ...nb.meeting, ...add.meeting });
    added.push(`the meeting: ${[add.meeting.when ? meetingWhenWords(add.meeting.when) : '', add.meeting.goal ? `goal “${add.meeting.goal}”` : '', add.meeting.notes ? 'notes' : ''].filter(Boolean).join(', ')}`);
  }
  if (add.stages) { store.setStages(nb.id, add.stages); added.push(`stages: ${add.stages.join(' → ')}`); }
  // Moves and rulings name an option; one that matches nothing (or several) is reported, not guessed.
  const option = (ref: string) => {
    const o = store.findOption(nb.id, ref);
    if (!o) added.push(`couldn't find an option matching "${ref}"`);
    return o;
  };
  for (const m of add.moves) {
    const o = option(m.option);
    if (!o) continue;
    try { store.moveOption(nb.id, o.id, m.stage); added.push(`moved: ${o.title} → ${m.stage}`); } catch (err) { added.push(err instanceof Error ? err.message : `couldn't move ${o.title}`); }
  }
  for (const r of add.ruleOut) {
    const o = option(r.option);
    if (!o) continue;
    store.ruleOut(nb.id, o.id, r.reason, by);
    added.push(`ruled out: ${o.title} (${r.reason})`);
  }
  for (const ref of add.gone) {
    const o = option(ref);
    if (!o) continue;
    store.ruleOut(nb.id, o.id, 'No longer available', by, { gone: true });
    added.push(`no longer available: ${o.title}`);
  }
  for (const ref of add.reinstate) {
    const o = option(ref);
    if (!o) continue;
    store.reinstate(nb.id, o.id);
    added.push(`brought back: ${o.title}`);
  }
  // Copies merged before picks, so a pick lands on the one that stays.
  for (const m of add.merge ?? []) {
    const keep = option(m.option);
    if (!keep) continue;
    const copies = m.copies.map((ref) => option(ref)).filter((o): o is NonNullable<typeof o> => !!o && o.id !== keep.id);
    if (!copies.length) continue;
    store.mergeOptions(nb.id, keep.id, copies.map((o) => o.id));
    added.push(`merged into ${keep.title}: ${copies.map((o) => o.title).join(', ')}`);
  }
  // sua's picks: after rulings, so a pick it just brought back counts.
  if (add.picks?.length) {
    const found = add.picks.map((ref) => ({ ref, o: option(ref) }));
    const marked = store.suggestPicks(nb.id, found.flatMap((f) => (f.o ? [f.o.id] : [])));
    if (marked.length) added.push(`sua's picks: ${marked.map((e) => e.title).join(', ')}`);
  }
  // Corrections change the option's own facts (and its card, page and chart), not a note beside it.
  for (const u of add.update) {
    const o = option(u.option);
    if (!o) continue;
    const { changed } = store.correctOption(nb.id, o.id, u.data, by);
    const fields = store.get(nb.id)!.fields;
    const label = (k: string) => fields.find((f) => f.key === k)?.label ?? k;
    const show = (k: string, v: NotebookFieldValue) => { const f = fields.find((x) => x.key === k); return f ? formatFieldValue(f, v) : String(v); };
    if (changed.length) added.push(`corrected: ${o.title} (${changed.map((c) => `${label(c.key)} ${c.from !== undefined ? `${show(c.key, c.from)} → ` : ''}${show(c.key, c.to)}`).join(', ')})`);
    else added.push(`no change: ${o.title} already has that`);
  }
  for (const text of add.met) {
    const cur = store.get(nb.id)!;
    const k = entryKey(text);
    const i = cur.criteria.findIndex((c) => entryKey(c.text) === k || (k.length > 3 && entryKey(c.text).includes(k)));
    if (i < 0) { added.push(`couldn't find a done-when matching "${text}"`); continue; }
    if (cur.criteria[i].met) continue;
    store.markCriterion(nb.id, i, true);
    added.push(`met: ${cur.criteria[i].text}`);
  }
  return { added, skipped };
}

/** AGENTS / CADENCE as sua sends them, checked against installed agents. */
export function parseNotebookPipeline(ctx: Ctx, agentsRaw: string, cadence: string): { agents?: string[]; cadence?: string; error?: string } {
  let list: unknown;
  try { list = JSON.parse(agentsRaw); } catch { list = agentsRaw.split(/[\s,]+/); }
  const agents = strList(list, 10);
  if (agents.length === 0) return { error: 'No agents for the pipeline.' };
  const missing = agents.filter((a) => !ctx.agentStore.getAgent(a));
  if (missing.length) return { error: `Not installed: ${missing.join(', ')}.` };
  const c = cadence.trim();
  if (c) {
    try { validateScheduleInterval(c, {}); } catch { return { error: `"${c}" isn't a schedule sua understands.` }; }
  }
  return { agents, cadence: c };
}

/**
 * Steps sua proposed in a notebook's conversation (a JSON list of {title,
 * kind, agent, target}), checked: at most 6, known kinds, and every agent
 * named must be installed (a check or find step may name none: sua's checker or finder).
 */
export function parseNotebookSteps(ctx: Ctx, raw: string): { steps?: NotebookStep[]; error?: string; notes?: string[] } {
  let list: unknown;
  try { list = JSON.parse(raw); } catch { return { error: 'The steps weren\'t a JSON list.' }; }
  if (!Array.isArray(list) || list.length === 0) return { error: 'No steps.' };
  const named = list.map((x) => (x && typeof x === 'object' ? (x as { agent?: unknown; agentId?: unknown }) : {})).map((x) => (typeof x.agentId === 'string' ? x.agentId : typeof x.agent === 'string' ? x.agent : '')).filter(Boolean);
  const missing = named.filter((a) => { const g = ctx.agentStore.getAgent(a); return !g || g.status === 'archived'; });
  if (missing.length) return { error: `Not installed: ${[...new Set(missing)].join(', ')}.` };
  // An agent that can't do its step (a page reader on a find or check step) comes off it: sua's finder or checker does it.
  const fit = fitStepAgents(ctx, list);
  const { steps } = draftSteps(fit.steps, new Set(named));
  return steps ? { steps, ...(fit.notes.length ? { notes: fit.notes } : {}) } : { error: 'None of those were steps (each needs a title and a kind: profile, read, find, source, check, narrow or decide).' };
}

/** The steps card's preview: each step, its agent, and what it replaces. */
export function describeStepsChange(nb: Notebook | undefined, steps: readonly NotebookStep[]): Array<{ what: string; before: string; after: string }> {
  const by = (x: NotebookStep) => x.agentId ?? suaStepAgentName(x.kind) ?? (x.kind === 'decide' || x.kind === 'narrow' ? 'you' : 'needs an agent');
  const facts = (x: NotebookStep) => (x.facts?.length ? ` (${x.facts.map((k) => nb?.fields.find((f) => f.key === k || f.label.toLowerCase() === k.toLowerCase())?.label.toLowerCase() ?? k).join(', ')})` : '');
  const out = steps.map((x, i) => ({ what: `Step ${String(i + 1)}`, before: nb?.steps?.[i] ? nb.steps[i].title : '—', after: `${x.title} · ${by(x)}${facts(x)}` }));
  for (let i = steps.length; i < (nb?.steps?.length ?? 0); i++) out.push({ what: `Step ${String(i + 1)}`, before: nb!.steps![i].title, after: '(removed)' });
  return out;
}

export function describePipelineChange(nb: Notebook | undefined, agents: string[], cadence: string): Array<{ what: string; before: string; after: string }> {
  const out = [{ what: 'Pipeline', before: nb?.pipeline.length ? nb.pipeline.join(' → ') : '(none)', after: agents.join(' → ') }];
  if (cadence || nb?.cadence) out.push({ what: 'Runs', before: nb?.cadence ? cronToHuman(nb.cadence) : 'when you ask', after: cadence ? cronToHuman(cadence) : 'when you ask' });
  return out;
}

/** The notebook a conversation is about: linked to it, or started from its page. */
export function notebookForThread(ctx: Ctx, threadId: string, contextJson?: string): Notebook | undefined {
  const store = notebooksOf(ctx);
  try {
    const page = (JSON.parse(contextJson ?? '{}') as { page?: { kind?: string; id?: string } }).page;
    if (page?.kind === 'notebook' && page.id) return store.get(page.id);
  } catch { /* no context */ }
  // An archived notebook's conversation still belongs to it.
  return store.list({ archived: 'include' }).find((n) => n.conversationId === threadId);
}

/**
 * The notebook a conversation has turned to: sua's latest reply that links a
 * notebook links just this one ("which notebook next?" → "the car for
 * Nadia"). A reply linking several (a list of notebooks) settles nothing.
 * Only for what sua sees: results still file into a notebook only by
 * `notebookForThread`.
 */
export function notebookTalkedAbout(ctx: Ctx, threadId: string): Notebook | undefined {
  const replies = (ctx.inboxStore?.listResponses(threadId) ?? []).filter((r) => r.role === 'triage');
  const store = notebooksOf(ctx);
  for (let i = replies.length - 1; i >= 0; i--) {
    const text = `${replies[i].body}\n${replies[i].metaJson ?? ''}`;
    const ids = new Set([...text.matchAll(/\/notebooks\/([A-Za-z0-9_-]+)/g)].map((m) => m[1]));
    if (ids.size === 0) continue;
    if (ids.size > 1) return undefined;
    const nb = store.get([...ids][0]);
    return nb && !nb.archivedAt ? nb : undefined;
  }
  return undefined;
}

/** At most this many linked notebooks are read into a thread, each cut to this many characters. */
const LINKED_MAX = 2;
const LINKED_CHARS = 6000;

/** Words that don't tell one notebook from another ("Prepare for meeting with …", "Brief: …"). */
const NAME_FILLER = new Set(['the', 'and', 'for', 'with', 'about', 'from', 'into', 'prepare', 'meeting', 'brief', 'briefing', 'notebook', 'research', 'buy', 'find', 'new', 'my', 'our']);

function nameWords(name: string): string[] {
  // "collective.com" is named as "collective".
  return name.toLowerCase().split(/[^a-z0-9.]+/).map((w) => w.split('.')[0]).filter((w) => w.length > 2 && !NAME_FILLER.has(w));
}

/**
 * The notebooks `said` names without linking ("what did we learn about Greg
 * Meyer?"): every telling word of its title, or of who or what it's about,
 * is there. Archived ones too; named by title before named by who it's
 * about (a meeting with someone at Northwind is about Northwind too).
 */
function notebooksNamed(store: NotebookStore, said: string): string[] {
  const words = new Set(nameWords(said));
  const named = (name: string | undefined) => { const w = nameWords(name ?? ''); return w.length > 0 && w.every((x) => words.has(x)); };
  const all = store.list({ archived: 'include' });
  const byTitle = all.filter((n) => named(n.title));
  const byAbout = all.filter((n) => !byTitle.includes(n) && Object.values(n.about ?? {}).some((one) => named(one?.name)));
  return [...byTitle, ...byAbout].map((n) => n.id);
}

/**
 * The notebooks a thread links (yours or sua's, newest first, archived ones
 * too), then any `named` names, as notebook-read reads them, for
 * NOTEBOOKS_LINKED: so "use my Northwind notebook" in any thread can use what
 * it knows. The thread's own notebook (`skip`) is left out: NOTEBOOK_FOCUS
 * has it.
 */
export function notebooksLinked(ctx: Ctx, texts: readonly string[], skip?: string, named: readonly string[] = []): string {
  const store = notebooksOf(ctx);
  const ids: string[] = [];
  for (const text of texts) {
    for (const m of [...text.matchAll(/\/notebooks\/([A-Za-z0-9_-]+)/g)].reverse()) {
      if (m[1] !== skip && !ids.includes(m[1])) ids.push(m[1]);
    }
  }
  for (const said of named) {
    for (const id of notebooksNamed(store, said)) if (id !== skip && !ids.includes(id)) ids.push(id);
  }
  const out: string[] = [];
  for (const id of ids) {
    if (out.length >= LINKED_MAX) break;
    const nb = store.get(id);
    if (!nb) continue;
    const text = notebookReadoutText(nb, store.entries(nb.id, 500));
    out.push(text.length > LINKED_CHARS ? `${text.slice(0, LINKED_CHARS)}\n…(cut short; the rest is on its page)` : text);
  }
  return out.join('\n\n────────\n\n');
}

/** The options before and after one in the running, as sua links them. */
function neighboursFor(nb: Notebook, entries: Parameters<typeof notebookViewData>[1], store: NotebookStore, id: string): { rank?: number; previous?: { title: string; page: string }; next?: { title: string; page: string } } {
  const order = rankOptions(nb, notebookViewData(nb, entries, store).notebook.options);
  const i = order.findIndex((x) => x.id === id);
  if (i < 0) return {};
  const ref = (x: (typeof order)[number]) => ({ title: x.name, page: `/notebooks/${encodeURIComponent(nb.id)}/entries/${encodeURIComponent(x.id)}` });
  return { rank: i + 1, ...(i > 0 ? { previous: ref(order[i - 1]) } : {}), ...(i < order.length - 1 ? { next: ref(order[i + 1]) } : {}) };
}

/** The notebook, for triage: what it is, what it has, what agents could feed it. */
export function describeNotebookForTriage(ctx: Ctx, nb: Notebook, focusOptionId?: string): string {
  const store = notebooksOf(ctx);
  const all = store.entries(nb.id, 1000);
  // Every option still in the running (an older one is no less in it), then
  // the newest of the rest, so sua's count matches the notebook's.
  const running = all.filter((e) => e.kind === 'option' && !e.ruledOut);
  const rest = all.filter((e) => !(e.kind === 'option' && !e.ruledOut)).slice(0, Math.max(20, 60 - running.length));
  const entries = [...running.slice(0, 200), ...rest].map((e) => `${e.kind}: ${e.title}${e.ruledOut ? ` — RULED OUT at ${e.ruledOut.stage ?? 'start'}: ${e.ruledOut.reason}` : e.stage ? ` [${e.stage}]` : ''}`);
  const ruledOut = all.filter((e) => e.kind === 'option' && e.ruledOut).length;
  // The option they last asked about from its own page: all of it, so sua can answer about it.
  const o = focusOptionId ? all.find((e) => e.id === focusOptionId && e.kind === 'option') : undefined;
  const focus = o ? {
    id: o.id, title: o.title, body: o.body,
    facts: Object.fromEntries(nb.fields.filter((f) => o.data?.[f.key] !== undefined).map((f) => [f.key, formatFieldValue(f, o.data![f.key])])),
    ...(o.factMeta && Object.keys(o.factMeta).length ? { factSources: o.factMeta } : {}),
    ...(o.stage ? { stage: o.stage } : {}),
    ...(o.ruledOut ? { ruledOut: o.ruledOut } : {}),
    checked: o.checked ?? [],
    foundBy: o.by, firstSeen: o.createdAt, lastSeen: o.lastSeenAt ?? o.createdAt,
    page: `/notebooks/${encodeURIComponent(nb.id)}/entries/${encodeURIComponent(o.id)}`,
    // The ones either side of it in the running (best first), for "open the next one".
    ...neighboursFor(nb, all, store, o.id),
  } : undefined;
  return JSON.stringify({
    id: nb.id, title: nb.title, for: nb.statement, status: nb.status,
    params: nb.params, criteria: nb.criteria, stages: nb.stages, pipeline: nb.pipeline, cadence: nb.cadence,
    ...(nb.steps?.length ? { steps: nb.steps.map((x) => ({ id: x.id, title: x.title, kind: x.kind, agent: x.agentId, status: x.status, ...(x.note ? { note: x.note } : {}), ...(x.why ? { why: x.why } : {}), ...(x.movedOn ? { movedOn: true } : {}), ...(x.shape ? { shape: x.shape } : {}) })) } : {}),
    // The experiment it shows: what it found, counted from its runs (never restate these numbers differently).
    ...(nb.experimentId ? (() => { const x = experimentDataFor(ctx, nb.experimentId!); return x ? { experiment: { name: x.name, page: x.href, stands: x.runs, found: x.headline.replace(/\*\*/g, ''), restsOn: x.rests, versions: x.conditions, eachChange: x.changes, whatEachFound: x.items.slice(0, 25) } } : {}; })() : {}),
    // The answer its write step wrote, for "what did it find?".
    ...(nb.meeting ? { meeting: nb.meeting } : {}),
    // Who it's about, and where what was found disagrees (settled by Check it or by picking, on the page).
    ...(nb.about?.person || nb.about?.company ? { about: Object.fromEntries((['person', 'company'] as const).filter((w) => nb.about?.[w]).map((w) => {
      const one = nb.about![w]!;
      const open = openConflicts(one);
      return [w, { name: one.name, facts: one.facts.slice(0, 10).map((f) => `${f.label}: ${f.value}`), ...(open.length ? { notSettled: open.map((c) => ({ fact: c.label, question: c.question, sides: c.claims.map((x) => x.value) })) } : {}) }];
    })) } : {}),
    ...(nb.plan?.items.length ? { plan: {
      summary: nb.plan.summary, items: nb.plan.items.map((i) => `${i.when}: ${i.title}`), before: nb.plan.before, open: nb.plan.open,
      ...(nb.plan.sections?.length ? { sections: nb.plan.sections.map((x) => ({ title: x.title, kind: x.kind, lines: answerSectionLines(x).map((t) => t.slice(0, 200)) })).filter((_, i, all) => JSON.stringify(all.slice(0, i + 1)).length < 1500) } : {}),
    } } : {}),
    // The picture chosen for its page (notebook-photo), when one was.
    ...(nb.photo ? { photo: { chosen: nb.photo.credit ?? nb.photo.image, ...(nb.photo.page ? { page: nb.photo.page } : {}) } } : {}),
    ...(nb.answer?.text ? { answer: {
      // How sure as the page says it: capped by its evidence, with why (ADR-0083).
      text: nb.answer.text, ...((): { confidence: string; notHigher?: string[] } => { const c = answerConfidence(nb, all); return c ? { confidence: c.shown, ...(c.why.length ? { notHigher: c.why } : {}) } : { confidence: nb.answer!.confidence }; })(),
      findings: nb.answer.findings.map((f) => f.text), open: nb.answer.open, ...(nb.answer.contradictions?.length ? { sourcesDisagree: nb.answer.contradictions.map((c) => c.text) } : {}),
      // Its steps and rubric rows too, so sua knows the answer has them (and can name one to change).
      ...(nb.answer.sections?.length ? { sections: nb.answer.sections.map((x) => ({ title: x.title, kind: x.kind, lines: answerSectionLines(x).map((t) => t.slice(0, 200)) })).filter((_, i, all) => JSON.stringify(all.slice(0, i + 1)).length < 1500) } : {}),
    } } : {}),
    // Where the steps are now, as the notebook's page shows them: running, or the card waiting on the operator.
    ...(nb.steps?.length ? { stepNow: ((): Record<string, unknown> => {
      const cur = nb.steps.find((x) => x.status !== 'done');
      const card = waitingStepCard(ctx, nb.id);
      return {
        step: cur ? { id: cur.id, title: cur.title, status: cur.status } : 'every step is done',
        running: !!ctx.notebookPipelines?.has(nb.id),
        ...(card ? { waitingOnOperator: `${card.ctaLabel ?? 'Run'}: ${card.rationale ?? ''}` } : {}),
      };
    })() } : {}),
    fields: nb.fields.map((f) => ({ key: f.key, type: f.type, ...(f.unit ? { unit: f.unit } : {}), ...(f.role ? { role: f.role } : {}) })),
    // Its page now: its own A2UI layout, or the preset it uses (notebook-layout).
    layout: nb.layout ? nb.layout : { preset: 'shortlist', components: notebookLayoutOf(nb).components },
    // Its template (saved from it), or the first guess at one: for notebook-template.
    template: ((): Record<string, unknown> => {
      const saved = templateOfNotebook(ctx, nb);
      const t = saved ? { name: saved.name, setup: saved.setup } : draftTemplate(nb);
      return {
        saved: !!saved, name: t.name, ...(t.setup.subject ? { subject: t.setup.subject } : {}),
        for: t.setup.statement, limits: t.setup.params, doneWhen: t.setup.criteria, checks: t.setup.checks, asks: t.setup.asks ?? [],
        steps: Object.fromEntries(t.setup.steps.map((x) => [x.id, x.title])), fieldLabels: Object.fromEntries(t.setup.fields.map((f) => [f.key, f.label])),
        page: `/notebooks/${encodeURIComponent(nb.id)}/template`,
      };
    })(),
    inTheRunning: running.length, ruledOut, entries, ...(all.length > entries.length ? { entriesShown: `${String(entries.length)} of ${String(all.length)}: every option in the running, then the newest of the rest` } : {}),
    link: `/notebooks/${encodeURIComponent(nb.id)}`,
    // Options whose link is a search page, not their own (a source step on the link field finds them).
    ...((): { linkIsList?: string } => {
      const live = notebookViewData(nb, all).notebook.options.filter((x) => !x.ruledOut);
      const n = live.filter((x) => x.linkIsList).length;
      return n ? { linkIsList: `${String(n)} of ${String(live.length)} options in the running link to a search page, not their own` } : {};
    })(),
    ...(focus ? { focus } : {}),
  });
}

/** "Price $136.64, Width 30 in": a correction's facts as people read them. */
export function describeCorrection(fields: readonly NotebookField[], data: Record<string, unknown>): string {
  return Object.entries(data).map(([k, raw]) => {
    const v = raw && typeof raw === 'object' && 'value' in (raw as object) ? (raw as { value: unknown }).value : raw;
    const f = fields.find((x) => x.key === k);
    const shown = f && (typeof v === 'number' || typeof v === 'string') ? formatFieldValue(f, v) : String(v);
    return `${f?.label ?? k} ${shown}`;
  }).join(', ');
}

/** The option a thread's latest question from an option page was about (none after one from the notebook's own box). */
export function threadOptionFocus(contextJson: string | null | undefined): string | undefined {
  try {
    const id = (JSON.parse(contextJson ?? '{}') as { page?: { option?: unknown } }).page?.option;
    return typeof id === 'string' && id ? id : undefined;
  } catch { return undefined; }
}

export function setThreadOptionFocus(ctx: Ctx, threadId: string, optionId: string | undefined): void {
  const m = ctx.inboxStore?.get(threadId);
  if (!m) return;
  let c: { page?: Record<string, unknown> } & Record<string, unknown>;
  try { c = JSON.parse(m.contextJson ?? '{}') as typeof c; } catch { c = {}; }
  const page = { ...(c.page ?? {}) };
  if ((page.option ?? undefined) === optionId) return;
  if (optionId) page.option = optionId; else delete page.option;
  ctx.inboxStore!.updateMessage(threadId, { contextJson: JSON.stringify({ ...c, page }) });
}

/** The notebook's conversation with sua: the one it has, else a new one linked to it. */
export function notebookThread(ctx: Ctx, nb: Notebook): string | undefined {
  // A copy an experiment runs has no conversation: nothing of it reaches the inbox (ADR-0079).
  if (!ctx.inboxStore || nb.experimentRun) return undefined;
  const existing = nb.conversationId && ctx.inboxStore.get(nb.conversationId) ? nb.conversationId : undefined;
  if (existing) return existing;
  const created = ctx.inboxStore.add({
    priority: 'medium', source: 'manual', title: `Answer: ${nb.title}`, body: '(empty)',
    contextJson: JSON.stringify({ page: { path: `/notebooks/${encodeURIComponent(nb.id)}`, title: nb.title, kind: 'notebook', id: nb.id } }),
  });
  notebooksOf(ctx).setConversation(nb.id, created.id);
  return created.id;
}

/**
 * sua's first message in a new notebook: what it set up (what each option
 * records, the stages, what "done" means) and the one most useful thing to
 * say first. Plain words, no tool or field names.
 */
export function notebookGreeting(nb: Notebook, hasOptions = false): string {
  // A site review (ADR-0107): what it will do with the page, and the one thing that sharpens it.
  const read = nb.steps?.[0]?.kind === 'read' ? nb.steps[0] : undefined;
  if (read) {
    const host = (() => { try { return new URL(read.page ?? '').hostname.replace(/^www\./, ''); } catch { return 'the page'; } })();
    // With research beside the read (ADR-0108): the line to lead with and the case for it, then the changes toward it.
    const doing = readWithResearch(nb)
      ? `I'll read ${host} the way a first-time visitor does, then research the case, and write the line to lead with, why, and the changes that move the page toward it, each checked against the page's own words.`
      : `I'll read ${host} the way a first-time visitor does, on a desktop and a phone, then write how it reads and the changes that would help most, each checked against the page's own words.`;
    return [
      `I've started **${nb.title}**. ${doing}`,
      '',
      "**Who is the page for, and what should it get them to do?** Tell me in a few words, here or at the top of the answer. I don't need it to start: without it, I'll work it out from the page and say that I did.",
    ].join('\n');
  }
  const tracked = nb.fields.filter((f) => f.role !== 'image' && f.type !== 'image').map((f) => f.label.toLowerCase());
  const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  // The one most useful thing to say first, in sua's own words.
  const first = !nb.statement
    ? "What do you want to find out? A sentence is enough."
    // A meeting notebook without the meeting: when it is and what you want, so the talking points aim at it.
    : isMeetingNotebook(nb) && !nb.meeting?.goal
      ? `When is the meeting, and what do you want out of it? Tell me here, or add it under **Add the meeting** at the top of the page; the talking points aim at your goal.`
    : nb.params.length === 0
      ? 'What are your limits? Budget, must-haves, deal-breakers, and where to look.'
      : !hasOptions
        ? "Tell me about any you've already seen, or ask me to search and I'll add what I find here."
        : 'Tell me what you think of the ones here, or ask me to look for more.';
  // The question first: a preview that cuts the message short still asks it.
  const assumed = nb.params.filter((p) => /^assumed:/i.test(p)).map((p) => p.replace(/^assumed:\s*/i, ''));
  const lines = [
    `I've started **${nb.title}**. ${first}`,
    // What the ask left out and it assumed, so a wrong guess is corrected before the work is done on it.
    assumed.length ? `\nYou didn't say, so I assumed: ${assumed.join('; ')}. Tell me if any of that is wrong and I'll search again.` : '',
    '',
    "Here's how I'll keep it:",
    tracked.length ? `- **For each option** I'll note its ${list(tracked.slice(0, 7))}, so you can compare them side by side.` : `- **For each option** I'll note what matters for comparing them, once we've seen a few.`,
    nb.stages.length ? `- **Each one moves along:** ${nb.stages.join(' → ')}. Tell me when one moves, or when you rule one out (and why).` : '',
    nb.steps?.length ? `- **The work, one step at a time:** ${nb.steps.map((x) => lower(x.title)).join(', then ')}. I'll stop after each so you can look before I go on.` : '',
    nb.criteria.length ? `- **Done when:** ${nb.criteria.map((c) => lower(c.text)).join('; ')}.` : `- **When are we done?** Tell me what "done" looks like and I'll track it.`,
  ];
  return lines.filter((l, i, a) => l !== '' || a[i - 1] !== '').filter((l) => l !== undefined).join('\n').replace(/\n\n+/g, '\n\n');
}

/**
 * A new notebook's first step, when sua can start it with a press: still to
 * do, not yours (Decide, Narrow), and with an agent (its own, or sua's finder
 * or checker). A source step with no agent needs one first.
 */
export function startableFirstStep(nb: Pick<Notebook, 'steps'>): NotebookStep | undefined {
  const first = nb.steps?.[0];
  if (!first || first.status !== 'todo' || first.kind === 'decide' || first.kind === 'narrow') return undefined;
  return first.agentId || suaStepAgent(first.kind) ? first : undefined;
}

/** Marks a conversation opened for an answer before it's made (asked from Claude): sua greets in it once the answer is made. */
export const AWAITS_GREETING = 'awaitsGreeting';

/** A conversation opened for an answer before it was made, and sua hasn't greeted in it yet. */
function awaitsGreeting(ctx: Ctx, threadId: string): boolean {
  const m = ctx.inboxStore?.get(threadId);
  if (!m?.contextJson) return false;
  try { if (!(JSON.parse(m.contextJson) as Record<string, unknown>)[AWAITS_GREETING]) return false; } catch { return false; }
  // sua's only turn so far is the line that said it was asked from Claude.
  return ctx.inboxStore!.listResponses(threadId).filter((r) => r.role === 'triage').length <= 1;
}

/** Post the greeting into the notebook's conversation (once: only when it has none yet, or one opened for it). */
export function greetNotebook(ctx: Ctx, notebookId: string): string | undefined {
  const store = notebooksOf(ctx);
  const nb = store.get(notebookId);
  if (!nb || !ctx.inboxStore) return undefined;
  // Once: only into a new conversation, or one opened for it (asked from Claude) that's waiting for the greeting.
  if (nb.conversationId && !awaitsGreeting(ctx, nb.conversationId)) return undefined;
  const threadId = notebookThread(ctx, nb);
  if (!threadId) return undefined;
  const now = store.get(notebookId) ?? nb;
  // It depends on something of yours it doesn't have: it asks for that first, and nothing starts until then.
  const waiting = givenMissing(now);
  const first = waiting.length ? undefined : startableFirstStep(now);
  // Asked for: it starts at once, with no Start to press (an experiment's copy runs its own steps; a test can make it wait).
  const starts = !!first && !ctx.notebookStepsWait && !now.experimentRun;
  const started = starts ? startNotebookStep(ctx, now.id, { stepId: first.id }) : undefined;
  const goes = !!started?.started || (started?.reason === 'It’s already running.');
  ctx.inboxStore.addResponse(threadId, 'triage', notebookGreeting(now, store.entries(notebookId, 50).some((e) => e.kind === 'option'))
    // The page it decided on (lib/notebook-page.ts), when it isn't the shortlist.
    + (now.layout?.about ? `\n\nIts page is drawn for what it's for: ${now.layout.about}. Ask me to change it, or undo it on **Edit**.` : '')
    + (waiting.length ? `\n\nBefore I start, I need ${waiting.map((g) => `**${g.label}**`).join(' and ')}${waiting[0].link ? ` (I couldn't read the link you gave)` : ''}. Paste ${waiting.length === 1 ? 'it' : 'them'} at the top of [the notebook's page](/notebooks/${encodeURIComponent(now.id)}), or choose **Go on without it** there. I won't search on a guess.` : '')
    + (first && goes ? `\n\nI've started on **${first.title}**. I'll go straight through and only stop if I get stuck or need you.` : '')
    + (first && !goes ? `\n\n${started?.reason ? `I couldn't start on my own: ${started.reason} ` : ''}Press **Start** when you're ready and I'll begin with **${first.title}**.` : ''));
  // Its first step, one press away (the same card as a step's Continue), when it didn't start by itself.
  if (first && !goes) {
    const action: InboxActionMeta = {
      kind: 'action', status: 'proposed', agentId: 'notebook-step', effect: 'write',
      inputs: { NOTEBOOK: now.id, STEP: first.id, WAS: 'todo' },
      rationale: `Start step 1: ${first.title}${first.agentId ? `, with ${first.agentId}` : suaStepAgentName(first.kind) ? `, with ${suaStepAgentName(first.kind)!}` : ''}.`,
      ctaLabel: 'Start',
    };
    ctx.inboxStore.addResponse(threadId, 'action', action.rationale!, JSON.stringify(action));
  }
  ctx.inboxStore.updateStatus(threadId, 'awaiting_user');
  return threadId;
}

/**
 * "Next", "open the next item in the list", "I'm done with this one, go to
 * the previous": a message that only asks to move to another option, so the
 * page goes there without asking sua. Anything more ("rule it out and open
 * the next", "is the next one cheaper?") is a question for sua.
 */
export function optionNavIntent(text: string): 'next' | 'prev' | undefined {
  let t = text.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/[.!?\s]+$/, '');
  if (!t || t.length > 90) return undefined;
  const filler = /^(?:ok(?:ay)?|thanks|thank you|great|cool|got it|good|done|i'?m done(?: with (?:this|that|it)(?: one)?)?|i'?ve seen (?:this|it|enough)|and|so|now|then|please)\b[\s,;.!-]*/;
  for (let prev = ''; prev !== t;) { prev = t; t = t.replace(filler, ''); }
  const m = /^(?:(?:can you |could you )?(?:please )?(?:open|go(?: back)? to|back to|show(?: me)?|take me(?: back)? to|move (?:on )?to|on to|onto)\s+)?(?:the\s+)?(next|previous|prev)(?:\s+(?:one|item|option|listing|entry|result))?(?:\s+(?:in|on) (?:the|my) (?:detail list|list|shortlist|notebook|grid))?(?:,?\s*please)?$/.exec(t);
  if (!m) return undefined;
  return m[1] === 'next' ? 'next' : 'prev';
}
