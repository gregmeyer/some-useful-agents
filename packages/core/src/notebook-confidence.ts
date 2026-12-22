/**
 * How sure an answer is, from its evidence rather than the writer's word
 * (SIFT: stop, and weigh the evidence; ADR-0083). The writer says high,
 * medium or low; code caps it from what the notebook knows about the sources
 * the answer cites: how many publishers outside its subjects back it
 * (ADR-0081), how its findings traced to their pages (ADR-0082), and whether
 * its sources disagree. Never raised, only capped, each cap with its reason
 * in plain words. Pure.
 */
import { answerSubjects, evidenceOrigin, sourceSpread } from './notebook-source-origin.js';
import { findingTrace } from './notebook-trace.js';
import type { Notebook, NotebookAnswer, NotebookEntry } from './notebooks.js';

/** Who files a read step's notes (the dashboard's site reader step; ADR-0107). */
export const SITE_READ_BY = 'agent:site-reader';

/** "A2UI, AG-UI or CopilotKit". */
const orList = (xs: readonly string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`);

export type AnswerConfidence = NotebookAnswer['confidence'];
const RANK: Record<AnswerConfidence, number> = { low: 0, medium: 1, high: 2 };

export interface AnswerSureness {
  /** What the writer said. */
  said: AnswerConfidence;
  /** What it is, capped by its evidence. */
  shown: AnswerConfidence;
  /** Why it isn't higher than the writer said, each a short clause ("every source it cites is the subjects' own"); empty when not capped. */
  why: string[];
}

/** Every entry id an answer cites (its findings, its sections' rows and steps, its contradictions), once each. */
export function answerCitedIds(a: Pick<NotebookAnswer, 'findings' | 'sections' | 'contradictions'>): string[] {
  const out = new Set<string>();
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (k === 'from' && Array.isArray(x)) x.forEach((id) => { if (typeof id === 'string') out.add(id); });
      else if (k !== 'previous') walk(x);
    }
  };
  walk(a.findings); walk(a.sections); walk(a.contradictions);
  return [...out];
}

/** How a finding stands: an interpretation as the writer marked it, else how what it cites traced (undefined before any trace). */
export function findingStatus(nb: Pick<Notebook, 'title' | 'statement' | 'briefOn'> & Partial<Pick<Notebook, 'checks'>>, f: NotebookAnswer['findings'][number], byId: ReadonlyMap<string, NotebookEntry>): 'interpretation' | 'verified' | 'supported' | 'unverified' | undefined {
  if (f.kind === 'interpretation') return 'interpretation';
  const subjects = answerSubjects(nb);
  const cited = f.from.map((id) => byId.get(id)).filter((e): e is NotebookEntry => !!e && e.kind === 'evidence')
    .map((e) => { const o = evidenceOrigin(e, subjects); return { ...(e.trace ? { trace: e.trace } : {}), ...(o ? { origin: o } : {}) }; });
  const fromPages = findingTrace(cited);
  if (fromPages) return fromPages;
  // A finding about options (a write-up's "these three lead"): how they did on the notebook's checks, each
  // confirmed by sua's checker with a quote from the option's own page. Verified: every one passed every check;
  // supported: some checks passed; unverified: none was confirmed.
  const checks = nb.checks ?? [];
  const options = f.from.map((id) => byId.get(id)).filter((e): e is NotebookEntry => !!e && e.kind === 'option');
  if (!checks.length || !options.length) return undefined;
  const passed = (e: NotebookEntry) => checks.filter((c) => (e.checked ?? []).some((d) => d.toLowerCase() === c.toLowerCase())).length;
  if (options.every((e) => passed(e) === checks.length)) return 'verified';
  return options.some((e) => passed(e) > 0) ? 'supported' : 'unverified';
}

/**
 * The caps, in order, applied only to what an answer rests on from pages
 * (evidence); an answer that cites none (a shortlist's write-up) keeps the
 * writer's word.
 * - fewer than two publishers outside its subjects among what it cites: medium;
 * - its sources not traced yet (the notebook has a check step): medium;
 * - no factual finding traced to a primary page: medium;
 * - most factual findings' quotes not found: low; some not found: medium;
 * - its sources disagree (contradictions it noted): medium;
 * - everything it cites is from one publisher: low;
 * - it calls its own recommendation a hypothesis or untested: low.
 */
export function answerConfidence(nb: Pick<Notebook, 'title' | 'statement' | 'briefOn' | 'steps' | 'answer'> & Partial<Pick<Notebook, 'siteRead'>>, entries: readonly NotebookEntry[]): AnswerSureness | undefined {
  const a = nb.answer;
  if (!a?.text) return undefined;
  const byId = new Map(entries.map((e) => [e.id, e]));
  // What it rests on: its evidence, and options that are pages of their own (an answer's sources can be either).
  // A site review's notes on the page it reviews (ADR-0107) are that page read, every quote checked against it in code:
  // the page is what's being judged, not a source to corroborate, so they don't count toward who publishes what it rests on.
  const cited = answerCitedIds(a).map((id) => byId.get(id)).filter((e): e is NotebookEntry => !!e && e.by !== SITE_READ_BY && (e.kind === 'evidence' || (e.kind === 'option' && /^https?:\/\//i.test(e.fingerprint ?? ''))));
  const caps: Array<{ to: AnswerConfidence; why: string }> = [];
  // An answer resting on a read of a page whose buyer the read assumed: it can't be surer than that guess (even when no change survived the check).
  if (nb.siteRead && !nb.siteRead.buyer?.given) caps.push({ to: 'medium', why: "who the page is for is assumed, not something you said" });
  // It calls its own recommendation a hypothesis or untested (in its answer or its parts): it can't be surer than it says.
  const own = [a.text, ...(a.sections ?? []).map((x) => `${x.title} ${JSON.stringify(x)}`)].join(' ');
  if (/\bhypothes[ie]s\b|\buntested\b/i.test(own)) caps.push({ to: 'low', why: 'the answer calls its own recommendation a hypothesis to test' });
  if (!cited.length) {
    const binding0 = caps.filter((c) => RANK[c.to] < RANK[a.confidence]);
    const shown0 = binding0.reduce<AnswerConfidence>((m, c) => (RANK[c.to] < RANK[m] ? c.to : m), a.confidence);
    return { said: a.confidence, shown: shown0, why: binding0.map((c) => c.why) };
  }
  const subjects = answerSubjects(nb);
  if (subjects.length) {
    const spread = sourceSpread(cited.map((e) => evidenceOrigin(e, subjects)).filter((o): o is NonNullable<typeof o> => !!o));
    if (spread.outside === 0) caps.push({ to: 'medium', why: `every source it cites is published by ${orList(subjects)} ${subjects.length === 1 ? 'itself' : 'themselves'}` });
    else if (spread.outside < 2) caps.push({ to: 'medium', why: `only one publisher it cites is from outside ${subjects.join(', ')}` });
  }
  const facts = a.findings.filter((f) => f.kind !== 'interpretation');
  const statuses = facts.map((f) => findingStatus(nb, f, byId));
  const traced = statuses.filter((s) => s !== undefined);
  const hasCheck = (nb.steps ?? []).some((s) => s.kind === 'check');
  if (!traced.length && hasCheck) caps.push({ to: 'medium', why: "its sources haven't been traced to their pages yet" });
  if (traced.length) {
    const unverified = traced.filter((s) => s === 'unverified').length;
    if (!traced.includes('verified')) caps.push({ to: 'medium', why: 'no finding traces to a primary source' });
    if (unverified * 2 > traced.length) caps.push({ to: 'low', why: `${String(unverified)} of ${String(traced.length)} findings' quotes weren't found on their pages` });
    else if (unverified) caps.push({ to: 'medium', why: `${String(unverified)} finding${unverified === 1 ? "'s" : "s'"} quote${unverified === 1 ? " wasn't" : "s weren't"} found on ${unverified === 1 ? 'its page' : 'their pages'}` });
  }
  if (a.contradictions?.length) caps.push({ to: 'medium', why: `its sources disagree${a.contradictions.length === 1 ? '' : ` in ${String(a.contradictions.length)} places`}` });
  // One publisher behind everything it cites: nothing confirms it from a second place.
  const hosts = new Set(cited.map((e) => { try { return new URL(e.fingerprint ?? '').hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } }).filter(Boolean));
  if (hosts.size === 1) caps.push({ to: 'low', why: `everything it cites is from one publisher (${[...hosts][0]})` });
  const binding = caps.filter((c) => RANK[c.to] < RANK[a.confidence]);
  const shown = binding.reduce<AnswerConfidence>((m, c) => (RANK[c.to] < RANK[m] ? c.to : m), a.confidence);
  return { said: a.confidence, shown, why: binding.map((c) => c.why) };
}

/** Pages an answer's notebook found after the answer was written: how many, how many primary, how many from outside its subjects (ADR-0083). Undefined when there are none, or no answer. */
export function answerNewSources(nb: Pick<Notebook, 'title' | 'statement' | 'briefOn' | 'answer'>, entries: readonly NotebookEntry[]): { pages: number; primary: number; outside: number } | undefined {
  const a = nb.answer;
  if (!a?.text || !a.at) return undefined;
  const subjects = answerSubjects(nb);
  const pages = new Map<string, NonNullable<ReturnType<typeof evidenceOrigin>>>();
  for (const e of entries) {
    if (e.kind !== 'evidence' || !e.fingerprint || e.createdAt <= a.at) continue;
    const o = evidenceOrigin(e, subjects);
    if (o) pages.set(e.fingerprint.toLowerCase().replace(/[#?].*$/, '').replace(/\/+$/, ''), o);
  }
  if (!pages.size) return undefined;
  const os = [...pages.values()];
  return { pages: os.length, primary: os.filter((o) => o.kind === 'primary').length, outside: subjects.length ? os.filter((o) => !o.whose).length : 0 };
}

