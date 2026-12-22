/**
 * The pages a read of a page glances at beside it: links on that page to
 * the same site, one level deep (never a page found on a linked page), at
 * most five, and only the kinds a visitor goes to for what the first page
 * may not say: pricing, customers, about, how it works, questions. They're
 * read as text only, to answer "is it anywhere on the site?" (ADR-0109).
 */

/** The most linked pages a read glances at. */
export const SITE_LINKED_MAX = 5;

/** What a linked page is for, by its link's words or its path, in the order they're picked. */
const KINDS: ReadonlyArray<{ kind: string; words: RegExp }> = [
  { kind: 'pricing', words: /\b(pricing|prices?|plans?|cost|buy)\b/i },
  { kind: 'customers', words: /\b(customers?|case[- ]stud(y|ies)|stories|testimonials?|reviews?|wall of love|showcase)\b/i },
  { kind: 'how it works', words: /\b(how it works|product|features?|platform|tour|demo|overview)\b/i },
  { kind: 'about', words: /\b(about( us)?|company|team|mission)\b/i },
  { kind: 'questions', words: /\b(faqs?|questions|help|support|security|trust)\b/i },
];

/** Pages a read never glances at: signing in or up, legal pages, files, feeds. */
const SKIP = /\b(log ?in|sign ?in|sign ?up|register|auth|account|logout|privacy|terms|cookies?|legal|careers?|jobs|blog|changelog|status|rss|feed)\b|\.(pdf|zip|png|jpe?g|gif|svg|mp4|xml|json)(\?|$)/i;

export interface SiteLink { text: string; href: string }
export interface LinkedPage { url: string; label: string; kind: string }

const hostOf = (u: URL): string => u.hostname.toLowerCase().replace(/^www\./, '');

/**
 * The linked pages to glance at: same site (www or not), not the page
 * itself, not a fragment of it, one per kind and path, in KINDS order, at
 * most `max`. Pure.
 */
export function pickLinkedPages(pageUrl: string, links: readonly SiteLink[], max = SITE_LINKED_MAX): LinkedPage[] {
  let page: URL;
  try { page = new URL(pageUrl); } catch { return []; }
  const here = `${hostOf(page)}${page.pathname.replace(/\/+$/, '')}`;
  const seen = new Set<string>();
  const found: Array<LinkedPage & { rank: number; order: number }> = [];
  links.forEach((l, order) => {
    let u: URL;
    try { u = new URL(l.href, page); } catch { return; }
    if (!/^https?:$/.test(u.protocol) || hostOf(u) !== hostOf(page)) return;
    const path = u.pathname.replace(/\/+$/, '');
    const key = `${hostOf(u)}${path}`;
    if (key === here || seen.has(key)) return;
    const text = l.text.replace(/\s+/g, ' ').trim().slice(0, 60);
    const said = `${text} ${decodeURIComponent(path).replace(/[-_/]/g, ' ')}`;
    if (SKIP.test(said)) return;
    const rank = KINDS.findIndex((k) => k.words.test(said));
    if (rank < 0) return;
    seen.add(key);
    u.hash = '';
    found.push({ url: u.toString(), label: text || path, kind: KINDS[rank]!.kind, rank, order });
  });
  // One page of each kind first (the first link of it on the page), then more of the same kinds.
  const firsts: typeof found = [];
  const rest: typeof found = [];
  const kinds = new Set<string>();
  for (const f of [...found].sort((a, b) => a.rank - b.rank || a.order - b.order)) {
    if (kinds.has(f.kind)) rest.push(f); else { kinds.add(f.kind); firsts.push(f); }
  }
  return [...firsts, ...rest].slice(0, Math.max(0, Math.min(max, SITE_LINKED_MAX))).map(({ url, label, kind }) => ({ url, label, kind }));
}
