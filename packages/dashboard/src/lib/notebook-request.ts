/**
 * Notebooks asked for from elsewhere (the MCP server's notebook-create tool,
 * docs/notebooks.md § Notebooks from elsewhere). The MCP server only queues
 * the request (core NotebookRequestStore); the dashboard claims it and makes
 * it the way New notebook would: from a template (startNotebookFrom), or by
 * drafting the ask and starting from the draft. With `start`, its first step
 * starts too. The same queue-and-claim shape as board builds.
 */
import { MAX_USER_TAGS, NotebookRequestStore, NotebookStore, askMadeOf, askUndoBlocked, cleanTag, validateScheduleInterval, type Notebook, type NotebookRequest } from '@some-useful-agents/core';
import { inBackground } from './background.js';
import type { getContext } from '../context.js';
import { createNotebookFrom, type NewNotebookSetup } from './notebook-create.js';
import { briefOnFromDraft, discardDraft, draftSteps, readDraft, searchAgents, startNotebookDraft, type NotebookDraft } from './notebook-draft.js';
import { asksForTheConversation, CARRY_LABEL, conversationCarry, type Carried } from './notebook-carry.js';
import { startGivenRead } from './notebook-given-read.js';
import { withPageRead } from './notebook-site-read.js';
import { fileNamedPages, namedPageGiven, namedPages, namedPagesContext, readNamedPages, type NamedPage } from './notebook-named-page.js';
import { startNotebookStep, stopNotebookStep, updateSteps } from './notebook-steps.js';
import { actOnStep } from './notebook-step-queue.js';
import { startNotebookFrom } from '../routes/inbox-engine.js';
import { publishInboxChanged, publishInboxEvent } from '../routes/inbox-shared.js';
import { AWAITS_GREETING } from './notebook-chat.js';

type Ctx = ReturnType<typeof getContext>;

const requestsOf = (ctx: Ctx) => new NotebookRequestStore(ctx.runStore.databaseHandle());

/** How long to wait for sua to draft an ask (the drafter's own limit is shorter). */
const DRAFT_WAIT_MS = 10 * 60 * 1000;

/** A title from what was asked: its first sentence, kept short. */
function titleFrom(text: string): string {
  const first = text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s/)[0] ?? '';
  return first.length <= 60 ? first.replace(/[.!?]$/, '') : `${first.slice(0, 57).replace(/\s+\S*$/, '')}…`;
}

/**
 * A notebook's setup from a ready draft, as New notebook's form would post
 * it untouched: its steps, what it notes, stages and checks (so setup is
 * skipped), who it's a briefing on, and what it needs from you (still to give).
 */
export function setupFromDraft(ctx: Ctx, text: string, draft: NotebookDraft, title?: string): NewNotebookSetup {
  const known = new Set(searchAgents(ctx).map((a) => a.id));
  let cadence = draft.cadence?.trim() ?? '';
  if (cadence) { try { validateScheduleInterval(cadence, {}); } catch { cadence = ''; } }
  const { steps } = draftSteps(draft.steps, known);
  const briefOn = briefOnFromDraft(text, draft);
  const needs = (draft.needs ?? []).map((n) => ({ ...n, text: '' }));
  return {
    title: title?.trim() || draft.title?.trim() || titleFrom(draft.statement || text),
    statement: draft.statement,
    params: draft.params,
    criteria: draft.criteria,
    pipeline: draft.pipeline.filter((id) => known.has(id)),
    cadence,
    asked: text,
    ...(briefOn ? { briefOn } : {}),
    ...(needs.length ? { given: needs } : {}),
    ...(draft.parts?.length ? { parts: draft.parts } : {}),
    ...(steps ? { steps } : {}),
    ...(draft.meeting ? { meeting: draft.meeting } : {}),
    ...(draft.fields.length ? { fields: draft.fields, stages: draft.stages, checks: draft.checks } : {}),
  };
}

const pause = (ms: number) => new Promise<void>((r) => { const t = setTimeout(r, ms); t.unref?.(); });

/** A setup with the pages its ask named, as given inputs sua reads first. */
export function withNamedPages(setup: NewNotebookSetup, pages: readonly NamedPage[]): NewNotebookSetup {
  if (!pages.length) return setup;
  return { ...setup, given: [...(Array.isArray(setup.given) ? setup.given : []), ...pages.map(namedPageGiven)] };
}

/**
 * sua reads what it was given before any step runs (its steps wait for the
 * reading). With `start`, the first step starts once the last reading is
 * done: the greeting, said while sua was still reading, couldn't start it.
 */
function readGivenFirst(ctx: Ctx, nb: Notebook, opts: { start?: boolean } = {}): void {
  const unread = (nb.given ?? []).filter((g) => g.state === 'given' && !g.read);
  let left = unread.length;
  const then = opts.start && !ctx.notebookStepsWait ? () => { if (--left === 0) startNotebookStep(ctx, nb.id); } : undefined;
  for (const g of unread) if (!startGivenRead(ctx, nb.id, g.key, then ? { then } : {}) && then) then();
}

/**
 * A setup with what its conversation carries: what was said, as a given
 * input (wanted, not needed: nothing waits on you for it), and the pages it
 * cited. A need the drafter made for that same material ("prior research
 * from this thread") is dropped: it's here.
 */
export function withCarried(setup: NewNotebookSetup, carried: Carried): NewNotebookSetup {
  const needs = Array.isArray(setup.given) ? (setup.given as Array<{ label?: string; why?: string }>).filter((n) => !asksForTheConversation(n)) : [];
  const said = { label: CARRY_LABEL, text: carried.text, state: 'given', optional: true, why: 'What you and sua said before you asked for this answer. sua’s lines in it are claims to test, not facts.' };
  return { ...setup, given: [...needs, said], ...(carried.sources.length ? { carried: carried.sources } : {}) };
}

/** Draft the ask and wait for it: the draft, or why there isn't one. `context` is what its conversation already said. */
async function draftAsk(ctx: Ctx, ask: string, requestId?: string, context?: string): Promise<{ text: string; draft: NotebookDraft; draftId: string } | { error: string }> {
  const draftId = startNotebookDraft(ctx, ask, undefined, context ? { context } : {});
  if (typeof draftId !== 'string') return draftId;
  if (requestId) requestsOf(ctx).update(requestId, { phase: 'drafting', detail: 'sua is working out how to answer the ask (about a minute)…' });
  const until = Date.now() + DRAFT_WAIT_MS;
  for (let wait = 50; Date.now() < until; wait = Math.min(wait * 2, 2000)) {
    const d = readDraft(ctx, draftId);
    if (!d) return { error: 'The draft went away before it was ready.' };
    if (d.status === 'ready') return { text: d.text, draft: d.draft, draftId };
    if (d.status === 'failed') { discardDraft(ctx, draftId); return { error: d.error }; }
    await pause(wait);
  }
  discardDraft(ctx, draftId);
  return { error: 'sua took too long to draft it.' };
}

/** Make one claimed request: the notebook, or why not. */
async function make(ctx: Ctx, req: NotebookRequest, conversationId?: string): Promise<{ notebook: Notebook } | { error: string }> {
  const { input } = req;
  if (input.template) {
    const made = startNotebookFrom(ctx, { TEMPLATE: input.template, ...(input.subject ? { SUBJECT: input.subject } : {}), ...(input.title ? { TITLE: input.title } : {}) });
    return 'error' in made ? made : { notebook: made.notebook };
  }
  if (!input.ask) return { error: 'It asked for neither a template nor anything to draft.' };
  // A page the ask names is read first: the draft plans from what it says.
  const pages = await readNamedPages(namedPages(input.ask), ctx.notebookNamedPageFetch);
  const drafted = await draftAsk(ctx, input.ask, req.id, namedPagesContext(pages) || undefined);
  if ('error' in drafted) return drafted;
  requestsOf(ctx).update(req.id, { phase: 'creating', detail: 'Making the answer…' });
  const nb = createNotebookFrom(ctx, { ...withPageRead(withNamedPages(setupFromDraft(ctx, drafted.text, drafted.draft, input.title), pages), pages), ...(conversationId ? { conversationId } : {}) });
  fileNamedPages(NotebookStore.fromHandle(ctx.runStore.databaseHandle()), nb.id, pages);
  readGivenFirst(ctx, nb, { start: req.input.start === true });
  discardDraft(ctx, drafted.draftId);
  return { notebook: nb };
}

/** sua says something in a conversation, and the inbox hears. */
function sayIn(ctx: Ctx, threadId: string | undefined, body: string): void {
  if (!threadId || !ctx.inboxStore?.get(threadId)) return;
  const msg = ctx.inboxStore.addResponse(threadId, 'triage', body);
  publishInboxEvent(ctx, threadId, 'message:created', { responseId: msg.id, role: 'triage', body: msg.body, createdAt: msg.createdAt });
}

/**
 * An answer asked for from Claude (sua-ask) gets a conversation, as an ask in
 * sua's bar does: the question as your turn, then sua's. It's the answer's
 * own conversation once made (its greeting and updates come here).
 */
function openAskConversation(ctx: Ctx, req: NotebookRequest): string | undefined {
  const ask = req.input.ask;
  if (!req.input.key || !ask || !ctx.inboxStore) return undefined;
  try {
    const m = ctx.inboxStore.add({
      priority: 'medium', source: 'manual', title: `Answer: ${req.input.title?.trim() || titleFrom(ask)}`, body: '(empty)',
      contextJson: JSON.stringify({ kind: 'notebook-request', requestId: req.id, askedFrom: 'claude', [AWAITS_GREETING]: true }),
    });
    const you = ctx.inboxStore.addResponse(m.id, 'user', ask);
    publishInboxEvent(ctx, m.id, 'message:created', { responseId: you.id, role: 'user', body: you.body, createdAt: you.createdAt });
    sayIn(ctx, m.id, 'You asked this from Claude. I’m working out how to answer it; it takes about a minute.');
    publishInboxChanged(ctx, m.id);
    return m.id;
  } catch { return undefined; }
}

/**
 * A refresh asked for from Claude (sua-refresh): the same answer, updated in
 * place, as Update it on its page does. Its done steps run again, and sua
 * says what's new in its conversation. One step done: that step again.
 * Nothing new is made, so there is nothing to undo.
 */
async function runRefresh(ctx: Ctx, req: NotebookRequest): Promise<void> {
  const requests = requestsOf(ctx);
  const id = req.input.refresh!;
  const nb = NotebookStore.fromHandle(ctx.runStore.databaseHandle()).get(id);
  const failed = (why: string) => requests.update(req.id, { phase: 'failed', detail: 'The answer wasn’t refreshed.', error: why, ...(nb ? { notebookId: id } : {}) });
  if (!nb) return failed('That answer is gone.');
  const steps = updateSteps(nb);
  if (!steps.length) return failed('Nothing has run yet to refresh: its first step hasn’t finished.');
  let out: { ok: boolean; message: string };
  try {
    out = steps.length > 1 ? await actOnStep(ctx, id, 'update') : await actOnStep(ctx, id, 'again', { stepId: steps[0]!.id });
  } catch (err) { out = { ok: false, message: err instanceof Error ? err.message : String(err) }; }
  if (!out.ok) return failed(out.message);
  requests.update(req.id, { phase: 'ready', detail: `Refreshing "${nb.title}": ${steps.map((s) => s.title).join(', then ')}.`, notebookId: id });
}

/** Make a claimed request, start its first step when asked, and record how it went. Never throws. */
export async function runNotebookRequest(ctx: Ctx, requestId: string): Promise<void> {
  const requests = requestsOf(ctx);
  const req = requests.get(requestId);
  if (!req) return;
  if (req.input.refresh) return runRefresh(ctx, req);
  // A group of requests (several people asked for at once) is only a handle on them: each is made as its own request.
  if (req.input.group) { requests.update(requestId, { phase: 'ready', detail: `A group of ${String(req.input.group.length)}.` }); return; }
  const conversationId = openAskConversation(ctx, req);
  let out: { notebook: Notebook } | { error: string };
  try { out = await make(ctx, req, conversationId); } catch (err) { out = { error: err instanceof Error ? err.message : String(err) }; }
  if ('error' in out) {
    requests.update(requestId, { phase: 'failed', detail: 'The answer wasn’t made.', error: out.error });
    sayIn(ctx, conversationId, `I couldn’t set that up: ${out.error} Nothing was saved. Ask again, or [set it up yourself](/notebooks/new?text=${encodeURIComponent(req.input.ask ?? '')}).`);
    return;
  }
  const nb = out.notebook;
  const store = NotebookStore.fromHandle(ctx.runStore.databaseHandle());
  // Tags asked for with it (sua-ask), cleaned and within the cap.
  for (const raw of (req.input.tags ?? []).slice(0, MAX_USER_TAGS)) {
    const tag = cleanTag(raw);
    if (tag) { try { store.setUserTags(nb.id, { add: tag }); } catch { /* full, or gone */ } }
  }
  requests.setMade(requestId, askMadeOf(store.get(nb.id) ?? nb));
  if (conversationId) {
    // Its conversation, under the answer's own title, and the answer says where it was asked.
    try { ctx.inboxStore?.updateTitle(conversationId, `Answer: ${nb.title}`); } catch { /* the title can wait */ }
    store.setAskedIn(nb.id, conversationId);
  }
  // Undone while it was being made: it never starts.
  if (requests.get(requestId)?.cancel) {
    requests.update(requestId, { phase: 'ready', detail: `Made "${nb.title}".`, notebookId: nb.id });
    handleAskCancel(ctx, requestId);
    return;
  }
  let detail = `Made "${nb.title}".`;
  if (req.input.start) {
    const started = startNotebookStep(ctx, nb.id);
    detail += started.started
      ? ` Its first step${started.step ? `, ${started.step.title},` : ''} is running.`
      : ` Its first step didn’t start: ${started.reason ?? 'it isn’t ready'}`;
  } else {
    detail += ctx.notebookStepsWait ? ' It waits for the person to start it.' : ' It starts by itself once it’s set up.';
  }
  requests.update(requestId, { phase: 'ready', detail, notebookId: nb.id });
  // Asked from Claude: its conversation is how the person hears about it.
  if (conversationId) return;
  // The person hears about it: something else started a notebook of theirs.
  try {
    const fresh = NotebookStore.fromHandle(ctx.runStore.databaseHandle()).get(nb.id) ?? nb;
    const msg = ctx.inboxStore?.add({
      priority: 'low',
      source: 'manual',
      title: `An answer was started for you: ${fresh.title}`,
      body: `An agent connected over MCP started [${fresh.title}](/notebooks/${encodeURIComponent(fresh.id)})${req.input.template ? ` from your template "${req.input.template}"` : ` from the ask "${req.input.ask ?? ''}"`}. ${detail}`,
      dedupeKey: `notebook-request:${requestId}`,
      contextJson: JSON.stringify({ kind: 'notebook-request', requestId, notebookId: fresh.id }),
    });
    if (msg) publishInboxChanged(ctx, msg.id);
  } catch { /* the notebook is there either way */ }
}

/**
 * Carry out an undo asked from Claude (sua-undo on a sua-ask): stop the
 * answer's research, then remove it, unless it's answered or the person has
 * touched it since it was made; then it's kept, and the request says why.
 */
export function handleAskCancel(ctx: Ctx, requestId: string): void {
  const requests = requestsOf(ctx);
  const req = requests.get(requestId);
  if (!req?.cancel || req.cancel.outcome || !req.notebookId) return;
  const store = NotebookStore.fromHandle(ctx.runStore.databaseHandle());
  const nb = store.get(req.notebookId);
  if (!nb) { requests.finishCancel(requestId, 'removed', 'Undone: the answer was already gone.'); return; }
  const blocked = askUndoBlocked(nb, store.entries(nb.id, 5000), req.made);
  if (blocked) {
    requests.finishCancel(requestId, 'kept', blocked);
    sayIn(ctx, nb.conversationId, `You asked Claude to undo this, and I kept it: ${blocked}`);
    return;
  }
  // Stop its runs first, so nothing keeps spending on it; anything still finishing finds it gone.
  stopNotebookStep(ctx, nb.id);
  store.delete(nb.id);
  requests.finishCancel(requestId, 'removed', `Undone: stopped its research and removed "${nb.title}".`);
  sayIn(ctx, nb.conversationId, `You undid this from Claude, so I stopped its research and removed "${nb.title}".`);
}

/** Undos asked from Claude that the dashboard hasn't carried out yet. */
export function handleAskCancels(ctx: Ctx): void {
  try { for (const r of requestsOf(ctx).cancelsToHandle()) handleAskCancel(ctx, r.id); } catch { /* no table yet */ }
}

/** Requests the MCP server queued (or left queued while the dashboard was down): claim each, then make it. */
export function startQueuedNotebookRequests(ctx: Ctx): Array<Promise<void>> {
  const work: Array<Promise<void>> = [];
  try {
    const requests = requestsOf(ctx);
    for (const r of requests.queued()) {
      if (!requests.claim(r.id)) continue;
      work.push(runNotebookRequest(ctx, r.id));
    }
  } catch { /* no table yet */ }
  return work;
}

/** Check for queued requests every few seconds (the timer never keeps the process alive). */
export function watchQueuedNotebookRequests(ctx: Ctx, everyMs = 4000): () => void {
  const tick = () => {
    // Say it's watching (sua-ask tells Claude whether sua will start it now), give up on asks queued too long, carry out undos.
    try { const r = requestsOf(ctx); r.beat(); r.expireQueued(); } catch { /* no table yet */ }
    handleAskCancels(ctx);
    inBackground(ctx, 'startQueuedNotebookRequests', Promise.allSettled(startQueuedNotebookRequests(ctx)));
  };
  tick();
  const t = setInterval(tick, everyMs);
  t.unref?.();
  return () => clearInterval(t);
}

/** After a restart: requests that were being made can't resume; say so. */
export function failInterruptedNotebookRequests(ctx: Ctx): void {
  try {
    const requests = requestsOf(ctx);
    for (const r of requests.unfinished()) requests.update(r.id, { phase: 'failed', detail: 'The answer wasn’t made.', error: 'The dashboard restarted while it was being made. Ask again.' });
  } catch { /* no table yet */ }
}

/**
 * A question asked in sua's bar (a `notebook-ask` card, which runs on its
 * own): sua drafts the answer's setup from the question, makes it, and it
 * starts by itself (its greeting starts its first step). Said in the
 * conversation it was asked in, with the link, or why it couldn't. Runs in the
 * background; `then` is for tests.
 */
export function startAskedNotebook(ctx: Ctx, input: { ask: string; title?: string; threadId?: string }, then?: (out: { notebook: Notebook } | { error: string }) => void): void {
  const say = (body: string) => {
    if (!input.threadId || !ctx.inboxStore) return;
    const msg = ctx.inboxStore.addResponse(input.threadId, 'triage', body);
    publishInboxEvent(ctx, input.threadId, 'message:created', { responseId: msg.id, role: 'triage', body: msg.body, createdAt: msg.createdAt });
  };
  // What the conversation already knows comes with it: its turns as a given input sua reads first, its cited pages as sources to check.
  const carried = input.threadId && ctx.inboxStore ? conversationCarry(ctx.inboxStore.listResponses(input.threadId)) : undefined;
  // Pages you named (in the ask or your own turns, not the sources sua cited): read first, so the draft plans from what they say.
  const yours = input.threadId && ctx.inboxStore ? ctx.inboxStore.listResponses(input.threadId).filter((r) => r.role === 'user').map((r) => r.body).join('\n') : '';
  const work = (async (): Promise<{ notebook: Notebook } | { error: string }> => {
    const pages = await readNamedPages(namedPages(`${input.ask}\n${yours}`), ctx.notebookNamedPageFetch);
    const context = [namedPagesContext(pages), carried?.text ?? ''].filter(Boolean).join('\n\n');
    const drafted = await draftAsk(ctx, input.ask, undefined, context || undefined);
    if ('error' in drafted) return drafted;
    try {
      const setup = withPageRead(withNamedPages(setupFromDraft(ctx, drafted.text, drafted.draft, input.title), pages), pages);
      const nb = createNotebookFrom(ctx, carried ? withCarried(setup, carried) : setup);
      // The page you named is one of its sources: the subject's own words, checked like any other.
      fileNamedPages(NotebookStore.fromHandle(ctx.runStore.databaseHandle()), nb.id, pages);
      readGivenFirst(ctx, nb, { start: true });
      // It links back to the conversation it was asked in, and that conversation lists it.
      if (input.threadId) { NotebookStore.fromHandle(ctx.runStore.databaseHandle()).setAskedIn(nb.id, input.threadId); return { notebook: NotebookStore.fromHandle(ctx.runStore.databaseHandle()).get(nb.id) ?? nb }; }
      return { notebook: nb };
    } finally { discardDraft(ctx, drafted.draftId); }
  })().catch((err: unknown) => ({ error: err instanceof Error ? err.message : String(err) }));
  inBackground(ctx, 'startAskedNotebook', work.then((out) => {
    if ('error' in out) say(`I couldn't set that up: ${out.error} You can [set it up yourself](/notebooks/new?text=${encodeURIComponent(input.ask)}).`);
    else {
      const nb = out.notebook;
      const first = nb.steps?.[0];
      say(`It's under way: [${nb.title}](/notebooks/${encodeURIComponent(nb.id)}).${first ? ` I'm starting with **${first.title}**, and I'll say here when it's done.` : ''}`);
    }
    then?.(out);
  }));
}
