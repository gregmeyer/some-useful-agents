/**
 * The page a question names, read before anything else. "Rebrand this site
 * https://…" was answered from searches by name, which found another
 * product with the same name, and the site itself (drawn by script, so a
 * plain fetch gets only its title) was never read. Now the page is fetched
 * (in a browser when it needs one) before the answer is drafted: the
 * drafter plans from what it says, and it goes in as something you gave
 * the answer, which sua reads before any step runs.
 */
import { webFetch, type WebFetchResult } from '@some-useful-agents/core';

/** At most this many pages a question names are read. */
export const NAMED_PAGES_MAX = 2;

/** How much of a named page is kept. */
export const NAMED_PAGE_CHARS = 8000;

/** The given input's label for a named page (its host after it). */
export const NAMED_PAGE_LABEL = 'the page you named';

/** Web pages the words name, once each (not sua's own pages). */
export function namedPages(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of text.matchAll(/https?:\/\/[^\s)<>"'\]]+/gi)) {
    const url = m[0].replace(/[.,;:!?]+$/, '');
    if (/^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/|$)/i.test(url)) continue;
    const k = url.toLowerCase().replace(/[#?].*$/, '').replace(/\/+$/, '');
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(url);
    if (out.length >= NAMED_PAGES_MAX) break;
  }
  return out;
}

export interface NamedPage { url: string; host: string; title: string | null; content: string }

/** Read each named page (never throws): the ones that had something to read. */
export async function readNamedPages(urls: readonly string[], fetch: (url: string) => Promise<WebFetchResult> = (u) => webFetch(u, { maxChars: NAMED_PAGE_CHARS })): Promise<NamedPage[]> {
  const read = await Promise.all(urls.map(async (url) => {
    try {
      const r = await fetch(url);
      const content = r.content?.trim() ?? '';
      if (r.error || content.length < 40) return undefined;
      return { url, host: new URL(url).hostname.replace(/^www\./, ''), title: r.title, content: content.slice(0, NAMED_PAGE_CHARS) };
    } catch { return undefined; }
  }));
  return read.filter((p): p is NamedPage => !!p);
}

/** A named page as the drafter reads it, ahead of the conversation. */
export function namedPagesContext(pages: readonly NamedPage[]): string {
  return pages.map((p) => `The page they named, ${p.url}, says (read just now; what it says about itself is first-hand):\n${p.content.slice(0, 3000)}`).join('\n\n');
}

/**
 * A named page as one of the answer's sources: the subject's own page, its
 * first sentence quoted (so the check step finds it on the page and the
 * writer can cite the page for what it says about itself). Never throws.
 */
export function fileNamedPages(store: { addEntry: (id: string, e: { kind: 'evidence'; title: string; body: string; by: string; source: string }) => unknown }, notebookId: string, pages: readonly NamedPage[]): void {
  for (const p of pages) {
    const first = p.content.replace(/^#+\s*/gm, '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s/)[0]?.slice(0, 300) ?? '';
    try {
      store.addEntry(notebookId, { kind: 'evidence', title: p.title ?? p.host, body: `${first ? `"${first}" ` : ''}The page the question named, in its own words.`, by: 'you', source: p.url });
    } catch { /* a page it can't keep */ }
  }
}

/** A named page as a given input: sua reads it before any step runs, and every step knows what the subject is. */
export function namedPageGiven(p: NamedPage): { label: string; text: string; state: 'given'; optional: true; why: string } {
  return {
    label: `${NAMED_PAGE_LABEL}, ${p.host}`,
    text: `${p.url}${p.title ? `\n${p.title}` : ''}\n\n${p.content}`,
    state: 'given',
    optional: true,
    why: 'The page your question names, read before anything else: what it says about itself. Something else with the same name isn’t it.',
  };
}
