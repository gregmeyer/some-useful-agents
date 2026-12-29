/**
 * Running a notebook's steps (docs/notebooks.md § Steps). The notebook works
 * on one step at a time: its agent runs with that step's job in its inputs,
 * what it found is filed, and the step's goal is checked (stepProgress, no
 * model). Short of the goal, it runs again with what's still missing, up to
 * MAX_TRIES times, and stops early when a run gets it no closer. Then it
 * pauses: a met step waits for Continue, and a stuck one says what's missing
 * and offers Move on (keep what it found) and Try again; Move on first when
 * its agent got no further. sua says so in the notebook's conversation, with the
 * button as a card. The agent is never edited for a step.
 */
import { CARRIED_BY } from './notebook-carry.js';
import { agentForCopy } from './experiment-copy-agent.js';
import { inBackground } from './background.js';
import { stepWhy, perItemWhy, type StepTry } from './notebook-step-why.js';
import { reconcileAbout } from './notebook-reconcile.js';
import { randomUUID } from 'node:crypto';
import { NotebookStore, answerStatus, asksForPick, answerTracePages, checksLeft, perQuestionBudget, siteSpread, givenNewSince, givenWaitingReason, notebookClosedReason, notebookViewData, rankOptions, sourceJobs, stepProgress, writesUp, type Agent, type InboxActionMeta, type Notebook, type NotebookEntry, type NotebookGiven, type NotebookStep, type NotebookStepProgress } from '@some-useful-agents/core';
import { givenReadingReason } from './notebook-given-read.js';
import type { getContext } from '../context.js';
import { runDispatchedAgentToTerminal } from '../routes/inbox-engine.js';
import { swapTalkingPoint, writeBriefing } from './notebook-write.js';
import { ensureSystemAgentCurrent } from '../routes/inbox-catalog.js';
import { publishInboxChanged, publishInboxEvent, settleAfterAction } from '../routes/inbox-shared.js';
import { keep, passNote, perItemInputs, pipelineInputs, readItemAnswer } from './notebook-pipeline.js';
import { notebookThread } from './notebook-chat.js';
import { reconcileStepCards } from './notebook-step-queue.js';
import { fillProfileGaps, learnAbout } from './notebook-profile.js';
import { readSite, stepsWithRead, SITE_READ_ASKS } from './notebook-site-read.js';
import { optionWords } from './notebook-card.js';
import { startNotebookPictures } from './notebook-pictures.js';
import { traceAnswerSources, traceOnItsOwn, traceWords, tracingNow } from './notebook-trace-step.js';
import { whatsNew, whatsNewSummary } from './notebook-whats-new.js';
import { decideNotebookPage, pageIsItsOwn, pageIsPicked } from './notebook-page.js';
import { NOTEBOOK_CHECKER_ID, NOTEBOOK_FIND_ONE_ID, NOTEBOOK_FINDER_ID, NOTEBOOK_RESEARCHER_ID, NOTEBOOK_WRITER_ID, SITE_READER_ID, stepAgentHelpers, suaStepAgent, suaStepAgentName } from './notebook-step-agents.js';

export { NOTEBOOK_CHECKER_ID, NOTEBOOK_FIND_ONE_ID, NOTEBOOK_FINDER_ID, suaStepAgent, suaStepAgentName };

type Ctx = ReturnType<typeof getContext>;

/** How many sites a source step reads pages from at once (each site's pages one at a time). */
export const SOURCE_SITES_AT_ONCE = 3;
/** Runs per press, toward one step's goal. */
export const MAX_TRIES = 3;
/** The checker's inputs, for a test's stand-in. */
const CHECKER_INPUTS = { NOTEBOOK: {}, CHECKS: {}, OPTIONS: {} } as unknown as Agent['inputs'];
/** The finder's inputs, for a test's stand-in. */
const FINDER_INPUTS = { NOTEBOOK: {}, OPTIONS: {}, FIELDS: {}, SEARCHES: {} } as unknown as Agent['inputs'];


/** The route-handled action behind a step's Continue / Try again card. */
export const NOTEBOOK_STEP_ACTION = 'notebook-step';

/** The step being worked on: the first that isn't done. */
export function currentStep(nb: Pick<Notebook, 'steps'>): NotebookStep | undefined {
  return nb.steps?.find((s) => s.status !== 'done');
}

/** Whether the notebook still has steps to do (else Run runs its pipeline, as before). */
export function hasOpenSteps(nb: Pick<Notebook, 'steps'>): boolean {
  return !!currentStep(nb);
}

/** A step you do yourself (no agent): narrowing the list, or deciding. */
export function isYourStep(step: Pick<NotebookStep, 'kind'>): boolean {
  return step.kind === 'decide' || step.kind === 'narrow';
}

/** The header button a step of yours is done with. */
export function yourStepButton(step: Pick<NotebookStep, 'kind'>): string {
  return step.kind === 'narrow' ? 'Narrow' : 'Decide';
}

/** "This step is yours: …", for a step of yours. */
function yoursReason(step: Pick<NotebookStep, 'kind'>): string {
  return step.kind === 'narrow' ? 'This step is yours: keep the ones that stay in the running with Narrow.' : 'This step is yours: pick the final set with Decide.';
}

/** "8 of 10 found" — a step's progress in a few words. */
export function progressWords(step: Pick<NotebookStep, 'kind'> & { shape?: NotebookStep['shape'] }, p: Pick<NotebookStepProgress, 'have' | 'want' | 'unit'>): string {
  if (step.kind === 'write' && step.shape === 'answer') return p.have ? 'answer written' : 'no answer yet';
  if (step.kind === 'write' && step.shape === 'plan') return p.have ? 'plan written' : 'no plan yet';
  if (step.kind === 'write' && step.shape === 'writeup') return p.have ? 'write-up written' : 'no write-up yet';
  if (step.kind === 'read') return p.have ? 'page read' : 'not read yet';
  if (step.kind === 'find') return p.have > p.want ? `${String(p.have)} ${p.unit ?? 'found'}, goal ${String(p.want)}` : `${String(p.have)} of ${String(p.want)} ${p.unit ?? 'found'}`;
  const unit = p.unit ?? (step.kind === 'profile' ? 'facts learned' : step.kind === 'write' ? 'points written' : step.kind === 'source' ? 'facts sourced' : step.kind === 'check' ? 'checked' : step.kind === 'narrow' ? 'kept' : 'chosen');
  return `${String(p.have)} of ${String(p.want)} ${unit}`;
}

const stores = (ctx: Ctx) => NotebookStore.fromHandle(ctx.runStore.databaseHandle());

/**
 * When steps are set up, the work already in the notebook counts: steps whose
 * goal is met are marked done, in order, up to the first that isn't (a find
 * step on a notebook that already has its companies, say). That's where Next
 * step starts. A decide step is never done for you; a running step is left
 * alone. Returns what was marked done and, when any was, what sua says about it.
 */
export function confirmDoneSteps(ctx: Ctx, notebookId: string): { done: NotebookStep[]; words?: string } {
  const store = stores(ctx);
  let nb = store.get(notebookId);
  if (!nb?.steps?.length) return { done: [] };
  const entries = store.entries(nb.id, 1000);
  const done: Array<{ step: NotebookStep; words: string }> = [];
  let next: { step: NotebookStep; words?: string } | undefined;
  for (const step of nb.steps) {
    if (step.status === 'done') continue;
    if (step.status === 'running') break;
    if (isYourStep(step)) { next = { step }; break; }
    const p = stepProgress(nb, entries, step);
    const words = progressWords(step, p);
    if (!p.met) {
      nb = store.updateStep(nb.id, step.id, { note: words });
      next = { step, words };
      break;
    }
    nb = store.updateStep(nb.id, step.id, { status: 'done', note: `${words}, already` });
    done.push({ step, words });
  }
  if (!done.length) return { done: [] };
  const n = (s: NotebookStep) => String(nb!.steps!.findIndex((x) => x.id === s.id) + 1);
  const was = done.map((d) => `step ${n(d.step)}, **${d.step.title}** (${d.words})`).join('; ');
  const then = next
    ? isYourStep(next.step)
      ? ` Next is **${next.step.title}**, with ${yourStepButton(next.step)}.`
      : ` Next is step ${n(next.step)}, **${next.step.title}** (${next.words ?? 'not started'}).`
    : ' That was every step.';
  return { done: done.map((d) => d.step), words: `The notebook already has what ${done.length === 1 ? 'this step needs' : 'these steps need'}, so ${done.length === 1 ? 'it’s' : 'they’re'} done: ${was}.${then}` };
}

/**
 * A step's news goes to the notebook's one conversation even when you've
 * dismissed or resolved it (or Today cleared it): put it back where you'll
 * see it, waiting on you, as your own message from the notebook already does.
 * An open thread keeps its status (sua may be mid-turn on it).
 */
function reopenForStepNews(ctx: Ctx, threadId: string): void {
  const cur = ctx.inboxStore?.get(threadId);
  if (!cur || (cur.status !== 'resolved' && cur.status !== 'dismissed')) return;
  ctx.inboxStore!.updateStatus(threadId, 'awaiting_user');
  publishInboxChanged(ctx, threadId, 'awaiting_user');
}

/**
 * A notebook's work has ended (a step, an update, a search again): its
 * conversation waits on you only if it still asks something, or the answer
 * has a step that is yours. What it just said (what it found, what changed)
 * asks nothing. Without this a thread stayed "your turn" after a refresh.
 */
function settleThread(ctx: Ctx, notebookId: string): void {
  try {
    const nb = stores(ctx).get(notebookId);
    const threadId = nb && ctx.inboxStore ? notebookThread(ctx, nb) : undefined;
    if (nb && threadId) settleAfterAction(ctx, threadId, { waitsOnPerson: answerStatus(nb) === 'waiting on you' });
  } catch { /* the thread keeps its status */ }
}

/** confirmDoneSteps, said in the notebook's conversation when any step was already done. */
export function confirmDoneStepsAndSay(ctx: Ctx, notebookId: string): { done: NotebookStep[]; words?: string } {
  const out = confirmDoneSteps(ctx, notebookId);
  const nb = out.words ? stores(ctx).get(notebookId) : undefined;
  const threadId = nb && ctx.inboxStore ? notebookThread(ctx, nb) : undefined;
  if (threadId && out.words) {
    const msg = ctx.inboxStore!.addResponse(threadId, 'triage', out.words);
    publishInboxEvent(ctx, threadId, 'message:created', { responseId: msg.id, role: 'triage', body: msg.body, createdAt: msg.createdAt });
    reopenForStepNews(ctx, threadId);
  }
  // New steps: cards for the old ones go, and the current one gets its card.
  reconcileStepCards(ctx, notebookId);
  return out;
}

/**
 * Work on the notebook's current step. A step whose goal is met is marked
 * done first and the next one starts (that's Continue); `stepId`, when given,
 * must still be the one it would act on, so a stale card does nothing.
 * Runs in the background; returns at once.
 */
export function startNotebookStep(ctx: Ctx, notebookId: string, opts: { stepId?: string; expect?: NotebookStep['status']; /** sua going on by itself (not a press, not a greeting): the question's budget keeps counting. */ auto?: boolean } = {}): { started: boolean; reason?: string; step?: NotebookStep; note?: string } {
  const store = stores(ctx);
  let nb = store.get(notebookId);
  if (!nb) return { started: false, reason: 'No such notebook.' };
  const closed = notebookClosedReason(nb, 'work on its steps');
  if (closed) return { started: false, reason: closed };
  // It depends on something of yours it doesn't have yet: nothing runs on a guess (ADR-0077).
  const waiting = givenWaitingReason(nb) ?? givenReadingReason(ctx, nb);
  if (waiting) return { started: false, reason: waiting };
  ctx.notebookPipelines ??= new Map();
  if (ctx.notebookPipelines.has(notebookId)) return { started: false, reason: 'It’s already running.' };
  let step = currentStep(nb);
  if (!step) return { started: false, reason: 'All its steps are done.' };
  if ((opts.stepId && opts.stepId !== step.id) || (opts.expect && opts.expect !== step.status)) return { started: false, reason: 'It has already moved on from that step.' };
  // Continue: the met step is done and the next one starts. A next step that
  // can't start (no checks, an agent that can't do it) leaves the met one as
  // it is, so nothing moves on without saying why; one that's yours, or none
  // left, is where it ends.
  const met = step.status === 'met' ? step : undefined;
  if (met) {
    const after = (nb.steps ?? []).slice((nb.steps ?? []).indexOf(met) + 1).find((s) => s.status !== 'done');
    if (!after || isYourStep(after)) {
      nb = store.updateStep(nb.id, met.id, { status: 'done' });
      return after ? { started: false, reason: yoursReason(after), step: after } : { started: false, reason: 'All its steps are done.' };
    }
    step = after;
  }
  if (isYourStep(step)) return { started: false, reason: yoursReason(step), step };
  // An answer's Check has no checks of its own: it traces the answer's sources (ADR-0082), so it can start.
  if (step.kind === 'check' && nb.checks.length === 0 && stepProgress(nb, store.entries(nb.id, 1000), step).unit !== 'sources traced') return { started: false, reason: blockStep(store, nb.id, step, 'The notebook has no checks yet. Add them under Edit, or tell sua what to check.'), step };
  const resolved = stepAgent(ctx, step, nb.id);
  if (!resolved.agentId) return { started: false, reason: blockStep(store, nb.id, step, resolved.reason), step };
  // The run's first start: any later step that has no agent to do it is said now, not when the run reaches it.
  if (!opts.auto && !met && !(nb.steps ?? []).some((x) => x.status !== 'todo' || x.tries > 0)) sayStepsThatCantStart(ctx, nb, step);
  if (met) nb = store.updateStep(nb.id, met.id, { status: 'done' });
  // Its agent came off (sua's does it): the step as it is now.
  if (resolved.note) { nb = store.get(nb.id)!; step = nb.steps?.find((x) => x.id === step!.id) ?? step; }
  const agentId = resolved.agentId;
  // A press (or a new notebook's greeting) is a fresh question: its budget starts counting now.
  if (!opts.auto) (ctx.notebookQuestionFrom ??= new Map()).set(notebookId, new Date().toISOString());
  step = focusOnBestFew(store, nb, step);
  const index = (nb.steps ?? []).findIndex((s) => s.id === step.id);
  ctx.notebookPipelines.set(notebookId, { agentId, step: index + 1, of: nb.steps!.length, startedAt: Date.now() });
  store.updateStep(nb.id, step.id, { status: 'running' });
  const s = step;
  inBackground(ctx, 'runStep', runStep(ctx, store, nb.id, s, agentId).catch((err: unknown) => {
    try { store.updateStep(notebookId, s.id, { status: 'stuck', note: err instanceof Error ? err.message.slice(0, 160) : 'It failed.' }); } catch { /* the notebook is gone */ }
  }).finally(() => {
    const was = ctx.notebookPipelines?.get(notebookId);
    ctx.notebookPipelines?.delete(notebookId);
    settleThread(ctx, notebookId);
    // The pages it filed are traced on their own, whatever kind of notebook (ADR-0082).
    if (s.kind !== 'check' && s.kind !== 'write') traceOnItsOwn(ctx, store, notebookId);
    // Met, and the next step is sua's: it goes straight on, with no Continue to press.
    if (!was?.stopped) continueOnItsOwn(ctx, notebookId, s.id);
    // Nothing more of sua's running: now its options get their pictures (held back while the steps ran).
    if (!ctx.notebookPipelines?.has(notebookId)) startNotebookPictures(ctx, notebookId);
    // It paused: its card is the one waiting (an earlier round's that asks the same goes).
    reconcileStepCards(ctx, notebookId);
  }));
  return { started: true, step, ...(resolved.note ? { note: resolved.note } : {}) };
}

/**
 * The step sua goes on to by itself after `step` met its goal: the next one
 * still to do, when it's sua's. None when the next is yours (Decide, Narrow),
 * there's none, the notebook is closed, or it's an experiment's copy (that
 * runs its own steps). You're asked only when it's stuck or needs you.
 */
export function nextOnItsOwn(ctx: Ctx, nb: Notebook, step: NotebookStep): NotebookStep | undefined {
  if (ctx.notebookStepsWait || nb.experimentRun || nb.status !== 'active' || nb.archivedAt) return undefined;
  const steps = nb.steps ?? [];
  const next = steps.slice(steps.findIndex((x) => x.id === step.id) + 1).find((x) => x.status !== 'done');
  return next && !isYourStep(next) ? next : undefined;
}

/**
 * A check step that stopped short goes on by itself, straight through, when
 * the next step writes it up: the write-up says which options weren't
 * confirmed, so another few minutes of checking that can't settle them isn't
 * worth stopping for. Not when steps wait (tests), for an experiment's copy,
 * or a closed notebook.
 */
export function goesOnPastShortCheck(ctx: Ctx, nb: Notebook, step: NotebookStep, entries?: readonly NotebookEntry[]): NotebookStep | undefined {
  if (step.kind !== 'check' || ctx.notebookStepsWait || nb.experimentRun || nb.status !== 'active' || nb.archivedAt) return undefined;
  const steps = nb.steps ?? [];
  const next = steps.slice(steps.findIndex((x) => x.id === step.id) + 1).find((x) => x.status !== 'done');
  if (next?.kind !== 'write') return undefined;
  // Nothing to write from (nothing found is in the running, no sourced note): it stops here rather than write from nothing.
  return !entries || hasSomethingToWriteFrom(nb, entries, next) ? next : undefined;
}

/** A find step with this share of its count (and at least ENOUGH_MIN) has enough to go on with: a top-up try takes a minute or more for one or two more. */
export const ENOUGH_SHARE = 0.6;
export const ENOUGH_MIN = 3;

/**
 * A find step short of its count goes on by itself, straight through, once
 * it has most of it and a write-up comes later: each further try plans and
 * searches again (a minute or more) for the last one or two, and the answer
 * waits on it. Three tries to get from 5 sources to 8 took as long as
 * everything after them. Search again on its page still looks for more. Not
 * when steps wait, for an experiment's copy, a closed notebook, or a step
 * whose next one is yours.
 */
export function goesOnWithEnough(ctx: Ctx, nb: Notebook, step: NotebookStep, p: Pick<NotebookStepProgress, 'met' | 'have' | 'want'>): NotebookStep | undefined {
  if (step.kind !== 'find' || p.met || ctx.notebookStepsWait || nb.experimentRun || nb.status !== 'active' || nb.archivedAt) return undefined;
  if (p.have < Math.max(ENOUGH_MIN, Math.ceil(p.want * ENOUGH_SHARE))) return undefined;
  const later = (nb.steps ?? []).slice((nb.steps ?? []).findIndex((x) => x.id === step.id) + 1).filter((x) => x.status !== 'done');
  const next = later[0];
  if (!next || isYourStep(next) || !later.some((x) => x.kind === 'write')) return undefined;
  return next;
}

/**
 * A source step that stopped short goes on by itself, straight through, when
 * a write-up comes later: the options are still there, and the write-up says
 * which facts weren't found. It used to stop and ask (Move on or Try again),
 * and a shortlist sat for a minute and a half until someone pressed Move on.
 * Not when the next step is yours, when steps wait, for an experiment's
 * copy, or a closed notebook.
 */
export function goesOnPastShortSource(ctx: Ctx, nb: Notebook, step: NotebookStep): NotebookStep | undefined {
  if (step.kind !== 'source' || ctx.notebookStepsWait || nb.experimentRun || nb.status !== 'active' || nb.archivedAt) return undefined;
  const later = (nb.steps ?? []).slice((nb.steps ?? []).findIndex((x) => x.id === step.id) + 1).filter((x) => x.status !== 'done');
  const next = later[0];
  if (!next || isYourStep(next) || !later.some((x) => x.kind === 'write')) return undefined;
  return next;
}

/** The step a short step goes on to by itself: a check or source that stopped short, or a find with enough. */
function goesOnShort(ctx: Ctx, nb: Notebook, step: NotebookStep, entries: readonly NotebookEntry[]): NotebookStep | undefined {
  return goesOnPastShortCheck(ctx, nb, step, entries) ?? goesOnPastShortSource(ctx, nb, step) ?? goesOnWithEnough(ctx, nb, step, stepProgress(nb, entries, step));
}

/**
 * Something the next write-up can cite, as the writer counts it
 * (lib/notebook-write.ts): an option still in the running, or for an answer
 * or plan a page found that explains.
 */
export function hasSomethingToWriteFrom(nb: Notebook, entries: readonly NotebookEntry[], write?: NotebookStep): boolean {
  const shaped = !!(write ?? (nb.steps ?? []).find((s) => s.kind === 'write' && s.status !== 'done'))?.shape;
  return entries.some((e) => (e.kind === 'option' && !e.ruledOut) || (shaped && e.kind === 'evidence' && !!e.fingerprint && (e.by !== CARRIED_BY || e.trace?.status === 'found')));
}

/** Keep why a step that hasn't started can't (the answer's status reads it: it's waiting on you, and why). The reason, back. */
function blockStep<R extends string | undefined>(store: NotebookStore, notebookId: string, step: NotebookStep, reason: R): R {
  if (reason && step.status === 'todo') { try { store.updateStep(notebookId, step.id, { blocked: reason }); } catch { /* the notebook is gone */ } }
  return reason;
}

/** Why a step that's sua's has no agent that can do it, without setting anything up: none of its own and none of sua's for its kind, or its own isn't installed. */
function noAgentReason(ctx: Ctx, step: NotebookStep): string | undefined {
  if (isYourStep(step)) return undefined;
  const agentId = step.agentId ?? suaStepAgent(step.kind);
  if (!agentId) return 'This step needs an agent. Ask sua to pick or build one.';
  if (!step.agentId) return undefined;
  const agent = ctx.agentStore.getAgent(agentId);
  return !agent || agent.status === 'archived' ? `Its agent, ${agentId}, isn't installed.` : undefined;
}

/**
 * Before a run's first step: the later steps no agent can do. One that would
 * be skipped anyway (a look-up or check with a write-up after it) is said;
 * any other is marked as unable to start as well, so the answer's status
 * carries it from the first minute instead of when the run gets there.
 */
export function stepsThatCantStart(ctx: Ctx, nb: Notebook, from?: NotebookStep): Array<{ step: NotebookStep; reason: string; skipped: boolean }> {
  const steps = nb.steps ?? [];
  const start = from ? steps.indexOf(from) + 1 : 0;
  return steps.slice(start).flatMap((step, k) => {
    if (step.status !== 'todo') return [];
    const reason = noAgentReason(ctx, step);
    if (!reason) return [];
    const skipped = !ctx.notebookStepsWait && !nb.experimentRun && (step.kind === 'source' || step.kind === 'check') && steps.slice(start + k + 1).some((x) => x.status !== 'done');
    return [{ step, reason, skipped }];
  });
}

function sayStepsThatCantStart(ctx: Ctx, nb: Notebook, from: NotebookStep): void {
  if (nb.experimentRun) return;
  const cant = stepsThatCantStart(ctx, nb, from);
  if (!cant.length) return;
  const store = stores(ctx);
  const no = (x: NotebookStep) => String((nb.steps ?? []).indexOf(x) + 1);
  for (const c of cant) if (!c.skipped) blockStep(store, nb.id, c.step, c.reason);
  sayInThread(ctx, nb, `Before I start: ${cant.map((c) => `step ${no(c.step)}, **${c.step.title}**, can't run (${c.reason.replace(/\.$/, '')}). ${c.skipped ? 'I\'ll skip it when I get there and say what\'s missing' : 'I\'ll stop there and ask'}`).join('; ')}. Tell me which agent should do it, or to drop it, and I'll change the plan.`);
}

/** Say something in the notebook's conversation (no card). */
function sayInThread(ctx: Ctx, nb: Notebook, body: string): void {
  const threadId = ctx.inboxStore ? notebookThread(ctx, nb) : undefined;
  if (!threadId) return;
  const msg = ctx.inboxStore!.addResponse(threadId, 'triage', body);
  publishInboxEvent(ctx, threadId, 'message:created', { responseId: msg.id, role: 'triage', body: msg.body, createdAt: msg.createdAt });
}

/** What the notebook keeps about a step it skipped (a note the write-up reads): starts with this. */
export const SKIPPED_NOTE = 'Not done:';

/**
 * The next step can't start (a source step with no agent, a check with no
 * checks, an agent that isn't installed) and a write-up comes later: the
 * step is skipped, a note says what wasn't done and why (the writer reads
 * notes, so the answer states the gap), and the step after it starts. A
 * shortlist once sat at "to do" for ten minutes on a look-up step no agent
 * could do, with nothing said where it was asked from. Not when steps wait,
 * for a step that's yours, or with no write-up to say what's missing. Up
 * to three in a row.
 */
export function skipStepThatCantStart(ctx: Ctx, notebookId: string, metId: string | undefined, nextId: string, reason: string, depth = 0, /** Your own press (Next step, Continue): it goes on even where steps wait for one. */ pressed = false): boolean {
  const store = stores(ctx);
  const nb = store.get(notebookId);
  const steps = nb?.steps ?? [];
  const at = steps.findIndex((x) => x.id === nextId);
  const next = steps[at];
  if (!nb || !next || (ctx.notebookStepsWait && !pressed) || nb.experimentRun || nb.status !== 'active' || nb.archivedAt) return false;
  // Only a look-up or a check, and only with a step after it: the last step's work can't be left out.
  if ((next.kind !== 'source' && next.kind !== 'check') || !steps.slice(at + 1).some((x) => x.status !== 'done')) return false;
  const writes = steps.slice(at + 1).some((x) => x.status !== 'done' && x.kind === 'write');
  if (metId) store.updateStep(nb.id, metId, { status: 'done' });
  const why = reason.replace(/\s*Ask sua to pick or build one\.?$/, '').replace(/\s*Add them under Edit, or tell sua what to check\.?$/, '').trim();
  store.updateStep(nb.id, next.id, { status: 'done', movedOn: true, note: 'skipped: it couldn’t start', why });
  store.noteRun(nb.id, `${next.title}: skipped (${why})`);
  const facts = next.kind === 'source' && next.facts?.length ? ` (${next.facts.map((k) => nb.fields.find((f) => f.key === k)?.label.toLowerCase() ?? k.replace(/_/g, ' ')).join(', ')})` : '';
  store.addEntry(nb.id, { kind: 'note', title: `${SKIPPED_NOTE} ${next.title}${facts}. ${why} Nothing in the notebook comes from that step: say so wherever the answer would have used it.`.slice(0, 400), by: 'sua' });
  const after = steps.slice(at + 1).find((x) => x.status !== 'done');
  sayInThread(ctx, nb, `I skipped **${next.title}**: ${why} ${writes ? 'The write-up will say that\'s missing.' : 'Nothing in the answer comes from it; a note on its page says so.'}${after ? (isYourStep(after) ? ` Next is yours: **${after.title}**.` : ` Going on to **${after.title}**.`) : ''} To have it done, tell me which agent should do it and I'll add the step back.`);
  if (!after || isYourStep(after)) return true;
  const out = startNotebookStep(ctx, notebookId, { stepId: after.id, auto: true });
  if (!out.started && out.reason && depth < 2 && skipStepThatCantStart(ctx, notebookId, undefined, after.id, out.reason, depth + 1, pressed)) return true;
  if (!out.started && out.reason) sayInThread(ctx, nb, `I couldn't go on to **${after.title}**: ${out.reason}`);
  return true;
}

/** A step that just met its goal: start the next one when it's sua's; when that can't start, say why (its Continue card follows). */
function continueOnItsOwn(ctx: Ctx, notebookId: string, stepId: string): void {
  const nb = stores(ctx).get(notebookId);
  const step = nb?.steps?.find((x) => x.id === stepId);
  // A check that stopped short, with a write-up next: it goes on with what it confirmed (the write-up marks the rest unconfirmed).
  if (nb && step?.status === 'stuck' && goesOnShort(ctx, nb, step, stores(ctx).entries(nb.id, 1000))) {
    const out = moveOnFromStep(ctx, notebookId, { stepId, auto: true });
    // The step it went on to can't start: skipped too, when a write-up comes later.
    if (out.moved && out.next && !out.next.started && out.next.reason && out.next.step && skipStepThatCantStart(ctx, notebookId, undefined, out.next.step.id, out.next.reason)) return;
    if (!out.moved || (out.next && !out.next.started && out.next.reason)) sayInThread(ctx, nb, `I couldn't go on past **${step.title}**: ${out.reason ?? out.next?.reason ?? 'it can’t move on yet'}`);
    return;
  }
  if (!nb || step?.status !== 'met') return;
  const next = nextOnItsOwn(ctx, nb, step);
  if (!next) return;
  // Spent its budget: it doesn't start another paid step by itself (a write-up still goes ahead).
  if (next.kind !== 'write') {
    const spent = questionSpend(ctx, stores(ctx), notebookId);
    const budget = questionBudget(ctx);
    if (spent >= budget) {
      blockStep(stores(ctx), notebookId, next, `This question has spent ${usd(spent)} of its ${usd(budget)} budget. Next step in sua goes on; the budget is in Settings, Usage.`);
      sayInThread(ctx, nb, `This question has spent ${usd(spent)} of its ${usd(budget)} budget, so I stopped before **${next.title}**. Press **Next step** to go on, or change the budget in Settings → Usage.`);
      return;
    }
  }
  const out = startNotebookStep(ctx, notebookId, { stepId, expect: 'met', auto: true });
  // It can't start (no agent does it), and a write-up comes later: it's skipped, and the write-up says what's missing, rather than wait for a press.
  if (!out.started && out.reason && skipStepThatCantStart(ctx, notebookId, step.id, next.id, out.reason)) return;
  if (out.started || !out.reason || !ctx.inboxStore) return;
  const threadId = notebookThread(ctx, nb);
  if (!threadId) return;
  const msg = ctx.inboxStore.addResponse(threadId, 'triage', `I couldn't go on to **${next.title}**: ${out.reason}`);
  publishInboxEvent(ctx, threadId, 'message:created', { responseId: msg.id, role: 'triage', body: msg.body, createdAt: msg.createdAt });
}

/**
 * The agent a step runs: its own, or for a check or find step without one,
 * sua's (the checker, the finder; installed or updated now). A reason when
 * there's none it can run.
 */
function stepAgent(ctx: Ctx, step: NotebookStep, notebookId?: string): { agentId?: string; reason?: string; note?: string } {
  // Its own agent reads one item's page a run, which can't find or check:
  // sua's finder or checker does it instead, and the step says so from now on.
  const misfit = misfitStepAgent(ctx, step);
  if (misfit) {
    const sua = stepAgent(ctx, { ...step, agentId: undefined });
    if (!sua.agentId) return sua;
    if (notebookId) stores(ctx).updateStep(notebookId, step.id, { agentId: undefined });
    return { ...sua, note: misfitWords(step, misfit) };
  }
  const agentId = step.agentId ?? suaStepAgent(step.kind);
  const sua = agentId === NOTEBOOK_CHECKER_ID || agentId === NOTEBOOK_FINDER_ID || agentId === NOTEBOOK_RESEARCHER_ID || agentId === SITE_READER_ID || agentId === NOTEBOOK_WRITER_ID;
  const fake = agentId === NOTEBOOK_CHECKER_ID ? ctx.notebookCheckerRun : agentId === NOTEBOOK_FINDER_ID ? ctx.notebookFinderRun : agentId === NOTEBOOK_RESEARCHER_ID ? ctx.notebookResearchRun : agentId === SITE_READER_ID ? ctx.notebookSiteReadRun : agentId === NOTEBOOK_WRITER_ID ? ctx.notebookWriterRun : undefined;
  if (sua && !fake && !(ensureSystemAgentCurrent(ctx, agentId, `a notebook ${step.kind} step`)
    && stepAgentHelpers(agentId).every((id) => ensureSystemAgentCurrent(ctx, id, `a notebook ${step.kind} step`)))) {
    return { reason: `${suaStepAgentName(step.kind) ?? 'sua’s agent'} isn’t available.` };
  }
  const agent = agentId ? ctx.agentStore.getAgent(agentId) : undefined;
  if (!agentId || ((!agent || agent.status === 'archived') && !(sua && fake))) {
    return { reason: agentId ? `Its agent, ${agentId}, isn't installed.` : 'This step needs an agent. Ask sua to pick or build one.' };
  }
  // An agent that reads one item's page a run can only source facts: as a
  // find or check step it would run with no page and say nothing.
  if (agent && step.kind !== 'source' && perItemInputs(agent)) {
    return { reason: `${agentId} reads one item's own page at a time, so it can't do a ${step.kind} step. ${step.kind === 'check' ? 'Pick sua’s checker for it under Edit' : step.kind === 'find' ? 'Pick sua’s finder for it under Edit' : 'Pick another agent under Edit'}, or use ${agentId} in a source step.` };
  }
  return { agentId };
}

/**
 * A step's own agent that can't do it: one that reads one item's own page a
 * run (listing-page-facts) given a find or check step, which have no page to
 * read. sua's finder or checker does those. Undefined when it fits.
 */
function misfitStepAgent(ctx: Ctx, step: Pick<NotebookStep, 'kind' | 'agentId'>): string | undefined {
  if (!step.agentId || !suaStepAgent(step.kind)) return undefined;
  const agent = ctx.agentStore.getAgent(step.agentId);
  return agent && perItemInputs(agent) ? step.agentId : undefined;
}

function misfitWords(step: Pick<NotebookStep, 'kind' | 'title'>, agentId: string): string {
  return `${suaStepAgentName(step.kind)!.replace(/^s/, 'S')} does “${step.title}”: ${agentId} reads one item's own page at a time, so it can only do a source step.`;
}

/**
 * Steps about to be saved (from Edit, the steps card, a draft or the
 * drafter), with any agent that can't do its step taken off it, so sua's
 * finder or checker does it; and what was changed, in words.
 */
export function fitStepAgents<T>(ctx: Ctx, steps: readonly T[]): { steps: T[]; notes: string[] } {
  const notes: string[] = [];
  const out = steps.map((x) => {
    if (!x || typeof x !== 'object') return x;
    const o = x as unknown as { kind?: NotebookStep['kind']; title?: string; agentId?: string; agent?: string };
    const agentId = o.agentId ?? o.agent;
    const misfit = o.kind ? misfitStepAgent(ctx, { kind: o.kind, agentId }) : undefined;
    if (!misfit) return x;
    notes.push(misfitWords({ kind: o.kind!, title: o.title ?? 'that step' }, misfit));
    const { agentId: _a, agent: _b, ...rest } = o;
    return rest as unknown as T;
  });
  return { steps: out, notes };
}

/**
 * Search again: a find step that's already met or done runs its agent once
 * more for new options ("re-run the search", "any new ones?"), as many again
 * as its goal. What it finds is filed like any run; the steps stay where
 * they are (a later step isn't undone), and sua says in the conversation
 * how many are new. A find step that isn't met yet just runs (Try again).
 * `stepId` is the step's id or title; without it, the first find step.
 */
export function searchAgain(ctx: Ctx, notebookId: string, opts: { stepId?: string; thenWrite?: boolean } = {}): { started: boolean; reason?: string; step?: NotebookStep } {
  const store = stores(ctx);
  const nb = store.get(notebookId);
  if (!nb) return { started: false, reason: 'No such notebook.' };
  const closed = notebookClosedReason(nb, 'search again') ?? givenWaitingReason(nb) ?? givenReadingReason(ctx, nb);
  if (closed) return { started: false, reason: closed };
  if (ctx.notebookPipelines?.has(notebookId)) return { started: false, reason: 'It’s already running.' };
  const want = opts.stepId?.trim().toLowerCase();
  const step = want
    ? nb.steps?.find((s) => s.id === opts.stepId || s.title.toLowerCase() === want)
    : nb.steps?.find((s) => s.kind === 'find');
  if (!step) return { started: false, reason: want ? 'The notebook has no such step.' : 'The notebook has no find step to run again.' };
  if (step.kind !== 'find' && step.kind !== 'profile' && step.kind !== 'read' && step.kind !== 'write') return { started: false, reason: `${step.title} isn't a find step, so there's nothing to search again.`, step };
  // Not there yet: that's the step's own run.
  if (step === currentStep(nb) && step.status !== 'met') return startNotebookStep(ctx, nb.id, { stepId: step.id });
  // Write again: the talking points once more, from what the notebook has now, leaving the steps where they are.
  if (step.kind === 'write') {
    const writer = stepAgent(ctx, step, nb.id);
    if (!writer.agentId) return { started: false, reason: writer.reason, step };
    const index = (nb.steps ?? []).findIndex((s) => s.id === step.id);
    ctx.notebookPipelines ??= new Map();
    ctx.notebookPipelines.set(notebookId, { agentId: NOTEBOOK_WRITER_ID, step: index + 1, of: nb.steps!.length, startedAt: Date.now(), again: true });
    inBackground(ctx, 'writeAgain', writeAgain(ctx, store, nb.id, step).catch(() => undefined).finally(() => {
      ctx.notebookPipelines?.delete(notebookId);
      settleThread(ctx, notebookId);
      reconcileStepCards(ctx, notebookId);
    }));
    return { started: true, step };
  }
  // Look again: learn about them once more (new facts, a photo that's clearly them), or read the page once more, leaving the steps where they are.
  if (step.kind === 'profile' || step.kind === 'read') {
    const index = (nb.steps ?? []).findIndex((s) => s.id === step.id);
    ctx.notebookPipelines ??= new Map();
    ctx.notebookPipelines.set(notebookId, { agentId: step.kind === 'read' ? SITE_READER_ID : NOTEBOOK_RESEARCHER_ID, step: index + 1, of: nb.steps!.length, startedAt: Date.now(), again: true });
    inBackground(ctx, 'lookAgain', lookAgain(ctx, store, nb.id, step).catch((err: unknown) => {
      try { store.noteRun(notebookId, `${step.title}, again: ${err instanceof Error ? err.message.slice(0, 160) : 'it failed'}`); } catch { /* the notebook is gone */ }
    }).finally(() => {
      ctx.notebookPipelines?.delete(notebookId);
      settleThread(ctx, notebookId);
      traceOnItsOwn(ctx, store, notebookId);
      reconcileStepCards(ctx, notebookId);
    }));
    return { started: true, step };
  }
  const resolved = stepAgent(ctx, step, nb.id);
  if (!resolved.agentId) return { started: false, reason: resolved.reason, step };
  const index = (nb.steps ?? []).findIndex((s) => s.id === step.id);
  ctx.notebookPipelines ??= new Map();
  ctx.notebookPipelines.set(notebookId, { agentId: resolved.agentId, step: index + 1, of: nb.steps!.length, startedAt: Date.now(), again: true });
  const agentId = resolved.agentId;
  const had = store.entries(nb.id, 1000).filter((e) => e.kind === 'option').length;
  inBackground(ctx, 'runAgain', runAgain(ctx, store, nb.id, step, agentId).then(async () => {
    // What the profile still hasn't found about their company, looked for again with the pages now filed
    // (as a first run and an update do). None once the budget is spent.
    if (questionSpend(ctx, store, notebookId) < questionBudget(ctx)) {
      const filled = await fillProfileGaps(ctx, store, notebookId).catch(() => undefined);
      if (filled) store.noteRun(notebookId, filled);
    }
    // A scheduled search that found new ones: the shortlist's write-up is written again so it names them.
    const now = store.get(notebookId);
    const writeup = opts.thenWrite && now ? writeupStep(now) : undefined;
    if (!writeup || store.entries(notebookId, 1000).filter((e) => e.kind === 'option').length <= had) return;
    await writeAgain(ctx, store, notebookId, writeup);
  }).catch((err: unknown) => {
    try { store.noteRun(notebookId, `${step.title}, again: ${err instanceof Error ? err.message.slice(0, 160) : 'it failed'}`); } catch { /* the notebook is gone */ }
  }).finally(() => {
    ctx.notebookPipelines?.delete(notebookId);
    settleThread(ctx, notebookId);
    traceOnItsOwn(ctx, store, notebookId);
    // It paused: its card is the one waiting (an earlier round's that asks the same goes).
    reconcileStepCards(ctx, notebookId);
  }));
  return { started: true, step };
}

/**
 * The steps an update runs again, in the notebook's order: each done
 * profile, read, find and write step, and a done source or check step
 * after a find (for the new ones it finds).
 */
export function updateSteps(nb: Pick<Notebook, 'steps'>): NotebookStep[] {
  const done = (nb.steps ?? []).filter((s) => s.status === 'done' || s.status === 'met');
  const afterFind = (s: NotebookStep) => done.some((f) => f.kind === 'find' && done.indexOf(f) < done.indexOf(s));
  return done.filter((s) => s.kind === 'profile' || s.kind === 'read' || s.kind === 'find' || s.kind === 'write' || ((s.kind === 'source' || s.kind === 'check') && afterFind(s)));
}

/**
 * The steps that work from what you gave the notebook and have already run:
 * with a profile or read step, that and what's written from it (a search
 * isn't run again for a file about one person, or for who a page is for);
 * else every step an update runs. Pure.
 */
export function givenUpdateSteps(nb: Pick<Notebook, 'steps'>): NotebookStep[] {
  const steps = updateSteps(nb);
  const own = (s: NotebookStep) => s.kind === 'profile' || s.kind === 'read';
  return steps.some(own) ? steps.filter((s) => own(s) || s.kind === 'write') : steps;
}

/**
 * What you gave it that its steps haven't worked from: given, read again or
 * corrected after the last of those steps started. None when nothing has
 * run yet (its first run reads it) or while it's running. Pure.
 */
export function givenNotUsed(nb: Pick<Notebook, 'given' | 'steps'>, passes: ReadonlyArray<{ startedAt: string; stepId?: string }>): { given: NotebookGiven[]; steps: NotebookStep[] } {
  const steps = givenUpdateSteps(nb);
  const ids = new Set(steps.map((s) => s.id));
  const last = passes.filter((p) => p.stepId && ids.has(p.stepId)).map((p) => p.startedAt).sort().pop();
  if (!last || (nb.steps ?? []).some((s) => s.status === 'running')) return { given: [], steps };
  return { given: givenNewSince(nb, last), steps };
}

/** Run those steps again with what you added: one alone is that step's own again, more are an update of just them. */
export function updateWithGiven(ctx: Ctx, notebookId: string): { started: boolean; reason?: string; steps?: NotebookStep[] } {
  const nb = stores(ctx).get(notebookId);
  if (!nb) return { started: false, reason: 'No such notebook.' };
  const steps = givenUpdateSteps(nb);
  if (!steps.length) return { started: false, reason: 'Nothing has run yet: its first step reads what you added.' };
  if (steps.length === 1) { const a = searchAgain(ctx, notebookId, { stepId: steps[0].id }); return { started: a.started, ...(a.reason ? { reason: a.reason } : {}), steps }; }
  return updateBriefing(ctx, notebookId, { only: steps.map((s) => s.id) });
}

/**
 * Update a notebook: Look again, Search again, source and check the new
 * ones, and Write again, each done step of those kinds once more in the
 * notebook's order, as one run (Stop stops it between steps); then one
 * message in the conversation with what's new since the last run. Source
 * and check steps work only on what this update found; decide steps and
 * your picks stay as they are. Needs two of them: one alone is that step's
 * own again.
 */
export function updateBriefing(ctx: Ctx, notebookId: string, opts: { only?: readonly string[] } = {}): { started: boolean; reason?: string; steps?: NotebookStep[] } {
  const store = stores(ctx);
  const nb = store.get(notebookId);
  if (!nb) return { started: false, reason: 'No such notebook.' };
  const closed = notebookClosedReason(nb, 'update it');
  if (closed) return { started: false, reason: closed };
  if (ctx.notebookPipelines?.has(notebookId)) return { started: false, reason: 'It’s already running.' };
  // `only`: just these steps of the ones an update runs (what you added reaches the profile and the write-up, not a new search).
  const steps = updateSteps(nb).filter((s) => !opts.only || opts.only.includes(s.id));
  if (steps.length < 2) return { started: false, reason: steps.length ? `Only ${steps[0].title} can run again; use its own button.` : 'Nothing has run yet to update: start its first step.' };
  const all = nb.steps!;
  const running: { agentId: string; step: number; of: number; startedAt: number; runId?: string; stopped?: boolean; again: boolean } = { agentId: NOTEBOOK_RESEARCHER_ID, step: all.indexOf(steps[0]) + 1, of: all.length, startedAt: Date.now(), again: true };
  ctx.notebookPipelines ??= new Map();
  ctx.notebookPipelines.set(notebookId, running);
  // What it had before: the check step checks only what this update finds.
  const had = new Set(store.entries(notebookId, 1000).filter((e) => e.kind === 'option').map((e) => e.id));
  inBackground(ctx, 'notebook-steps', (async () => {
    const said: string[] = [];
    for (const step of steps) {
      if (running.stopped) { said.push(`You stopped it before **${step.title}**.`); break; }
      running.step = all.indexOf(step) + 1;
      if (step.kind === 'profile' || step.kind === 'read') {
        running.agentId = step.kind === 'read' ? SITE_READER_ID : NOTEBOOK_RESEARCHER_ID;
        said.push(await lookAgain(ctx, store, notebookId, step, true));
        continue;
      }
      // A check before an answer or write-up: the sources this update found (and any not traced yet) are traced, as its Check does (no agent needed).
      const traces = step.kind === 'check' && writesAnswer(store.get(notebookId));
      if (traces) {
        await tracingNow(notebookId);
        const pending = answerTracePages(store.entries(notebookId, 1000)).filter((e) => !e.trace).length;
        if (pending) {
          const t = await traceAnswerSources(store, notebookId, ctx.notebookTrace);
          const left = answerTracePages(store.entries(notebookId, 1000));
          store.updateStep(notebookId, step.id, { note: `${String(left.filter((e) => e.trace).length)} of ${String(left.length)} sources traced` });
          store.noteRun(notebookId, `${step.title}: ${traceWords(t)}`);
          said.push(`Traced the new sources (**${step.title}**): ${traceWords(t)}.`);
        }
        // One with no checks of its own (the answer's check is the trace): nothing more to do.
        if (!store.get(notebookId)?.checks.length) continue;
      }
      const agent = stepAgent(ctx, step, notebookId);
      if (!agent.agentId) { said.push(`Skipped **${step.title}**: ${agent.reason ?? 'it has no agent'}.`); continue; }
      running.agentId = agent.agentId;
      if (step.kind === 'check') { said.push(await checkNew(ctx, store, notebookId, step, agent.agentId, had)); continue; }
      if (step.kind === 'source') { said.push(await sourceNew(ctx, store, notebookId, step, agent.agentId, had)); continue; }
      if (step.kind !== 'find') { said.push(await writeAgain(ctx, store, notebookId, step)); continue; }
      said.push(await runAgain(ctx, store, notebookId, step, agent.agentId, true));
      // What the profile still hasn't found about their company, looked for again with the pages just found
      // (as a first run does when its find step ends), before the write-up is written. None once the budget is spent.
      if (questionSpend(ctx, store, notebookId) < questionBudget(ctx)) {
        const filled = await fillProfileGaps(ctx, store, notebookId).catch(() => undefined);
        if (filled) { store.noteRun(notebookId, filled); said.push(filled); }
      }
    }
    return said;
  })().then((said) => {
    const now = store.get(notebookId);
    const threadId = now && ctx.inboxStore ? notebookThread(ctx, now) : undefined;
    if (!now || !threadId) return;
    const w = whatsNew(now, store.entries(notebookId, 1000), store.passes(notebookId, 60));
    const news = w ? whatsNewSummary(w) : '';
    // A step's own list ("1 new option in the notebook:\n- …") goes on its line.
    const line = (x: string) => x.replace(/:\n- /, ': ').replace(/\n- /g, '; ').replace(/\n/g, ' ');
    const words = `Updated **${now.title}** (${steps.map((s) => s.title).join(', then ')}).${news ? `\n\n${news}` : ''}\n\n${said.map((x) => `- ${line(x)}`).join('\n')}`;
    const msg = ctx.inboxStore!.addResponse(threadId, 'triage', words);
    publishInboxEvent(ctx, threadId, 'message:created', { responseId: msg.id, role: 'triage', body: msg.body, createdAt: msg.createdAt });
    reopenForStepNews(ctx, threadId);
  }).catch((err: unknown) => {
    try { store.noteRun(notebookId, `Update: ${err instanceof Error ? err.message.slice(0, 160) : 'it failed'}`); } catch { /* the notebook is gone */ }
  }).finally(() => {
    ctx.notebookPipelines?.delete(notebookId);
    settleThread(ctx, notebookId);
    traceOnItsOwn(ctx, store, notebookId);
    reconcileStepCards(ctx, notebookId);
  }));
  return { started: true, steps };
}

/** Whether a notebook writes an answer or a write-up (its sources are traced before it does). */
const writesAnswer = (nb: Notebook | undefined): boolean => !!nb?.steps?.some((s) => s.kind === 'write' && (s.shape === 'answer' || s.shape === 'writeup'));

/**
 * A done check step, for the options an update found (not in `had`): one
 * run of its agent on just those, still to check (in its top N, when it has
 * one); the step stays where it is.
 */
/** How checking some of the options reads: the ones an update found, or the ones you corrected. */
const NEW_ONES = { these: 'the new ones', each: 'new', none: 'Nothing new to check' };
const CORRECTED = { these: 'what you corrected', each: 'corrected', none: 'Nothing left to check on what you corrected' };
const CHANGED = { these: 'against the changed check', each: '', none: 'Nothing to check against the changed check' };

async function checkNew(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep, agentId: string, had: ReadonlySet<string>, words = NEW_ONES, focus?: ReadonlyMap<string, ReadonlySet<string>>): Promise<string> {
  let nb = store.get(notebookId)!;
  const where = step.top ? ` in the top ${String(step.top)}` : '';
  if (!nb.checks.length) return `Skipped **${step.title}**: the notebook has no checks.`;
  const entries = store.entries(nb.id, 1000);
  // The new ones (by id: two options can share a short name) with checks left, in its top N.
  const left = (n: Notebook, es: readonly NotebookEntry[]) => {
    const ranked = rankOptions(n, notebookViewData(n, es).notebook.options).filter((o) => !o.ruledOut);
    return (step.top ? ranked.slice(0, step.top) : ranked).filter((o) => !had.has(o.id)).map((o) => ({ o, checks: checksLeft(n, o) })).filter((x) => x.checks.length);
  };
  const todo = left(nb, entries);
  if (!todo.length) return `${words.none}${where} (**${step.title}**).`;
  const missing = todo.map((x) => `${x.o.name} — ${x.checks.join(', ')}`);
  const ids = new Set(todo.map((x) => x.o.id));
  const p = stepProgress(nb, entries, step);
  // Its agent is given just those.
  const ask = entries.filter((e) => e.kind !== 'option' || ids.has(e.id));
  const passId = store.startPass(nb.id, 'pipeline', undefined, { stepId: step.id });
  const running = ctx.notebookPipelines?.get(notebookId);
  const run = await runAgent(ctx, agentId, (a) => pipelineInputs(a, nb, ask, { step, want: todo.length, have: 0, missing }), (runId) => { if (running) running.runId = runId; }, nb.id);
  store.addRunToPass(passId, run.id);
  if (run.status === 'cancelled' || running?.stopped) {
    store.finishPass(passId, `${agentId}: stopped`);
    return `You stopped checking ${words.these} (**${step.title}**).`;
  }
  if (run.status !== 'completed') {
    const why = `${agentId}: ${run.status}${run.error ? ` (${run.error.slice(0, 80)})` : ''}`;
    store.finishPass(passId, why);
    return `Checking ${words.these} (**${step.title}**) didn't finish (${why}).`;
  }
  const out = await keep(ctx, store, nb, agentId, run.id, run.result ?? '');
  store.finishPass(passId, passNote(agentId, out));
  nb = store.get(notebookId)!;
  // Still open: one with checks left (with `focus`, the checks it was asked about again, when it names them; a check open before isn't held against it).
  const after = new Map(left(nb, store.entries(nb.id, 1000)).filter((x) => ids.has(x.o.id)).map((x) => [x.o.id, x.checks.map((c) => c.toLowerCase())]));
  const open = todo.filter(({ o }) => {
    const now = after.get(o.id) ?? [];
    const asked = [...(focus?.get(o.id) ?? [])].map((c) => c.toLowerCase());
    return asked.length ? asked.some((c) => now.includes(c)) : now.length > 0;
  }).length;
  const done = `${String(todo.length - open)} of ${String(todo.length)}${words.each ? ` ${words.each}` : ''} checked`;
  store.noteRun(notebookId, `${step.title}: ${done}`);
  return `Checked ${words.these}${where} (**${step.title}**, with ${agentId}): ${done}${open ? `, ${String(open)} still open` : ''}.`;
}

/**
 * Check these options again (a fact they rested on was corrected), with the
 * notebook's check step and its agent: just the checks they have left, in
 * or out of its top N. `'all'`: a check changed, so every option in the
 * running (in its top N) is checked on what it has left. The caller holds
 * the notebook's run. Never throws.
 */
export async function recheckOptions(ctx: Ctx, notebookId: string, ids: readonly string[] | 'all', focus?: ReadonlyMap<string, ReadonlySet<string>>): Promise<string> {
  const store = stores(ctx);
  const nb = store.get(notebookId);
  const step = nb?.steps?.find((s) => s.kind === 'check');
  if (!nb || !step) return 'there is no check step to check it again';
  if (nb.archivedAt) return 'the notebook is archived, so nothing was checked again';
  const agent = stepAgent(ctx, step, notebookId);
  if (!agent.agentId) return `couldn't check it again: ${agent.reason ?? 'the check step has no agent'}`;
  const want = new Set(ids === 'all' ? [] : ids);
  const had = new Set(ids === 'all' ? [] : store.entries(notebookId, 1000).filter((e) => e.kind === 'option' && !want.has(e.id)).map((e) => e.id));
  try {
    return ids === 'all'
      ? await checkNew(ctx, store, notebookId, step, agent.agentId, had, CHANGED)
      : await checkNew(ctx, store, notebookId, { ...step, top: undefined }, agent.agentId, had, CORRECTED, focus);
  } catch (err) {
    return `couldn't check it again: ${err instanceof Error ? err.message.slice(0, 120) : 'it failed'}`;
  }
}

/**
 * A done source step, for the options an update found (not in `had`): the
 * facts it looks up, for just those still missing some (in its top N, when
 * it has one). An agent that reads each option's own page runs once per
 * new page; another runs once for them all. The step stays where it is.
 */
async function sourceNew(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep, agentId: string, had: ReadonlySet<string>): Promise<string> {
  const nb = store.get(notebookId)!;
  const where = step.top ? ` in the top ${String(step.top)}` : '';
  const entries = store.entries(nb.id, 1000);
  const jobs = sourceJobs(nb, entries, step).filter((j) => !had.has(j.entryId));
  if (!jobs.length) return `Nothing new to source${where} (**${step.title}**).`;
  const facts = (ids: ReadonlySet<string>) => sourceJobs(store.get(notebookId)!, store.entries(notebookId, 1000), step).filter((j) => ids.has(j.entryId)).reduce((n, j) => n + j.missing.length, 0);
  const ids = new Set(jobs.map((j) => j.entryId));
  const wanted = facts(ids);
  const passId = store.startPass(nb.id, 'pipeline', undefined, { stepId: step.id });
  const installed = ctx.agentStore.getAgent(agentId);
  const perItem = installed ? perItemInputs(installed) : undefined;
  if (perItem) {
    const withPage = jobs.filter((j) => j.link).slice(0, PER_ITEM_MAX);
    const r = await readPages(ctx, store, notebookId, agentId, perItem, withPage, passId);
    const words = `read ${String(r.read)} of ${String(withPage.length)} new page${withPage.length === 1 ? '' : 's'}, ${String(r.factsSet)} fact${r.factsSet === 1 ? '' : 's'}${r.blocked.size ? `; ${[...r.blocked].join(', ')} blocked the reader` : ''}${r.gone.length ? `; ${String(r.gone.length)} gone, ruled out` : ''}${r.stopped ? '; you stopped it' : ''}`;
    store.finishPass(passId, `${agentId}: ${words}`);
    store.noteRun(notebookId, `${step.title}, the new ones: ${words}`);
    return `Sourced the new ones${where} (**${step.title}**, with ${agentId}): ${words}.`;
  }
  // Its agent is given just those, and what each still needs.
  const p = stepProgress(nb, entries, step);
  const missing = jobs.map((j) => `${j.name} — ${j.missing.map((f) => f.label.toLowerCase()).join(', ')}`);
  const ask = entries.filter((e) => e.kind !== 'option' || ids.has(e.id));
  const running = ctx.notebookPipelines?.get(notebookId);
  const run = await runAgent(ctx, agentId, (a) => pipelineInputs(a, nb, ask, { step, want: wanted, have: 0, missing }), (runId) => { if (running) running.runId = runId; }, nb.id);
  store.addRunToPass(passId, run.id);
  if (run.status === 'cancelled' || running?.stopped) {
    store.finishPass(passId, `${agentId}: stopped`);
    return `You stopped sourcing the new ones (**${step.title}**).`;
  }
  if (run.status !== 'completed') {
    const why = `${agentId}: ${run.status}${run.error ? ` (${run.error.slice(0, 80)})` : ''}`;
    store.finishPass(passId, why);
    return `Sourcing the new ones (**${step.title}**) didn't finish (${why}).`;
  }
  const out = await keep(ctx, store, nb, agentId, run.id, run.result ?? '');
  store.finishPass(passId, passNote(agentId, out));
  const found = wanted - facts(ids);
  const done = `${String(found)} of ${String(wanted)} facts for ${String(jobs.length)} new`;
  store.noteRun(notebookId, `${step.title}: ${done}`);
  return `Sourced the new ones${where} (**${step.title}**, with ${agentId}): ${done}.`;
}

/** A done write step, once more: what it wrote this time (the run's note). */
async function writeAgain(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep): Promise<string> {
  const passId = store.startPass(notebookId, 'pipeline', undefined, { stepId: step.id });
  const said = await writeBriefing(ctx, store, notebookId, step, (runId) => store.addRunToPass(passId, runId));
  store.finishPass(passId, `${NOTEBOOK_WRITER_ID}, again: ${sentenceOf(said) || 'wrote'}`);
  store.noteRun(notebookId, `${step.title}, again: ${said.join('; ')}`);
  // Written once more: its parts may have changed (a new diagram, a table gone), so the page is composed again.
  if (WRITTEN_SHAPES.has(step.shape ?? '')) inBackground(ctx, 'pageAfterWritten', pageAfterWritten(ctx, store, notebookId).catch(() => undefined));
  return `Wrote again (**${step.title}**)${said.length ? `: ${said.join('; ')}` : ''}.`;
}

/** The write shapes the page is composed around (talking points have their own page). */
const WRITTEN_SHAPES = new Set(['answer', 'plan', 'writeup']);

/** A done write-up step (a shortlist written up), when the notebook has one. */
const writeupStep = (nb: Notebook): NotebookStep | undefined => nb.steps?.find((s) => s.kind === 'write' && s.shape === 'writeup' && s.status === 'done');

/**
 * Decided (or picks changed): a shortlist's write-up is written once more
 * so it says why these, leaving the steps where they are. Nothing when the
 * notebook has no done write-up step or is already running.
 */
export function rewriteAfterDecide(ctx: Ctx, notebookId: string): { started: boolean; reason?: string } {
  const store = stores(ctx);
  const nb = store.get(notebookId);
  if (!nb) return { started: false, reason: 'No such notebook.' };
  if (nb.archivedAt) return { started: false, reason: notebookClosedReason(nb, 'write it up again') };
  const step = writeupStep(nb);
  if (!step) return { started: false, reason: 'The notebook has no write-up to write again.' };
  if (ctx.notebookPipelines?.has(notebookId)) return { started: false, reason: 'It’s already running.' };
  const writer = stepAgent(ctx, step, nb.id);
  if (!writer.agentId) return { started: false, reason: writer.reason };
  const index = (nb.steps ?? []).findIndex((s) => s.id === step.id);
  ctx.notebookPipelines ??= new Map();
  ctx.notebookPipelines.set(notebookId, { agentId: NOTEBOOK_WRITER_ID, step: index + 1, of: nb.steps!.length, startedAt: Date.now(), again: true });
  inBackground(ctx, 'writeAgain', writeAgain(ctx, store, nb.id, step).then(() => {
    store.noteRun(notebookId, `${step.title}: written again now that you decided`);
  }).catch(() => undefined).finally(() => {
    ctx.notebookPipelines?.delete(notebookId);
    settleThread(ctx, notebookId);
    reconcileStepCards(ctx, notebookId);
  }));
  return { started: true };
}

/**
 * Strike one talking point (its place and words) and have the writer write
 * a new one there, leaving the others as they are. Runs like Write again:
 * the notebook's one run at a time.
 */
export function replaceTalkingPoint(ctx: Ctx, notebookId: string, at: number, text: string): { started: boolean; reason?: string } {
  const store = stores(ctx);
  const nb = store.get(notebookId);
  if (!nb) return { started: false, reason: 'No such notebook.' };
  const closed = notebookClosedReason(nb, 'change its talking points');
  if (closed) return { started: false, reason: closed };
  if (ctx.notebookPipelines?.has(notebookId)) return { started: false, reason: 'It’s already running. Try again when it’s done.' };
  if (nb.briefing?.points[at]?.text !== text) return { started: false, reason: 'That point has changed since. Nothing was struck.' };
  const step = nb.steps?.find((s) => s.kind === 'write' && !s.shape);
  if (!step) return { started: false, reason: 'The notebook has no step that writes talking points.' };
  const writer = stepAgent(ctx, step, nb.id);
  if (!writer.agentId) return { started: false, reason: writer.reason };
  const index = (nb.steps ?? []).findIndex((s) => s.id === step.id);
  ctx.notebookPipelines ??= new Map();
  ctx.notebookPipelines.set(notebookId, { agentId: NOTEBOOK_WRITER_ID, step: index + 1, of: nb.steps!.length, startedAt: Date.now(), again: true });
  // Not a pass of the step: one point isn't a rewrite (What's new compares whole writes).
  inBackground(ctx, 'swapTalkingPoint', swapTalkingPoint(ctx, store, notebookId, step, at, text).then((said) => {
    store.noteRun(notebookId, `${step.title}, a new point: ${said.join('; ')}`);
  }).catch(() => undefined).finally(() => {
    ctx.notebookPipelines?.delete(notebookId);
    settleThread(ctx, notebookId);
    reconcileStepCards(ctx, notebookId);
  }));
  return { started: true };
}

/** A done profile step, once more: what it learned this time, said in the conversation (unless `quiet`: the update says it). */
async function lookAgain(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep, quiet = false): Promise<string> {
  const passId = store.startPass(notebookId, 'pipeline', undefined, { stepId: step.id });
  // A read step reads its page again (it may have changed); a profile step learns about them again.
  const reads = step.kind === 'read';
  const notes = await (reads ? readSite : learnAbout)(ctx, store, notebookId, step, (runId) => store.addRunToPass(passId, runId));
  store.finishPass(passId, `${reads ? SITE_READER_ID : NOTEBOOK_RESEARCHER_ID}, again: ${sentenceOf(notes) || (reads ? 'read' : 'looked')}`);
  const did = reads ? 'Read again' : 'Looked again';
  const words = notes.length ? `${did} (**${step.title}**): ${notes.join('; ')}.` : `${did} (**${step.title}**): ${reads ? "sua's site reader" : "sua's researcher"} didn't answer. Nothing changed.`;
  store.noteRun(notebookId, `${step.title}, again: ${words.replace(/\*\*/g, '')}`);
  const nb = store.get(notebookId);
  const threadId = nb && ctx.inboxStore && !quiet ? notebookThread(ctx, nb) : undefined;
  if (threadId) {
    const msg = ctx.inboxStore!.addResponse(threadId, 'triage', words);
    publishInboxEvent(ctx, threadId, 'message:created', { responseId: msg.id, role: 'triage', body: msg.body, createdAt: msg.createdAt });
    reopenForStepNews(ctx, threadId);
  }
  return words;
}

/** One more run of a met or done find step's agent, for as many new ones as its goal; then say what's new (unless `quiet`). */
async function runAgain(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep, agentId: string, quiet = false): Promise<string> {
  let nb = store.get(notebookId)!;
  const had = new Set(store.entries(nb.id, 1000).filter((e) => e.kind === 'option').map((e) => e.id));
  const p = stepProgress(nb, store.entries(nb.id, 1000), step);
  const passId = store.startPass(nb.id, 'pipeline', undefined, { stepId: step.id });
  const running = ctx.notebookPipelines?.get(notebookId);
  const entries = store.entries(nb.id, 1000);
  const run = await runAgent(ctx, agentId, (a) => pipelineInputs(a, nb, entries, { step, want: p.have + p.want, have: p.have, missing: [] }), (runId) => { if (running) running.runId = runId; }, nb.id);
  store.addRunToPass(passId, run.id);
  let words: string;
  if (run.status === 'cancelled' || running?.stopped) {
    store.finishPass(passId, `${agentId}: stopped`);
    words = `You stopped the new search for **${step.title}**.`;
  } else if (run.status !== 'completed') {
    const why = `${agentId}: ${run.status}${run.error ? ` (${run.error.slice(0, 80)})` : ''}`;
    store.finishPass(passId, why);
    words = `The new search for **${step.title}** didn't finish (${why}). Nothing in the notebook changed.`;
  } else {
    const out = await keep(ctx, store, nb, agentId, run.id, run.result ?? '');
    const short = shortSteps(ctx.runStore.listNodeExecutions(run.id));
    store.finishPass(passId, `${passNote(agentId, out)}${short ? ` (${short})` : ''}`);
    nb = store.get(notebookId)!;
    const fresh = store.entries(nb.id, 1000).filter((e) => e.kind === 'option' && !had.has(e.id));
    const names = fresh.slice(0, 6).map((e) => `- ${e.title}`).join('\n');
    words = fresh.length
      ? `Searched again (**${step.title}**, with ${agentId}): ${String(fresh.length)} new ${fresh.length === 1 ? 'option' : 'options'} in the notebook:\n${names}${fresh.length > 6 ? `\n- and ${String(fresh.length - 6)} more` : ''}`
      : `Searched again (**${step.title}**, with ${agentId}): nothing new${out.refreshed ? `; ${String(out.refreshed)} it already has turned up again` : ''}.`;
    if (short) words += ` Part of the search didn't finish: ${short}.`;
  }
  store.noteRun(notebookId, `${step.title}, again: ${words.split('\n')[0].replace(/\*\*/g, '')}`);
  const threadId = ctx.inboxStore && !quiet ? notebookThread(ctx, nb) : undefined;
  if (threadId) {
    const msg = ctx.inboxStore!.addResponse(threadId, 'triage', words);
    publishInboxEvent(ctx, threadId, 'message:created', { responseId: msg.id, role: 'triage', body: msg.body, createdAt: msg.createdAt });
    reopenForStepNews(ctx, threadId);
  }
  return words;
}

/** Run a step's agent to the end (a test's stand-in for the checker answers at once). */
async function runAgent(ctx: Ctx, agentId: string, inputs: (agent: Pick<Agent, 'inputs'>) => Record<string, string>, onRunId?: (runId: string) => void, notebookId?: string): Promise<{ id: string; status: string; result?: string; error?: string }> {
  const fake = agentId === NOTEBOOK_CHECKER_ID ? ctx.notebookCheckerRun : agentId === NOTEBOOK_FINDER_ID ? ctx.notebookFinderRun : undefined;
  if (fake) {
    const result = await fake(inputs({ inputs: agentId === NOTEBOOK_CHECKER_ID ? CHECKER_INPUTS : FINDER_INPUTS }));
    return { id: randomUUID(), status: result ? 'completed' : 'failed', ...(result ? { result } : { error: 'no answer' }) };
  }
  // A notebook an experiment is running may have its step's agent swapped: another version, or another model (ADR-0079).
  const agent = agentForCopy(ctx, notebookId, ctx.agentStore.getAgent(agentId)!);
  const run = await runDispatchedAgentToTerminal(ctx, agent, inputs(agent), onRunId);
  return { id: run.id, status: run.status, ...(run.result ? { result: run.result } : {}), ...(run.error ? { error: run.error } : {}) };
}

async function runStep(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep, agentId: string): Promise<void> {
  const agent = { id: agentId };
  const notes: string[] = [];
  // A check after a trace that's running on its own: it waits for it, so no page is read twice.
  if (step.kind === 'check') await tracingNow(notebookId);
  let nb = store.get(notebookId)!;
  let before = stepProgress(nb, store.entries(nb.id, 1000), step);
  // Already there (a search earlier found enough): no run needed. A profile step runs whenever it's started (to learn more, or find their photo).
  if (before.met && step.kind !== 'profile' && step.kind !== 'read' && step.kind !== 'write') return finish(ctx, store, notebookId, step, before, ['its goal was already met']);
  // A write step: sua's writer writes the talking points from what the notebook has (lib/notebook-write.ts); like a profile step, it runs whenever it's started (to write them again).
  if (step.kind === 'write') {
    let tries = step.tries + 1;
    // Its run is a pass of its own (How it was made shows it under the step).
    const passId = store.startPass(nb.id, 'pipeline', undefined, { stepId: step.id });
    let wrote = await writeBriefing(ctx, store, notebookId, step, (runId) => store.addRunToPass(passId, runId));
    store.finishPass(passId, `${NOTEBOOK_WRITER_ID}: ${sentenceOf(wrote) || 'wrote'}`);
    nb = store.get(notebookId)!;
    let now = stepProgress(nb, store.entries(nb.id, 1000), step);
    // Its writer failed (timed out, or came back with nothing readable): one more try before it stops and asks. Not when there was nothing to write from.
    if (!now.met && !ctx.notebookStepsWait && !ctx.notebookPipelines?.get(notebookId)?.stopped && wrote.some((w) => w.startsWith(`${NOTEBOOK_WRITER_ID}:`))) {
      tries++;
      const again = store.startPass(nb.id, 'pipeline', undefined, { stepId: step.id });
      const first = sentenceOf(wrote);
      wrote = await writeBriefing(ctx, store, notebookId, step, (runId) => store.addRunToPass(again, runId));
      store.finishPass(again, `${NOTEBOOK_WRITER_ID}: ${sentenceOf(wrote) || 'wrote'}`);
      wrote = [...wrote, `second try, after ${first ?? 'the first failed'}`];
      nb = store.get(notebookId)!;
      now = stepProgress(nb, store.entries(nb.id, 1000), step);
    }
    store.updateStep(nb.id, step.id, { tries, note: progressWords(step, now) });
    return finish(ctx, store, notebookId, { ...step, tries }, now, wrote, !now.met, sentenceOf(wrote));
  }
  // A notebook with options that also writes an answer or a write-up: its source pages are traced first, in code,
  // then its options are checked as before (ADR-0082). Traced and checked already: done.
  if (step.kind === 'check' && agentId === NOTEBOOK_CHECKER_ID && before.unit !== 'sources traced' && before.missing.some((m) => m.startsWith('source not traced yet'))) {
    await traceAnswerSources(store, notebookId, ctx.notebookTrace);
    nb = store.get(notebookId)!;
    before = stepProgress(nb, store.entries(nb.id, 1000), step);
    if (before.met) return finish(ctx, store, notebookId, step, before, ['its sources traced; its options were already checked']);
  }
  // An answer's check step: no options to check, so it traces the answer's sources, each quote looked for on its page, in code (ADR-0082).
  if (step.kind === 'check' && agentId === NOTEBOOK_CHECKER_ID && before.unit === 'sources traced') {
    const tries = step.tries + 1;
    const traced = await traceAnswerSources(store, notebookId, ctx.notebookTrace);
    nb = store.get(notebookId)!;
    const now = stepProgress(nb, store.entries(nb.id, 1000), step);
    store.updateStep(nb.id, step.id, { tries, note: progressWords(step, now) });
    return finish(ctx, store, notebookId, { ...step, tries }, now, [traceWords(traced)], now.have <= before.have, traceWords(traced));
  }
  // A read step: sua's site reader reads the page as a first-time visitor does (lib/notebook-site-read.ts).
  if (step.kind === 'read') {
    const tries = step.tries + 1;
    const passId = store.startPass(nb.id, 'pipeline', undefined, { stepId: step.id });
    const read = await readSite(ctx, store, notebookId, step, (runId) => store.addRunToPass(passId, runId));
    store.finishPass(passId, `${SITE_READER_ID}: ${sentenceOf(read) || 'read'}`);
    nb = store.get(notebookId)!;
    const now = stepProgress(nb, store.entries(nb.id, 1000), step);
    store.updateStep(nb.id, step.id, { tries, note: progressWords(step, now) });
    return finish(ctx, store, notebookId, { ...step, tries }, now, read, !now.met, sentenceOf(read));
  }
  // A profile step: sua's researcher learns about who the notebook is about (lib/notebook-profile.ts).
  if (step.kind === 'profile') {
    const tries = step.tries + 1;
    const passId = store.startPass(nb.id, 'pipeline', undefined, { stepId: step.id });
    const learned = await learnAbout(ctx, store, notebookId, step, (runId) => store.addRunToPass(passId, runId));
    store.finishPass(passId, `${NOTEBOOK_RESEARCHER_ID}: ${sentenceOf(learned) || 'looked'}`);
    nb = store.get(notebookId)!;
    const now = stepProgress(nb, store.entries(nb.id, 1000), step);
    store.updateStep(nb.id, step.id, { tries, note: progressWords(step, now) });
    return finish(ctx, store, notebookId, { ...step, tries }, now, learned, now.have <= before.have, sentenceOf(learned));
  }
  // A source step whose agent reads one item's page a run: once per option.
  const installed = ctx.agentStore.getAgent(agentId);
  const perItem = step.kind === 'source' && installed ? perItemInputs(installed) : undefined;
  if (perItem) return runPerItem(ctx, store, notebookId, step, agentId, perItem, before);
  let tries = step.tries;
  // Whether any run this press got it closer: none did (they found nothing
  // new, failed, or you stopped one) means its agent may not be able to.
  let gained = false;
  let stopped = false;
  let last: StepTry | undefined;
  // Its last try got it no closer (else it ran out of tries this press while still getting closer).
  let noCloser = false;
  // A find step whose options all came from one site gets one try elsewhere (fix for checks that can't read that site).
  let spreadTried = false;
  let spreadNote = '';
  let spreadHad = 0;
  let overBudget = '';
  // A find step for a recommendation that has its count looks once more for better ones (other variants), and again while a pass adds any.
  let betterTries = 0;
  let betterHad = 0;
  // A find step that got no closer gets one wider try (no site or publisher limits, broader words) before it stops and asks.
  let widened = false;
  for (let i = 0; i < MAX_TRIES; i++) {
    // Another try costs money: none once the question has spent its budget (write steps return earlier: never held back).
    if (i > 0) {
      const spent = questionSpend(ctx, store, notebookId);
      const budget = questionBudget(ctx);
      if (spent >= budget) { overBudget = `It reached its budget for this question (${usd(spent)} of ${usd(budget)}).`; notes.push(`stopped at ${usd(spent)} of its ${usd(budget)} budget`); break; }
    }
    tries++;
    const passId = store.startPass(nb.id, 'pipeline', undefined, { stepId: step.id });
    const entries = store.entries(nb.id, 1000);
    // Stop (the header's, while it runs) reaches this run through its id.
    const running = ctx.notebookPipelines?.get(notebookId);
    const run = await runAgent(ctx, agentId, (a) => pipelineInputs(a, nb, entries, { step, want: before.want, have: before.have, missing: before.missing }), (runId) => { if (running) running.runId = runId; }, nb.id);
    store.addRunToPass(passId, run.id);
    // You stopped it: the step stops too, rather than starting another try.
    if (run.status === 'cancelled' || running?.stopped) {
      store.finishPass(passId, `${agent.id}: stopped`);
      notes.push('you stopped it');
      store.updateStep(nb.id, step.id, { tries });
      stopped = true;
      last = { status: 'stopped' };
      break;
    }
    if (run.status !== 'completed') {
      const why = `${agent.id}: ${run.status}${run.error ? ` (${run.error.slice(0, 80)})` : ''}`;
      store.finishPass(passId, why);
      notes.push(why);
      store.updateStep(nb.id, step.id, { tries });
      last = { status: 'failed', error: run.error ?? run.status };
      continue;
    }
    const out = await keep(ctx, store, nb, agent.id, run.id, run.result ?? '');
    // A run can complete with some of its own steps unfinished (optional ones) or cut short: say so.
    const short = shortSteps(ctx.runStore.listNodeExecutions(run.id));
    const note = `${passNote(agent.id, out)}${short ? ` (${short})` : ''}`;
    store.finishPass(passId, note);
    notes.push(note);
    last = { status: 'completed', out, ...(short ? { short } : {}) };
    // It needs something the notebook doesn't have: another try would only ask again.
    // The notebook asks you for it (a paste box at the top of its page), unless you already chose to go on without it.
    if (out.needs) { store.addGiven(notebookId, { label: out.needs, why: `${step.title} depends on it.` }); noCloser = true; break; }
    nb = store.get(notebookId)!;
    const now = stepProgress(nb, store.entries(nb.id, 1000), step);
    store.updateStep(nb.id, step.id, { tries, note: progressWords(step, now) });
    if (now.met) {
      // Enough, but from one site with a check still to come: one more try elsewhere before going on (a check that can't read that site confirms nothing).
      const spread = step.kind === 'find' && !spreadTried && i < MAX_TRIES - 1 ? findSpread(nb, store.entries(nb.id, 1000), step) : undefined;
      if (!spread) {
        // A recommendation doesn't stop at its count: the best one may be a search it hasn't made (another player, maker or era).
        const lookForBetter = step.kind === 'find' && i < MAX_TRIES - 1 && asksForPick(nb) && !ctx.notebookStepsWait && (betterTries === 0 || now.have > betterHad);
        if (lookForBetter) {
          if (betterTries) notes.push(`${String(now.have - betterHad)} more that fit: one more pass`);
          else notes.push('it has its count: one more pass for better ones');
          betterTries++;
          betterHad = now.have;
          before = { ...now, met: false, missing: [BETTER_SEARCH] };
          gained = true;
          continue;
        }
        if (betterTries) notes.push(now.have > betterHad ? `${String(now.have - betterHad)} more that fit from the last pass` : 'the last pass found none better, so it stopped looking');
        if (spreadNote && step.kind === 'find') notes.push(spreadWords(now.have - spreadHad, spreadNote, findSpread(nb, store.entries(nb.id, 1000), step, true)));
        return finish(ctx, store, notebookId, { ...step, tries }, now, notes);
      }
      spreadTried = true;
      spreadNote = spread.host;
      spreadHad = now.have;
      notes.push(`${String(spread.over + Math.ceil(now.want / 2))} of them from ${spread.host}: one more try elsewhere`);
      before = { ...now, met: false, have: now.have - spread.over, missing: [`${String(spread.over)} more from somewhere other than ${spread.host}`] };
      gained = true;
      continue;
    }
    // A run that got it no closer: another try with the same job won't either.
    // Closer: more done, or anything still needed changed (a fact found, a check ticked, an option ruled out).
    // A check step is judged by its option-by-check pairs: a try that settles under a quarter of the open ones (and checks no option through) is its last.
    const closer = step.kind === 'check' && before.cells && now.cells
      // Straight through to a write-up, only a try that settled half of what was open earns another: the answer waits on each one.
      ? (goesOnPastShortCheck(ctx, nb, step) ? false : now.have > before.have) || before.cells.open - now.cells.open >= Math.max(1, Math.ceil(before.cells.open * (goesOnPastShortCheck(ctx, nb, step) ? CHECK_PROGRESS_SHARE_STRAIGHT : CHECK_PROGRESS_SHARE)))
      : now.have > before.have || now.missing.join('\n') !== before.missing.filter((m) => m !== WIDER_SEARCH).join('\n');
    before = now;
    if (!closer) {
      if (step.kind === 'find' && !widened && i < MAX_TRIES - 1) {
        widened = true;
        notes.push('nothing new: one wider search');
        before = { ...now, missing: [...now.missing, WIDER_SEARCH] };
        continue;
      }
      noCloser = true;
      break;
    }
    gained = true;
    // Short of the count, and what it has leans on one site: the next try is told to look elsewhere now, not after another try at the same site.
    const lean = step.kind === 'find' && !spreadTried ? findSpread(nb, store.entries(nb.id, 1000), step) : undefined;
    // Most of its count, from more than one site, and a write-up to come: it goes on with those rather than top up.
    if (!lean && goesOnWithEnough(ctx, nb, step, now)) { notes.push('enough to go on: no top-up try'); break; }
    if (lean) {
      spreadTried = true;
      spreadNote = lean.host;
      spreadHad = now.have;
      notes.push(`${String(lean.over + Math.ceil(now.want / 2))} of them from ${lean.host}: the next try looks elsewhere`);
      before = { ...now, missing: now.missing.map((m) => (/^\d+ more$/.test(m) ? `${m}, from somewhere other than ${lean.host}` : m)) };
    }
  }
  // The try elsewhere didn't finish: it already had enough, so it goes on with those.
  if ((spreadNote || betterTries) && !stopped) {
    const now = stepProgress(store.get(notebookId)!, store.entries(notebookId, 1000), step);
    if (now.met && !spreadNote) return finish(ctx, store, notebookId, { ...step, tries }, now, [...notes, now.have > betterHad ? `${String(now.have - betterHad)} more that fit from the last pass` : 'the pass for better ones added none']);
    if (now.met) return finish(ctx, store, notebookId, { ...step, tries }, now, [...notes, spreadWords(now.have - spreadHad, spreadNote, findSpread(store.get(notebookId)!, store.entries(notebookId, 1000), step, true))]);
  }
  // You stopped it, or no run got it closer: Move on comes first.
  const stalled = stopped || !gained || !!overBudget;
  return finish(ctx, store, notebookId, { ...step, tries }, before, notes, stalled, overBudget || stepWhy(step, last, { stalled: noCloser || last?.status !== 'completed', tries }));
}

/**
 * What a find step's wider try is told, after a try that found nothing new:
 * drop the limits it searched within and use broader words, but stay on the
 * question (a different thing with the same name doesn't count).
 */
/**
 * What a find step for a recommendation is told once it has its count: look
 * for better ones by the variants it hasn't searched, and bring back only
 * those that beat what it has.
 */
export const BETTER_SEARCH = 'It has enough, so this pass looks for BETTER ones, not more of the same: search the obvious variants not searched yet (other models, players or names; other makers or brands; other years or eras; the size written the other ways sellers write it; other sellers and marketplaces), a search each. Bring back only ones that fit every limit and are cheaper, in better condition or better evidenced than the ones it has. None is a fine answer.';

export const WIDER_SEARCH = 'Search wider than the last try: drop any limit to particular sites or publishers, use broader and different words, and look for independent sources. Stay on what the notebook is about: something else with the same name doesn’t count.';

/** A check try must settle this share of the open option-by-check pairs (or check one option through) to earn another try. */
export const CHECK_PROGRESS_SHARE = 0.25;
/** The same, for a check that goes straight on to a write-up: a second try took four minutes to settle 3 of 14 checks, and a third settled none, while the answer waited. */
export const CHECK_PROGRESS_SHARE_STRAIGHT = 0.5;

/** How the try elsewhere went, in a line ("2 more from other sites", "the other sites had none that fit"). */
function spreadWords(added: number, host: string, still: { host: string } | undefined): string {
  if (added <= 0) return `all from ${host} still; the other sites had none that fit`;
  return `${String(added)} more from other sites${still ? `, though most are still from ${host}` : ''}`;
}

/** A find step's options leaning on one site, when a check step comes after it (only then does it matter: the check reads their pages). */
function findSpread(nb: Notebook, entries: readonly NotebookEntry[], step: NotebookStep, anyway = false): { host: string; over: number } | undefined {
  const steps = nb.steps ?? [];
  if (!anyway && !steps.slice(steps.findIndex((s) => s.id === step.id) + 1).some((s) => s.kind === 'check')) return undefined;
  const options = notebookViewData(nb, entries).notebook.options.filter((o) => !o.ruledOut);
  return siteSpread(nb, entries, options, step, step.target ?? 5);
}

/** At most this many pages a press: the step can be pressed again for the rest. */
const PER_ITEM_MAX = 8;

/**
 * A source step with an agent that reads one item's own page a run
 * (listing-page-facts): run it once per option still missing facts, with
 * that option's page and the facts it lacks, and file what each page said
 * on that option (sourced to the page). A page that says the item is gone
 * rules the option out; one that blocks the reader is said so. Options
 * without a page of their own are skipped, so the agent never runs on an
 * empty address.
 */
async function runPerItem(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep, agentId: string, io: { page: string; want?: string }, before: NotebookStepProgress): Promise<void> {
  let nb = store.get(notebookId)!;
  const jobs = sourceJobs(nb, store.entries(nb.id, 1000), step);
  const withPage = jobs.filter((j) => j.link).slice(0, PER_ITEM_MAX);
  const noPage = jobs.filter((j) => !j.link).length;
  const tries = step.tries + 1;
  if (!withPage.length) {
    return finish(ctx, store, notebookId, { ...step, tries }, before, [`${agentId} reads an option's own page, and none of the options missing facts has one`], true, "Its agent reads each option's own page, and none of the options still missing facts has one.");
  }
  const passId = store.startPass(nb.id, 'pipeline', undefined, { stepId: step.id });
  const { read, factsSet, blocked, gone, failed, stopped } = await readPages(ctx, store, notebookId, agentId, io, withPage, passId);
  const words = [
    `${agentId}: read ${String(read)} of ${String(withPage.length)} page${withPage.length === 1 ? '' : 's'}, ${String(factsSet)} fact${factsSet === 1 ? '' : 's'}`,
    ...(blocked.size ? [`${[...blocked].join(', ')} blocked the reader`] : []),
    ...(gone.length ? [`${String(gone.length)} gone, ruled out`] : []),
    ...(failed.length ? [`${String(failed.length)} run${failed.length === 1 ? '' : 's'} failed`] : []),
    ...(noPage ? [`${String(noPage)} without a page of their own`] : []),
    ...(stopped ? ['you stopped it'] : []),
  ].join('; ');
  store.finishPass(passId, words);
  nb = store.get(notebookId)!;
  const now = stepProgress(nb, store.entries(nb.id, 1000), step);
  store.updateStep(nb.id, step.id, { tries, note: progressWords(step, now) });
  if (now.met) return finish(ctx, store, notebookId, { ...step, tries }, now, [words]);
  // Nothing got closer (every page blocked, or nothing new on them): Move on comes first.
  const closer = now.have > before.have || gone.length > 0;
  return finish(ctx, store, notebookId, { ...step, tries }, now, [words], stopped || !closer, perItemWhy({ read, pages: withPage.length, factsSet, blocked: [...blocked], failed: failed.length, noPage, stopped }));
}

/** Each option's own page, read by a per-item agent (a run each): the facts it found, set with the page as their source; gone ones ruled out. */
async function readPages(ctx: Ctx, store: NotebookStore, notebookId: string, agentId: string, io: { page: string; want?: string }, jobs: ReturnType<typeof sourceJobs>, passId: string): Promise<{ read: number; factsSet: number; blocked: Set<string>; gone: string[]; failed: string[]; stopped: boolean }> {
  const running = ctx.notebookPipelines?.get(notebookId);
  let factsSet = 0;
  let read = 0;
  let stopped = false;
  const blocked = new Set<string>();
  const gone: string[] = [];
  const failed: string[] = [];
  const readOne = async (job: (typeof jobs)[number]): Promise<void> => {
    let id: string | undefined;
    const run = await runAgent(ctx, agentId, () => ({ [io.page]: job.link!, ...(io.want ? { [io.want]: job.missing.map((f) => f.label).join(', ') } : {}) }), (runId) => {
      id = runId;
      if (running) { running.runId = runId; (running.runIds ??= new Set()).add(runId); }
    }, notebookId);
    if (id) running?.runIds?.delete(id);
    store.addRunToPass(passId, run.id);
    if (run.status === 'cancelled' || running?.stopped) { stopped = true; return; }
    if (run.status !== 'completed') { failed.push(job.name); return; }
    const nb = store.get(notebookId)!;
    const answer = readItemAnswer(run.result ?? '', nb.fields);
    if (answer.status === 'blocked') { blocked.add(hostOf(job.link!)); return; }
    read++;
    if (answer.status === 'gone') {
      store.ruleOut(nb.id, job.entryId, 'Its page says it is gone (sold, expired or removed).', `agent:${agentId}`, { gone: true });
      gone.push(job.name);
      return;
    }
    const facts = Object.fromEntries(Object.entries(answer.facts).map(([k, v]) => [k, { value: v, source: job.link }]));
    if (Object.keys(facts).length) {
      store.setOptionFacts(nb.id, job.entryId, facts);
      factsSet += Object.keys(facts).length;
    }
  };
  // Pages on different sites side by side; one site's pages one after another (they were all one at a time, ~12s a page).
  await bySiteAtOnce(jobs, (job) => hostOf(job.link!), SOURCE_SITES_AT_ONCE, readOne, () => {
    if (stopped || running?.stopped) stopped = true;
    return stopped;
  });
  return { read, factsSet, blocked, gone, failed, stopped };
}

/**
 * Do `work` for each job, up to `atOnce` sites at a time and each site's jobs
 * one after another (in order), so no site gets several requests at once.
 * Stops starting new jobs once `stop()` says so.
 */
export async function bySiteAtOnce<T>(jobs: readonly T[], siteOf: (job: T) => string, atOnce: number, work: (job: T) => Promise<void>, stop: () => boolean = () => false): Promise<void> {
  const bySite = new Map<string, T[]>();
  for (const job of jobs) bySite.set(siteOf(job), [...(bySite.get(siteOf(job)) ?? []), job]);
  const queue = [...bySite.values()];
  const worker = async (): Promise<void> => {
    for (let site = queue.shift(); site; site = queue.shift()) {
      for (const job of site) {
        if (stop()) return;
        await work(job);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(atOnce, queue.length)) }, worker));
}

/** A profile or write step's notes, as the sentence that says why it came out short. */
function sentenceOf(notes: readonly string[]): string | undefined {
  const s = notes.join('; ').replace(/\s+/g, ' ').trim();
  return s ? `${s.charAt(0).toUpperCase()}${s.slice(1)}.` : undefined;
}

function hostOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}

/**
 * What a completed run's own steps didn't do: "gather-main didn't finish (out
 * of turns); gather-counter ran out of turns and answered from part of its
 * research". Undefined when every step ran in full.
 */
export function shortSteps(execs: ReadonlyArray<{ nodeId: string; status: string; error?: string | null }>): string | undefined {
  const why = (error?: string | null) => /max_turns|maximum number of turns/i.test(error ?? '') ? 'out of turns' : /timed? ?out/i.test(error ?? '') ? 'timed out' : 'failed';
  const parts = [
    ...execs.filter((e) => e.status === 'failed').map((e) => `${e.nodeId} didn't finish (${why(e.error)})`),
    ...execs.filter((e) => e.status === 'completed' && /^Ran out of turns/.test(e.error ?? '')).map((e) => `${e.nodeId} ran out of turns and answered from part of its research`),
  ];
  return parts.length ? parts.join('; ') : undefined;
}

/** Mark the step met or stuck, note the run, and say so in the conversation with the next button. */
function finish(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep, p: NotebookStepProgress, notes: readonly string[], stalled = false, why?: string): void {
  const words = progressWords(step, p);
  const nb = store.updateStep(notebookId, step.id, { status: p.met ? 'met' : 'stuck', note: words, tries: step.tries, ...(!p.met && stalled ? { stalled: true } : {}), ...(!p.met && why ? { why } : {}) });
  store.noteRun(notebookId, `${step.title}: ${words}${notes.length ? ` · ${notes.join(' · ')}` : ''}`);
  postStepCard(ctx, nb, step.id, p);
  // What it found may disagree with who it's about (a new employer, a move): checked in the background.
  if (step.kind === 'find' || step.kind === 'source' || step.kind === 'profile') inBackground(ctx, 'reconcileAbout', reconcileAbout(ctx, store, notebookId).catch(() => undefined));
  // What the profile didn't find about their company, looked for again now that pages are filed (one run; none once the budget is spent).
  if (step.kind === 'find' && questionSpend(ctx, store, notebookId) < questionBudget(ctx)) {
    inBackground(ctx, 'fillProfileGaps', fillProfileGaps(ctx, store, notebookId).then((said) => { if (said) store.noteRun(notebookId, said); }).catch(() => undefined));
  }
  // Its page is drawn again once its first step is met, unless a write-up comes later: that draws it again anyway, around what it wrote.
  if (p.met && nb.steps?.[0]?.id === step.id && !nb.steps.some((x) => x.kind === 'write' && WRITTEN_SHAPES.has(x.shape ?? ''))) inBackground(ctx, 'pageAfterFirstStep', pageAfterFirstStep(ctx, store, notebookId));
  // Written (an answer, a plan, a write-up): the page can be composed around its parts.
  else if (p.met && step.kind === 'write' && WRITTEN_SHAPES.has(step.shape ?? '')) inBackground(ctx, 'pageAfterWritten', pageAfterWritten(ctx, store, notebookId));
}

/**
 * Its first step reached its goal: the notebook knows more than when it
 * picked its page (who it's about, its first options), so it decides again,
 * unless you changed the page (ADR-0058). A new page is said in its conversation.
 */
async function pageAfterFirstStep(ctx: Ctx, store: NotebookStore, notebookId: string): Promise<void> {
  const nb = store.get(notebookId);
  if (!nb || nb.experimentRun || !pageIsItsOwn(nb)) return;
  const was = JSON.stringify(nb.layout ?? null);
  const outcome = await decideNotebookPage(ctx, notebookId, { again: true }).catch(() => 'failed' as const);
  const now = store.get(notebookId);
  if (outcome !== 'drawn' || !now?.layout || JSON.stringify(now.layout) === was || !ctx.inboxStore) return;
  const threadId = notebookThread(ctx, now);
  if (!threadId) return;
  const msg = ctx.inboxStore.addResponse(threadId, 'triage', `Now that it knows more, I redrew its page: ${now.layout.about ?? 'one that fits what it found'}. Undo puts the old one back, on **Edit**.`);
  publishInboxEvent(ctx, threadId, 'message:created', { responseId: msg.id, role: 'triage', body: msg.body, createdAt: msg.createdAt });
  store.touch(notebookId);
}

/**
 * Its answer or plan is written: the page agent sees the parts it has (a
 * diagram, a rubric, the steps; their keys and sizes) and composes the page
 * around them, a hero first, unless you changed the page. Said in its
 * conversation when the page changed. Write again composes it again.
 */
export async function pageAfterWritten(ctx: Ctx, store: NotebookStore, notebookId: string): Promise<void> {
  const nb = store.get(notebookId);
  if (!nb || nb.experimentRun || !(pageIsItsOwn(nb) || pageIsPicked(nb)) || (!nb.answer?.text && !nb.plan?.items.length)) return;
  // A briefing on a subject: its ready-made page already places every part in order; composing it again would pick one part as a hero and demote the rest.
  if (nb.briefOn && nb.layout?.preset === 'subject') return;
  // A runbook's ready-made page places each part by what it's for (ready, the steps, what goes wrong): composing it again would trade that for a hero.
  if (nb.layout?.preset === 'runbook') return;
  // A site review: its parts are in the order code laid them out (ADR-0107, ADR-0108); a hero would reorder them.
  if (nb.answer?.siteReview) return;
  // A shortlist's write-up: the ready-made shortlist page already shows it; a drawn page is composed around it but keeps its kind.
  const writeup = writesUp(nb);
  if (writeup && !nb.layout) return;
  const was = JSON.stringify(nb.layout ?? null);
  // A ready-made page you picked is composed around what was written but keeps its kind.
  const outcome = await decideNotebookPage(ctx, notebookId, { again: true, ...(pageIsPicked(nb) || writeup ? { keep: true } : {}) }).catch(() => 'failed' as const);
  const now = store.get(notebookId);
  if (outcome !== 'drawn' || !now?.layout || JSON.stringify(now.layout) === was || !ctx.inboxStore) return;
  const threadId = notebookThread(ctx, now);
  if (!threadId) return;
  const msg = ctx.inboxStore.addResponse(threadId, 'triage', `Now that it's written, I laid the page out around it: ${now.layout.about ?? 'what it wrote first, then what it rests on'}. Undo puts the old one back, on **Edit**.`);
  publishInboxEvent(ctx, threadId, 'message:created', { responseId: msg.id, role: 'triage', body: msg.body, createdAt: msg.createdAt });
  store.touch(notebookId);
}

/**
 * sua's message about a step that paused, with its cards: Continue to the
 * next step (or Decide, when that's next); or, short of its goal, Move on
 * (keep what it found and go on) and Try again. A step whose agent got no
 * further puts Move on first; one still getting closer, Try again.
 */
export function postStepCard(ctx: Ctx, nb: Notebook, stepId: string, p: NotebookStepProgress): string | undefined {
  const inbox = ctx.inboxStore;
  const steps = nb.steps ?? [];
  const i = steps.findIndex((s) => s.id === stepId);
  const step = steps[i];
  if (!inbox || !step) return undefined;
  const threadId = notebookThread(ctx, nb);
  if (!threadId) return undefined;
  const next = steps.slice(i + 1).find((s) => s.status !== 'done');
  const words = progressWords(step, p);
  const missing = `${p.missing.slice(0, 6).map((m) => `- ${m}`).join('\n')}${p.missing.length > 6 ? `\n- and ${String(p.missing.length - 6)} more` : ''}`;
  const stalled = !p.met && !!step.stalled;
  const onward = next ? `goes on to **${next.title}**` : 'finishes';
  // Met, and sua goes straight on: said, with no card to press.
  const entries = stores(ctx).entries(nb.id, 1000);
  const going = p.met ? nextOnItsOwn(ctx, nb, step) : !p.met && step.status === 'stuck' ? goesOnShort(ctx, nb, step, entries) : undefined;
  // A check with nothing to write from: it stops and says the find came back short, rather than write from nothing.
  const empty = !p.met && step.kind === 'check' && next?.kind === 'write' && !hasSomethingToWriteFrom(nb, entries, next);
  const finder = empty ? steps.slice(0, i).reverse().find((s) => s.kind === 'find') : undefined;
  const settled = p.cells ? p.cells.total - p.cells.open : 0;
  // The last of sua's steps (none after it, or the next is yours): one Done message with the way to the answer.
  const done = p.met && !going && (!next || isYourStep(next)) ? doneWords(ctx, nb, next) : undefined;
  const body = done ?? (!p.met && going && step.kind === 'find'
    ? `**${step.title}** has enough to go on (${words}) after ${String(step.tries)} ${step.tries === 1 ? 'try' : 'tries'}. Going on to **${going.title}** rather than searching again for the rest. **Search again** on its page looks for more.`
    : !p.met && going && step.kind === 'source'
    ? `**${step.title}** stopped short (${words}).${step.why ? ` ${step.why}` : ''} Going on to **${going.title}**: the write-up says which facts weren’t found. You can run it again from its step on the page.`
    : !p.met && going
    ? `**${step.title}** stopped after ${String(step.tries)} ${step.tries === 1 ? 'try' : 'tries'} (${words}${p.cells?.total ? `; ${String(settled)} of ${String(p.cells.total)} checks confirmed or ruled out` : ''}).${step.why ? ` ${step.why}` : ''} Going on to **${going.title}**: it marks what wasn’t confirmed as unconfirmed. You can check the best few again from its step on the page.`
    : p.met
    ? `Step ${String(i + 1)} of ${String(steps.length)} is done: **${step.title}** (${words}).${going ? ` Going on to **${going.title}**${going.agentId ? `, with ${going.agentId}` : ''}.` : next ? ` Next is **${next.title}**${next.agentId ? `, with ${next.agentId}` : ''}.` : ' That was the last step.'}`
    : empty
      ? `**${step.title}** had nothing to check: nothing found is in the running, so I've stopped here rather than write from nothing.${finder ? ` **${finder.title}** came back short (${finder.note ?? 'nothing found'}).` : ''} Tell me where to look or what to change, or **Move on** to finish without an answer.`
    : stalled
      ? `**${step.title}** couldn't get any further (${words}). ${step.why ?? 'Its last run found nothing new.'} Its agent may not be able to do the rest. Still needed:\n${missing}\n\n**Move on** keeps what it found and ${onward}. **Try again** runs it once more. Or tell me what to do differently, for example a different agent for this step.`
      : `**${step.title}** stopped short after ${String(step.tries)} ${step.tries === 1 ? 'try' : 'tries'} (${words})${step.why && !/^It was still getting closer/.test(step.why) ? `. ${step.why}` : ', still getting closer.'} Still needed:\n${missing}\n\n**Try again** keeps going. **Move on** keeps what it found and ${onward}.`);
  const msg = inbox.addResponse(threadId, 'triage', body);
  publishInboxEvent(ctx, threadId, 'message:created', { responseId: msg.id, role: 'triage', body: msg.body, createdAt: msg.createdAt });
  reopenForStepNews(ctx, threadId);
  if (going) return msg.id;
  const ids = stepCards(nb, step.id, p).map((action) => addStepCard(ctx, threadId, action));
  return ids[0] ?? msg.id;
}

/**
 * The Done message: what it found, in counts (options, sources, quotes found
 * on their pages), the step that's yours if one is next, and the link to the
 * answer. Said once a question: a later step finishing (Search again, an
 * update) says what it did as before. Undefined when it was already said.
 */
export function doneWords(ctx: Ctx, nb: Notebook, next: NotebookStep | undefined): string | undefined {
  const from = ctx.notebookQuestionFrom?.get(nb.id) ?? '';
  ctx.notebookDoneSaid ??= new Map();
  if (ctx.notebookDoneSaid.get(nb.id) === from) return undefined;
  ctx.notebookDoneSaid.set(nb.id, from);
  const entries = stores(ctx).entries(nb.id, 1000);
  const options = notebookViewData(nb, entries).notebook.options.filter((o) => !o.ruledOut).length;
  const pages = answerTracePages(entries);
  const found = pages.filter((e) => e.trace?.status === 'found').length;
  const words = optionWords(nb);
  const n = (k: number, one: string, many: string) => `${String(k)} ${k === 1 ? one : many}`;
  const counts = [
    options ? n(options, words.one, words.many) : '',
    pages.length ? n(pages.length, 'source', 'sources') : '',
    found ? `${n(found, 'quote', 'quotes')} found on ${found === 1 ? 'its page' : 'their pages'}` : '',
  ].filter(Boolean);
  const yours = next ? ` One step is yours: **${next.title}**.` : '';
  return `Done${counts.length ? `: ${counts.join(', ')}` : ''}.${yours} [Open the answer →](/notebooks/${encodeURIComponent(nb.id)})`;
}

/** Put one step card in the thread (proposed, waiting on you). */
export function addStepCard(ctx: Ctx, threadId: string, action: InboxActionMeta): string {
  const c = ctx.inboxStore!.addResponse(threadId, 'action', action.rationale!, JSON.stringify(action));
  publishInboxEvent(ctx, threadId, 'action:created', { responseId: c.id, agentId: action.agentId, rationale: action.rationale, inputs: action.inputs, createdAt: c.createdAt });
  return c.id;
}

/**
 * The cards a paused step offers, first button first: Continue for a met step
 * (none after the last step, or before a step of yours: that's its Narrow or
 * Decide button); Try again and Move on for a stuck one (Move on first when
 * its agent got no further); Start for one not started yet.
 */
export function stepCards(nb: Notebook, stepId: string, p: Pick<NotebookStepProgress, 'have' | 'want' | 'met'>): InboxActionMeta[] {
  const steps = nb.steps ?? [];
  const i = steps.findIndex((s) => s.id === stepId);
  const step = steps[i];
  if (!step) return [];
  // The next step still to do (one added in front leaves done ones after it): what Continue starts.
  const next = steps.slice(i + 1).find((s) => s.status !== 'done');
  const nextNo = next ? steps.indexOf(next) + 1 : 0;
  const base = { kind: 'action' as const, status: 'proposed' as const, agentId: NOTEBOOK_STEP_ACTION, effect: 'write' as const };
  if (p.met) {
    if (!next || isYourStep(next)) return [];
    return [{ ...base, inputs: { NOTEBOOK: nb.id, STEP: step.id, WAS: 'met' }, rationale: `Start step ${String(nextNo)}: ${next.title}.`, ctaLabel: 'Continue' }];
  }
  if (isYourStep(step)) return [];
  if (step.status !== 'stuck') {
    return [{ ...base, inputs: { NOTEBOOK: nb.id, STEP: step.id, WAS: step.status }, rationale: `Start step ${String(i + 1)}: ${step.title}.`, ctaLabel: 'Start' }];
  }
  const words = progressWords(step, p);
  const moveOn: InboxActionMeta = { ...base, inputs: { NOTEBOOK: nb.id, STEP: step.id, WAS: 'stuck', MOVE: '1' }, rationale: `Keep what ${step.title} found (${words}) and ${next ? `go on to ${next.title}` : 'finish'}.`, ctaLabel: 'Move on' };
  const again: InboxActionMeta = { ...base, inputs: { NOTEBOOK: nb.id, STEP: step.id, WAS: 'stuck' }, rationale: `Run ${step.title} again with what's still missing.`, ctaLabel: 'Try again' };
  return step.stalled ? [moveOn, again] : [again, moveOn];
}

/**
 * Stop the step that's running: its run is cancelled and the step stops
 * there (stuck, with Move on first), keeping what earlier runs found.
 */
export function stopNotebookStep(ctx: Ctx, notebookId: string): { stopped: boolean; reason?: string } {
  const running = ctx.notebookPipelines?.get(notebookId);
  const nb = stores(ctx).get(notebookId);
  if (!running || !nb || !(running.again || nb.steps?.some((s) => s.status === 'running'))) return { stopped: false, reason: 'No step is running.' };
  running.stopped = true;
  // Every run going (a source step reads several pages at once), not only the last one started.
  for (const runId of new Set([...(running.runIds ?? []), ...(running.runId ? [running.runId] : [])])) {
    ctx.activeRuns.get(runId)?.abort();
    ctx.activeRuns.delete(runId);
    void Promise.resolve(ctx.provider?.cancelRun?.(runId)).catch(() => { /* the abort is enough */ });
  }
  return { stopped: true };
}

/**
 * Move on from a step short of its goal: it's done with what it found (noted
 * as moved on), and the next step starts, unless it's yours (Decide). `stepId`
 * must still be the current step, so a stale card does nothing.
 */
export function moveOnFromStep(ctx: Ctx, notebookId: string, opts: { stepId?: string; auto?: boolean } = {}): { moved: boolean; reason?: string; step?: NotebookStep; next?: ReturnType<typeof startNotebookStep> } {
  const store = stores(ctx);
  const nb = store.get(notebookId);
  if (!nb) return { moved: false, reason: 'No such notebook.' };
  const closed = notebookClosedReason(nb, 'move on from its step');
  if (closed) return { moved: false, reason: closed };
  if (ctx.notebookPipelines?.has(notebookId)) return { moved: false, reason: 'It’s still running. Stop its run first.' };
  const step = currentStep(nb);
  if (!step) return { moved: false, reason: 'All its steps are done.' };
  if (opts.stepId && opts.stepId !== step.id) return { moved: false, reason: 'It has already moved on from that step.' };
  if (isYourStep(step)) return { moved: false, reason: yoursReason(step) };
  const p = stepProgress(nb, store.entries(nb.id, 1000), step);
  const words = progressWords(step, p);
  const after = store.updateStep(nb.id, step.id, { status: 'done', movedOn: true, note: `${words}, moved on` });
  store.noteRun(nb.id, `${step.title}: moved on with ${words}`);
  const next = currentStep(after);
  if (!next || isYourStep(next)) return { moved: true, step };
  return { moved: true, step, next: startNotebookStep(ctx, nb.id, opts.auto ? { auto: true } : {}) };
}

/** A question's budget: Settings → Usage, else the default (docs/cost.md). */
function questionBudget(ctx: Ctx): number {
  return perQuestionBudget(ctx.llmSettingsStore?.get().spendLimits);
}

/**
 * What a notebook's steps have spent on the question it's working on: the
 * runs of its passes since the question began (a press, or its greeting),
 * each counted once with the runs it started. After a restart, the last two hours.
 */
export function questionSpend(ctx: Ctx, store: NotebookStore, notebookId: string): number {
  if (ctx.notebookQuestionSpend) return ctx.notebookQuestionSpend(notebookId);
  const from = ctx.notebookQuestionFrom?.get(notebookId) ?? new Date(Date.now() - 2 * 3600_000).toISOString();
  const ids = store.passes(notebookId, 200).filter((p) => p.startedAt >= from).flatMap((p) => p.runIds);
  try { return ctx.runStore.spendOfRuns(ids); } catch { return 0; }
}

const usd = (n: number) => `$${n.toFixed(2)}`;

/** How many to focus on: the next pick or keep step's target, else 5 (never more than are in the running). */
export function topFor(nb: Notebook, running: number): number {
  const yours = nb.steps?.find((x) => isYourStep(x) && x.target);
  return Math.max(1, Math.min(running, yours?.target ?? 5));
}

/** How many a check or source step works on when none was set: your pick plus 2, at least 5, never more than are in the running. */
export function defaultTop(nb: Notebook, running: number): number {
  const yours = nb.steps?.find((x) => isYourStep(x) && x.target);
  return Math.max(1, Math.min(running, Math.max(5, (yours?.target ?? 0) + 2)));
}

/**
 * A check or source step with no top of its own works on the best few
 * (defaultTop): checking twelve to pick one pays to check seven that won't be
 * picked. One ruled out lets the next best in. Kept on the step, so its chip
 * and "check the top N" show it; an answer's trace (code, no model) is left alone.
 */
function focusOnBestFew(store: NotebookStore, nb: Notebook, step: NotebookStep): NotebookStep {
  if ((step.kind !== 'check' && step.kind !== 'source') || step.top !== undefined) return step;
  const entries = store.entries(nb.id, 1000);
  if (stepProgress(nb, entries, step).unit === 'sources traced') return step;
  const running = notebookViewData(nb, entries).notebook.options.filter((o) => !o.ruledOut).length;
  const top = defaultTop(nb, running);
  if (running <= top) return step;
  store.updateStep(nb.id, step.id, { top });
  store.noteRun(nb.id, `${step.title}: the best ${String(top)} of ${String(running)}`);
  return { ...step, top };
}

/**
 * Work a source or check step again on just the best `top` options: its
 * goal becomes those, and its agent (or sua's checker) gets only them. For a
 * step you moved on from short, or one that got stuck. Starts it now.
 */
export function focusStepOnTop(ctx: Ctx, notebookId: string, stepId: string, top: number): { started: boolean; reason?: string; step?: NotebookStep } {
  const store = stores(ctx);
  const nb = store.get(notebookId);
  if (!nb) return { started: false, reason: 'No such notebook.' };
  const closed = notebookClosedReason(nb, 'work on its steps');
  if (closed) return { started: false, reason: closed };
  if (ctx.notebookPipelines?.has(notebookId)) return { started: false, reason: 'It’s still running. Stop its run first.' };
  const step = nb.steps?.find((x) => x.id === stepId);
  if (!step || (step.kind !== 'source' && step.kind !== 'check')) return { started: false, reason: 'Only a source or check step can focus on the top options.' };
  if (!Number.isFinite(top) || top < 1) return { started: false, reason: 'How many?' };
  store.updateStep(nb.id, step.id, { top: Math.min(50, Math.round(top)), status: 'todo', tries: 0 });
  return startNotebookStep(ctx, nb.id, { stepId: step.id });
}


/**
 * Read the page too (ADR-0108): an answer about a page it never read gets a
 * read of it before its write, with the three things the read judges by to
 * give (none needed), and goes on: the read, then the answer written again
 * with both halves. Its research stays as it is.
 */
export function readPageToo(ctx: Ctx, notebookId: string): { started: boolean; message: string } {
  const store = stores(ctx);
  const nb = store.get(notebookId);
  if (!nb) return { started: false, message: 'No such notebook.' };
  const closed = notebookClosedReason(nb, 'read the page');
  if (closed) return { started: false, message: closed };
  if (ctx.notebookPipelines?.has(notebookId)) return { started: false, message: 'It’s already running. Read the page when it’s done.' };
  const plan = stepsWithRead(nb);
  if ('reason' in plan) return { started: false, message: plan.reason };
  store.setSteps(notebookId, plan.steps);
  for (const a of Object.values(SITE_READ_ASKS)) {
    if ((nb.given ?? []).some((g) => g.label.toLowerCase() === a.label)) continue;
    try { store.addGiven(notebookId, { label: a.label, why: a.why, optional: true, short: true }); } catch { /* one it can't keep */ }
  }
  const out = startNotebookStep(ctx, notebookId);
  return out.started
    ? { started: true, message: 'Reading the page as a first-time visitor, then writing the answer again with the read beside the research.' }
    : { started: false, message: `It will read the page next. ${out.reason ?? ''}`.trim() };
}
