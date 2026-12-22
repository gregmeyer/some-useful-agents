/**
 * A read step: sua's site reader reads a page the way a first-time visitor
 * does (agents/examples/site-reader.yaml), and what it says is kept on the
 * notebook (`siteRead`) and filed as evidence of that page: each note with
 * the page's own words, which code checked against the page before they got
 * here. It's the evidence a site review answers from (docs/notebooks.md
 * "Read step").
 */
import { cleanSiteRead, layoutPreset, SITE_READ_BY, type NotebookLayout, type Notebook, type NotebookSiteRead, type NotebookStep, type NotebookStore } from '@some-useful-agents/core';
import type { DashboardContext } from '../context.js';
import { runDispatchedAgentToTerminal } from '../routes/inbox-engine.js';
import { ensureSystemAgentCurrent } from '../routes/inbox-catalog.js';
import { NAMED_PAGE_LABEL } from './notebook-named-page.js';
import { SITE_READER_ID } from './notebook-step-agents.js';

type Ctx = DashboardContext;

/**
 * What a page's owner can tell the read (each a given input, by these
 * labels): who it's for, what it must get a visitor to do, where its
 * visitors come from. Left out, the read works them out and says they're
 * assumed.
 */
export const SITE_READ_ASKS = {
  BUYER: { label: 'who the page is for', why: 'The read judges the page for this visitor; left out, it works it out from the page and says it assumed.' },
  GOAL: { label: 'what the page must get a visitor to do', why: 'The one action the page is for (sign up, book a demo, buy); left out, it works it out and says it assumed.' },
  TRAFFIC: { label: 'where its visitors come from', why: 'Search, an ad, a friend\'s link: what a visitor already knows when they land.' },
} as const;

const PAGE = /^https?:\/\/\S+$/i;

/** The page a read step reads: its own, else the page the question named, else the first address in what it's for. Pure. */
export function sitePage(nb: Pick<Notebook, 'given' | 'statement' | 'asked'>, step: Pick<NotebookStep, 'page'>): string | undefined {
  if (step.page && PAGE.test(step.page)) return step.page;
  const named = (nb.given ?? []).find((g) => g.state === 'given' && g.label.startsWith(NAMED_PAGE_LABEL) && g.text)?.text?.split('\n')[0]?.trim();
  if (named && PAGE.test(named)) return named;
  const said = `${nb.statement ?? ''}\n${nb.asked ?? ''}`.match(/https?:\/\/[^\s)<>"'\]]+/i)?.[0]?.replace(/[.,;:!?]+$/, '');
  return said && PAGE.test(said) ? said : undefined;
}

/** What the owner told it, by input (BUYER, GOAL, TRAFFIC), from the notebook's given inputs. Pure. */
export function siteReadGiven(nb: Pick<Notebook, 'given'>): Record<'BUYER' | 'GOAL' | 'TRAFFIC', string> {
  const out = { BUYER: '', GOAL: '', TRAFFIC: '' };
  for (const k of Object.keys(SITE_READ_ASKS) as Array<keyof typeof SITE_READ_ASKS>) {
    const g = (nb.given ?? []).find((x) => x.state === 'given' && x.label.toLowerCase() === SITE_READ_ASKS[k].label && x.text?.trim());
    if (g) out[k] = g.text!.replace(/\s+/g, ' ').trim().slice(0, 500);
  }
  return out;
}

/** The site reader's result as a read, else why there isn't one. Pure. */
export function readSiteResult(result: string | undefined, url: string, runId?: string, at = new Date().toISOString()): { read: NotebookSiteRead } | { error: string } {
  let out: { ok?: unknown; reason?: unknown; read?: unknown };
  try { out = JSON.parse(result ?? '') as typeof out; } catch { return { error: 'its answer wasn\'t the read' }; }
  if (out.ok !== true) return { error: typeof out.reason === 'string' && out.reason ? out.reason : 'it had nothing to say about the page' };
  let raw: unknown = out.read;
  if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch { return { error: 'its read wasn\'t JSON' }; } }
  const read = cleanSiteRead({ ...(raw && typeof raw === 'object' ? raw : {}), url, at, ...(runId ? { runId } : {}) });
  return read ? { read } : { error: 'no note on the page was left that quotes it' };
}

const VERDICT_WORD: Record<'works' | 'weak' | 'broken', string> = { works: 'Works', weak: 'Weak', broken: 'Broken' };

/** Each note of a read as evidence of its page: its words, then how it does and why. Pure. */
export function siteReadEvidence(read: NotebookSiteRead): Array<{ title: string; body: string }> {
  const where = (o: { section?: string; viewport?: string }) => [o.section ? `under "${o.section}"` : '', o.viewport ? `on a ${o.viewport}` : ''].filter(Boolean).join(', ');
  const works = read.works.map((w) => ({ title: `What works: ${w.quote}`, body: `"${w.quote}" Works: ${w.why}` }));
  const notes = read.observations.map((o) => ({
    title: `${VERDICT_WORD[o.verdict]}: ${o.quote}`,
    body: `"${o.quote}"${where(o) ? ` (${where(o)})` : ''} ${VERDICT_WORD[o.verdict]}${o.kind === 'opinion' ? ' (an opinion)' : ''}: ${o.why}`,
  }));
  return [...works, ...notes];
}

/** Who filed a read's evidence. */
export { SITE_READ_BY };

/**
 * Read the page and keep how it reads. Returns notes for the step's log;
 * never throws. Read again, the notes filed before for that page go, so
 * evidence never holds two reads of it.
 */
export async function readSite(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep, onRun?: (runId: string) => void): Promise<string[]> {
  const nb = store.get(notebookId);
  if (!nb) return [];
  const url = sitePage(nb, step);
  if (!url) return ['there was no page to read: name one (its address) in the step or the question'];
  const inputs = { URL: url, ...siteReadGiven(nb) };
  let run: { runId?: string; result?: string; error?: string };
  if (ctx.notebookSiteReadRun) {
    run = { result: await ctx.notebookSiteReadRun(inputs) };
  } else {
    // The bundled site reader, refreshed when it changed (a new read, like the linked pages of ADR-0109, reaches every install).
    ensureSystemAgentCurrent(ctx, SITE_READER_ID, 'site reads');
    const agent = ctx.agentStore.getAgent(SITE_READER_ID);
    if (!agent) return [`${SITE_READER_ID} isn't installed`];
    const r = await runDispatchedAgentToTerminal(ctx, agent, inputs);
    run = r.status === 'completed' ? { runId: r.id, result: r.result } : { runId: r.id, error: r.error ?? r.status };
  }
  if (run.runId) onRun?.(run.runId);
  if (run.error) return [`${SITE_READER_ID}: ${run.error.slice(0, 160)}`];
  const got = readSiteResult(run.result, url, run.runId);
  if ('error' in got) return [`${SITE_READER_ID}: ${got.error}`];
  const { read } = got;
  store.setSiteRead(notebookId, read);
  const page = url.toLowerCase().replace(/[#?].*$/, '').replace(/\/+$/, '');
  for (const e of store.entries(notebookId, 1000)) {
    if (e.by === SITE_READ_BY && e.fingerprint && e.fingerprint.toLowerCase().replace(/[#?].*$/, '').replace(/\/+$/, '') === page) store.removeEntry(notebookId, e.id);
  }
  for (const e of siteReadEvidence(read)) {
    try { store.addEntry(notebookId, { kind: 'evidence', title: e.title, body: e.body, by: SITE_READ_BY, ...(run.runId ? { runId: run.runId } : {}), source: url }); } catch { /* one it can't keep */ }
  }
  const host = (() => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } })();
  const notes = [`read ${host}: ${String(read.observations.length)} note${read.observations.length === 1 ? '' : 's'}, ${String(read.works.length)} that work${read.works.length === 1 ? 's' : ''}`];
  notes.push(read.quotes.dropped
    ? `${String(read.quotes.dropped)} of ${String(read.quotes.checked)} quotes weren't on the page word for word and were left out`
    : `all ${String(read.quotes.checked)} quotes found on the page`);
  if (read.couldntSee.length) notes.push(`couldn't see ${String(read.couldntSee.length)} thing${read.couldntSee.length === 1 ? '' : 's'} on it`);
  return notes;
}

/**
 * A question about how a page reads ("does my site read well?", "review my
 * homepage", "is my messaging clear?"): the words a site review is asked
 * with. Pure.
 */
export function asksForSiteReview(text: string): boolean {
  const t = text.toLowerCase();
  const page = /\b(site|website|web site|home ?page|landing page|page|messaging|copy|hero)\b/.test(t);
  const review = /\b(read(s)? well|read(s)? ok|how (it|my \w+|our \w+) reads|review|critique|feedback on|tear ?down|roast|(is|are) (my|our|the|this) \w+( \w+)? clear|messaging clear|make sense|land(s)? with|convert(s)?|first[- ]time visitor|five[- ]second)\b/.test(t);
  return page && review;
}

/**
 * A notebook set up from such a question, when it names a page: it reads
 * that page (a read step), asks its owner the three things a read judges
 * by (none needed: the read says what it assumed), and writes the answer,
 * a site review (ADR-0107). Nothing in between: a drafted search or check
 * of the page's sections only repeats what the read does, and checks its
 * quotes, at more cost. Anything else, as it was.
 */
export function asSiteReview<T extends { asked?: string; statement: string; steps?: NotebookStep[]; given?: unknown; layout?: NotebookLayout; layoutBy?: string }>(setup: T, pages: ReadonlyArray<{ url: string; host: string }>): T {
  if (!pages.length || !asksForSiteReview(`${setup.asked ?? ''} ${setup.statement}`)) return setup;
  const page = pages[0]!;
  const was = setup.steps ?? [];
  const read = was.find((s) => s.kind === 'read') ?? ({ title: `Read ${page.host} as a first-time visitor`, kind: 'read', page: page.url, status: 'todo', tries: 0 } as unknown as NotebookStep);
  const write = was.find((s) => s.kind === 'write' && s.shape === 'answer') ?? ({ title: 'Write the site review', kind: 'write', shape: 'answer', status: 'todo', tries: 0 } as unknown as NotebookStep);
  const given = Array.isArray(setup.given) ? setup.given as Array<{ label?: string }> : [];
  const asks = Object.values(SITE_READ_ASKS).filter((a) => !given.some((g) => g.label?.toLowerCase() === a.label)).map((a) => ({ label: a.label, why: a.why, optional: true, short: true }));
  // Its page is the answer's: the verdict first, then the review's parts in order (no run spent deciding one).
  const layout = setup.layout ?? layoutPreset('answer')?.layout;
  return { ...setup, steps: [read, write], given: [...given, ...asks], ...(layout && !setup.layout ? { layout, layoutBy: 'picked' } : {}) };
}

/**
 * A question about what a page should say ("what 'why' and 'why now' should
 * lead a rebrand of <url>?", "rewrite our headline", "what should our
 * homepage lead with?"): it wants research and the page as it reads now
 * (ADR-0108). Pure.
 */
export function asksWhatPageShouldSay(text: string): boolean {
  return asksForPageResearch(text) || /\b(messaging|headline|tag ?line|re-?write|hero (line|copy|text))\b/i.test(text);
}

/** The words of such a question that want outside evidence, not only a read: a rebrand, positioning, why now, what it should lead with. Pure. */
export function asksForPageResearch(text: string): boolean {
  return /\b(re-?brand(ing)?|positioning|position (it|us|the|our|my)|value prop(osition)?|pitch|why and why now|why now|what should (it|the \w+|our \w+|my \w+|we) (lead|say|open)( with)?|lead with)\b/i.test(text);
}

/** Whether the asker says the page is theirs ("my site", "our homepage", "we"). Pure. */
export function asksAboutOwnPage(text: string): boolean {
  return /\b(my|our|we|we're|i'm|mine|ours)\b/i.test(text);
}

/** Whether a notebook's answer rests on research beside its read of a page: both halves, the argument first (ADR-0108). Pure. */
export function readWithResearch(nb: Pick<Notebook, 'steps'>): boolean {
  const steps = nb.steps ?? [];
  return steps.some((s) => s.kind === 'read') && steps.some((s) => s.kind !== 'read' && s.kind !== 'write');
}

/**
 * A notebook set up from a question that names a page: a site review when
 * it asks how the page reads (read, then write); when it asks what the page
 * should say, the drafter's research kept with a read of the page first, so
 * the answer has both halves (ADR-0108). Anything else, as it was.
 */
export function withPageRead<T extends { asked?: string; statement: string; steps?: NotebookStep[]; given?: unknown; layout?: NotebookLayout; layoutBy?: string }>(setup: T, pages: ReadonlyArray<{ url: string; host: string }>): T {
  const text = `${setup.asked ?? ''} ${setup.statement}`;
  if (!pages.length) return setup;
  // "Is my messaging clear?" is a review; "what should our rebrand lead with?" wants research as well.
  if (asksForSiteReview(text) && !asksForPageResearch(text)) return asSiteReview(setup, pages);
  if (!asksWhatPageShouldSay(text)) return setup;
  const page = pages[0]!;
  const was = (setup.steps ?? []).filter((s) => s.kind !== 'read');
  const read = { title: `Read ${page.host} as a first-time visitor`, kind: 'read', page: page.url, status: 'todo', tries: 0 } as unknown as NotebookStep;
  const hasWrite = was.some((s) => s.kind === 'write' && s.shape === 'answer');
  const write = { title: 'Write the answer', kind: 'write', shape: 'answer', status: 'todo', tries: 0 } as unknown as NotebookStep;
  const given = Array.isArray(setup.given) ? setup.given as Array<{ label?: string }> : [];
  const asks = Object.values(SITE_READ_ASKS).filter((a) => !given.some((g) => g.label?.toLowerCase() === a.label)).map((a) => ({ label: a.label, why: a.why, optional: true, short: true }));
  const layout = setup.layout ?? layoutPreset('answer')?.layout;
  // At most six steps: the read and the write stay; the drafter's research keeps its first steps.
  const body = was.filter((x) => !(x.kind === 'write' && x.shape === 'answer'));
  const writes = hasWrite ? was.filter((x) => x.kind === 'write' && x.shape === 'answer').slice(0, 1) : [write];
  return { ...setup, steps: [read, ...body.slice(0, 6 - 1 - writes.length), ...writes], given: [...given, ...asks], ...(layout && !setup.layout ? { layout, layoutBy: 'picked' } : {}) };
}

/**
 * An answer already written about a page it never read: its steps with a
 * read of that page before the write, and the write to do again, so the
 * answer is rewritten with both halves (ADR-0108). Or why it can't. Pure.
 */
export function stepsWithRead(nb: Pick<Notebook, 'steps' | 'given' | 'statement' | 'asked' | 'answer'>): { steps: NotebookStep[]; page: string } | { reason: string } {
  const steps = nb.steps ?? [];
  if (steps.some((x) => x.kind === 'read')) return { reason: 'It already reads the page.' };
  const page = sitePage(nb, {});
  if (!page) return { reason: 'Its question names no page to read.' };
  const at = steps.findIndex((x) => x.kind === 'write');
  if (at < 0) return { reason: 'It has no answer to write again.' };
  const host = (() => { try { return new URL(page).hostname.replace(/^www\./, ''); } catch { return page; } })();
  const read = { title: `Read ${host} as a first-time visitor`, kind: 'read', page, status: 'todo', tries: 0 } as unknown as NotebookStep;
  const others = steps.filter((_, i) => i !== at);
  if (others.length + 2 > 6) return { reason: 'It has six steps already.' };
  const before = steps.slice(0, at);
  const write = { ...steps[at]!, status: 'todo' as const };
  return { steps: [...before, read, write, ...steps.slice(at + 1)], page };
}
