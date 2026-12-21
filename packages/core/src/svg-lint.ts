/**
 * Notes on an artboard drawing, read from its SVG text: the template habits
 * the drawing-artboards skill warns against (number badges outside a steps
 * board, stamped people, the same prop drawn again and again, a grid of
 * matching cards) and text that breaks its rules (too many sizes, too small,
 * captions too long, placed off the canvas). Each note is one plain sentence
 * for the model, or a person, to act on. Notes never fail anything; they
 * can't judge pose, composition or meaning, only what the text shows.
 */

/** Forms where numbered badges belong. */
const NUMBERED = new Set(['steps']);
/** Forms where matching frames belong (a wireframe's own tiles, a before-after's two halves). */
const FRAMED = new Set(['steps', 'comparison', 'before-after', 'wireframe']);
/** The smallest text allowed, at a canvas 1600 wide. */
const MIN_TEXT = 18;
const PERSON_ID = /(person|people|adult|child|kid|man|woman|girl|boy|figure|shopper|walker|hiker|parent)/i;

const attr = (tag: string, name: string): string | undefined =>
  new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1];
const num = (s: string | undefined): number | undefined => {
  const n = s == null ? Number.NaN : Number.parseFloat(s);
  return Number.isFinite(n) ? n : undefined;
};
const plural = (n: number, one: string, many = `${one}s`) => `${String(n)} ${n === 1 ? one : many}`;

/** The form named in a reply's `FORM: …` line, lowercased, or ''. */
export function formOf(text: string): string {
  return (/^\s*FORM:\s*([a-z-]+)/im.exec(text)?.[1] ?? '').toLowerCase();
}

/** The drawing's own coordinate size: its viewBox, else width/height. */
function canvasOf(svg: string): { w: number; h: number } | undefined {
  const open = /<svg\b[^>]*>/i.exec(svg)?.[0] ?? '';
  const vb = /\sviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(open);
  const w = num(vb?.[1]) ?? num(attr(open, 'width'));
  const h = num(vb?.[2]) ?? num(attr(open, 'height'));
  return w && h ? { w, h } : undefined;
}

/** The words of a <text> element, tspans joined. */
const wordsOf = (inner: string): string =>
  inner.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

/** Notes on one drawing. `form` is what the drawing says it is (blank: unknown). */
export function artboardNotes(svg: string, opts: { form?: string } = {}): string[] {
  const form = (opts.form ?? '').trim().toLowerCase();
  const notes: string[] = [];
  const canvas = canvasOf(svg);
  const scale = canvas ? 1600 / canvas.w : 1;

  // Number badges: single digits set as their own text, three or more different ones, beside small circles.
  const texts = [...svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text\s*>/gi)].map((m) => ({ tag: m[1], words: wordsOf(m[2]) }));
  const digits = new Set(texts.map((t) => t.words).filter((w) => /^\d$/.test(w)));
  const smallCircles = [...svg.matchAll(/<circle\b[^>]*>/gi)].filter((m) => { const r = num(attr(m[0], 'r')); return r != null && r <= 40; }).length;
  if (digits.size >= 3 && smallCircles >= 3 && (form ? !NUMBERED.has(form) : true)) {
    notes.push(form
      ? `It has number badges (${[...digits].sort().join(', ')}), but a ${form} board has no numbers; only steps are numbered.`
      : `It has number badges (${[...digits].sort().join(', ')}); only a steps board is numbered. If this isn't steps, take them out.`);
  }

  // Stamped people: a person-like shape reused with <use>.
  const uses = new Map<string, number>();
  for (const m of svg.matchAll(/<use\b[^>]*\s(?:xlink:)?href\s*=\s*["']#([^"']+)["']/gi)) uses.set(m[1], (uses.get(m[1]) ?? 0) + 1);
  for (const [id, n] of uses) {
    if (n >= 2 && PERSON_ID.test(id)) notes.push(`The same person (#${id}) is stamped ${String(n)} times; draw each person on their own, in a different pose.`);
  }

  // The same prop drawn again and again: an identical long path 3+ times.
  const paths = new Map<string, number>();
  for (const m of svg.matchAll(/<path\b[^>]*\sd\s*=\s*["']([^"']{60,})["']/gi)) {
    const d = m[1].replace(/\s+/g, ' ').trim();
    paths.set(d, (paths.get(d) ?? 0) + 1);
  }
  const repeated = [...paths.values()].filter((n) => n >= 3);
  if (repeated.length) notes.push(`${plural(repeated.length, 'shape is', 'shapes are')} drawn ${String(Math.max(...repeated))} or more times exactly alike; vary what repeats, or keep it only where the scene has it.`);

  // A grid of matching cards: 3+ rounded rects of the same size, each big enough to hold a scene.
  if (!FRAMED.has(form)) {
    const cards = new Map<string, number>();
    for (const m of svg.matchAll(/<rect\b[^>]*>/gi)) {
      const w = num(attr(m[0], 'width')), h = num(attr(m[0], 'height')), rx = num(attr(m[0], 'rx'));
      if (w == null || h == null || !rx || w * scale < 200 || h * scale < 150) continue;
      if (canvas && w >= canvas.w * 0.9) continue;
      const key = `${String(Math.round(w))}x${String(Math.round(h))}`;
      cards.set(key, (cards.get(key) ?? 0) + 1);
    }
    const most = Math.max(0, ...cards.values());
    if (most >= 3) notes.push(`It's laid out as ${String(most)} matching cards; ${form ? `a ${form} board` : 'unless this is steps, a comparison or a wireframe, the board'} shouldn't be an even grid. Vary the sizes, or let the scenes share one ground.`);
  }

  // Text sizes: attributes, inline styles and <style> rules.
  const sizes = [
    ...[...svg.matchAll(/\sfont-size\s*=\s*["']\s*([\d.]+)/gi)].map((m) => m[1]),
    ...[...svg.matchAll(/font-size\s*:\s*([\d.]+)/gi)].map((m) => m[1]),
  ].map(Number).filter((n) => Number.isFinite(n) && n > 0);
  const distinct = [...new Set(sizes.map((s) => Math.round(s)))].sort((a, b) => a - b);
  if (distinct.length > 3) notes.push(`It uses ${String(distinct.length)} text sizes (${distinct.join(', ')}); keep to three: title, caption, label.`);
  const small = distinct.filter((s) => s * scale < MIN_TEXT - 0.5);
  if (small.length) notes.push(`Some text is too small to read (${small.join(', ')}${canvas && canvas.w !== 1600 ? ` on a canvas ${String(canvas.w)} wide` : ''}); nothing under ${String(Math.ceil(MIN_TEXT / scale))}.`);

  // Long captions: any text but the biggest (the title) over 8 words.
  const biggest = distinct.at(-1);
  const long = texts.filter((t) => {
    const size = num(attr(t.tag, 'font-size')) ?? num(/font-size\s*:\s*([\d.]+)/i.exec(attr(t.tag, 'style') ?? '')?.[1]);
    return (size == null || size !== biggest) && t.words.split(' ').length > 8;
  });
  if (long.length) notes.push(`${plural(long.length, 'caption is', 'captions are')} over 8 words ("${long[0].words.slice(0, 60)}${long[0].words.length > 60 ? '…' : ''}"); shorten to the brief's own words.`);

  // Text placed past the canvas edge.
  if (canvas) {
    const off = texts.filter((t) => { const x = num(attr(t.tag, 'x')), y = num(attr(t.tag, 'y')); return (x != null && x > canvas.w) || (y != null && y > canvas.h); });
    if (off.length) notes.push(`${plural(off.length, 'piece of text is', 'pieces of text are')} placed past the edge of the canvas ("${off[0].words.slice(0, 40)}"); move it inside the margins.`);
  }

  // Text set straight on a picture (a screenshot, a photo): it needs a solid shape behind it to be read.
  const bare = textOnPicture(svg);
  if (bare.length) notes.push(`${plural(bare.length, 'piece of text sits', 'pieces of text sit')} straight on a picture ("${bare[0].slice(0, 40)}"); put a solid shape behind it, or move it off the picture.`);

  return notes;
}

/**
 * Text whose first position falls on an <image> with no filled shape drawn
 * after that picture and under the text. Positions are read as written
 * (transforms aren't followed), so a text in a moved group isn't judged.
 */
export function textOnPicture(svg: string): string[] {
  type Box = { x: number; y: number; w: number; h: number; at: number };
  const box = (tag: string, at: number): Box | undefined => {
    const x = num(attr(tag, 'x')) ?? 0, y = num(attr(tag, 'y')) ?? 0, w = num(attr(tag, 'width')), h = num(attr(tag, 'height'));
    return w && h ? { x, y, w, h, at } : undefined;
  };
  const inside = (b: Box, x: number, y: number) => x >= b.x && x <= b.x + b.w && y >= b.y - 4 && y <= b.y + b.h;
  const pictures = [...svg.matchAll(/<image\b[^>]*>/gi)].map((m) => box(m[0], m.index ?? 0)).filter((b): b is Box => !!b);
  if (!pictures.length) return [];
  const solid = (tag: string) => {
    const fill = (attr(tag, 'fill') ?? /fill\s*:\s*([^;"']+)/i.exec(attr(tag, 'style') ?? '')?.[1] ?? '#000').trim().toLowerCase();
    const opacity = num(attr(tag, 'opacity')) ?? num(attr(tag, 'fill-opacity')) ?? 1;
    return fill !== 'none' && fill !== 'transparent' && opacity >= 0.6;
  };
  const grounds = [...svg.matchAll(/<rect\b[^>]*>/gi)].filter((m) => solid(m[0])).map((m) => box(m[0], m.index ?? 0)).filter((b): b is Box => !!b);
  const out: string[] = [];
  for (const m of svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text\s*>/gi)) {
    const at = m.index ?? 0;
    // Its position: the text's own, else its first tspan's.
    const first = /<tspan\b([^>]*)>/i.exec(m[2])?.[1] ?? '';
    const x = num(attr(m[1], 'x')) ?? num(attr(first, 'x')), y = num(attr(m[1], 'y')) ?? num(attr(first, 'y'));
    if (x == null || y == null) continue;
    const under = pictures.filter((p) => p.at < at && inside(p, x, y));
    if (!under.length) continue;
    const top = Math.max(...under.map((p) => p.at));
    if (grounds.some((g) => g.at > top && g.at < at && inside(g, x, y))) continue;
    out.push(wordsOf(m[2]));
  }
  return out;
}
