/**
 * How much of an answer a page shows open (ADR-0110). Whoever lays the page
 * out (a ready-made preset, the page agent, a template), its written parts
 * come with a fold and a closed line (`gist`) set here, by code: what a part
 * is for (`place`) decides whether it starts open, and a page never shows
 * more than PAGE_OPEN_WORDS words open. Past that, the lowest parts fold,
 * each still saying its point in its closed line. Pure.
 */
import type { NotebookAnswerSection } from './notebooks.js';

/** Open words a page shows at most; the rest folds, lowest part first. */
export const PAGE_OPEN_WORDS = 500;
/** Rows an open table shows before "Show N more". */
export const OPEN_TABLE_ROWS = 5;
/** Words an open table cell shows before it's clipped (two lines). */
export const OPEN_CELL_WORDS = 14;
/** Words of open prose before "Read all". */
export const OPEN_PROSE_WORDS = 80;
/** Words in a fold's closed line. */
export const GIST_WORDS = 12;

/** What a part is for, which decides whether it starts open: the answer's own parts lead; a read's details and an appendix fold. */
export type SectionPlace = 'lead' | 'changes' | 'case' | 'read' | 'appendix';
const OPENS: ReadonlySet<SectionPlace> = new Set(['lead', 'changes', 'case']);

const words = (s: string | undefined): string[] => (s ?? '').replace(/\*\*/g, '').split(/\s+/).filter(Boolean);

/**
 * At most `n` words that read as a whole: all of it when it fits, else up to
 * its last clause break (a comma, a semicolon, a colon, a dash) within `n`
 * words when that keeps at least four, else `n` words and "…". Pure.
 */
export function fitWords(s: string, n: number): string {
  const w = words(s);
  if (w.length <= n) return w.join(' ');
  const head = w.slice(0, n);
  for (let i = head.length - 1; i >= 3; i--) if (/[,;:–—]$/.test(head[i]!) || head[i + 1] === '—') return head.slice(0, i + 1).join(' ').replace(/[,;:–—]$/, '');
  return `${head.join(' ').replace(/[,;:.]$/, '')}…`;
}

/** At most `n` words, with "…" when cut. Pure. */
export function firstWords(s: string, n: number): string {
  const w = words(s);
  return w.length > n ? `${w.slice(0, n).join(' ').replace(/[,;:.]$/, '')}…` : w.join(' ');
}

/** The words a part shows when open, after the clips (rows, cells, prose). Pure. */
export function openWords(s: NotebookAnswerSection): number {
  if (s.kind === 'table') return s.rows.slice(0, OPEN_TABLE_ROWS).reduce((n, r) => n + r.cells.reduce((m, c) => m + Math.min(OPEN_CELL_WORDS, words(c).length), 0), 0) + words(s.note).length;
  if (s.kind === 'steps') return s.items.reduce((n, i) => n + words(i.text).length + Math.min(OPEN_PROSE_WORDS, words(i.detail).length), 0);
  if (s.kind === 'text') return Math.min(OPEN_PROSE_WORDS, words(s.body).length);
  if (s.kind === 'copy') return 20;
  return 10;
}

/**
 * A part's closed line when nothing better was given: its point, never only
 * a count. A table: its first row's first cell (and how many more); prose:
 * its first sentence. At most GIST_WORDS words. Pure.
 */
export function defaultGist(s: NotebookAnswerSection): string {
  const first = (t: string) => (t.replace(/\*\*/g, '').split(/(?<=[.!?])\s/)[0] ?? '').trim();
  if (s.kind === 'table') {
    const head = s.rows[0]?.cells.find((c) => c.trim()) ?? '';
    const more = s.rows.length - 1;
    return `${firstWords(first(head).replace(/^"|"$/g, ''), more > 0 ? GIST_WORDS - 3 : GIST_WORDS)}${more > 0 ? ` and ${String(more)} more` : ''}`;
  }
  if (s.kind === 'steps') return `${String(s.items.length)} steps, from ${firstWords(first(s.items[0]?.text ?? ''), GIST_WORDS - 3)}`;
  if (s.kind === 'text') return fitWords(first(s.body), GIST_WORDS);
  if (s.kind === 'copy') return s.label ? firstWords(s.label, GIST_WORDS) : 'Something to copy';
  return s.caption ? firstWords(s.caption, GIST_WORDS) : 'A diagram';
}

/** Where a site review's parts sit (ADR-0107, ADR-0110), so an answer written before parts carried a place still shows the changes and folds the read. */
export const SITE_PLACES: Readonly<Record<string, SectionPlace>> = {
  'site-changes': 'changes', 'site-buyer': 'read', 'site-five-second': 'read', 'site-works': 'read', 'site-cta': 'read',
  'site-proof': 'read', 'site-objections': 'read', 'site-jargon': 'read', 'site-unseen': 'appendix', 'site-notes': 'appendix',
};

/** Open parts a page shows at most; past them, the rest fold however short. */
export const OPEN_PARTS = 2;

/** What a part is for: its own, else a site part's by its key. Pure. */
export const placeOf = (s: Pick<NotebookAnswerSection, 'place' | 'key'>): SectionPlace | undefined => s.place ?? SITE_PLACES[s.key ?? ''];

/**
 * The page's parts with their folds settled. Each keeps the `fold` code
 * gave it. Otherwise the parts that lead (`place` lead, changes or case, and
 * any `open` names, two at most) get the budget first, in order; then parts
 * with no place, in order, while fewer than OPEN_PARTS are open and the open
 * words stay under PAGE_OPEN_WORDS; a read's parts and an appendix fold. The
 * first part that would open always does (clipped). Every part gets a
 * closed line. Pure.
 */
export function settleFolds<T extends NotebookAnswerSection>(sections: readonly T[], opts: { open?: readonly string[]; budget?: number; gists?: Readonly<Record<string, string>> } = {}): Array<T & { fold: boolean; gist: string }> {
  const budget = opts.budget ?? PAGE_OPEN_WORDS;
  const named = new Set((opts.open ?? []).slice(0, 2));
  const leads = (s: T) => named.has(s.key ?? '') || (s.fold === false) || (s.fold === undefined && OPENS.has(placeOf(s) as SectionPlace));
  const may = (s: T) => s.fold === undefined && !placeOf(s);
  const open = new Set<number>();
  let used = 0;
  const take = (i: number, s: T) => {
    const n = openWords(s);
    if (open.size && (used + n > budget || open.size >= OPEN_PARTS)) return;
    open.add(i); used += n;
  };
  sections.forEach((s, i) => { if (leads(s)) take(i, s); });
  sections.forEach((s, i) => { if (!open.has(i) && may(s)) take(i, s); });
  return sections.map((s, i) => ({ ...s, place: placeOf(s), fold: !open.has(i), gist: fitWords(s.gist?.trim() || opts.gists?.[s.key ?? ''] || defaultGist(s), GIST_WORDS) }));
}
