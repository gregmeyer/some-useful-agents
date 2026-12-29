/**
 * Sentences, told apart by code: where one ends (a full stop after "Dec." or
 * an initial doesn't end it), the first one, and text kept to whole ones so a
 * limit never leaves half a sentence behind. Pure.
 */

/** Shortened words a full stop doesn't end a sentence after. */
const ABBREVIATION = /(?:\b(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Inc|Co|Corp|Ltd|Mr|Mrs|Ms|Dr|St|vs|No|approx|est)|\b[A-Z])\.$/;

/** Where each sentence in `text` ends (the index just past its closing mark and any closing quote or bracket). */
export function sentenceEnds(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(/[.!?]["”’)\]]*(?=\s+["“(]?[A-Z0-9]|\s*$)/g)) {
    const end = m.index + m[0].length;
    if (m[0].startsWith('.') && ABBREVIATION.test(text.slice(0, m.index + 1))) continue;
    out.push(end);
  }
  return out;
}

/** The first whole sentence: a full stop after "Dec." or an initial ("T.A.") doesn't end it. */
export function firstSentence(text: string): string {
  const t = text.trim();
  const end = sentenceEnds(t)[0];
  return end ? t.slice(0, end) : t;
}

/** How long kept text is before a missing full stop means it was cut at a limit, not written short. */
const NEAR_LIMIT = 280;

/**
 * Text without a sentence that was cut off: one ending in "…", or one near
 * a storage limit with no closing mark. The whole sentences before it are
 * kept; with none, nothing is. Short text with no full stop ("Founder and
 * CEO", "Seattle, United States") is whole as it is.
 */
export function wholeSentences(text: string): string {
  const s = text.replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const trailed = /(…|\.\.\.)["”’)\]]*$/.test(s);
  const closed = /[.!?]["”’)\]]*$/.test(s) && !trailed;
  if (closed || (!trailed && s.length < NEAR_LIMIT)) return s;
  // Any closing mark followed by a space ends a sentence here (what follows it is the part that was cut).
  const body = s.replace(/(…|\.\.\.)["”’)\]]*$/, '');
  const ends: number[] = [];
  for (const m of body.matchAll(/[.!?]["”’)\]]*(?=\s)/g)) {
    if (m[0].startsWith('.') && ABBREVIATION.test(body.slice(0, m.index + 1))) continue;
    ends.push(m.index + m[0].length);
  }
  return ends.length ? s.slice(0, ends[ends.length - 1]) : '';
}

/**
 * Text kept within `max` characters in whole sentences: the sentences that
 * fit. A first sentence longer than that is kept whole, up to twice `max`,
 * rather than cut; only one longer still is cut, at a word, with no "…" (so
 * it is never taken for finished).
 */
export function clipWhole(text: string, max: number): string {
  const s = text.replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const ends = sentenceEnds(s);
  const fit = ends.filter((e) => e <= max);
  if (fit.length) return s.slice(0, fit[fit.length - 1]);
  const first = ends[0];
  if (first && first <= max * 2) return s.slice(0, first);
  return s.slice(0, max * 2).replace(/\s+\S*$/, '');
}
