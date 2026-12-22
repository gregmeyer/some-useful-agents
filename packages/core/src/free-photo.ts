/**
 * A free photo of a thing, from Wikimedia Commons: only licences that let
 * anyone share it with a credit (CC0, public domain, CC BY, CC BY-SA, never
 * non-commercial or no-derivatives), only photos (no logos, maps, diagrams
 * or drawings), big enough to fill a poster. For an answer about a thing
 * rather than a page (the answer poster); the credit goes on the picture.
 */
import { WIKIMEDIA_UA } from './web-fetch/fetch.js';

export interface FreePhoto { url: string; page: string; title: string; credit: string; licence: string; width: number; height: number }

interface CommonsPage { title?: string; index?: number; imageinfo?: Array<{ thumburl?: string; thumbwidth?: number; thumbheight?: number; width?: number; height?: number; mime?: string; descriptionurl?: string; extmetadata?: Record<string, { value?: string }> }> }

const FREE = /^(cc0|public domain|pd\b|pd-|cc[- ]by(-sa)?[- ]?\d(\.\d)?)/i;
const NOT_A_PHOTO = /\b(logo|map|diagram|drawing|illustration|icon|chart|svg|clipart|clip art|cartoon|sign|label|packag\w*|menu|poster)s?\b/i;

/** Text without its HTML (Commons' artist field is often a link). */
function plain(s: string | undefined): string {
  return String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
}

/** The search's results that are free photos fit for a poster, best first. Pure. */
export function freePhotos(pages: readonly CommonsPage[]): FreePhoto[] {
  return [...pages].sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).flatMap((p) => {
    const i = p.imageinfo?.[0];
    const meta = i?.extmetadata ?? {};
    const licence = plain(meta.LicenseShortName?.value);
    const w = i?.width ?? 0; const h = i?.height ?? 0;
    if (!i?.thumburl || !/^image\/(jpeg|png)$/.test(i.mime ?? '')) return [];
    if (!FREE.test(licence) || /\b(nc|nd)\b/i.test(licence)) return [];
    if (w < 1000 || h < 600 || w / h < 0.75 || w / h > 2.2) return [];
    const title = String(p.title ?? '').replace(/^File:/, '').replace(/\.[a-z]+$/i, '');
    if (NOT_A_PHOTO.test(title) || NOT_A_PHOTO.test(plain(meta.Categories?.value).replace(/\|/g, ' '))) return [];
    const artist = plain(meta.Artist?.value).slice(0, 60) || 'Unknown author';
    return [{ url: i.thumburl, page: i.descriptionurl ?? '', title, licence, credit: `Photo: ${artist}, ${licence}, via Wikimedia Commons`, width: i.thumbwidth ?? w, height: i.thumbheight ?? h }];
  });
}

/** Search Commons for free photos of `query` (best first; none: []). `fetchJson` is for tests. */
export async function searchFreePhotos(query: string, opts: { width?: number; fetchJson?: (url: string) => Promise<unknown> } = {}): Promise<FreePhoto[]> {
  const q = query.replace(/\s+/g, ' ').trim().slice(0, 120);
  if (!q) return [];
  const url = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', generator: 'search', gsrsearch: `${q} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '20',
    prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: String(opts.width ?? 1600), iiextmetadatafilter: 'LicenseShortName|Artist|Categories',
  }).toString();
  const get = opts.fetchJson ?? (async (u: string) => {
    const r = await fetch(u, { headers: { 'User-Agent': WIKIMEDIA_UA }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`Wikimedia Commons answered ${String(r.status)}.`);
    return r.json() as Promise<unknown>;
  });
  const body = await get(url) as { query?: { pages?: CommonsPage[] } };
  return freePhotos(body?.query?.pages ?? []);
}
