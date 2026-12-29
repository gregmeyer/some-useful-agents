/**
 * An answer as a packet another tool can save as it is (ADR-0116): a CRM, a
 * contacts app, notes. A person briefing (it's about a person) is
 * `person-briefing/v1`: who they are, their role, facts each with the pages
 * that say them, recent news, talking points, a background summary that
 * stands alone, what wasn't found, and every source. Any other answer is
 * `answer/v1`: its summary, facts and findings with their pages, gaps,
 * sources.
 *
 * Built by code from what the notebook keeps, with no model: nothing is
 * reworded or researched again. Public pages only (http/https), no email
 * addresses anywhere, nothing about how the user knows them, and never
 * facts merged across people: only this notebook's subject.
 */
import {
  aboutFactSources,
  criteriaReport,
  entryDate,
  hedgedFactValue,
  readableFactValue,
  readableMoney,
  type Notebook,
  type NotebookAboutFact,
  type NotebookEntry,
} from './notebooks.js';
import { answerStatus, notebookWritten } from './notebook-request.js';
import { dateInText } from './notebook-dates.js';
import { firstSentence, wholeSentences } from './sentences.js';
import { factChangesSince, type AnswerChanges } from './notebook-fact-changes.js';
export { firstSentence } from './sentences.js';

export type HandoffStatus = 'answered' | 'answered_with_gaps' | 'draft' | 'failed';

/** `basis`: why a fact has no page (the user gave it, or none was recorded). */
interface Sourced {
  /** "Label: value", to read. */
  text: string;
  /** The fact as data: its key ("role", "headquarters"), its value as a reader sees it, and who it is about. */
  key?: string;
  value?: string;
  about?: 'person' | 'company';
  sources: string[]; as_of?: string; confidence?: 'high' | 'medium' | 'low'; basis?: string;
}
/** `date`: when it happened or was published (a day, or a month), never when sua read it; that is `retrieved_at`. */
export interface HandoffNews {
  /** What happened, as the page's notes or the fact say it. */
  text: string;
  /** One sentence that stands alone: when, who reported or wrote it, and what. */
  summary: string;
  /** The page's title, as sua filed it. */
  title?: string;
  date?: string;
  /** The page to cite first: the one the others report from, else the most direct. */
  source: string;
  /** Every page on this event, the lead first. */
  sources: string[];
  publisher?: string;
  retrieved_at?: string;
}
/** A page a packet cites, with what sua filed it as. */
export interface HandoffSource { url: string; title?: string; publisher?: string }

export interface PersonBriefingPacket {
  schema: 'person-briefing/v1';
  answer_id: string;
  status: HandoffStatus;
  completed_at?: string;
  /** Done-whens not met yet, and why (with status draft). */
  unmet?: Array<{ criterion: string; why: string }>;
  /** Done-whens sua can't check itself: the person's to tick. The research is complete without them; they don't make it a draft. */
  needs_review?: Array<{ criterion: string; why: string }>;
  person: { name: string; linkedin?: string; website?: string; identity: { confidence: 'confirmed' | 'likely' | 'unsure'; evidence: string; sources: string[] } };
  /** Their role alone ("Founder and CEO"); where is in `company`. */
  role: { text: string; sources: string[] };
  /** Where they work now. */
  company?: { name: string; website?: string; sources: string[] };
  background: string;
  facts: Sourced[];
  /** What it found with a date in the 12 months before it was completed, newest first. */
  recent_news: HandoffNews[];
  /** Dated more than 12 months before, or with no date: never "What's new". */
  earlier_news: HandoffNews[];
  /** Other companies they have a part in (a board seat, a partnership), each with the page that says so. */
  affiliations: Array<{ name: string; role?: string; sources: string[] }>;
  /** false: the list may be cut short (more were named than sua keeps). */
  affiliations_complete?: boolean;
  /** `text` is a note to the reader; `ask` is the question to put to the person, in words to say to them. */
  talking_points: Array<{ text: string; based_on: string; ask?: string }>;
  gaps: string[];
  sources: string[];
  /** The same pages with the title and publisher sua filed each under. */
  sources_detail: HandoffSource[];
  /** What its last refresh changed about them, when it has been refreshed: new facts, changed ones (old and new), and ones only reworded. */
  changes_since_refresh?: AnswerChanges;
}

export interface AnswerPacket {
  schema: 'answer/v1';
  answer_id: string;
  status: HandoffStatus;
  completed_at?: string;
  unmet?: Array<{ criterion: string; why: string }>;
  needs_review?: Array<{ criterion: string; why: string }>;
  title: string;
  question?: string;
  summary: string;
  facts: Sourced[];
  gaps: string[];
  sources: string[];
}

/** Hosts that sell people's contact data: a fact only they state is low confidence. */
const PEOPLE_DATA = /(^|\.)(signalhire|zoominfo|rocketreach|contactout|apollo|lusha|seamless|leadiq|peopledatalabs|spokeo|whitepages|radaris)\./i;
/** An email address, anywhere in the words. */
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;

const http = (u: string | undefined): u is string => !!u && /^https?:\/\/\S+$/i.test(u.trim());
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
const noEmail = (s: string) => s.replace(EMAIL, '').replace(/\s{2,}/g, ' ').trim();
const plain = (s: string) => noEmail(s.replace(/\*\*|__/g, '').replace(/\s+/g, ' ').trim());
/** A moment's day where the user is (a fact learned at 7pm on the 23rd is the 23rd, not the 24th in UTC). */
const day = (iso: string | undefined) => {
  if (!iso) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return undefined;
  const d = new Date(t);
  return `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/**
 * An address as it is compared: percent-encoding read, letters lower-cased,
 * no fragment, no trailing slash. Two that differ only in encoding or case
 * are the same page.
 */
export function sameAddressKey(u: string): string {
  let t = u.trim().replace(/#.*$/, '');
  try { t = decodeURIComponent(t); } catch { /* a stray % stays as written */ }
  return t.toLowerCase().replace(/\/+$/, '');
}
/** Each address once (by sameAddressKey), as first written. */
const uniq = (xs: Iterable<string>) => {
  const seen = new Map<string, string>();
  for (const u of xs) if (http(u) && !seen.has(sameAddressKey(u))) seen.set(sameAddressKey(u), u.trim());
  return [...seen.values()];
};

/** A moment as ISO 8601 with this computer's offset ("2026-12-23T18:00:14-08:00"). */
export function isoWithOffset(ms: number, offsetMinutes = -new Date(ms).getTimezoneOffset()): string {
  const t = new Date(ms + offsetMinutes * 60_000);
  const pad = (n: number) => String(Math.abs(n)).padStart(2, '0');
  const sign = offsetMinutes >= 0 ? '+' : '-';
  return `${t.toISOString().slice(0, 19)}${sign}${pad(Math.trunc(offsetMinutes / 60))}:${pad(offsetMinutes % 60)}`;
}

/** The pages the question named (a profile, their own site), and whether sua read each. */
function namedPages(nb: Pick<Notebook, 'given'>): Array<{ url: string; read: boolean }> {
  return (nb.given ?? []).filter((x) => x.state === 'given' && /^the page you named/i.test(x.label) && http(x.text?.split('\n')[0]))
    .map((g) => ({ url: g.text!.split('\n')[0]!.trim(), read: !!g.read || (g.text ?? '').split('\n').length > 1 }));
}
/** Whole sentences up to `max` characters (the first one, cut at a word, when it alone is longer). */
const sentences = (s: string, max: number) => {
  // Kept cut off mid-sentence (a field's limit): its whole sentences only.
  if (s.length <= max && /[.!?…"”’)\]]$/.test(s)) return s;
  if (s.length <= max && !/[.!?](?=\s)/.test(s)) return s;
  const ends = [...s.slice(0, max).matchAll(/[.!?](?=\s|$)/g)].map((m) => m.index + 1);
  return ends.length ? s.slice(0, ends[ends.length - 1]) : `${s.slice(0, max).replace(/\s+\S*$/, '')}…`;
};
/** A page's title as filed, without a trailing "…" a site cut it with. */
const titleOf = (t: string) => plain(t).slice(0, 200).replace(/\s*(…|\.\.\.)$/, '');
const isLinkedIn = (u: string) => /(^|\.)linkedin\.com$/.test(host(u));
const NO_PAGE_GIVEN = 'given by the user, no page';
const NO_PAGE = 'no page recorded for it';
/** The most news items a packet carries. */
const NEWS_MAX = 8;
/** How far back from when an answer was completed its news counts as recent. */
const NEWS_WINDOW_MS = 365 * 24 * 60 * 60 * 1000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
/** How many other companies an answer kept before the limit was raised: a list of exactly this many may have been cut. */
const OLD_AFFILIATIONS_MAX = 6;

/** A news item before pages on one event are put together. */
interface NewsCandidate { text: string; title?: string; date?: string; source: string; publisher?: string; retrieved_at?: string; said: string }

/** The dated pages an answer found (still in the running), as news: what each says, when it was published, where. */
function foundNews(entries: readonly NotebookEntry[], fields: Notebook['fields']): NewsCandidate[] {
  const out: NewsCandidate[] = [];
  for (const e of entries) {
    if ((e.kind !== 'option' && e.kind !== 'evidence') || e.ruledOut || !http(e.fingerprint)) continue;
    const data = (e.data ?? {}) as Record<string, unknown>;
    const str = (k: string) => (typeof data[k] === 'string' || typeof data[k] === 'number' ? String(data[k]) : '');
    const when = entryDate(e, fields);
    if (!when) continue;
    const text = sentences(plain(str('key_facts') || e.title), 320);
    if (!text) continue;
    out.push({ text, title: titleOf(e.title), date: when, source: e.fingerprint!.trim(), ...(str('publisher') ? { publisher: plain(str('publisher')).slice(0, 80) } : {}), ...(day(e.createdAt) ? { retrieved_at: day(e.createdAt)! } : {}), said: `${e.title} ${e.body} ${str('key_facts')} ${str('topic')}` });
  }
  return out;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "2026-12-18" → "On December 18, 2026"; "2026-08" → "In August 2026". */
const whenWords = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  const month = MONTH_NAMES[(m ?? 1) - 1] ?? '';
  return d ? `On ${month} ${String(d)}, ${String(y)}` : `In ${month} ${String(y)}`;
};
const STORY_STOP = new Set(['that', 'this', 'with', 'from', 'have', 'were', 'their', 'they', 'them', 'said', 'says', 'about', 'also', 'into', 'than', 'then', 'when', 'which', 'while', 'would', 'could', 'after', 'before', 'more', 'most', 'some', 'such', 'only', 'over', 'been', 'being', 'will', 'what', 'whether', 'published', 'reported', 'report', 'reports', 'article', 'based', 'covers', 'coverage', 'dated', 'statement', 'third', 'party', 'independent', 'reporting', 'found', 'search', 'post', 'posts', 'recent']);
/** The words that tell one story from another: longer words, the person's and company's names aside. */
const storyWords = (text: string, names: readonly string[]) => new Set(text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length >= 4 && !STORY_STOP.has(w) && !names.includes(w)));
const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

/**
 * News items from candidates: pages on the same event put together (the
 * same link; or the same day, give or take one, and either one names the
 * other's publisher or their words mostly agree), each led by the page the
 * others report from, else one that isn't the person's own post. Each gets
 * a sentence that stands alone. Newest first.
 */
function newsItems(cands: readonly NewsCandidate[], person: string, company: string): HandoffNews[] {
  const names = `${person} ${company}`.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length >= 3);
  const surname = person.toLowerCase().replace(/[^a-z ]+/g, '').trim().split(' ').pop() ?? '';
  const own = (c: NewsCandidate) => surname.length >= 3 && (c.publisher ?? '').toLowerCase().includes(surname);
  const pub = (c: NewsCandidate) => (c.publisher ?? '').toLowerCase().replace(/\s*\([^)]*\)/g, '').trim();
  const cites = (a: NewsCandidate, b: NewsCandidate) => { const p = pub(b); return p.length >= 4 && !own(b) && pub(a) !== p && a.said.toLowerCase().includes(p); };
  const same = (a: NewsCandidate, b: NewsCandidate) => {
    if (sameAddressKey(a.source) === sameAddressKey(b.source)) return true;
    if (!a.date || !b.date || a.date.length < 10 || b.date.length < 10 || daysApart(a.date, b.date) > 1) return false;
    if (cites(a, b) || cites(b, a)) return true;
    const x = storyWords(`${a.title ?? ''} ${a.text}`, names);
    const y = storyWords(`${b.title ?? ''} ${b.text}`, names);
    const shared = [...x].filter((w) => y.has(w)).length;
    return shared >= 4 && shared / Math.max(1, Math.min(x.size, y.size)) >= 0.4;
  };
  const groups: NewsCandidate[][] = [];
  for (const c of cands) {
    const g = groups.find((grp) => grp.some((o) => same(o, c)));
    if (g) g.push(c); else groups.push([c]);
  }
  const items = groups.map((g) => {
    // The lead: the one the others report from, else one that isn't the person's own post, else the first.
    const lead = g.find((c) => g.some((o) => o !== c && cites(o, c))) ?? g.find((c) => !own(c) && !!c.publisher) ?? g[0]!;
    const rest = g.filter((c) => c !== lead);
    const kept = lead.publisher ?? rest.map((c) => (sameAddressKey(c.source) === sameAddressKey(lead.source) ? c.publisher : undefined)).find(Boolean);
    const publisher = kept ?? siteName(lead.source);
    const theirs = own({ ...lead, publisher }) || (company.length >= 3 && publisher.toLowerCase() === company.toLowerCase());
    const title = lead.title ?? rest.map((c) => (sameAddressKey(c.source) === sameAddressKey(lead.source) ? c.title : undefined)).find(Boolean);
    const date = lead.date ?? rest.map((c) => c.date).find(Boolean);
    const retrieved = lead.retrieved_at ?? rest.map((c) => c.retrieved_at).find(Boolean);
    // Of the same page, the words that already say when (a fact written as "On May 6, 2026, …") over notes on the page.
    const text = wholeSentences((g.filter((c) => sameAddressKey(c.source) === sameAddressKey(lead.source)).find((c) => /^(On|In) (the )?[A-Z][a-z]+\.? \d/.test(c.text)) ?? lead).text) || lead.text;
    return {
      text, summary: newsSentence(text, date, publisher, theirs, !!kept), ...(title ? { title } : {}), ...(date ? { date } : {}),
      source: lead.source, sources: uniq([lead.source, ...rest.map((c) => c.source)]), ...(publisher ? { publisher } : {}), ...(retrieved ? { retrieved_at: retrieved } : {}),
    };
  });
  return items.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

/** A site's name from its address, for a page with no publisher kept ("geekwire.com"). */
const siteName = (u: string) => host(u);

/**
 * One sentence that stands alone, from a page's notes: when, who reported
 * or wrote it, and what. Notes that already open with their date are kept;
 * a lead-in that only repeats the date ("Published Dec. 18, 2026.") or a
 * bare verb ("Says …") is dropped.
 */
export function newsSentence(text: string, date: string | undefined, publisher: string | undefined, own = false, named = true): string {
  let t = text.trim().replace(/^published\b[^!?]{0,40}?\d{4}\.\s*/i, '');
  if (/^(On|In) (the )?[A-Z][a-z]+\.? \d/.test(t)) return firstSentence(t);
  t = t.replace(/^(it |the (article|post|page|piece|story) )?(says|reports|notes|states|explains)( that)?\s+/i, '');
  const first = firstSentence(t);
  const what = first.charAt(0).toUpperCase() + first.slice(1);
  const when = date ? whenWords(date) : '';
  // Notes that already open with who did what ("GeekWire reported that …", "Reyes announced that …") only need their date.
  if (when && SAYS_WHO.test(what)) return `${when}, ${what}`;
  // A publisher sua kept by name reported or wrote it; a bare site is only where it was read.
  const lead = publisher && named ? `${when ? `${when}, ` : 'From '}${publisher}${own ? ' wrote' : when ? ' reported' : ''}` : `${when}${publisher ? `${when ? ' ' : 'From '}${when ? `(${publisher})` : publisher}` : ''}`;
  return lead ? `${lead}: ${what}` : what;
}

/** A sentence that opens with a name and what it did: "GeekWire reported that", "T.A. Reyes wrote", "Lev published". */
const SAYS_WHO = /^(?:[A-Z][\w.&'’-]*\s+){1,4}(?:reported|wrote|said|announced|published|posted|launched|unveiled|released|argued|advised|recommended|described|told)\b/;
/** Whether words address someone as "you" (outside anything quoted): a note to the reader about a person never does. */
export function addressesYou(text: string): boolean {
  return /\b(you|your|yours|you['’](ve|re|d|ll))\b/i.test(text.replace(/["“][^"”]*["”]/g, ' '));
}

/**
 * The packet's status: draft while a done-when sua can check is unmet (or work still runs), else answered, with gaps,
 * or failed. A done-when sua can't check itself is the person's to tick: it is listed for review, and the research is
 * complete without it.
 */
export function packetStatus(nb: Notebook, entries: readonly NotebookEntry[], gaps: readonly string[]): { status: HandoffStatus; unmet?: Array<{ criterion: string; why: string }>; needs_review?: Array<{ criterion: string; why: string }> } {
  const report = criteriaReport(nb, entries);
  const s = answerStatus({ ...nb, criteria: report.map((c) => ({ text: c.text, met: c.met })) });
  const row = (c: (typeof report)[number]) => ({ criterion: c.text, why: c.why ?? 'not met yet' });
  const unmet = report.filter((c) => !c.met && c.checkable !== false).map(row);
  const review = report.filter((c) => !c.met && c.checkable === false).map(row);
  const more = { ...(unmet.length ? { unmet } : {}), ...(review.length ? { needs_review: review } : {}) };
  if (s === 'failed') return { status: 'failed', ...more };
  if (unmet.length || !notebookWritten(nb) || s === 'researching' || s === 'not started' || s === 'waiting on you') return { status: 'draft', ...more };
  return { status: gaps.length ? 'answered_with_gaps' : 'answered', ...(review.length ? { needs_review: review } : {}) };
}

/** When its work finished: the newest step done, else when it was written. */
export function completedAt(nb: Notebook): string | undefined {
  const times = [...(nb.steps ?? []).map((s) => s.doneAt), nb.answer?.at, nb.briefing?.at].filter((x): x is string => !!x).map((x) => Date.parse(x)).filter(Number.isFinite);
  return times.length ? isoWithOffset(Math.max(...times)) : undefined;
}

/** The pages an entry rests on: its own page. */
const entryPage = (e: NotebookEntry | undefined) => (e?.fingerprint && http(e.fingerprint) ? [e.fingerprint] : []);

/** `refreshedAt`: when its last refresh began (ms), so the packet can say what that refresh changed. */
export interface HandoffOptions { refreshedAt?: number }

/** A person briefing as a packet (person-briefing/v1). For a notebook about a person only. */
export function personHandoff(nb: Notebook, entries: readonly NotebookEntry[], opts: HandoffOptions = {}): PersonBriefingPacket {
  const person = nb.about!.person!;
  const company = nb.about?.company;
  const named = namedPages(nb);
  const readPages = named.filter((x) => x.read);
  const byId = new Map(entries.map((e) => [e.id, e]));
  const gaps: string[] = [];
  const linkOf = (key: RegExp) => person.facts.map((f) => (key.test(f.key) ? f.value.trim() : '')).find(http);
  const linkedin = named.map((x) => x.url).find(isLinkedIn) ?? [linkOf(/^linkedin$/i)].filter(http).find(isLinkedIn);
  const website = linkOf(/^(website|site|url)$/i);
  const confidenceOf = (urls: string[]): 'high' | 'medium' | 'low' => {
    const own = [...named.map((x) => x.url), website, ...(company?.facts ?? []).filter((f) => /^website$/i.test(f.key) || /^website$/i.test(f.label)).map((f) => f.value)].filter(http).map(host);
    if (urls.some((u) => own.includes(host(u)))) return 'high';
    return !urls.length || urls.every((u) => PEOPLE_DATA.test(host(u))) ? 'low' : 'medium';
  };
  const isNews = (f: NotebookAboutFact) => /^(recent|news|latest)/i.test(f.key) || /^(recent|news|latest)/i.test(f.label);
  const isLink = (f: NotebookAboutFact) => /^(linkedin|website|site|url)$/i.test(f.key) || /^(linkedin|website)$/i.test(f.label);
  const facts: Sourced[] = [];
  const cands: NewsCandidate[] = [];
  for (const [who, f] of [...person.facts.map((x) => ['person', x] as const), ...(company?.facts ?? []).map((x) => ['company', x] as const)]) {
    if (!f.value?.trim()) continue;
    const sources = aboutFactSources(nb, f);
    const label = who === 'company' && company ? `${company.name} ${f.label.toLowerCase()}` : f.label;
    // Words that only say nothing was learned: still to find, not a fact about them.
    if (hedgedFactValue(f.value)) { if (!isNews(f)) gaps.push(`${label}: looked for, not found`); continue; }
    const value = readableFactValue(f.key, f.value, f.quote);
    if (isNews(f) && sources.length && wholeSentences(plain(value))) { cands.push({ text: wholeSentences(plain(value)), ...(dateInText(f.value) ? { date: dateInText(f.value)! } : {}), source: sources[0]!, ...(day(f.at) ? { retrieved_at: day(f.at)! } : {}), said: value }); continue; }
    if (isLink(f)) continue;
    // Known without a page (the user said it, or none was kept): still a fact, said to be so. Never a gap.
    // A value kept cut off at a limit: its whole sentences only; nothing whole, no fact.
    const whole = wholeSentences(plain(value));
    if (!whole) continue;
    facts.push({ text: `${plain(label)}: ${whole}`, key: f.key, value: whole, about: who, sources, ...(day(f.at) ? { as_of: day(f.at)! } : {}), confidence: confidenceOf(sources), ...(sources.length ? {} : { basis: f.from ? NO_PAGE_GIVEN : NO_PAGE }) });
  }
  const known = new Set([...person.facts.map((f) => f.label.toLowerCase()), ...(company?.facts ?? []).map((f) => `${company!.name} ${f.label}`.toLowerCase())].filter((l) => !gaps.some((g) => g.toLowerCase().startsWith(`${l}:`))));
  for (const nf of [...(person.notFound ?? []), ...(company?.notFound ?? []).map((x) => `${company!.name} ${x.toLowerCase()}`)]) {
    if (/recent news/i.test(nf) || known.has(nf.toLowerCase()) || gaps.some((g) => g.toLowerCase().startsWith(`${nf.toLowerCase()}:`))) continue;
    gaps.push(`${nf}: looked for, not found`);
  }
  // What it found with a date, newest first: one item an event, however many pages report it.
  // Only the 12 months before it was completed are news: older or undated items are kept apart.
  const at = completedAt(nb);
  const cutoff = isoDay((at ? Date.parse(at) : Date.now()) - NEWS_WINDOW_MS);
  const dated = newsItems([...cands, ...foundNews(entries, nb.fields)], person.name, company?.name ?? '');
  const inWindow = (n: HandoffNews) => !!n.date && n.date >= cutoff.slice(0, n.date.length);
  const news = dated.filter(inWindow).slice(0, NEWS_MAX);
  const earlier = dated.filter((n) => !inWindow(n)).slice(0, NEWS_MAX);
  if (!news.length) gaps.push('No recent news found.');

  // Who it is: a page the question named, read, ties these facts to this person.
  const personSources = uniq(person.facts.flatMap((f) => aboutFactSources(nb, f)));
  const hosts = new Set(personSources.map(host));
  const orgFact = person.facts.find((f) => /^(organi[sz]ation|company|employer)/i.test(f.key) || /^(company|organi[sz]ation)/i.test(f.label));
  // The question said where they work, and the pages found say the same.
  const said = `${nb.asked ?? ''} ${nb.meeting?.notes ?? ''}`.toLowerCase();
  const org = orgFact?.value.trim().toLowerCase() ?? '';
  const matchesAsk = org.length >= 3 && new RegExp(`(^|[^a-z0-9])${org.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(said) && personSources.length > 0;
  const identity: PersonBriefingPacket['person']['identity'] = readPages.length
    ? { confidence: 'confirmed', evidence: `The question named this person's ${readPages.length > 1 ? 'pages' : 'profile page'}, and sua read ${readPages.length > 1 ? 'them' : 'it'}; the facts were found from ${readPages.length > 1 ? 'them' : 'it'} and checked against ${readPages.length > 1 ? 'them' : 'it'}.`, sources: readPages.map((x) => x.url) }
    : named.length && hosts.size >= 2
      ? { confidence: 'likely', evidence: `The question named a profile page sua couldn't read; ${String(hosts.size)} other sites describe the same person.`, sources: personSources.slice(0, 5) }
      : !named.length && matchesAsk
        ? { confidence: 'likely', evidence: `No profile page was given. The question said they are at ${orgFact!.value.trim()}, and the pages found say the same.`, sources: personSources.slice(0, 5) }
        : { confidence: 'unsure', evidence: named.length ? 'The profile page the question named couldn\'t be read, and too few other pages agree.' : 'No profile page was given, so these pages may be about someone else with the same name.', sources: personSources.slice(0, 5) };

  // Their role, whenever it is known: how sure it is this person is said in `identity`, not by leaving this blank.
  const roleFact = person.facts.find((f) => (/^(role|title|position)/i.test(f.key) || /^(role|title|position)/i.test(f.label)) && !hedgedFactValue(f.value));
  // The role alone, as a contact record keeps it; where is `company`.
  const role = roleFact?.value ? { text: plain(roleFact.value).slice(0, 300), sources: uniq(aboutFactSources(nb, roleFact)) } : { text: '', sources: [] };
  const orgName = orgFact?.value && !hedgedFactValue(orgFact.value) ? plain(orgFact.value).slice(0, 120) : '';
  const orgSite = linkOf(/^company_website$/i) ?? (company?.facts ?? []).map((f) => (/^website$/i.test(f.key) ? f.value.trim() : '')).find(http);
  const employer = orgName ? { name: orgName, ...(orgSite ? { website: orgSite } : {}), sources: uniq(aboutFactSources(nb, orgFact!)) } : undefined;
  const roleAt = role.text ? `${role.text}${employer && !role.text.toLowerCase().includes(employer.name.toLowerCase()) ? ` at ${employer.name}` : ''}` : '';

  const points = (nb.briefing?.points ?? []).map((p) => {
    const from = p.from.map((id) => byId.get(id)).find(Boolean);
    return { text: wholeSentences(plain(p.text)), based_on: wholeSentences(plain(p.why ?? from?.title ?? '')), ...(p.ask && wholeSentences(plain(p.ask)) ? { ask: wholeSentences(plain(p.ask)) } : {}) };
  }).filter((p) => p.text);

  const affiliations = (person.affiliations ?? []).map((a) => ({ name: plain(a.name), ...(a.role ? { role: plain(a.role) } : {}), sources: uniq([a.source ?? '']) }));
  // More were named than sua keeps, or it holds exactly what the old limit kept (it may have been cut then).
  const cut = !!person.affiliationsCut || affiliations.length === OLD_AFFILIATIONS_MAX;
  // A note to the reader, never words spoken to the person: a point that says "you" stays out of the background.
  const toRaise = points.find((p) => !addressesYou(p.text));

  const where = person.facts.find((f) => /^(location|based)/i.test(f.key))?.value;
  // Stands alone as a note about them: how sure sua is of who they are stays in `person.identity`.
  // A summary kept cut off at a limit: its whole sentences; none whole, the built sentence instead.
  const summary = person.summary ? wholeSentences(plain(readableMoney(person.summary).replace(/\s*\(https?:\/\/[^)\s]+\)/g, ''))) : '';
  const background = [
    // A link written into the summary belongs in `sources`, not in a note's words.
    summary || `${person.name}${roleAt ? ` is ${roleAt}` : ''}${where ? `, based in ${where}` : ''}.`,
    // Their background, when the summary doesn't already say it.
    summary ? '' : plain(person.facts.find((f) => /^(background|career)/i.test(f.key))?.value ?? ''),
    news.length ? `What's new: ${news[0]!.summary}` : 'No recent news found.',
    toRaise ? `To talk about: ${toRaise.text}` : '',
  ].filter(Boolean).join(' ');

  const used = [
    ...facts.flatMap((f) => f.sources), ...news.flatMap((n) => n.sources), ...earlier.flatMap((n) => n.sources), ...role.sources, ...(employer?.sources ?? []), ...identity.sources, ...affiliations.flatMap((a) => a.sources),
    ...(nb.briefing?.points ?? []).flatMap((p) => p.from.flatMap((id) => entryPage(byId.get(id)))),
  ];
  const { status, unmet, needs_review } = packetStatus(nb, entries, gaps);
  // Each page with what sua filed it under, so a title can be checked.
  const filed = new Map<string, HandoffSource>();
  for (const g of (nb.given ?? []).filter((x) => x.state === 'given' && http(x.text?.split('\n')[0]))) {
    const [url, title] = g.text!.split('\n');
    filed.set(sameAddressKey(url!), { url: url!.trim(), ...(title?.trim() ? { title: titleOf(title) } : {}) });
  }
  for (const e of entries) {
    if (!http(e.fingerprint) || (e.kind !== 'option' && e.kind !== 'evidence')) continue;
    const d = (e.data ?? {}) as Record<string, unknown>;
    const title = typeof d.page_title === 'string' && d.page_title.trim() ? d.page_title : e.title;
    filed.set(sameAddressKey(e.fingerprint!), { url: e.fingerprint!.trim(), ...(title ? { title: titleOf(title) } : {}), ...(typeof d.publisher === 'string' && d.publisher.trim() ? { publisher: plain(d.publisher).slice(0, 80) } : {}) });
  }
  const all = uniq(used);
  return {
    schema: 'person-briefing/v1', answer_id: `nb:${nb.id}`, status, ...(at ? { completed_at: at } : {}), ...(unmet ? { unmet } : {}), ...(needs_review ? { needs_review } : {}),
    person: { name: person.name, ...(linkedin ? { linkedin } : {}), ...(website ? { website } : {}), identity },
    role, ...(employer ? { company: employer } : {}), background, facts, recent_news: news, earlier_news: earlier, affiliations, ...(cut ? { affiliations_complete: false } : {}),
    ...(opts.refreshedAt !== undefined ? { changes_since_refresh: factChangesSince(nb, opts.refreshedAt) } : {}),
    talking_points: points, gaps, sources: all, sources_detail: all.map((u) => filed.get(sameAddressKey(u)) ?? { url: u }),
  };
}

/** Any other answer as a packet (answer/v1): its summary, facts and findings with their pages, gaps, sources. */
export function answerHandoff(nb: Notebook, entries: readonly NotebookEntry[]): AnswerPacket {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const gaps: string[] = [];
  const facts: Sourced[] = [];
  const company = nb.about?.company;
  for (const f of company?.facts ?? []) {
    if (!f.value?.trim() || /^(website|site|url)$/i.test(f.key)) continue;
    if (hedgedFactValue(f.value)) { gaps.push(`${f.label}: looked for, not found`); continue; }
    const sources = aboutFactSources(nb, f);
    const whole = wholeSentences(plain(readableFactValue(f.key, f.value, f.quote)));
    if (!whole) continue;
    facts.push({ text: `${plain(f.label)}: ${whole}`, key: f.key, value: whole, about: 'company', sources, ...(day(f.at) ? { as_of: day(f.at)! } : {}), ...(sources.length ? {} : { basis: f.from ? NO_PAGE_GIVEN : NO_PAGE }) });
  }
  for (const nf of company?.notFound ?? []) if (!gaps.some((g) => g.toLowerCase().startsWith(`${nf.toLowerCase()}:`))) gaps.push(`${nf}: looked for, not found`);
  for (const f of nb.answer?.findings ?? []) {
    const sources = uniq(f.from.flatMap((id) => entryPage(byId.get(id))));
    if (!sources.length) { gaps.push(`${plain(f.text).slice(0, 160)}: no page behind it`); continue; }
    facts.push({ text: plain(f.text), sources });
  }
  // A shortlist: what it chose (or has in the running), each with its page.
  if (!nb.answer?.text && nb.status === 'decided') {
    const seen = new Set<string>();
    for (const e of entries.filter((x) => x.kind === 'option' && !!x.chosenAt)) {
      const sources = entryPage(e);
      if (!sources.length || seen.has(e.title)) continue;
      seen.add(e.title);
      facts.push({ text: plain(`Chosen: ${e.title}`), sources });
    }
  }
  for (const o of nb.answer?.open ?? []) gaps.push(`Still open: ${plain(o)}`);
  const summary = plain(nb.answer?.text
    ?? (nb.briefing?.points.length ? nb.briefing.points.map((p) => p.text).join(' ') : '')
    ?? '')
    || plain(nb.plan ? `${nb.plan.summary} ${nb.plan.items.map((i) => `${i.when}: ${i.title}.`).join(' ')}` : '')
    || plain(nb.status === 'decided' ? (() => {
      const chose = `Chose ${[...new Set(entries.filter((x) => x.kind === 'option' && !!x.chosenAt).map((x) => x.title))].join('; ')}.`;
      // The decision as recorded, when it says more than what was chosen.
      return nb.decision && !plain(nb.decision).includes(plain(chose).replace(/\.$/, '')) ? `${chose} ${nb.decision}` : chose;
    })() : '');
  const { status, unmet, needs_review } = packetStatus(nb, entries, gaps);
  const at = completedAt(nb);
  return {
    schema: 'answer/v1', answer_id: `nb:${nb.id}`, status, ...(at ? { completed_at: at } : {}), ...(unmet ? { unmet } : {}), ...(needs_review ? { needs_review } : {}),
    title: plain(nb.title), ...(nb.asked || nb.answer?.question ? { question: plain(nb.asked ?? nb.answer!.question!) } : {}),
    summary, facts, gaps, sources: uniq(facts.flatMap((f) => f.sources)),
  };
}

/**
 * Where an answer stands, in the words every view uses: while its work runs,
 * as `answerStatus` says; once it's written, as its packet says ("answered",
 * "answered with gaps" when something looked for wasn't found, "draft" while
 * a done-when sua can check is unmet, "failed"). One rule, so sua-find,
 * sua-show and the handoff packet never disagree.
 */
export function finalStatus(nb: Notebook, entries: readonly NotebookEntry[]): { status: string; gaps: string[] } {
  const s = answerStatus({ ...nb, criteria: criteriaReport(nb, entries).map((c) => ({ text: c.text, met: c.met })) });
  if (!notebookWritten(nb) || s === 'researching' || s === 'not started' || s === 'waiting on you') return { status: s, gaps: [] };
  const p = notebookHandoff(nb, entries);
  return { status: p.status.replace(/_/g, ' '), gaps: p.gaps };
}

/** The packet for an answer: a person briefing when it's about a person, else the answer packet. */
export function notebookHandoff(nb: Notebook, entries: readonly NotebookEntry[], opts: HandoffOptions = {}): PersonBriefingPacket | AnswerPacket {
  return nb.about?.person?.name ? personHandoff(nb, entries, opts) : answerHandoff(nb, entries);
}
