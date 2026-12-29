/**
 * A date as a page or a sentence writes it, read by code: "2026-05-06",
 * "May 6, 2026", "Dec. 18, 2026", "6 May 2026", "May 2026". Returns the day
 * (YYYY-MM-DD) or, when only a month is said, the month (YYYY-MM). Nothing
 * when the words name no date with a year: never today's date. Pure.
 */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const pad = (n: number) => String(n).padStart(2, '0');
const monthOf = (word: string) => MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1;
const real = (y: number, m: number, d: number) => y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();

export function dateInText(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const found: Array<{ at: number; date: string }> = [];
  const add = (at: number, y: number, m: number, d?: number) => {
    if (d === undefined ? real(y, m, 1) : real(y, m, d)) found.push({ at, date: `${String(y)}-${pad(m)}${d === undefined ? '' : `-${pad(d)}`}` });
  };
  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) add(m.index, Number(m[1]), Number(m[2]), Number(m[3]));
  // "May 6, 2026", "Dec. 18 2026", "May 6th, 2026"
  for (const m of text.matchAll(new RegExp(`\\b${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b`, 'gi'))) add(m.index, Number(m[3]), monthOf(m[1]!), Number(m[2]));
  // "6 May 2026"
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH},?\\s+(\\d{4})\\b`, 'gi'))) add(m.index, Number(m[3]), monthOf(m[2]!), Number(m[1]));
  if (found.length) return found.sort((a, b) => a.at - b.at)[0]!.date;
  // Only a month: "in May 2026".
  const month = new RegExp(`\\b${MONTH}\\s+(\\d{4})\\b`, 'i').exec(text);
  if (month) { add(month.index, Number(month[2]), monthOf(month[1]!)); return found[0]?.date; }
  return undefined;
}
