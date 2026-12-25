/**
 * An answer's poster: its TL;DR as one picture to share, drawn by the
 * answer-poster agent from the written answer and a picture: the page its
 * question named, screenshotted, else a free photo (or a drawing) of what
 * the answer is about (agents/examples/answer-poster.yaml). A site review's
 * poster leads with its rewrite and rings the lines it changes. Made on demand from the TL;DR
 * page ("Make a poster"), in the background, within the question's budget;
 * the run counts toward that budget. The picture is filed with the answer's
 * pictures, and the newest one leads the TL;DR as the whole card.
 */
import { NotebookStore, loadBrandTheme, notebookReadoutJson, perQuestionBudget, type Notebook, type NotebookEntry } from '@some-useful-agents/core';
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

/** The page a poster screenshots and marks: the one the question named, or undefined (then it shows a photo or a drawing of what the answer is about). */
export function posterPage(nb: Notebook): { url: string; text: string } | undefined {
  const given = (nb.given ?? []).find((g) => g.state === 'given' && g.label.startsWith(NAMED_PAGE_LABEL) && g.text);
  const url = given?.text?.split('\n')[0]?.trim() ?? '';
  if (/^https?:\/\//i.test(url)) return { url, text: (given!.text ?? '').split('\n').slice(1).join('\n').trim() };
  // A site review's page is the one its read read, named or not.
  return nb.siteRead?.url && /^https?:\/\//i.test(nb.siteRead.url) ? { url: nb.siteRead.url, text: '' } : undefined;
}

/**
 * A site review's changes, as the poster gets them (ADR-0107): each one
 * checked against the page when it was written, so code can lead the
 * poster with an "after" word for word and ring each "before". Pure.
 */
export function posterReview(nb: Notebook): string {
  const changes = nb.answer?.siteReview?.changes ?? [];
  if (!changes.length) return '';
  return JSON.stringify({ changes: changes.map((c) => ({ before: c.before, after: c.after, why: c.why, ...(c.needsProof?.length ? { needsProof: c.needsProof } : {}), ...(c.section ? { section: c.section } : {}) })) });
}

/** What a poster is drawn from when nothing is written as an answer, in an answer's shape. */
export interface PosterAnswer { question: string; text: string; confidence: 'high' | 'medium' | 'low'; basis: string; findings: string[]; open: string[] }

/**
 * A notebook with no written answer, as something a poster can be drawn
 * from: a meeting's talking points, a plan, a decision, a shortlist still
 * being worked on, or what it learned about who or what it's on. Every word
 * and number is the notebook's own (the poster's code checks them against
 * this). Undefined when it has nothing yet. Pure.
 */
export function posterAnswerOf(nb: Notebook, entries: readonly NotebookEntry[]): PosterAnswer | undefined {
  const r = notebookReadoutJson(nb, entries, 'all');
  const question = (nb.asked ?? nb.statement ?? nb.title).trim() || nb.title;
  const unmet = r.doneWhen.filter((c) => !c.met).map((c) => c.text).slice(0, 4);
  const n = (k: number, one: string, many: string) => `${String(k)} ${k === 1 ? one : many}`;
  if (r.briefing?.points.length) {
    const pts = r.briefing.points;
    return { question, text: `${n(pts.length, 'talking point', 'talking points')} for ${nb.title}. First: ${pts[0]!.text}`, confidence: 'medium', basis: 'Talking points for a meeting, not a researched answer.', findings: pts.slice(0, 6).map((p) => `${p.text}${p.why ? ` (${p.why})` : ''}`), open: [...r.briefing.questions, ...r.briefing.watch].slice(0, 4) };
  }
  if (r.plan?.items.length) {
    return { question, text: r.plan.summary || `A plan in ${n(r.plan.items.length, 'step', 'steps')} for ${nb.title}.`, confidence: 'medium', basis: 'A plan in order, not a researched answer.', findings: r.plan.items.slice(0, 8).map((it) => `${it.when}: ${it.title}`), open: r.plan.open.slice(0, 4) };
  }
  const running = r.options?.inTheRunning ?? [];
  if (running.length) {
    const line = (o: (typeof running)[number]) => { const facts = Object.entries(o.facts).filter(([, v]) => v && !/^https?:\/\//i.test(v)).slice(0, 4).map(([k, v]) => `${k} ${v}`); return `${o.title}${facts.length ? `: ${facts.join('; ')}` : ''}`; };
    const picked = running.filter((o) => o.picked);
    if (nb.status === 'decided' && picked.length) {
      return { question, text: `Chose ${picked.map((o) => o.title).join(' and ')}.${r.decision && !/^chose\b/i.test(r.decision.trim()) ? ` ${r.decision.trim()}` : ''}`, confidence: 'medium', basis: 'A decision made from the shortlist.', findings: [...picked, ...running.filter((o) => !o.picked)].slice(0, 5).map(line), open: unmet };
    }
    const all = (r.options?.more ?? 0) + running.length;
    return { question, text: `${n(all, 'option is', 'options are')} in the running. Nothing is chosen yet; the first is ${running[0]!.title}.`, confidence: 'low', basis: 'A shortlist still being worked on: nothing is chosen yet.', findings: running.slice(0, 5).map(line), open: unmet };
  }
  const one = r.about?.company ?? r.about?.person;
  if (one && (one.summary || one.facts.length)) {
    return { question, text: one.summary || `What sua found about ${one.name}.`, confidence: 'medium', basis: 'What was found about who or what it is on, not a researched answer.', findings: one.facts.slice(0, 6).map((f) => `${f.label}: ${f.value}`), open: one.open.slice(0, 4) };
  }
  return undefined;
}

/**
 * What a poster is drawn from: the written answer, or for any other kind of
 * notebook what it holds (see posterAnswerOf, which needs its `entries`),
 * and the page its question named when there is one. Or why there can't be one.
 */
export function posterInputs(nb: Notebook, style?: string, entries: readonly NotebookEntry[] = []): { inputs: Record<string, string>; page?: string } | { reason: string } {
  const made = nb.answer?.text ? undefined : posterAnswerOf(nb, entries);
  if (!nb.answer?.text && !made) return { reason: 'There is nothing in it to make a poster of yet. Run its first step, or add an option.' };
  const page = posterPage(nb);
  // In a written answer's shape: each finding a line of its own.
  const { question, text, confidence, basis, findings, open, contradictions, against, wouldChange, testNext, sections } = nb.answer?.text ? nb.answer : { ...made!, findings: made!.findings.map((f) => ({ text: f })), contradictions: undefined, against: undefined, wouldChange: undefined, testNext: undefined, sections: undefined };
  return {
    inputs: {
      ANSWER: JSON.stringify({ question, text, confidence, basis, findings, open, contradictions, against, wouldChange, testNext, sections }),
      PAGE_URL: page?.url ?? '',
      PAGE_TEXT: (page?.text ?? '').slice(0, 6000),
      TITLE: nb.title,
      REVIEW: posterReview(nb),
      ...(style ? { STYLE: style } : {}),
    },
    ...(page ? { page: page.url } : {}),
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
  const from = posterInputs(nb, pictureStyle(ctx.dataDir ? loadBrandTheme(ctx.dataDir) : undefined), store.entries(nb.id, 1000));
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
  store.addPicture(nb.id, { title: `Poster: ${nb.title}`, body: nb.answer?.text ? 'Drawn by Answer poster from the written answer and the page the question named.' : 'Drawn by Answer poster from what the notebook held when it was drawn.', by: `agent:${ANSWER_POSTER_ID}`, runId: run.runId, contentType: read.contentType, bytes: read.bytes });
  return { since, status: 'done' };
}
