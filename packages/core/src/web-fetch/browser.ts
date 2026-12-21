/**
 * Level 3 (optional): render a JS-dependent page with headless Chromium.
 *
 * Playwright is an OPTIONAL dependency, imported lazily so the default install
 * stays light and packages that never scrape don't pull a browser. If it (or
 * its Chromium binary) isn't present, this returns `{ available: false }` and
 * the orchestrator degrades to the HTTP result — it never throws for a missing
 * browser. The rendered HTML is handed back to the same extraction pipeline.
 */
import { assertSafeUrl } from '../builtin-tools.js';

export type BrowserRender =
  | { available: true; html: string; status: number; finalUrl: string }
  | { available: false; reason: string };

const DEFAULT_TIMEOUT_SEC = 30;

export async function renderWithBrowser(
  url: string,
  opts: { timeoutSec?: number } = {},
): Promise<BrowserRender> {
  // SSRF guard on the entry URL (same as the HTTP path).
  try {
    await assertSafeUrl(url);
  } catch (err) {
    return { available: false, reason: err instanceof Error ? err.message : String(err) };
  }

  // Lazy, optional import — missing package must not crash the tool.
  let chromium: typeof import('playwright').chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    return {
      available: false,
      reason: 'Browser fallback unavailable: install it with `npm i playwright && npx playwright install chromium`.',
    };
  }

  const timeoutMs = (opts.timeoutSec ?? DEFAULT_TIMEOUT_SEC) * 1000;
  let browser: import('playwright').Browser | undefined;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ userAgent: 'Mozilla/5.0 (compatible; sua-web-fetch)' });
    const response = await page.goto(url, { waitUntil: 'networkidle', timeout: timeoutMs });
    const html = await page.content();
    return {
      available: true,
      html,
      status: response?.status() ?? 200,
      finalUrl: page.url(),
    };
  } catch (err) {
    // Chromium missing, nav timeout, crash — treat as "unavailable" so the
    // caller keeps whatever the HTTP path produced.
    return { available: false, reason: err instanceof Error ? err.message : String(err) };
  } finally {
    try { await browser?.close(); } catch { /* best-effort */ }
  }
}

export type BrowserShot =
  | { available: true; png: Buffer; title: string; finalUrl: string; status: number; width: number; height: number; views: Buffer[]; found?: PhraseBox[]; visible?: string }
  | { available: false; reason: string };

/** The tallest full-page shot kept (px); a longer page is cut at this height. */
export const SHOT_MAX_HEIGHT = 8000;
/** What a model is shown of a page: JPEG views from the top, each this tall at most, this many at most. */
export const SHOT_VIEW_HEIGHT = 1400;
export const SHOT_MAX_VIEWS = 3;

/**
 * A picture of a page as a browser shows it: the window (`fullPage` false)
 * or the whole page, cut at SHOT_MAX_HEIGHT. Every request the page makes is
 * checked (assertSafeUrl), not only the first, so a redirect or a script
 * can't reach a private address. Never throws; a missing browser says how to
 * install it.
 */
export async function screenshotWithBrowser(
  url: string,
  opts: { timeoutSec?: number; fullPage?: boolean; width?: number; find?: readonly string[] } = {},
): Promise<BrowserShot> {
  try {
    await assertSafeUrl(url);
  } catch (err) {
    return { available: false, reason: err instanceof Error ? err.message : String(err) };
  }
  let chromium: typeof import('playwright').chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    return {
      available: false,
      reason: 'Screenshots need a browser: install it with `npm i playwright && npx playwright install chromium`.',
    };
  }
  const width = Math.min(1920, Math.max(320, Math.round(opts.width ?? 1280)));
  const timeoutMs = (opts.timeoutSec ?? DEFAULT_TIMEOUT_SEC) * 1000;
  let browser: import('playwright').Browser | undefined;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width, height: 900 }, userAgent: 'Mozilla/5.0 (compatible; sua-web-screenshot)' });
    await page.route('**/*', async (route) => {
      const u = route.request().url();
      if (/^(data|blob):/i.test(u)) return route.continue();
      try { await assertSafeUrl(u); } catch { return route.abort('blockedbyclient'); }
      return route.continue();
    });
    const response = await page.goto(url, { waitUntil: 'networkidle', timeout: timeoutMs });
    const title = await page.title();
    const full = opts.fullPage === true;
    const pageHeight = full ? Number(await page.evaluate('document.documentElement.scrollHeight')) : 900;
    const height = Math.min(SHOT_MAX_HEIGHT, Math.max(1, pageHeight));
    const png = await page.screenshot(full ? { clip: { x: 0, y: 0, width, height }, fullPage: true } : {});
    // For a model to look at: the page from the top in views it can read (a tall
    // picture would be shrunk until its text is too small), as smaller JPEGs.
    const views: Buffer[] = [];
    for (let y = 0; y < height && views.length < SHOT_MAX_VIEWS; y += SHOT_VIEW_HEIGHT) {
      views.push(await page.screenshot({ type: 'jpeg', quality: 70, fullPage: full, clip: { x: 0, y, width, height: Math.min(SHOT_VIEW_HEIGHT, height - y) } }));
    }
    const found = opts.find?.length ? await phraseBoxes(page, opts.find, height) : undefined;
    const visible = await visibleText(page, height);
    return { available: true, png, title, finalUrl: page.url(), status: response?.status() ?? 200, width, height, views, visible, ...(found ? { found } : {}) };
  } catch (err) {
    return { available: false, reason: err instanceof Error ? err.message : String(err) };
  } finally {
    try { await browser?.close(); } catch { /* best-effort */ }
  }
}

/** Phrases looked for on a screenshot, at most, and how long one may be. */
export const SHOT_FIND_MAX = 8;
const FIND_LEN = { min: 3, max: 200 };

/** Where a phrase sits on a screenshot, in its pixels (the first place it shows, within the picture). */
export interface PhraseBox { text: string; x: number; y: number; width: number; height: number }

/**
 * Where each phrase first shows on the page, within the picture's height:
 * text matched within one text node, case and spacing aside. A phrase split
 * across elements, or below the picture, isn't found (no box, so nothing is
 * drawn there).
 */
async function phraseBoxes(page: import('playwright').Page, find: readonly string[], height: number): Promise<PhraseBox[]> {
  const phrases = [...new Set(find.map((f) => f.replace(/\s+/g, ' ').trim()).filter((f) => f.length >= FIND_LEN.min && f.length <= FIND_LEN.max))].slice(0, SHOT_FIND_MAX);
  if (!phrases.length) return [];
  // Matched without regular expressions: each text node's spacing collapsed and lower-cased, with a map back to its own offsets.
  const script = `(() => {
    const phrases = ${JSON.stringify(phrases.map((p) => p.toLowerCase()))};
    const shown = ${JSON.stringify(phrases)};
    const out = [];
    phrases.forEach((p, i) => {
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walk.nextNode())) {
        const raw = n.textContent || '';
        let flat = '';
        const at = [];
        for (let k = 0; k < raw.length; k++) {
          const ws = raw[k] === ' ' || raw[k] === '\\n' || raw[k] === '\\t' || raw[k] === '\\r' || raw[k] === '\\u00a0';
          if (ws && (flat.length === 0 || flat[flat.length - 1] === ' ')) continue;
          flat += ws ? ' ' : raw[k].toLowerCase();
          at.push(k);
        }
        const hit = flat.indexOf(p);
        if (hit < 0) continue;
        const r = document.createRange();
        r.setStart(n, at[hit]);
        r.setEnd(n, at[hit + p.length - 1] + 1);
        const b = r.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        out.push({ text: shown[i], x: Math.round(b.left + scrollX), y: Math.round(b.top + scrollY), width: Math.round(b.width), height: Math.round(b.height) });
        break;
      }
    });
    return out;
  })()`;
  const boxes = await page.evaluate(script) as PhraseBox[];
  return boxes.filter((b) => b.y >= 0 && b.y + b.height <= height);
}

/** The most visible text kept from a screenshot, in characters. */
export const SHOT_VISIBLE_CHARS = 3000;

/**
 * The words that show on the picture (each text node that's at least partly
 * within its height and drawn), in page order, one per line: what a drawing
 * can mark, unlike text further down the page. Never throws.
 */
async function visibleText(page: import('playwright').Page, height: number): Promise<string> {
  try {
    const lines = await page.evaluate(`(() => {
      const out = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walk.nextNode())) {
        const t = (n.textContent || '').replace(/\\s+/g, ' ').trim();
        if (!t) continue;
        const el = n.parentElement;
        if (!el) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
        const r = document.createRange();
        r.selectNodeContents(n);
        const b = r.getBoundingClientRect();
        const top = b.top + scrollY;
        if (!b.width || !b.height || top >= ${String(height)} || top + b.height <= 0) continue;
        out.push(t);
      }
      return out;
    })()`) as string[];
    return lines.join('\n').slice(0, SHOT_VISIBLE_CHARS);
  } catch { return ''; }
}

export type BrowserFile =
  | { available: true; data: Buffer }
  | { available: false; reason: string };

/** A page given as HTML (not an address), opened in headless Chromium with every request it makes checked. */
async function withHtmlPage<T>(
  html: string,
  opts: { timeoutSec?: number; width?: number; height?: number; scale?: number; missing: string },
  use: (page: import('playwright').Page) => Promise<T>,
): Promise<{ available: true; value: T } | { available: false; reason: string }> {
  let chromium: typeof import('playwright').chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch {
    return { available: false, reason: `${opts.missing}: install it with \`npm i playwright && npx playwright install chromium\`.` };
  }
  const timeoutMs = (opts.timeoutSec ?? DEFAULT_TIMEOUT_SEC) * 1000;
  let browser: import('playwright').Browser | undefined;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({
      viewport: { width: Math.min(2400, Math.max(320, Math.round(opts.width ?? 1280))), height: Math.min(4000, Math.max(200, Math.round(opts.height ?? 900))) },
      deviceScaleFactor: Math.min(3, Math.max(1, opts.scale ?? 1)),
    });
    // The page is ours, but what it links (fonts, pictures) is checked like any page's: nothing private is fetched.
    await page.route('**/*', async (route) => {
      const u = route.request().url();
      if (/^(data|blob|about):/i.test(u)) return route.continue();
      try { await assertSafeUrl(u); } catch { return route.abort('blockedbyclient'); }
      return route.continue();
    });
    await page.setContent(html, { waitUntil: 'networkidle', timeout: timeoutMs });
    // Web fonts decide where lines break: wait for them, so the file looks as the page does.
    try { await page.evaluate('document.fonts.ready'); } catch { /* no font API: as it is */ }
    return { available: true, value: await use(page) };
  } catch (err) {
    return { available: false, reason: err instanceof Error ? err.message : String(err) };
  } finally {
    try { await browser?.close(); } catch { /* best-effort */ }
  }
}

const escHtml = (s: string) => s.replace(/[&<>"]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;'));

/** How many pixels a picture in a PDF keeps for each CSS pixel it's shown at (3: sharp when zoomed or printed). */
export const PDF_PICTURE_SCALE = 3;

/**
 * Runs in the page before it becomes a PDF: every raster picture that is
 * much larger than it's shown, or is a WebP (which a PDF stores as raw
 * pixels), is redrawn on a canvas at its shown size times `scale` and
 * swapped for a JPEG (on white: a PDF page is white). Small pictures, SVG
 * drawings and anything that can't be redrawn are left as they are.
 */
export const SHRINK_PICTURES = `async (scale) => {
  let changed = 0;
  for (const img of Array.from(document.images)) {
    const src = img.currentSrc || img.src;
    if (!src || /^data:image\\/svg/i.test(src) || /\\.svg(\\?|$)/i.test(src) || !img.naturalWidth || !img.naturalHeight) continue;
    const shown = img.getBoundingClientRect();
    if (!shown.width || !shown.height) continue;
    const webp = /^data:image\\/webp/i.test(src) || /\\.webp(\\?|$)/i.test(src);
    // Fitted in its box or filling it: either way it needs no more than the box, scaled.
    const ratio = Math.min(1, Math.max((shown.width * scale) / img.naturalWidth, (shown.height * scale) / img.naturalHeight));
    if (!webp && ratio > 0.7) continue;
    const w = Math.max(1, Math.round(img.naturalWidth * ratio));
    const h = Math.max(1, Math.round(img.naturalHeight * ratio));
    try {
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const g = canvas.getContext('2d');
      if (!g) continue;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      g.drawImage(img, 0, 0, w, h);
      const next = canvas.toDataURL('image/jpeg', 0.85);
      await new Promise((done) => { img.onload = () => done(); img.onerror = () => done(); img.src = next; });
      changed++;
    } catch (err) { /* a picture from another origin without leave to read it: left as it is */ }
  }
  return changed;
}`;

/**
 * A page of HTML as a PDF file, as it prints (its `@media print` rules, its
 * colours kept), with nothing a browser's print dialog adds: no address, no
 * print time. `footer` (a title, a date) is set small at the bottom left of
 * every page, with "page of pages" at the right. Never throws; a missing
 * browser says how to install it.
 */
export async function htmlToPdf(
  html: string,
  opts: { footer?: string; paper?: 'Letter' | 'A4'; timeoutSec?: number } = {},
): Promise<BrowserFile> {
  const foot = `<div style="box-sizing:border-box;width:100%;padding:0 14mm;display:flex;justify-content:space-between;gap:8mm;font:8px/1.2 -apple-system,'Helvetica Neue',Arial,sans-serif;color:#8a8580;"><span style="overflow:hidden;white-space:nowrap;text-overflow:ellipsis;">${escHtml(opts.footer ?? '')}</span><span style="white-space:nowrap;"><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;
  const out = await withHtmlPage(html, { timeoutSec: opts.timeoutSec, missing: 'A PDF needs a browser' }, async (page) => {
    // A PDF keeps each picture at its full size, and a WebP as raw pixels: six source photos made a 19 MB brief.
    // Each is redrawn at the size it's shown (times PDF_PICTURE_SCALE, so it stays sharp) as a JPEG first.
    await page.evaluate(`(${SHRINK_PICTURES})(${String(PDF_PICTURE_SCALE)})`).catch(() => undefined);
    return page.pdf({
      format: opts.paper ?? 'Letter', printBackground: true, displayHeaderFooter: true,
      headerTemplate: '<span></span>', footerTemplate: foot,
      // The brief's own @page margin is what Chrome uses; these match it (and hold for a page without one).
      margin: { top: '16mm', bottom: '16mm', left: '14mm', right: '14mm' },
    });
  });
  return out.available ? { available: true, data: Buffer.from(out.value) } : out;
}

/**
 * A page of HTML as a PNG picture: the element `selector` matches (the whole
 * page without one), at `width` CSS pixels and `scale` device pixels each
 * (2 by default, so text stays sharp when it's shared). Never throws.
 */
export async function htmlToPng(
  html: string,
  opts: { width?: number; scale?: number; selector?: string; timeoutSec?: number; keep?: boolean; view?: boolean } = {},
): Promise<BrowserFile & { view?: Buffer }> {
  const out = await withHtmlPage(html, { timeoutSec: opts.timeoutSec, width: opts.width ?? 1200, scale: opts.scale ?? 2, missing: 'A picture needs a browser' }, async (page) => {
    const el = opts.selector ? await page.$(opts.selector) : null;
    const shoot = (o: { type: 'png' } | { type: 'jpeg'; quality: number; scale: 'css' }) => (el ? el.screenshot(o) : page.screenshot({ ...o, fullPage: true }));
    // `keep: false` skips the sharp PNG; `view` adds a JPEG at its CSS size, for a model to look at.
    const data = opts.keep === false ? Buffer.alloc(0) : await shoot({ type: 'png' });
    const view = opts.view ? await shoot({ type: 'jpeg', quality: 75, scale: 'css' }) : undefined;
    return { data, view };
  });
  return out.available ? { available: true, data: Buffer.from(out.value.data), ...(out.value.view ? { view: Buffer.from(out.value.view) } : {}) } : out;
}
