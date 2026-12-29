/**
 * A write step: sua's writer (`notebook-writer`) writes what the notebook
 * was for from what it has. For a meeting, the talking points: each a point
 * to raise, why it matters to them, a question, and the themes it rests on
 * (by id: the quotes and sources shown with it are the themes' own, never
 * the writer's words), then more questions and what to watch for. Kept on
 * the notebook (Notebook.briefing); the agenda and the brief show it.
 * For a plan (shape "plan"), the plan in order, a day or slot each, with
 * what to do first and what's open (Notebook.plan); the Plan page shows it.
 * For a question (a step with shape "answer"), the answer: how sure and
 * why, the findings it rests on (by id, the same way), and what's still
 * open (Notebook.answer); the Answer page and the brief show it.
 */
import { CARRIED_BY } from './notebook-carry.js';
import { agentForCopy } from './experiment-copy-agent.js';
import { notebookAffiliations, optionFacets } from './notebook-widgets.js';
import { NotebookStore, addressesYou, BRIEFING_PARTS, asksForPick, asksForRunbook, answerSubjects, evidenceOrigin, subjectHost, optionLink, type BriefingRules, givenForStep, givenForSteps, openConflicts, cleanBriefing, cleanAnswer, notebookAmounts, cleanPlan, extractTaggedJson, notebookViewData, rankOptions, cleanSiteReview, siteReviewSections, siteNorm, SITE_READ_BY, type Notebook, type NotebookAnswer, type NotebookEntry, type NotebookPick, type NotebookPickOne, type NotebookStep } from '@some-useful-agents/core';
import { asksAboutOwnPage, readWithResearch, siteReadGiven } from './notebook-site-read.js';
import type { getContext } from '../context.js';
import { runDispatchedAgentToTerminal } from '../routes/inbox-engine.js';
import { NOTEBOOK_WRITER_ID } from './notebook-step-agents.js';
import { reconcileAbout } from './notebook-reconcile.js';

type Ctx = ReturnType<typeof getContext>;

const text = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : typeof v === 'number' ? String(v) : '');

/**
 * The pages a writer reads first, best first (ADR-0083): those from outside
 * what it's about (the few independent voices), then primary sources, before
 * the subjects' secondary pages,
 * a quote found on its page before one that wasn't, then the newest; no
 * more than 3 from one publisher until the others have had their turn.
 */
export function bestSources(entries: readonly NotebookEntry[], subjects: readonly string[], n: number): NotebookEntry[] {
  const pages = entries.filter((e) => e.kind === 'evidence' && e.fingerprint);
  const score = (e: NotebookEntry) => {
    const o = evidenceOrigin(e, subjects);
    return (o?.kind === 'primary' ? 4 : 0) + (o && !o.whose ? 5 : 0) + (o?.kind === 'independent' ? 1 : 0)
      + (e.trace?.status === 'found' ? 2 : e.trace?.status === 'missing' ? -3 : 0);
  };
  // Newest first within a score (entries come newest first).
  const ranked = pages.map((e, i) => ({ e, s: score(e), i })).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.e);
  const per = new Map<string, number>();
  const first: NotebookEntry[] = []; const later: NotebookEntry[] = [];
  for (const e of ranked) {
    const p = (evidenceOrigin(e, subjects)?.publisher ?? '').toLowerCase();
    const k = (per.get(p) ?? 0) + 1; per.set(p, k);
    (k <= 3 ? first : later).push(e);
  }
  return [...first, ...later].slice(0, n);
}

/** A source's trace, as the writer reads it (ADR-0082). */
const TRACE_WORDS = { found: 'found on its page', missing: 'not found on its page', unread: "its page couldn't be read", 'no-quote': 'no quote to check' } as const;

/** Whole days from today to a meeting's date, both as local dates (not UTC: an evening isn't tomorrow). */
export function daysUntil(when: string, now = new Date()): number {
  const [y, m, d] = when.split('T')[0].split('-').map(Number);
  return Math.round((new Date(y, m - 1, d).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);
}

/** What the writer reads: the notebook (what it's for, who it's about) and its themes (what they said, each with its id). Pure. */
export function writerInputs(nb: Notebook, entries: readonly NotebookEntry[], step: Pick<NotebookStep, 'target' | 'shape'>, opts: { keep?: string[]; count?: number } = {}): Record<string, string> {
  const quoteF = nb.fields.find((f) => f.role === 'quote');
  const askF = nb.fields.find((f) => f.role === 'ask');
  const all = notebookViewData(nb, entries).notebook.options;
  // A write-up reads the field ranked (the best first) and a few of the ruled out, with why, so it can say what rules the rest out.
  const options = step.shape === 'writeup'
    ? [...rankOptions(nb, all).filter((o) => !o.ruledOut), ...all.filter((o) => o.ruledOut).slice(0, 5)]
    : all.filter((o) => !o.ruledOut);
  const failedF = (id: string): string[] => (step.shape === 'writeup' ? Object.entries(entries.find((e) => e.id === id)?.failedChecks ?? {}).map(([c, why]) => `${c}: ${why}`) : []);
  const about = (who: 'person' | 'company') => {
    const one = nb.about?.[who];
    // A fact sources disagree on isn't stated as true: the writer gets both sides.
    const open = openConflicts(one);
    return one ? {
      name: one.name, ...(one.summary ? { summary: one.summary } : {}), facts: one.facts.filter((f) => !open.some((c) => c.fact === f.key)).map((f) => `${f.label}: ${f.value}`),
      ...(open.length ? { unsettled: open.map((c) => ({ fact: c.label, sides: c.claims.map((x) => `${x.value}${x.when ? ` (${x.when})` : ''}`), question: c.question })) } : {}),
      // Its competitors, named on a page, with how each competes.
      ...(one.competitors?.length ? { competitors: one.competitors.map((c) => `${c.name}${c.how ? `: ${c.how}` : ''}`) } : {}),
      // A person's other companies (and any a settled conflict set aside).
      ...(who === 'person' && notebookAffiliations(nb).length ? { otherCompanies: notebookAffiliations(nb).map((a) => `${a.name}${a.role ? ` (${a.role})` : ''}${a.what ? `: ${a.what}` : ''}`) } : {}),
    } : undefined;
  };
  // A briefing on a subject (ADR-0080): its sources are its own pages or someone else's.
  const ownHost = step.shape === 'answer' ? subjectHost(nb.briefOn) : undefined;
  const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
  const recommends = step.shape === 'writeup' && asksForPick(nb);
  const seenOn = (id: string): string | undefined => { const e = entries.find((x) => x.id === id); return (e?.lastSeenAt ?? e?.createdAt)?.slice(0, 10); };
  const themes = options.map((o) => {
    const rest = Object.fromEntries(nb.fields.filter((f) => f !== quoteF && f !== askF && f.role !== 'link' && f.role !== 'image' && text(o.fields[f.key])).map((f) => [f.label, text(o.fields[f.key]).slice(0, 200)]));
    return {
      id: o.id, title: o.name,
      ...(quoteF && text(o.fields[quoteF.key]) ? { said: text(o.fields[quoteF.key]).slice(0, 500) } : {}),
      ...(askF && text(o.fields[askF.key]) ? { question: text(o.fields[askF.key]).slice(0, 200) } : {}),
      ...(o.link ? { source: o.link } : {}), ...(o.when ? { when: o.when } : {}),
      // A briefing on a subject: whether the page is the subject's own or someone else's.
      ...(ownHost && o.link ? { whose: hostOf(o.link) === ownHost || hostOf(o.link).endsWith(`.${ownHost}`) ? 'its own site' : 'not its own' } : {}),
      ...(o.chosen ? { chosen: true } : {}), ...(o.checked.length ? { checked: o.checked } : {}),
      // A recommendation says when each was last looked at: a listing can be gone a day later.
      ...(recommends && seenOn(o.id) ? { seen: seenOn(o.id) } : {}),
      ...(Object.keys(rest).length ? { facts: rest } : {}),
      // A write-up also sees what failed, what ruled one out, and the short labels its facets give (ready-made groups).
      ...(failedF(o.id).length ? { failed: failedF(o.id) } : {}),
      ...(step.shape === 'writeup' && o.ruledOut ? { ruledOut: o.ruledOut.reason || 'ruled out' } : {}),
      ...(step.shape === 'writeup' && Object.keys(optionFacets(nb, o) ?? {}).length ? { groups: optionFacets(nb, o) } : {}),
    };
  });
  const subjects = answerSubjects(nb);
  // An answer or plan (or a write-up) also rests on the pages its research found that explain (evidence with its page), cited by id like an option.
  const asSource = (e: NotebookEntry) => {
    // Who publishes it, and whether it's one of the subjects' own page or from outside them (ADR-0081).
    const o = evidenceOrigin(e, subjects);
    return {
      id: e.id, title: e.title, ...(e.body ? { said: e.body.replace(/\s+/g, ' ').slice(0, 500) } : {}), source: e.fingerprint!, explains: true,
      ...(o ? { publisher: o.publisher, ...(o.kind ? { kind: o.kind } : {}), whose: o.whose ? `${o.whose}'s own` : 'from outside the subjects' } : {}),
      // Whether its quote is on its page, as the check step found (ADR-0082).
      ...(e.trace ? { quote: TRACE_WORDS[e.trace.status] } : {}),
    };
  };
  const writes = step.shape === 'answer' || step.shape === 'plan' || step.shape === 'writeup';
  // An answer or plan (or a write-up) also rests on the pages its research found that explain (evidence with its page), cited by id like an option.
  // A read's notes (ADR-0107) come after them in slots of their own, so a read never crowds out the research (ADR-0108).
  const researched = writes ? bestSources(entries.filter((e) => e.by !== SITE_READ_BY), subjects, 12).slice(0, 8).map(asSource) : [];
  const readNotes = writes && nb.siteRead ? entries.filter((e) => e.by === SITE_READ_BY && e.kind === 'evidence').slice(0, 8).map(asSource) : [];
  const explains = [...researched, ...readNotes];
  const person = about('person');
  const company = about('company');
  // An answer also reads the notes its research left (what a search said it found, or couldn't).
  const notes = step.shape === 'answer' || step.shape === 'plan' || step.shape === 'writeup'
    ? entries.filter((e) => e.kind === 'note' && !/^Met: /.test(e.title)).slice(0, 12).map((e) => `${e.title}${e.body ? `: ${e.body}` : ''}`.replace(/\s+/g, ' ').slice(0, 400))
    : [];
  // The meeting it prepares for: when (and how soon), your goal, what you know.
  const m = nb.meeting;
  const meeting = m ? {
    ...(m.when ? { when: m.when, daysAway: daysUntil(m.when) } : {}),
    ...(m.goal ? { goal: m.goal } : {}), ...(m.notes ? { notes: m.notes } : {}),
  } : undefined;
  return {
    NOTEBOOK: JSON.stringify({
      title: nb.title, for: nb.statement, limits: nb.params, doneWhen: nb.criteria.map((c) => c.text),
      ...(person ? { person } : {}), ...(company ? { company } : {}), ...(notes.length ? { notes } : {}),
      // A briefing on one named thing is written in parts.
      ...(nb.briefOn && step.shape === 'answer' ? { briefingOn: { name: nb.briefOn.name, kind: nb.briefOn.kind, ...(ownHost ? { ownSite: ownHost } : {}), parts: BRIEFING_PARTS.map((p) => ({ part: p.id, title: p.title, covers: p.covers })) } } : {}),
      ...(meeting && Object.keys(meeting).length ? { meeting } : {}),
      // A site review (ADR-0107): how the page reads, from its read step; the answer is the verdict, with up to 3 changes.
      ...(nb.siteRead && step.shape === 'answer' ? { siteReview: siteReviewInput(nb) } : {}),
      // They asked sua to choose: the write-up is a recommendation (buy, runner-up, skip), ranked once, here.
      ...(recommends ? { recommend: true, today: new Date().toISOString().slice(0, 10), checks: nb.checks } : {}),
      // A question in parts (ADR-0106): the answer covers each, then concludes across them.
      ...(nb.parts?.length && step.shape === 'answer' ? { parts: nb.parts.map((p) => ({ part: p.id, question: p.question })) } : {}),
      // A runbook's page: its answer is written as one (steps with how, what you'll see and if not; something to copy).
      // Also a notebook that asks to be taught something, on a page that's still its own (not one you changed).
      ...(step.shape === 'answer' && (nb.layout?.preset === 'runbook' || ((nb.layoutBy === 'notebook' || (!nb.layout && !nb.layoutBy)) && asksForRunbook(nb))) ? { runbook: true } : {}),
      // What it depends on from you: sua's reading of it (or its text), or that it wasn't given (never written as if known).
      ...(givenForSteps(nb).length ? { given: givenForSteps(nb).map((g) => { const f = givenForStep(g); return !f.given ? { what: g.label, notGiven: true, rule: 'Never assume it or say anything matches it; say the results are not matched to it.' } : f.lines ? { what: g.label, asRead: f.lines } : { what: g.label, text: (g.text ?? '').slice(0, 8000) }; }) } : {}),
      // What you struck isn't written again (points, findings, plan items); replacing some, the ones you're keeping.
      ...(struckOf(nb, step).length ? { skip: struckOf(nb, step) } : {}),
      ...(opts.keep ? { keep: opts.keep } : {}),
    }),
    THEMES: JSON.stringify([...themes.slice(0, 30 - explains.length), ...explains]),
    COUNT: opts.keep ? String(Math.max(1, opts.count ?? 1)) : String(Math.min(8, Math.max(3, step.target ?? 4))),
    SHAPE: step.shape === 'answer' ? 'answer' : step.shape === 'plan' ? 'plan' : step.shape === 'writeup' ? 'write-up' : 'talking points',
  };
}

/** What you struck from what this step writes (a write-up is kept as the answer). */
const struckOf = (nb: Notebook, step: Pick<NotebookStep, 'shape'>): string[] =>
  (step.shape === 'answer' || step.shape === 'writeup' ? nb.answer?.struck : step.shape === 'plan' ? nb.plan?.struck : nb.briefing?.struck) ?? [];

async function runWriter(ctx: Ctx, inputs: Record<string, string>, onRun?: (runId: string) => void, notebookId?: string): Promise<{ result?: string; error?: string }> {
  if (ctx.notebookWriterRun) return { result: await ctx.notebookWriterRun(inputs) };
  const installed = ctx.agentStore.getAgent(NOTEBOOK_WRITER_ID);
  if (!installed) return { error: `${NOTEBOOK_WRITER_ID} isn't installed` };
  // A notebook an experiment is running may have its writer on another model (ADR-0079).
  const agent = agentForCopy(ctx, notebookId, installed);
  const run = await runDispatchedAgentToTerminal(ctx, agent, inputs);
  onRun?.(run.id);
  return run.status === 'completed' ? { result: run.result } : { error: run.error ?? run.status };
}

/** Write what the notebook was for (a write step's run): its talking points, or its answer. Returns what happened, a line each; never throws. */
/**
 * What a subject briefing's parts must hold to (core BriefingRules): which of
 * its sources are not on the subject's own site, when it has one. Pure.
 */
export function briefingRules(nb: Pick<Notebook, 'briefOn' | 'fields'>, entries: readonly NotebookEntry[]): BriefingRules {
  const own = subjectHost(nb.briefOn);
  if (!own) return {};
  const host = (u: string | undefined) => { try { return u ? new URL(u).hostname.replace(/^www\./, '').toLowerCase() : ''; } catch { return ''; } };
  const outside = new Set<string>();
  for (const e of entries) {
    const h = host(e.kind === 'option' ? optionLink(nb.fields, e.data) : e.fingerprint);
    if (h && h !== own && !h.endsWith(`.${own}`)) outside.add(e.id);
  }
  return { outside };
}

export async function writeBriefing(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep, onRun?: (runId: string) => void): Promise<string[]> {
  if (!store.get(notebookId)) return [];
  // Talking points: first check who they are against what was found, so the points don't state a contested fact.
  const reconciled = !step.shape ? await reconcileAbout(ctx, store, notebookId) : undefined;
  if (reconciled) store.noteRun(notebookId, reconciled);
  const nb = store.get(notebookId);
  if (!nb) return [];
  const entries = store.entries(nb.id, 1000);
  // What it may cite: the options in the running, and for an answer or plan the pages found that explain.
  // A page carried in from a conversation counts once its check found what it says on it (until then it's a claim to test).
  const ids = new Set(entries.filter((e) => (e.kind === 'option' && !e.ruledOut) || (!!step.shape && e.kind === 'evidence' && !!e.fingerprint && (e.by !== CARRIED_BY || e.trace?.status === 'found'))).map((e) => e.id));
  if (!ids.size) return [step.shape === 'answer' ? 'there is nothing to answer from yet: nothing found is in the running' : step.shape === 'plan' ? 'there is nothing to plan with yet: nothing found is in the running' : step.shape === 'writeup' ? 'there is nothing to write up yet: no options in the running' : 'there is nothing to write from yet: no themes in the running'];
  try {
    const { result, error } = await runWriter(ctx, writerInputs(nb, entries, step), onRun, nb.id);
    if (!result) return [`${NOTEBOOK_WRITER_ID}: ${error ?? 'no answer'}`];
    if (step.shape === 'plan') {
      const block = extractTaggedJson(result, 'plan');
      let raw: unknown;
      try { raw = block ? JSON.parse(block) : undefined; } catch { raw = undefined; }
      const plan = cleanPlan(raw, ids, NOTEBOOK_WRITER_ID, undefined, { criteria: nb.criteria.map((c) => c.text), amounts: notebookAmounts(nb) });
      if (!plan) return [`${NOTEBOOK_WRITER_ID}: no plan came back`];
      store.setPlan(nb.id, plan);
      const days = new Set(plan.items.map((i) => i.when)).size;
      return [`wrote the plan: ${String(plan.items.length)} thing${plan.items.length === 1 ? '' : 's'} over ${String(days)} day${days === 1 ? '' : 's'} or slots`];
    }
    if (step.shape === 'answer' || step.shape === 'writeup') {
      // A write-up (a shortlist written up) is an answer in shape, kept as one (ADR-0069).
      const block = extractTaggedJson(result, 'answer');
      let raw: unknown;
      try { raw = block ? JSON.parse(block) : undefined; } catch { raw = undefined; }
      const cleaned = cleanAnswer(raw, ids, nb.statement || nb.title, NOTEBOOK_WRITER_ID, undefined, { criteria: nb.criteria.map((c) => c.text), amounts: notebookAmounts(nb), ...(nb.briefOn && step.shape === 'answer' ? { briefing: briefingRules(nb, entries) } : {}) });
      if (!cleaned) return [`${NOTEBOOK_WRITER_ID}: no ${step.shape === 'writeup' ? 'write-up' : 'answer'} came back`];
      // A site review: its changes checked against the page, and its parts laid out in code from the read (ADR-0107).
      const reviewed = nb.siteRead && step.shape === 'answer' ? withSiteReview(cleaned, raw, nb, entries) : cleaned;
      // A recommendation: its picks checked against the notebook, and its confidence capped by what's open about the buy.
      const answer = step.shape === 'writeup' && asksForPick(nb) ? withPick(reviewed, raw, nb, entries) : reviewed;
      store.setAnswer(nb.id, answer);
      if (answer.pick) return [`wrote the recommendation (${answer.confidence} confidence; facts ${answer.pick.facts?.confidence ?? 'not rated'}): ${answer.pick.buy ? `buy ${answer.pick.buy.name}` : 'no buy'}${answer.pick.runnerUp ? `, runner-up ${answer.pick.runnerUp.name}` : ''}${answer.pick.skip?.length ? `, skip ${String(answer.pick.skip.length)}` : ''}`];
      const parts = (answer.sections ?? []).map((x) => x.title.toLowerCase());
      return [`wrote the ${step.shape === 'writeup' ? 'write-up' : 'answer'} (${answer.confidence} confidence) with ${String(answer.findings.length)} finding${answer.findings.length === 1 ? '' : 's'}${parts.length ? `, and ${parts.join(', ')}` : ''}`];
    }
    const block = extractTaggedJson(result, 'briefing');
    let raw: unknown;
    try { raw = block ? JSON.parse(block) : undefined; } catch { raw = undefined; }
    let briefing = cleanBriefing(raw, ids, NOTEBOOK_WRITER_ID);
    if (!briefing) return [`${NOTEBOOK_WRITER_ID}: no talking points came back`];
    // A point and its why are notes to the reader about the person: one that speaks to the person ("you urged…")
    // goes back to the writer once, with that said. Only its question is words to say to them.
    const spoken = (b: typeof briefing) => (b?.points ?? []).filter((p) => addressesYou(p.text) || addressesYou(p.why ?? ''));
    let voice = '';
    if (spoken(briefing).length) {
      const fix = `This is a second try. In the last one, ${String(spoken(briefing).length)} of the points spoke to the person they are about as "you" in "text" or "why" (for example: "${spoken(briefing)[0]!.text.slice(0, 120)}"). Write them again: "text" and "why" are notes to the reader, so the person is "he", "she", "they" or their name there; only "ask" speaks to them.`;
      const again = await runWriter(ctx, { ...writerInputs(nb, entries, step), FIX: fix }, onRun, nb.id);
      const block2 = again.result ? extractTaggedJson(again.result, 'briefing') : undefined;
      let raw2: unknown;
      try { raw2 = block2 ? JSON.parse(block2) : undefined; } catch { raw2 = undefined; }
      const second = cleanBriefing(raw2, ids, NOTEBOOK_WRITER_ID);
      if (second && spoken(second).length < spoken(briefing).length) briefing = second;
      voice = spoken(briefing).length ? `; ${String(spoken(briefing).length)} still speak${spoken(briefing).length === 1 ? 's' : ''} to the person as "you" after a second try` : '; rewrote points that spoke to the person as "you"';
    }
    store.setBriefing(nb.id, briefing);
    return [`wrote ${String(briefing.points.length)} talking points${briefing.questions.length ? ` and ${String(briefing.questions.length)} questions` : ''}${voice}`];
  } catch (err) {
    return [`${NOTEBOOK_WRITER_ID}: ${err instanceof Error ? err.message.slice(0, 120) : 'it failed'}`];
  }
}

/**
 * Strike one talking point and have the writer write one new one in its
 * place: not like the ones kept, nor any you struck. The struck point is
 * gone (and remembered) at once; the new one comes when the writer answers.
 * `at` is where it was, `text` what it said (a stale page's point isn't
 * struck). Returns what happened, a line each; never throws.
 */
export function swapTalkingPoint(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep, at: number, text: string, onRun?: (runId: string) => void): Promise<string[]> {
  return strikePoints(ctx, store, notebookId, step, [{ at, text }], 1, onRun);
}

/**
 * Strike talking points (each by its place and words) and have the writer
 * write `write` new ones in the places of the first `write` struck: not like the
 * ones kept, nor any you struck. A point that changed since isn't struck.
 * Returns what happened, a line each; never throws.
 */
export async function strikePoints(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep, strike: ReadonlyArray<{ at: number; text: string }>, write: number, onRun?: (runId: string) => void): Promise<string[]> {
  const nb = store.get(notebookId);
  const b = nb?.briefing;
  const gone = b ? strike.filter((x) => b.points[x.at]?.text === x.text) : [];
  if (!nb || !b || !gone.length) return [strike.length === 1 ? 'that point has changed since; nothing was struck' : 'those points have changed since; nothing was struck'];
  const at = new Set(gone.map((x) => x.at));
  const texts = gone.map((x) => x.text);
  const keep = b.points.filter((_, i) => !at.has(i));
  store.setBriefing(nb.id, { ...b, points: keep, struck: [...(b.struck ?? []).filter((x) => !texts.includes(x)), ...texts] }, { swap: true });
  const struck = texts.length === 1 ? `struck "${texts[0]}"` : `struck ${String(texts.length)} points`;
  const want = Math.min(write, gone.length);
  if (!want) return [struck];
  const entries = store.entries(nb.id, 1000);
  const ids = new Set(entries.filter((e) => e.kind === 'option' && !e.ruledOut).map((e) => e.id));
  if (!ids.size) return [struck, `there is nothing to write ${want === 1 ? 'a new one' : 'new ones'} from: no themes in the running`];
  try {
    const { result, error } = await runWriter(ctx, writerInputs(store.get(nb.id)!, entries, step, { keep: keep.map((p) => p.text), count: want }), onRun);
    if (!result) return [struck, `${NOTEBOOK_WRITER_ID}: ${error ?? 'no answer'}`];
    const block = extractTaggedJson(result, 'briefing');
    let raw: unknown;
    try { raw = block ? JSON.parse(block) : undefined; } catch { raw = undefined; }
    const pick = (r: unknown) => (cleanBriefing(r, ids, NOTEBOOK_WRITER_ID)?.points ?? []).filter((p) => !keep.some((k) => k.text === p.text) && !texts.includes(p.text)).slice(0, want);
    let fresh = pick(raw);
    if (!fresh.length) return [struck, `${NOTEBOOK_WRITER_ID}: no new point came back`];
    // A new point is a note to the reader too: one that speaks to the person goes back to the writer once.
    const spoken = (ps: typeof fresh) => ps.filter((p) => addressesYou(p.text) || addressesYou(p.why ?? '')).length;
    if (spoken(fresh)) {
      const fix = `This is a second try. The last one spoke to the person the points are about as "you" in "text" or "why" (for example: "${fresh.find((p) => addressesYou(p.text) || addressesYou(p.why ?? ''))!.text.slice(0, 120)}"). "text" and "why" are notes to the reader, so the person is "he", "she", "they" or their name there; only "ask" speaks to them.`;
      const again = await runWriter(ctx, { ...writerInputs(store.get(nb.id)!, entries, step, { keep: keep.map((p) => p.text), count: want }), FIX: fix }, onRun);
      const block2 = again.result ? extractTaggedJson(again.result, 'briefing') : undefined;
      let raw2: unknown;
      try { raw2 = block2 ? JSON.parse(block2) : undefined; } catch { raw2 = undefined; }
      const second = pick(raw2);
      if (second.length && spoken(second) < spoken(fresh)) fresh = second;
    }
    // Into the places the struck ones had, in what's there now (you may have edited meanwhile).
    const now = store.get(nb.id)?.briefing;
    if (!now) return [struck];
    const points = [...now.points];
    // The first struck get the new ones, each where it was (less the struck ones before it that aren't replaced).
    const redone = gone.slice(0, fresh.length).map((x) => x.at).sort((x, y) => x - y);
    const dropped = gone.slice(fresh.length).map((x) => x.at);
    redone.forEach((was, i) => points.splice(Math.min(was - dropped.filter((d) => d < was).length, points.length), 0, fresh[i]));
    store.setBriefing(nb.id, { ...now, points }, { swap: true });
    return [struck, fresh.length === 1 ? `wrote a new one: "${fresh[0].text}"` : `wrote ${String(fresh.length)} new ones: ${fresh.map((p) => `"${p.text}"`).join('; ')}`];
  } catch (err) {
    return [struck, `${NOTEBOOK_WRITER_ID}: ${err instanceof Error ? err.message.slice(0, 120) : 'it failed'}`];
  }
}

const LEVELS = ['low', 'medium', 'high'] as const;

/**
 * An answer as a recommendation: the writer's picks kept only where they
 * name an option of the notebook (the buy and the runner-up ones still in
 * the running, and different), its confidence capped by what isn't
 * confirmed about the buy (the checks it hasn't passed, and what the writer
 * listed as unverified), the facts' confidence kept apart from it, the pick
 * laid out first as a part of its own, and a Sold prices part that says so
 * when there are none. An answer once said "fairly sure" with the pick's
 * availability and era both unconfirmed. Pure.
 */
export function withPick(answer: NotebookAnswer, raw: unknown, nb: Notebook, entries: readonly NotebookEntry[]): NotebookAnswer {
  const v = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const p = (v.pick && typeof v.pick === 'object' ? v.pick : {}) as Record<string, unknown>;
  const options = new Map(entries.filter((e) => e.kind === 'option').map((e) => [e.id, e]));
  const view = new Map(notebookViewData(nb, entries).notebook.options.map((o) => [o.id, o]));
  const one = (x: unknown, running: boolean): NotebookPickOne | undefined => {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    const e = typeof o.id === 'string' ? options.get(o.id) : undefined;
    if (!e || (running && e.ruledOut)) return undefined;
    const unverified = (Array.isArray(o.unverified) ? o.unverified : []).map(text).filter(Boolean).map((u) => u.slice(0, 120)).slice(0, 6);
    return { id: e.id, name: e.title.slice(0, 120), why: text(o.why).slice(0, 300), ...(unverified.length ? { unverified } : {}) };
  };
  const buy = one(p.buy, true);
  const second = one(p.runner_up ?? p.runnerUp, true);
  const runnerUp = second && second.id !== buy?.id ? second : undefined;
  const skip = (Array.isArray(p.skip) ? p.skip : []).map((x) => one(x, false)).filter((x): x is NotebookPickOne => !!x && x.id !== buy?.id && x.id !== runnerUp?.id).slice(0, 4);
  const fc = LEVELS.find((c) => c === text(p.facts_confidence ?? p.factsConfidence).toLowerCase());
  const factsBasis = text(p.facts_basis ?? p.factsBasis).slice(0, 240);
  // What's open about the buy: the notebook's checks it hasn't passed, and what the writer says isn't confirmed.
  const unpassed = buy ? nb.checks.filter((c) => !(view.get(buy.id)?.checked ?? []).includes(c)) : [];
  const openAbout = buy ? [...new Set([...(buy.unverified ?? []), ...unpassed.map((c) => `not confirmed: ${c}`)])] : [];
  const cap = !buy ? 'low' : openAbout.length >= 2 ? 'low' : openAbout.length === 1 ? 'medium' : 'high';
  const confidence = LEVELS[Math.min(LEVELS.indexOf(answer.confidence), LEVELS.indexOf(cap))];
  const capped = confidence !== answer.confidence
    ? (buy ? `Lowered from ${answer.confidence}: ${String(openAbout.length)} thing${openAbout.length === 1 ? '' : 's'} about the buy ${openAbout.length === 1 ? 'isn’t' : 'aren’t'} confirmed.` : `Lowered from ${answer.confidence}: nothing is recommended to buy.`)
    : undefined;
  const pick: NotebookPick = {
    ...(buy ? { buy: openAbout.length ? { ...buy, unverified: openAbout.slice(0, 8) } : buy } : {}),
    ...(runnerUp ? { runnerUp } : {}), ...(skip.length ? { skip } : {}),
    ...(fc ? { facts: { confidence: fc, ...(factsBasis ? { basis: factsBasis } : {}) } } : {}),
    ...(capped ? { capped } : {}),
  };
  const line = (label: string, o: NotebookPickOne) => ({ text: `${label}: ${o.name}`, ...(o.why || o.unverified?.length ? { detail: [o.why, o.unverified?.length ? `Not confirmed: ${o.unverified.join('; ')}.` : ''].filter(Boolean).join(' ') } : {}), from: [o.id] });
  const items = [...(buy ? [line('Buy', pick.buy!)] : []), ...(runnerUp ? [line('Runner-up', runnerUp)] : []), ...skip.map((o) => line('Skip', o))];
  const writers = (answer.sections ?? []).filter((x) => x.key !== PICK_KEY && !/^the (?:pick|top three)\b/i.test(x.title));
  // Sold prices or the plain statement that none were found: asking prices are never left to stand in for them.
  const sold = writers.some((x) => /\bsold\b/i.test(x.title)) ? [] : [{ kind: 'text' as const, title: 'Sold prices', body: 'No sold prices were found, so the prices here are asking prices only.' }];
  const sections = [
    ...(items.length ? [{ kind: 'steps' as const, title: 'The pick', key: PICK_KEY, place: 'lead' as const, gist: buy ? `Buy ${buy.name}`.slice(0, 80) : 'None is a buy yet', items }] : []),
    ...writers, ...sold,
  ];
  // The two ratings, each named: the recommendation's is the answer's own; the facts' rides in the basis.
  const basis = [`Recommendation: ${answer.basis ?? ''}`.trim(), capped ?? '', fc ? `Facts: ${fc}${factsBasis ? ` (${factsBasis.replace(/\.$/, '')})` : ''}.` : ''].filter((x) => x && x !== 'Recommendation:').join(' ');
  return { ...answer, confidence, ...(basis ? { basis } : {}), pick, sections };
}

/** The key of the part a recommendation's pick is laid out in. */
export const PICK_KEY = 'pick';

/** What the writer is told about the page a site review is of: the read, and the rules for its changes (ADR-0107). */
export function siteReviewInput(nb: Notebook): Record<string, unknown> {
  const r = nb.siteRead!;
  const given = siteReadGiven(nb);
  return {
    page: r.url, readOn: r.at.slice(0, 10),
    // With research beside the read (ADR-0108): the answer is the line to lead with and the case for it; the changes move the page toward it.
    ...(readWithResearch(nb) ? { withResearch: true } : {}),
    // Whose page it is: "your page" only when the asker said it's theirs.
    ownPage: asksAboutOwnPage(`${nb.asked ?? ''} ${nb.statement ?? ''} ${nb.title}`),
    buyer: r.buyer ?? null, goal: r.goal ?? null, ...(given.TRAFFIC ? { traffic: given.TRAFFIC } : {}),
    firstScreen: r.firstScreen, works: r.works, observations: r.observations, cta: r.cta ?? null,
    proof: r.proof, objections: r.objections, jargon: r.jargon, has: r.has, couldntSee: r.couldntSee,
    // The pages it links to that the read glanced at (ADR-0109): what's there is one click away, not missing.
    ...(r.linked?.length ? { linked: r.linked } : {}),
  };
}

/**
 * An answer as a site review: the writer's changes kept only where code
 * stands behind them, and the review's parts, built from the read, in place
 * of any sections the writer wrote. Pure.
 */
export function withSiteReview(answer: NotebookAnswer, raw: unknown, nb: Notebook, entries: readonly NotebookEntry[]): NotebookAnswer {
  const read = nb.siteRead!;
  const notes = new Map<string, string>();
  for (const e of entries) {
    if (e.by !== SITE_READ_BY) continue;
    const q = /^"([^"]+)"/.exec(e.body)?.[1];
    if (q && !notes.has(siteNorm(q))) notes.set(siteNorm(q), e.id);
  }
  const evidence = (q: string) => notes.get(siteNorm(q));
  // What the page and its owner said: the page's text (read when the question named it), the read's quotes, what was given.
  const corpus = (nb.given ?? []).filter((g) => g.state === 'given' && g.text).map((g) => g.text!).join('\n');
  const v = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const review = cleanSiteReview(v.site_review ?? v.siteReview, read, corpus, evidence);
  const { sections: writers, siteReview: _was, ...rest } = answer;
  const built = siteReviewSections(read, review, evidence, siteReadGiven(nb).TRAFFIC || undefined);
  // With research beside the read (ADR-0108): the writer's argument first, then the changes that move the page toward it, who it's for, then the read's parts.
  // A writer's row marked as backed by an outside source that cites only the page's own read is the page's own word (ADR-0111).
  const readIds = new Set(entries.filter((e) => e.by === SITE_READ_BY).map((e) => e.id));
  const honest = (writers ?? []).map((x) => (x.kind === 'table' ? { ...x, rows: x.rows.map((r) => (r.mark === 'outside' && r.from.every((id) => readIds.has(id)) ? { ...r, mark: 'own' as const } : r)) } : x));
  const sections = readWithResearch(nb) ? argumentFirst(honest, built) : built;
  return { ...rest, ...(review ? { siteReview: review } : {}), ...(sections.length ? { sections } : {}) };
}


/** A review with research: the writer's sections (the case, by part), then the changes, then who it's for, then the rest of the read. Pure. */
export function argumentFirst(writers: NonNullable<NotebookAnswer['sections']>, review: NonNullable<NotebookAnswer['sections']>): NonNullable<NotebookAnswer['sections']> {
  // The writer's first part is the case for the line: it starts open; the rest fold past the page's budget (ADR-0110).
  const own = writers.filter((x) => !x.key?.startsWith('site-')).map((x, i) => (i === 0 && !x.place ? { ...x, place: 'case' as const } : x));
  const pick = (key: string) => review.filter((x) => x.key === key);
  return [...own, ...pick('site-changes'), ...pick('site-buyer'), ...review.filter((x) => x.key !== 'site-changes' && x.key !== 'site-buyer')];
}
