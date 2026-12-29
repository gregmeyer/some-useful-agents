/**
 * sua's MCP App tools (ADR-0114): find and show answers and what's waiting on
 * you, for Claude to read and for the app's cards to draw. Every result says
 * itself in text too, for a host that draws no cards; what's quoted from a
 * notebook or a thread is fenced as data, never something to follow.
 *
 * IDs are stable and say what they point at: `nb:<notebook id>` for an
 * answer, `in:<thread id>` for an inbox thread. Every tool that takes an item
 * takes one of these.
 */
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer, RegisteredTool } from '@modelcontextprotocol/server';
import { CARD_URI, DATA_FENCE, FULL_URI, itemId, itemIdFromLink, optionId, optionParts, parseItemId } from './app-ids.js';
import { registerAppChangeTools } from './app-changes.js';
import { registerAskTool, requestState, showGroup, showRequest } from './app-ask.js';
import { registerActTool, registerReplyTool } from './app-reply.js';

export { CARD_URI, DATA_FENCE, FULL_URI, itemId, parseItemId };
import {
  aboutFactSources,
  criteriaReport,
  completedAt,
  factChangesSince,
  finalStatus,
  notebookHandoff,
  notebookWritten,
  answerCitedIds,
  answerConfidence,
  answerPictureBytes,
  answerPictures,
  answerStatus,
  answerTiming,
  answerWaiting,
  formatFieldValue,
  leftWords,
  spanWords,
  stepTimeRanges,
  notebookReadoutJson,
  notebookViewData,
  rankOptions,
  readableFactValue,
  notebookTags,
  type AnswerTiming,
  type AnswerWaiting,
  type StepTimeRanges,
  type InboxMessage,
  type InboxStore,
  type McpBatchStore,
  type Notebook,
  type NotebookEntry,
  type NotebookRequestStore,
  type NotebookStore,
} from '@some-useful-agents/core';

export interface AppToolsOptions {
  notebooks: NotebookStore;
  inbox?: InboxStore;
  /** Where the dashboard is, for "Open in sua" links. */
  dashboardUrl?: string;
  /** The batch ledger: with it, the tools that change things (suggest tags, undo, add a note) are served too. */
  batches?: McpBatchStore;
  /** Serve sua-app-apply, the card's Apply (only to a client that draws app pages). */
  withApply?: boolean;
  /** The queue the dashboard makes answers from: with it (and batches), sua-ask is served, and sua-find and sua-show know asked-for answers. */
  requests?: NotebookRequestStore;
  /** Why the person's tool policy won't let Claude start an answer, or undefined when it may. */
  allowAsk?: () => string | undefined;
  /** What one question may spend (Settings, Usage), for saying a total before several start. */
  questionBudgetUsd?: () => number;
  /** Why the person's tool policy won't let Claude reply to a thread, or undefined when it may. */
  allowReply?: () => string | undefined;
}

const PAGE = 10;
/** Pictures sua-show gives as images at once, and how big: each image goes to the model too, so a few, and none huge. */
export const SHOW_PICTURES = 4;
const PICTURE_MAX_BYTES = 3 * 1024 * 1024;
/** Pages found so far that sua-show lists for an answer that isn't written yet. */
const SO_FAR = 8;
const PICTURES_MAX_BYTES = 8 * 1024 * 1024;
/** Key facts people look for first, by label: what it is, when and where it started, how big, how funded. */
const FIRST_FACTS = ['what they do', 'what it is', 'role', 'founded', 'headquarters', 'location', 'size', 'stage', 'website'];
const SURE: Record<string, string> = { high: 'sure', medium: 'fairly sure', low: 'unsure' };

const text = (t: string) => ({ type: 'text' as const, text: t });
const fail = (t: string) => ({ content: [text(t)], isError: true });
/** One line of stored words, quoted, so it reads as data. */
const quote = (s: string, max = 300) => `> ${s.replace(/\s+/g, ' ').trim().slice(0, max)}${s.length > max ? '…' : ''}`;

/** A notebook counts as an answer when it asked a question or has one written. */
const isAnswer = (nb: Notebook) => Boolean(nb.answer?.text || nb.asked);

function sureness(nb: Notebook, notebooks: NotebookStore): { word: string; why: string[] } | undefined {
  if (!nb.answer?.text) return undefined;
  const s = answerConfidence(nb, notebooks.entries(nb.id, 1000));
  return s ? { word: SURE[s.shown] ?? s.shown, why: s.why } : { word: SURE[nb.answer.confidence] ?? nb.answer.confidence, why: [] };
}

/** One row of a list: what the card draws and the text says. */
interface FoundItem { id: string; title: string; line: string; tags?: string[]; sure?: string; priority?: string; /** When a written answer was last completed (ISO 8601 with offset). */ completed?: string }

/** Words clipped for the card: whole, or cut at a word with "…". The card never draws more. */
const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, '')}…`;
};

/** A day as people say it, in local time ("Dec 22"). */
const day = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** The answers that match, newest first (cheap: no sureness yet). */
function matchAnswers(notebooks: NotebookStore, q: string | undefined, tag: string | undefined): Notebook[] {
  const words = (q ?? '').toLowerCase().split(/[^\p{L}\p{N}.]+/u).filter((w) => w.length > 1);
  const t = tag?.trim().toLowerCase();
  return notebooks.list()
    .filter(isAnswer)
    .filter((nb) => !t || notebookTags(nb).includes(t))
    .filter((nb) => !words.length || words.every((w) => `${nb.title} ${nb.statement} ${nb.asked ?? ''} ${nb.answer?.text ?? ''}`.toLowerCase().includes(w)));
}

/**
 * How many pages an answer rests on: the pages its findings and parts cite
 * (an older research answer cites the options it found, each a page), and
 * its evidence's pages, each page once. Pure.
 */
export function answerSourceCount(nb: Pick<Notebook, 'answer'>, entries: readonly NotebookEntry[]): number {
  const cited = new Set(nb.answer ? answerCitedIds(nb.answer) : []);
  const pages = new Set<string>();
  for (const e of entries) {
    if (!(cited.has(e.id) || e.kind === 'evidence') || !e.fingerprint || !/^https?:\/\//i.test(e.fingerprint)) continue;
    pages.add(e.fingerprint.toLowerCase().replace(/[#?].*$/, '').replace(/\/+$/, ''));
  }
  return pages.size;
}

/** One answer as a row; its sureness is worked out here, for the page shown only. */
function answerRow(nb: Notebook, notebooks: NotebookStore): FoundItem {
  const sure = sureness(nb, notebooks);
  const tags = notebookTags(nb);
  // Not written as an answer: where it is, with done-whens its work meets counted as met.
  const status = () => finalStatus(nb, notebooks.entries(nb.id, 1000)).status;
  // When it was last completed (written, or written again by a refresh), so a stale one can be told from a fresh one.
  const completed = notebookWritten(nb) ? completedAt(nb) : undefined;
  const word = sure ? sure.word : status();
  return { id: itemId('answer', nb.id), title: clip(nb.title, 160), line: completed ? `${word} · completed ${day(Date.parse(completed))}` : word, ...(sure ? { sure: sure.word } : {}), ...(tags.length ? { tags } : {}), ...(completed ? { completed } : {}) };
}

function inboxLine(m: InboxMessage, waitingOnly = false): string {
  return [waitingOnly ? '' : m.status === 'awaiting_user' ? 'waiting on you' : m.status.replace(/_/g, ' '), m.priority, day(m.createdAt)].filter(Boolean).join(' · ');
}

function findInbox(inbox: InboxStore, q: string | undefined, needsMe: boolean | undefined, offset: number): { items: FoundItem[]; more: boolean } {
  const page = inbox.listPage({ ...(needsMe ? { status: 'awaiting_user' as const } : {}), ...(q?.trim() ? { q: q.trim() } : {}), limit: PAGE, offset });
  return { items: page.rows.map((m) => ({ id: itemId('inbox', m.id), title: clip(m.title, 160), line: inboxLine(m, needsMe), priority: m.priority })), more: page.hasMore };
}

/** A page's HTML, from the package's assets (read once). */
const pages = new Map<string, string>();
export function appPage(name: 'card' | 'full'): string {
  let html = pages.get(name);
  if (!html) { html = readFileSync(new URL(`../assets/${name}.html`, import.meta.url), 'utf-8'); pages.set(name, html); }
  return html;
}

/** Register sua-find and sua-show, the card they draw in, and (given a batch ledger) the tools that change things. */
/** The longest sua-show waits for news before replying: under the minute most clients give a tool call. */
export const SHOW_WAIT_MAX = 50;
/** How long an answer can sit between steps with nothing running before it counts as stopped rather than about to go on. */
export const STALLED_MS = 3 * 60 * 1000;
/** How many items a server remembers having sent, across its clients. */
const LAST_SENT_MAX = 400;

/** How long an answer being made has taken and about how long is left, in a sentence or two. */
export function timingWords(t: AnswerTiming, total: number): string {
  const st = t.step;
  const usual = st ? leftWords(st.usual) : '';
  const at = !st ? ''
    : st.elapsedMs <= 0 ? `Step ${String(st.index + 1)} of ${String(total)}, "${clip(st.title, 80)}", is about to start. `
      : st.over ? `Step ${String(st.index + 1)} of ${String(total)}, "${clip(st.title, 80)}", has run ${spanWords(st.elapsedMs)}, longer than steps like it usually take (${usual}), so there is no estimate of what's left. `
        : `Step ${String(st.index + 1)} of ${String(total)}, "${clip(st.title, 80)}", running ${spanWords(st.elapsedMs)} (steps like it take ${usual}). `;
  return `${at}${spanWords(t.elapsedMs)} so far${t.left ? `; ${leftWords(t.left)} left (an estimate from past answers here)` : ''}.`;
}

/**
 * What an answer waits on the person for, with the choices sua left in its
 * thread (when this server reads the inbox). Also an answer that reads as
 * researching but has had nothing running for a while: it stopped between
 * steps (a press that was refused, sua restarted), and says so rather than
 * be waited on. Its reason is what sua last said it couldn't do, when it did.
 */
export function waitingOf(nb: Notebook, inbox?: InboxStore, now = Date.now()): AnswerWaiting | undefined {
  const thread = nb.conversationId && inbox?.get(nb.conversationId) ? inbox.listResponses(nb.conversationId) : undefined;
  const w = answerWaiting(nb, thread);
  // A thread this server can't read isn't one to point at.
  if (w && !thread) delete w.threadId;
  if (w) return w;
  const steps = nb.steps ?? [];
  const next = steps.find((st) => st.status === 'todo');
  if (!next || notebookWritten(nb) || answerStatus(nb) !== 'researching' || steps.some((st) => st.status === 'running')) return undefined;
  const last = Math.max(Date.parse(nb.updatedAt), ...steps.map((st) => Date.parse(st.doneAt ?? '')).filter(Number.isFinite));
  if (!(now - last > STALLED_MS)) return undefined;
  const said = [...(thread ?? [])].reverse().find((r) => r.role !== 'action' && r.role !== 'user' && /^I couldn['’]t go on/i.test(r.body))?.body.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  return {
    step: { id: next.id, title: next.title, kind: next.kind },
    reason: said ? `Nothing is running. sua said: "${said}"` : 'Nothing is running and it has not gone on by itself. Next step in sua starts it.',
    options: [{ label: 'Next step', what: `Start "${next.title}" from the answer in sua; a look-up or check that can't start is skipped with a note.` }],
    ...(thread ? { threadId: nb.conversationId! } : {}),
    onPage: true,
  };
}

/** The longest a refresh is taken to be under way with no word that it finished. */
export const REFRESH_MAX_MS = 45 * 60 * 1000;
/** The longest one step of a refresh is taken to be running. */
const REFRESH_STEP_MAX_MS = 15 * 60 * 1000;
/** What sua says in an answer's conversation when an update in place has finished. */
const UPDATED_RE = /^Updated \*\*/;

/**
 * A refresh of a written answer (sua-refresh) that is still under way: sua
 * has started it and hasn't yet said what changed. The answer reads as
 * written throughout, so this is what tells a caller to keep following.
 * Over when sua posts "Updated …" in its conversation, or when no step has
 * run for a while (it stopped, or sua did). Gives a stamp that changes as
 * its steps go.
 */
export function refreshUnderWay(nb: Notebook, o: Pick<AppToolsOptions, 'notebooks' | 'requests' | 'inbox'>, now = Date.now()): { since: number; stamp: string; running: boolean; done: number } | undefined {
  const req = o.requests?.forNotebook(nb.id);
  if (!req?.input.refresh || req.phase !== 'ready' || req.cancel) return undefined;
  const since = req.createdAt;
  if (now - since > REFRESH_MAX_MS) return undefined;
  const thread = nb.conversationId && o.inbox?.get(nb.conversationId) ? o.inbox.listResponses(nb.conversationId) : [];
  if (thread.some((x) => x.role !== 'user' && UPDATED_RE.test(x.body) && Number(x.createdAt) >= since)) return undefined;
  const passes = o.notebooks.passes(nb.id, 40).filter((p) => !!p.stepId && Date.parse(p.startedAt) >= since - 1000);
  // A step left open by a restart isn't running: none runs this long.
  const running = passes.some((p) => !p.finishedAt && now - Date.parse(p.startedAt) < REFRESH_STEP_MAX_MS);
  const last = Math.max(req.updatedAt, ...passes.map((p) => Date.parse(p.finishedAt ?? p.startedAt)).filter(Number.isFinite));
  if (!running && now - last > STALLED_MS) return undefined;
  const done = passes.filter((p) => !!p.finishedAt).length;
  return { since, stamp: `refresh:${String(done)}:${running ? 'r' : ''}`, running, done };
}

/** How long after a reply from Claude, or a press on its card, a thread is worth waiting on for what sua says. */
export const REPLY_ANSWER_MS = 3 * 60 * 1000;

/**
 * Where an answer being made stands, as one string that changes when there's
 * news worth telling (it was made, a step finished or got further, it was
 * written); undefined when nothing more is coming on its own (it's ended,
 * waiting on the person, or sua isn't running to start it).
 */
export function waitStamp(ref: { kind: string; id: string }, o: Pick<AppToolsOptions, 'notebooks' | 'requests' | 'inbox' | 'batches'>, now = Date.now()): string | undefined {
  // A thread just replied to from Claude: sua's answer is coming (its own words or an action, not the reply itself).
  if (ref.kind === 'inbox') {
    if (!o.inbox?.get(ref.id) || !o.batches?.changeFor(ref.id, now - REPLY_ANSWER_MS)) return undefined;
    return `in:${String(o.inbox.listResponses(ref.id).filter((r) => r.role !== 'user' && r.role !== 'system').length)}`;
  }
  let nbId = ref.kind === 'answer' ? ref.id : undefined;
  if (ref.kind === 'request') {
    const req = o.requests?.get(ref.id);
    if (!req || req.cancel || req.phase === 'failed' || req.phase === 'cancelled') return undefined;
    // A group (several people asked for at once): news from any of them is news; over when none has more coming.
    if (req.input.group) {
      const stamps = req.input.group.map((id) => waitStamp({ kind: 'request', id }, o, now));
      return stamps.some((x) => x !== undefined) ? `gr:${stamps.map((x) => x ?? '-').join('||')}` : undefined;
    }
    if (req.phase === 'queued' && !o.requests!.watched()) return undefined;
    if (!req.notebookId) return `rq:${req.phase}`;
    nbId = req.notebookId;
  }
  const nb = nbId ? o.notebooks.get(nbId) : undefined;
  if (!nb) return undefined;
  const state = answerStatus(nb);
  // Just made, its first step about to start: still coming.
  const starting = state === 'not started' && now - Date.parse(nb.createdAt) < 120_000;
  // Written, and being refreshed in place: news comes as its steps run again.
  const refreshing = state !== 'researching' && !starting ? refreshUnderWay(nb, o, now) : undefined;
  if (refreshing) return `nb:${nb.id}:${refreshing.stamp}`;
  if (state !== 'researching' && !starting) return undefined;
  // It left a card and waits for the press: nothing more comes by itself.
  if (waitingOf(nb, o.inbox, now)) return undefined;
  // What it has learned about who or what it's on counts as news too: the first facts land mid-step, a minute before the step ends.
  const known = (nb.about?.person?.facts.length ?? 0) + (nb.about?.company?.facts.length ?? 0);
  return `nb:${nb.id}:${(nb.steps ?? []).map((st) => `${st.status}/${String(st.tries)}/${st.note ?? ''}`).join('|')}:${String(known)}:${notebookWritten(nb) ? 'w' : ''}`;
}

/** Wait until an answer being made has news, it ends, or `seconds` pass. A state that looks ended is looked at twice: between two steps nothing runs for a moment. */
export async function waitForNews(ref: { kind: string; id: string }, o: Pick<AppToolsOptions, 'notebooks' | 'requests' | 'inbox' | 'batches'>, seconds: number, signal?: AbortSignal, everyMs = 1000): Promise<void> {
  const first = waitStamp(ref, o);
  if (first === undefined) return;
  const until = Date.now() + Math.min(SHOW_WAIT_MAX, Math.max(0, seconds)) * 1000;
  let ended = 0;
  while (Date.now() < until && !signal?.aborted) {
    await new Promise((r) => setTimeout(r, Math.min(everyMs, Math.max(1, until - Date.now()))));
    const now = waitStamp(ref, o);
    if (now === undefined) { if (++ended >= 2) return; continue; }
    ended = 0;
    if (now !== first) return;
  }
}

/**
 * One option an answer found, as its page in sua shows it: what it is, its
 * own link, every fact with where it came from, each check, whether it is
 * still in the running, and its part in the answer's recommendation.
 */
function showOption(nb: Notebook, entries: readonly NotebookEntry[], entry: NotebookEntry, base: string, full: boolean) {
  const id = optionId(nb.id, entry.id);
  const answer = itemId('answer', nb.id);
  const link = `${base}/notebooks/${encodeURIComponent(nb.id)}/entries/${encodeURIComponent(entry.id)}`;
  const all = notebookViewData(nb, entries).notebook.options;
  const view = all.find((o) => o.id === entry.id);
  const ranked = rankOptions(nb, all.filter((o) => !o.ruledOut));
  const rank = ranked.findIndex((o) => o.id === entry.id);
  const pick = nb.answer?.pick;
  const part = pick?.buy?.id === entry.id ? { role: 'the buy', why: pick.buy.why, unverified: pick.buy.unverified }
    : pick?.runnerUp?.id === entry.id ? { role: 'the runner-up', why: pick.runnerUp.why, unverified: pick.runnerUp.unverified }
    : (() => { const k = pick?.skip?.find((o) => o.id === entry.id); return k ? { role: 'a skip', why: k.why, unverified: k.unverified } : undefined; })();
  const status = entry.ruledOut ? (entry.ruledOut.gone ? 'no longer available' : 'ruled out') : entry.chosenAt ? 'chosen' : rank >= 0 ? `in the running, ${String(rank + 1)} of ${String(ranked.length)}` : 'in the running';
  const page = view?.link ?? (/^https?:\/\//i.test(entry.fingerprint ?? '') ? entry.fingerprint : undefined);
  const facts = nb.fields.flatMap((f) => {
    const v = entry.data?.[f.key];
    if (v === undefined || v === null || v === '') return [];
    const m = entry.factMeta?.[f.key];
    const from = [m?.source ? `from ${m.source}` : '', m?.estimate ? 'an estimate' : '', m?.quote ? `quote${m.checked ? ', found on the page' : ''}: "${m.quote}"` : ''].filter(Boolean);
    return [{ label: f.label, value: typeof v === 'boolean' ? (v ? 'yes' : 'no') : formatFieldValue(f, v), from }];
  });
  const checked = new Set(entry.checked ?? []);
  const checks = nb.checks.map((c) => ({ text: c, state: checked.has(c) ? 'passed' : entry.failedChecks?.[c] !== undefined ? 'failed' : 'not checked', why: checked.has(c) ? '' : entry.failedChecks?.[c] ?? '' }));
  const seen = (iso?: string) => (iso && Number.isFinite(Date.parse(iso)) ? new Date(Date.parse(iso)).toISOString().slice(0, 10) : '');
  const prices = view?.priceHistory ?? [];
  const head = `Option ${id} of ${answer}: ${status}${part ? `; ${part.role} in its recommendation` : ''}. ${String(facts.length)} ${facts.length === 1 ? 'fact' : 'facts'}${checks.length ? `, ${String(checks.filter((c) => c.state === 'passed').length)} of ${String(checks.length)} checks passed` : ''}. What sellers and pages say are their claims unless a check passed. Open it: ${link}`;
  const body = [
    'Name:', quote(view?.name ?? entry.title, 200),
    `In answer ${answer}:`, quote(nb.title, 200),
    ...(page ? ['Its own page:', quote(page, 500)] : []),
    ...(entry.body.trim() ? ['About:', quote(entry.body, full ? 1200 : 500)] : []),
    ...(part ? [`In the recommendation (${part.role}):`, quote(`${part.why}${part.unverified?.length ? ` Not confirmed: ${part.unverified.join('; ')}.` : ''}`, 420)] : []),
    ...(entry.ruledOut ? ['Ruled out:', quote(`${entry.ruledOut.reason || 'no reason given'} (${seen(entry.ruledOut.at)})`, 300)] : []),
    ...(facts.length ? ['Facts:', ...facts.map((f) => quote(`${f.label}: ${f.value}${f.from.length ? ` (${f.from.join('; ')})` : ''}`, full ? 600 : 320))] : []),
    ...(checks.length ? ['Checks:', ...checks.map((c) => quote(`${c.text}: ${c.state}${c.why ? ` (${c.why})` : ''}`, 300))] : []),
    ...(prices.length > 1 ? ['Price over time:', quote(prices.map((x) => `${seen(x.at)} ${String(x.value)}`).join(', '), 400)] : []),
    `Found ${seen(entry.createdAt)}${entry.lastSeenAt ? `, last seen ${seen(entry.lastSeenAt)}` : ''}${view?.notSeenLately ? ' (not seen in recent searches)' : ''}.`,
  ];
  return {
    content: [text([head, '', DATA_FENCE, ...body].join('\n'))],
    structuredContent: {
      view: 'option', ...(full ? { full: true } : {}), id, answer, title: clip(view?.name ?? entry.title, 160), link, status, ...(page ? { page: clip(page, 500) } : {}),
      ...(part ? { part: part.role } : {}),
      facts: facts.slice(0, full ? 16 : 6).map((f) => ({ label: clip(f.label, 30), value: clip(f.value, full ? 300 : 120) })),
      checks: checks.slice(0, full ? 12 : 4).map((c) => ({ text: clip(c.text, 120), state: c.state })),
    },
  };
}

export function registerAppTools(server: McpServer, opts: AppToolsOptions): { apply?: RegisteredTool; suggest?: RegisteredTool; picture: RegisteredTool; act?: RegisteredTool } {
  const base = (opts.dashboardUrl ?? 'http://127.0.0.1:3000').replace(/\/$/, '');
  // What each client was last sent in whole, by item: a look that finds the same again gets "still working", not the same view twice.
  const lastSent = new Map<string, string>();
  const sentBefore = (session: string | undefined, id: string, stamp: string | undefined): boolean => {
    const key = `${session ?? 'stdio'}:${id}`;
    if (stamp !== undefined && lastSent.get(key) === stamp) return true;
    lastSent.delete(key);
    if (stamp !== undefined) lastSent.set(key, stamp);
    if (lastSent.size > LAST_SENT_MAX) lastSent.delete(lastSent.keys().next().value!);
    return false;
  };
  // What each kind of step usually takes here, from past answers; read again every ten minutes.
  let ranges: { at: number; of: StepTimeRanges } | undefined;
  const stepRanges = (): StepTimeRanges => {
    if (!ranges || Date.now() - ranges.at > 10 * 60 * 1000) ranges = { at: Date.now(), of: stepTimeRanges(opts.notebooks.stepRunTimes()) };
    return ranges.of;
  };

  /** One page of answers or threads, and the text that says it (sua-find and sua-open). */
  const findPage = (a: { kind: 'answers' | 'inbox'; q?: string; tag?: string; needsMe?: boolean; cursor?: string }): { items: FoundItem[]; next?: string; text: string } | { error: string } => {
    const offset = Math.max(0, Number.parseInt(a.cursor ?? '0', 10) || 0);
    let items: FoundItem[];
    let more: boolean;
    if (a.kind === 'inbox') {
      if (!opts.inbox) return { error: 'The inbox is not available on this server.' };
      ({ items, more } = findInbox(opts.inbox, a.q, a.needsMe, offset));
    } else {
      const all = matchAnswers(opts.notebooks, a.q, a.tag);
      items = all.slice(offset, offset + PAGE).map((nb) => answerRow(nb, opts.notebooks));
      more = all.length > offset + PAGE;
      // Answers asked for from Claude that sua is still making lead the first page (they have no answer ID yet).
      if (!offset && !a.tag && opts.requests) {
        const words = (a.q ?? '').toLowerCase().split(/[^\p{L}\p{N}.]+/u).filter((w) => w.length > 1);
        const watched = opts.requests.watched();
        const pending = opts.requests.pendingAsks()
          .filter((r) => !words.length || words.every((w) => `${r.input.title ?? ''} ${r.input.ask ?? ''}`.toLowerCase().includes(w)))
          .map((r) => ({ id: itemId('request', r.id), title: clip(r.input.title || r.input.ask || '', 160), line: requestState(r, opts.notebooks, watched).status }));
        items = [...pending, ...items];
      }
    }
    const next = more ? String(offset + PAGE) : undefined;
    const one = items.length === 1;
    const what = a.kind === 'inbox' ? `inbox ${one ? 'thread' : 'threads'}${a.needsMe ? ' waiting on you' : ''}` : one ? 'answer' : 'answers';
    const head = items.length
      ? `${String(items.length)} ${what}${offset ? ` (from ${String(offset + 1)})` : ''}${next ? `; more with cursor "${next}"` : ''}. Pass an ID to sua-show to read one.`
      : `No ${a.kind === 'inbox' ? `inbox threads${a.needsMe ? ' waiting on you' : ''}` : 'answers'}${a.q ? ` matching "${a.q}"` : ''}${a.tag ? ` tagged "${a.tag}"` : ''}.`;
    const lines = items.map((i) => `${i.id} — ${i.sure ? `answered, ${i.sure}${i.completed ? ` · completed ${i.completed}` : ''}` : `${i.line}${i.completed ? ` (${i.completed})` : ''}`}${i.tags ? ` · tags: ${i.tags.join(', ')}` : ''}\n${quote(i.title, 160)}`);
    return { items, ...(next ? { next } : {}), text: [head, ...(items.length ? ['', DATA_FENCE, ...lines] : [])].join('\n') };
  };

  registerAppResource(server, 'sua panel', FULL_URI, { description: 'Your answers or inbox threads to page and search, with one in full beside them.' },
    async () => ({ contents: [{ uri: FULL_URI, mimeType: RESOURCE_MIME_TYPE, text: appPage('full') }] }));

  registerAppResource(server, 'sua card', CARD_URI, { description: 'An answer, an inbox thread, or a short list of them, as a card.' },
    async () => ({ contents: [{ uri: CARD_URI, mimeType: RESOURCE_MIME_TYPE, text: appPage('card') }] }));

  registerAppTool(server,
    'sua-find',
    {
      title: 'Find answers or inbox threads',
      description:
        'Find sua answers (questions sua researched into a checked answer) or inbox threads (what sua is waiting on you for), and get their IDs. ' +
        'Use it first, to answer "what\'s waiting on me?" (kind inbox, needsMe true) or to find the answer someone means by its words or tag (kind answers). ' +
        'For a broad request ("tell me about my answers"), call it once, then ask the user which one they want, naming them, with "all of them" as a choice (sua-open); don\'t go on to show each. ' +
        'Don\'t use it to read one item in full: pass its ID to sua-show. It returns at most 10 at a time; pass the returned cursor for more.',
      inputSchema: {
        kind: z.enum(['answers', 'inbox']).describe('answers or inbox.'),
        q: z.string().max(200).optional().describe('Words to look for in titles, questions and answers (answers) or thread text (inbox).'),
        tag: z.string().max(40).optional().describe('Answers only: just answers with this tag.'),
        needsMe: z.boolean().optional().describe('Inbox only: just the threads waiting on you.'),
        cursor: z.string().max(20).optional().describe('The cursor a previous sua-find returned, for the next page.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: { ui: { resourceUri: CARD_URI } },
    },
    async ({ kind, q, tag, needsMe, cursor }) => {
      const found = findPage({ kind, q, tag, needsMe, cursor });
      if ('error' in found) return fail(found.error);
      return {
        content: [text(found.text)],
        structuredContent: { view: 'list', kind, ...(needsMe && kind === 'inbox' ? { needsMe: true } : {}), ...(q ? { q: clip(q, 80) } : {}), ...(tag && kind === 'answers' ? { tag: clip(tag, 40) } : {}), items: found.items.map(({ tags: _t, ...row }) => row), ...(found.next ? { cursor: found.next } : {}) },
      };
    },
  );

  registerAppTool(server,
    'sua-open',
    {
      title: 'Open answers or inbox threads in the sua panel',
      description:
        'Open a larger sua panel on your answers or inbox threads: the whole list to page and search, and any item in full beside it. ' +
        'Use it when there are more than a few to look through, or the user asks to open, browse or see all of them, or to read one answer in full (pass its ID as focus). ' +
        'Don\'t use it to answer a quick question about one item: sua-show is enough.',
      inputSchema: {
        kind: z.enum(['answers', 'inbox']).describe('answers or inbox.'),
        q: z.string().max(200).optional().describe('Words to start the list with.'),
        tag: z.string().max(40).optional().describe('Answers only: start with just this tag.'),
        needsMe: z.boolean().optional().describe('Inbox only: start with just the threads waiting on you.'),
        focus: z.string().max(200).optional().describe('An ID from sua-find to open in full beside the list.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: { ui: { resourceUri: FULL_URI } },
    },
    async ({ kind, q, tag, needsMe, focus }) => {
      const found = findPage({ kind, q, tag, needsMe });
      if ('error' in found) return fail(found.error);
      const f = focus && parseItemId(focus) ? focus : undefined;
      return {
        content: [text(`Opened the sua panel on ${found.text.charAt(0).toLowerCase()}${found.text.slice(1)}`)],
        structuredContent: {
          view: 'panel', kind, ...(q ? { q: clip(q, 80) } : {}), ...(tag && kind === 'answers' ? { tag: clip(tag, 40) } : {}), ...(needsMe && kind === 'inbox' ? { needsMe: true } : {}), ...(f ? { focus: f } : {}),
          items: found.items.map(({ tags: _t, ...row }) => row), ...(found.next ? { cursor: found.next } : {}),
        },
      };
    },
  );

  registerAppTool(server,
    'sua-show',
    {
      title: 'Show one answer or inbox thread',
      description:
        'Show one sua answer or inbox thread by the ID sua-find gave (nb:… or in:…), one option an answer found by its op:… ID (a listing: its facts with sources, checks, link), or any of them by a link to its page in sua the user pasted. ' +
        'An answer that says "waiting on you" has not failed: it names why it stopped, the choices (such as Try again or Move on) and the thread they are in; show that thread or relay the user\'s reply, and don\'t keep waiting on the answer. ' +
        'For an answer: what it concluded, how sure it is and why, its key facts, its top findings, how many sources it rests on, and its pictures (pictures: true returns them as images). ' +
        'For a thread: what it asks of you, the actions sua proposes, and what the user can do about it from here (reply through you; running an action is their own press in sua). ' +
        'Use it to answer "what did that answer conclude?" or "what does this thread want?", for the one item the user picked or clearly meant. ' +
        'Don\'t call it for every item in a list: ask the user which one, or open them all with sua-open. Don\'t use it to search: use sua-find.',
      inputSchema: {
        id: z.string().max(600).describe('An ID from sua-find: nb:<id> or in:<id>; an option\'s op:<id> from an answer; or a link to an answer, option or thread page in sua.'),
        full: z.boolean().optional().describe('The whole of it, for the sua panel: every finding, what is still open, the question as asked, the latest from the thread. Default: the short version.'),
        format: z.enum(['handoff']).optional().describe('Answers only: "handoff" returns it as one packet to save in another tool as it is (a CRM, contacts app or notes): its status, a summary or background that stands alone, facts each with the pages behind them, what wasn\'t found, and every source. A person briefing comes as person-briefing/v1 (with role, identity and talking points); any other answer as answer/v1. Use it when the user wants to save or send a finished answer elsewhere: put background (or summary) in the note\'s body, sources in its sources, role in a title field. Leave it out to read the answer.'),
        wait: z.number().min(0).max(SHOW_WAIT_MAX).optional().describe(`For an answer still being made or researched (nb:… or rq:…), or a thread you just sent a reply to (in:…): wait up to this many seconds for news (the answer was made, a step finished, it was written; or sua answered the reply) before replying, instead of replying at once. Pass 45 after sua-ask and call again until it is written, telling the user what it has found so far each time. It replies at once when nothing more is coming. When nothing is new since your last look it says so in a line, with the time so far and about how long is left: pass that on in one line and don't retell what you already said.`),
        pictures: z.boolean().optional().describe(`Answers only: also return its pictures as images (its TL;DR picture, poster, illustrations; the first ${String(SHOW_PICTURES)}), to show the user. Use it when they ask to see the picture, poster, graphics or TL;DR. Default: just their titles.`),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: { ui: { resourceUri: CARD_URI } },
    },
    async ({ id: askedId, full, format, pictures: withPictures, wait }, extra) => {
      const session = (extra as { sessionId?: string } | undefined)?.sessionId;
      let id = askedId.trim();
      // A link to a page in sua, pasted: the ID of what that page shows.
      if (/^https?:\/\//i.test(id)) {
        const from = itemIdFromLink(id, base);
        if (!from) return fail(`"${clip(id, 120)}" isn't a link to an answer, one of its options, or an inbox thread in sua (${base}). Use sua-find to look it up.`);
        id = from;
      }
      let ref = parseItemId(id);
      if (!ref) return fail(`"${id}" isn't an ID sua-find gave. IDs start with nb: (answers), in: (inbox), rq: (an answer being made) or op: (one option of an answer).`);
      if (ref.kind === 'option') {
        const { notebookId, entryId } = optionParts(ref.id);
        const nb = opts.notebooks.get(notebookId);
        if (!nb) return fail(`No answer ${itemId('answer', notebookId)}. Use sua-find to look it up again.`);
        const entries = opts.notebooks.entries(nb.id, 1000);
        const entry = entries.find((e) => e.id === entryId);
        if (!entry) return fail(`No such option in ${itemId('answer', nb.id)}. Call sua-show ${itemId('answer', nb.id)} for the ones it has.`);
        // A note or a decision has no page of its own: its answer is where it is.
        if (entry.kind !== 'option') return { content: [text([`That is a ${entry.kind} in ${itemId('answer', nb.id)}, not an option. Call sua-show ${itemId('answer', nb.id)} for the answer it belongs to.`, '', DATA_FENCE, quote(entry.title, 300)].join('\n'))] };
        return showOption(nb, entries, entry, base, !!full);
      }
      if (wait) await waitForNews(ref, opts, wait, (extra as { signal?: AbortSignal } | undefined)?.signal);
      // What an asked-for answer became, when followed with wait: the answer itself, so no second call is needed to read it.
      let madeFrom = '';
      if (ref.kind === 'request') {
        const req = opts.requests?.get(ref.id);
        if (!req || !opts.requests) return fail(`No asked-for answer ${id}.`);
        if (req.input.group) return showGroup(req, { notebooks: opts.notebooks, requests: opts.requests, base });
        if (!(wait && req.notebookId && !req.cancel && opts.notebooks.get(req.notebookId))) {
          // Not made yet and nothing new since the last look: say so, with how long it's been.
          const again = sentBefore(session, id, waitStamp(ref, opts)) && !!wait && !req.notebookId && !full && !format;
          return showRequest(req, { notebooks: opts.notebooks, requests: opts.requests, base }, again);
        }
        madeFrom = req.input.refresh ? `${id} is the refresh of ${itemId('answer', req.notebookId)}. ` : `Asked ${id} was made as ${itemId('answer', req.notebookId)}. `;
        ref = { kind: 'answer', id: req.notebookId };
        id = itemId('answer', req.notebookId);
      }
      if (ref.kind === 'answer') {
        const nb = opts.notebooks.get(ref.id);
        if (!nb) return fail(`No answer ${id}. Use sua-find to look it up again.`);
        const entries = opts.notebooks.entries(nb.id, 1000);
        // As one packet another tool saves as it is (ADR-0116).
        if (format === 'handoff') {
          // Refreshed (and the refresh is over): the packet says what that refresh changed.
          const lastRefresh = opts.requests?.forNotebook(nb.id);
          const packet = notebookHandoff(nb, entries, lastRefresh?.input.refresh && lastRefresh.phase === 'ready' && !refreshUnderWay(nb, opts) ? { refreshedAt: lastRefresh.createdAt } : {});
          const what = packet.schema === 'person-briefing/v1' ? 'person briefing' : 'answer';
          const review = packet.needs_review?.length ? ` ${String(packet.needs_review.length)} done-${packet.needs_review.length === 1 ? 'when is' : 'whens are'} the user's to tick (needs_review): the research is complete without ${packet.needs_review.length === 1 ? 'it' : 'them'}.` : '';
          const note = packet.status === 'draft' ? ` It's a draft: ${(packet.unmet ?? []).map((u) => `"${u.criterion}" (${u.why})`).join('; ') || 'its work is still running'}.${review}` : review ? review : packet.status === 'failed' ? ' Nothing was written, so there is nothing to save yet.' : '';
          return {
            content: [text([`Handoff packet (${packet.schema}) for ${id}: ${packet.status.replace(/_/g, ' ')}.${note} Save ${packet.schema === 'person-briefing/v1' ? 'background' : 'summary'} as the note's body and sources as its sources${packet.schema === 'person-briefing/v1' ? ', role as a title' : ''}, as they are.`, '', DATA_FENCE, JSON.stringify(packet, null, 2)].join('\n'))],
            structuredContent: { view: 'handoff', id, what, title: clip(nb.title, 160), link: `${base}/notebooks/${encodeURIComponent(nb.id)}`, packet },
          };
        }
        // Where it is: its done-whens (met by the work, or why not), its status, and while it runs, how far along.
        const report = criteriaReport(nb, entries);
        // Not met by the work, apart from the ones sua can't check itself (the user's to tick: not a sign it's unfinished).
        const unmet = report.filter((c) => !c.met && c.checkable !== false);
        const yours = report.filter((c) => !c.met && c.checkable === false);
        const state0 = answerStatus({ ...nb, criteria: report.map((c) => ({ text: c.text, met: c.met })) });
        const steps = nb.steps ?? [];
        // Waiting on a choice: why, the choices, and the thread they are in (the answer's own status can't see a card left in its thread).
        const waiting = !notebookWritten(nb) ? waitingOf(nb, opts.inbox) : undefined;
        // Written: the same words its handoff packet uses, and what it looked for and didn't find.
        const final = notebookWritten(nb) ? finalStatus(nb, entries) : undefined;
        const state = waiting ? 'waiting on you' : final?.status ?? state0;
        const notFound = final?.gaps ?? [];
        const busy = state === 'researching' || state === 'waiting on you';
        const current = steps.find((st) => st.status === 'running') ?? steps.find((st) => st.status === 'todo');
        const doneSteps = steps.filter((st) => st.status === 'done' || st.status === 'met').length;
        const lastAt = Math.max(Date.parse(nb.updatedAt), ...steps.map((st) => Date.parse(st.doneAt ?? '')).filter(Number.isFinite), ...entries.slice(-50).map((e) => Date.parse(e.createdAt)).filter(Number.isFinite));
        const when = (ms: number) => new Date(ms).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
        // Still coming on its own (a step runs or is about to): how long it's been, and about how long is left.
        const refreshing = notebookWritten(nb) ? refreshUnderWay(nb, opts) : undefined;
        const stamp = !notebookWritten(nb) || refreshing ? waitStamp(ref, opts) : undefined;
        // Being refreshed in place: what's below is from before, and what's new is said when it finishes.
        const refreshNote = refreshing ? `It is being refreshed in place (${refreshing.running ? 'a step is running' : 'its next step is about to start'}; ${String(refreshing.done)} done so far, ${spanWords(Date.now() - refreshing.since)} in). What's below is from before the refresh. Call sua-show ${id} again with wait: 45 until it finishes; then "Changed in the last refresh" says what's new. ` : '';
        const timing = stamp !== undefined ? answerTiming(nb, opts.notebooks.passes(nb.id, 60), stepRanges(), Date.now(), opts.requests?.forNotebook(nb.id)?.createdAt) : undefined;
        const timed = timing ? { startedAt: timing.startedAt, elapsedMs: timing.elapsedMs, ...(timing.step ? { stepElapsedMs: timing.step.elapsedMs, ...(timing.step.over ? { over: true } : {}) } : {}), ...(timing.left ? { left: timing.left } : {}) } : {};
        const progress = busy && steps.length ? { step: current?.title ?? '', done: doneSteps, total: steps.length, lastActivity: new Date(lastAt).toISOString(), ...timed } : undefined;
        // Followed with wait, and nothing new since this client last looked (no step news, nothing more found): a short "still working" with the time, not the same view again.
        if (sentBefore(session, id, stamp === undefined ? undefined : `${stamp}:${String(entries.length)}`) && !!wait && !full && !withPictures) {
          const link = `${base}/notebooks/${encodeURIComponent(nb.id)}`;
          // A refresh counts from when it began, not from the answer's first run.
          const words = refreshing ? `${spanWords(Date.now() - refreshing.since)} so far; ${String(refreshing.done)} of its steps done again.` : timing ? timingWords(timing, steps.length) : '';
          return {
            content: [text(`${madeFrom}Answer ${id} is still ${refreshing ? 'being refreshed' : state === 'researching' ? 'being researched' : 'starting'}: nothing new since the last look. ${words} Tell the user it's still working in one line, with the time; don't repeat what you already told them. Then call sua-show ${id} again with wait: 45 (without wait, it gives the whole view again). Open it: ${link}`)],
            structuredContent: {
              view: 'working', id, title: clip(nb.title, 160), link, status: state,
              steps: steps.map((st) => ({ title: clip(st.title, 60), state: st.status === 'running' ? 'running' : st.status === 'done' || st.status === 'met' ? 'done' : st.status === 'stuck' ? 'stopped' : st.kind === 'decide' || st.kind === 'narrow' ? 'yours' : 'todo' })),
              ...(refreshing ? { timing: { startedAt: new Date(refreshing.since).toISOString(), elapsedMs: Date.now() - refreshing.since } } : timing ? { timing: { ...timed, ...(timing.step ? { step: timing.step.index + 1, usual: timing.step.usual } : {}) } } : {}),
            },
          };
        }
        // Written as something other than an answer (a meeting's talking points, a plan): shown as it is, a draft while a done-when is unmet.
        const points = !nb.answer?.text ? (nb.briefing?.points ?? []) : [];
        const r = notebookReadoutJson(nb, entries, 'written');
        const sure = sureness(nb, opts.notebooks);
        const sources = answerSourceCount(nb, entries);
        const findings = r.answer?.findings.slice(0, 3) ?? [];
        // Its key facts: what it found about who or what it's on (a company's site, size, founding…), and who it competes with.
        const about = notebookReadoutJson(nb, entries, 'about').about;
        const ones = [about?.company, about?.person].filter((x): x is NonNullable<typeof x> => !!x);
        // The ones people look for first lead (the card has room for six); the rest follow as found.
        const facts = ones.flatMap((o) => o.facts.map((f) => ({ label: f.label, value: f.value })))
          .map((f, i) => ({ f, rank: FIRST_FACTS.indexOf(f.label.toLowerCase()) >= 0 ? FIRST_FACTS.indexOf(f.label.toLowerCase()) : FIRST_FACTS.length + i }))
          .sort((a, b) => a.rank - b.rank).map((x) => x.f);
        const rivals = ones.flatMap((o) => o.competitors.map((c) => c.name));
        const factSources = new Map([...(nb.about?.company?.facts ?? []), ...(nb.about?.person?.facts ?? [])].map((f) => [`${f.label}\u0000${readableFactValue(f.key, f.value, f.quote)}`, aboutFactSources(nb, f)]));
        const sourcesOf = (f: { label: string; value: string }) => factSources.get(`${f.label}\u0000${f.value}`) ?? [];
        // Its pictures: the TL;DR picture first (or the poster that is it), then the others filed with it, newest first.
        const pics = answerPictures(opts.notebooks, nb);
        const picLabel = (p: (typeof pics)[number]) => `${p.kind === 'tldr' ? 'TL;DR picture' : p.title}${p.kind === 'tldr' ? ` (drawn ${day(Date.parse(p.at))})` : ''}${p.stale ? ' (drawn before the answer was rewritten)' : ''}`;
        const images: Array<{ type: 'image'; data: string; mimeType: string }> = [];
        if (withPictures) {
          let total = 0;
          for (const p of pics) {
            if (images.length >= SHOW_PICTURES) break;
            if (p.bytes > PICTURE_MAX_BYTES || total + p.bytes > PICTURES_MAX_BYTES) continue;
            const img = answerPictureBytes(opts.notebooks, nb.id, p.id);
            if (!img) continue;
            total += img.bytes.length;
            images.push({ type: 'image', data: Buffer.from(img.bytes).toString('base64'), mimeType: img.contentType });
          }
        }
        const link = `${base}/notebooks/${encodeURIComponent(nb.id)}`;
        const tags = notebookTags(nb);
        // Still coming on its own (a step runs or is about to): worth following.
        const coming = stamp !== undefined;
        const waitStep = waiting?.step ? steps.findIndex((st) => st.id === waiting.step!.id) : -1;
        const waitingHead = waiting ? `${waitStep >= 0 ? `It stopped at step ${String(waitStep + 1)} of ${String(steps.length)}, "${clip(waiting.step!.title, 80)}". ` : ''}${clip(waiting.reason, 320)}${waiting.options.length ? ` The choices: ${waiting.options.map((o) => `${o.label} (${clip(o.what, 160)})`).join('; ')}.` : ''}` : '';
        const head = nb.answer?.text
          ? `Answer ${id}: ${sure!.word}${sure!.why.length ? ` (${sure!.why.join('; ')})` : ''}. Rests on ${String(sources)} ${sources === 1 ? 'source' : 'sources'}. ${String(r.answer!.findings.length)} findings, top ${String(findings.length)} below. Open it: ${link}`
          : notebookWritten(nb)
            ? `Answer ${id}: ${state}${unmet.length ? ` (${String(unmet.length)} of ${String(report.length)} done-whens not met, below)` : ''}${notFound.length && !unmet.length ? ` (${String(notFound.length)} ${notFound.length === 1 ? 'thing' : 'things'} looked for and not found, below)` : ''}${yours.length ? ` (its research is complete; ${String(yours.length)} done-${yours.length === 1 ? 'when is' : 'whens are'} the user's to tick, below)` : ''}. Written as ${points.length ? `${String(points.length)} talking points` : nb.plan?.items.length ? 'a plan' : 'a decision'}, below. Open it: ${link}`
            : waiting
              ? `Answer ${id} isn't written yet: waiting on the user (it has not failed). ${waitingHead}${waiting.threadId && !waiting.onPage ? ` The choice is in thread ${itemId('inbox', waiting.threadId)}: call sua-show ${itemId('inbox', waiting.threadId)} to show its card, where the user presses the one they want (you can't press it), or send what they say with sua-reply.` : ` They go on from the answer in sua (the link)${waiting.threadId ? `, or tell sua what to do instead: send their words with sua-reply to ${itemId('inbox', waiting.threadId)}` : ''}.`} Nothing more comes until they choose, so calling again with wait won't bring news. Tell them what it has so far (below), why it stopped, and the choices. Open it: ${link}`
              : `Answer ${id} isn't written yet: ${state === 'failed' ? 'it ended with nothing written (failed)' : state}${progress ? ` (step ${String(Math.min(progress.done + 1, progress.total))} of ${String(progress.total)}: ${progress.step}; last activity ${when(lastAt)})` : ''}.${timing ? ` ${spanWords(timing.elapsedMs)} so far${timing.left ? `; ${leftWords(timing.left)} left (an estimate from past answers here)` : timing.step?.over ? '; this step is taking longer than usual' : ''}.` : ''}${coming ? ` Tell the user what it has so far (below), then call sua-show ${id} again with wait: 45 for the next news.` : ''} Open it: ${link}`;
        // Not written yet: what its steps have got so far, and the pages found, so there's something to tell before the answer.
        const stepLines = !notebookWritten(nb) && busy ? steps.map((st, i) => `${String(i + 1)}. ${st.title}: ${st.status === 'running' ? 'running' : st.status === 'todo' ? 'to do' : st.status === 'stuck' ? 'stopped short' : 'done'}${st.note ? ` (${st.note})` : ''}${st.status === 'todo' && st.blocked ? ` (can't start: ${st.blocked})` : ''}`) : [];
        const soFar = !notebookWritten(nb) ? entries.filter((e) => (e.kind === 'option' || e.kind === 'evidence') && !e.ruledOut).slice(-SO_FAR) : [];
        const soFarLine = (e: NotebookEntry) => { const page = /^https?:\/\//i.test(e.fingerprint ?? '') ? e.fingerprint : undefined; return `${e.title}${page ? ` (${page})` : ''}${e.kind === 'option' ? ` [${optionId(nb.id, e.id)}]` : ''}${e.body.trim() ? `: ${e.body}` : ''}`; };
        // Limits the ask left out and sua assumed, and a recommendation's picks with what isn't confirmed about each.
        const assumed = nb.params.filter((x) => /^assumed:/i.test(x)).map((x) => x.replace(/^assumed:\s*/i, ''));
        const pick = nb.answer?.pick;
        const pickOne = (label: string, o: { id?: string; name: string; why: string; unverified?: string[] }) => `${label}: ${o.name}${o.id && entries.some((e) => e.id === o.id) ? ` [${optionId(nb.id, o.id)}]` : ''}${o.why ? `. ${o.why}` : ''}${o.unverified?.length ? ` Not confirmed: ${o.unverified.join('; ')}.` : ''}`;
        const pickLines = pick ? [
          ...(pick.buy ? [pickOne('Buy', pick.buy)] : ['Buy: none recommended']),
          ...(pick.runnerUp ? [pickOne('Runner-up', pick.runnerUp)] : []),
          ...(pick.skip ?? []).map((o) => pickOne('Skip', o)),
          `How sure: the recommendation is ${nb.answer!.confidence}${pick.capped ? ` (${pick.capped})` : ''}; the facts are ${pick.facts?.confidence ?? 'not rated'}${pick.facts?.basis ? ` (${pick.facts.basis})` : ''}. Say both, separately.`,
        ] : [];
        // What its last update in place changed, as sua said it in the answer's conversation ("What's new since…").
        const updated = notebookWritten(nb) && opts.inbox && nb.conversationId && opts.inbox.get(nb.conversationId)
          ? [...opts.inbox.listResponses(nb.conversationId)].reverse().find((x) => x.role !== 'user' && x.role !== 'action' && /^Updated \*\*/.test(x.body)) : undefined;
        // The same as data: each fact its last refresh added or changed, with what it said before, rewordings apart.
        const refreshReq = notebookWritten(nb) ? opts.requests?.forNotebook(nb.id) : undefined;
        const changes = refreshReq?.input.refresh && refreshReq.phase === 'ready' && !refreshUnderWay(nb, opts) ? factChangesSince(nb, refreshReq.createdAt) : undefined;
        const changeLine = (f: NonNullable<typeof changes>['facts'][number]) => `${f.change === 'new' ? 'New' : f.change === 'reworded' ? 'Reworded (says the same)' : 'Changed'}: ${f.about === 'company' ? 'their company\'s ' : ''}${f.label}${f.old ? `, "${clip(f.old, 140)}" → "${clip(f.new, 140)}"` : `, "${clip(f.new, 180)}"`}`;
        const body = [
          `Title:`, quote(nb.title, 200),
          ...(nb.asked ? ['Asked:', quote(nb.asked, 400)] : []),
          ...(assumed.length ? ['Assumed (the user didn\'t say these; tell them, so a wrong one is corrected):', ...assumed.map((x) => quote(x, 120))] : []),
          ...(updated ? [`Changed in the last refresh (${day(Number(updated.createdAt))}; tell the user this when they asked for a refresh):`, ...updated.body.replace(/\*\*/g, '').split(/\n+/).map((l) => l.replace(/^- /, '').trim()).filter(Boolean).slice(0, 8).map((l) => quote(l, 400))] : []),
          ...(changes && (changes.facts.length || changes.other_companies_added.length) ? [`Facts its last refresh changed (${String(changes.facts.filter((f) => f.change === 'changed').length)} changed, ${String(changes.facts.filter((f) => f.change === 'new').length)} new, ${String(changes.facts.filter((f) => f.change === 'reworded').length)} only reworded; the same as data in structuredContent.refresh):`, ...changes.facts.slice(0, 12).map((f) => quote(changeLine(f), 420)), ...(changes.other_companies_added.length ? [quote(`Other companies added: ${changes.other_companies_added.join(', ')}`, 300)] : [])] : []),
          ...(nb.answer?.text ? ['Answer:', quote(nb.answer.text, 900)] : []),
          ...(pickLines.length ? ['Recommendation (lead with this):', ...pickLines.map((l) => quote(l, 420))] : []),
          ...(points.length ? ['Talking points:', ...points.slice(0, 6).map((pt) => quote(`${pt.text}${pt.why ? ` (why: ${pt.why})` : ''}`, 360))] : []),
          ...(!nb.answer?.text && nb.plan?.items.length ? ['Plan:', quote(nb.plan.summary, 400), ...nb.plan.items.slice(0, 8).map((it) => quote(`${it.when}: ${it.title}`, 200))] : []),
          ...(!nb.answer?.text && !points.length && !nb.plan?.items.length && nb.status === 'decided' ? ['Decided:', ...[...new Set(entries.filter((e) => e.kind === 'option' && e.chosenAt).map((e) => e.title))].slice(0, 8).map((t) => quote(`Chose ${t}`, 240)), ...(nb.decision && !/^chose\b/i.test(nb.decision.trim()) ? [quote(nb.decision, 400)] : [])] : []),
          ...(waiting ? ['Waiting on the user:', quote(waiting.reason, 400), ...waiting.options.map((o) => quote(`${o.label}: ${o.what}`, 300))] : []),
          ...(stepLines.length ? ['Steps:', ...stepLines.map((l) => quote(l, 200))] : []),
          ...(soFar.length ? [`Found so far (the latest ${String(soFar.length)}; not checked yet; sua-show an op: ID for one's page):`, ...soFar.map((e) => quote(soFarLine(e), 320))] : []),
          ...(notFound.length && !nb.answer?.text ? ['Looked for, not found:', ...notFound.map((g) => quote(g.replace(/: looked for, not found$/, ''), 200))] : []),
          ...(unmet.length && (notebookWritten(nb) || !busy) ? ['Not met yet:', ...unmet.map((c) => quote(`${c.text}: ${c.why ?? 'not met yet'}`, 300))] : []),
          ...(yours.length && (notebookWritten(nb) || !busy) ? ['The user\'s to tick (sua can\'t check these itself; they don\'t hold the answer up):', ...yours.map((c) => quote(c.text, 300))] : []),
          ...(facts.length ? ['Key facts:', ...facts.slice(0, 10).map((f) => quote(`${f.label}: ${f.value}${full ? (sourcesOf(f).length ? ` (${sourcesOf(f).join(', ')})` : ' (no page for it)') : ''}`, full ? 600 : 240))] : []),
          ...(rivals.length ? ['Competes with:', quote(rivals.slice(0, 8).join(', '), 240)] : []),
          ...(findings.length ? ['Top findings:', ...findings.map((f) => quote(f, 300))] : []),
          ...(r.answer?.open.length ? ['Still open:', ...r.answer.open.slice(0, 3).map((o) => quote(o, 240))] : []),
          ...(tags.length ? [`Tags: ${tags.join(', ')}`] : []),
          ...(pics.length ? [`Pictures (${String(pics.length)}${withPictures ? `, the first ${String(images.length)} below as images` : '; pass pictures: true to see them'}):`, ...pics.slice(0, 10).map((p) => quote(picLabel(p), 200))] : []),
        ];
        const picRows = (n: number) => pics.slice(0, n).map((p) => ({ id: p.id, kind: p.kind, title: clip(picLabel(p), 120), ...(p.stale ? { stale: true } : {}) }));
        return {
          content: [text([`${madeFrom}${refreshNote}${head}`, '', DATA_FENCE, ...body].join('\n')), ...images],
          // What the card draws, clipped; the whole is in sua (Open in sua) and in the text above.
          // `full` (the panel): every finding, what's open, the question, the tags; still clipped, never unbounded.
          structuredContent: full ? {
            view: 'answer', full: true, id, title: clip(nb.title, 200), link, ...(nb.answer?.text ? {} : { status: state }), ...(nb.asked ? { asked: clip(nb.asked, 600) } : {}), tags: tags.slice(0, 16),
            ...(waiting ? { waiting: { ...(waiting.step ? { step: clip(waiting.step.title, 80) } : {}), reason: clip(waiting.reason, 300), ...(waiting.threadId ? { thread: itemId('inbox', waiting.threadId) } : {}), options: waiting.options.slice(0, 4).map((o) => ({ label: clip(o.label, 40), what: clip(o.what, 200) })) } } : {}), ...(progress ? { progress } : {}), ...(unmet.length ? { unmet: unmet.map((c) => ({ text: clip(c.text, 200), why: clip(c.why ?? '', 200) })) } : {}), ...(yours.length ? { review: yours.map((c) => clip(c.text, 200)) } : {}),
            ...(points.length ? { points: points.slice(0, 8).map((pt) => clip(pt.text, 300)) } : {}),
            ...(facts.length ? { facts: facts.slice(0, 16).map((f) => ({ label: clip(f.label, 40), value: clip(f.value, 300), sources: sourcesOf(f).slice(0, 3) })) } : {}), ...(rivals.length ? { rivals: rivals.slice(0, 12).map((x) => clip(x, 60)) } : {}),
            ...(pics.length ? { pictures: picRows(12) } : {}),
            ...(changes ? { refresh: changes } : {}),
            ...(nb.answer?.text ? { answer: clip(nb.answer.text, 2000), sure: sure!.word, why: sure!.why.slice(0, 5).map((w) => clip(w, 200)), findings: r.answer!.findings.slice(0, 20).map((f) => clip(f, 400)), findingCount: r.answer!.findings.length, open: r.answer!.open.slice(0, 10).map((o) => clip(o, 300)), sources } : {}),
          } : {
            view: 'answer', id, title: clip(nb.title, 160), link, ...(nb.answer?.text ? {} : { status: state }),
            ...(waiting ? { waiting: { ...(waiting.step ? { step: clip(waiting.step.title, 80) } : {}), reason: clip(waiting.reason, 300), ...(waiting.threadId ? { thread: itemId('inbox', waiting.threadId) } : {}), options: waiting.options.slice(0, 4).map((o) => ({ label: clip(o.label, 40), what: clip(o.what, 200) })) } } : {}), ...(progress ? { progress } : {}), ...(unmet.length ? { unmet: unmet.slice(0, 3).map((c) => ({ text: clip(c.text, 120), why: clip(c.why ?? '', 120) })) } : {}), ...(yours.length ? { review: yours.slice(0, 3).map((c) => clip(c.text, 120)) } : {}),
            ...(points.length ? { points: points.slice(0, 3).map((pt) => clip(pt.text, 160)) } : {}),
            ...(facts.length ? { facts: facts.slice(0, 6).map((f) => ({ label: clip(f.label, 30), value: clip(f.value, 120) })) } : {}), ...(rivals.length ? { rivals: rivals.slice(0, 5).map((x) => clip(x, 40)) } : {}),
            ...(pics.length ? { pictures: picRows(4) } : {}),
            ...(changes ? { refresh: { since: changes.since, facts: changes.facts.slice(0, 12), other_companies_added: changes.other_companies_added } } : {}),
            ...(nb.answer?.text ? { answer: clip(nb.answer.text, 400), sure: sure!.word, why: sure!.why.map((w) => clip(w, 120)), findings: findings.map((f) => clip(f, 160)), findingCount: r.answer!.findings.length, sources } : {}),
          },
        };
      }
      if (!opts.inbox) return fail('The inbox is not available on this server.');
      const m = opts.inbox.get(ref.id);
      if (!m) return fail(`No inbox thread ${id}. Use sua-find to look it up again.`);
      const responses = opts.inbox.listResponses(m.id);
      const proposed = responses.flatMap((r) => {
        if (!r.metaJson) return [];
        try {
          const meta = JSON.parse(r.metaJson) as { kind?: string; status?: string; ctaLabel?: string; rationale?: string; effect?: string };
          return meta.kind === 'action' && meta.status === 'proposed' ? [{ rid: r.id, label: meta.ctaLabel ?? 'Run', why: meta.rationale ?? r.body, writes: meta.effect === 'write' }] : [];
        } catch { return []; }
      });
      const said = responses.filter((r) => r.role !== 'action').slice(-2).map((r) => r.body);
      const link = `${base}/inbox/${encodeURIComponent(m.id)}`;
      const head = `Thread ${id}: ${inboxLine(m)}. ${proposed.length ? `sua proposes ${String(proposed.length)} ${proposed.length === 1 ? 'action' : 'actions'}, waiting for the user's press.` : 'No actions proposed.'} Open it: ${link}`;
      // What the person can do about it from where they are, said outright: left to guess, Claude offered a browser.
      const canReply = !!opts.batches;
      // The card's own Run and Skip (and its reply box): only where the card's press can be served.
      const canPress = !!opts.batches && !!opts.withApply;
      const can = [
        'What the user can do from here (tell them these, and nothing else as a way in):',
        ...(canReply ? [`- Reply to sua in their own words (you send it with sua-reply): answer what it asks, ask it something ("what would this change?"), or say what to do instead ("skip that and run it again"). sua answers in the thread, usually within a minute, and you read it back with sua-show ${id} wait: 45.`] : []),
        ...(proposed.length ? [
          `- Run or skip ${proposed.length === 1 ? 'the proposed action' : 'a proposed action'}: that is their own press${canPress ? `, on the card shown with this (its Run and Skip buttons, if their app drew the card) or in sua at ${link}` : ` in sua, at ${link}`}. You can't press it.${canReply ? ' A reply saying "go ahead" doesn\'t press it either: sua answers, and runs it only if it is something their settings let sua run on its own; otherwise it puts the action back for their press.' : ''}`,
          ...(canReply ? ['- A reply sets aside the actions waiting now; sua proposes again whatever is still needed.'] : []),
        ] : []),
        ...(!canReply && !proposed.length ? [`- Open it in sua: ${link}`] : []),
      ];
      const body = [
        'Title:', quote(m.title, 200),
        ...(m.body.trim() ? ['Says:', quote(m.body, 600)] : []),
        ...(said.length ? ['Latest:', ...said.map((s) => quote(s, 500))] : []),
        ...(proposed.length ? ['Proposed:', ...proposed.map((p) => quote(`${p.label}${p.writes ? ' (changes something)' : ''}: ${p.why}`, 300))] : []),
      ];
      return {
        content: [text([head, '', ...can, '', DATA_FENCE, ...body].join('\n'))],
        structuredContent: {
          view: 'thread', ...(full ? { full: true } : {}), id, title: clip(m.title, 160), waiting: m.status === 'awaiting_user', priority: m.priority, link,
          says: clip(m.body.trim() || said[said.length - 1] || '', full ? 1500 : 400),
          ...(full ? { latest: said.map((x) => clip(x, 800)) } : {}),
          proposed: proposed.slice(0, full ? 6 : 2).map((p) => ({ label: clip(p.label, 40), why: clip(p.why, full ? 400 : 200), ...(canPress ? { rid: p.rid, ...(p.writes ? { writes: true } : {}) } : {}) })),
          ...(canPress ? { act: true } : {}), ...(canReply ? { reply: true } : {}),
        },
      };
    },
  );

  // The card's way to draw a picture sua-show listed: one image, by the answer's ID and the picture's. Only the card calls it.
  const picture = registerAppTool(server,
    'sua-app-picture',
    {
      title: 'One picture of an answer',
      description: 'One of an answer\'s pictures as an image, by the answer\'s ID and the picture ID sua-show listed. Only the card calls it.',
      inputSchema: { id: z.string().max(200), picture: z.string().max(200) },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: { ui: { resourceUri: CARD_URI, visibility: ['app'] } },
    },
    async ({ id, picture }) => {
      const ref = parseItemId(id);
      const img = ref?.kind === 'answer' ? answerPictureBytes(opts.notebooks, ref.id, picture) : undefined;
      if (!img) return fail('That picture is gone.');
      if (img.bytes.length > PICTURE_MAX_BYTES) return fail('That picture is too big to show here. Open it in sua.');
      return { content: [{ type: 'image' as const, data: Buffer.from(img.bytes).toString('base64'), mimeType: img.contentType }] };
    },
  );

  if (opts.batches && opts.requests) registerAskTool(server, { notebooks: opts.notebooks, batches: opts.batches, requests: opts.requests, base, ...(opts.questionBudgetUsd ? { questionBudgetUsd: opts.questionBudgetUsd } : {}), ...(opts.allowAsk ? { allow: opts.allowAsk } : {}) });
  if (opts.batches && opts.inbox) registerReplyTool(server, { inbox: opts.inbox, batches: opts.batches, base, ...(opts.requests ? { requests: opts.requests } : {}), ...(opts.allowReply ? { allow: opts.allowReply } : {}) });
  // The card's Run and Skip on what a thread proposes: served only where Apply is (a client that draws the card).
  const act = opts.batches && opts.inbox && opts.withApply ? registerActTool(server, { inbox: opts.inbox, batches: opts.batches, ...(opts.requests ? { requests: opts.requests } : {}) }) : undefined;
  const changes = opts.batches ? registerAppChangeTools(server, { notebooks: opts.notebooks, batches: opts.batches, ...(opts.requests ? { requests: opts.requests } : {}), ...(opts.withApply ? { withApply: true } : {}) }) : {};
  return { ...changes, picture, ...(act ? { act } : {}) };
}
