/**
 * An answer's poster: its TL;DR as one picture to share, drawn by the
 * answer-poster agent from the written answer and a page: the one its
 * question named, else the web page its answer cites most
 * (agents/examples/answer-poster.yaml). Made on demand from the TL;DR
 * page ("Make a poster"), in the background, within the question's budget;
 * the run counts toward that budget. The picture is filed with the answer's
 * pictures, and the newest one leads the TL;DR as the whole card.
 */
import { NotebookStore, loadBrandTheme, perQuestionBudget, type Notebook, type NotebookEntry } from '@some-useful-agents/core';
import { pictureStyle } from './brief-theme.js';
import type { getContext } from '../context.js';
import { inBackground } from './background.js';
import { ensureSystemAgentCurrent } from '../routes/inbox-catalog.js';
import { runDispatchedAgentToTerminal } from '../routes/inbox-engine.js';
import { questionSpend } from './notebook-steps.js';
import { readRunPicture, runPictures, type RunPicture } from './run-pictures.js';
import { NAMED_PAGE_LABEL } from './notebook-named-page.js';
import { ANSWER_POSTER_ID } from '../views/notebook-tldr.js';

type Ctx = ReturnType<typeof getContext>;

export interface PosterState { since: string; status: 'working' | 'done' | 'failed'; error?: string }

/** A poster still "working" after this long failed somewhere it couldn't say (a restart): it shows as failed. */
const STALE_MS = 15 * 60 * 1000;

/** How often each entry is cited across the answer's findings and sections, in the order first cited. */
function citations(a: NonNullable<Notebook['answer']>): Map<string, number> {
  const out = new Map<string, number>();
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (k === 'from' && Array.isArray(x)) x.forEach((id) => { if (typeof id === 'string') out.set(id, (out.get(id) ?? 0) + 1); });
      else if (k !== 'previous') walk(x);
    }
  };
  walk(a.findings);
  walk(a.sections);
  return out;
}

/** The page a poster shows: the one the question named, else the web page the answer cites most (first cited wins a tie). */
export function posterPage(nb: Notebook, entries: readonly NotebookEntry[]): { url: string; text: string; about: string; named: boolean } | undefined {
  const given = (nb.given ?? []).find((g) => g.state === 'given' && g.label.startsWith(NAMED_PAGE_LABEL) && g.text);
  const named = given?.text?.split('\n')[0]?.trim() ?? '';
  if (/^https?:\/\//i.test(named)) return { url: named, text: (given!.text ?? '').split('\n').slice(1).join('\n').trim(), about: 'The page the question named', named: true };
  if (!nb.answer) return undefined;
  const byId = new Map(entries.map((e) => [e.id, e]));
  let best: { e: NotebookEntry; n: number } | undefined;
  for (const [id, n] of citations(nb.answer)) {
    const e = byId.get(id);
    if (!e || (e.kind !== 'evidence' && e.kind !== 'option') || !e.fingerprint || !/^https?:\/\//i.test(e.fingerprint)) continue;
    if (!best || n > best.n) best = { e, n };
  }
  return best ? { url: best.e.fingerprint!, text: best.e.body ?? '', about: 'The source the answer cites most', named: false } : undefined;
}

/** What a poster is drawn from: the answer and its page (posterPage). Or why there can't be one. */
export function posterInputs(nb: Notebook, entries: readonly NotebookEntry[], style?: string): { inputs: Record<string, string>; page: { url: string; named: boolean } } | { reason: string } {
  if (!nb.answer?.text) return { reason: 'There is no written answer to make a poster of yet.' };
  const page = posterPage(nb, entries);
  if (!page) return { reason: 'A poster marks up a web page: the one the question named, or a source the answer cites. This answer has neither, so there is nothing to show.' };
  const { question, text, confidence, basis, findings, open, contradictions, against, wouldChange, testNext, sections } = nb.answer;
  return {
    inputs: {
      ANSWER: JSON.stringify({ question, text, confidence, basis, findings, open, contradictions, against, wouldChange, testNext, sections }),
      PAGE_URL: page.url,
      PAGE_ABOUT: page.about,
      PAGE_TEXT: page.text.slice(0, 6000),
      TITLE: nb.title,
      ...(style ? { STYLE: style } : {}),
    },
    page: { url: page.url, named: page.named },
  };
}

/** Whether a "redraw the picture" ask is really asking for the poster (a marked-up page). */
export function asksForPoster(ask: string): boolean {
  return /\b(poster|annotat\w*|mark(?:ed)?[- ]up|screenshot|screen shot|ring(?:ed)? the|call[- ]?outs?)\b/i.test(ask);
}

/** The poster being drawn for a notebook, or how the last one ended. */
export function posterState(ctx: Ctx, notebookId: string): PosterState | undefined {
  const s = ctx.notebookPosters?.get(notebookId);
  if (s?.status === 'working' && Date.now() - Date.parse(s.since) > STALE_MS) return { ...s, status: 'failed', error: 'It stopped before it finished. Try again.' };
  return s;
}

/** Forget how the last one ended (said once, on the next page view). */
export function clearPosterState(ctx: Ctx, notebookId: string): void {
  if (ctx.notebookPosters?.get(notebookId)?.status !== 'working') ctx.notebookPosters?.delete(notebookId);
}

/**
 * Start drawing a poster in the background. Not when one is being drawn,
 * there's nothing to draw it from, or the question has spent its budget.
 * `onDone` is for tests.
 */
export function startAnswerPoster(ctx: Ctx, notebookId: string, onDone?: (p: Promise<void>) => void): { started: boolean; reason?: string } {
  const store = NotebookStore.fromHandle(ctx.runStore.databaseHandle());
  const nb = store.get(notebookId);
  if (!nb) return { started: false, reason: 'No such notebook.' };
  if (posterState(ctx, notebookId)?.status === 'working') return { started: false, reason: 'sua is already drawing a poster for it.' };
  // In the answer page's look: its fonts and colours, the brand theme's when there is one.
  const from = posterInputs(nb, store.entries(nb.id, 1000), pictureStyle(ctx.dataDir ? loadBrandTheme(ctx.dataDir) : undefined));
  if ('reason' in from) return { started: false, reason: from.reason };
  const spent = questionSpend(ctx, store, notebookId);
  const budget = perQuestionBudget(ctx.llmSettingsStore?.get().spendLimits);
  if (spent >= budget) return { started: false, reason: `This question has spent $${spent.toFixed(2)} of its $${budget.toFixed(2)} budget, so sua won't start a poster. Change the budget in Settings → Usage.` };
  if (!ctx.notebookPosterRun && !ensureSystemAgentCurrent(ctx, ANSWER_POSTER_ID, 'answer posters')) return { started: false, reason: "sua couldn't set up the answer-poster agent." };
  const agent = ctx.notebookPosterRun ? undefined : ctx.agentStore.getAgent(ANSWER_POSTER_ID);
  if (!ctx.notebookPosterRun && !agent) return { started: false, reason: "sua couldn't set up the answer-poster agent." };

  ctx.notebookPosters ??= new Map();
  const state: PosterState = { since: new Date().toISOString(), status: 'working' };
  ctx.notebookPosters.set(notebookId, state);
  // Its run is on a pass of the notebook's, so it counts toward the question's budget.
  const passId = store.startPass(notebookId, 'pipeline');
  const work = (async () => {
    let end: PosterState;
    try {
      const run = ctx.notebookPosterRun
        ? await ctx.notebookPosterRun(from.inputs)
        : await runDispatchedAgentToTerminal(ctx, agent!, from.inputs, (runId) => { try { store.addRunToPass(passId, runId); } catch { /* the notebook went */ } }).then((r) => ({ runId: r.id, status: r.status, ...(r.result ? { result: r.result } : {}), ...(r.error ? { error: r.error } : {}) }));
      if (ctx.notebookPosterRun) { try { store.addRunToPass(passId, run.runId); } catch { /* the notebook went */ } }
      end = filePoster(ctx, store, nb, run);
    } catch (err) {
      end = { since: state.since, status: 'failed', error: err instanceof Error ? err.message : String(err) };
    }
    try { store.finishPass(passId, `${ANSWER_POSTER_ID}: ${end.status === 'done' ? 'drew a poster' : end.error ?? 'no poster'}`); } catch { /* the notebook went */ }
    // Replaced meanwhile: this one's outcome isn't kept.
    if (ctx.notebookPosters?.get(notebookId) === state) ctx.notebookPosters.set(notebookId, end);
  })();
  onDone?.(work);
  inBackground(ctx, 'answerPoster', work);
  return { started: true };
}

/** File a finished run's poster with the answer's pictures, or say why there's none (the agent's own reason when it made none). */
function filePoster(ctx: Ctx, store: NotebookStore, nb: Notebook, run: { runId: string; status: string; result?: string; error?: string }): PosterState {
  const since = new Date().toISOString();
  if (run.status !== 'completed') return { since, status: 'failed', error: run.error ? `It stopped: ${run.error.slice(0, 160)}` : 'It stopped before it finished.' };
  let out: { graphic_path?: string; reason?: string; ok?: boolean } = {};
  try { out = JSON.parse(run.result ?? '{}') as typeof out; } catch { /* not JSON: no picture */ }
  if (!out.graphic_path) return { since, status: 'failed', error: out.reason ? `No poster: ${out.reason}` : 'It finished without a picture.' };
  // Tests run no agent store: the picture is where the run says.
  const pictures: RunPicture[] = ctx.notebookPosterRun ? [{ field: 'graphic_path', label: 'Poster', said: out.graphic_path, file: out.graphic_path, contentType: 'image/png' }] : runPictures(ctx, ANSWER_POSTER_ID, run.runId);
  const pic = pictures[0];
  const read = pic ? readRunPicture(pic) : { error: 'It finished without a picture.' };
  if ('error' in read) return { since, status: 'failed', error: read.error };
  store.addPicture(nb.id, { title: `Poster: ${nb.title}`, body: 'Drawn by Answer poster from the written answer and the page the question named.', by: `agent:${ANSWER_POSTER_ID}`, runId: run.runId, contentType: read.contentType, bytes: read.bytes });
  return { since, status: 'done' };
}
