/**
 * What changed about who an answer is about since a moment (a refresh), as
 * data: each fact that is new, or whose value changed, with the old and new
 * values. A change that only says the same thing in other words is marked
 * "reworded", apart from one that says something else. Read from what the
 * notebook already keeps on each fact (when it was first learned, when its
 * value last changed and what it replaced). No model. Pure.
 */
import { aboutFactSources, hedgedFactValue, readableFactValue, type Notebook, type NotebookAboutWho } from './notebooks.js';

export interface FactChange {
  about: NotebookAboutWho;
  key: string;
  label: string;
  /** new: not known before. changed: it says something else now. reworded: the same thing in other words. */
  change: 'new' | 'changed' | 'reworded';
  /** What it said before (none for a new fact). */
  old?: string;
  new: string;
  sources: string[];
}

export interface AnswerChanges {
  /** The moment changes are counted from (ISO 8601). */
  since: string;
  facts: FactChange[];
  /** Other companies of theirs first named since then. */
  other_companies_added: string[];
}

const WORD_STOP = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for', 'with', 'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'has', 'have', 'had', 'its', 'it', 'he', 'she', 'they', 'his', 'her', 'their', 'that', 'this', 'which', 'who', 'also', 'now', 'then', 'before', 'after', 'later', 'previously', 'including', 'several', 'new', 'using', 'more', 'than', 'about', 'into', 'while', 'when', 'where', 'what', 'how', 'not', 'no', 'but', 'so', 'if', 'per', 'via', 'according']);
const NAME_STOP = new Set(['The', 'A', 'An', 'He', 'She', 'They', 'It', 'Its', 'His', 'Her', 'Their', 'In', 'On', 'At', 'As', 'By', 'For', 'From', 'With', 'This', 'That', 'These', 'Those', 'And', 'But', 'Or', 'When', 'While', 'After', 'Before', 'Since', 'Previously', 'Founder', 'Co']);
/** A word and its other forms compare alike ("founded", "founding", "founder"). */
const stem = (w: string) => w.replace(/(ing|ed|es|s|er|ly)$/, '');

function parts(text: string, ignore: ReadonlySet<string>): { numbers: Set<string>; names: Set<string>; words: Set<string> } {
  const numbers = new Set((text.match(/\d[\d,.]*\d|\d/g) ?? []).map((n) => n.replace(/,/g, '').replace(/\.$/, '')));
  // Names: capitalized words that don't just open a sentence or clause, and aren't who the answer is about (they are in every value).
  const names = new Set<string>();
  for (const m of text.matchAll(/\b[A-Z][\w'’&]*\b/g)) {
    const opens = m.index === 0 || /[.;:!?]\s+$/.test(text.slice(0, m.index));
    const w = m[0].toLowerCase().replace(/['’]s$/, '');
    if (!NAME_STOP.has(m[0]) && !ignore.has(w) && !(opens && !/[A-Z]/.test(m[0].slice(1)))) names.add(w);
  }
  const words = new Set(text.toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !WORD_STOP.has(w) && !ignore.has(w)).map(stem));
  return { numbers, names, words };
}
const sameSet = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x));

/**
 * Whether two values say the same thing in other words: the same numbers and
 * dates, the same names, and mostly the same words. A new name, a number that
 * moved, or much new wording is a change. `ignore`: words in every value (the
 * person's and company's own names), which tell nothing apart.
 */
export function onlyReworded(before: string, after: string, ignore: ReadonlySet<string> = new Set()): boolean {
  const a = parts(before, ignore);
  const b = parts(after, ignore);
  if (!sameSet(a.numbers, b.numbers) || !sameSet(a.names, b.names)) return false;
  const shared = [...a.words].filter((w) => b.words.has(w)).length;
  const all = new Set([...a.words, ...b.words]).size;
  return all === 0 || shared / all >= 0.5;
}

/** The changes to who an answer is about since `sinceMs`: real changes first, then new facts, then rewordings. */
export function factChangesSince(nb: Pick<Notebook, 'about' | 'given'>, sinceMs: number): AnswerChanges {
  const at = (iso: string | undefined) => (iso ? Date.parse(iso) : NaN);
  const facts: FactChange[] = [];
  const own = new Set([nb.about?.person?.name ?? '', nb.about?.company?.name ?? ''].join(' ').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1));
  for (const about of ['person', 'company'] as const) {
    for (const f of nb.about?.[about]?.facts ?? []) {
      if (!f.value?.trim() || hedgedFactValue(f.value)) continue;
      const now = readableFactValue(f.key, f.value, f.quote);
      const sources = aboutFactSources(nb, f);
      if (at(f.firstAt) >= sinceMs) { facts.push({ about, key: f.key, label: f.label, change: 'new', new: now, sources }); continue; }
      if (!(at(f.changedAt) >= sinceMs) || !f.was?.value) continue;
      const old = readableFactValue(f.key, f.was.value);
      if (old.replace(/\s+/g, ' ').trim().toLowerCase() === now.replace(/\s+/g, ' ').trim().toLowerCase()) continue;
      facts.push({ about, key: f.key, label: f.label, change: onlyReworded(old, now, own) ? 'reworded' : 'changed', old, new: now, sources });
    }
  }
  const order = { changed: 0, new: 1, reworded: 2 } as const;
  facts.sort((a, b) => order[a.change] - order[b.change]);
  const added = (nb.about?.person?.affiliations ?? []).filter((a) => at(a.firstAt) >= sinceMs).map((a) => a.name);
  return { since: new Date(sinceMs).toISOString(), facts, other_companies_added: added };
}
