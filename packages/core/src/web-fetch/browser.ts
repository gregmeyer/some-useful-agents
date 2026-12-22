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
  | {
    available: true; png: Buffer; title: string; finalUrl: string; status: number; width: number; height: number; views: Buffer[]; found?: PhraseBox[]; visible?: string;
    /** The first screen on a phone (390 wide), when asked: its picture, what a model sees of it, and the words on it. */
    phone?: { png: Buffer; view: Buffer; visible: string; width: number; height: number };
    /** The page's outline, when asked: its headings and its calls to action, top to bottom. */
    outline?: OutlineItem[];
    /** All the page's words, when asked (the outline's): what a quote from it is checked against. */
    text?: string;
    /** The page's links, when asked (the outline's): their words and where they go, in page order (ADR-0109). */
    links?: Array<{ text: string; href: string }>;
    /** What got in the way and what was done about it ("Declined a cookie banner."). */
    notes: string[];
  }
  | { available: false; reason: string; /** It stopped at a wall: a login, a bot check, a page that refused. */ wall?: 'login' | 'bot-check' | 'refused' };

/** One line of a page's outline: a heading (its level) or a call to action (its link), where it sits from the top. */
export type OutlineItem = { kind: 'heading'; level: 1 | 2 | 3; text: string; y: number } | { kind: 'action'; text: string; y: number; href?: string };

/** The tallest full-page shot kept (px); a longer page is cut at this height. */
export const SHOT_MAX_HEIGHT = 8000;
/** What a model is shown of a page: JPEG views from the top, each this tall at most, this many at most. */
export const SHOT_VIEW_HEIGHT = 1400;
export const SHOT_MAX_VIEWS = 3;
/** The most of a page's words kept as its text. */
export const SHOT_TEXT_CHARS = 60_000;

/** A browser as people use one, so a site serves what its visitors see (a bot's user agent can get another page, or none). */
const DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const PHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const PHONE = { width: 390, height: 844 };

/**
 * A picture of a page as a browser shows it: the window (`fullPage` false)
 * or the whole page, cut at SHOT_MAX_HEIGHT. Every request the page makes is
 * checked (assertSafeUrl), not only the first, so a redirect or a script
 * can't reach a private address. It waits for the page to load and settle
 * (not for the network to go quiet, which a page that keeps polling never
 * does); a cookie banner is declined when it offers that (never accepted),
 * else noted; a login or bot check stops it, saying so (never got past).
 * With `outline`, the page is scrolled through first (so what loads as you
 * scroll is there) and its outline and words come back; with `phone`, its
 * first screen on a phone too. Never throws; a missing browser says how to
 * install it.
 */
export async function screenshotWithBrowser(
  url: string,
  opts: { timeoutSec?: number; fullPage?: boolean; width?: number; find?: readonly string[]; outline?: boolean; phone?: boolean } = {},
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
  const guard = async (page: import('playwright').Page) => page.route('**/*', async (route) => {
    const u = route.request().url();
    if (/^(data|blob):/i.test(u)) return route.continue();
    try { await assertSafeUrl(u); } catch { return route.abort('blockedbyclient'); }
    return route.continue();
  });
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width, height: 900 }, userAgent: DESKTOP_UA });
    await guard(page);
    const response = await openPage(page, url, timeoutMs);
    const notes: string[] = [];
    const wall = await wallOf(page, response?.status() ?? 200);
    if (wall) return { available: false, reason: wall.reason, wall: wall.kind };
    const banner = await handleBanner(page);
    if (banner) notes.push(banner);
    const title = await page.title();
    const full = opts.fullPage === true;
    // What loads as you scroll (lazy pictures, sections that fade in) is there before the picture and the outline.
    if (full || opts.outline) await scrollThrough(page);
    // Folded answers (an FAQ) are part of what a visitor can read: opened before the outline and the words.
    if (opts.outline) { const opened = await openFolds(page); if (opened) notes.push(`Opened ${String(opened)} folded section${opened === 1 ? '' : 's'} to read them.`); }
    const pageHeight = full ? Number(await page.evaluate('document.documentElement.scrollHeight')) : 900;
    const height = Math.min(SHOT_MAX_HEIGHT, Math.max(1, pageHeight));
    if (full && pageHeight > SHOT_MAX_HEIGHT) notes.push(`The page is ${String(pageHeight)}px tall; the picture stops at ${String(SHOT_MAX_HEIGHT)}px.`);
    const png = await page.screenshot(full ? { clip: { x: 0, y: 0, width, height }, fullPage: true } : {});
    // For a model to look at: the page from the top in views it can read (a tall
    // picture would be shrunk until its text is too small), as smaller JPEGs.
    const views: Buffer[] = [];
    for (let y = 0; y < height && views.length < SHOT_MAX_VIEWS; y += SHOT_VIEW_HEIGHT) {
      views.push(await page.screenshot({ type: 'jpeg', quality: 70, fullPage: full, clip: { x: 0, y, width, height: Math.min(SHOT_VIEW_HEIGHT, height - y) } }));
    }
    if (full && height > SHOT_MAX_VIEWS * SHOT_VIEW_HEIGHT) notes.push(`A model sees the top ${String(SHOT_MAX_VIEWS * SHOT_VIEW_HEIGHT)}px of the picture; the outline covers the rest.`);
    const found = opts.find?.length ? await phraseBoxes(page, opts.find, height) : undefined;
    const visible = await visibleText(page, 900);
    const outline = opts.outline ? await outlineOf(page) : undefined;
    const text = opts.outline ? await pageText(page) : undefined;
    const links = opts.outline ? await linksOf(page) : undefined;
    // The first screen on a phone: its fold, its headline's wrap and its button aren't the desktop's.
    let phone: Extract<BrowserShot, { available: true }>['phone'];
    if (opts.phone) {
      const ctx = await browser.newContext({ viewport: PHONE, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: PHONE_UA });
      const p2 = await ctx.newPage();
      await guard(p2);
      try {
        await openPage(p2, url, timeoutMs);
        await handleBanner(p2);
        phone = { png: await p2.screenshot(), view: await p2.screenshot({ type: 'jpeg', quality: 70 }), visible: await visibleText(p2, PHONE.height), ...PHONE };
      } catch (err) {
        notes.push(`The phone picture didn't load: ${err instanceof Error ? err.message.slice(0, 120) : String(err)}`);
      } finally { await ctx.close().catch(() => undefined); }
    }
    return { available: true, png, title, finalUrl: page.url(), status: response?.status() ?? 200, width, height, views, visible, notes, ...(found ? { found } : {}), ...(outline ? { outline } : {}), ...(text !== undefined ? { text } : {}), ...(links?.length ? { links } : {}), ...(phone ? { phone } : {}) };
  } catch (err) {
    return { available: false, reason: err instanceof Error ? err.message : String(err) };
  } finally {
    try { await browser?.close(); } catch { /* best-effort */ }
  }
}

/** Open a page: loaded, then a little quiet if it comes (a page that keeps polling never goes quiet), then a moment to settle. */
async function openPage(page: import('playwright').Page, url: string, timeoutMs: number): Promise<import('playwright').Response | null> {
  // Its content first (a page heavy with ads may never fire "load"), then up to 10s for the rest and 6s for quiet.
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
  await page.waitForLoadState('load', { timeout: Math.min(10000, timeoutMs) }).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: Math.min(6000, timeoutMs) }).catch(() => undefined);
  await page.waitForTimeout(600);
  return response;
}

/**
 * Open what's folded so its words can be read: <details> elements, and
 * buttons marked collapsed that say which part of the page they open
 * (aria-expanded false with aria-controls). Never a link, never a form: at
 * most 30. Returns how many were opened.
 */
async function openFolds(page: import('playwright').Page): Promise<number> {
  try {
    const n = await page.evaluate(`(() => {
      let n = 0;
      for (const d of document.querySelectorAll('details:not([open])')) { if (n >= 30) break; d.open = true; n++; }
      for (const b of document.querySelectorAll('button[aria-expanded="false"][aria-controls], [role=button][aria-expanded="false"][aria-controls]')) {
        if (n >= 30) break;
        if (b.closest('form') || b.tagName === 'A') continue;
        b.click(); n++;
      }
      return n;
    })()`) as number;
    if (n) await page.waitForTimeout(400);
    return n;
  } catch { return 0; }
}

/** Scroll down a screen at a time (at most 20) and back, so what loads as you scroll has loaded. */
async function scrollThrough(page: import('playwright').Page): Promise<void> {
  try {
    await page.evaluate(`(async () => {
      const step = Math.max(400, innerHeight - 100);
      for (let i = 0; i < 20 && scrollY + innerHeight < document.documentElement.scrollHeight; i++) { scrollBy(0, step); await new Promise((r) => setTimeout(r, 250)); }
      scrollTo(0, 0);
      await new Promise((r) => setTimeout(r, 400));
    })()`);
  } catch { /* the picture is as it is */ }
}

/**
 * A wall in front of the page: a login (a password box on the first
 * screen, or sent to a sign-in address), a bot check, or a page that
 * refused (401, 403, 429). Detected only: never got past.
 */
async function wallOf(page: import('playwright').Page, status: number): Promise<{ kind: 'login' | 'bot-check' | 'refused'; reason: string } | undefined> {
  if (status === 401 || status === 403 || status === 429) return { kind: 'refused', reason: `The page refused the visit (HTTP ${String(status)}), so there's nothing of it to read.` };
  try {
    const seen = await page.evaluate(`(() => {
      const pw = [...document.querySelectorAll('input[type=password]')].some((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.top < innerHeight; });
      const words = (document.body?.innerText || '').slice(0, 3000).toLowerCase();
      return { pw, words, url: location.href };
    })()`) as { pw: boolean; words: string; url: string };
    if (/verify you are (a )?human|are you a robot|captcha|checking your browser|unusual traffic/.test(seen.words)) return { kind: 'bot-check', reason: 'The page shows a bot check instead of itself, so it can\'t be read (sua doesn\'t get past those).' };
    if (seen.pw || /\/(login|log-in|signin|sign-in|auth)(\/|\?|$)/i.test(new URL(seen.url).pathname + new URL(seen.url).search)) return { kind: 'login', reason: 'The page is behind a sign-in, so what a visitor sees can\'t be read. Give the public page instead.' };
  } catch { /* nothing to say */ }
  return undefined;
}

/**
 * A cookie or consent banner: declined when it has a way to decline (reject,
 * necessary only, close), never accepted. One that can only be accepted is
 * left, and said, since it covers part of what a visitor sees first.
 */
async function handleBanner(page: import('playwright').Page): Promise<string | undefined> {
  try {
    const out = await page.evaluate(`(() => {
      const boxes = [...document.querySelectorAll('body *')].filter((e) => {
        const cs = getComputedStyle(e);
        if (cs.position !== 'fixed' && cs.position !== 'sticky') return false;
        const t = (e.innerText || '').toLowerCase();
        return /cookie|consent|gdpr|privacy choices/.test(t) && t.length < 3000;
      });
      if (!boxes.length) return '';
      const no = /^(reject( all)?|decline( all)?|deny|only (the )?(necessary|essential)( cookies)?|(use )?necessary (cookies )?only|essential only|refuse|close|dismiss|no,? thanks)$/i;
      for (const b of boxes) {
        const btn = [...b.querySelectorAll('button, a, [role=button]')].find((x) => no.test((x.innerText || x.getAttribute('aria-label') || '').trim()));
        if (btn) { btn.click(); return 'declined'; }
      }
      return 'covered';
    })()`) as string;
    if (out === 'declined') { await page.waitForTimeout(400); return 'Declined a cookie banner (nothing accepted).'; }
    if (out === 'covered') return 'A cookie banner that can only be accepted covers part of the page; it was left as a visitor sees it.';
  } catch { /* nothing to say */ }
  return undefined;
}

/** The page's headings (h1–h3) and calls to action (buttons and button-like links, short words), top to bottom, at most 80. */
async function outlineOf(page: import('playwright').Page): Promise<OutlineItem[]> {
  try {
    return await page.evaluate(`(() => {
      const out = [];
      const shown = (e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
      const words = (e) => (e.innerText || e.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim();
      for (const h of document.querySelectorAll('h1, h2, h3')) {
        if (!shown(h) || !words(h)) continue;
        out.push({ kind: 'heading', level: Number(h.tagName[1]), text: words(h).slice(0, 200), y: Math.round(h.getBoundingClientRect().top + scrollY) });
      }
      const seen = new Set();
      for (const a of document.querySelectorAll('button, [role=button], a[class*=btn], a[class*=button], a[class*=cta], a[class*=Button]')) {
        const t = words(a);
        if (!shown(a) || !t || t.length > 40 || seen.has(t.toLowerCase())) continue;
        seen.add(t.toLowerCase());
        out.push({ kind: 'action', text: t, y: Math.round(a.getBoundingClientRect().top + scrollY), ...(a.getAttribute('href') ? { href: a.getAttribute('href').slice(0, 200) } : {}) });
      }
      return out.sort((x, y) => x.y - y.y).slice(0, 80);
    })()`) as OutlineItem[];
  } catch { return []; }
}

/** The page's links with words, in page order, absolute, at most 200 (menus and footers included: that's where pricing and customers are). */
async function linksOf(page: import('playwright').Page): Promise<Array<{ text: string; href: string }>> {
  try {
    return await page.evaluate(`(() => {
      const out = [];
      for (const a of document.querySelectorAll('a[href]')) {
        const t = (a.innerText || a.getAttribute('aria-label') || a.getAttribute('title') || '').replace(/\\s+/g, ' ').trim();
        if (!t || t.length > 60 || !a.href) continue;
        out.push({ text: t, href: a.href.slice(0, 300) });
        if (out.length >= 200) break;
      }
      return out;
    })()`) as Array<{ text: string; href: string }>;
  } catch { return []; }
}

/** All the page's words, as a visitor reads them (spacing kept short), up to SHOT_TEXT_CHARS. */
async function pageText(page: import('playwright').Page): Promise<string> {
  try {
    const t = await page.evaluate('document.body ? document.body.innerText : ""') as string;
    return t.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, SHOT_TEXT_CHARS);
  } catch { return ''; }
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
      // Not within one piece of text (a headline with a styled word in it): the smallest element whose words hold it.
      if (out.length && out[out.length - 1].text === shown[i]) return;
      let best = null;
      for (const e of document.querySelectorAll('h1, h2, h3, h4, p, li, a, button, span, div')) {
        const t = (e.innerText || '').replace(/\\s+/g, ' ').trim().toLowerCase();
        if (!t.includes(p) || (best && t.length >= best.len)) continue;
        const b = e.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        best = { len: t.length, b };
      }
      if (best) out.push({ text: shown[i], x: Math.round(best.b.left + scrollX), y: Math.round(best.b.top + scrollY), width: Math.round(best.b.width), height: Math.round(best.b.height) });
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
