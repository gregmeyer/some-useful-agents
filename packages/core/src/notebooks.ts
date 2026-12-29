/**
 * Notebooks (goal surfaces track G1): a goal you keep over time. A notebook
 * states what it's for, the parameters it works within, the criteria that say
 * it's done, the agents in its pipeline and how often they run, and it closes
 * with a decision. Everything it learns is an entry: a note, an option, a
 * piece of evidence, or a decision, each with who added it.
 *
 * Its page is drawn from its own surface (`notebook:<id>`, see surfaces/),
 * from items projected out of its entries.
 */
import { DEFAULT_ATTACH_FILE_TYPES, cleanAttachFileTypes } from './attach-file-types.js';
import { checkNotebookLayout, cleanLayout, layoutWords, RUNBOOK_ROLES, type NotebookLayout, type NotebookRunbookRole } from './notebook-layout.js';
import { cleanTldrSpec, type TldrSpec } from './notebook-tldr-spec.js';
import { imageShape, type ImageShape } from './image-size.js';
import { parseSourceTrace, type NotebookSourceTrace, type SourceTraceStatus } from './notebook-trace.js';
import { answerSubjects, evidenceOrigin, parseSourceOrigin, sourceOrigin, sourceSpread, type NotebookSourceOrigin } from './notebook-source-origin.js';
import type { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { openStoreDb } from './sqlite-open.js';
import { dateInText } from './notebook-dates.js';
import { clipWhole } from './sentences.js';
import { scorecard, scoreCriteria, type Scorecard } from './notebook-scorecard.js';
import type { Item } from './items/types.js';

export type NotebookStatus = 'active' | 'decided' | 'stopped';
export const NOTEBOOK_ENTRY_KINDS = ['note', 'option', 'evidence', 'decision'] as const;
export type NotebookEntryKind = typeof NOTEBOOK_ENTRY_KINDS[number];

/** What a field holds, so widgets can format it ($4,023 · 149,652 mi · a link). */
export const NOTEBOOK_FIELD_TYPES = ['money', 'number', 'text', 'url', 'image', 'date'] as const;
export type NotebookFieldType = typeof NOTEBOOK_FIELD_TYPES[number];
/**
 * What a field means across notebooks, so a widget can be reused: a shortlist
 * shows the `price` big, a map plots `price` against `measure`, a card shows
 * the `image`, a button opens the `link`, a list groups by `org` (the company
 * or seller).
 */
/**
 * What a field means. `score` is how well an option fits (an ICP fit, a match
 * score): when a notebook has one, options rank by it instead of by price.
 */
/**
 * What a field means, so one widget works for any notebook: `quote` is what
 * someone said or what suggests it (a briefing's evidence), `ask` a question
 * to raise about the option (a talking point's question).
 */
export const NOTEBOOK_FIELD_ROLES = ['price', 'measure', 'place', 'link', 'image', 'when', 'org', 'score', 'quote', 'ask'] as const;
export type NotebookFieldRole = typeof NOTEBOOK_FIELD_ROLES[number];

/** Where a kept picture came from: the listing, a representative one found for it, or a drawing. */
/** A listing's own photo, an example photo of what it is, a company's logo, or a drawing. */
export type NotebookPhotoKind = 'listing' | 'representative' | 'logo' | 'illustration';

/** The pictures a notebook can be given (addPicture): ones a page shows safely. */
export const NOTEBOOK_PICTURE_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
/** The largest picture a notebook keeps. */
export const NOTEBOOK_PICTURE_MAX_BYTES = 10 * 1024 * 1024;

/** A picture chosen for a notebook: where it's from (its page), its credit, what it shows, and when. */
export interface NotebookChosenPhoto { image: string; page?: string; credit?: string; alt?: string; at: string }

/** Where a notebook's chosen picture is kept among the photos (it isn't an option's). */
export const chosenPhotoId = (notebookId: string): string => `notebook:${notebookId}`;

/** One site or source a search reached, and what it got there. */
/** How a pass started: the notebook's pipeline, a run filed from its conversation, or Add to notebook. */
export type NotebookPassKind = 'pipeline' | 'conversation' | 'added';

export interface NotebookPass {
  id: string;
  notebookId: string;
  kind: NotebookPassKind;
  startedAt: string;
  finishedAt?: string;
  /** What it did, in a line ("7 new entries · car-sweep: 7 new"). */
  note?: string;
  /** The runs it made or filed, in order (failed ones too). */
  runIds: string[];
  /** Started by the notebook's schedule, not by someone pressing Run. */
  scheduled?: boolean;
  /** The step it ran for (a step's id), when a step ran it. */
  stepId?: string;
}

export interface NotebookSearchSource {
  name: string;
  found: number;
  status: 'found' | 'none' | 'blocked' | 'skipped';
  note?: string;
}

/** Keep only well-formed sources (at most 12). */
export function cleanSources(list: unknown): NotebookSearchSource[] {
  const out: NotebookSearchSource[] = [];
  for (const s of Array.isArray(list) ? list : []) {
    const x = s as Partial<Record<keyof NotebookSearchSource, unknown>>;
    const name = typeof x.name === 'string' ? x.name.trim().slice(0, 40) : '';
    if (!name) continue;
    const found = Math.max(0, Math.round(Number(x.found) || 0));
    const status = (['found', 'none', 'blocked', 'skipped'] as const).find((v) => v === x.status) ?? (found > 0 ? 'found' : 'none');
    out.push({ name, found, status, ...(typeof x.note === 'string' && x.note.trim() ? { note: x.note.trim().slice(0, 160) } : {}) });
    if (out.length === 12) break;
  }
  return out;
}

/** Who a notebook is about: a person, their company (or a company alone). */
export type NotebookAboutWho = 'person' | 'company';
export const NOTEBOOK_ABOUT_WHO: readonly NotebookAboutWho[] = ['person', 'company'];

/** One thing learned about them, with where it came from. */
export interface NotebookAboutFact {
  /** lowercase_snake: role, organization, location, what_they_do… */
  key: string;
  label: string;
  value: string;
  /** The page it came from (http/https). */
  source?: string;
  /** The words on that page that say it. */
  quote?: string;
  /** Not from a page: from something you gave the notebook ("their LinkedIn profile"). */
  from?: string;
  /** When it was learned (last written). */
  at: string;
  /** When it was first learned (none: before this was kept). */
  firstAt?: string;
  /** When its value last changed, and the value it replaced. */
  changedAt?: string;
  was?: { value: string; source?: string; at: string };
}

/** One side of a conflict about who they are: what a source says. */
export interface NotebookAboutClaim {
  value: string;
  /** The page that says it (http/https). */
  source?: string;
  /** When that page said it ("2026-10", "Oct 2026"). */
  when?: string;
  /** The options (what was found) that say it, by entry id. */
  from?: string[];
}

/**
 * What was found disagrees with who they are: their role, their company, where
 * they're based. Open until you pick one, or sua checks it and the newer
 * sourced answer wins.
 */
export interface NotebookAboutConflict {
  /** The fact it's about (its key, e.g. "organization"), and its label. */
  fact: string;
  label: string;
  claims: NotebookAboutClaim[];
  /** The question it raises, in a sentence ("Is he at Contentful now?"). */
  question: string;
  at: string;
  /**
   * How it was settled: the value kept, by you or by sua's check, and why.
   * Settled by you, research doesn't change it again; an empty value is a
   * fact you said is wrong (it's gone and isn't learned again). `wrong`: the
   * values you said it isn't (a correction), never raised again.
   */
  settled?: { value: string; by: 'you' | 'research'; at: string; why?: string; source?: string; wrong?: string[] };
}

/** A company named as a competitor or alternative: on the page that names it. */
export interface NotebookCompetitor {
  name: string;
  /** Its own site (http/https). */
  website?: string;
  /** How it competes, in a line ("practice management for small firms"). */
  how?: string;
  /** The page that names it as a competitor (http/https). */
  source?: string;
  /** When it was first named (none: before this was kept). */
  firstAt?: string;
}

/** Another company a person leads, founded or works with (besides their main one). */
export interface NotebookAffiliation {
  name: string;
  /** Their role there ("CEO", "founder", "investor"). */
  role?: string;
  /** Its own site (http/https). */
  website?: string;
  /** The page that says so (http/https). */
  source?: string;
  /** What it does, in a sentence (a quick look at it). */
  what?: string;
  /** The market it's in, a few words. */
  industry?: string;
  /** Its stage or size ("seed", "about 40 people"). */
  stage?: string;
  /** The page those came from (http/https). */
  factsSource?: string;
  /** When it was first named (none: before this was kept). */
  firstAt?: string;
}

export interface NotebookAboutOne {
  name: string;
  facts: NotebookAboutFact[];
  /** Its competitors (a company's), each from a page that names it. */
  competitors?: NotebookCompetitor[];
  /** The other companies they lead, founded or work with (a person's), besides their main one. */
  affiliations?: NotebookAffiliation[];
  /** More were named than are kept (MAX_AFFILIATIONS): the list is cut short. */
  affiliationsCut?: boolean;
  /** Where what was found disagrees with these facts. */
  conflicts?: NotebookAboutConflict[];
  /** What was looked for and not found (labels). */
  notFound?: string[];
  /** A sentence on who they are. */
  summary?: string;
  /** Pictures you said aren't them (Not them): never kept again. */
  rejectedPhotos?: string[];
  updatedAt: string;
}

export type NotebookAbout = Partial<Record<NotebookAboutWho, NotebookAboutOne>>;

const ABOUT_KEY_RE = /^[a-z][a-z0-9_]{0,39}$/;

/** The longest a fact's value or a summary is kept. */
export const ABOUT_TEXT_MAX = 300;

/**
 * Text cut to `max` without breaking a sentence: the whole sentences that fit
 * when they say enough (at least 40% of `max`), else whole words and "…".
 * Never cut mid-word ("…AI Video Call. Secu"). Pure.
 */
export function clipSentences(text: string, max: number): string {
  const s = text.replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const head = s.slice(0, max + 1);
  let end = -1;
  for (const m of head.matchAll(/[.!?](?=\s|$)/g)) if (m.index! < max) end = m.index! + 1;
  if (end >= max * 0.4) return s.slice(0, end);
  return `${clipWords(s, max - 1).replace(/[.!?]+$/, '')}…`;
}

/** Facts that are an amount of money: a bare large number in one reads as 1.04B. */
const MONEY_FACT_RE = /^(revenue|arr|funding|total_funding|raised|total_raised|valuation|market_cap|latest_round)$/;

/** 1040000000 → "1.04B", 309000000 → "309M". Pure. */
function compactAmount(n: number): string {
  const [div, unit] = n >= 1e12 ? [1e12, 'T'] : n >= 1e9 ? [1e9, 'B'] : [1e6, 'M'];
  return `${(n / div).toFixed(2).replace(/\.?0+$/, '')}${unit}`;
}

/** Words that make a bare number beside them an amount of money. */
const MONEY_WORDS = /\b(rais(?:ed?|ing)|invest(?:ed|ment|ments|ors?)?|fund(?:ed|ing|s)?|round|revenue|valuation|valued|worth|backed|grant|acquired for|sold for)\b/i;

/**
 * Prose with a bare amount of money in it, as a reader should see it:
 * "invested more than 1000000" → "invested more than $1 million". Only a
 * number of a million or more, in words that are about money; the dollar
 * sign is left off when the page's own words use another currency. Pure.
 */
export function readableMoney(text: string, quote?: string): string {
  if (!MONEY_WORDS.test(text) || !/\d{7,}/.test(text)) return text;
  const sign = /[€£¥₹]|\b(EUR|GBP|JPY|INR|CAD|AUD)\b/.test(`${quote ?? ''} ${text}`) ? '' : '$';
  return text.replace(/(?<![\d.,$€£¥₹])\d{7,}(?![.,]?\d)/g, (d) => {
    const n = Number(d);
    const [div, unit] = n >= 1e12 ? [1e12, 'trillion'] : n >= 1e9 ? [1e9, 'billion'] : [1e6, 'million'];
    return `${sign}${(n / div).toFixed(2).replace(/\.?0+$/, '')} ${unit}`;
  });
}

/**
 * A "fact" that only says nothing was learned ("their contents were not
 * supplied", "Not stated", "unknown"): not a fact about them. One that
 * states something and adds a caveat is a fact. Pure.
 */
export function hedgedFactValue(value: string): boolean {
  const v = value.replace(/\s+/g, ' ').trim();
  return /^(unknown|unclear|n\/a|none|not (stated|specified|given|known|found|available|disclosed|supplied|provided))\b[^a-z]*$/i.test(v)
    || /\b(contents?|details?|text|information|specifics) (were|was|is|are) not (supplied|provided|given|available|included)\b/i.test(v);
}

/**
 * A fact's value as a reader should see it: in a money fact, bare numbers of
 * seven digits or more are written compactly ("1040000000 (FY2025)" →
 * "1.04B (FY2025)"); a size that is only a number or a range says what it
 * counts ("900" → "900 employees"). Anything else is left as it was. Pure.
 */
export function readableFactValue(key: string, value: string, quote?: string): string {
  if (MONEY_FACT_RE.test(key)) {
    return value.replace(/(?<![\d.,])\d{7,}(?![.,]?\d)/g, (d) => compactAmount(Number(d)));
  }
  if (key !== 'size') return readableMoney(value, quote);
  if (key === 'size' && /^(about |around |roughly |~)?\d[\d,]*(\s*[–-]\s*\d[\d,]*)?\+?$/i.test(value.trim())) {
    return `${value.trim()} ${value.trim() === '1' ? 'employee' : 'employees'}`;
  }
  // Kept before one was told from many.
  if (key === 'size' && value.trim() === '1 employees') return '1 employee';
  return value;
}

/**
 * Facts about someone, merged: a later sighting of a fact wins (its value
 * and source), facts not seen again stay, and what's found leaves "not
 * found". What came before is kept for "what's new": a fact's first time
 * (`firstAt`), and when its value changes, the value it replaced (`was`,
 * `changedAt`); a competitor or other company keeps when it was first named.
 * Pure.
 */
export function mergeAbout(was: NotebookAboutOne | undefined, next: { name?: string; facts?: readonly unknown[]; notFound?: readonly unknown[]; summary?: unknown; competitors?: unknown; affiliations?: unknown }, now: string): NotebookAboutOne {
  const facts = [...(was?.facts ?? [])];
  const unlearned: string[] = [];
  for (const raw of next.facts ?? []) {
    const f = (raw ?? {}) as Partial<Record<keyof NotebookAboutFact, unknown>>;
    const key = typeof f.key === 'string' ? f.key.trim().toLowerCase() : '';
    const quote = typeof f.quote === 'string' && f.quote.trim() ? f.quote.replace(/\s+/g, ' ').trim().slice(0, 300) : undefined;
    const value = typeof f.value === 'string' || typeof f.value === 'number' ? clipWhole(readableFactValue(key, String(f.value).replace(/\s+/g, ' ').trim(), quote), ABOUT_TEXT_MAX) : '';
    if (!ABOUT_KEY_RE.test(key) || !value) continue;
    const source = typeof f.source === 'string' && /^https?:\/\//i.test(f.source.trim()) ? f.source.trim().slice(0, 500) : undefined;
    const label = typeof f.label === 'string' && f.label.trim() ? f.label.trim().slice(0, 40) : key.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
    // Words that only say nothing was learned aren't a fact: it's still to find.
    if (hedgedFactValue(value)) { if (!facts.some((x) => x.key === key)) unlearned.push(label); continue; }
    // What you settled stands over what's learned after.
    const yours = was?.conflicts?.find((c) => c.fact === key && c.settled?.by === 'you')?.settled;
    if (yours && lowerTrim(yours.value) !== lowerTrim(value)) continue;
    const i = facts.findIndex((x) => x.key === key);
    const old = i >= 0 ? facts[i] : undefined;
    // Seen again: when it was first learned stays; a new value keeps the one it replaced.
    // A value kept before it was made readable ("1040000000") is the same fact, not a change.
    const same = old && lowerTrim(clipWhole(readableFactValue(key, old.value, old.quote), ABOUT_TEXT_MAX)) === lowerTrim(value);
    const before = !old ? { firstAt: now }
      : { ...(old.firstAt ? { firstAt: old.firstAt } : {}),
        ...(same ? { ...(old.changedAt ? { changedAt: old.changedAt } : {}), ...(old.was ? { was: old.was } : {}) }
          : { changedAt: now, was: { value: old.value, ...(old.source ? { source: old.source } : {}), at: old.at } }) };
    const from = !source && typeof f.from === 'string' && f.from.trim() ? f.from.replace(/\s+/g, ' ').trim().slice(0, 80) : undefined;
    const fact: NotebookAboutFact = { key, label, value, ...(source ? { source } : {}), ...(quote ? { quote } : {}), ...(from ? { from } : {}), at: now, ...before };
    if (old) facts[i] = fact; else facts.push(fact);
  }
  const have = new Set(facts.map((f) => f.label.toLowerCase()).concat(facts.map((f) => f.key)));
  const notFound = [...new Set([...(was?.notFound ?? []), ...(next.notFound ?? []).filter((x): x is string => typeof x === 'string').map((x) => x.trim()).filter(Boolean), ...unlearned])]
    .filter((x) => !have.has(x.toLowerCase()) && !have.has(x.toLowerCase().replace(/\s+/g, '_')))
    .slice(0, 12);
  const name = (typeof next.name === 'string' && next.name.trim() ? next.name.trim() : was?.name ?? '').slice(0, 80);
  const summary = typeof next.summary === 'string' && next.summary.trim() ? clipWhole(readableMoney(next.summary), ABOUT_TEXT_MAX) : was?.summary;
  // A fresh list replaces the old one (a later look is the newer word); none found keeps what was.
  const fresh = firstNamed(cleanCompetitors(next.competitors, name), was?.competitors, now);
  const competitors = fresh.length ? fresh : was?.competitors ?? [];
  // Their other companies too, never their main one (its name is their organization fact).
  const main = facts.find((f) => f.key === 'organization')?.value ?? '';
  const others = firstNamed(cleanAffiliations(next.affiliations, main), was?.affiliations, now);
  // A later look adds to their other companies: the ones it names lead (with what it says of each), and the ones it
  // didn't name this time stay. A look that names one board seat doesn't unsay the other five.
  const before = (was?.affiliations ?? []).filter((a) => lowerTrim(a.name) !== lowerTrim(main));
  const affiliations = [...others, ...before.filter((a) => !others.some((o) => lowerTrim(o.name) === lowerTrim(a.name)))].slice(0, MAX_AFFILIATIONS);
  // A fresh list longer than is kept was cut; none found keeps what was known of the old one.
  const namedNow = new Set((Array.isArray(next.affiliations) ? next.affiliations : []).map((x) => lowerTrim(String(typeof x === 'string' ? x : (x as { name?: unknown; company?: unknown } | null)?.name ?? (x as { company?: unknown } | null)?.company ?? ''))).filter((n) => n && n !== lowerTrim(main)));
  const affiliationsCut = namedNow.size > MAX_AFFILIATIONS || others.length + before.filter((a) => !others.some((o) => lowerTrim(o.name) === lowerTrim(a.name))).length > MAX_AFFILIATIONS || !!was?.affiliationsCut;
  return { name, facts: facts.slice(0, 24), ...(competitors.length ? { competitors } : {}), ...(affiliations.length ? { affiliations } : {}), ...(affiliationsCut ? { affiliationsCut } : {}), ...(notFound.length ? { notFound } : {}), ...(summary ? { summary } : {}), ...(was?.rejectedPhotos?.length ? { rejectedPhotos: was.rejectedPhotos } : {}), ...(was?.conflicts?.length ? { conflicts: was.conflicts } : {}), updatedAt: now };
}

const lowerTrim = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** A fresh list with when each was first named: as before for one named before, else now (none on a first look). */
function firstNamed<T extends { name: string; firstAt?: string }>(fresh: T[], was: readonly T[] | undefined, now: string | undefined): T[] {
  return fresh.map((x) => {
    const old = was?.find((w) => lowerTrim(w.name) === lowerTrim(x.name));
    const at = old ? old.firstAt : now;
    return at ? { ...x, firstAt: at } : x;
  });
}

/** At most this many other companies kept for a person. */
export const MAX_AFFILIATIONS = 12;

/**
 * A person's other companies as kept: each named once (never their main
 * one), with their role there, its site and the page that says so when
 * given. Takes a list of {name, role, website, source} or names. Pure.
 */
export function cleanAffiliations(raw: unknown, main = ''): NotebookAffiliation[] {
  const url = (x: unknown) => (typeof x === 'string' && /^https?:\/\//i.test(x.trim()) ? x.trim().slice(0, 500) : undefined);
  const line = (x: unknown, n: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const seen = new Set([lowerTrim(main)]);
  const out: NotebookAffiliation[] = [];
  for (const x of Array.isArray(raw) ? raw : []) {
    const o = typeof x === 'string' ? { name: x } : x && typeof x === 'object' ? x as Record<string, unknown> : {};
    const name = line(o.name ?? o.company, 80).replace(/[.]$/, '');
    if (!name || seen.has(lowerTrim(name))) continue;
    seen.add(lowerTrim(name));
    const role = line(o.role, 60);
    const website = url(o.website ?? o.url);
    const source = url(o.source);
    const what = line(o.what, 200);
    const industry = line(o.industry, 80);
    // A stage that is only a head count ("24", "11–50") says what it counts.
    const said = readableMoney(line(o.stage, 80));
    const stage = /^(about |around |roughly |~)?\d[\d,]*(\s*[–-]\s*\d[\d,]*)?\+?$/i.test(said) ? `${said} employees` : said;
    const factsSource = url(o.factsSource);
    out.push({ name, ...(role ? { role } : {}), ...(website ? { website } : {}), ...(source ? { source } : {}),
      ...(what ? { what } : {}), ...(industry ? { industry } : {}), ...(stage ? { stage } : {}), ...(factsSource ? { factsSource } : {}) });
    if (out.length === MAX_AFFILIATIONS) break;
  }
  return out;
}

/** At most this many competitors kept for a company. */
export const MAX_COMPETITORS = 6;

/**
 * Competitors as a company keeps them: each named (not the company itself),
 * once, with its site, a line on how it competes and the page that names it
 * when given. Takes a list of {name, website, how, source} or of names, or a
 * comma-separated line ("Xero, Karbon"); `source` is the page for any that
 * don't name their own. Pure.
 */
export function cleanCompetitors(raw: unknown, self = '', source?: string): NotebookCompetitor[] {
  const url = (x: unknown) => (typeof x === 'string' && /^https?:\/\//i.test(x.trim()) ? x.trim().slice(0, 500) : undefined);
  const line = (x: unknown, n: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const list: unknown[] = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[,;\n]/) : [];
  const fallback = url(source);
  const seen = new Set([lowerTrim(self)]);
  const out: NotebookCompetitor[] = [];
  for (const x of list) {
    const o = typeof x === 'string' ? { name: x } : x && typeof x === 'object' ? x as Record<string, unknown> : {};
    const name = line(o.name, 60).replace(/^(and|or)\s+/i, '').replace(/[.]$/, '');
    if (!name || seen.has(lowerTrim(name))) continue;
    seen.add(lowerTrim(name));
    const website = url(o.website ?? o.url);
    const how = line(o.how ?? o.why, 160);
    const from = url(o.source) ?? fallback;
    out.push({ name, ...(website ? { website } : {}), ...(how ? { how } : {}), ...(from ? { source: from } : {}) });
    if (out.length === MAX_COMPETITORS) break;
  }
  return out;
}

/**
 * A reconciler's <conflicts> as ones to keep, against who the notebook is
 * about and what it found: each about a fact they have (by key or label),
 * with 2+ claims that differ, each claim from a page or an option it has
 * (others dropped); at most 3 for each of them. Pure.
 */
export function cleanConflicts(raw: unknown, about: NotebookAbout | undefined, optionIds: ReadonlySet<string>, now = new Date().toISOString()): Partial<Record<NotebookAboutWho, NotebookAboutConflict[]>> {
  const v = raw && typeof raw === 'object' ? (raw as { conflicts?: unknown }).conflicts : undefined;
  const out: Partial<Record<NotebookAboutWho, NotebookAboutConflict[]>> = {};
  const line = (x: unknown, n: number) => (typeof x === 'string' || typeof x === 'number' ? String(x).replace(/\s+/g, ' ').trim().slice(0, n) : '');
  for (const c of Array.isArray(v) ? v : []) {
    const o = (c ?? {}) as Record<string, unknown>;
    const who = o.about === 'company' ? 'company' : 'person';
    const one = about?.[who];
    if (!one) continue;
    const want = lowerTrim(line(o.fact, 60));
    const fact = one.facts.find((f) => f.key === want || lowerTrim(f.label) === want);
    if (!fact) continue;
    const claims: NotebookAboutClaim[] = [];
    for (const raw of Array.isArray(o.claims) ? o.claims : []) {
      const x = (raw ?? {}) as Record<string, unknown>;
      // The fact itself, as it would fill the profile (it's also a button: "It's Contentful").
      const value = line(x.value, 80);
      const source = typeof x.source === 'string' && /^https?:\/\//i.test(x.source.trim()) ? x.source.trim().slice(0, 500) : undefined;
      const from = (Array.isArray(x.from) ? x.from : []).filter((id): id is string => typeof id === 'string' && optionIds.has(id)).slice(0, 4);
      const when = line(x.when, 30);
      if (!value || (!source && !from.length)) continue;
      if (claims.some((y) => lowerTrim(y.value) === lowerTrim(value))) continue;
      claims.push({ value, ...(source ? { source } : {}), ...(when ? { when } : {}), ...(from.length ? { from } : {}) });
    }
    if (claims.length < 2) continue;
    const list = (out[who] ??= []);
    if (list.length >= 3 || list.some((x) => x.fact === fact.key)) continue;
    list.push({ fact: fact.key, label: fact.label, claims: claims.slice(0, 4), question: line(o.question, 160) || `Which is right about ${fact.label.toLowerCase()} now?`, at: now });
  }
  return out;
}

/** The conflicts not settled yet, for one of them. */
export function openConflicts(one: NotebookAboutOne | undefined): NotebookAboutConflict[] {
  return (one?.conflicts ?? []).filter((c) => !c.settled);
}

/** One fact every option in a notebook has: a car's price or miles, a flat's rent. */
export interface NotebookField {
  /** lowercase_snake, e.g. `price`, `miles`, `listing_url`. */
  key: string;
  label: string;
  type: NotebookFieldType;
  /** For numbers: "mi", "sq ft". */
  unit?: string;
  role?: NotebookFieldRole;
  /** For money and numbers: which way is better (a price is lower, a salary or a rating higher). */
  better?: 'higher' | 'lower';
  /** For money and numbers: values may be a range ("$150k–$180k"). */
  range?: boolean;
  /**
   * A scoring criterion (notebook-scorecard.ts): a number field scored 0–4,
   * with its weight (1–100), what each score means for this job, and which
   * side of the 2x2 it counts toward.
   */
  weight?: number;
  anchors?: string[];
  axis?: 'suitability' | 'feasibility';
}

/** A value given as a span: a salary band, a price "from … to …". */
export interface NotebookRange { min: number; max: number }

export type NotebookFieldValue = string | number | NotebookRange;

export function isRange(v: unknown): v is NotebookRange {
  return !!v && typeof v === 'object' && typeof (v as NotebookRange).min === 'number' && typeof (v as NotebookRange).max === 'number';
}

/** A number to sort or plot by: a range counts as its midpoint. */
export function fieldNumber(v: NotebookFieldValue | undefined): number | undefined {
  if (typeof v === 'number') return v;
  if (isRange(v)) return (v.min + v.max) / 2;
  return undefined;
}

export interface NotebookCriterion {
  text: string;
  met: boolean;
  /** Set by hand (you, or sua when you said so): the notebook doesn't tick or untick it for you. */
  held?: boolean;
}

/** One talking point sua wrote: what to raise, why it matters to them, and the options it rests on. */
export interface NotebookBriefingPoint {
  /** What to raise, as a sentence ("Ask how they decide when to hand work to AI"). */
  text: string;
  /** Why it matters to them, from what they said. */
  why?: string;
  /** A question to ask about it. */
  ask?: string;
  /** The options (what they said) it rests on, by entry id: their quotes and sources are shown as they are. */
  from: string[];
}

/** A written version's main lines (talking points, findings, plan items) and when it was written. */
export interface NotebookWrittenBefore { at: string; items: string[] }

/**
 * The version a new write replaces, for "what's new": when sua writes it
 * again, the one it replaced (its main lines); when you edit it, what it
 * replaced before stays as it was. Pure.
 */
export function writtenBefore<T extends { at: string; by: string; previous?: NotebookWrittenBefore }>(was: T | undefined, next: T, items: (x: T) => string[]): T {
  const { previous: _p, ...rest } = next;
  if (next.by === 'you') return { ...rest, ...(was?.previous ? { previous: was.previous } : {}) } as T;
  return { ...rest, ...(was ? { previous: { at: was.at, items: items(was).slice(0, 40) } } : {}) } as T;
}

/** What you struck carries over to a rewrite that doesn't name its own (the newest 20). Pure. */
function withStruck<T extends { struck?: string[] }>(next: T | undefined, was: T | undefined): T | undefined {
  const struck = next?.struck ?? was?.struck;
  return next && struck?.length ? { ...next, struck: struck.slice(-20) } : next;
}

/** What a write step wrote: the talking points, more questions, what to watch for. */
export interface NotebookBriefing {
  points: NotebookBriefingPoint[];
  questions: string[];
  watch: string[];
  at: string;
  /** The agent that wrote it. */
  by: string;
  /** The version a rewrite replaced (its point texts, one level back): what's new and what was dropped. */
  previous?: NotebookWrittenBefore;
  /** Points you struck (or removed): the writer doesn't write them, or ones like them, again. Newest last. */
  struck?: string[];
}

/** One finding behind an answer, resting on the options (sources) it came from, by entry id. */
export interface NotebookAnswerFinding {
  text: string;
  from: string[];
  /** fact: what a source says; interpretation: what the writer draws from them (ADR-0083). Unsaid on answers written before. */
  kind?: 'fact' | 'interpretation';
}

/** Where an answer's sources disagree: what they say differently, and the sources on each side (ADR-0083). */
export interface NotebookAnswerContradiction { text: string; from: string[] }

/** What a write step wrote when the notebook answers a question: the answer, how sure, what it rests on, what's still open. */
export interface NotebookAnswer {
  /** The question, as the notebook asks it. */
  question: string;
  /** The answer, 1–4 sentences (may use **bold**). */
  text: string;
  confidence: 'high' | 'medium' | 'low';
  /** Why that confidence, in a sentence. */
  basis?: string;
  findings: NotebookAnswerFinding[];
  /** What's still open: questions it couldn't settle, or what to do next. */
  open: string[];
  /** Where its sources disagree (ADR-0083). */
  contradictions?: NotebookAnswerContradiction[];
  /** The strongest case against what it concludes, citing what it rests on. */
  against?: NotebookAnswerContradiction;
  /** What, if it turned out true, would change the answer. */
  wouldChange?: string;
  /** What to try or check next to settle what's still uncertain (up to 3). */
  testNext?: string[];
  /** What the answer was asked to give, as its own parts: the steps to take, a rubric or comparison, a few paragraphs. */
  sections?: NotebookAnswerSection[];
  /** A runbook at a glance (a recipe's card): how long it takes in all, for whom, and what you end with. */
  glance?: NotebookRunbookGlance;
  /** A runbook as a lesson (ADR-0097): what you'll be able to do, what you'll need, how you know you're done, what to remember, what's next, and a self-check. */
  lesson?: NotebookRunbookLesson;
  /** A site review's changes (ADR-0107): each "before" in the page's own words, checked in code; the verdict is the answer itself. */
  siteReview?: NotebookSiteReview;
  /** A recommendation's picks (a write-up that asks sua to choose): buy, runner-up, skip, and how sure the facts are. */
  pick?: NotebookPick;
  at: string;
  by: string;
  /** The version a rewrite replaced (its point texts, one level back): what's new and what was dropped. */
  previous?: NotebookWrittenBefore;
  /** Findings (and section steps and rows) you said are wrong: the writer doesn't write them again. Newest last. */
  struck?: string[];
}

/**
 * One change a site review recommends (ADR-0107): the page's words now
 * (`before`, found among its read's checked quotes, so it is the page's
 * own), what to say instead, and why. Code marks what the `after` adds that
 * neither the page nor its owner said (`needsProof`), qualifiers it drops
 * (`drops`), and whether it rests on a buyer the read assumed.
 */
export interface NotebookSiteChange {
  before: string;
  after: string;
  why: string;
  section?: string;
  viewport?: 'desktop' | 'phone';
  needsProof?: string[];
  drops?: string[];
  assumesBuyer?: boolean;
  /** The evidence entry the before is (the read's note on that line). */
  from?: string[];
}

/** A site review: its changes, most impact first (at most 3), and how many the writer gave that weren't the page's words. */
export interface NotebookSiteReview {
  changes: NotebookSiteChange[];
  dropped?: number;
}

/** A runbook at a glance: "about 30 min", "first-timer", "a live page at a public URL". Each a short line. */
export interface NotebookRunbookGlance { time?: string; level?: string; makes?: string }

/**
 * A runbook read as a lesson (ADR-0097), each in plain words with no facts of
 * its own (a fact lives in a step and cites there): `goals` what the reader
 * will be able to do, verb first; `needs` what to have ready, one item each;
 * `done` how they can check they're done; `keyPoints` what to remember;
 * `next` what to try after; `selfCheck` questions whose answers are in it.
 */
export interface NotebookRunbookLesson {
  goals: string[];
  needs: string[];
  done?: string;
  keyPoints: string[];
  next?: string;
  selfCheck: Array<{ q: string; a: string }>;
}


/**
 * One step of an answer's steps. A runbook's step says how to do it, what
 * you should see when it worked, and what to do if not (each a short line),
 * and how long it takes. `advice`: the writer's own advice (how to teach it,
 * what order works), not something a source says; it cites nothing and says so.
 */
export interface NotebookAnswerStep {
  text: string;
  detail?: string;
  how?: string;
  see?: string;
  ifNot?: string;
  time?: string;
  advice?: true;
  /** The part to copy this step uses (its key or title): a page draws it inside the step. */
  copy?: string;
  /** The phase it's in ("Prep", "Make", "Finish"): consecutive steps with one are grouped under it. */
  phase?: string;
  from: string[];
}

/**
 * One part of an answer: the steps to take (an SOP), a table (a rubric, a
 * comparison), or a few short paragraphs. `delivers` is the done-when it
 * gives, word for word ("A simple rubric written"), which then ticks itself.
 * Every step and row cites what it rests on, by entry id, like a finding.
 */
export type NotebookAnswerSection = { title: string; delivers?: string; /** What it's for on the page (ADR-0110): lead, changes and case start open; read and appendix fold. */ place?: 'lead' | 'changes' | 'case' | 'read' | 'appendix'; /** Folded (true) or open (false), as code set it; unset, `place` decides. */ fold?: boolean; /** Its point in a line, shown when it's folded (12 words at most). */ gist?: string; /** A short name a page binds the part by (`/notebook/section/<key>`), from its title; stays across rewrites while the title does. */ key?: string; /** What it is for in a runbook (else `runbookRole` works it out). */ role?: NotebookRunbookRole } & (
  | { kind: 'steps'; items: NotebookAnswerStep[] }
  /** Something to copy as it is (a runbook's prompt for Claude, a starter file, a command): shown with a copy button, printed in monospace. */
  | { kind: 'copy'; body: string; label?: string; lang?: 'prompt' | 'html' | 'css' | 'js' | 'shell' | 'text' }
  /**
   * A table. `shape` says how a page draws it (ADR-0111); anything else
   * (the brief, print, a text copy) reads it as the table it is:
   * "compare", before → after rows (the first column what it says now,
   * the second what to say, the rest why); "checks", one line per row with
   * its `mark` (outside: an outside source backs it; own: only the page's
   * or subject's own word; away: on a page one click away; none: nothing
   * backs it); "chips", its first column as chips, marked yes or no.
   */
  | { kind: 'table'; columns: string[]; rows: Array<{ cells: string[]; from: string[]; mark?: NotebookRowMark }>; note?: string; shape?: 'compare' | 'checks' | 'chips' }
  | { kind: 'text'; body: string; /** The sources a part of a subject briefing rests on (option ids). */ from?: string[] }
  | { kind: 'diagram'; diagram: NotebookAnswerDiagram; caption?: string }
);

/** How a row of a checks or chips table stands (ADR-0111). */
export type NotebookRowMark = 'outside' | 'own' | 'away' | 'none' | 'yes' | 'no';
const ROW_MARKS: ReadonlySet<string> = new Set(['outside', 'own', 'away', 'none', 'yes', 'no']);

/**
 * A diagram an answer draws from its own numbers (sua draws it, never a
 * model): a ladder of terms on a month axis, how an amount splits, or the
 * steps of a decision in order.
 */
export type NotebookAnswerDiagram =
  | { type: 'ladder'; rungs: Array<{ label: string; start: number; end: number; amount?: number; rate?: string }>; params?: NotebookDiagramParam[] }
  | { type: 'split'; total?: number; parts: Array<{ label: string; amount: number; note?: string }>; params?: NotebookDiagramParam[] }
  | { type: 'flow'; nodes: Array<{ label: string; note?: string }> };

/**
 * A number a reader may move on a diagram and watch it follow (a what-if):
 * the amount a split or ladder divides, a ladder's longest term in months,
 * or how many rungs it has. `value` is what was written (the diagram as
 * stored is the diagram at `value`); the page recomputes in the browser
 * and never writes anything back. The writer names which; sua fills the
 * value from the diagram and a sensible range when none is given.
 */
export type NotebookDiagramParam = { key: 'amount' | 'months' | 'count'; label: string; value: number; min: number; max: number; step: number };

const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

/** A diagram in words, a line a part: its text version (alt text, other readers, what a strike names). */
export function answerDiagramLines(d: NotebookAnswerDiagram): string[] {
  if (d.type === 'ladder') return d.rungs.map((r) => `${r.label}: months ${String(r.start)}–${String(r.end)}${r.amount !== undefined ? `, ${money(r.amount)}` : ''}${r.rate ? ` at ${r.rate}` : ''}`);
  if (d.type === 'split') return d.parts.map((p) => `${p.label}: ${money(p.amount)}${p.note ? ` (${p.note})` : ''}`);
  return d.nodes.map((n, i) => `${String(i + 1)}. ${n.label}${n.note ? ` (${n.note})` : ''}`);
}

const monthWord = (m: number) => (m % 12 === 0 ? `${String(m / 12)} yr` : `${String(m)} mo`);

/** The value a diagram has for a what-if key now: the amount it divides, its longest term, its rung count. */
export function diagramParamValue(d: NotebookAnswerDiagram, key: NotebookDiagramParam['key']): number | undefined {
  if (d.type === 'split') return key === 'amount' ? d.total ?? d.parts.reduce((t, p) => t + p.amount, 0) : undefined;
  if (d.type !== 'ladder') return undefined;
  if (key === 'months') return Math.max(...d.rungs.map((r) => r.end));
  if (key === 'count') return d.rungs.length;
  return d.rungs.every((r) => r.amount !== undefined) ? d.rungs.reduce((t, r) => t + (r.amount ?? 0), 0) : undefined;
}

/** A round step for a slider over an amount: 1, 2 or 5 × 10^k, about a fiftieth of the value ($25,000 → $500). */
function amountStep(value: number): number {
  const raw = Math.max(1, value / 50);
  const mag = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
}

/** A what-if's range when the writer gave none: an amount from a fifth to three times, a term from a quarter to twice (at most 30 years), 2 to 8 rungs. */
export function diagramParamRange(key: NotebookDiagramParam['key'], value: number): Pick<NotebookDiagramParam, 'min' | 'max' | 'step'> {
  if (key === 'amount') { const step = amountStep(value); return { min: Math.max(step, Math.round(value / 5 / step) * step), max: Math.round((value * 3) / step) * step, step }; }
  if (key === 'months') return { min: Math.max(1, Math.round(value / 4)), max: Math.min(360, Math.max(value * 2, 12)), step: 1 };
  return { min: 2, max: 8, step: 1 };
}

const PARAM_LABEL: Record<NotebookDiagramParam['key'], string> = { amount: 'Amount', months: 'Longest term', count: 'Rungs' };

/** A what-if's value in words: "$25,000", "5 yr", "5 rungs". */
export function diagramParamWords(key: NotebookDiagramParam['key'], value: number): string {
  if (key === 'amount') return money(value);
  if (key === 'months') return monthWord(value);
  return `${String(value)} rung${value === 1 ? '' : 's'}`;
}

/**
 * The diagram at other values of its what-ifs (`{ amount: 30000 }`), pure:
 * a split re-divides the amount in the parts' own proportions; a ladder
 * scales its rungs' amounts and terms the same way, and a different count
 * of rungs rebuilds it as equal rungs up to the longest term (their labels
 * say the term; a rate can't be known). Whole dollars and whole months; the
 * last part takes the rounding so the whole still adds up. At the written
 * values, the diagram comes back as it was. A flow has nothing to move.
 */
export function recomputeDiagram(d: NotebookAnswerDiagram, values: Partial<Record<NotebookDiagramParam['key'], number>>): NotebookAnswerDiagram {
  const want = (key: NotebookDiagramParam['key']) => {
    const v = values[key];
    const p = d.type !== 'flow' ? d.params?.find((x) => x.key === key) : undefined;
    return p && typeof v === 'number' && Number.isFinite(v) ? Math.max(p.min, Math.min(p.max, v)) : undefined;
  };
  const share = (amounts: number[], total: number): number[] => {
    const sum = amounts.reduce((t, a) => t + a, 0);
    if (!(sum > 0)) return amounts.map(() => Math.round(total / amounts.length));
    const out = amounts.map((a) => Math.round((a / sum) * total));
    out[out.length - 1] += Math.round(total) - out.reduce((t, a) => t + a, 0);
    return out;
  };
  if (d.type === 'split') {
    const amount = want('amount');
    const now = diagramParamValue(d, 'amount') ?? 0;
    if (amount === undefined || amount === now) return d;
    const amounts = share(d.parts.map((p) => p.amount), amount);
    return { ...d, total: amount, parts: d.parts.map((p, i) => ({ ...p, amount: amounts[i] })) };
  }
  if (d.type !== 'ladder') return d;
  const months = want('months') ?? diagramParamValue(d, 'months') ?? 0;
  const count = want('count') ?? d.rungs.length;
  const total = want('amount') ?? diagramParamValue(d, 'amount');
  const longest = diagramParamValue(d, 'months') ?? 0;
  if (months === longest && count === d.rungs.length && total === diagramParamValue(d, 'amount')) return d;
  if (count !== d.rungs.length) {
    const each = total !== undefined ? share(Array.from({ length: count }, () => 1), total) : [];
    const rungs = Array.from({ length: count }, (_, i) => {
      const end = Math.max(i + 1, Math.round((months * (i + 1)) / count));
      return { label: `${monthWord(end)} rung`, start: 0, end, ...(total !== undefined ? { amount: each[i] } : {}) };
    });
    return { ...d, rungs };
  }
  const amounts = total !== undefined ? share(d.rungs.map((r) => r.amount ?? 0), total) : [];
  const scale = longest > 0 ? months / longest : 1;
  return {
    ...d,
    rungs: d.rungs.map((r, i) => {
      const start = Math.round(r.start * scale);
      const end = Math.max(start + 1, Math.round(r.end * scale));
      return { ...r, start, end, ...(total !== undefined ? { amount: amounts[i] } : {}) };
    }),
  };
}

/**
 * A section's key: the one it was given, else one from its title ("A simple
 * rubric for the $25,000" → "a-simple-rubric-for-the-25-000"), so a page
 * drawn around a part finds it again after a rewrite that keeps its title.
 */
export function sectionKey(s: Pick<NotebookAnswerSection, 'title' | 'key'>): string {
  return s.key ?? sectionSlug(s.title);
}

function sectionSlug(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '') || 'part';
}

/** An answer section's steps or rows as lines of text: what a strike names, and what other readers see. */
export function answerSectionLines(s: NotebookAnswerSection): string[] {
  if (s.kind === 'steps') return s.items.map((i) => i.text);
  if (s.kind === 'table') return s.rows.map((r) => r.cells.join(' · '));
  if (s.kind === 'diagram') return answerDiagramLines(s.diagram);
  if (s.kind === 'copy') return [s.label ?? s.body.split('\n')[0].slice(0, 120)];
  return [s.body];
}

/** Asks to be taught or walked through doing something, not a question to answer ("how do I choose…" stays a question). */
const RUNBOOK_ASK = /\b(?:runbook|how-to|primer|tutorial|step[- ]by[- ]step|walk (?:me|us|them|someone|a \w+) through|show (?:me|us|them|someone) how|teach (?:me|us|them|someone|a \w+|my \w+|\w+) (?:how )?to)\b|\bhow (?:do|can|would|should) (?:i|we|you|one) (?:make|build|set up|setup|install|deploy|cook|bake|brew|fix|repair|configure|create|write|file|run|start|launch|publish|ship|plant|grow|clean|replace|change|migrate|upgrade|connect|train)\b/i;

/** Words that ask sua to choose: "recommend one", "which should I buy", "what's the best … for me", "pick one for me". */
const PICK_ASK = /\b(?:recommend(?:ation|ed|s)?|which (?:one |of (?:them|these) )?(?:should|would|do) (?:i|we|you)|what should (?:i|we) (?:buy|get|choose|pick)|(?:pick|choose) (?:one|the best|a winner)\b[^.?!]{0,40}\bfor (?:me|us)|the best (?:one|buy|deal|value)|worth buying|a buy and a runner[- ]up)\b/i;

/**
 * A notebook that asks sua to choose for you: its shortlist gets written up
 * (a write step, shape writeup) and what it's for asks for a recommendation
 * ("recommend one to buy and a runner-up", "which should I get"). Its
 * write-up leads with the pick rather than the lay of the land, and nothing
 * waits on you to decide. A briefing on a subject never is. Pure.
 */
export function asksForPick(nb: Pick<Notebook, 'title' | 'statement' | 'steps' | 'briefOn'> & { asked?: string }): boolean {
  if (nb.briefOn) return false;
  if (!nb.steps?.some((s) => s.kind === 'write' && s.shape === 'writeup')) return false;
  return PICK_ASK.test(`${nb.title}\n${nb.statement}\n${nb.asked ?? ''}`);
}

/** One option a recommendation names: which, why, and what about it isn't confirmed. */
export interface NotebookPickOne { id: string; name: string; why: string; unverified?: string[] }

/**
 * A recommendation (a write-up that picks): what to buy, the runner-up and
 * what to skip, each with a reason; and how sure the FACTS are, rated apart
 * from the recommendation (the answer's own confidence is the
 * recommendation's, capped by what's unconfirmed about the pick).
 */
export interface NotebookPick {
  buy?: NotebookPickOne;
  runnerUp?: NotebookPickOne;
  skip?: NotebookPickOne[];
  facts?: { confidence: 'high' | 'medium' | 'low'; basis?: string };
  /** Why the recommendation's confidence is what it is, when code lowered it. */
  capped?: string;
}

/**
 * A notebook that writes a runbook: it ends with writing the answer, and
 * what it's for asks to be taught or walked through something ("teach me
 * how to make a PB&J", "walk me through filing a 1099"), or its write step
 * is the runbook ("Write the runbook"). A briefing on a subject never is. Pure.
 */
export function asksForRunbook(nb: Pick<Notebook, 'title' | 'statement' | 'steps' | 'briefOn'>): boolean {
  if (nb.briefOn) return false;
  const write = nb.steps?.find((s) => s.kind === 'write' && s.shape === 'answer');
  if (!write) return false;
  return /\b(?:runbook|how-to)\b/i.test(write.title) || RUNBOOK_ASK.test(`${nb.title}\n${nb.statement}`);
}

/**
 * What a part of a runbook is for: the role the writer gave, else worked
 * out (an answer written before roles): steps and things to copy are the
 * method; "what to have ready", "you'll need", "before you start" is ready;
 * a table led by a symptom or problem, or a part about what goes wrong, is
 * trouble; the rest is background. Pure.
 */
export function runbookRole(s: NotebookAnswerSection): NotebookRunbookRole {
  if (s.role) return s.role;
  if (s.kind === 'steps' || s.kind === 'copy') return 'method';
  const t = s.title.toLowerCase().replace(/[‘’]/g, "'");
  if (/\b(have ready|you'?ll need|you need|before you (start|begin)|what to (have|bring|get|gather)|ingredients|prerequisites?|requirements|get ready)\b/.test(t)) return 'ready';
  if (s.kind === 'table' && /^\s*(symptoms?|problems?|issues?|errors?|if|when|what you see|what goes wrong)\b/i.test(s.columns[0] ?? '')) return 'trouble';
  if (/(goes wrong|go wrong|troubleshoot|common (mistakes|errors|problems)|if it (fails|doesn't work)|when it breaks|fixes)/.test(t)) return 'trouble';
  return 'background';
}

/**
 * Where each part to copy goes in a runbook's method: inside the step that
 * names it (`copy`, its key or title), else inside the first step whose how
 * says to paste or copy something, else after the steps (`index` -1). Pure.
 */
export function runbookCopyPlaces(sections: readonly NotebookAnswerSection[]): Array<{ copy: string; steps: string; index: number }> {
  const copies = sections.filter((s) => s.kind === 'copy');
  const steps = sections.filter((s): s is Extract<NotebookAnswerSection, { kind: 'steps' }> => s.kind === 'steps' && runbookRole(s) === 'method');
  if (!copies.length) return [];
  const out: Array<{ copy: string; steps: string; index: number }> = [];
  const taken = new Set<string>();
  const used = new Set<string>();
  const named = (c: NotebookAnswerSection, name: string) => { const n = name.trim().toLowerCase(); return sectionKey(c) === n || c.title.trim().toLowerCase() === n; };
  for (const s of steps) s.items.forEach((it, index) => {
    const c = it.copy ? copies.find((x) => !taken.has(sectionKey(x)) && named(x, it.copy!)) : undefined;
    if (c) { taken.add(sectionKey(c)); used.add(`${sectionKey(s)}#${String(index)}`); out.push({ copy: sectionKey(c), steps: sectionKey(s), index }); }
  });
  const says = /\b(paste|copy)\b|\b(prompt|command|snippet|code|file) (below|here)\b/i;
  for (const c of copies) {
    if (taken.has(sectionKey(c))) continue;
    let place: { steps: string; index: number } | undefined;
    for (const s of steps) {
      const index = s.items.findIndex((it, i) => !it.copy && !used.has(`${sectionKey(s)}#${String(i)}`) && says.test(`${it.how ?? ''} ${it.text}`));
      if (index >= 0) { place = { steps: sectionKey(s), index }; break; }
    }
    if (place) used.add(`${place.steps}#${String(place.index)}`);
    taken.add(sectionKey(c));
    out.push({ copy: sectionKey(c), steps: place?.steps ?? (steps[0] ? sectionKey(steps[0]) : ''), index: place?.index ?? -1 });
  }
  return out;
}

/** A step's time in minutes, as a range: "2 min" [2,2], "5–10 minutes" [5,10], "1 hour" [60,60], "30 seconds" [0.5,0.5]; undefined when it isn't a number ("a few minutes"). Pure. */
export function runbookMinutes(time: string | undefined): [number, number] | undefined {
  const m = /^\s*(?:about |around |~)?(\d+(?:\.\d+)?)(?:\s*(?:-|–|—|to)\s*(\d+(?:\.\d+)?))?\s*(s|sec|secs|seconds?|m|min|mins|minutes?|h|hr|hrs|hours?)\.?\s*$/i.exec(time ?? '');
  if (!m) return undefined;
  const per = /^h/i.test(m[3]) ? 60 : /^s/i.test(m[3]) ? 1 / 60 : 1;
  const lo = Number(m[1]) * per, hi = Number(m[2] ?? m[1]) * per;
  return lo <= hi ? [lo, hi] : [hi, lo];
}

/** A writer's lesson as kept (NotebookRunbookLesson), each list clipped; undefined when it says nothing. Pure. */
export function cleanRunbookLesson(raw: unknown, line: (x: unknown, n: number) => string): NotebookRunbookLesson | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const o = raw as Record<string, unknown>;
  const list = (v: unknown, n: number, max: number) => [...new Set((Array.isArray(v) ? v : []).map((x) => line(x, n)).filter(Boolean))].slice(0, max);
  const goals = list(o.goals, 160, 4), needs = list(o.needs, 120, 10), keyPoints = list(o.keyPoints ?? o.key_points, 200, 4);
  const done = line(o.done, 240), next = line(o.next, 240);
  const selfCheck = (Array.isArray(o.selfCheck ?? o.self_check) ? (o.selfCheck ?? o.self_check) as unknown[] : []).map((x) => {
    const c = (x ?? {}) as Record<string, unknown>;
    const q = line(c.q ?? c.question, 200), a = line(c.a ?? c.answer, 300);
    return q && a ? { q, a } : undefined;
  }).filter((x): x is { q: string; a: string } => !!x).slice(0, 3);
  if (!goals.length && !needs.length && !done && !keyPoints.length && !next && !selfCheck.length) return undefined;
  return { goals, needs, ...(done ? { done } : {}), keyPoints, ...(next ? { next } : {}), selfCheck };
}

/**
 * What to have ready, as items to tick, for an answer with no lesson.needs
 * (one written before ADR-0097): its "ready" part (runbookRole) split into
 * items: its list lines, else its sentences, a sentence of several things
 * ("Have bread, peanut butter, jelly and a plate ready") split on commas and
 * "and". Pure.
 */
export function runbookNeeds(answer: Pick<NotebookAnswer, 'sections' | 'lesson'> | undefined): string[] {
  if (answer?.lesson?.needs.length) return answer.lesson.needs;
  const ready = (answer?.sections ?? []).find((s) => runbookRole(s) === 'ready');
  if (!ready) return [];
  const body = ready.kind === 'text' ? ready.body : ready.kind === 'steps' ? ready.items.map((i) => i.text).join('\n') : '';
  const lines = body.split(/\n+/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean);
  if (lines.length > 1) return lines.slice(0, 10);
  const out: string[] = [];
  for (const sentence of body.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean)) {
    // "Have A, B, C, and D ready." → A, B, C, D; a sentence that isn't a list stays whole.
    const m = /^(?:have|get|you(?:'|’)ll need|you need|gather|bring|set out)\s+(.+?)(?:\s+(?:ready|to hand|nearby|out))?[.!]?$/i.exec(sentence);
    const parts = m ? m[1].split(/\s*,\s*(?:and\s+)?|\s+and\s+/i).map((x) => x.trim()).filter(Boolean) : [];
    if (parts.length > 1) out.push(...parts.map((x) => x.charAt(0).toUpperCase() + x.slice(1)));
    else out.push(sentence.replace(/[.!]$/, ''));
  }
  return [...new Set(out)].slice(0, 10);
}

/** A runbook's steps grouped by phase: consecutive steps with the same phase together, numbered across groups (one unnamed group when none has a phase). Pure. */
export function runbookPhases<T extends Pick<NotebookAnswerStep, 'phase'>>(items: readonly T[]): Array<{ phase?: string; steps: Array<{ item: T; n: number }> }> {
  const out: Array<{ phase?: string; steps: Array<{ item: T; n: number }> }> = [];
  items.forEach((item, i) => {
    const last = out[out.length - 1];
    if (last && (last.phase ?? '') === (item.phase ?? '')) last.steps.push({ item, n: i + 1 });
    else out.push({ ...(item.phase ? { phase: item.phase } : {}), steps: [{ item, n: i + 1 }] });
  });
  return out;
}

/** A runbook's steps' time in all ("about 25 min", "20–35 min", "about 1 hr 10 min", "2 hr to 2 hr 30 min"), when every step says a number; else undefined. Pure. */
export function runbookTotalTime(items: readonly Pick<NotebookAnswerStep, 'time'>[]): string | undefined {
  if (!items.length) return undefined;
  const each = items.map((i) => runbookMinutes(i.time));
  if (each.some((x) => !x)) return undefined;
  const lo = Math.round(each.reduce((n, x) => n + x![0], 0)), hi = Math.round(each.reduce((n, x) => n + x![1], 0));
  const words = (n: number) => (n >= 60 ? `${String(Math.floor(n / 60))} hr${n % 60 ? ` ${String(n % 60)} min` : ''}` : `${String(Math.max(1, n))} min`);
  if (lo === hi) return `about ${words(lo)}`;
  return hi < 120 ? `${String(Math.max(1, lo))}–${String(hi)} min` : `${words(lo)} to ${words(hi)}`;
}

/** One thing in a plan: when, what, and the options (places, things found) it uses, by entry id. */
export interface NotebookPlanItem {
  /** Its day or slot, as the plan groups them ("Day 1", "Sat Oct 31", "Week 2", "Morning"). */
  when: string;
  title: string;
  detail?: string;
  from: string[];
}

/** What a write step wrote when the notebook makes a plan (a trip, a week, a project): the plan in order, what to do first, what's open. */
export interface NotebookPlan {
  /** The plan in a sentence or two (may use **bold**). */
  summary: string;
  items: NotebookPlanItem[];
  /** To book, buy or do before it starts. */
  before: string[];
  open: string[];
  /** The parts it was asked for beside the days, like an answer's: a cost table, how the budget splits, steps to get ready. */
  sections?: NotebookAnswerSection[];
  at: string;
  by: string;
  /** The version a rewrite replaced (its point texts, one level back): what's new and what was dropped. */
  previous?: NotebookWrittenBefore;
  /** Plan items (and section steps and rows) you said are wrong: the writer doesn't plan them again. Newest last. */
  struck?: string[];
}

/** The meeting a notebook prepares for: when, what you want out of it, what you already know. */
export interface NotebookMeeting {
  /** "2026-10-29" or "2026-10-29T14:00" (local time). */
  when?: string;
  /** What you want out of it, in your words. */
  goal?: string;
  /** What you already know, who else is coming. */
  notes?: string;
}

export interface Notebook {
  id: string;
  title: string;
  /** What it's for, in a sentence: "Find a reliable used SUV and decide by Oct 15". */
  statement: string;
  /** The bounds it works within: "under $26,000", "AWD". */
  params: string[];
  /** Done when every one is met. */
  criteria: NotebookCriterion[];
  /** Agent ids that gather for it, in order. */
  pipeline: string[];
  /** What each option records (empty until sua or you set them). */
  fields: NotebookField[];
  /** The steps an option goes through, in order: Found → Applied → Interview → Offer. */
  stages: string[];
  /** When sua last set up its fields and stages (so it's tried once, not on every visit). */
  setupAt?: string;
  /** What to check on an option before deciding ("Still listed", "Clean title"). */
  checks: string[];
  /** Five-field cron for the pipeline, or empty for "only when asked". */
  cadence: string;
  status: NotebookStatus;
  /** Set when it closes with a decision. */
  decision?: string;
  decidedAt?: string;
  /** When the pipeline last ran, and what it added (one line). */
  lastRunAt?: string;
  lastRunNote?: string;
  /** The last cadence slot (cron fire time) its schedule has handled. */
  cadenceFiredAt?: string;
  /** Its conversation with sua (an inbox thread id). */
  conversationId?: string;
  /** Set when archived: hidden from the notebooks list, Home, Today and schedules; kept whole and restorable. */
  archivedAt?: string;
  /** Set when you starred it: listed first, and under Starred. */
  starredAt?: string;
  /**
   * Short labels for a long text fact's values, by field key, so a filter chip
   * reads "Office-of-CFO suite" rather than the sentence each option has
   * (the dashboard's notebook-facets agent groups them).
   */
  facets?: Record<string, NotebookFacet>;
  /** Its topic tags: sua's, and what you added or removed (notebookTags reads them). */
  tags?: NotebookTags;
  /** How its TL;DR picture is drawn, once redrawn (none: the standard picture). */
  tldr?: TldrSpec;
  /** Whether its page, brief and PDF show the TL;DR card: always, never, or (none) only when it adds something the page doesn't say. */
  tldrCard?: 'always' | 'never';
  /** What you asked for, in your own words, as you typed it (links and all); `statement` is the tidied sentence. */
  asked?: string;
  /** The conversation it was asked in (sua's bar, or a follow-up from another answer): its page links back, and that conversation lists it. */
  askedIn?: string;
  /** The experiment whose results its page shows (ADR-0078): the notebook holds the conversation, the experiment the runs. */
  experimentId?: string;
  /** It is a copy an experiment made to run (ADR-0079): which experiment, and which version and run of it. Kept out of lists. */
  experimentRun?: { experimentId: string; label: string };
  /** Who or what it is a briefing on (a subject briefing, ADR-0080). Not `tags.subject` (a guess for matching) or a step's `subject`. */
  briefOn?: NotebookSubject;
  /** A picture you chose for the notebook itself (in its conversation): it leads the page's photo, ahead of its sources' own. The image is kept here (`chosenPhotoId`). */
  photo?: NotebookChosenPhoto;
  /**
   * What it depends on that your request referred to but didn't contain (a
   * profile, a résumé, a spec): each still missing, given (its text), or
   * skipped on purpose. Its steps wait while any is missing (ADR-0077).
   */
  /** The question's parts (ADR-0106): two or three sub-questions it researches separately, each answered in the write-up. None: one question. */
  parts?: NotebookPart[];
  given?: NotebookGiven[];
  /** The work in steps, in order (absent: it just runs its pipeline). */
  steps?: NotebookStep[];
  /** Its page, as an A2UI document (absent: the shortlist; notebook-layout.ts). */
  layout?: NotebookLayout;
  /**
   * Who set its page last: `notebook` (it decided itself, from what it's
   * for), `sua` (a card you approved), `you` (Edit: undo, back to the
   * shortlist), `template`. None: never set. Only a page it decided itself is
   * decided again.
   */
  /**
   * Whose page it is: `notebook` (sua's own pick: decided again after the
   * first step and composed around what's written), `picked` (a ready-made
   * page you picked on Edit: composed around what's written once it is, but
   * never swapped for another kind), `you` (changed to your ask, or undone:
   * left as it is), `template` (from a template), `sua` (set in conversation).
   */
  layoutBy?: string;
  /** Who it's about, when it's about someone (a profile step learns it): the person, their company. */
  about?: NotebookAbout;
  /** How a page reads to a first-time visitor (a read step: sua's site reader), its quotes checked against the page. */
  siteRead?: NotebookSiteRead;
  /** What sua wrote from it (a write step): for a meeting, the talking points. */
  briefing?: NotebookBriefing;
  /** The answer a write step wrote (a notebook that answers a question). */
  answer?: NotebookAnswer;
  /** The plan a write step wrote (a notebook that makes a plan). */
  plan?: NotebookPlan;
  /** The meeting it prepares for (a meeting notebook). */
  meeting?: NotebookMeeting;
  createdAt: string;
  updatedAt: string;
}

/** One field's short labels: each value (as shown) → its label; `failedAt` when grouping last failed. */
export interface NotebookFacet { labels: Record<string, string>; at: string; failedAt?: string }

/**
 * A notebook's topic tags ("used cars", "fundraising"), so the list can be
 * filtered and a new ask matched to a notebook you already have. `auto` is
 * sua's (the dashboard's notebook-tagger agent), `added` and `removed` are
 * yours and win over them. `subject` is who or what it's about, in its own
 * words (the part that would change next time). `key` is what it was tagged
 * from (notebookTagKey): a notebook whose title, goal or limits changed is
 * tagged again. `failedAt`: tagging last failed, so it waits before retrying.
 */
export interface NotebookTags { auto: string[]; added: string[]; removed: string[]; subject?: string; key?: string; at?: string; failedAt?: string }

/** Tags sua gives a notebook, at most. */
export const MAX_AUTO_TAGS = 4;
/** Tags of your own on a notebook, at most. */
export const MAX_USER_TAGS = 12;
const MAX_TAG_CHARS = 24;
const TAG_RETRY_MS = 24 * 60 * 60 * 1000;

/** A tag as it's kept: lower case, letters, digits, spaces and hyphens, 1 to 3 words, at most 24 characters. Anything else: ''. */
export function cleanTag(v: unknown): string {
  if (typeof v !== 'string') return '';
  const t = v.toLowerCase().replace(/[^\p{L}\p{N} -]+/gu, ' ').replace(/\s+/g, ' ').trim().replace(/^-+|-+$/g, '').trim();
  return t && t.length <= MAX_TAG_CHARS && t.split(' ').length <= 3 ? t : '';
}

/** A notebook's tags as shown: sua's without the ones you removed, then yours. */
export function notebookTags(nb: Pick<Notebook, 'tags'>): string[] {
  const t = nb.tags;
  if (!t) return [];
  const removed = new Set(t.removed);
  return [...new Set([...t.auto.filter((x) => !removed.has(x)), ...t.added])];
}

/** What a notebook's tags are made from: its title, goal and limits. A change to these means tagging again. */
export function notebookTagKey(nb: Pick<Notebook, 'title' | 'statement' | 'params'>): string {
  return createHash('sha1').update([nb.title, nb.statement, ...nb.params].join('\n')).digest('hex').slice(0, 16);
}

/** Whether sua should tag it (again): never tagged, or changed since; not while a failed try is waiting. */
export function tagsStale(nb: Pick<Notebook, 'title' | 'statement' | 'params' | 'tags'>, now = Date.now()): boolean {
  const t = nb.tags;
  if (t?.failedAt && now - Date.parse(t.failedAt) < TAG_RETRY_MS) return false;
  return !t?.at || t.key !== notebookTagKey(nb);
}

function cleanTags(v: unknown): NotebookTags | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  const list = (x: unknown) => [...new Set((Array.isArray(x) ? x : []).map(cleanTag).filter(Boolean))];
  const text = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim() : undefined);
  const subject = text(o.subject), key = text(o.key), at = text(o.at), failedAt = text(o.failedAt);
  return { auto: list(o.auto), added: list(o.added), removed: list(o.removed), ...(subject ? { subject } : {}), ...(key ? { key } : {}), ...(at ? { at } : {}), ...(failedAt ? { failedAt } : {}) };
}

/**
 * A step of the work a notebook does, in order (not an option's stage):
 * find options, source their facts, check them, decide. Each has a goal the
 * notebook can check without a model (stepProgress), and the agent that
 * works toward it; it's given the job in its inputs, never edited for it.
 */
/**
 * profile: learn about who the notebook is about (a person, their company), not its options.
 * read: read a web page the way a first-time visitor does (sua's site reader): how it reads, every quote checked.
 */
export type NotebookStepKind = 'profile' | 'read' | 'find' | 'source' | 'check' | 'narrow' | 'decide' | 'write';
export const NOTEBOOK_STEP_KINDS: readonly NotebookStepKind[] = ['profile', 'read', 'find', 'source', 'check', 'narrow', 'decide', 'write'];
/** todo → running → met (waits for Continue) → done; stuck when it ran out of tries short of its goal. */
export type NotebookStepStatus = 'todo' | 'running' | 'met' | 'stuck' | 'done';
export interface NotebookStep {
  id: string;
  /** "Find 10 companies". */
  title: string;
  kind: NotebookStepKind;
  /** The agent that works on it (a check step without one uses sua's checker). */
  agentId?: string;
  /** find: options wanted in the running; decide: how many make the final set. */
  target?: number;
  /**
   * source: the facts it looks up (field keys), so a step whose agent finds
   * revenue, employees and founding year isn't held up by facts it never
   * looks for. None: every fact the notebook tracks.
   */
  facts?: string[];
  /** source / check: only the best `top` options in the running count (and get worked on). None: all of them. */
  top?: number;
  /** profile: who to learn about ("Dana Reyes", "Acme Robotics"). None: from what the notebook is for. */
  subject?: string;
  /** read: the page to read (an address). None: the page the question named. */
  page?: string;
  /**
   * write: what it writes. "answer": the answer to the question the notebook
   * is for; "plan": a plan in order (a trip, a week); "writeup": a shortlist
   * written up (the lay of the land, its groups, the top three and why, what
   * to do next; kept as `answer`, ADR-0069); else talking points for a meeting.
   */
  shape?: 'answer' | 'plan' | 'writeup';
  status: NotebookStepStatus;
  /** Runs toward its goal so far. */
  tries: number;
  /** One line on how it went ("8 of 10 companies"). */
  note?: string;
  /**
   * stuck because a run got it no closer: its agent may not be able to do
   * the rest, so Move on is offered first (else it ran out of tries while
   * still getting closer, and Try again is).
   */
  stalled?: boolean;
  /** done because you moved on from it short of its goal, keeping what it found. */
  movedOn?: boolean;
  /**
   * Why it came out short, in plain words ("Searched Craigslist and OfferUp:
   * neither had a new match"): set when it stops stuck, kept when you move
   * on, gone when it runs again.
   */
  why?: string;
  /**
   * Not started yet because it can't start by itself ("This step needs an
   * agent", the budget is spent): set when sua tries to go on to it and
   * can't, gone when it starts. An answer with one is waiting on you.
   */
  blocked?: string;
  doneAt?: string;
}
export const MAX_STEPS = 6;
const STEP_STATUSES: readonly NotebookStepStatus[] = ['todo', 'running', 'met', 'stuck', 'done'];

export interface NotebookEntry {
  id: string;
  notebookId: string;
  kind: NotebookEntryKind;
  title: string;
  body: string;
  /** `you`, or `agent:<id>` / `run:<id>`. */
  by: string;
  /** The run it came from, when an agent added it. */
  runId?: string;
  /** An option's facts, by field key. */
  data?: Record<string, NotebookFieldValue>;
  /** Where a fact came from and whether it's an estimate, by field key (facts given as {value, source, estimate}). */
  factMeta?: Record<string, NotebookFactMeta>;
  /** What makes an option the same one next time (a listing address, a VIN). */
  fingerprint?: string;
  /** Evidence from a page: who publishes it, what kind of source it is, and whether it's a subject's own (ADR-0081). */
  origin?: NotebookSourceOrigin;
  /** Evidence whose quote the check step looked for on its page: found, missing, unread or no-quote, and when (ADR-0082). */
  trace?: NotebookSourceTrace;
  /** The last run that found it again (first seen is `createdAt`). */
  lastSeenAt?: string;
  /** An option's stage (one of the notebook's stages) and when it got there. */
  stage?: string;
  stageAt?: string;
  /** Set when it's out: why, when, by whom, and at which stage. It stays in the notebook. */
  ruledOut?: { reason: string; at: string; by: string; stage?: string; gone?: boolean };
  /** The notebook's checks ticked for this option. */
  checked?: string[];
  /** Checks it failed that didn't rule it out (it's chosen, so that's your call), with why: check → reason. */
  failedChecks?: Record<string, string>;
  /** When it was picked in the notebook's decision. */
  chosenAt?: string;
  /** When sua recommended it for the decision (its latest picks). */
  suggestedAt?: string;
  createdAt: string;
}

/** An option an agent found: new, or one the notebook already has, seen again. */
export interface NewOption {
  title: string;
  body?: string;
  data?: Record<string, unknown>;
  fingerprint?: string;
  by: string;
  runId?: string;
  /** Facts come from an agent's own code (a directly filed block): a "checked" quote is believed. */
  trustedFacts?: boolean;
}

/**
 * Who or what a notebook is a briefing on, when the ask was to learn about
 * one named thing ("Tell me about Acme", "what is roadschooling"): its
 * name as you wrote it, what kind of thing it is, and its own site when you
 * gave one. Its steps stay on it: searches are about it, its site is its
 * site, and what's written is a briefing on it (ADR-0080).
 */
export interface NotebookSubject {
  name: string;
  /** A named organization or person is also looked up (a profile step); a product or a topic isn't. */
  kind: 'organization' | 'person' | 'product' | 'topic';
  /** Its own site (http/https), as you gave it. */
  site?: string;
}

export const NOTEBOOK_SUBJECT_KINDS: ReadonlyArray<NotebookSubject['kind']> = ['organization', 'person', 'product', 'topic'];

/** A stored or drafted subject, cleaned; undefined when it names nothing. Pure. */
export function cleanSubject(raw: unknown): NotebookSubject | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === 'string' ? r.name.replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  if (!name) return undefined;
  const kind = NOTEBOOK_SUBJECT_KINDS.find((k) => k === r.kind) ?? 'topic';
  const site = typeof r.site === 'string' && /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(r.site.trim()) ? r.site.trim().slice(0, 300) : '';
  return { name, kind, ...(site ? { site } : {}) };
}

/** The host of its own site, without www ("acme.example"); undefined when it has none. Pure. */
export function subjectHost(subject: Pick<NotebookSubject, 'site'> | undefined): string | undefined {
  if (!subject?.site) return undefined;
  try { return new URL(subject.site).hostname.replace(/^www\./, '').toLowerCase(); } catch { return undefined; }
}

/** Something a notebook depends on that has to come from you. */
/** One part of a question (ADR-0106): a sub-question researched on its own, and where to look for it. */
export interface NotebookPart { id: string; question: string; where?: string }

/** The most parts a question is split into: more is a different question. */
export const NOTEBOOK_PARTS_MAX = 3;

/**
 * A question's parts as given (ADR-0106): two or three sub-questions, each a
 * short question with where to look. One part isn't a split (the question
 * is its own part), so it's none; past three, the rest go; ids are p1… in
 * order. Pure.
 */
/** What a first screen tells a stranger, on a desktop or a phone (a read step). */
export interface SiteFirstScreen {
  /** What the product is, who it's for and what to do next, as the first screen says. */
  is: string;
  for: string;
  do: string;
  /** What a stranger would say after five seconds, in a stranger's words. */
  repeatBack: string;
  /** Whether that's what the page means to say. */
  matches: boolean;
}

/** One note on a page: its own words (checked against the page), where, and how that part does. */
export interface SiteObservation {
  quote: string;
  section?: string;
  viewport?: 'desktop' | 'phone';
  /** What that part of the page is trying to do. */
  job?: string;
  verdict: 'works' | 'weak' | 'broken';
  /** Something seen on the page, or an opinion about it. */
  kind: 'observation' | 'opinion';
  why: string;
}

/**
 * How a page reads to a first-time visitor (a read step, sua's site reader;
 * docs/notebooks.md "Site reader"). Every quote in it was found on the page
 * word for word; the ones that weren't are counted in `quotes`, not kept.
 */
export interface NotebookSiteRead {
  url: string;
  /** When it was read. */
  at: string;
  runId?: string;
  /** Who the page is for and what it must get them to do: `given` when its owner said so, else assumed. */
  buyer?: { who: string; given: boolean };
  goal?: { what: string; given: boolean };
  firstScreen: { desktop?: SiteFirstScreen; phone?: SiteFirstScreen };
  works: Array<{ quote: string; why: string }>;
  observations: SiteObservation[];
  cta?: { quote?: string; competing?: number; after?: string; fits?: boolean; why?: string };
  /** A claim, the words that prove it, and where: `on` is the linked page they're on, when not this one (ADR-0109). */
  proof: Array<{ claim: string; proof?: string; on?: string; wouldLand?: string }>;
  /** An objection and the words that answer it; `on` is the linked page they're on, when not this one. */
  objections: Array<{ objection: string; answer?: string; on?: string }>;
  jargon: Array<{ quote: string; explained: boolean }>;
  /** Whether this page has pricing and social proof; `foundOn` is the linked page that does, when this one doesn't. */
  has: { pricing?: boolean; socialProof?: boolean; foundOn?: { pricing?: string; socialProof?: string } };
  /** The pages it links to that the read glanced at beside it, as text, one level deep (ADR-0109). */
  linked?: Array<{ url: string; label: string; kind?: string }>;
  /** What it couldn't see or read (a banner, a section that didn't load). */
  couldntSee: string[];
  /** Quotes checked against the page, how many were dropped, and a few of them. */
  quotes: { checked: number; dropped: number; examples: string[] };
  /** What got in the way of reading it (a cookie banner noted, a wall). */
  notes: string[];
}

/** A site read as kept: the site reader's JSON (or one kept before) made safe; none without a page and a note. Pure. */
export function cleanSiteRead(raw: unknown): NotebookSiteRead | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});
  const str = (v: unknown, n = 600): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const list = (v: unknown, n: number): Array<Record<string, unknown>> => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object').slice(0, n) as Array<Record<string, unknown>> : []);
  const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : undefined);
  const url = str(r.url, 500);
  if (!/^https?:\/\//i.test(url)) return undefined;
  const screen = (v: unknown): SiteFirstScreen | undefined => {
    const x = obj(v);
    const out = { is: str(x.is), for: str(x.for), do: str(x.do), repeatBack: str(x.repeatBack ?? x.repeat_back), matches: x.matches === true };
    return out.is || out.repeatBack ? out : undefined;
  };
  const five = obj(r.firstScreen ?? r.five_second);
  const desktop = screen(five.desktop);
  const phone = screen(five.phone);
  const observations: SiteObservation[] = list(r.observations, 10).map((o) => ({
    quote: str(o.quote),
    ...(str(o.section, 200) ? { section: str(o.section, 200) } : {}),
    ...(o.viewport === 'desktop' || o.viewport === 'phone' ? { viewport: o.viewport } : {}),
    ...(str(o.job, 300) ? { job: str(o.job, 300) } : {}),
    verdict: o.verdict === 'works' || o.verdict === 'broken' ? o.verdict : 'weak',
    kind: o.kind === 'opinion' ? 'opinion' : 'observation',
    why: str(o.why),
  } as SiteObservation)).filter((o) => o.quote);
  if (!observations.length) return undefined;
  const buyer = obj(r.buyer);
  const goal = obj(r.goal);
  const cta = obj(r.cta);
  const has = obj(r.has);
  const q = obj(r.quotes);
  const at = str(r.at, 40);
  // The pages it glanced at beside this one; a "where" is kept only when it's one of them.
  const linked = list(r.linked, 5).map((l) => ({ url: str(l.url, 500), label: str(l.label, 80), ...(str(l.kind, 40) ? { kind: str(l.kind, 40) } : {}) })).filter((l) => /^https?:\/\//i.test(l.url));
  const linkedOn = (v: unknown): string | undefined => { const u = str(v, 500); return u && linked.some((l) => l.url === u) ? u : undefined; };
  const fo = obj(has.foundOn ?? has.found_on);
  const foundOn = { ...(has.pricing !== true && linkedOn(fo.pricing) ? { pricing: linkedOn(fo.pricing) } : {}), ...((has.socialProof ?? has.social_proof) !== true && linkedOn(fo.socialProof ?? fo.social_proof) ? { socialProof: linkedOn(fo.socialProof ?? fo.social_proof) } : {}) };
  return {
    url,
    at: at || new Date().toISOString(),
    ...(str(r.runId, 80) ? { runId: str(r.runId, 80) } : {}),
    ...(str(buyer.who) ? { buyer: { who: str(buyer.who), given: buyer.given === true } } : {}),
    ...(str(goal.what) ? { goal: { what: str(goal.what), given: goal.given === true } } : {}),
    firstScreen: { ...(desktop ? { desktop } : {}), ...(phone ? { phone } : {}) },
    works: list(r.works, 3).map((w) => ({ quote: str(w.quote), why: str(w.why) })).filter((w) => w.quote),
    observations,
    ...(Object.keys(cta).length ? { cta: {
      ...(str(cta.quote) ? { quote: str(cta.quote) } : {}),
      ...(num(cta.competing) !== undefined ? { competing: num(cta.competing) } : {}),
      ...(str(cta.after) ? { after: str(cta.after) } : {}),
      ...(typeof cta.fits === 'boolean' ? { fits: cta.fits } : {}),
      ...(str(cta.why) ? { why: str(cta.why) } : {}),
    } } : {}),
    proof: list(r.proof, 6).map((p) => ({ claim: str(p.claim), ...(str(p.proof) ? { proof: str(p.proof) } : {}), ...(str(p.proof) && linkedOn(p.on) ? { on: linkedOn(p.on) } : {}), ...(str(p.wouldLand ?? p.would_land) ? { wouldLand: str(p.wouldLand ?? p.would_land) } : {}) })).filter((p) => p.claim),
    objections: list(r.objections, 3).map((o) => ({ objection: str(o.objection), ...(str(o.answer) ? { answer: str(o.answer) } : {}), ...(str(o.answer) && linkedOn(o.on) ? { on: linkedOn(o.on) } : {}) })).filter((o) => o.objection),
    jargon: list(r.jargon, 12).map((j) => ({ quote: str(j.quote, 120), explained: j.explained === true })).filter((j) => j.quote),
    has: { ...(typeof has.pricing === 'boolean' ? { pricing: has.pricing } : {}), ...(typeof (has.socialProof ?? has.social_proof) === 'boolean' ? { socialProof: (has.socialProof ?? has.social_proof) as boolean } : {}),
      ...(Object.keys(foundOn).length ? { foundOn } : {}) },
    ...(linked.length ? { linked } : {}),
    couldntSee: (Array.isArray(r.couldntSee ?? r.couldnt_see) ? (r.couldntSee ?? r.couldnt_see) as unknown[] : []).map((x) => str(x)).filter(Boolean).slice(0, 10),
    quotes: { checked: num(q.checked) ?? 0, dropped: num(q.dropped) ?? 0, examples: (Array.isArray(q.examples) ? q.examples : []).map((x) => str(x, 120)).filter(Boolean).slice(0, 3) },
    notes: (Array.isArray(r.notes) ? r.notes : []).map((x) => str(x, 300)).filter(Boolean).slice(0, 8),
  };
}

export function cleanParts(raw: unknown): NotebookPart[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const parts = raw.map((x) => (typeof x === 'string' ? { question: x } : (x ?? {})) as Record<string, unknown>).map((x) => {
    const question = typeof x.question === 'string' ? x.question.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
    const where = typeof x.where === 'string' ? x.where.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
    return { question, where };
  }).filter((p) => { const k = p.question.toLowerCase(); if (!p.question || seen.has(k)) return false; seen.add(k); return true; }).slice(0, NOTEBOOK_PARTS_MAX);
  if (parts.length < 2) return [];
  return parts.map((p, i) => ({ id: `p${String(i + 1)}`, question: p.question, ...(p.where ? { where: p.where } : {}) }));
}

export interface NotebookGiven {
  key: string;
  /** What it is, as a short noun phrase ("your LinkedIn profile"). */
  label: string;
  /** The link you gave for it, when there was one (sua couldn't read it). */
  link?: string;
  /** Its text, once given. */
  text?: string;
  /** missing: its steps wait for it. given: steps receive `text`. skipped: you chose to go on without it, and steps are told it wasn't given. */
  state: 'missing' | 'given' | 'skipped';
  /** Why it's needed or couldn't be read, in one sentence. */
  why?: string;
  /** Wanted, not needed: its steps don't wait for it, and aren't told it's missing. */
  optional?: boolean;
  /** An answer in a few words (who a page is for), not a paste: kept as said, never read into a short form. */
  short?: boolean;
  /** The paste was longer than a notebook keeps: its end is missing. */
  cut?: boolean;
  /** What sua read from `text`: the short form steps receive in its place. */
  read?: NotebookGivenRead;
  at: string;
}

/** One thing sua read from what you pasted. `quote` is where the paste says it; `byYou` marks one you wrote or corrected. */
export interface NotebookGivenFact { label: string; value: string; quote?: string; byYou?: boolean }

/** A given thing as sua read it: a summary and its facts. */
export interface NotebookGivenRead { summary: string; facts: NotebookGivenFact[]; at: string }

/** The most of a given thing's text a notebook keeps (steps get sua's reading of it, not all of this). */
export const NOTEBOOK_GIVEN_MAX = 40000;
/** The most facts a reading keeps. */
export const NOTEBOOK_GIVEN_FACTS_MAX = 30;

const oneLine = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

/** A file's text attached to a message in a conversation. `notebookId`: the notebook it was filed on. */
export interface NotebookAttachment { id: string; label: string; text: string; threadId?: string; notebookId?: string; createdAt: string }

const attachmentRow = (r: Record<string, unknown>): NotebookAttachment => ({
  id: String(r.id), label: String(r.label), text: String(r.text), createdAt: String(r.created_at),
  ...(typeof r.thread_id === 'string' && r.thread_id ? { threadId: r.thread_id } : {}),
  ...(typeof r.notebook_id === 'string' && r.notebook_id ? { notebookId: r.notebook_id } : {}),
});

/** A stored or model-made reading, cleaned: a summary and up to 30 facts with a label and a value. Undefined when it says nothing. */
export function cleanGivenRead(raw: unknown, now = new Date().toISOString()): NotebookGivenRead | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const facts: NotebookGivenFact[] = [];
  for (const f of Array.isArray(r.facts) ? (r.facts as Array<Record<string, unknown>>) : []) {
    if (!f || typeof f !== 'object') continue;
    const label = oneLine(f.label, 60).replace(/:+$/, '');
    const value = oneLine(f.value, 300);
    if (!label || !value) continue;
    const quote = oneLine(f.quote, 300);
    facts.push({ label, value, ...(quote ? { quote } : {}), ...(f.byYou === true ? { byYou: true } : {}) });
    if (facts.length >= NOTEBOOK_GIVEN_FACTS_MAX) break;
  }
  const summary = oneLine(r.summary, 400);
  if (!summary && !facts.length) return undefined;
  return { summary, facts, at: typeof r.at === 'string' ? r.at : now };
}

const givenKey = (label: string) => label.toLowerCase().replace(/\b(your|my|the|their|a|an)\b/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'it';

/** The most things a notebook keeps that you gave it. */
export const NOTEBOOK_GIVEN_ITEMS_MAX = 8;

/** A stored or drafted `given` list, cleaned: at most 8, each with a label, one per key. */
export function cleanGiven(raw: unknown, now = new Date().toISOString()): NotebookGiven[] {
  if (!Array.isArray(raw)) return [];
  const out: NotebookGiven[] = [];
  for (const x of raw as Array<Record<string, unknown>>) {
    if (!x || typeof x !== 'object' || typeof x.label !== 'string') continue;
    const label = x.label.replace(/\s+/g, ' ').trim().replace(/[.]+$/, '').slice(0, 80);
    if (!label) continue;
    const key = typeof x.key === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(x.key) ? x.key : givenKey(label);
    if (out.some((g) => g.key === key)) continue;
    const text = typeof x.text === 'string' ? x.text.trim().slice(0, NOTEBOOK_GIVEN_MAX) : '';
    const link = typeof x.link === 'string' && /^https?:\/\/\S+$/i.test(x.link.trim()) ? x.link.trim().slice(0, 500) : '';
    const why = typeof x.why === 'string' ? x.why.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
    const state = x.state === 'skipped' ? 'skipped' : text ? 'given' : 'missing';
    const has = Boolean(text) && state === 'given';
    const cut = has && (x.cut === true || (x.text as string).trim().length > NOTEBOOK_GIVEN_MAX);
    const read = has ? cleanGivenRead(x.read, now) : undefined;
    out.push({ key, label, ...(link ? { link } : {}), ...(has ? { text } : {}), state, ...(why ? { why } : {}), ...(x.optional === true ? { optional: true } : {}), ...(x.short === true ? { short: true } : {}), ...(cut ? { cut: true } : {}), ...(read ? { read } : {}), at: typeof x.at === 'string' ? x.at : now });
    if (out.length >= NOTEBOOK_GIVEN_ITEMS_MAX) break;
  }
  return out;
}

/** What a notebook is still waiting on from you (not what it would only like to have). */
export function givenMissing(nb: Pick<Notebook, 'given'>): NotebookGiven[] {
  return (nb.given ?? []).filter((g) => g.state === 'missing' && !g.optional);
}

/** What its steps are told about: everything but a wanted thing you haven't added (that one is simply not there). */
export function givenForSteps(nb: Pick<Notebook, 'given'>): NotebookGiven[] {
  return (nb.given ?? []).filter((g) => !(g.optional && g.state !== 'given'));
}

/**
 * What you gave it (or sua read again, or you corrected) after `at`: what a
 * step that last ran then hasn't worked from. Pure.
 */
export function givenNewSince(nb: Pick<Notebook, 'given'>, at: string): NotebookGiven[] {
  return (nb.given ?? []).filter((g) => g.state === 'given' && (g.at > at || (g.read?.at ?? '') > at));
}

/** Why a notebook's steps can't start yet: what it's waiting on from you. Undefined when nothing. */
export function givenWaitingReason(nb: Pick<Notebook, 'given'>): string | undefined {
  const w = givenMissing(nb).map((g) => g.label);
  if (!w.length) return undefined;
  const list = w.length === 1 ? w[0] : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`;
  return `It's waiting on ${list}. Paste ${w.length === 1 ? 'it' : 'them'} at the top of the notebook's page, or choose Go on without it.`;
}

/**
 * One given thing as a step receives it. With a reading: sua's summary and
 * facts (the short form, so the whole of a long paste counts, not its first
 * pages). Without one: the text as pasted, up to `max`. `text` is the
 * wording for a prompt; `facts` the same as lines, for JSON inputs.
 */
export function givenForStep(g: NotebookGiven, max = 8000): { given: boolean; text: string; lines?: string[] } {
  if (g.state !== 'given' || !g.text) {
    return { given: false, text: `NOT given: ${g.label}. They chose to go on without it: work from the rest, don't ask for it, never assume it, look it up or fill it in, and never say anything matches it.` };
  }
  if (g.read && (g.read.facts.length || g.read.summary)) {
    const lines = [...(g.read.summary ? [g.read.summary] : []), ...g.read.facts.map((f) => `${f.label}: ${f.value}${f.byYou ? ' (they wrote this themselves)' : ''}`)];
    return { given: true, lines, text: `What they gave you, ${g.label}, as read from what they pasted (this is all you know of it; use nothing else for it):\n"""\n${lines.join('\n')}\n"""` };
  }
  return { given: true, text: `What they gave you, ${g.label} (this is all you know of it; use nothing else for it):\n"""\n${g.text.length > max ? `${g.text.slice(0, max)}\n[cut short]` : g.text}\n"""` };
}

/**
 * What you gave a notebook, as its agents read it: each given thing (sua's
 * reading of it, or its text when it has none), and each thing you went on
 * without as NOT given, so no step fills it in. Empty when the notebook
 * depends on nothing of yours. `max` is the most pasted text per thing.
 */
export function givenBrief(nb: Pick<Notebook, 'given'>, max = 8000): string {
  return givenForSteps(nb).map((g) => givenForStep(g, max).text).join('\n');
}

export interface NewNotebook {
  title: string;
  statement?: string;
  params?: string[];
  criteria?: string[];
  pipeline?: string[];
  cadence?: string;
  /** What you asked for, as you typed it. */
  asked?: string;
  /** What it depends on from you (cleanGiven). */
  given?: unknown;
  /** The question's parts (ADR-0106), as the drafter gave them (cleanParts). */
  parts?: unknown;
  /** Who or what it is a briefing on (cleanSubject). */
  briefOn?: unknown;
}

const ID_RE = /^[a-z0-9][a-z0-9-]{0,59}$/;
/** sua's site reader: a step naming it is a read step (cleanSteps). */
const SITE_READER_AGENT = 'site-reader';

/** The tables that hold a notebook's own rows, by `notebook_id` (exportRows / importRows). */
export const NOTEBOOK_ROW_TABLES = ['notebook_entries', 'notebook_sightings', 'notebook_searches', 'notebook_passes', 'notebook_photos', 'notebook_about_photos', 'notebook_attachments'] as const;

/** A notebook's raw rows, per table. */
export type NotebookRows = Partial<Record<'notebooks' | typeof NOTEBOOK_ROW_TABLES[number], Array<Record<string, unknown>>>>;

/** "Buy a used car" → "buy-a-used-car" (unique-ified by the store). */
export function notebookSlug(title: string): string {
  const s = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return s || 'notebook';
}

const clean = (list: readonly string[] | undefined, max = 20) =>
  (list ?? []).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, max);

/** A new notebook being drafted, as stored. */
export interface NotebookDraftRecord { id: string; status: string; text: string; draft?: unknown; error?: string; createdAt: string; updatedAt: string }

function draftRecord(r: Record<string, unknown>): NotebookDraftRecord {
  let draft: unknown;
  try { draft = r.draft_json ? JSON.parse(String(r.draft_json)) : undefined; } catch { draft = undefined; }
  return {
    id: String(r.id), status: String(r.status), text: String(r.text),
    ...(draft !== undefined ? { draft } : {}), ...(r.error ? { error: String(r.error) } : {}),
    createdAt: String(r.created_at), updatedAt: String(r.updated_at),
  };
}

/**
 * A notebook's setup, kept to start new ones like it (a "job search"
 * template): what it's for, its limits, its done-whens, the facts it notes,
 * its checks and stages, its steps (with their agents), its schedule and
 * pipeline. Never its options, notes, decision or history: every notebook
 * made from it starts empty.
 */
export interface NotebookTemplateSetup {
  statement: string;
  params: string[];
  /** The done-whens' texts (all start unmet). */
  criteria: string[];
  fields: NotebookField[];
  checks: string[];
  stages: string[];
  /** Fresh: to do, no tries, no notes. */
  steps: NotebookStep[];
  cadence: string;
  pipeline: string[];
  /** Its page's layout, when it isn't the default. */
  layout?: NotebookLayout;
  /**
   * What changes each time ("Who you're meeting"): its texts say
   * `{subject}` where it goes, and starting one fills it in (fillSubject).
   */
  subject?: NotebookTemplateSubject;
  /**
   * What a notebook from it asks you for (a profile saved as a PDF, a
   * résumé): each becomes a box on the new notebook. Labels only, never
   * what was given; `{subject}` in a label is filled in too.
   */
  asks?: NotebookTemplateAsk[];
}

/** Something a template's notebooks ask you for. `optional`: wanted, never waited for. */
export interface NotebookTemplateAsk { label: string; why?: string; optional?: boolean }

/** The most things a template asks for. */
export const TEMPLATE_ASKS_MAX = 4;

/** A template's asks, cleaned: a label each (one per name, any case), at most 4. */
export function cleanTemplateAsks(raw: unknown): NotebookTemplateAsk[] {
  if (!Array.isArray(raw)) return [];
  const out: NotebookTemplateAsk[] = [];
  for (const x of raw as Array<Record<string, unknown>>) {
    if (!x || typeof x !== 'object' || typeof x.label !== 'string') continue;
    const label = x.label.replace(/\s+/g, ' ').trim().replace(/[.]+$/, '').slice(0, 80);
    if (!label || out.some((a) => a.label.toLowerCase() === label.toLowerCase())) continue;
    const why = typeof x.why === 'string' ? x.why.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
    out.push({ label, ...(why ? { why } : {}), ...(x.optional === true ? { optional: true } : {}) });
    if (out.length >= TEMPLATE_ASKS_MAX) break;
  }
  return out;
}

/** Why a notebook waits for something its template needs, when the template gives no reason of its own. */
export const TEMPLATE_ASK_WHY = 'Its template asks for this before anything runs.';

/** A template's asks as a new notebook's `given` (each still to be added), with this time's subject in the labels. */
export function givenFromAsks(asks: readonly NotebookTemplateAsk[] | undefined, subject = ''): Array<{ label: string; why?: string; optional?: boolean }> {
  return cleanTemplateAsks(asks).map((a) => ({ ...a, label: fillSubject(a.label, subject), ...(a.optional || a.why ? {} : { why: TEMPLATE_ASK_WHY }) }));
}

export interface NotebookTemplateSubject {
  /** The question it answers, as a label ("Who you're meeting (a person or company)"). */
  label: string;
  /** What it was in the notebook it was saved from ("Dana Reyes"). */
  example: string;
}

/** Where a template's subject goes in its texts. */
export const TEMPLATE_SUBJECT = '{subject}';

/** What you changed before saving a template (Save as a template's page). */
export interface NotebookTemplateEdits {
  statement?: string;
  params?: readonly string[];
  criteria?: readonly string[];
  checks?: readonly string[];
  /** Step titles, by step id. */
  stepTitles?: Readonly<Record<string, string>>;
  /** What each option notes, relabelled, by field key. */
  fieldLabels?: Readonly<Record<string, string>>;
  subject?: NotebookTemplateSubject;
  /** What it asks for; none given keeps what the notebook was given, as asks. */
  asks?: readonly NotebookTemplateAsk[];
}

export interface NotebookTemplate {
  /** A slug of its name: saving the same name again replaces it. */
  id: string;
  name: string;
  /** What it sets up, in a line ("8 fields · 4 steps · 5 checks"). */
  description: string;
  setup: NotebookTemplateSetup;
  /** The notebook it was saved from. */
  fromNotebook?: string;
  uses: number;
  createdAt: string;
  updatedAt: string;
  usedAt?: string;
  /** Archived: kept, but not offered (New notebook, sua). */
  archivedAt?: string;
}

/**
 * A runbook is written as an answer (its steps with how, what you'll see and
 * if not), never as a plan of days: on a Runbook page, a write step that
 * writes a plan writes the answer.
 */
export function runbookWrites<T extends { kind: string; shape?: string }>(layout: { preset?: string } | undefined, step: T): T {
  return layout?.preset === 'runbook' && step.kind === 'write' && step.shape === 'plan' ? { ...step, shape: 'answer' } : step;
}

/** A notebook's setup as a template keeps it (see NotebookTemplateSetup). */
export function templateFromNotebook(nb: Notebook): NotebookTemplateSetup {
  return {
    statement: nb.statement,
    params: [...nb.params],
    criteria: nb.criteria.map((c) => c.text),
    fields: cleanFields(nb.fields),
    checks: [...nb.checks],
    stages: [...nb.stages],
    steps: cleanSteps((nb.steps ?? []).map(({ id, title, kind, agentId, target, facts, top, shape, subject }) => ({ id, title, kind, agentId, target, facts, top, shape, subject, status: 'todo', tries: 0 }))),
    cadence: nb.cadence,
    pipeline: [...nb.pipeline],
    ...(nb.layout ? { layout: nb.layout } : {}),
    // What it was given becomes what the next one asks for: the label and why, never the text.
    // Needed only when the notebook itself needed it (it says why, or names a link it couldn't read); what you added unasked is wanted.
    ...((): { asks?: NotebookTemplateAsk[] } => { const asks = cleanTemplateAsks((nb.given ?? []).map((g) => ({ label: g.label, why: g.why === TEMPLATE_ASK_WHY ? undefined : g.why, optional: g.optional === true || (!g.why && !g.link) }))); return asks.length ? { asks } : {}; })(),
  };
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Swap `example` for `{subject}` in a text, as a whole phrase, any case:
 * "Dana Reyes's" keeps its "'s". Never inside a web address
 * ("www.arrive.accountants" stays). No example: the text as it is.
 */
export function subjectOut(text: string, example: string): string {
  const ex = example.replace(/\s+/g, ' ').trim();
  if (!ex) return text;
  return text.replace(new RegExp(`(?<![\\p{L}\\p{N}./@])${escapeRe(ex).replace(/ /g, '\\s+')}(?![\\p{L}\\p{N}]|\\.[\\p{L}\\p{N}])`, 'giu'), TEMPLATE_SUBJECT);
}

/** Fill a template text's `{subject}` with this time's ("Acme Corp"). Nothing given: it stays. */
export function fillSubject(text: string, value: string): string {
  const v = value.replace(/\s+/g, ' ').trim();
  return v ? text.split(TEMPLATE_SUBJECT).join(v) : text;
}

/**
 * What was given as a template's subject, as a name and its site: "Duolingo,
 * duolingo.com" or "Acme (https://acme.example)" is Duolingo / Acme with that
 * site, so the name alone goes into the notebook's texts. A subject that is
 * only an address keeps it as its name too. Pure.
 */
export function splitSubject(raw: string): { name: string; site?: string } {
  const said = raw.replace(/\s+/g, ' ').trim();
  const m = /(?:https?:\/\/)?(?:www\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,24}(?:\/[^\s,;)]*)?/i.exec(said);
  // Not an address: a dotted word in a name ("Node.js") has no top-level domain of letters after a word boundary, and isn't split off here.
  const bare = !!m && !/^https?:\/\//i.test(m[0]);
  // A bare address is written in lower case, set off from the name, and isn't a file or library name ("Next.js").
  if (!m || (bare && (m[0] !== m[0].toLowerCase() || /\.(?:js|ts|py|rb|md|sh)$/i.test(m[0].split('/')[0]!) || !/(^|[\s,;:(\[|–—-])$/.test(said.slice(0, m.index))))) return { name: said };
  const site = (/^https?:\/\//i.test(m[0]) ? m[0] : `https://${m[0]}`).replace(/[.,;:!?]+$/, '');
  const name = (said.slice(0, m.index) + said.slice(m.index + m[0].length))
    .replace(/\(\s*\)|\[\s*\]/g, ' ')
    .replace(/\b(?:website|site|web|at|url)\s*:?\s*$/i, '')
    .replace(/^[\s,;:|–—.-]+|[\s,;:|–—(.-]+$/g, '')
    .replace(/\s+/g, ' ').trim();
  return { name: name || said, site };
}

/**
 * A guess at what a notebook is about that would change next time: the
 * longest of its limits that its title also says, as written ("Dana
 * Reyes" in "Prepare for meeting with Dana Reyes"). Short, generic ones
 * (under two words or 4 letters) don't count.
 */
export function templateSubjectGuess(nb: Pick<Notebook, 'title' | 'params'>): string {
  const title = nb.title.toLowerCase();
  const hits = nb.params
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter((p) => p.length >= 4 && p.length <= 60 && subjectOut(title, p.toLowerCase()) !== title);
  return hits.sort((a, b) => b.length - a.length)[0] ?? '';
}

/**
 * Clip a text to `max` characters on a word boundary, so a check or limit
 * never ends mid-word ("…not someone with a simila").
 */
/**
 * A limit that tells the research and the writer nothing: only who or what
 * it's about (`{subject}`, or words the title or statement already say: the
 * name, "company briefing", "Meeting with Dana Reyes"), or a note on what was
 * given or isn't known ("LinkedIn profile provided", "Meeting date not
 * specified"), which belongs with the meeting, not the limits. Pass the title
 * and statement only for a notebook about someone or something (a meeting, a
 * profile step): a shopping notebook's "AWD" is a limit even when its title
 * says "AWD wagon". Pure.
 */
export function fillerLimit(limit: string, about: { title?: string; statement?: string }): boolean {
  const l = limit.replace(/[\s.]+$/, '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!l || l === TEMPLATE_SUBJECT.toLowerCase()) return true;
  if ([about.title, about.statement].some((t) => (t ?? '').replace(/\s+/g, ' ').toLowerCase().includes(l))) return true;
  return /\b(provided|not specified|not given|unknown|tbd)\b/i.test(l);
}

export function clipWords(text: string, max: number): string {
  const s = text.replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max + 1);
  const at = cut.lastIndexOf(' ');
  return (at > max / 2 ? cut.slice(0, at) : s.slice(0, max)).replace(/[\s,;:–—-]+$/, '');
}

/** The longest a check may be. */
export const CHECK_MAX = 120;

/**
 * A notebook's setup with what you changed on Save as a template: the edited
 * texts and fact labels (cleaned like a notebook's own), then the subject
 * swapped for `{subject}` wherever it's named.
 */
export function templateWithEdits(nb: Notebook, edits: NotebookTemplateEdits = {}): NotebookTemplateSetup {
  const base = templateFromNotebook(nb);
  const list = (given: readonly string[] | undefined, was: string[], max: number, n: number) => {
    if (!given) return was;
    const out: string[] = [];
    for (const g of given) {
      const t = clipWords(g, max);
      if (t && !out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t);
    }
    return out.slice(0, n);
  };
  const label = edits.subject?.label.replace(/\s+/g, ' ').trim().slice(0, 80) ?? '';
  const example = edits.subject?.example.replace(/\s+/g, ' ').trim().slice(0, 80) ?? '';
  const sub = (t: string) => subjectOut(t, example);
  const setup: NotebookTemplateSetup = {
    ...base,
    statement: sub(edits.statement !== undefined ? edits.statement.trim().slice(0, 500) : base.statement),
    params: list(edits.params, base.params, 200, 20).map(sub),
    criteria: list(edits.criteria, base.criteria, 200, 10).map(sub),
    checks: list(edits.checks, base.checks, CHECK_MAX, 8).map(sub),
    fields: base.fields.map((f) => {
      const l = edits.fieldLabels?.[f.key]?.replace(/\s+/g, ' ').trim();
      return l ? { ...f, label: sub(l.slice(0, 40)) } : f;
    }),
    steps: base.steps.map((st) => {
      const t = edits.stepTitles?.[st.id];
      // A profile step's subject ("Arrive") is what changes each time too.
      return { ...st, title: sub(t !== undefined && t.trim() ? clipWords(t, 60) : st.title), ...(st.subject ? { subject: sub(st.subject) } : {}) };
    }),
    // Its page's words too ("who Arrive is" → "who {subject} is").
    ...(base.layout ? { layout: layoutWords(base.layout, sub) } : {}),
  };
  // What it's for already says ("company briefing" in "Create a company briefing for {subject}").
  setup.params = setup.params.filter((p) => !fillerLimit(p, { statement: setup.statement }));
  if (label && example) setup.subject = { label, example };
  // What it asks for: as edited, else what the notebook was given; "Dana's LinkedIn profile" asks for {subject}'s.
  const asks = cleanTemplateAsks(edits.asks ?? base.asks ?? []).map((a) => ({ ...a, label: sub(a.label) }));
  if (asks.length) setup.asks = asks; else delete setup.asks;
  return setup;
}

/**
 * A template set up from scratch (a drafter agent's, from a skill), not taken
 * from a notebook: cleaned like a notebook's own parts, with what's wrong
 * with it. Weighted criteria must add to 100; `agentInstalled` says whether
 * a step's agent is there to run it.
 */
export function cleanTemplateSetup(raw: unknown, opts: { agentInstalled?: (id: string) => boolean } = {}): { setup: NotebookTemplateSetup; problems: string[] } {
  const x = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const problems: string[] = [];
  const texts = (v: unknown, max: number, n: number) => {
    const out: string[] = [];
    for (const g of Array.isArray(v) ? v : []) {
      if (typeof g !== 'string') continue;
      const t = clipWords(g, max);
      if (t && !out.some((o) => o.toLowerCase() === t.toLowerCase())) out.push(t);
    }
    return out.slice(0, n);
  };
  const statement = typeof x.statement === 'string' ? x.statement.replace(/\s+/g, ' ').trim().slice(0, 500) : '';
  if (!statement) problems.push('It needs a statement of what it is for.');
  const rawSteps = Array.isArray(x.steps) ? x.steps : [];
  if (rawSteps.length > MAX_STEPS) problems.push(`At most ${String(MAX_STEPS)} steps (it has ${String(rawSteps.length)}).`);
  const steps = cleanSteps(rawSteps).map((st) => ({ ...st, status: 'todo' as const, tries: 0, note: undefined, doneAt: undefined, stalled: undefined, movedOn: undefined, why: undefined }))
    .map((st) => Object.fromEntries(Object.entries(st).filter(([, v]) => v !== undefined)) as unknown as NotebookStep);
  if (opts.agentInstalled) for (const st of steps) if (st.agentId && !opts.agentInstalled(st.agentId)) problems.push(`Step "${st.title}" needs ${st.agentId}, which isn't installed.`);
  // A source step has no agent of sua's to fall back on (find and check do): it would only wait.
  for (const st of steps) if (st.kind === 'source' && !st.agentId) problems.push(`Step "${st.title}" looks up facts but names no agent; give it one from the list, or fold those facts into another step.`);
  if (Array.isArray(x.asks) && x.asks.length > TEMPLATE_ASKS_MAX) problems.push(`At most ${String(TEMPLATE_ASKS_MAX)} asks.`);
  const fields = cleanFields(Array.isArray(x.fields) ? x.fields : []);
  // Past the limit the rest are dropped, so say that rather than a weight total that only looks wrong.
  const given = Array.isArray(x.fields) ? x.fields.filter((f) => !!f && typeof f === 'object').length : 0;
  if (given > MAX_FIELDS) problems.push(`At most ${String(MAX_FIELDS)} facts in all, scored criteria included (it has ${String(given)}). Drop or merge some.`);
  const weighted = fields.filter((f) => f.weight !== undefined);
  if (weighted.length && given <= MAX_FIELDS) {
    const sum = weighted.reduce((a, f) => a + f.weight!, 0);
    if (Math.abs(sum - 100) > 0.5) problems.push(`The criteria's weights add to ${String(Math.round(sum * 10) / 10)}, not 100.`);
    for (const f of weighted) {
      if (!f.anchors) problems.push(`"${f.label}" needs what 0, 1, 2, 3 and 4 mean.`);
      if (!f.axis) problems.push(`"${f.label}" needs an axis (suitability or feasibility).`);
    }
  }
  const layout = cleanLayout(x.layout);
  const setup: NotebookTemplateSetup = {
    statement,
    params: texts(x.params, 200, 20),
    criteria: texts(x.criteria, 200, 10),
    fields,
    checks: texts(x.checks, CHECK_MAX, 8),
    stages: texts(x.stages, 40, 8),
    steps,
    cadence: typeof x.cadence === 'string' ? x.cadence.trim().slice(0, 40) : '',
    pipeline: texts(x.pipeline, 80, 6),
    ...(layout ? { layout } : {}),
  };
  const sub = x.subject as { label?: unknown; example?: unknown } | undefined;
  if (sub && typeof sub.label === 'string' && typeof sub.example === 'string' && sub.label.trim() && sub.example.trim()) setup.subject = { label: sub.label.trim().slice(0, 80), example: sub.example.trim().slice(0, 80) };
  const asks = cleanTemplateAsks(x.asks);
  if (asks.length) setup.asks = asks;
  return { setup, problems };
}

/** "8 fields · 4 steps · 5 checks": what a template sets up. */
export function describeTemplateSetup(t: NotebookTemplateSetup): string {
  const n = (k: number, one: string) => (k ? `${String(k)} ${one}${k === 1 ? '' : 's'}` : '');
  return [n(t.fields.length, 'field'), n(t.steps.length, 'step'), n(t.checks.length, 'check'), n(t.params.length, 'limit'), t.asks?.length ? `asks for ${String(t.asks.length)}` : ''].filter(Boolean).join(' · ') || 'no setup yet';
}

function templateRecord(r: Record<string, unknown>): NotebookTemplate | undefined {
  let setup: NotebookTemplateSetup;
  try { setup = JSON.parse(String(r.setup_json)) as NotebookTemplateSetup; } catch { return undefined; }
  return {
    id: String(r.id), name: String(r.name), description: String(r.description ?? ''), setup,
    ...(r.from_notebook ? { fromNotebook: String(r.from_notebook) } : {}),
    uses: Number(r.uses ?? 0), createdAt: String(r.created_at), updatedAt: String(r.updated_at),
    ...(r.used_at ? { usedAt: String(r.used_at) } : {}),
    ...(r.archived_at ? { archivedAt: String(r.archived_at) } : {}),
  };
}

export class NotebookStore {
  private db: DatabaseSync;
  private ownsConnection?: boolean;

  constructor(dbPath: string) {
    this.db = openStoreDb(dbPath);
    this.ownsConnection = true;
    this.ensureSchema();
  }

  /** Closes the connection it opened (one from fromHandle is the caller's). */
  close(): void {
    if (this.ownsConnection) this.db.close();
  }

  /** The database it is kept in (experiments live in the same one, so a tool given notebooks can read those too). */
  databaseHandle(): DatabaseSync {
    return this.db;
  }

  static fromHandle(db: DatabaseSync): NotebookStore {
    const store = Object.create(NotebookStore.prototype) as NotebookStore;
    (store as unknown as { db: DatabaseSync }).db = db;
    store.ownsConnection = false;
    store.ensureSchema();
    return store;
  }

  private ensureSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS notebooks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        statement TEXT NOT NULL DEFAULT '',
        params_json TEXT NOT NULL DEFAULT '[]',
        criteria_json TEXT NOT NULL DEFAULT '[]',
        pipeline_json TEXT NOT NULL DEFAULT '[]',
        cadence TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'active',
        decision TEXT,
        decided_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS notebook_entries (
        id TEXT PRIMARY KEY,
        notebook_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        by TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS notebook_entries_by_notebook ON notebook_entries (notebook_id, created_at);
      -- Each time a search saw an option, with what it said then (price history).
      CREATE TABLE IF NOT EXISTS notebook_sightings (
        entry_id TEXT NOT NULL,
        notebook_id TEXT NOT NULL,
        run_id TEXT,
        at TEXT NOT NULL,
        data_json TEXT
      );
      CREATE INDEX IF NOT EXISTS notebook_sightings_by_entry ON notebook_sightings (entry_id, at);
      -- Each search whose results went into the notebook: which agent, and how many options it found.
      CREATE TABLE IF NOT EXISTS notebook_searches (
        notebook_id TEXT NOT NULL,
        agent_id TEXT NOT NULL,
        run_id TEXT,
        at TEXT NOT NULL,
        found INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS notebook_searches_by_notebook ON notebook_searches (notebook_id, agent_id, at);
      -- Runs of its agents you said don't belong here: no longer offered to add.
      CREATE TABLE IF NOT EXISTS notebook_skipped_runs (
        notebook_id TEXT NOT NULL,
        run_id TEXT NOT NULL,
        at TEXT NOT NULL,
        PRIMARY KEY (notebook_id, run_id)
      );
      -- A pass: one go at filling the notebook (a pipeline run of all its agents,
      -- or one run filed from a conversation or Add to notebook), and its runs.
      CREATE TABLE IF NOT EXISTS notebook_passes (
        id TEXT PRIMARY KEY,
        notebook_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        started_at TEXT NOT NULL,
        finished_at TEXT,
        note TEXT,
        run_ids_json TEXT NOT NULL DEFAULT '[]'
      );
      CREATE INDEX IF NOT EXISTS notebook_passes_by_notebook ON notebook_passes (notebook_id, started_at);
      -- A copy of each option's photo (listings disappear; the page never loads from the seller's site).
      CREATE TABLE IF NOT EXISTS notebook_photos (
        entry_id TEXT PRIMARY KEY,
        notebook_id TEXT NOT NULL,
        source_url TEXT NOT NULL,
        content_type TEXT,
        bytes BLOB,
        fetched_at TEXT NOT NULL,
        error TEXT
      );
      -- A new notebook being drafted (dashboard lib/notebook-draft.ts): kept until it's
      -- started or discarded, so leaving the page or a restart doesn't lose it.
      CREATE TABLE IF NOT EXISTS notebook_drafts (
        id TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        text TEXT NOT NULL,
        draft_json TEXT,
        error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      -- Small settings kept with notebooks (which kinds of file sua takes).
      CREATE TABLE IF NOT EXISTS notebook_settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      -- A file attached to a message in a conversation (its text; the file isn't kept): held until the
      -- message is sent, then on its conversation, and filed on the notebook the conversation is about.
      CREATE TABLE IF NOT EXISTS notebook_attachments (
        id TEXT PRIMARY KEY,
        thread_id TEXT,
        label TEXT NOT NULL,
        text TEXT NOT NULL,
        notebook_id TEXT,
        created_at TEXT NOT NULL
      );
      -- Layouts a change replaced, newest last, to undo to (setLayout).
      CREATE TABLE IF NOT EXISTS notebook_layout_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        notebook_id TEXT NOT NULL,
        layout_json TEXT,
        replaced_at TEXT NOT NULL,
        by TEXT
      );
      CREATE INDEX IF NOT EXISTS notebook_layout_history_nb ON notebook_layout_history(notebook_id, id);
      -- TL;DR pictures a redraw replaced, newest last, to undo to (setTldr). A null spec is the standard picture.
      CREATE TABLE IF NOT EXISTS notebook_tldr_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        notebook_id TEXT NOT NULL,
        spec_json TEXT,
        replaced_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS notebook_tldr_history_nb ON notebook_tldr_history(notebook_id, id);
      -- The TL;DR picture as the dashboard last drew it (the standard light one), for what can't draw it (sua's MCP App).
      CREATE TABLE IF NOT EXISTS notebook_tldr_png (
        notebook_id TEXT PRIMARY KEY,
        drawn_at TEXT NOT NULL,
        bytes BLOB NOT NULL
      );
      -- A copy of the picture of who a notebook is about (a person's photo, a company's logo).
      CREATE TABLE IF NOT EXISTS notebook_about_photos (
        notebook_id TEXT NOT NULL,
        who TEXT NOT NULL,
        source_url TEXT NOT NULL,
        content_type TEXT NOT NULL,
        bytes BLOB NOT NULL,
        kind TEXT NOT NULL,
        fetched_at TEXT NOT NULL,
        PRIMARY KEY (notebook_id, who)
      );
      -- A notebook's setup, kept to start new ones like it (NotebookTemplate).
      CREATE TABLE IF NOT EXISTS notebook_templates (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        setup_json TEXT NOT NULL,
        from_notebook TEXT,
        uses INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        used_at TEXT
      );
    `);
    // G2 columns, added to tables created before them.
    for (const [table, col] of [
      ['notebook_entries', 'run_id TEXT'], ['notebooks', 'last_run_at TEXT'], ['notebooks', 'last_run_note TEXT'], ['notebooks', 'cadence_fired_at TEXT'], ['notebook_passes', 'trigger TEXT'], ['notebook_passes', 'step_id TEXT'], ['notebooks', 'conversation_id TEXT'],
      ['notebooks', "fields_json TEXT NOT NULL DEFAULT '[]'"], ['notebook_entries', 'data_json TEXT'], ['notebook_entries', 'fingerprint TEXT'], ['notebook_entries', 'last_seen_at TEXT'],
      ['notebooks', "stages_json TEXT NOT NULL DEFAULT '[]'"], ['notebook_entries', 'stage TEXT'], ['notebook_entries', 'stage_at TEXT'],
      ['notebook_entries', 'ruled_out_at TEXT'], ['notebook_entries', 'ruled_out_reason TEXT'], ['notebook_entries', 'ruled_out_by TEXT'], ['notebook_entries', 'ruled_out_stage TEXT'],
      ['notebooks', 'setup_at TEXT'], ['notebooks', "checks_json TEXT NOT NULL DEFAULT '[]'"], ['notebook_entries', 'checked_json TEXT'], ['notebook_entries', 'failed_checks_json TEXT'],
      ['notebook_searches', 'sources_json TEXT'], ['notebook_entries', 'ruled_out_gone INTEGER'], ['notebook_entries', 'fact_meta_json TEXT'],
      ['notebook_photos', "kind TEXT NOT NULL DEFAULT 'listing'"], ['notebook_photos', 'what TEXT'], ['notebook_entries', 'picture_tried_at TEXT'],
      ['notebook_sightings', 'corrected_by TEXT'], ['notebooks', 'archived_at TEXT'], ['notebook_photos', 'tried_url TEXT'], ['notebooks', 'facets_json TEXT'], ['notebooks', 'tags_json TEXT'], ['notebooks', 'tldr_json TEXT'], ['notebooks', 'tldr_card TEXT'], ['notebooks', 'asked TEXT'], ['notebooks', 'brief_on_json TEXT'], ['notebooks', 'photo_json TEXT'], ['notebooks', 'given_json TEXT'], ['notebooks', 'parts_json TEXT'], ['notebooks', 'site_read_json TEXT'],
      ['notebooks', 'steps_json TEXT'], ['notebook_entries', 'chosen_at TEXT'], ['notebook_entries', 'suggested_at TEXT'], ['notebook_entries', 'origin_json TEXT'], ['notebook_entries', 'trace_json TEXT'],
      ['notebook_templates', 'archived_at TEXT'], ['notebooks', 'layout_json TEXT'], ['notebooks', 'about_json TEXT'], ['notebooks', 'layout_by TEXT'], ['notebooks', 'briefing_json TEXT'], ['notebooks', 'answer_json TEXT'], ['notebooks', 'plan_json TEXT'], ['notebooks', 'meeting_json TEXT'], ['notebook_about_photos', 'page_url TEXT'], ['notebook_about_photos', 'why TEXT'], ['notebooks', 'experiment_id TEXT'], ['notebooks', 'experiment_run_json TEXT'], ['notebooks', 'starred_at TEXT'], ['notebooks', 'asked_in TEXT'],
    ] as const) {
      try { this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${col}`); } catch { /* already there */ }
    }
  }

  /**
   * Set the stages an option moves through. Options at a stage that's gone
   * move to the first one (matched by name, ignoring case).
   */
  setStages(id: string, list: readonly unknown[]): Notebook {
    this.mustGet(id);
    const stages: string[] = [];
    for (const s of list) {
      const name = typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, 30) : '';
      if (name && !stages.some((x) => x.toLowerCase() === name.toLowerCase())) stages.push(name);
      if (stages.length === 8) break;
    }
    const now = new Date().toISOString();
    this.db.prepare('UPDATE notebooks SET stages_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(stages), now, id);
    for (const e of this.entries(id, 1000)) {
      if (e.kind !== 'option') continue;
      const same = stages.find((s) => s.toLowerCase() === (e.stage ?? '').toLowerCase());
      const to = same ?? stages[0] ?? null;
      if (to !== (e.stage ?? null)) this.db.prepare('UPDATE notebook_entries SET stage = ?, stage_at = COALESCE(stage_at, ?) WHERE id = ?').run(to, now, e.id);
    }
    return this.mustGet(id);
  }

  /** An option by id, fingerprint, or title (exact, then the only one containing it). */
  findOption(notebookId: string, ref: string): NotebookEntry | undefined {
    const options = this.entries(notebookId, 1000).filter((e) => e.kind === 'option');
    const r = ref.trim();
    const key = entryKey(r);
    if (!key) return undefined;
    const hit = options.find((e) => e.id === r || e.fingerprint === r.toLowerCase() || entryKey(e.title) === key);
    if (hit) return hit;
    const partial = options.filter((e) => entryKey(e.title).includes(key));
    return partial.length === 1 ? partial[0] : undefined;
  }

  /** Move an option to one of the notebook's stages (reinstating it if it was ruled out). */
  moveOption(notebookId: string, entryId: string, stage: string): NotebookEntry {
    const nb = this.mustGet(notebookId);
    const to = nb.stages.find((s) => s.toLowerCase() === stage.trim().toLowerCase());
    if (!to) throw new Error(`"${stage}" isn't one of this notebook's stages${nb.stages.length ? ` (${nb.stages.join(', ')})` : ''}.`);
    const e = this.mustGetOption(notebookId, entryId);
    const now = new Date().toISOString();
    this.db.prepare('UPDATE notebook_entries SET stage = ?, stage_at = ?, ruled_out_at = NULL, ruled_out_reason = NULL, ruled_out_by = NULL, ruled_out_stage = NULL, ruled_out_gone = NULL WHERE id = ?').run(to, now, e.id);
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(now, notebookId);
    return this.mustGetOption(notebookId, entryId);
  }

  /**
   * Rule an option out, with why. It stays (for the funnel and the history);
   * searches won't bring it back. `gone`: it isn't available any more (sold,
   * filled, taken down), rather than turned down.
   */
  ruleOut(notebookId: string, entryId: string, reason: string, by = 'you', opts: { gone?: boolean } = {}): NotebookEntry {
    const e = this.mustGetOption(notebookId, entryId);
    const why = reason.replace(/\s+/g, ' ').trim().slice(0, 200) || (opts.gone ? 'No longer available' : 'ruled out');
    const now = new Date().toISOString();
    this.db.prepare('UPDATE notebook_entries SET ruled_out_at = ?, ruled_out_reason = ?, ruled_out_by = ?, ruled_out_stage = ?, ruled_out_gone = ? WHERE id = ?').run(now, why, by, e.stage ?? null, opts.gone ? 1 : null, e.id);
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(now, notebookId);
    return this.mustGetOption(notebookId, entryId);
  }

  /**
   * Record that a search ran and how many options it found, so an option a
   * later search didn't find can be told apart from one nobody looked for.
   */
  recordSearch(notebookId: string, agentId: string, runId: string | undefined, found: number, at = new Date().toISOString(), sources?: readonly NotebookSearchSource[]): void {
    // `at` is when the search's results arrived, before its options were updated, so it never counts as a miss for them.
    this.db.prepare('INSERT INTO notebook_searches (notebook_id, agent_id, run_id, at, found, sources_json) VALUES (?, ?, ?, ?, ?, ?)')
      .run(notebookId, agentId, runId ?? null, at, found, sources?.length ? JSON.stringify(sources) : null);
  }

  /** When the newest search before `before` ran (the one before the latest, for "what changed since"). */
  searchBefore(notebookId: string, before: string): string | undefined {
    const r = this.db.prepare('SELECT MAX(at) AS at FROM notebook_searches WHERE notebook_id = ? AND at < ?').get(notebookId, before) as { at: string | null } | undefined;
    return r?.at ?? undefined;
  }

  /** Searches that went into the notebook, newest first. */
  searches(notebookId: string, limit = 20): Array<{ agentId: string; runId?: string; at: string; found: number; sources: NotebookSearchSource[] }> {
    return (this.db.prepare('SELECT * FROM notebook_searches WHERE notebook_id = ? ORDER BY at DESC LIMIT ?').all(notebookId, limit) as Array<Record<string, unknown>>).map((r) => ({
      agentId: String(r.agent_id), ...(r.run_id ? { runId: String(r.run_id) } : {}), at: String(r.at), found: Number(r.found),
      sources: (() => { try { return r.sources_json ? JSON.parse(String(r.sources_json)) as NotebookSearchSource[] : []; } catch { return []; } })(),
    }));
  }

  /**
   * Where a notebook's results come from: the agents that have filled it
   * (its pipeline, its searches, and "agent:<id>" on its entries), and the
   * runs already in it.
   */
  runSources(notebookId: string): { agents: string[]; runIds: string[] } {
    const nb = this.mustGet(notebookId);
    const agents = new Set<string>(nb.pipeline);
    const runIds = new Set<string>();
    for (const r of this.db.prepare('SELECT agent_id, run_id FROM notebook_searches WHERE notebook_id = ?').all(notebookId) as Array<{ agent_id: string; run_id: string | null }>) {
      agents.add(r.agent_id);
      if (r.run_id) runIds.add(r.run_id);
    }
    for (const r of this.db.prepare('SELECT DISTINCT by, run_id FROM notebook_entries WHERE notebook_id = ?').all(notebookId) as Array<{ by: string | null; run_id: string | null }>) {
      if (r.by?.startsWith('agent:')) agents.add(r.by.slice('agent:'.length));
      if (r.run_id) runIds.add(r.run_id);
    }
    // Runs the notebook made itself (a step's or the pipeline's) are in it,
    // even ones that only set facts on options it has (a page reader's).
    for (const id of this.passRunIds(notebookId)) runIds.add(id);
    return { agents: [...agents].sort(), runIds: [...runIds] };
  }

  /** You said these runs don't belong in this notebook: stop offering them. */
  skipRuns(notebookId: string, runIds: readonly string[]): void {
    const ins = this.db.prepare('INSERT OR IGNORE INTO notebook_skipped_runs (notebook_id, run_id, at) VALUES (?, ?, ?)');
    const at = new Date().toISOString();
    for (const id of runIds) ins.run(notebookId, id, at);
  }

  /** The runs you skipped for this notebook. */
  skippedRunIds(notebookId: string): string[] {
    return (this.db.prepare('SELECT run_id FROM notebook_skipped_runs WHERE notebook_id = ?').all(notebookId) as Array<{ run_id: string }>).map((r) => r.run_id);
  }

  /**
   * Which notebooks each agent feeds: in its pipeline, or has filed into it.
   * sua's own steps (setup, the keeper and friends) aren't listed.
   */
  notebooksByAgent(skip: ReadonlySet<string> = new Set()): Map<string, Array<{ id: string; title: string; status: Notebook['status'] }>> {
    const out = new Map<string, Array<{ id: string; title: string; status: Notebook['status'] }>>();
    for (const nb of this.list()) { // archived ones aren't shown as fed
      for (const agentId of this.runSources(nb.id).agents) {
        if (agentId === 'notebook-setup' || skip.has(agentId)) continue;
        const list = out.get(agentId) ?? [];
        list.push({ id: nb.id, title: nb.title, status: nb.status });
        out.set(agentId, list);
      }
    }
    return out;
  }

  /**
   * Each run that put something in the notebook, with what it left: how many
   * options its search found, entries by kind, and options it saw again.
   */
  runFootprints(notebookId: string): Map<string, { at: string; found?: number; kinds: Partial<Record<NotebookEntryKind, number>>; seenAgain: number }> {
    const out = new Map<string, { at: string; found?: number; kinds: Partial<Record<NotebookEntryKind, number>>; seenAgain: number }>();
    const at = (runId: string, when: string) => {
      const f = out.get(runId) ?? { at: when, kinds: {}, seenAgain: 0 };
      if (when < f.at) f.at = when;
      out.set(runId, f);
      return f;
    };
    for (const r of this.db.prepare('SELECT run_id, at, found FROM notebook_searches WHERE notebook_id = ? AND run_id IS NOT NULL').all(notebookId) as Array<{ run_id: string; at: string; found: number }>) {
      const f = at(r.run_id, r.at);
      f.found = (f.found ?? 0) + r.found;
    }
    for (const r of this.db.prepare('SELECT run_id, kind, COUNT(*) AS n, MIN(created_at) AS at FROM notebook_entries WHERE notebook_id = ? AND run_id IS NOT NULL GROUP BY run_id, kind').all(notebookId) as Array<{ run_id: string; kind: NotebookEntryKind; n: number; at: string }>) {
      const f = at(r.run_id, r.at);
      f.kinds[r.kind] = (f.kinds[r.kind] ?? 0) + r.n;
    }
    for (const r of this.db.prepare('SELECT run_id, COUNT(*) AS n, MIN(at) AS at FROM notebook_sightings WHERE notebook_id = ? AND run_id IS NOT NULL GROUP BY run_id').all(notebookId) as Array<{ run_id: string; n: number; at: string }>) {
      at(r.run_id, r.at).seenAgain += r.n;
    }
    return out;
  }

  /** Start a pass; add its runs as they go, then finish it. */
  startPass(notebookId: string, kind: NotebookPassKind, at = new Date().toISOString(), opts: { scheduled?: boolean; stepId?: string } = {}): string {
    this.mustGet(notebookId);
    const id = randomUUID();
    this.db.prepare('INSERT INTO notebook_passes (id, notebook_id, kind, started_at, trigger, step_id) VALUES (?, ?, ?, ?, ?, ?)').run(id, notebookId, kind, at, opts.scheduled ? 'schedule' : null, opts.stepId ?? null);
    return id;
  }

  /** Its schedule has handled this slot (a cron fire time): it won't run for it again. */
  markCadenceFired(notebookId: string, slot: string): void {
    this.db.prepare('UPDATE notebooks SET cadence_fired_at = ? WHERE id = ?').run(slot, notebookId);
  }

  /** Every run in the notebook's passes. */
  passRunIds(notebookId: string): string[] {
    const ids = new Set<string>();
    for (const r of this.db.prepare('SELECT run_ids_json FROM notebook_passes WHERE notebook_id = ?').all(notebookId) as Array<{ run_ids_json: string }>) {
      try { for (const id of JSON.parse(r.run_ids_json) as unknown[]) if (typeof id === 'string') ids.add(id); } catch { /* a bad row has no runs */ }
    }
    return [...ids];
  }

  addRunToPass(passId: string, runId: string): void {
    const row = this.db.prepare('SELECT run_ids_json FROM notebook_passes WHERE id = ?').get(passId) as { run_ids_json: string } | undefined;
    if (!row) return;
    const ids = JSON.parse(row.run_ids_json) as string[];
    if (!ids.includes(runId)) ids.push(runId);
    this.db.prepare('UPDATE notebook_passes SET run_ids_json = ? WHERE id = ?').run(JSON.stringify(ids), passId);
  }

  finishPass(passId: string, note?: string, at = new Date().toISOString()): void {
    this.db.prepare('UPDATE notebook_passes SET finished_at = ?, note = ? WHERE id = ?').run(at, note ? note.slice(0, 300) : null, passId);
  }

  /**
   * How long steps took in past answers: the latest finished step runs, a
   * step's tries added up, each with its step's kind. A run over half an
   * hour is left out (sua was stopped under it). For estimating what's left.
   */
  stepRunTimes(limit = 600): Array<{ kind: NotebookStepKind; ms: number }> {
    const rows = this.db.prepare('SELECT p.notebook_id AS nb, p.step_id AS step, p.started_at AS a, p.finished_at AS b, n.steps_json AS steps FROM notebook_passes p JOIN notebooks n ON n.id = p.notebook_id WHERE p.step_id IS NOT NULL AND p.finished_at IS NOT NULL ORDER BY p.started_at DESC LIMIT ?').all(limit) as Array<{ nb: string; step: string; a: string; b: string; steps: string | null }>;
    const kinds = new Map<string, Map<string, NotebookStepKind>>();
    const sums = new Map<string, { kind: NotebookStepKind; ms: number }>();
    for (const r of rows) {
      if (!kinds.has(r.nb)) {
        const m = new Map<string, NotebookStepKind>();
        try { for (const st of JSON.parse(r.steps ?? '[]') as Array<{ id?: unknown; kind?: unknown }>) if (typeof st.id === 'string' && typeof st.kind === 'string') m.set(st.id, st.kind as NotebookStepKind); } catch { /* no steps to read */ }
        kinds.set(r.nb, m);
      }
      const kind = kinds.get(r.nb)!.get(r.step);
      const ms = Date.parse(r.b) - Date.parse(r.a);
      if (!kind || !(ms > 0) || ms > 30 * 60 * 1000) continue;
      const key = `${r.nb}\u0000${r.step}`;
      const sum = sums.get(key) ?? { kind, ms: 0 };
      sum.ms += ms;
      sums.set(key, sum);
    }
    return [...sums.values()];
  }

  /** The notebook's passes, newest first. */
  passes(notebookId: string, limit = 30): NotebookPass[] {
    return (this.db.prepare('SELECT * FROM notebook_passes WHERE notebook_id = ? ORDER BY started_at DESC LIMIT ?').all(notebookId, limit) as Array<Record<string, unknown>>).map((r) => ({
      id: String(r.id), notebookId: String(r.notebook_id), kind: String(r.kind) as NotebookPassKind, startedAt: String(r.started_at),
      ...(r.finished_at ? { finishedAt: String(r.finished_at) } : {}), ...(r.note ? { note: String(r.note) } : {}),
      runIds: (() => { try { return JSON.parse(String(r.run_ids_json)) as string[]; } catch { return []; } })(),
      ...(r.trigger === 'schedule' ? { scheduled: true } : {}),
      ...(typeof r.step_id === 'string' && r.step_id ? { stepId: r.step_id } : {}),
    }));
  }

  /** The notebooks these runs filed into (searches, entries or sightings), for a run's page. */
  notebooksForRuns(runIds: readonly string[]): Array<{ notebookId: string; title: string; runId: string }> {
    if (runIds.length === 0) return [];
    const marks = runIds.map(() => '?').join(',');
    const rows = this.db.prepare(`
      SELECT DISTINCT n.id AS notebook_id, n.title AS title, x.run_id AS run_id FROM (
        SELECT notebook_id, run_id FROM notebook_searches WHERE run_id IN (${marks})
        UNION SELECT notebook_id, run_id FROM notebook_entries WHERE run_id IN (${marks})
        UNION SELECT notebook_id, run_id FROM notebook_sightings WHERE run_id IN (${marks})
        UNION SELECT p.notebook_id, j.value FROM notebook_passes p, json_each(p.run_ids_json) j WHERE j.value IN (${marks})
      ) x JOIN notebooks n ON n.id = x.notebook_id`).all(...runIds, ...runIds, ...runIds, ...runIds) as Array<{ notebook_id: string; title: string; run_id: string }>;
    return rows.map((r) => ({ notebookId: r.notebook_id, title: r.title, runId: r.run_id }));
  }

  /** The notebooks an agent works for: it's in their pipeline, it searched for them, or it filed into them. */
  notebooksFedBy(agentId: string): string[] {
    const rows = this.db.prepare(`
      SELECT notebook_id FROM notebook_searches WHERE agent_id = ?
      UNION SELECT notebook_id FROM notebook_entries WHERE by = ?
      UNION SELECT id FROM notebooks WHERE EXISTS (SELECT 1 FROM json_each(COALESCE(pipeline_json, '[]')) WHERE value = ?)`).all(agentId, `agent:${agentId}`, agentId) as Array<{ notebook_id: string }>;
    return rows.map((r) => r.notebook_id);
  }

  /**
   * How the notebook's page is laid out: a preset id ("shortlist") or an
   * A2UI document (notebook-layout.ts). Null: back to the default.
   */
  /** Learned about who it's about (a profile step): merged with what's known (mergeAbout). */
  setAbout(id: string, who: NotebookAboutWho, next: { name?: string; facts?: readonly unknown[]; notFound?: readonly unknown[]; summary?: unknown; competitors?: unknown; affiliations?: unknown }, now = new Date().toISOString()): Notebook {
    const nb = this.get(id);
    if (!nb) throw new Error(`No notebook "${id}".`);
    const about: NotebookAbout = { ...(nb.about ?? {}), [who]: mergeAbout(nb.about?.[who], next, now) };
    this.db.prepare('UPDATE notebooks SET about_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(about), now, id);
    return this.get(id)!;
  }

  /**
   * Forget what was learned about one of them: the named facts, or (no
   * keys) everything, its picture too. For when who it is has changed (the
   * person's company is another one now), so the old one's facts don't stay
   * under the new name.
   */
  forgetAbout(id: string, who: NotebookAboutWho, keys?: readonly string[], now = new Date().toISOString()): Notebook {
    const nb = this.mustGet(id);
    const one = nb.about?.[who];
    if (!one) return nb;
    const about: NotebookAbout = { ...(nb.about ?? {}) };
    if (keys) about[who] = { ...one, facts: one.facts.filter((f) => !keys.includes(f.key)) };
    else {
      delete about[who];
      this.db.prepare('DELETE FROM notebook_about_photos WHERE notebook_id = ? AND who = ?').run(id, who);
    }
    this.db.prepare('UPDATE notebooks SET about_json = ?, updated_at = ? WHERE id = ?').run(Object.keys(about).length ? JSON.stringify(about) : null, now, id);
    return this.mustGet(id);
  }

  /**
   * Take a reconciler's conflicts for one of them: the open ones are replaced;
   * settled ones stay, and one is raised again only when it brings a value
   * that wasn't part of it.
   */
  setAboutConflicts(id: string, who: NotebookAboutWho, conflicts: readonly NotebookAboutConflict[], now = new Date().toISOString()): Notebook {
    const nb = this.mustGet(id);
    const one = nb.about?.[who];
    if (!one) return nb;
    const settled = (one.conflicts ?? []).filter((c) => c.settled);
    const fresh = conflicts.filter((c) => {
      const known = settled.filter((s) => s.fact === c.fact);
      if (!known.length) return true;
      const seen = new Set(known.flatMap((s) => [...s.claims.map((x) => lowerTrim(x.value)), lowerTrim(s.settled!.value), ...(s.settled!.wrong ?? []).map(lowerTrim)]));
      return c.claims.some((x) => !seen.has(lowerTrim(x.value)));
    });
    const kept = settled.filter((s) => !fresh.some((c) => c.fact === s.fact));
    const about: NotebookAbout = { ...(nb.about ?? {}), [who]: { ...one, conflicts: [...kept, ...fresh] } };
    this.db.prepare('UPDATE notebooks SET about_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(about), now, id);
    return this.mustGet(id);
  }

  /**
   * Settle a conflict: the fact takes the value kept (with its source), and
   * the conflict says how. `by`: you picked it, or sua's check found it.
   */
  settleConflict(id: string, who: NotebookAboutWho, fact: string, settled: { value: string; by: 'you' | 'research'; why?: string; source?: string }, now = new Date().toISOString()): Notebook {
    const nb = this.mustGet(id);
    const one = nb.about?.[who];
    const c = one?.conflicts?.find((x) => x.fact === fact && !x.settled);
    if (!one || !c) throw new Error('That isn\'t an open question about them.');
    const value = settled.value.replace(/\s+/g, ' ').trim().slice(0, 300);
    if (!value) throw new Error('Say which is right.');
    const label = one.facts.find((f) => f.key === fact)?.label ?? c.label;
    const merged = mergeAbout(one, { facts: [{ key: fact, label, value, ...(settled.source ? { source: settled.source } : {}) }] }, now);
    const conflicts = (merged.conflicts ?? []).map((x) => (x === c || (x.fact === fact && !x.settled) ? { ...x, settled: { value, by: settled.by, at: now, ...(settled.why ? { why: settled.why.slice(0, 300) } : {}), ...(settled.source ? { source: settled.source } : {}) } } : x));
    const about: NotebookAbout = { ...(nb.about ?? {}), [who]: { ...merged, conflicts } };
    this.db.prepare('UPDATE notebooks SET about_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(about), now, id);
    return this.mustGet(id);
  }

  /**
   * You corrected a fact about them ("she's COO now, not VP Ops"): it takes
   * your value (none: it's wrong, and goes), kept as settled by you, so a
   * later look doesn't change it back. The value it had is remembered as
   * wrong (`wrong`: what it said, when no fact held it). Any open question about it is settled with it.
   */
  correctAbout(id: string, who: NotebookAboutWho, key: string, c: { value: string; label?: string; why?: string; wrong?: string }, now = new Date().toISOString()): Notebook {
    const nb = this.mustGet(id);
    const one = nb.about?.[who];
    if (!one) throw new Error(`The notebook doesn't know about the ${who} yet.`);
    const k = key.trim().toLowerCase();
    if (!ABOUT_KEY_RE.test(k)) throw new Error(`"${key}" isn't a fact's key.`);
    const value = c.value.replace(/\s+/g, ' ').trim().slice(0, 300);
    const old = one.facts.find((f) => f.key === k);
    // What it said that's wrong, when no fact held it (a page's pull quote, taken from a source).
    const said = c.wrong?.replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!old && !value && !said) throw new Error('There\'s no such fact to take out.');
    const label = c.label?.trim().slice(0, 40) || old?.label || k.replace(/_/g, ' ').replace(/^./, (x) => x.toUpperCase());
    const before = one.conflicts?.find((x) => x.fact === k);
    const rest: NotebookAboutOne = { ...one, conflicts: (one.conflicts ?? []).filter((x) => x.fact !== k) };
    const merged = value ? mergeAbout(rest, { facts: [{ key: k, label, value }] }, now) : { ...rest, facts: rest.facts.filter((f) => f.key !== k), updatedAt: now };
    const wrong = [...new Set([...(before?.settled?.wrong ?? []), ...(said && lowerTrim(said) !== lowerTrim(value) ? [said] : []), ...(old && lowerTrim(old.value) !== lowerTrim(value) ? [old.value] : []), ...(before?.claims ?? []).map((x) => x.value).filter((v) => lowerTrim(v) !== lowerTrim(value))])].slice(0, 8);
    const settled: NonNullable<NotebookAboutConflict['settled']> = { value, by: 'you', at: now, ...(c.why ? { why: c.why.replace(/\s+/g, ' ').trim().slice(0, 300) } : {}), ...(wrong.length ? { wrong } : {}) };
    const conflict: NotebookAboutConflict = { fact: k, label, claims: [], question: before?.question ?? `What is their ${label.toLowerCase()}?`, at: before?.at ?? now, settled };
    const about: NotebookAbout = { ...(nb.about ?? {}), [who]: { ...merged, conflicts: [...(merged.conflicts ?? []), conflict] } };
    this.db.prepare('UPDATE notebooks SET about_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(about), now, id);
    return this.mustGet(id);
  }

  /** Keep a copy of their picture (a person's photo, a company's logo). */
  /** `from`: the page it's on and why it's taken to be them (a person's photo). */
  /** Keep the meeting it prepares for (none: forget it). */
  /** Set (or with none, clear) a question's parts (ADR-0106). */
  setParts(id: string, parts: unknown): Notebook {
    this.mustGet(id);
    const clean = cleanParts(parts);
    this.db.prepare('UPDATE notebooks SET parts_json = ?, updated_at = ? WHERE id = ?').run(clean.length ? JSON.stringify(clean) : null, new Date().toISOString(), id);
    return this.mustGet(id);
  }

  /** Keep how a page reads (a read step), or with none forget it. */
  setSiteRead(id: string, read: unknown): Notebook {
    this.mustGet(id);
    const clean = cleanSiteRead(read);
    this.db.prepare('UPDATE notebooks SET site_read_json = ?, updated_at = ? WHERE id = ?').run(clean ? JSON.stringify(clean) : null, new Date().toISOString(), id);
    return this.mustGet(id);
  }

  setMeeting(id: string, meeting: NotebookMeeting | undefined): Notebook {
    this.mustGet(id);
    const m = cleanMeeting(meeting);
    this.db.prepare('UPDATE notebooks SET meeting_json = ?, updated_at = ? WHERE id = ?').run(m ? JSON.stringify(m) : null, new Date().toISOString(), id);
    return this.mustGet(id);
  }

  /** Keep the plan a write step wrote (none: forget it). Items you struck carry over, like the briefing's; `swap` keeps the version before as it was. */
  setPlan(id: string, plan: NotebookPlan | undefined, opts: { swap?: boolean } = {}): Notebook {
    const was = this.mustGet(id).plan;
    const next = withStruck(plan, was);
    const kept = !next ? undefined : opts.swap ? { ...next, ...(was?.previous ? { previous: was.previous } : {}) } : writtenBefore(was, next, (x) => x.items.map((i) => i.title));
    this.db.prepare('UPDATE notebooks SET plan_json = ?, updated_at = ? WHERE id = ?').run(kept ? JSON.stringify(kept) : null, new Date().toISOString(), id);
    return this.mustGet(id);
  }

  /** Keep the answer a write step wrote (none: forget it). Findings you struck carry over, like the briefing's; `swap` keeps the version before as it was. */
  setAnswer(id: string, answer: NotebookAnswer | undefined, opts: { swap?: boolean } = {}): Notebook {
    const was = this.mustGet(id).answer;
    const next = withStruck(answer, was);
    const kept = !next ? undefined : opts.swap ? { ...next, ...(was?.previous ? { previous: was.previous } : {}) } : writtenBefore(was, next, (x) => x.findings.map((f) => f.text));
    this.db.prepare('UPDATE notebooks SET answer_json = ?, updated_at = ? WHERE id = ?').run(kept ? JSON.stringify(kept) : null, new Date().toISOString(), id);
    return this.mustGet(id);
  }

  /** Keep what a write step wrote (none: forget it). */
  /**
   * Keep what was written (none removes it). The points you struck carry
   * over to a rewrite that doesn't name its own; `swap` (one point struck
   * and replaced) keeps the version before as it was.
   */
  setBriefing(id: string, briefing: NotebookBriefing | undefined, opts: { swap?: boolean } = {}): Notebook {
    const was = this.mustGet(id).briefing;
    const next = withStruck(briefing, was);
    const kept = !next ? undefined
      : opts.swap ? { ...next, ...(was?.previous ? { previous: was.previous } : {}) }
        : writtenBefore(was, next, (x) => x.points.map((p) => p.text));
    this.db.prepare('UPDATE notebooks SET briefing_json = ?, updated_at = ? WHERE id = ?').run(kept ? JSON.stringify(kept) : null, new Date().toISOString(), id);
    return this.mustGet(id);
  }

  saveAboutPhoto(id: string, who: NotebookAboutWho, sourceUrl: string, image: { contentType: string; bytes: Uint8Array }, kind: 'photo' | 'logo', from?: { page?: string; why?: string }): void {
    this.db.prepare(`INSERT INTO notebook_about_photos (notebook_id, who, source_url, content_type, bytes, kind, fetched_at, page_url, why) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(notebook_id, who) DO UPDATE SET source_url = excluded.source_url, content_type = excluded.content_type, bytes = excluded.bytes, kind = excluded.kind, fetched_at = excluded.fetched_at, page_url = excluded.page_url, why = excluded.why`)
      .run(id, who, sourceUrl, image.contentType, image.bytes, kind, new Date().toISOString(), from?.page ?? null, from?.why ?? null);
  }

  aboutPhoto(id: string, who: NotebookAboutWho): { contentType: string; bytes: Uint8Array; kind: 'photo' | 'logo'; sourceUrl: string; page?: string; why?: string } | undefined {
    const r = this.db.prepare('SELECT content_type, bytes, kind, source_url, page_url, why FROM notebook_about_photos WHERE notebook_id = ? AND who = ?').get(id, who) as { content_type: string; bytes: Uint8Array; kind: string; source_url: string; page_url: string | null; why: string | null } | undefined;
    return r ? { contentType: r.content_type, bytes: r.bytes, kind: r.kind === 'logo' ? 'logo' : 'photo', sourceUrl: r.source_url, ...(r.page_url ? { page: r.page_url } : {}), ...(r.why ? { why: r.why } : {}) } : undefined;
  }

  /** Not them: the picture goes, and is never kept for them again. */
  rejectAboutPhoto(id: string, who: NotebookAboutWho): boolean {
    const nb = this.get(id);
    const photo = this.aboutPhoto(id, who);
    if (!nb || !photo) return false;
    const one = nb.about?.[who];
    if (one) {
      const about: NotebookAbout = { ...nb.about, [who]: { ...one, rejectedPhotos: [...new Set([...(one.rejectedPhotos ?? []), photo.sourceUrl])].slice(-20) } };
      this.db.prepare('UPDATE notebooks SET about_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(about), new Date().toISOString(), id);
    }
    this.db.prepare('DELETE FROM notebook_about_photos WHERE notebook_id = ? AND who = ?').run(id, who);
    return true;
  }

  /** Which of them have a picture kept. */
  aboutPhotos(id: string): Set<NotebookAboutWho> {
    return new Set((this.db.prepare('SELECT who FROM notebook_about_photos WHERE notebook_id = ?').all(id) as Array<{ who: string }>).map((r) => r.who as NotebookAboutWho));
  }

  setLayout(id: string, layout: unknown, by?: string): Notebook {
    const was = this.mustGet(id);
    const clean = layout == null ? undefined : cleanLayout(layout);
    if (layout != null && !clean) {
      const why = layout && typeof layout === 'object' && 'components' in layout ? checkNotebookLayout((layout as { components: unknown }).components) : undefined;
      throw new Error(`That layout can't be drawn${why && !why.ok ? `: ${why.errors.slice(0, 3).join('; ')}` : ''}.`);
    }
    const now = new Date().toISOString();
    // The one it replaces, to undo to (the last 20).
    if (JSON.stringify(was.layout ?? null) !== JSON.stringify(clean ?? null)) {
      this.db.prepare('INSERT INTO notebook_layout_history (notebook_id, layout_json, replaced_at, by) VALUES (?, ?, ?, ?)').run(id, was.layout ? JSON.stringify(was.layout) : null, now, by ?? null);
      this.db.prepare('DELETE FROM notebook_layout_history WHERE notebook_id = ? AND id NOT IN (SELECT id FROM notebook_layout_history WHERE notebook_id = ? ORDER BY id DESC LIMIT 20)').run(id, id);
    }
    this.db.prepare('UPDATE notebooks SET layout_json = ?, layout_by = ?, updated_at = ? WHERE id = ?').run(clean ? JSON.stringify(clean) : null, by ?? null, now, id);
    // A Runbook page writes its runbook as the answer: a write step that writes a plan writes the answer now.
    if (clean?.preset === 'runbook' && was.steps?.some((x) => x.kind === 'write' && x.shape === 'plan')) {
      this.db.prepare('UPDATE notebooks SET steps_json = ? WHERE id = ?').run(JSON.stringify(was.steps.map((x) => runbookWrites(clean, x))), id);
    }
    return this.mustGet(id);
  }

  /**
   * How the notebook's TL;DR picture is drawn from now on (null: the standard
   * picture again). The one it replaces is kept to undo to (the last 10).
   * `updated_at` is left alone: the picture isn't the notebook.
   */
  /**
   * Whether the notebook shows its TL;DR card on its page, brief and PDF:
   * 'always', 'never', or 'auto' (only when it adds something: a chart, a
   * photo). `updated_at` is left alone.
   */
  setTldrCard(id: string, mode: 'auto' | 'always' | 'never'): Notebook {
    this.mustGet(id);
    this.db.prepare('UPDATE notebooks SET tldr_card = ? WHERE id = ?').run(mode === 'auto' ? null : mode, id);
    return this.mustGet(id);
  }

  setTldr(id: string, spec: unknown, now = new Date().toISOString()): Notebook {
    const was = this.mustGet(id);
    const clean = spec == null ? undefined : cleanTldrSpec(spec);
    if (spec != null && !clean) throw new Error("That isn't a way to draw the picture.");
    if (JSON.stringify(was.tldr ?? null) !== JSON.stringify(clean ?? null)) {
      this.db.prepare('INSERT INTO notebook_tldr_history (notebook_id, spec_json, replaced_at) VALUES (?, ?, ?)').run(id, was.tldr ? JSON.stringify(was.tldr) : null, now);
      this.db.prepare('DELETE FROM notebook_tldr_history WHERE notebook_id = ? AND id NOT IN (SELECT id FROM notebook_tldr_history WHERE notebook_id = ? ORDER BY id DESC LIMIT 10)').run(id, id);
    }
    this.db.prepare('UPDATE notebooks SET tldr_json = ? WHERE id = ?').run(clean ? JSON.stringify(clean) : null, id);
    return this.mustGet(id);
  }

  /** How many redraws of the TL;DR picture can be undone. */
  tldrUndos(id: string): number {
    return Number((this.db.prepare('SELECT COUNT(*) AS n FROM notebook_tldr_history WHERE notebook_id = ?').get(id) as { n: number }).n);
  }

  /** Put back the TL;DR picture the last redraw replaced; false when there's nothing to undo. */
  undoTldr(id: string): boolean {
    this.mustGet(id);
    const r = this.db.prepare('SELECT id, spec_json FROM notebook_tldr_history WHERE notebook_id = ? ORDER BY id DESC LIMIT 1').get(id) as { id: number; spec_json: string | null } | undefined;
    if (!r) return false;
    this.db.prepare('UPDATE notebooks SET tldr_json = ? WHERE id = ?').run(r.spec_json, id);
    this.db.prepare('DELETE FROM notebook_tldr_history WHERE id = ?').run(r.id);
    return true;
  }

  /** How many layout changes can be undone. */
  layoutUndos(id: string): number {
    return Number((this.db.prepare('SELECT COUNT(*) AS n FROM notebook_layout_history WHERE notebook_id = ?').get(id) as { n: number }).n);
  }

  /** Put back the layout the last change replaced; false when there's nothing to undo. */
  undoLayout(id: string): boolean {
    this.mustGet(id);
    const r = this.db.prepare('SELECT id, layout_json FROM notebook_layout_history WHERE notebook_id = ? ORDER BY id DESC LIMIT 1').get(id) as { id: number; layout_json: string | null } | undefined;
    if (!r) return false;
    // Undone by you: the notebook doesn't decide it again.
    this.db.prepare('UPDATE notebooks SET layout_json = ?, layout_by = ?, updated_at = ? WHERE id = ?').run(r.layout_json, 'you', new Date().toISOString(), id);
    this.db.prepare('DELETE FROM notebook_layout_history WHERE id = ?').run(r.id);
    return true;
  }

  /** What to check on each option before deciding (at most 8). */
  setChecks(id: string, list: readonly unknown[]): Notebook {
    this.mustGet(id);
    const checks: string[] = [];
    for (const c of list) {
      const s = typeof c === 'string' ? clipWords(c, CHECK_MAX) : '';
      if (s && !checks.some((x) => x.toLowerCase() === s.toLowerCase())) checks.push(s);
      if (checks.length === 8) break;
    }
    this.db.prepare('UPDATE notebooks SET checks_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(checks), new Date().toISOString(), id);
    return this.mustGet(id);
  }

  /**
   * Set the notebook's steps (at most 6; an empty list removes them). A step
   * keeps its status and tries when its id is kept.
   */
  setSteps(id: string, list: readonly unknown[]): Notebook {
    const nb = this.mustGet(id);
    // A source step's facts, by key or label, as the notebook's field keys (unknown ones dropped).
    const steps = cleanSteps(list, nb.steps).map((step) => {
      if (!step.facts) return step;
      const keys = [...new Set(step.facts.map((f) => nb.fields.find((x) => x.key.toLowerCase() === f.toLowerCase() || x.label.toLowerCase() === f.toLowerCase())?.key).filter((k): k is string => !!k))];
      const { facts: _f, ...rest } = step;
      return keys.length ? { ...rest, facts: keys } : rest;
    }).map((step) => runbookWrites(nb.layout, step));
    this.db.prepare('UPDATE notebooks SET steps_json = ?, updated_at = ? WHERE id = ?').run(steps.length ? JSON.stringify(steps) : null, new Date().toISOString(), id);
    return this.mustGet(id);
  }

  /** Change one step's status, tries or note. */
  updateStep(id: string, stepId: string, patch: Partial<Pick<NotebookStep, 'status' | 'tries' | 'note' | 'agentId' | 'stalled' | 'movedOn' | 'top' | 'why' | 'blocked'>>, now = new Date().toISOString()): Notebook {
    const nb = this.mustGet(id);
    const steps = (nb.steps ?? []).map((s) => {
      if (s.id !== stepId) return s;
      const next: NotebookStep = { ...s, ...patch };
      if (patch.status === 'done') next.doneAt = now;
      else if (patch.status) delete next.doneAt;
      // A new status starts clean unless the patch says otherwise.
      if (patch.status && patch.stalled === undefined) delete next.stalled;
      if (patch.status && patch.movedOn === undefined) delete next.movedOn;
      // Why it came out short stays while it's stuck or moved on from; it goes when it runs again.
      if (patch.status && patch.why === undefined && !(patch.status === 'done' && next.movedOn)) delete next.why;
      // Why it couldn't start goes once it does anything else (or when the patch empties it).
      if ((patch.status && patch.blocked === undefined) || patch.blocked === '') delete next.blocked;
      return next;
    });
    if (!steps.some((s) => s.id === stepId)) throw new Error(`No step "${stepId}".`);
    this.db.prepare('UPDATE notebooks SET steps_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(cleanSteps(steps)), now, id);
    return patch.status === 'done' ? this.autoMeetCriteria(id).nb : this.mustGet(id);
  }

  /**
   * Keep short labels for a field's values (merged into what it has: a value
   * already labelled keeps its label). Labels are trimmed to 24 characters.
   */
  setFacetLabels(id: string, key: string, labels: Record<string, string>, now = new Date().toISOString()): Notebook {
    const nb = this.mustGet(id);
    const cur = nb.facets?.[key]?.labels ?? {};
    const clean: Record<string, string> = { ...cur };
    for (const [v, l] of Object.entries(labels)) {
      const t = typeof l === 'string' ? l.replace(/\s+/g, ' ').trim().slice(0, 24).trim() : '';
      if (v && t && !clean[v]) clean[v] = t;
    }
    const facets = { ...(nb.facets ?? {}), [key]: { labels: clean, at: now } };
    this.db.prepare('UPDATE notebooks SET facets_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(facets), now, id);
    return this.mustGet(id);
  }

  /** Grouping a field's values failed: not tried again for a while. */
  markFacetsFailed(id: string, key: string, now = new Date().toISOString()): void {
    const nb = this.mustGet(id);
    const prev = nb.facets?.[key] ?? { labels: {}, at: now };
    const facets = { ...(nb.facets ?? {}), [key]: { ...prev, failedAt: now } };
    this.db.prepare('UPDATE notebooks SET facets_json = ? WHERE id = ?').run(JSON.stringify(facets), id);
  }

  /**
   * Keep sua's tags for a notebook (and who or what it's about), with the key
   * they were made from. What you added or removed stays. `updated_at` is
   * left alone: tagging isn't a change to the notebook, and the list sorts by it.
   */
  setAutoTags(id: string, tags: { tags: readonly unknown[]; subject?: string }, now = new Date().toISOString()): Notebook {
    const nb = this.mustGet(id);
    const auto = [...new Set(tags.tags.map(cleanTag).filter(Boolean))].slice(0, MAX_AUTO_TAGS);
    const subject = (tags.subject ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
    const next: NotebookTags = { auto, added: nb.tags?.added ?? [], removed: nb.tags?.removed ?? [], ...(subject ? { subject } : {}), key: notebookTagKey(nb), at: now };
    this.db.prepare('UPDATE notebooks SET tags_json = ? WHERE id = ?').run(JSON.stringify(next), id);
    return this.mustGet(id);
  }

  /** Tagging a notebook failed: not tried again for a day. */
  markTagsFailed(id: string, now = new Date().toISOString()): void {
    const nb = this.mustGet(id);
    const next: NotebookTags = { auto: [], added: [], removed: [], ...(nb.tags ?? {}), failedAt: now };
    this.db.prepare('UPDATE notebooks SET tags_json = ? WHERE id = ?').run(JSON.stringify(next), id);
  }

  /**
   * Your change to a notebook's tags, one at a time. `add`: a tag of yours
   * (one you removed comes back; one sua already gave it changes nothing).
   * `remove`: yours is dropped, sua's is kept off even when it's tagged
   * again. `restore`: put back one of sua's you removed. `updated_at` is
   * left alone, as for sua's tags.
   */
  setUserTags(id: string, change: { add?: string; remove?: string; restore?: string }): Notebook {
    const nb = this.mustGet(id);
    const t: NotebookTags = { auto: [...(nb.tags?.auto ?? [])], added: [...(nb.tags?.added ?? [])], removed: [...(nb.tags?.removed ?? [])], ...(nb.tags?.subject ? { subject: nb.tags.subject } : {}), ...(nb.tags?.key ? { key: nb.tags.key } : {}), ...(nb.tags?.at ? { at: nb.tags.at } : {}), ...(nb.tags?.failedAt ? { failedAt: nb.tags.failedAt } : {}) };
    const drop = (list: string[], tag: string) => { const i = list.indexOf(tag); if (i >= 0) list.splice(i, 1); return i >= 0; };
    if (change.add !== undefined) {
      const tag = cleanTag(change.add);
      if (!tag) throw new Error('A tag is 1 to 3 plain words, at most 24 characters.');
      if (!drop(t.removed, tag) && !t.auto.includes(tag) && !t.added.includes(tag)) {
        if (t.added.length >= MAX_USER_TAGS) throw new Error(`A notebook takes up to ${String(MAX_USER_TAGS)} tags of your own. Remove one first.`);
        t.added.push(tag);
      }
    }
    if (change.remove !== undefined) {
      const tag = cleanTag(change.remove);
      if (tag && !drop(t.added, tag) && t.auto.includes(tag) && !t.removed.includes(tag)) t.removed.push(tag);
    }
    if (change.restore !== undefined) drop(t.removed, cleanTag(change.restore));
    this.db.prepare('UPDATE notebooks SET tags_json = ? WHERE id = ?').run(JSON.stringify(t), id);
    return this.mustGet(id);
  }

  /** Give a notebook another's tags as they are (a notebook run again keeps them, yours included). */
  copyTags(fromId: string, toId: string): void {
    const from = this.get(fromId);
    if (!from?.tags || !this.get(toId)) return;
    this.db.prepare('UPDATE notebooks SET tags_json = ? WHERE id = ?').run(JSON.stringify(from.tags), toId);
  }

  /** What the check step found when it looked for a source's quote on its page (ADR-0082). */
  setEntryTrace(notebookId: string, entryId: string, status: SourceTraceStatus): NotebookEntry | undefined {
    const now = new Date().toISOString();
    const r = this.db.prepare("UPDATE notebook_entries SET trace_json = ? WHERE id = ? AND notebook_id = ? AND kind = 'evidence'").run(JSON.stringify({ status, at: now }), entryId, notebookId);
    if (!r.changes) return undefined;
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(now, notebookId);
    return this.entries(notebookId, 1000).find((e) => e.id === entryId);
  }

  /** Tick (or untick) one of the notebook's checks for an option. */
  checkOption(notebookId: string, entryId: string, item: string, done: boolean): NotebookEntry {
    const e = this.mustGetOption(notebookId, entryId);
    const set = new Set(e.checked ?? []);
    if (done) set.add(item); else set.delete(item);
    const now = new Date().toISOString();
    this.db.prepare('UPDATE notebook_entries SET checked_json = ? WHERE id = ?').run(JSON.stringify([...set]), e.id);
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(now, notebookId);
    return this.mustGetOption(notebookId, entryId);
  }

  /**
   * A check an option failed that doesn't rule it out (you chose it): kept
   * with the reason, so the check counts as done. False when it was already
   * recorded.
   */
  failCheck(notebookId: string, entryId: string, check: string, reason: string): boolean {
    const e = this.mustGetOption(notebookId, entryId);
    const failed = { ...(e.failedChecks ?? {}) };
    if (Object.keys(failed).some((c) => c.toLowerCase() === check.toLowerCase())) return false;
    failed[check] = reason.slice(0, 300);
    this.db.prepare('UPDATE notebook_entries SET failed_checks_json = ? WHERE id = ?').run(JSON.stringify(failed), e.id);
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), notebookId);
    return true;
  }

  /**
   * Forget an option's results for these checks (ticked or failed), so they
   * count as left to check: a fact they rested on was corrected.
   */
  clearChecks(notebookId: string, entryId: string, checks: readonly string[]): NotebookEntry {
    const e = this.mustGetOption(notebookId, entryId);
    const drop = new Set(checks.map((c) => c.trim().toLowerCase()));
    const checked = (e.checked ?? []).filter((c) => !drop.has(c.trim().toLowerCase()));
    const failed = Object.fromEntries(Object.entries(e.failedChecks ?? {}).filter(([c]) => !drop.has(c.trim().toLowerCase())));
    this.db.prepare('UPDATE notebook_entries SET checked_json = ?, failed_checks_json = ? WHERE id = ?').run(JSON.stringify(checked), Object.keys(failed).length ? JSON.stringify(failed) : null, e.id);
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), notebookId);
    return this.mustGetOption(notebookId, entryId);
  }

  /** What searches said about an option over time, oldest first; a correction says who made it (`correctedBy`). */
  sightings(entryId: string): Array<{ at: string; runId?: string; correctedBy?: string; data: Record<string, NotebookFieldValue> }> {
    return (this.db.prepare('SELECT * FROM notebook_sightings WHERE entry_id = ? ORDER BY at').all(entryId) as Array<Record<string, unknown>>).map((r) => ({
      at: String(r.at), ...(r.run_id ? { runId: String(r.run_id) } : {}), ...(r.corrected_by ? { correctedBy: String(r.corrected_by) } : {}),
      data: (() => { try { return JSON.parse(String(r.data_json ?? '{}')) as Record<string, NotebookFieldValue>; } catch { return {}; } })(),
    }));
  }

  /**
   * How many searches by the agent that found an option have run since it
   * was last seen, and found other options but not this one.
   */
  missedSearches(notebookId: string, e: Pick<NotebookEntry, 'by' | 'lastSeenAt' | 'createdAt'>): number {
    if (!e.by.startsWith('agent:')) return 0;
    const r = this.db.prepare('SELECT COUNT(*) AS n FROM notebook_searches WHERE notebook_id = ? AND agent_id = ? AND at > ? AND found > 0')
      .get(notebookId, e.by.slice('agent:'.length), e.lastSeenAt ?? e.createdAt) as { n: number };
    return Number(r.n);
  }

  /**
   * When the last run that found options started: the newest time an agent
   * found or re-found one, taken back to the start of the pass it was part of
   * (a step or pipeline run of several agents counts as one), else of its
   * search. A run that only filed notes, or an option you added, doesn't
   * count. Undefined before any agent found one.
   */
  lastFindAt(notebookId: string): string | undefined {
    const r = this.db.prepare("SELECT MAX(COALESCE(last_seen_at, created_at)) AS at FROM notebook_entries WHERE notebook_id = ? AND kind = 'option' AND by LIKE 'agent:%'")
      .get(notebookId) as { at: string | null } | undefined;
    const at = r?.at ?? undefined;
    if (!at) return undefined;
    const p = this.db.prepare('SELECT started_at FROM notebook_passes WHERE notebook_id = ? AND started_at <= ? AND (finished_at IS NULL OR finished_at >= ?) ORDER BY started_at DESC LIMIT 1')
      .get(notebookId, at, at) as { started_at: string } | undefined;
    if (p) return p.started_at;
    const sr = this.db.prepare('SELECT at FROM notebook_searches WHERE notebook_id = ? AND at <= ? ORDER BY at DESC LIMIT 1').get(notebookId, at) as { at: string } | undefined;
    return sr?.at ?? at;
  }

  /** An option's kept picture, if there is one: its own photo, a representative one, or an illustration. */
  photo(entryId: string): { contentType: string; bytes: Uint8Array; sourceUrl: string; kind: NotebookPhotoKind; what?: string; fetchedAt: string } | undefined {
    const r = this.db.prepare('SELECT * FROM notebook_photos WHERE entry_id = ? AND bytes IS NOT NULL').get(entryId) as Record<string, unknown> | undefined;
    return r ? { contentType: String(r.content_type), bytes: r.bytes as Uint8Array, sourceUrl: String(r.source_url), kind: (String(r.kind ?? 'listing') as NotebookPhotoKind), ...(r.what ? { what: String(r.what) } : {}), fetchedAt: String(r.fetched_at) } : undefined;
  }

  /**
   * The picture that stands for a notebook: an option still in the running
   * with a kept picture, its own photo before a representative one before a
   * drawing, newest first. Undefined when none has one.
   */
  coverPhoto(notebookId: string): { entryId: string; kind: NotebookPhotoKind; shape?: ImageShape } | undefined {
    const r = this.db.prepare(`SELECT e.id AS id, p.kind AS kind FROM notebook_entries e JOIN notebook_photos p ON p.entry_id = e.id AND p.bytes IS NOT NULL
      WHERE e.notebook_id = ? AND e.kind = 'option' AND e.ruled_out_at IS NULL
      ORDER BY CASE p.kind WHEN 'listing' THEN 0 WHEN 'representative' THEN 1 WHEN 'logo' THEN 1 ELSE 2 END, e.created_at DESC LIMIT 1`).get(notebookId) as { id: string; kind: string } | undefined;
    if (!r) return undefined;
    const kind = (r.kind ?? 'listing') as NotebookPhotoKind;
    const shape = kind === 'logo' ? this.photoShape(r.id) : undefined;
    return { entryId: r.id, kind, ...(shape ? { shape } : {}) };
  }

  /** A kept picture's shape from its header (a wordmark logo is wide), when it says. */
  photoShape(entryId: string): ImageShape | undefined {
    const r = this.db.prepare('SELECT substr(bytes, 1, 65536) AS head FROM notebook_photos WHERE entry_id = ? AND bytes IS NOT NULL').get(entryId) as { head?: Uint8Array } | undefined;
    return r?.head ? imageShape(r.head) : undefined;
  }

  /** What kind of picture an option has, if any. */
  photoKind(entryId: string): NotebookPhotoKind | undefined {
    const r = this.db.prepare('SELECT kind FROM notebook_photos WHERE entry_id = ? AND bytes IS NOT NULL').get(entryId) as { kind?: string } | undefined;
    return r ? (String(r.kind ?? 'listing') as NotebookPhotoKind) : undefined;
  }

  /** Options with no picture yet (or only an illustration, retried daily), not ruled out. */
  pictureCandidates(notebookId: string, limit = 8): NotebookEntry[] {
    // No picture and never tried; or only an illustration, last tried over a day ago (a real photo may fetch now).
    const dayAgo = new Date(Date.now() - 24 * 3600_000).toISOString();
    const rows = this.db.prepare(`SELECT e.* FROM notebook_entries e LEFT JOIN notebook_photos p ON p.entry_id = e.id AND p.bytes IS NOT NULL
      WHERE e.notebook_id = ? AND e.kind = 'option' AND e.ruled_out_at IS NULL
        AND ((p.entry_id IS NULL AND e.picture_tried_at IS NULL) OR (p.kind = 'illustration' AND (e.picture_tried_at IS NULL OR e.picture_tried_at < ?)))
      ORDER BY e.created_at DESC LIMIT ?`).all(notebookId, dayAgo, limit) as Array<Record<string, unknown>>;
    return rows.map((r) => this.toEntry(r));
  }

  /** Example photos that are a company's logo (the picture agent said so), kept as logos. Returns how many. */
  relabelLogos(notebookId: string): number {
    return Number(this.db.prepare("UPDATE notebook_photos SET kind = 'logo' WHERE notebook_id = ? AND kind = 'representative' AND bytes IS NOT NULL AND lower(coalesce(what, '')) LIKE '%logo%'").run(notebookId).changes);
  }

  /** Note that a representative picture was tried for these options. */
  markPictureTried(entryIds: readonly string[]): void {
    const now = new Date().toISOString();
    const st = this.db.prepare('UPDATE notebook_entries SET picture_tried_at = ? WHERE id = ?');
    for (const id of entryIds) st.run(now, id);
  }

  hasPhoto(entryId: string): boolean {
    return !!this.db.prepare('SELECT 1 FROM notebook_photos WHERE entry_id = ? AND bytes IS NOT NULL').get(entryId);
  }

  /**
   * Add a picture an agent made (a graphic, an artboard) to a notebook: a note
   * saying what it is and who made it, holding the image. Only pictures a page
   * can show safely (PNG, JPEG, GIF, WebP), up to 10 MB. A run's picture already
   * in that answer is given back, not added again.
   */
  addPicture(notebookId: string, input: { title: string; body?: string; by: string; runId?: string; contentType: string; bytes: Uint8Array }): NotebookEntry {
    const type = input.contentType.toLowerCase();
    if (!NOTEBOOK_PICTURE_TYPES.includes(type)) throw new Error('Only a PNG, JPEG, GIF or WebP picture can be added.');
    if (!input.bytes.length || input.bytes.length > NOTEBOOK_PICTURE_MAX_BYTES) throw new Error('That picture is empty or over 10 MB.');
    // A run's picture is added to an answer once.
    if (input.runId) {
      const had = this.picturesFromRun(input.runId).find((p) => p.notebookId === notebookId);
      const entry = had ? this.entries(notebookId, 100000).find((e) => e.id === had.entryId) : undefined;
      if (entry) return entry;
    }
    const entry = this.addEntry(notebookId, { kind: 'note', title: input.title, body: input.body, by: input.by, ...(input.runId ? { runId: input.runId } : {}) });
    this.savePhoto(notebookId, entry.id, input.runId ? `/runs/${input.runId}` : 'added', { contentType: type, bytes: input.bytes }, { kind: 'listing', what: entry.title });
    this.touch(notebookId);
    return entry;
  }

  /** The answers a run's picture was added to (addPicture), by notebook id. */
  picturesFromRun(runId: string): Array<{ notebookId: string; entryId: string }> {
    return (this.db.prepare(`SELECT e.notebook_id AS notebookId, e.id AS entryId FROM notebook_entries e JOIN notebook_photos p ON p.entry_id = e.id AND p.bytes IS NOT NULL
      WHERE e.run_id = ? AND e.kind = 'note' ORDER BY e.created_at`).all(runId) as Array<{ notebookId: string; entryId: string }>);
  }

  /** The notes holding a picture someone added (addPicture), oldest first. */
  pictureNoteIds(notebookId: string): string[] {
    return (this.db.prepare(`SELECT e.id AS id FROM notebook_entries e JOIN notebook_photos p ON p.entry_id = e.id AND p.bytes IS NOT NULL
      WHERE e.notebook_id = ? AND e.kind = 'note' ORDER BY e.created_at`).all(notebookId) as Array<{ id: string }>).map((r) => r.id);
  }

  /** Keep the TL;DR picture as the dashboard just drew it (the standard, light one); one per notebook, the newest. */
  saveTldrPng(id: string, bytes: Uint8Array, now = new Date().toISOString()): void {
    if (!bytes.length || bytes.length > NOTEBOOK_PICTURE_MAX_BYTES) return;
    this.db.prepare('INSERT INTO notebook_tldr_png (notebook_id, drawn_at, bytes) VALUES (?, ?, ?) ON CONFLICT(notebook_id) DO UPDATE SET drawn_at = excluded.drawn_at, bytes = excluded.bytes').run(id, now, bytes);
  }

  /** The TL;DR picture as last drawn, and when; undefined when the dashboard hasn't drawn one. */
  tldrPng(id: string): { bytes: Uint8Array; drawnAt: string } | undefined {
    const r = this.db.prepare('SELECT drawn_at, bytes FROM notebook_tldr_png WHERE notebook_id = ?').get(id) as { drawn_at: string; bytes: Uint8Array } | undefined;
    return r ? { bytes: r.bytes, drawnAt: r.drawn_at } : undefined;
  }

  /** Keep a photo (or remember that this address didn't give one, so it isn't tried again). */
  savePhoto(notebookId: string, entryId: string, sourceUrl: string, result: { contentType: string; bytes: Uint8Array } | { error: string }, opts: { kind?: NotebookPhotoKind; what?: string } = {}): void {
    const ok = 'bytes' in result;
    // A listing that gave no photo never replaces a picture it already has (an
    // example photo or a drawing): just remember that address was tried.
    if (!ok) {
      const had = this.db.prepare('SELECT kind FROM notebook_photos WHERE entry_id = ? AND bytes IS NOT NULL').get(entryId) as { kind: string } | undefined;
      if (had && had.kind !== 'listing') {
        this.db.prepare('UPDATE notebook_photos SET tried_url = ?, error = ? WHERE entry_id = ?').run(sourceUrl, result.error.slice(0, 200), entryId);
        return;
      }
    }
    this.db.prepare(`INSERT INTO notebook_photos (entry_id, notebook_id, source_url, content_type, bytes, fetched_at, error, kind, what, tried_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
      ON CONFLICT(entry_id) DO UPDATE SET source_url = excluded.source_url, content_type = excluded.content_type, bytes = excluded.bytes, fetched_at = excluded.fetched_at, error = excluded.error, kind = excluded.kind, what = excluded.what, tried_url = excluded.tried_url`)
      .run(entryId, notebookId, sourceUrl, ok ? result.contentType : null, ok ? result.bytes : null, new Date().toISOString(), ok ? null : result.error.slice(0, 200), opts.kind ?? 'listing', opts.what?.slice(0, 160) ?? null);
  }

  /**
   * Options worth a photo try: no listing photo yet (an example photo or a
   * drawing doesn't count), and not already tried at this address (its image
   * field, else its listing link). Ruled-out options are skipped.
   */
  photoCandidates(notebookId: string, limit = 12): Array<{ entry: NotebookEntry; image?: string; link?: string }> {
    const nb = this.mustGet(notebookId);
    const imageKey = nb.fields.find((f) => f.role === 'image')?.key;
    const tried = new Map((this.db.prepare('SELECT entry_id, source_url, kind, tried_url, bytes IS NOT NULL AS ok FROM notebook_photos WHERE notebook_id = ?').all(notebookId) as Array<{ entry_id: string; source_url: string; kind: string; tried_url: string | null; ok: number }>)
      .map((r) => [r.entry_id, r]));
    const out: Array<{ entry: NotebookEntry; image?: string; link?: string }> = [];
    for (const e of this.entries(notebookId, 1000)) {
      if (e.kind !== 'option' || e.ruledOut) continue;
      const image = imageKey && typeof e.data?.[imageKey] === 'string' ? String(e.data[imageKey]) : undefined;
      const link = optionLink(nb.fields, e.data);
      const source = image ?? link;
      if (!source) continue;
      const t = tried.get(e.id);
      if (t && ((t.ok && t.kind === 'listing') || t.source_url === source || t.tried_url === source)) continue;
      out.push({ entry: e, ...(image ? { image } : {}), ...(link ? { link } : {}) });
      if (out.length === limit) break;
    }
    return out;
  }

  /** Bring a ruled-out option back, at the stage it was at. */
  reinstate(notebookId: string, entryId: string): NotebookEntry {
    const e = this.mustGetOption(notebookId, entryId);
    this.db.prepare('UPDATE notebook_entries SET ruled_out_at = NULL, ruled_out_reason = NULL, ruled_out_by = NULL, ruled_out_stage = NULL, ruled_out_gone = NULL WHERE id = ?').run(e.id);
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), notebookId);
    return this.mustGetOption(notebookId, entryId);
  }

  /**
   * Pick one option (or take the pick back) without closing the notebook:
   * "I bought this one", while you keep looking. The open decide step is
   * done once there are as many picks as it wants, and open again when a
   * pick taken back leaves it short.
   */
  choose(notebookId: string, entryId: string, on = true): NotebookEntry {
    const e = this.mustGetOption(notebookId, entryId);
    if (on && e.ruledOut) throw new Error(`${e.title} was ruled out. Bring it back first.`);
    const now = new Date().toISOString();
    this.db.prepare('UPDATE notebook_entries SET chosen_at = ? WHERE id = ?').run(on ? (e.chosenAt ?? now) : null, e.id);
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(now, notebookId);
    const nb = this.mustGet(notebookId);
    const options = this.entries(notebookId, 1000).filter((x) => x.kind === 'option' && !x.ruledOut);
    const picks = options.filter((x) => x.chosenAt).length;
    const step = nb.status === 'active' ? nb.steps?.find((s) => s.kind === 'decide') : undefined;
    if (step) {
      const want = step.target ?? Math.min(options.length, 5);
      if (step.status !== 'done' && picks >= Math.max(1, want)) this.updateStep(notebookId, step.id, { status: 'done', note: `${String(picks)} chosen` }, now);
      else if (step.status === 'done' && picks < Math.max(1, want)) this.updateStep(notebookId, step.id, { status: 'todo', note: picks ? `${String(picks)} chosen` : undefined }, now);
    }
    return this.mustGetOption(notebookId, entryId);
  }

  private addSighting(entryId: string, notebookId: string, runId: string | undefined, at: string, data: Record<string, NotebookFieldValue>): void {
    if (Object.keys(data).length === 0) return;
    this.db.prepare('INSERT INTO notebook_sightings (entry_id, notebook_id, run_id, at, data_json) VALUES (?, ?, ?, ?, ?)')
      .run(entryId, notebookId, runId ?? null, at, JSON.stringify(data));
  }

  private mustGetOption(notebookId: string, entryId: string): NotebookEntry {
    const row = this.db.prepare("SELECT * FROM notebook_entries WHERE id = ? AND notebook_id = ? AND kind = 'option'").get(entryId, notebookId) as Record<string, unknown> | undefined;
    if (!row) throw new Error('No such option in this notebook.');
    return this.toEntry(row);
  }

  /** Mark the notebook changed (so an open page redraws). */
  touch(id: string): void {
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), id);
  }

  /**
   * Choose the notebook's own picture (its bytes, kept here, and where it's
   * from), or clear it (undefined) so its sources' photos lead again.
   */
  setChosenPhoto(id: string, chosen: { bytes: Uint8Array; contentType: string; image: string; page?: string; credit?: string; alt?: string } | undefined): Notebook {
    this.mustGet(id);
    const now = new Date().toISOString();
    if (!chosen) {
      this.db.prepare('DELETE FROM notebook_photos WHERE entry_id = ?').run(chosenPhotoId(id));
      this.db.prepare('UPDATE notebooks SET photo_json = NULL, updated_at = ? WHERE id = ?').run(now, id);
      return this.mustGet(id);
    }
    this.savePhoto(id, chosenPhotoId(id), chosen.image, { contentType: chosen.contentType, bytes: chosen.bytes }, { kind: 'listing', ...(chosen.alt ? { what: chosen.alt } : {}) });
    const keep = (x: string | undefined, n: number) => (x ? x.replace(/\s+/g, ' ').trim().slice(0, n) : undefined);
    const photo: NotebookChosenPhoto = { image: chosen.image, ...(keep(chosen.page, 500) ? { page: keep(chosen.page, 500) } : {}), ...(keep(chosen.credit, 200) ? { credit: keep(chosen.credit, 200) } : {}), ...(keep(chosen.alt, 200) ? { alt: keep(chosen.alt, 200) } : {}), at: now };
    this.db.prepare('UPDATE notebooks SET photo_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(photo), now, id);
    return this.mustGet(id);
  }

  /** Mark a notebook as a copy an experiment made to run: it stays out of lists, and says whose it is. */
  /** Say who or what it is a briefing on (undefined: it isn't one). */
  setBriefOn(id: string, subject: unknown): Notebook {
    const clean = cleanSubject(subject);
    this.db.prepare('UPDATE notebooks SET brief_on_json = ?, updated_at = ? WHERE id = ?').run(clean ? JSON.stringify(clean) : null, new Date().toISOString(), id);
    return this.mustGet(id);
  }

  setExperimentRun(id: string, run: { experimentId: string; label: string }): void {
    this.db.prepare('UPDATE notebooks SET experiment_run_json = ? WHERE id = ?').run(JSON.stringify({ experimentId: run.experimentId, label: run.label.slice(0, 200) }), id);
  }

  /** Make this the notebook that shows an experiment's results (null: it no longer does). */
  setExperiment(id: string, experimentId: string | null): void {
    this.db.prepare('UPDATE notebooks SET experiment_id = ?, updated_at = ? WHERE id = ?').run(experimentId, new Date().toISOString(), id);
  }

  /** The notebook that shows this experiment's results, if one does (an archived one counts: Restore brings it back). */
  forExperiment(experimentId: string): Notebook | undefined {
    const r = this.db.prepare('SELECT id FROM notebooks WHERE experiment_id = ? ORDER BY archived_at IS NOT NULL, created_at DESC LIMIT 1').get(experimentId) as { id: string } | undefined;
    return r ? this.get(r.id) : undefined;
  }

  /** Note that setup ran (or was tried) for this notebook. */
  markSetup(id: string): void {
    this.db.prepare('UPDATE notebooks SET setup_at = ? WHERE id = ?').run(new Date().toISOString(), id);
  }

  /** Does it need setting up: options to compare, but no fields yet, and setup not tried? */
  needsSetup(id: string): boolean {
    const nb = this.get(id);
    if (!nb || nb.fields.length > 0 || nb.setupAt) return false;
    return !!this.db.prepare("SELECT 1 FROM notebook_entries WHERE notebook_id = ? AND kind = 'option' LIMIT 1").get(id);
  }

  /**
   * Give an option it already has its facts (and a fingerprint if it has
   * none), e.g. when the notebook gets its fields. Known facts are kept unless
   * a new value is given.
   */
  setOptionFacts(notebookId: string, entryId: string, data: Record<string, unknown>, fingerprint?: string): NotebookEntry | undefined {
    const nb = this.mustGet(notebookId);
    const row = this.db.prepare("SELECT * FROM notebook_entries WHERE id = ? AND notebook_id = ? AND kind = 'option'").get(entryId, notebookId) as Record<string, unknown> | undefined;
    if (!row) return undefined;
    const e = this.toEntry(row);
    // Facts that contradict what the option's own text says belong to another
    // option (a model can mix up ids): keep only what the text states.
    const facts = splitFacts(data);
    const given = cleanData(facts.values, nb.fields);
    const stated = withoutTextLink(readOptionText(`${e.title}\n${e.body}`, nb.fields), nb.fields, { ...(e.data ?? {}), ...given });
    // When they agree, the text's figure wins (rounded or not), except over a
    // range it falls in: "from $170k" doesn't replace $170k–$200k.
    const clean = contradicts(given, stated) ? stated : { ...given, ...Object.fromEntries(Object.entries(stated).filter(([k, v]) => !(isRange(given[k]) && !isRange(v)))) };
    const merged = { ...(e.data ?? {}), ...clean };
    // A fact the option's own text states needs no source; a given one keeps its own.
    const meta = cleanFactMeta(facts.meta, Object.fromEntries(Object.entries(clean).filter(([k]) => !(k in stated))));
    const mergedMeta = mergeFactMeta(e.factMeta, clean, meta);
    const fp = e.fingerprint ?? optionFingerprint(fingerprint, merged, nb.fields);
    this.db.prepare('UPDATE notebook_entries SET data_json = ?, fact_meta_json = ?, fingerprint = ? WHERE id = ?')
      .run(Object.keys(merged).length ? JSON.stringify(merged) : null, mergedMeta ? JSON.stringify(mergedMeta) : null, fp ?? null, e.id);
    return { ...e, ...(Object.keys(merged).length ? { data: merged } : {}), ...(mergedMeta ? { factMeta: mergedMeta } : { factMeta: undefined }), ...(fp ? { fingerprint: fp } : {}) };
  }

  /**
   * Correct an option's facts on someone's word ("the price is $136.64"):
   * the given facts replace what it has (their sources and estimate marks
   * go, unless given), and the correction is kept in its history, so it
   * wins over the option's own text and over what searches said before.
   * Returns the option and the facts that changed, with their old values.
   */
  correctOption(notebookId: string, entryId: string, data: Record<string, unknown>, by = 'you'): { entry: NotebookEntry; changed: Array<{ key: string; from?: NotebookFieldValue; to: NotebookFieldValue }> } {
    const nb = this.mustGet(notebookId);
    const e = this.mustGetOption(notebookId, entryId);
    const facts = splitFacts(data);
    const values = cleanData(facts.values, nb.fields);
    const prev = e.data ?? {};
    const changed = Object.entries(values)
      .filter(([k, v]) => JSON.stringify(prev[k]) !== JSON.stringify(v))
      .map(([key, to]) => ({ key, ...(prev[key] !== undefined ? { from: prev[key] } : {}), to }));
    if (!changed.length) return { entry: e, changed };
    const merged = { ...prev, ...values };
    const meta = mergeFactMeta(e.factMeta, values, cleanFactMeta(facts.meta, values));
    const now = new Date().toISOString();
    this.db.prepare('UPDATE notebook_entries SET data_json = ?, fact_meta_json = ? WHERE id = ?').run(JSON.stringify(merged), meta ? JSON.stringify(meta) : null, e.id);
    this.db.prepare('INSERT INTO notebook_sightings (entry_id, notebook_id, run_id, at, data_json, corrected_by) VALUES (?, ?, NULL, ?, ?, ?)')
      .run(e.id, notebookId, now, JSON.stringify(Object.fromEntries(changed.map((c) => [c.key, c.to]))), by);
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(now, notebookId);
    return { entry: this.mustGetOption(notebookId, entryId), changed };
  }

  /**
   * Repair options whose facts contradict their own text (the year, price or
   * measure it states): the text wins, unless a later search found this same
   * option again and saw newer facts (a price change): those win over the
   * text it was filed with. Returns how many were repaired.
   */
  reconcileOptionFacts(notebookId: string): number {
    const nb = this.mustGet(notebookId);
    if (nb.fields.length === 0) return 0;
    let n = 0;
    for (const e of this.entries(notebookId, 1000)) {
      if (e.kind !== 'option' || !e.data) continue;
      const stated = readOptionText(`${e.title}\n${e.body}`, nb.fields);
      // The first sighting is the filing the text describes; later ones matched this option by its fingerprint.
      // A correction (you, or sua on your word) always counts.
      const later = this.sightings(e.id).filter((x, i) => i > 0 || x.correctedBy).reduce<Record<string, NotebookFieldValue>>((acc, x) => ({ ...acc, ...cleanData(x.data, nb.fields) }), {});
      const expected = { ...stated, ...later };
      if (!contradicts(e.data, expected)) {
        // Facts an earlier repair took away by mistake (a salary range read as its
        // first number "contradicted" the range): the filing had them, and they
        // agree with the text, so they come back.
        // Only that case: what's left is just what the text states, with a
        // range field cut to one number.
        const data = e.data;
        const cut = nb.fields.some((f) => f.range && typeof data[f.key] === 'number')
          && Object.keys(data).every((k) => k in stated);
        const filed = cut ? this.sightings(e.id)[0] : undefined;
        const full = filed && !filed.correctedBy ? { ...cleanData(filed.data, nb.fields), ...later } : undefined;
        if (full && Object.keys(full).length > Object.keys(data).length && !contradicts(full, expected)
          && nb.fields.some((f) => f.range && isRange(full[f.key]) && typeof data[f.key] === 'number')
          && Object.entries(data).every(([k, v]) => full[k] !== undefined && (agrees(full[k], v) || agrees(v, full[k])))) {
          this.db.prepare('UPDATE notebook_entries SET data_json = ? WHERE id = ?').run(JSON.stringify(full), e.id);
          n++;
        }
        continue;
      }
      const linkKey = nb.fields.find((f) => f.role === 'link')?.key;
      const keep = linkKey && expected[linkKey] === undefined && e.data[linkKey] !== undefined && typeof e.data[linkKey] === 'string' && `${e.title} ${e.body}`.includes(String(e.data[linkKey])) ? { [linkKey]: e.data[linkKey] } : {};
      this.db.prepare('UPDATE notebook_entries SET data_json = ? WHERE id = ?').run(JSON.stringify({ ...keep, ...expected }), e.id);
      n++;
    }
    return n;
  }

  /** Replace what options record. Invalid fields are dropped; at most 12. */
  setFields(id: string, fields: readonly unknown[]): Notebook {
    this.mustGet(id);
    this.db.prepare('UPDATE notebooks SET fields_json = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(cleanFields(fields)), new Date().toISOString(), id);
    return this.mustGet(id);
  }

  /**
   * Add an option, or, when one with the same fingerprint is already here,
   * refresh its facts and when it was last seen instead of adding it twice.
   */
  /**
   * The option a new one is, by name, when the notebook's options are
   * organizations: each option's title begins with its org fact ("Motive:
   * planning and forecasting" with company Motive), so the same company is
   * the same option. A notebook of listings or jobs (where two "2008 Subaru
   * Forester" or two Stripe postings are different) never matches this way.
   * Only one option may match.
   */
  findOrgOption(notebookId: string, input: Pick<NewOption, 'title' | 'data'>): NotebookEntry | undefined {
    const nb = this.mustGet(notebookId);
    const orgF = nb.fields.find((f) => f.role === 'org');
    if (!orgF) return undefined;
    // Its options are pages, and the organization is who published each (an answer's sources): two
    // pages from one publisher are two things, however their titles begin.
    if (/^(publisher|published[ _]by|outlet|author|byline|source)/i.test(orgF.key) || /^(publisher|published by|outlet|author|byline|source)/i.test(orgF.label)) return undefined;
    const lead = (t: string) => t.split(/\s*(?::|\s[-–—]\s|,|\()\s*/)[0] ?? '';
    const own = input.data?.[orgF.key];
    const org = entryKey(typeof own === 'string' && own.trim() ? own : lead(input.title));
    // The new one must itself be the organization (its title begins with it).
    if (!org || !entryKey(input.title).startsWith(org)) return undefined;
    const hits = this.entries(notebookId, 1000).filter((e) => {
      if (e.kind !== 'option') return false;
      const v = e.data?.[orgF.key];
      const k = typeof v === 'string' ? entryKey(v) : '';
      return !!k && k === org && entryKey(e.title).startsWith(k);
    });
    // Copies kept before this matched: the one still in the running, if only one is.
    const live = hits.filter((e) => !e.ruledOut);
    return hits.length === 1 ? hits[0] : live.length === 1 ? live[0] : undefined;
  }

  /**
   * An option at the same address in the notebook's link field (sameAddress)
   * that is the same thing: a search-results page several listings point at
   * isn't one, so the year in the title, the main measure (within 5%) and
   * the organization must agree. Exactly one such, else none.
   */
  findByLink(notebookId: string, nb: Pick<Notebook, 'fields'>, data: Record<string, NotebookFieldValue>, title = ''): NotebookEntry | undefined {
    const linkF = nb.fields.find((f) => f.role === 'link');
    const v = linkF ? data[linkF.key] : undefined;
    const want = typeof v === 'string' && !isListPage(v) ? sameAddress(v) : undefined;
    if (!linkF || !want) return undefined;
    const all = this.entries(notebookId, 1000).filter((e) => {
      const u = e.kind === 'option' ? e.data?.[linkF.key] : undefined;
      return typeof u === 'string' && sameAddress(u) === want;
    });
    const hits = all.filter((e) => sameThing(nb, { title, data }, { title: e.title, data: e.data ?? {} }));
    return hits.length === 1 ? hits[0] : hits.filter((e) => !e.ruledOut).length === 1 ? hits.find((e) => !e.ruledOut) : undefined;
  }

  upsertOption(notebookId: string, input: NewOption): { entry: NotebookEntry; seenAgain: boolean; ruledOut?: boolean } {
    const nb = this.mustGet(notebookId);
    const facts = splitFacts(input.data, { trusted: input.trustedFacts });
    const data = cleanData(facts.values, nb.fields);
    const meta = cleanFactMeta(facts.meta, data);
    const fingerprint = optionFingerprint(input.fingerprint, data, nb.fields);
    const now = new Date().toISOString();
    // The notebook's options are organizations: the same one, by name, when
    // there's no link or id to go by, or the one given matches nothing (agents
    // key a company differently: "pigment.com", "pigment", "lever:pigment").
    const vinFp = fingerprint?.startsWith('vin|') ? fingerprint.slice(4) : undefined;
    const byFingerprint = fingerprint ? this.db.prepare("SELECT 1 FROM notebook_entries WHERE notebook_id = ? AND kind = 'option' AND fingerprint IN (?, ?, ?, ?) LIMIT 1").get(notebookId, fingerprint, vinFp ? `vin:${vinFp}` : fingerprint, vinFp ?? fingerprint, vinFp ? `vin ${vinFp}` : fingerprint) : undefined;
    const byOrg = byFingerprint ? undefined : this.findOrgOption(notebookId, { title: input.title, data });
    if (byOrg) {
      const merged = { ...(byOrg.data ?? {}), ...data };
      const mergedMeta = mergeFactMeta(byOrg.factMeta, data, meta);
      this.db.prepare('UPDATE notebook_entries SET data_json = ?, fact_meta_json = ?, last_seen_at = ?, run_id = COALESCE(?, run_id) WHERE id = ?')
        .run(JSON.stringify(merged), mergedMeta ? JSON.stringify(mergedMeta) : null, now, input.runId ?? null, byOrg.id);
      this.addSighting(byOrg.id, notebookId, input.runId, now, data);
      return { entry: { ...byOrg, data: merged, ...(mergedMeta ? { factMeta: mergedMeta } : {}), lastSeenAt: now, ...(input.runId ? { runId: input.runId } : {}) }, seenAgain: true, ...(byOrg.ruledOut ? { ruledOut: true } : {}) };
    }
    if (fingerprint) {
      // A VIN kept in another form before ("vin:…", the bare VIN): the same car, and its key takes the one form.
      const vin = fingerprint.startsWith('vin|') ? fingerprint.slice(4) : undefined;
      const row = (this.db.prepare("SELECT * FROM notebook_entries WHERE notebook_id = ? AND kind = 'option' AND fingerprint = ? LIMIT 1").get(notebookId, fingerprint)
        ?? (vin ? this.db.prepare("SELECT * FROM notebook_entries WHERE notebook_id = ? AND kind = 'option' AND fingerprint IN (?, ?, ?) LIMIT 1").get(notebookId, `vin:${vin}`, vin, `vin ${vin}`) : undefined)) as Record<string, unknown> | undefined;
      if (row && vin && row.fingerprint !== fingerprint) this.db.prepare('UPDATE notebook_entries SET fingerprint = ? WHERE id = ?').run(fingerprint, String(row.id));
      // An option kept before fingerprints existed: the same title, or its text holds this listing's address.
      const legacy = row ? undefined : (this.db.prepare("SELECT * FROM notebook_entries WHERE notebook_id = ? AND kind = 'option' AND fingerprint IS NULL").all(notebookId) as Array<Record<string, unknown>>)
        .find((r) => entryKey(String(r.title)) === entryKey(input.title) || String(r.body ?? '').toLowerCase().replace(/https?:\/\/(www\.)?/g, '').includes(fingerprint));
      if (legacy) this.db.prepare('UPDATE notebook_entries SET fingerprint = ? WHERE id = ?').run(fingerprint, String(legacy.id));
      const match = row ?? legacy;
      if (match) {
        const prev = this.toEntry(match);
        const merged = { ...(prev.data ?? {}), ...data };
        const mergedMeta = mergeFactMeta(prev.factMeta, data, meta);
        this.db.prepare('UPDATE notebook_entries SET data_json = ?, fact_meta_json = ?, last_seen_at = ?, run_id = COALESCE(?, run_id) WHERE id = ?')
          .run(JSON.stringify(merged), mergedMeta ? JSON.stringify(mergedMeta) : null, now, input.runId ?? null, prev.id);
        this.addSighting(prev.id, notebookId, input.runId, now, data);
        // Ruled out stays ruled out: a search finding it again only notes when it was seen.
        return { entry: { ...prev, data: merged, ...(mergedMeta ? { factMeta: mergedMeta } : {}), lastSeenAt: now, ...(input.runId ? { runId: input.runId } : {}) }, seenAgain: true, ...(prev.ruledOut ? { ruledOut: true } : {}) };
      }
    }
    // The same address (its listing, posting or website) is the same option,
    // however an agent keyed it: CarGurus and an agent's VIN, say.
    const byLink = this.findByLink(notebookId, nb, data, input.title);
    if (byLink) {
      const merged = { ...(byLink.data ?? {}), ...data };
      const mergedMeta = mergeFactMeta(byLink.factMeta, data, meta);
      this.db.prepare('UPDATE notebook_entries SET data_json = ?, fact_meta_json = ?, last_seen_at = ?, run_id = COALESCE(?, run_id) WHERE id = ?')
        .run(JSON.stringify(merged), mergedMeta ? JSON.stringify(mergedMeta) : null, now, input.runId ?? null, byLink.id);
      this.addSighting(byLink.id, notebookId, input.runId, now, data);
      return { entry: { ...byLink, data: merged, ...(mergedMeta ? { factMeta: mergedMeta } : {}), lastSeenAt: now, ...(input.runId ? { runId: input.runId } : {}) }, seenAgain: true, ...(byLink.ruledOut ? { ruledOut: true } : {}) };
    }
    const entry = this.addEntry(notebookId, { kind: 'option', title: input.title, body: input.body, by: input.by, runId: input.runId });
    const stage = nb.stages[0];
    this.db.prepare('UPDATE notebook_entries SET data_json = ?, fact_meta_json = ?, fingerprint = ?, last_seen_at = ?, stage = ?, stage_at = ? WHERE id = ?')
      .run(Object.keys(data).length ? JSON.stringify(data) : null, Object.keys(meta).length ? JSON.stringify(meta) : null, fingerprint ?? null, now, stage ?? null, stage ? now : null, entry.id);
    this.addSighting(entry.id, notebookId, input.runId, now, data);
    return { entry: { ...entry, ...(Object.keys(data).length ? { data } : {}), ...(Object.keys(meta).length ? { factMeta: meta } : {}), ...(fingerprint ? { fingerprint } : {}), lastSeenAt: now, ...(stage ? { stage, stageAt: now } : {}) }, seenAgain: false };
  }

  /**
   * Options kept before the notebook had fields: read what's unambiguous in
   * their text (price, the main measure, the year, the listing link) into
   * data, so they compare and chart with the rest. Returns how many changed.
   */
  backfillOptions(id: string): number {
    const nb = this.mustGet(id);
    if (nb.fields.length === 0) return 0;
    let n = 0;
    for (const e of this.entries(id, 1000)) {
      if (e.kind !== 'option' || (e.data && Object.keys(e.data).length > 0)) continue;
      const data = readOptionText(`${e.title}\n${e.body}`, nb.fields);
      if (Object.keys(data).length === 0) continue;
      const fp = e.fingerprint ?? optionFingerprint(undefined, data, nb.fields);
      this.db.prepare('UPDATE notebook_entries SET data_json = ?, fingerprint = COALESCE(fingerprint, ?) WHERE id = ?').run(JSON.stringify(data), fp ?? null, e.id);
      n++;
    }
    return n;
  }

  /** Link the notebook to its conversation with sua. */
  /** Note the conversation it was asked in (once: a later ask doesn't move it). */
  setAskedIn(id: string, threadId: string): void {
    this.db.prepare('UPDATE notebooks SET asked_in = ? WHERE id = ? AND asked_in IS NULL').run(threadId, id);
  }

  /** The answers asked in a conversation, oldest first (an experiment's copies left out). */
  askedInThread(threadId: string): Notebook[] {
    const ids = this.db.prepare('SELECT id FROM notebooks WHERE asked_in = ? AND experiment_run_json IS NULL ORDER BY created_at').all(threadId) as Array<{ id: string }>;
    return ids.map((r) => this.get(r.id)).filter((x): x is Notebook => !!x);
  }

  setConversation(id: string, threadId: string): void {
    this.db.prepare('UPDATE notebooks SET conversation_id = ? WHERE id = ?').run(threadId, id);
  }

  /** Add parameters / criteria (skipping ones it has), e.g. from the conversation. */
  extend(id: string, add: { params?: readonly string[]; criteria?: readonly string[] }): Notebook {
    const nb = this.mustGet(id);
    const has = (list: readonly string[], s: string) => list.some((x) => x.toLowerCase() === s.toLowerCase());
    const params = [...nb.params];
    for (const p of clean(add.params)) if (!has(params, p)) params.push(p);
    const criteria = [...nb.criteria];
    for (const c of clean(add.criteria, 10)) if (!has(criteria.map((x) => x.text), c)) criteria.push({ text: c, met: false });
    this.db.prepare('UPDATE notebooks SET params_json = ?, criteria_json = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(params.slice(0, 20)), JSON.stringify(criteria.slice(0, 10)), new Date().toISOString(), id);
    return this.mustGet(id);
  }

  /** Record a pipeline run's outcome (one line) on the notebook. */
  noteRun(id: string, note: string): void {
    const now = new Date().toISOString();
    this.db.prepare('UPDATE notebooks SET last_run_at = ?, last_run_note = ?, updated_at = ? WHERE id = ?').run(now, note.slice(0, 300), now, id);
  }

  create(input: NewNotebook): Notebook {
    const title = input.title.replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!title) throw new Error('A notebook needs a title.');
    let id = notebookSlug(title);
    for (let n = 2; this.get(id); n++) id = `${notebookSlug(title).slice(0, 44)}-${String(n)}`;
    const now = new Date().toISOString();
    this.db.prepare(`INSERT INTO notebooks (id, title, statement, params_json, criteria_json, pipeline_json, cadence, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`).run(
      id, title, (input.statement ?? '').trim().slice(0, 500),
      JSON.stringify(clean(input.params)),
      JSON.stringify(clean(input.criteria, 10).map((text) => ({ text, met: false }))),
      JSON.stringify(clean(input.pipeline, 10).filter((a) => ID_RE.test(a))),
      (input.cadence ?? '').trim(), now, now,
    );
    const asked = (input.asked ?? '').trim().slice(0, 2000);
    const given = cleanGiven(input.given, now);
    if (asked || given.length) this.db.prepare('UPDATE notebooks SET asked = ?, given_json = ? WHERE id = ?').run(asked || null, given.length ? JSON.stringify(given) : null, id);
    const parts = cleanParts(input.parts);
    if (parts.length) this.db.prepare('UPDATE notebooks SET parts_json = ? WHERE id = ?').run(JSON.stringify(parts), id);
    const briefOn = cleanSubject(input.briefOn);
    if (briefOn) this.db.prepare('UPDATE notebooks SET brief_on_json = ? WHERE id = ?').run(JSON.stringify(briefOn), id);
    return this.get(id)!;
  }

  /**
   * Something the notebook turns out to depend on (its search said so):
   * added as missing, unless it already has one by that name (then nothing
   * changes: one you skipped stays skipped). With `text`, it's something you
   * added yourself: kept as given at once (one by that name takes the text).
   * `optional`: wanted, never waited for.
   */
  addGiven(id: string, g: { label: string; text?: string; link?: string; why?: string; optional?: boolean; short?: boolean }): Notebook {
    const nb = this.mustGet(id);
    const have = nb.given ?? [];
    const { text, ...rest } = g;
    const [made] = cleanGiven([{ ...rest, state: 'missing' }]);
    if (!made) throw new Error('Say what it is, in a few words ("their LinkedIn profile").');
    const was = have.find((x) => x.key === made.key);
    if (text === undefined) {
      if (was || have.length >= NOTEBOOK_GIVEN_ITEMS_MAX) return nb;
      this.db.prepare('UPDATE notebooks SET given_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify([...have, made]), new Date().toISOString(), id);
      return this.mustGet(id);
    }
    if (text.trim().length < (g.short ? 2 : 20)) throw new Error(g.short ? 'Say it in a few words.' : 'Paste the text itself (a few lines at least), or choose a file.');
    if (!was) {
      if (have.length >= NOTEBOOK_GIVEN_ITEMS_MAX) throw new Error(`A notebook keeps up to ${String(NOTEBOOK_GIVEN_ITEMS_MAX)} things you gave it. Remove one under Edit first.`);
      // Something you added unasked is wanted, not needed: a template made from this notebook asks for it without waiting.
      this.db.prepare('UPDATE notebooks SET given_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify([...have, { ...made, optional: true }]), new Date().toISOString(), id);
    }
    return this.answerGiven(id, made.key, { text });
  }

  /**
   * Give it (`text`), go on without it (`skip`), take it off the notebook
   * (`remove`), or keep what sua read from it (`read`; null forgets the
   * reading). New text forgets the reading of the old.
   */
  answerGiven(id: string, key: string, a: { text: string } | { skip: true } | { remove: true } | { read: NotebookGivenRead | null }): Notebook {
    const nb = this.mustGet(id);
    const have = nb.given ?? [];
    const g = have.find((x) => x.key === key);
    if (!g) throw new Error('The notebook isn\'t waiting on that.');
    const now = new Date().toISOString();
    let next: NotebookGiven[];
    if ('remove' in a) next = have.filter((x) => x.key !== key);
    else if ('skip' in a) next = have.map((x) => (x.key === key ? { key: x.key, label: x.label, ...(x.link ? { link: x.link } : {}), state: 'skipped' as const, ...(x.why ? { why: x.why } : {}), at: now } : x));
    else if ('read' in a) {
      if (g.state !== 'given') throw new Error('There’s nothing pasted for that yet.');
      const read = a.read ? cleanGivenRead(a.read, now) : undefined;
      next = have.map((x) => { if (x.key !== key) return x; const { read: _old, ...rest } = x; return read ? { ...rest, read } : rest; });
    } else {
      const whole = a.text.trim();
      const text = whole.slice(0, NOTEBOOK_GIVEN_MAX);
      if (text.length < (g.short ? 2 : 20)) throw new Error(g.short ? 'Say it in a few words, or choose Go on without it.' : 'Paste the text itself (a few lines at least), or choose Go on without it.');
      next = have.map((x) => { if (x.key !== key) return x; const { read: _old, cut: _cut, ...rest } = x; return { ...rest, text, state: 'given' as const, ...(whole.length > NOTEBOOK_GIVEN_MAX ? { cut: true } : {}), at: now }; });
    }
    this.db.prepare('UPDATE notebooks SET given_json = ?, updated_at = ? WHERE id = ?').run(next.length ? JSON.stringify(next) : null, now, id);
    return this.mustGet(id);
  }

  /** The kinds of file sua takes in place of a paste (extensions); every kind it can read until you change it. */
  attachFileTypes(): string[] {
    const r = this.db.prepare("SELECT value_json FROM notebook_settings WHERE key = 'attach_file_types'").get() as { value_json: string } | undefined;
    if (!r) return [...DEFAULT_ATTACH_FILE_TYPES];
    try { return cleanAttachFileTypes(JSON.parse(r.value_json)); } catch { return [...DEFAULT_ATTACH_FILE_TYPES]; }
  }

  /** Set them (unknown kinds are dropped; none turns files off, leaving the paste box). Returns what was kept. */
  setAttachFileTypes(exts: readonly string[], now = new Date().toISOString()): string[] {
    const kept = cleanAttachFileTypes([...exts]);
    this.db.prepare("INSERT INTO notebook_settings (key, value_json, updated_at) VALUES ('attach_file_types', ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at").run(JSON.stringify(kept), now);
    return kept;
  }

  /**
   * Keep a file's text until its message is sent (the file itself isn't
   * kept). Ones never sent are dropped after a day. Returns its id.
   */
  addAttachment(a: { label: string; text: string }, now = new Date().toISOString()): NotebookAttachment {
    const label = a.label.replace(/\s+/g, ' ').trim().replace(/[\][]/g, '').slice(0, 80);
    const text = a.text.trim().slice(0, NOTEBOOK_GIVEN_MAX);
    if (!label) throw new Error('Say what it is, in a few words.');
    if (text.length < 20) throw new Error('There’s too little text in that to keep.');
    this.db.prepare('DELETE FROM notebook_attachments WHERE thread_id IS NULL AND created_at < ?').run(new Date(Date.parse(now) - 86_400_000).toISOString());
    const id = randomBytes(5).toString('hex');
    this.db.prepare('INSERT INTO notebook_attachments (id, label, text, created_at) VALUES (?, ?, ?, ?)').run(id, label, text, now);
    return { id, label, text, createdAt: now };
  }

  attachment(id: string): NotebookAttachment | undefined {
    const r = this.db.prepare('SELECT * FROM notebook_attachments WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    return r ? attachmentRow(r) : undefined;
  }

  /** The message it rode on was sent: it belongs to that conversation; `notebookId` when it was filed on a notebook. */
  placeAttachment(id: string, where: { threadId?: string; notebookId?: string }): void {
    if (where.threadId) this.db.prepare('UPDATE notebook_attachments SET thread_id = ? WHERE id = ?').run(where.threadId, id);
    if (where.notebookId) this.db.prepare('UPDATE notebook_attachments SET notebook_id = ? WHERE id = ?').run(where.notebookId, id);
  }

  /** What was attached in a conversation, oldest first (at most 8). */
  threadAttachments(threadId: string): NotebookAttachment[] {
    return (this.db.prepare('SELECT * FROM notebook_attachments WHERE thread_id = ? ORDER BY created_at LIMIT 8').all(threadId) as Array<Record<string, unknown>>).map(attachmentRow);
  }

  /** Save a draft's state (insert or replace); `draft` is the caller's own shape, kept as JSON. */
  saveDraft(id: string, d: { status: string; text: string; draft?: unknown; error?: string }, now = new Date().toISOString()): void {
    this.db.prepare(`INSERT INTO notebook_drafts (id, status, text, draft_json, error, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET status = excluded.status, text = excluded.text, draft_json = excluded.draft_json, error = excluded.error, updated_at = excluded.updated_at`)
      .run(id, d.status, d.text, d.draft === undefined ? null : JSON.stringify(d.draft), d.error ?? null, now, now);
  }

  getDraft(id: string): NotebookDraftRecord | undefined {
    const r = this.db.prepare('SELECT * FROM notebook_drafts WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    return r ? draftRecord(r) : undefined;
  }

  /** Drafts not started yet, newest first (not changes to a notebook you're making on its Edit page: `edit:<id>`). */
  listDrafts(limit = 10): NotebookDraftRecord[] {
    return (this.db.prepare("SELECT * FROM notebook_drafts WHERE id NOT LIKE 'edit:%' ORDER BY updated_at DESC LIMIT ?").all(limit) as Array<Record<string, unknown>>).map(draftRecord);
  }

  deleteDraft(id: string): boolean {
    return Number(this.db.prepare('DELETE FROM notebook_drafts WHERE id = ?').run(id).changes) > 0;
  }

  /**
   * Keep a notebook's setup as a template named `name` (a slug of it is its
   * id: the same name again replaces it). Its options and history aren't kept.
   */
  saveTemplate(name: string, notebookId: string, now = new Date().toISOString(), edits?: NotebookTemplateEdits): NotebookTemplate {
    const nb = this.mustGet(notebookId);
    const clean = name.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!clean) throw new Error('A template needs a name.');
    const id = notebookSlug(clean);
    const setup = edits ? templateWithEdits(nb, edits) : templateFromNotebook(nb);
    this.db.prepare(`INSERT INTO notebook_templates (id, name, description, setup_json, from_notebook, uses, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)
      ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description, setup_json = excluded.setup_json, from_notebook = excluded.from_notebook, updated_at = excluded.updated_at, archived_at = NULL`)
      .run(id, clean, describeTemplateSetup(setup), JSON.stringify(setup), nb.id, now, now);
    return this.getTemplate(id)!;
  }

  /**
   * Keep a setup drafted from scratch as a template (cleanTemplateSetup), not
   * one taken from a notebook. Throws with what's wrong when it isn't sound.
   */
  saveTemplateSetup(name: string, raw: unknown, opts: { description?: string; agentInstalled?: (id: string) => boolean; now?: string } = {}): NotebookTemplate {
    const clean = name.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!clean) throw new Error('A template needs a name.');
    const { setup, problems } = cleanTemplateSetup(raw, opts);
    if (problems.length) throw new Error(problems.join(' '));
    const id = notebookSlug(clean);
    const now = opts.now ?? new Date().toISOString();
    const description = opts.description?.replace(/\s+/g, ' ').trim().slice(0, 300) || describeTemplateSetup(setup);
    this.db.prepare(`INSERT INTO notebook_templates (id, name, description, setup_json, from_notebook, uses, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, 0, ?, ?)
      ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description, setup_json = excluded.setup_json, from_notebook = NULL, updated_at = excluded.updated_at, archived_at = NULL`)
      .run(id, clean, description, JSON.stringify(setup), now, now);
    return this.getTemplate(id)!;
  }

  getTemplate(id: string): NotebookTemplate | undefined {
    const r = this.db.prepare('SELECT * FROM notebook_templates WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    return r ? templateRecord(r) : undefined;
  }

  /**
   * Your templates, the most used first, then the newest. Archived ones are
   * left out unless asked for (`archived: 'only'` lists just them).
   */
  listTemplates(limit = 50, opts: { archived?: 'exclude' | 'include' | 'only' } = {}): NotebookTemplate[] {
    const where = opts.archived === 'include' ? '' : opts.archived === 'only' ? 'WHERE archived_at IS NOT NULL' : 'WHERE archived_at IS NULL';
    return (this.db.prepare(`SELECT * FROM notebook_templates ${where} ORDER BY uses DESC, updated_at DESC LIMIT ?`).all(limit) as Array<Record<string, unknown>>)
      .map(templateRecord).filter((t): t is NotebookTemplate => !!t);
  }

  /** Archive a template (kept, not offered) or, with `archived` false, restore it. */
  archiveTemplate(id: string, archived = true, now = new Date().toISOString()): boolean {
    return Number(this.db.prepare('UPDATE notebook_templates SET archived_at = ? WHERE id = ?').run(archived ? now : null, id).changes) > 0;
  }

  deleteTemplate(id: string): boolean {
    return Number(this.db.prepare('DELETE FROM notebook_templates WHERE id = ?').run(id).changes) > 0;
  }

  /** A notebook was started from it. */
  markTemplateUsed(id: string, now = new Date().toISOString()): void {
    this.db.prepare('UPDATE notebook_templates SET uses = uses + 1, used_at = ? WHERE id = ?').run(now, id);
  }

  /** Drop drafts untouched since `before` (ISO). */
  pruneDrafts(before: string): number {
    return Number(this.db.prepare('DELETE FROM notebook_drafts WHERE updated_at < ?').run(before).changes);
  }

  get(id: string): Notebook | undefined {
    const r = this.db.prepare('SELECT * FROM notebooks WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    return r ? this.toNotebook(r) : undefined;
  }

  /**
   * Active first, then most recently changed. Archived notebooks are left
   * out unless `archived` is 'include' (everything) or 'only'.
   */
  list(opts: { status?: NotebookStatus; archived?: 'include' | 'only'; /** Copies an experiment made to run: left out unless asked for. */ experimentRuns?: boolean } = {}): Notebook[] {
    const where = [
      ...(opts.experimentRuns ? [] : ['experiment_run_json IS NULL']),
      ...(opts.status ? ['status = ?'] : []),
      ...(opts.archived === 'only' ? ['archived_at IS NOT NULL'] : opts.archived === 'include' ? [] : ['archived_at IS NULL']),
    ];
    const rows = this.db.prepare(`SELECT * FROM notebooks ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, updated_at DESC`)
      .all(...(opts.status ? [opts.status] : [])) as Array<Record<string, unknown>>;
    return rows.map((r) => this.toNotebook(r));
  }

  /** Hide a notebook from lists, Home, Today and schedules. Nothing in it is deleted. */
  archive(id: string): Notebook {
    this.mustGet(id);
    this.db.prepare('UPDATE notebooks SET archived_at = ? WHERE id = ?').run(new Date().toISOString(), id);
    return this.mustGet(id);
  }

  /**
   * Star or unstar a notebook. Starring isn't a change to what's in it, so
   * its updated time stays as it was.
   */
  setStarred(id: string, starred: boolean): Notebook {
    this.mustGet(id);
    this.db.prepare('UPDATE notebooks SET starred_at = ? WHERE id = ?').run(starred ? new Date().toISOString() : null, id);
    return this.mustGet(id);
  }

  /** Bring an archived notebook back. */
  unarchive(id: string): Notebook {
    this.mustGet(id);
    // Its schedule starts fresh: it waits for its next slot rather than catching up on the archived time.
    this.db.prepare('UPDATE notebooks SET archived_at = NULL, cadence_fired_at = NULL WHERE id = ?').run(id);
    return this.mustGet(id);
  }

  /**
   * Delete a notebook and everything in it (entries, sightings, searches,
   * passes, kept photos). Its conversation and the runs that fed it stay.
   * Returns how many entries went with it, or undefined if there was none.
   */
/**
   * Everything a notebook keeps, as raw rows per table (notebook-bundle.ts sends
   * it to another sua). Blobs are Uint8Arrays. The conversation it was talked
   * about in, runs it skipped and the undo histories belong to this machine
   * and aren't included.
   */
  exportRows(id: string): NotebookRows | undefined {
    const row = this.db.prepare('SELECT * FROM notebooks WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!row) return undefined;
    const rows: NotebookRows = { notebooks: [row] };
    for (const table of NOTEBOOK_ROW_TABLES) {
      rows[table] = this.db.prepare(`SELECT * FROM ${table} WHERE notebook_id = ?`).all(id) as Array<Record<string, unknown>>;
    }
    return rows;
  }

  /**
   * Write a notebook's rows (from exportRows, maybe from another machine) in
   * one transaction. Only the columns this database has are written, so a
   * newer or older sua's extra columns don't stop it. The rows must already
   * carry the ids they're to have here (notebook-bundle.ts remaps them).
   */
  importRows(rows: NotebookRows): void {
    const columnsOf = (table: string): Set<string> =>
      new Set((this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((c) => c.name));
    this.db.exec('BEGIN');
    try {
      for (const table of ['notebooks', ...NOTEBOOK_ROW_TABLES] as const) {
        const list = rows[table] ?? [];
        if (!list.length) continue;
        const have = columnsOf(table);
        for (const r of list) {
          const cols = Object.keys(r).filter((c) => have.has(c));
          if (!cols.length) continue;
          this.db.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
            .run(...cols.map((c) => r[c] as never));
        }
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  /** Whether any of these entry or pass ids is taken here. */
  idsTaken(entryIds: readonly string[], passIds: readonly string[]): boolean {
    const has = (table: string, id: string) => !!this.db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(id);
    return entryIds.some((id) => has('notebook_entries', id)) || passIds.some((id) => has('notebook_passes', id));
  }

  delete(id: string): { entries: number } | undefined {
    if (!this.get(id)) return undefined;
    const entries = (this.db.prepare('SELECT COUNT(*) AS n FROM notebook_entries WHERE notebook_id = ?').get(id) as { n: number }).n;
    this.db.exec('BEGIN');
    try {
      for (const table of ['notebook_sightings', 'notebook_searches', 'notebook_passes', 'notebook_photos', 'notebook_entries', 'notebook_layout_history', 'notebook_tldr_history', 'notebook_about_photos', 'notebook_tldr_png']) {
        this.db.prepare(`DELETE FROM ${table} WHERE notebook_id = ?`).run(id);
      }
      this.db.prepare('DELETE FROM notebooks WHERE id = ?').run(id);
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
    return { entries };
  }

  update(id: string, patch: Partial<Pick<NewNotebook, 'title' | 'statement' | 'params' | 'pipeline' | 'cadence'>>): Notebook {
    const nb = this.mustGet(id);
    const next = {
      title: patch.title !== undefined ? patch.title.replace(/\s+/g, ' ').trim().slice(0, 120) || nb.title : nb.title,
      statement: patch.statement !== undefined ? patch.statement.trim().slice(0, 500) : nb.statement,
      params: patch.params !== undefined ? clean(patch.params) : nb.params,
      pipeline: patch.pipeline !== undefined ? clean(patch.pipeline, 10).filter((a) => ID_RE.test(a)) : nb.pipeline,
      cadence: patch.cadence !== undefined ? patch.cadence.trim() : nb.cadence,
    };
    this.db.prepare('UPDATE notebooks SET title = ?, statement = ?, params_json = ?, pipeline_json = ?, cadence = ?, updated_at = ? WHERE id = ?')
      .run(next.title, next.statement, JSON.stringify(next.params), JSON.stringify(next.pipeline), next.cadence, new Date().toISOString(), id);
    // A new schedule starts fresh: it waits for its next slot rather than running for one already past.
    if (next.cadence !== nb.cadence) this.db.prepare('UPDATE notebooks SET cadence_fired_at = NULL WHERE id = ?').run(id);
    return this.mustGet(id);
  }

  /** Replace the criteria, keeping "met" for any whose text is unchanged. */
  setCriteria(id: string, texts: readonly string[]): Notebook {
    const nb = this.mustGet(id);
    const was = new Map(nb.criteria.map((c) => [c.text, c]));
    const criteria = clean(texts, 10).map((text): NotebookCriterion => ({ text, met: was.get(text)?.met ?? false, ...(was.get(text)?.held ? { held: true } : {}) }));
    this.db.prepare('UPDATE notebooks SET criteria_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(criteria), new Date().toISOString(), id);
    return this.mustGet(id);
  }

  markCriterion(id: string, index: number, met: boolean): Notebook {
    const nb = this.mustGet(id);
    if (!nb.criteria[index]) throw new Error(`There's no criterion ${String(index + 1)}.`);
    const criteria = nb.criteria.map((c, i) => (i === index ? { ...c, met, held: true } : c));
    this.db.prepare('UPDATE notebooks SET criteria_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(criteria), new Date().toISOString(), id);
    return this.mustGet(id);
  }

  /**
   * Tick the done-whens the notebook's own work now meets (criterionMet):
   * a decision, enough options, a source step that reached its goal, a check
   * every pick passes. Only ticks; one you set by hand is left alone.
   * Returns the notebook, and the ones it ticked.
   */
  autoMeetCriteria(id: string): { nb: Notebook; ticked: string[] } {
    const nb = this.mustGet(id);
    const entries = this.entries(id, 1000);
    const ticked: string[] = [];
    const criteria = nb.criteria.map((c) => {
      if (c.met || c.held || !criterionMet(nb, entries, c.text)) return c;
      ticked.push(c.text);
      return { ...c, met: true };
    });
    if (!ticked.length) return { nb, ticked };
    this.db.prepare('UPDATE notebooks SET criteria_json = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(criteria), new Date().toISOString(), id);
    return { nb: this.mustGet(id), ticked };
  }

  /**
   * Close with a decision: recorded as an entry too, so the history reads in
   * one place. `chosen`: the options picked (ids of options still in the
   * running), marked chosen; the rest are unmarked. With picks, why is
   * optional ("Chose A and B." says it); the decide step, if any, is done.
   */
  decide(id: string, decision: string, by = 'you', chosen: readonly string[] = []): Notebook {
    const nb = this.mustGet(id);
    const options = this.entries(id, 1000).filter((e) => e.kind === 'option');
    const picks = [...new Set(chosen)].map((c) => {
      const o = options.find((e) => e.id === c);
      if (!o) throw new Error('One of the picks isn\'t in this notebook any more. Reload and pick again.');
      if (o.ruledOut) throw new Error(`${o.title} was ruled out. Bring it back first, or leave it out.`);
      return o;
    });
    const why = decision.trim();
    const names = picks.map((o) => o.title);
    const said = names.length ? `Chose ${names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`}.` : '';
    const text = [said, why].filter(Boolean).join(' ').slice(0, 2000);
    if (!text) throw new Error('Pick what you chose, or say what you decided.');
    const now = new Date().toISOString();
    this.db.prepare("UPDATE notebooks SET status = 'decided', decision = ?, decided_at = ?, updated_at = ? WHERE id = ?").run(text, now, now, id);
    if (picks.length) {
      this.db.prepare('UPDATE notebook_entries SET chosen_at = NULL WHERE notebook_id = ?').run(id);
      const mark = this.db.prepare('UPDATE notebook_entries SET chosen_at = ? WHERE id = ?');
      for (const o of picks) mark.run(now, o.id);
    }
    this.addEntry(id, { kind: 'decision', title: 'Decided', body: text, by });
    for (const s of nb.steps ?? []) {
      if (s.kind === 'decide' && s.status !== 'done') this.updateStep(id, s.id, { status: 'done', note: picks.length ? `${String(picks.length)} chosen` : 'decided' }, now);
    }
    return this.autoMeetCriteria(id).nb;
  }

  /**
   * Narrow the list: keep these options in the running and rule out the rest
   * (why, or "Not kept at <step>"). The notebook stays open; the first open
   * narrow step, if any, is done ("kept 6 of 21").
   */
  narrow(id: string, keep: readonly string[], why = '', by = 'you'): Notebook {
    const nb = this.mustGet(id);
    const active = this.entries(id, 1000).filter((e) => e.kind === 'option' && !e.ruledOut);
    const kept = new Set(keep);
    if (![...kept].some((k) => active.some((e) => e.id === k))) throw new Error('Pick at least one to keep.');
    for (const k of kept) if (!active.some((e) => e.id === k)) throw new Error('One of those isn\'t in the running any more. Reload and pick again.');
    const step = nb.steps?.find((s) => s.kind === 'narrow' && s.status !== 'done');
    const reason = why.trim() || `Not kept at "${step?.title ?? 'Narrow'}"`;
    const out = active.filter((e) => !kept.has(e.id));
    for (const e of out) this.ruleOut(id, e.id, reason, by);
    const note = `kept ${String(kept.size)} of ${String(active.length)}`;
    this.addEntry(id, { kind: 'decision', title: `Kept ${String(kept.size)}, ruled out ${String(out.length)}`, body: `${step ? `${step.title}: ` : ''}${note}.${why.trim() ? ` ${why.trim()}` : ''}`.slice(0, 2000), by });
    if (step) this.updateStep(id, step.id, { status: 'done', note });
    return this.autoMeetCriteria(id).nb;
  }

  /**
   * sua's picks for the decision: these options (still in the running)
   * replace its earlier picks. Decide… can tick them in one go. Returns the
   * ones marked.
   */
  suggestPicks(id: string, entryIds: readonly string[]): NotebookEntry[] {
    this.mustGet(id);
    const active = this.entries(id, 1000).filter((e) => e.kind === 'option' && !e.ruledOut);
    // In sua's order.
    const picks = [...new Set(entryIds)].flatMap((id) => active.filter((e) => e.id === id));
    if (!picks.length) return [];
    const now = new Date().toISOString();
    this.db.prepare('UPDATE notebook_entries SET suggested_at = NULL WHERE notebook_id = ?').run(id);
    const mark = this.db.prepare('UPDATE notebook_entries SET suggested_at = ? WHERE id = ?');
    for (const e of picks) mark.run(now, e.id);
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(now, id);
    return picks;
  }

  setStatus(id: string, status: NotebookStatus): Notebook {
    this.mustGet(id);
    this.db.prepare('UPDATE notebooks SET status = ?, updated_at = ? WHERE id = ?').run(status, new Date().toISOString(), id);
    return this.mustGet(id);
  }

  addEntry(notebookId: string, input: { kind: NotebookEntryKind; title: string; body?: string; by: string; runId?: string; source?: string; origin?: { publisher?: unknown; kind?: unknown; whose?: unknown }; subjects?: readonly string[] }): NotebookEntry {
    this.mustGet(notebookId);
    if (!(NOTEBOOK_ENTRY_KINDS as readonly string[]).includes(input.kind)) throw new Error(`Not an entry kind: ${input.kind}.`);
    const title = input.title.replace(/\s+/g, ' ').trim().slice(0, 160);
    if (!title) throw new Error('An entry needs a line of text.');
    // Evidence from a page keeps the page, as its fingerprint (an option's is how it's matched; evidence's is where it's from).
    const source = input.kind !== 'option' && input.source && /^https?:\/\//i.test(input.source.trim()) ? input.source.trim().slice(0, 1000) : undefined;
    // Evidence from a page says where it's from: what its finder said, checked against the address and the notebook's subjects.
    const origin = input.kind === 'evidence' && source && (input.origin || input.subjects) ? sourceOrigin(source, input.subjects ?? [], input.origin) : undefined;
    const entry: NotebookEntry = {
      id: randomUUID(), notebookId, kind: input.kind, title, body: (input.body ?? '').trim().slice(0, 8000), by: input.by,
      ...(input.runId ? { runId: input.runId } : {}), ...(source ? { fingerprint: source } : {}), ...(origin ? { origin } : {}), createdAt: new Date().toISOString(),
    };
    this.db.prepare('INSERT INTO notebook_entries (id, notebook_id, kind, title, body, by, run_id, fingerprint, origin_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(entry.id, notebookId, entry.kind, entry.title, entry.body, entry.by, entry.runId ?? null, source ?? null, origin ? JSON.stringify(origin) : null, entry.createdAt);
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(entry.createdAt, notebookId);
    return entry;
  }

  /** Newest first. */
  entries(notebookId: string, limit = 200): NotebookEntry[] {
    return (this.db.prepare('SELECT * FROM notebook_entries WHERE notebook_id = ? ORDER BY created_at DESC LIMIT ?').all(notebookId, limit) as Array<Record<string, unknown>>)
      .map((r) => this.toEntry(r));
  }

  /**
   * Merge copies of one option into `keepId`: it keeps its own facts and
   * fills gaps from the copies (their sources with them); checks ticked on
   * any count; chosen or sua's pick on any carries over; their sightings
   * (and a picture, if it has none) move to it; the copies are removed. Its
   * stage and whether it's ruled out stay its own. Returns how many merged.
   */
  mergeOptions(notebookId: string, keepId: string, copyIds: readonly string[]): number {
    const keep = this.mustGetOption(notebookId, keepId);
    const copies = [...new Set(copyIds)].filter((id) => id !== keepId).map((id) => this.mustGetOption(notebookId, id));
    if (!copies.length) return 0;
    let data: Record<string, NotebookFieldValue> = { ...(keep.data ?? {}) };
    let meta: Record<string, NotebookFactMeta> = { ...(keep.factMeta ?? {}) };
    const checked = [...(keep.checked ?? [])];
    let chosen = keep.chosenAt; let suggested = keep.suggestedAt;
    for (const c of copies) {
      for (const [k, v] of Object.entries(c.data ?? {})) {
        if (data[k] !== undefined && data[k] !== '') continue;
        data = { ...data, [k]: v };
        if (c.factMeta?.[k]) meta = { ...meta, [k]: c.factMeta[k] };
      }
      for (const x of c.checked ?? []) if (!checked.some((y) => y.toLowerCase() === x.toLowerCase())) checked.push(x);
      chosen ??= c.chosenAt; suggested ??= c.suggestedAt;
    }
    const hasPhoto = !!this.db.prepare('SELECT 1 FROM notebook_photos WHERE entry_id = ?').get(keep.id);
    for (const c of copies) {
      this.db.prepare('UPDATE notebook_sightings SET entry_id = ? WHERE entry_id = ?').run(keep.id, c.id);
      if (!hasPhoto) this.db.prepare('UPDATE notebook_photos SET entry_id = ? WHERE entry_id = ? AND NOT EXISTS (SELECT 1 FROM notebook_photos WHERE entry_id = ?)').run(keep.id, c.id, keep.id);
      this.removeEntry(notebookId, c.id);
    }
    this.db.prepare('UPDATE notebook_entries SET data_json = ?, fact_meta_json = ?, checked_json = ?, chosen_at = ?, suggested_at = ? WHERE id = ?')
      .run(Object.keys(data).length ? JSON.stringify(data) : null, Object.keys(meta).length ? JSON.stringify(meta) : null, checked.length ? JSON.stringify(checked) : null, chosen ?? null, suggested ?? null, keep.id);
    this.db.prepare('UPDATE notebooks SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), notebookId);
    return copies.length;
  }

  removeEntry(notebookId: string, entryId: string): boolean {
    const r = this.db.prepare('DELETE FROM notebook_entries WHERE id = ? AND notebook_id = ?').run(entryId, notebookId);
    if (Number(r.changes) === 1) {
      this.db.prepare('DELETE FROM notebook_sightings WHERE entry_id = ?').run(entryId);
      this.db.prepare('DELETE FROM notebook_photos WHERE entry_id = ?').run(entryId);
    }
    return Number(r.changes) === 1;
  }

  private mustGet(id: string): Notebook {
    const nb = this.get(id);
    if (!nb) throw new Error(`No notebook "${id}".`);
    return nb;
  }

  // Methods, not arrow fields: fromHandle skips field initializers.
  private toNotebook(r: Record<string, unknown>): Notebook {
    const parse = <T>(v: unknown, d: T): T => { try { return JSON.parse(String(v)) as T; } catch { return d; } };
    return {
      id: String(r.id),
      title: String(r.title),
      statement: String(r.statement ?? ''),
      params: parse<string[]>(r.params_json, []),
      criteria: parse<NotebookCriterion[]>(r.criteria_json, []),
      pipeline: parse<string[]>(r.pipeline_json, []),
      fields: cleanFields(parse<NotebookField[]>(r.fields_json, [])),
      stages: parse<string[]>(r.stages_json, []),
      ...(r.setup_at ? { setupAt: String(r.setup_at) } : {}),
      checks: parse<string[]>(r.checks_json, []),
      cadence: String(r.cadence ?? ''),
      status: String(r.status) as NotebookStatus,
      ...(r.decision ? { decision: String(r.decision) } : {}),
      ...(r.decided_at ? { decidedAt: String(r.decided_at) } : {}),
      ...(r.last_run_at ? { lastRunAt: String(r.last_run_at) } : {}),
      ...(r.last_run_note ? { lastRunNote: String(r.last_run_note) } : {}),
      ...(r.cadence_fired_at ? { cadenceFiredAt: String(r.cadence_fired_at) } : {}),
      ...(r.archived_at ? { archivedAt: String(r.archived_at) } : {}),
      ...(r.starred_at ? { starredAt: String(r.starred_at) } : {}),
      ...(r.facets_json ? { facets: parse<Record<string, NotebookFacet>>(r.facets_json, {}) } : {}),
      ...(r.tags_json ? (() => { const t = cleanTags(parse<unknown>(r.tags_json, undefined)); return t ? { tags: t } : {}; })() : {}),
      ...(r.tldr_json ? (() => { const t = cleanTldrSpec(parse<unknown>(r.tldr_json, undefined)); return t ? { tldr: t } : {}; })() : {}),
      ...(r.tldr_card === 'always' || r.tldr_card === 'never' ? { tldrCard: r.tldr_card as 'always' | 'never' } : {}),
      ...(typeof r.asked === 'string' && r.asked ? { asked: r.asked } : {}),
      ...(typeof r.experiment_id === 'string' && r.experiment_id ? { experimentId: r.experiment_id } : {}),
      ...(r.brief_on_json ? (() => { const x = cleanSubject(parse<unknown>(r.brief_on_json, undefined)); return x ? { briefOn: x } : {}; })() : {}),
      ...(r.photo_json ? (() => { const x = parse<Partial<NotebookChosenPhoto> | undefined>(r.photo_json, undefined); return x && typeof x.image === 'string' && typeof x.at === 'string' ? { photo: x as NotebookChosenPhoto } : {}; })() : {}),
      ...(r.experiment_run_json ? (() => { const x = parse<{ experimentId?: string; label?: string } | undefined>(r.experiment_run_json, undefined); return x?.experimentId ? { experimentRun: { experimentId: String(x.experimentId), label: String(x.label ?? '') } } : {}; })() : {}),
      ...(r.given_json ? (() => { const g = cleanGiven(parse<unknown>(r.given_json, undefined)); return g.length ? { given: g } : {}; })() : {}),
      ...(r.parts_json ? (() => { const p = cleanParts(parse<unknown>(r.parts_json, undefined)); return p.length ? { parts: p } : {}; })() : {}),
      ...(r.conversation_id ? { conversationId: String(r.conversation_id) } : {}),
      ...(typeof r.asked_in === 'string' && r.asked_in ? { askedIn: r.asked_in } : {}),
      ...(r.steps_json ? { steps: cleanSteps(parse<unknown[]>(r.steps_json, [])) } : {}),
      // Checked when it was set (setLayout); read as stored.
      ...((): { layout?: NotebookLayout } => { const l = r.layout_json ? parse<NotebookLayout | null>(r.layout_json, null) : null; return l && Array.isArray(l.components) ? { layout: l } : {}; })(),
      ...(r.about_json ? { about: parse<NotebookAbout>(r.about_json, {}) } : {}),
      ...(r.site_read_json ? (() => { const x = cleanSiteRead(parse<unknown>(r.site_read_json, undefined)); return x ? { siteRead: x } : {}; })() : {}),
      ...(r.layout_by ? { layoutBy: String(r.layout_by) } : {}),
      ...(r.briefing_json ? { briefing: parse<NotebookBriefing>(r.briefing_json, { points: [], questions: [], watch: [], at: '', by: '' }) } : {}),
      ...(r.meeting_json ? (() => { const m = cleanMeeting(parse<unknown>(r.meeting_json, undefined)); return m ? { meeting: m } : {}; })() : {}),
      ...(r.plan_json ? { plan: parse<NotebookPlan>(r.plan_json, { summary: '', items: [], before: [], open: [], at: '', by: '' }) } : {}),
      ...(r.answer_json ? { answer: parse<NotebookAnswer>(r.answer_json, { question: '', text: '', confidence: 'low', findings: [], open: [], at: '', by: '' }) } : {}),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  private toEntry(r: Record<string, unknown>): NotebookEntry {
    return {
      id: String(r.id), notebookId: String(r.notebook_id), kind: String(r.kind) as NotebookEntryKind,
      title: String(r.title), body: String(r.body ?? ''), by: String(r.by),
      ...(r.run_id ? { runId: String(r.run_id) } : {}),
      ...(r.data_json ? { data: (() => { try { return JSON.parse(String(r.data_json)) as Record<string, NotebookFieldValue>; } catch { return {}; } })() } : {}),
      ...(r.fact_meta_json ? { factMeta: (() => { try { return JSON.parse(String(r.fact_meta_json)) as Record<string, NotebookFactMeta>; } catch { return {}; } })() } : {}),
      ...(r.fingerprint ? { fingerprint: String(r.fingerprint) } : {}),
      ...(r.origin_json ? (() => { try { const o = parseSourceOrigin(JSON.parse(String(r.origin_json))); return o ? { origin: o } : {}; } catch { return {}; } })() : {}),
      ...(r.trace_json ? (() => { try { const t = parseSourceTrace(JSON.parse(String(r.trace_json))); return t ? { trace: t } : {}; } catch { return {}; } })() : {}),
      ...(r.last_seen_at ? { lastSeenAt: String(r.last_seen_at) } : {}),
      ...(r.stage ? { stage: String(r.stage) } : {}),
      ...(r.checked_json ? { checked: (() => { try { return JSON.parse(String(r.checked_json)) as string[]; } catch { return []; } })() } : {}),
      ...(r.failed_checks_json ? { failedChecks: (() => { try { return JSON.parse(String(r.failed_checks_json)) as Record<string, string>; } catch { return {}; } })() } : {}),
      ...(r.stage_at ? { stageAt: String(r.stage_at) } : {}),
      ...(r.ruled_out_at ? { ruledOut: { reason: String(r.ruled_out_reason ?? ''), at: String(r.ruled_out_at), by: String(r.ruled_out_by ?? 'you'), ...(r.ruled_out_stage ? { stage: String(r.ruled_out_stage) } : {}), ...(r.ruled_out_gone ? { gone: true } : {}) } } : {}),
      ...(r.chosen_at ? { chosenAt: String(r.chosen_at) } : {}),
      ...(r.suggested_at ? { suggestedAt: String(r.suggested_at) } : {}),
      createdAt: String(r.created_at),
    };
  }
}

/** How many criteria are met, e.g. { met: 2, total: 3 }. */
export function notebookProgress(nb: Pick<Notebook, 'criteria'>): { met: number; total: number } {
  return { met: nb.criteria.filter((c) => c.met).length, total: nb.criteria.length };
}

const ENTRY_KIND: Record<NotebookEntryKind, Item['kind']> = { note: 'fact', option: 'collection', evidence: 'evidence', decision: 'decision' };

/** A notebook's entries as items, for its own surface (`notebook:<id>`). */
export function notebookEntryItems(nb: Notebook, entries: readonly NotebookEntry[]): Item[] {
  return entries.map((e) => ({
    id: `nbentry:${e.id}`,
    kind: ENTRY_KIND[e.kind],
    title: e.title,
    ...(e.body ? { summary: e.body.replace(/\s+/g, ' ').slice(0, 160) } : {}),
    urgency: e.kind === 'decision' ? 'high' as const : 'normal' as const,
    state: 'ok' as const,
    subject: {},
    value: e.kind,
    actions: [],
    evidence: [],
    provenance: { source: 'agents' as const, producedBy: e.by === 'you' ? 'system' : e.by, at: e.createdAt },
    href: `/notebooks/${encodeURIComponent(nb.id)}#entry-${e.id}`,
  }));
}

/** A title reduced for "have we seen this?": lowercase letters and digits only. */
export function entryKey(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const FIELD_KEY_RE = /^[a-z][a-z0-9_]{0,39}$/;

/** Units read from a field's name when it has none ("miles" → "mi"). */
const UNIT_FROM_KEY: Array<[RegExp, string]> = [[/^(miles|mileage|odometer)$/, 'mi'], [/^(km|kilometers|kilometres)$/, 'km'], [/^(sq_?ft|square_feet|size_sqft)$/, 'sq ft'], [/^(commute|commute_min(utes)?)$/, 'min']];

/** The role a field without one most likely plays, from its key and type. */
function inferRole(key: string, type: NotebookFieldType): NotebookFieldRole | undefined {
  if (type === 'money' && /^(price|cost|asking(_price)?|salary|pay|rent|total(_cost)?)$/.test(key)) return 'price';
  if (type === 'number' && UNIT_FROM_KEY.some(([re]) => re.test(key))) return 'measure';
  if (type === 'number' && /^(fit|fit_score|icp_fit|icp_score|match|match_score|score)$/.test(key)) return 'score';
  if (type === 'number' && /^(rating|stars)$/.test(key)) return 'measure';
  if (type === 'url' && /(listing|posting|product|url|link)/.test(key)) return 'link';
  if (type === 'image' || /^(photo|image|picture|logo)(_url)?$/.test(key)) return 'image';
  if (/^(location|city|place|neighborhood|area)$/.test(key)) return 'place';
  if (/^(seller|dealer|company|employer|store|retailer|org)$/.test(key)) return 'org';
  if (type === 'date' && /^(posted|listed|date|when|deadline)/.test(key)) return 'when';
  if (type === 'text' && /^(evidence|quotes?|excerpt|(what_)?(they|he|she)_said|in_their_words)$|_(quote|evidence)$/.test(key)) return 'quote';
  if (type === 'text' && /(^|_)(questions?|ask|to_ask)(_|$)/.test(key)) return 'ask';
  return undefined;
}

/** Keep only well-formed fields, one per key and at most one per role. */
/** The most facts a notebook notes for each option (scored criteria included). */
export const MAX_FIELDS = 12;

export function cleanFields(list: readonly unknown[]): NotebookField[] {
  const out: NotebookField[] = [];
  const roles = new Set<string>();
  for (const f of list) {
    const x = f as Partial<Record<keyof NotebookField, unknown>>;
    const key = typeof x.key === 'string' ? x.key.trim() : '';
    if (!FIELD_KEY_RE.test(key) || out.some((o) => o.key === key)) continue;
    let type = (NOTEBOOK_FIELD_TYPES as readonly string[]).includes(String(x.type)) ? x.type as NotebookFieldType : 'text';
    if (type === 'text' && /^(photo|image|picture|logo)(_url)?$/.test(key)) type = 'image';
    // A field without a role gets the one its name implies (price, miles, listing_url…).
    const asked = (NOTEBOOK_FIELD_ROLES as readonly string[]).includes(String(x.role)) ? x.role as NotebookFieldRole : inferRole(key, type);
    const role = asked && !roles.has(asked) ? asked : undefined;
    if (role) roles.add(role);
    const label = typeof x.label === 'string' && x.label.trim() ? x.label.trim().slice(0, 40) : key.replace(/_/g, ' ');
    const unit = typeof x.unit === 'string' && x.unit.trim() ? x.unit.trim().slice(0, 12) : (type === 'number' ? UNIT_FROM_KEY.find(([re]) => re.test(key))?.[1] : undefined);
    const numeric = type === 'money' || type === 'number';
    // A price is better lower unless the notebook says otherwise (a salary is a price that's better higher).
    const better = numeric && (x.better === 'higher' || x.better === 'lower') ? x.better : numeric && role === 'price' ? 'lower' as const : numeric && role === 'score' ? 'higher' as const : undefined;
    const range = numeric && x.range === true;
    // A scoring criterion: a number scored 0–4, weighted, with what each score means.
    const weight = type === 'number' && typeof x.weight === 'number' && Number.isFinite(x.weight) && x.weight > 0 ? Math.min(100, Math.round(x.weight * 10) / 10) : undefined;
    const anchors = weight !== undefined && Array.isArray(x.anchors) ? x.anchors.filter((a): a is string => typeof a === 'string').map((a) => a.replace(/\s+/g, ' ').trim().slice(0, 160)).slice(0, 5) : [];
    const axis = weight !== undefined && (x.axis === 'suitability' || x.axis === 'feasibility') ? x.axis : undefined;
    out.push({ key, label, type, ...(unit ? { unit } : {}), ...(role ? { role } : {}), ...(better ? { better } : {}), ...(range ? { range: true } : {}), ...(weight !== undefined ? { weight, better: 'higher' as const } : {}), ...(anchors.length === 5 ? { anchors } : {}), ...(axis ? { axis } : {}) });
    if (out.length === MAX_FIELDS) break;
  }
  return out;
}

/** "$150k–$180k", "150,000 - 180,000", "150-180k" → { min, max }. */
function toRange(v: unknown): NotebookRange | number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (isRange(v)) return v.min <= v.max ? { min: v.min, max: v.max } : { min: v.max, max: v.min };
  if (Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === 'number' && Number.isFinite(n))) return toRange({ min: v[0], max: v[1] });
  if (typeof v !== 'string') return undefined;
  const parts = [...v.replace(/\s/g, '').matchAll(/(\d[\d,]*(?:\.\d+)?)(k)?/gi)].slice(0, 2);
  if (parts.length === 0) return undefined;
  const vals = parts.map((m) => ({ n: Number(m[1].replace(/,/g, '')), k: !!m[2] }));
  // "150-180k": the k on the second number applies to a bare first one.
  if (vals.length === 2 && vals[1].k && !vals[0].k && vals[0].n < 1000) vals[0].k = true;
  const nums = vals.map((x) => (x.k ? x.n * 1000 : x.n));
  if (nums.some((n) => !Number.isFinite(n))) return undefined;
  return nums.length === 1 ? nums[0] : toRange({ min: nums[0], max: nums[1] });
}

/** "$4,023" → 4023, "149,652 mi" → 149652; anything else as trimmed text. */
function toValue(v: unknown, type: NotebookFieldType, range = false): NotebookFieldValue | undefined {
  if (range && (type === 'money' || type === 'number')) return toRange(v);
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v !== 'string') return undefined;
  const s = v.trim();
  if (!s) return undefined;
  if (type === 'money' || type === 'number') {
    const m = /-?\d[\d,]*(?:\.\d+)?/.exec(s.replace(/\s/g, ''));
    if (!m) return undefined;
    let n = Number(m[0].replace(/,/g, ''));
    if (/^\$?\d+(?:\.\d+)?k$/i.test(s.replace(/[\s,]/g, ''))) n *= 1000;
    return Number.isFinite(n) ? n : undefined;
  }
  if (type === 'url' || type === 'image') return /^https?:\/\//i.test(s) ? s.slice(0, 2000) : undefined;
  return s.slice(0, 200);
}

/** An option's facts, keyed and typed by the notebook's fields (unknown keys dropped). */
export function cleanData(data: Record<string, unknown> | undefined, fields: readonly NotebookField[]): Record<string, NotebookFieldValue> {
  const out: Record<string, NotebookFieldValue> = {};
  if (!data || typeof data !== 'object') return out;
  for (const f of fields) {
    const v = toValue(data[f.key], f.type, f.range);
    if (v !== undefined) out[f.key] = v;
  }
  return out;
}

/**
 * Whether two options at one address are the same thing, not two listings
 * on one results page: the year in their titles, their main measure (miles,
 * sq ft; within 5%) and their organization don't disagree. Price may (a
 * relisted car drops its price).
 */
export function sameThing(nb: Pick<Notebook, 'fields'>, a: { title: string; data: Record<string, NotebookFieldValue> }, b: { title: string; data: Record<string, NotebookFieldValue> }): boolean {
  const year = (t: string) => /\b(19|20)\d{2}\b/.exec(t)?.[0];
  const ya = year(a.title); const yb = year(b.title);
  if (ya && yb && ya !== yb) return false;
  const m = nb.fields.find((f) => f.role === 'measure');
  const ma = m ? fieldNumber(a.data[m.key]) : undefined; const mb = m ? fieldNumber(b.data[m.key]) : undefined;
  if (ma !== undefined && mb !== undefined && Math.abs(ma - mb) > 0.05 * Math.max(Math.abs(ma), Math.abs(mb))) return false;
  const o = nb.fields.find((f) => f.role === 'org');
  const oa = o ? a.data[o.key] : undefined; const ob = o ? b.data[o.key] : undefined;
  if (typeof oa === 'string' && typeof ob === 'string' && entryKey(oa) !== entryKey(ob)) return false;
  return true;
}

/** Query keys a search or results page carries ("?q=forester&zip=98101"). */
const SEARCH_KEYS = /^(q|query|keyword|keywords|search|searchterm|search_query|k|zip|zipcode|postal|distance|radius|sort|page)$/i;

/**
 * Whether an address looks like a search or results page (many items) rather
 * than one item's own page: a /search or /results path, search parameters,
 * or a known site's list pages (CarGurus /Cars/l-…, Edmunds /used-2011-…-wa,
 * Craigslist /search/). Conservative: unknown shapes count as an item's own.
 */
export function isListPage(url: string): boolean {
  let u: URL;
  try { u = new URL(url.trim()); } catch { return false; }
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  const path = u.pathname.toLowerCase();
  if (/(^|\/)(search|results|s|browse|find)(\/|$)/.test(path)) return true;
  if ([...u.searchParams.keys()].some((k) => SEARCH_KEYS.test(k)) && !/\d{4,}/.test(path)) return true;
  // CarGurus list pages: /Cars/l-Used-… (by place) and /Cars/s-Used-… (by price or style).
  if (host.endsWith('cargurus.com') && /^\/cars\/[ls]-/.test(path)) return true;
  if (host.endsWith('edmunds.com') && /^\/used-[a-z0-9-]+$/.test(path.replace(/\/$/, '')) && !/vin/.test(path)) return true;
  if (host.endsWith('craigslist.org') && /\/search\//.test(path)) return true;
  return false;
}

/** Query parameters that only say where a click came from. */
const TRACKING = /^(utm_\w+|ref|ref_src|referrer|source|gclid|fbclid|mc_cid|mc_eid|cmpid|campaign|trk|si)$/i;

/**
 * A web address as the thing it points at: no scheme, "www.", trailing
 * slash, fragment or tracking parameters ("https://www.cars.com/vehicle/123/?utm_source=x"
 * and "http://cars.com/vehicle/123" are the same). Undefined if it isn't one.
 */
export function sameAddress(url: string): string | undefined {
  let u: URL;
  try { u = new URL(url.trim()); } catch { return undefined; }
  if (!/^https?:$/.test(u.protocol)) return undefined;
  const q = [...u.searchParams].filter(([k]) => !TRACKING.test(k)).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('&');
  return `${u.hostname.replace(/^www\./, '').toLowerCase()}${u.pathname.replace(/\/+$/, '')}${q ? `?${q}` : ''}`;
}

/**
 * What makes an option the same one next run: the fingerprint the agent gave
 * (a VIN, a listing id), else the option's link without tracking bits.
 */
/**
 * A key that is just a vehicle's VIN, however an agent wrote it ("vin|…",
 * "vin:…", "VIN …", or the bare 17 characters): the VIN, lower case. Else undefined.
 */
export function vinKey(key: string): string | undefined {
  const m = /^\s*(?:vin\s*[:|#=\-]?\s*)?([a-hj-npr-z0-9]{17})\s*$/i.exec(key);
  // A VIN has letters and digits both (not a 17-letter word).
  return m && /\d/.test(m[1]) && /[a-z]/i.test(m[1]) ? m[1].toLowerCase() : undefined;
}

export function optionFingerprint(given: string | undefined, data: Record<string, NotebookFieldValue>, fields: readonly NotebookField[]): string | undefined {
  const g = typeof given === 'string' ? given.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 200) : '';
  // One form for a VIN, so "vin:JF1…" and "vin|jf1…" from two runs are one car.
  const vin = g ? vinKey(g) : undefined;
  if (vin) return `vin|${vin}`;
  if (g) return g;
  const link = fields.find((f) => f.role === 'link');
  const url = link ? data[link.key] : undefined;
  if (typeof url !== 'string') return undefined;
  try {
    const u = new URL(url);
    return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}`.toLowerCase();
  } catch { return undefined; }
}

/** An option as widgets see it: its facts by key, plus the role-mapped ones. */
export interface NotebookViewOption {
  id: string;
  title: string;
  /** A short name for cards: the title up to its first comma ("2010 Toyota RAV4 Sport 4WD"). */
  name: string;
  /** The notebook's checks ticked for it. */
  checked: string[];
  /** Checks it failed but stays in for (you chose it): checked, not ticked. */
  failed: string[];
  body: string;
  /** The option's facts by field key. */
  fields: Record<string, NotebookFieldValue>;
  /** For sorting and plotting; a range counts as its midpoint (the span is in `fields`). */
  price?: number;
  /** How well it fits (the notebook's score field), when it has one. */
  score?: number;
  /** Where its facts came from and which are estimates, by field key. */
  factMeta?: Record<string, NotebookFactMeta>;
  measure?: number;
  place?: string;
  org?: string;
  link?: string;
  image?: string;
  when?: string;
  by: string;
  runId?: string;
  firstSeenAt: string;
  lastSeenAt: string;
  /** The seller's photo address, when the kept copy (`image`) came from one. */
  imageSource?: string;
  /** What the picture is: the listing's own photo, a representative one, or an illustration. */
  imageKind?: NotebookPhotoKind;
  /** A logo's shape (a wordmark is wide, an app icon square), so it's sized to read. */
  imageShape?: ImageShape;
  /** The price over time (oldest first), and how it moved since first seen. */
  priceHistory: Array<{ at: string; value: number }>;
  priceChange?: { from: number; to: number; since: string };
  /** Searches by the agent that found it, since it was last seen, that found others but not this one. */
  missedSearches: number;
  /** Missed the last 2 or more of those searches: likely sold, filled or taken down. */
  notSeenLately: boolean;
  /** Against the last run that found options: first found by it, found again by it, or neither. */
  added?: NotebookAddedIn;
  /** Its stage, and its place in the funnel (0 = the first; with steps, the furthest step it got through). */
  stage?: string;
  stageIndex: number;
  ruledOut?: { reason: string; at: string; by: string; stage?: string; gone?: boolean };
  /** Picked in the notebook's decision. */
  chosen?: boolean;
  /** One of sua's latest picks for the decision. */
  suggested?: boolean;
  /** Its link is a search or results page (several options share it, or it looks like one), not its own. */
  linkIsList?: boolean;
  /** On the 2x2 (0–100), from its scored criteria, when enough of each axis is known. */
  suitability?: number;
  feasibility?: number;
  /** First on the scorecard and not provisional: the comparison's leader. */
  leader?: boolean;
}

/** One stage of the funnel: how many got this far, are here now, or were ruled out here (and why). */
export interface NotebookFunnelStage {
  stage: string;
  reached: number;
  here: number;
  ruledOut: number;
  reasons: Array<{ reason: string; count: number }>;
}

export interface NotebookViewEntry { id: string; kind: NotebookEntryKind; title: string; body: string; by: string; runId?: string; at: string }

/**
 * The data a notebook's widgets bind to, under `/notebook`: the same shape for
 * every notebook, so a shortlist or a price map built for one works on any.
 */
export interface NotebookViewData {
  notebook: {
    id: string;
    title: string;
    statement: string;
    status: NotebookStatus;
    decision?: string;
    limits: string[];
    criteria: NotebookCriterion[];
    progress: { met: number; total: number };
    fields: NotebookField[];
    stages: string[];
    /** Options still in the running, then the ruled-out ones. */
    options: NotebookViewOption[];
    /** Per stage, in order; empty when the notebook has no stages. */
    funnel: NotebookFunnelStage[];
    active: number;
    ruledOutCount: number;
    notes: NotebookViewEntry[];
    evidence: NotebookViewEntry[];
    decisions: NotebookViewEntry[];
    /** Everything, newest first. */
    history: NotebookViewEntry[];
    lastRunAt?: string;
    lastRunNote?: string;
    /** When it has weighted criteria: the scorecard, worked out in code (notebook-scorecard.ts). */
    scorecard?: Scorecard;
  };
}

/** How an option stands against the last run that found options. */
export type NotebookAddedIn = 'new' | 'again' | 'earlier';

/** New (first found at or after `since`), seen again then, or from before; undefined with no run to compare to. */
export function addedIn(e: Pick<NotebookEntry, 'createdAt' | 'lastSeenAt'>, since: string | undefined): NotebookAddedIn | undefined {
  if (!since) return undefined;
  if (e.createdAt >= since) return 'new';
  return (e.lastSeenAt ?? '') >= since ? 'again' : 'earlier';
}

/** Searches in a row an option can miss before it reads as "not seen lately". */
export const NOT_SEEN_AFTER_MISSES = 2;

/** History for the view, read from the store (omit for a view without it). */
export interface NotebookViewHistory {
  sightings(entryId: string): Array<{ at: string; correctedBy?: string; data: Record<string, NotebookFieldValue> }>;
  missedSearches(notebookId: string, e: NotebookEntry): number;
  /** When the last run that found options started (NotebookStore.lastFindAt). */
  lastFindAt?(notebookId: string): string | undefined;
  hasPhoto?(entryId: string): boolean;
  photoKind?(entryId: string): NotebookPhotoKind | undefined;
  photoShape?(entryId: string): ImageShape | undefined;
}

/** Where the dashboard serves an option's kept photo. */
export function notebookPhotoPath(notebookId: string, entryId: string): string {
  return `/notebooks/${encodeURIComponent(notebookId)}/entries/${encodeURIComponent(entryId)}/photo`;
}

export function notebookViewData(nb: Notebook, entries: readonly NotebookEntry[], history?: NotebookViewHistory): NotebookViewData {
  const byRole = new Map(nb.fields.filter((f) => f.role).map((f) => [f.role!, f.key]));
  const pick = (data: Record<string, NotebookFieldValue>, role: NotebookFieldRole) => {
    const key = byRole.get(role);
    return key === undefined ? undefined : data[key];
  };
  const view = (e: NotebookEntry): NotebookViewEntry => ({ id: e.id, kind: e.kind, title: e.title, body: e.body, by: e.by, ...(e.runId ? { runId: e.runId } : {}), at: e.createdAt });
  const since = history?.lastFindAt?.(nb.id);
  const options = entries.filter((e) => e.kind === 'option').map((e): NotebookViewOption => {
    const data = e.data ?? {};
    const added = addedIn(e, since);
    const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
    const price = fieldNumber(pick(data, 'price'));
    const measure = fieldNumber(pick(data, 'measure'));
    const score = fieldNumber(pick(data, 'score'));
    const org = str(pick(data, 'org'));
    const place = str(pick(data, 'place'));
    // What a reader opens: the page itself, not the text copy of it the research read.
    const link = readerPage(optionLink(nb.fields, data));
    // The kept copy when there is one; never the seller's address directly.
    const imageSource = str(pick(data, 'image'));
    const image = history?.hasPhoto?.(e.id) ? notebookPhotoPath(nb.id, e.id) : undefined;
    const imageKind = image ? history?.photoKind?.(e.id) : undefined;
    const imageShape = imageKind === 'logo' ? history?.photoShape?.(e.id) : undefined;
    const when = pick(data, 'when');
    return {
      id: e.id, title: e.title, name: shortName(e.title), checked: e.checked ?? [], failed: Object.keys(e.failedChecks ?? {}), body: e.body, fields: data,
      ...(e.factMeta && Object.keys(e.factMeta).length ? { factMeta: e.factMeta } : {}),
      ...(price !== undefined ? { price } : {}), ...(measure !== undefined ? { measure } : {}), ...(score !== undefined ? { score } : {}),
      ...(place ? { place } : {}), ...(org ? { org } : {}), ...(link ? { link } : {}), ...(image ? { image } : {}), ...(imageKind ? { imageKind } : {}), ...(imageShape ? { imageShape } : {}), ...(imageSource ? { imageSource } : {}),
      ...(when !== undefined ? { when: String(when) } : {}),
      by: e.by, ...(e.runId ? { runId: e.runId } : {}),
      firstSeenAt: e.createdAt, lastSeenAt: e.lastSeenAt ?? e.createdAt,
      ...priceTrend(e, byRole.get('price'), history),
      ...(() => { const m = history ? history.missedSearches(nb.id, e) : 0; return { missedSearches: m, notSeenLately: m >= NOT_SEEN_AFTER_MISSES }; })(),
      ...(added ? { added } : {}),
      ...(e.stage ? { stage: e.stage } : {}),
      stageIndex: Math.max(0, nb.stages.findIndex((s) => s === (e.ruledOut?.stage ?? e.stage))),
      ...(e.ruledOut ? { ruledOut: e.ruledOut } : {}),
      ...(e.chosenAt ? { chosen: true } : {}),
      ...(e.suggestedAt ? { suggested: true } : {}),
    };
  });
  distinctNames(options);
  options.sort((a, b) => Number(!!a.ruledOut) - Number(!!b.ruledOut));
  // A link several options share, or one shaped like a search page, isn't any one option's own.
  const linkF = nb.fields.find((f) => f.role === 'link');
  if (linkF) {
    const addr = (o: NotebookViewOption) => { const v = o.fields[linkF.key]; return typeof v === 'string' ? sameAddress(v) : undefined; };
    const count = new Map<string, number>();
    for (const o of options) { const a = addr(o); if (a) count.set(a, (count.get(a) ?? 0) + 1); }
    for (const o of options) {
      const v = o.fields[linkF.key]; const a = addr(o);
      if (a && ((count.get(a) ?? 0) > 1 || (typeof v === 'string' && isListPage(v)))) o.linkIsList = true;
    }
  }
  // With steps, the funnel is the steps: how far each option got through them
  // (found, facts sourced, checked, chosen), not the stages it was moved to by hand.
  const steps = optionSteps(nb.steps ?? []);
  const funnelStages = steps.length > 1 ? stepFunnelLabels(steps) : nb.stages;
  if (steps.length > 1) {
    for (const o of options) {
      let i = 0;
      while (i + 1 < steps.length && optionPassesStep(nb, o, steps[i + 1])) i++;
      o.stageIndex = i;
    }
  }
  const funnel: NotebookFunnelStage[] = funnelStages.map((stage, i) => {
    const out = options.filter((o) => o.ruledOut && o.stageIndex === i);
    const reasons = new Map<string, number>();
    for (const o of out) { const r = o.ruledOut!.reason.toLowerCase(); reasons.set(r, (reasons.get(r) ?? 0) + 1); }
    // Chosen is what you picked, whatever the steps before it got to.
    if (steps.length > 1 && steps[i]?.kind === 'decide') {
      const picked = options.filter((o) => o.chosen && !o.ruledOut).length;
      return { stage, reached: picked, here: picked, ruledOut: out.length, reasons: [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([reason, count]) => ({ reason, count })) };
    }
    return {
      stage,
      reached: options.filter((o) => o.stageIndex >= i).length,
      here: options.filter((o) => !o.ruledOut && o.stageIndex === i).length,
      ruledOut: out.length,
      reasons: [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([reason, count]) => ({ reason, count })),
    };
  });
  // Weighted criteria: the scorecard in code, and each option's place on the 2x2.
  const card = scoreCriteria(nb.fields).length
    ? scorecard(nb.fields, nb.checks, entries.filter((e) => e.kind === 'option').map((e) => ({ id: e.id, title: e.title, data: e.data, checked: e.checked, failedChecks: e.failedChecks, ruledOut: e.ruledOut })))
    : undefined;
  if (card) {
    const at = new Map(card.rows.map((r) => [r.id, r]));
    for (const o of options) {
      const r = at.get(o.id);
      if (r?.suitability !== undefined) o.suitability = r.suitability;
      if (r?.feasibility !== undefined) o.feasibility = r.feasibility;
      if (card.leader === o.id) o.leader = true;
    }
  }
  return {
    notebook: {
      id: nb.id, title: nb.title, statement: nb.statement, status: nb.status,
      ...(nb.decision ? { decision: nb.decision } : {}),
      limits: nb.params, criteria: nb.criteria, progress: notebookProgress(nb), fields: nb.fields, stages: nb.stages,
      options, funnel,
      active: options.filter((o) => !o.ruledOut).length,
      ruledOutCount: options.filter((o) => o.ruledOut).length,
      notes: entries.filter((e) => e.kind === 'note').map(view),
      evidence: entries.filter((e) => e.kind === 'evidence').map(view),
      decisions: entries.filter((e) => e.kind === 'decision').map(view),
      history: entries.map(view),
      ...(nb.lastRunAt ? { lastRunAt: nb.lastRunAt } : {}),
      ...(nb.lastRunNote ? { lastRunNote: nb.lastRunNote } : {}),
      ...(card ? { scorecard: card } : {}),
    },
  };
}

/**
 * An option's listing link: its link field, else a link-typed field, else
 * the first fact holding a web address ("Availability: https://…"), so a
 * notebook whose fields don't name a link still gets photos and a Listing button.
 */
const CODE_HOSTS = /(^|\.)(github\.com|githubusercontent\.com|gitlab\.com|bitbucket\.org|codeberg\.org|sr\.ht)$/i;
/**
 * The address a person opens for a page the research read as text. Sites
 * serve a text copy of a page for machines (the same address ending ".md",
 * or a job board's "/jobs/view/<id>"); kept as an option's link or a fact's
 * source, it opens as raw text. This gives the page's own address back. A
 * file that really is Markdown (on a code host) is left alone. Pure.
 */
export function readerPage<T extends string | undefined>(url: T): T {
  if (!url) return url;
  let u: URL;
  try { u = new URL(url); } catch { return url; }
  if (!/^https?:$/.test(u.protocol) || CODE_HOSTS.test(u.hostname)) return url;
  // Workable: apply.workable.com/<company>/jobs/view/<id>(.md) is the text copy of apply.workable.com/<company>/j/<id>/.
  const w = u.hostname === 'apply.workable.com' ? /^\/([^/]+)\/jobs\/view\/([A-Za-z0-9]+)(?:\.md)?\/?$/.exec(u.pathname) : null;
  if (w) { u.pathname = `/${w[1]}/j/${w[2]}/`; return u.toString() as T; }
  if (/[^/]\.md$/i.test(u.pathname)) { u.pathname = u.pathname.replace(/\.md$/i, ''); return u.toString() as T; }
  return url;
}

export function optionLink(fields: readonly NotebookField[], data: Record<string, NotebookFieldValue> | undefined): string | undefined {
  const url = (v: unknown) => (typeof v === 'string' && /^https?:\/\/\S+$/i.test(v.trim()) ? v.trim() : undefined);
  const byRole = fields.find((f) => f.role === 'link');
  if (byRole) return url(data?.[byRole.key]);
  for (const f of fields.filter((x) => x.type === 'url' && x.role !== 'image')) { const u = url(data?.[f.key]); if (u) return u; }
  for (const f of fields.filter((x) => x.role !== 'image' && x.type !== 'image')) { const u = url(data?.[f.key]); if (u) return u; }
  return undefined;
}

/**
 * Every number a text states, read the ways people write them: "$4,023",
 * "4023", "136.64", "4.9k", "157k mi", "1.2M", "18 million", and ranges
 * like "125-175k" (the suffix applies to both ends).
 */
export function numbersInText(text: string): number[] {
  const out: number[] = [];
  const mult = (s: string | undefined) => {
    const w = (s ?? '').toLowerCase();
    return w === 'k' || w === 'thousand' ? 1e3 : w === 'm' || w === 'mm' || w === 'million' ? 1e6 : w === 'b' || w === 'billion' ? 1e9 : 1;
  };
  const num = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)';
  const suffix = '(?:\\s?(k|m|mm|b|thousand|million|billion)\\b)?';
  const re = new RegExp(`${num}${suffix}(?:\\s?(?:-|–|—|to)\\s?\\$?${num}${suffix})?`, 'gi');
  for (const m of text.matchAll(re)) {
    const a = Number(m[1].replace(/,/g, ''));
    const b = m[3] !== undefined ? Number(m[3].replace(/,/g, '')) : undefined;
    const ma = mult(m[2]); const mb = mult(m[4]);
    out.push(a, a * ma);
    // "125-175k": the second end's suffix is the first's too.
    if (b !== undefined) out.push(b, b * mb, a * mb);
  }
  // Small counts are often words: "two hooks", "a dozen".
  const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, dozen: 12, single: 1, double: 2, pair: 2 };
  for (const m of text.toLowerCase().matchAll(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|single|double|pair)\b/g)) out.push(WORDS[m[1]]);
  return out.filter((n) => Number.isFinite(n));
}

/**
 * Keep only the numbers a source actually states: each numeric fact (a range
 * by both ends) must match a number in `text` (within 1%, so "157k" covers
 * 156,870). Text facts are kept. Returns what's kept and what was left out.
 */
export function groundFacts(data: Record<string, unknown> | undefined, text: string): { data: Record<string, unknown>; dropped: Array<{ key: string; value: unknown }> } {
  const found = numbersInText(text);
  const stated = (n: number) => found.some((x) => Math.abs(x - n) <= Math.max(0.005, Math.abs(n) * 0.01));
  const kept: Record<string, unknown> = {};
  const dropped: Array<{ key: string; value: unknown }> = [];
  for (const [key, raw] of Object.entries(data ?? {})) {
    // A fact may come as {value, source, …}.
    const v = raw && typeof raw === 'object' && !Array.isArray(raw) && 'value' in (raw as object) ? (raw as { value: unknown }).value : raw;
    const nums = typeof v === 'number' ? [v]
      : isRange(v) ? [v.min, v.max]
        : typeof v === 'string' && /^\s*\$?\s*[\d,.]+\s*[km]?\s*$/i.test(v) ? (() => { const r = numbersInText(v); return [r[1] ?? r[0]]; })()
          : [];
    if (nums.length && !nums.every(stated)) { dropped.push({ key, value: v }); continue; }
    kept[key] = raw;
  }
  return { data: kept, dropped };
}

/**
 * The unambiguous facts in an option's text, for the notebook's fields: a
 * dollar amount for the price, a number with the measure's unit ("157k mi"),
 * a leading year for a `year` field, the first web address for the link.
 */
export function readOptionText(text: string, fields: readonly NotebookField[]): Record<string, NotebookFieldValue> {
  const out: Record<string, NotebookFieldValue> = {};
  const num = (s: string) => { const k = /k$/i.test(s); const v = Number(s.replace(/[k,]/gi, '')); return Number.isFinite(v) ? (k ? v * 1000 : v) : undefined; };
  for (const f of fields) {
    if (f.role === 'price' && f.type === 'money') {
      // A span ("$150k–$160k", a salary) is a range, not its first number.
      const r = f.range ? /\$\s?(\d[\d,]*(?:\.\d+)?k?)\s*(?:-|–|—|to)\s*\$?\s?(\d[\d,]*(?:\.\d+)?k?)/i.exec(text) : null;
      const lo = r ? num(/k$/i.test(r[2]) && !/k$/i.test(r[1]) && Number(r[1].replace(/,/g, '')) < 1000 ? `${r[1]}k` : r[1]) : undefined;
      const hi = r ? num(r[2]) : undefined;
      if (lo !== undefined && hi !== undefined && hi >= lo) { out[f.key] = { min: lo, max: hi }; continue; }
      const m = /\$\s?(\d[\d,]*(?:\.\d+)?k?)/i.exec(text);
      const v = m ? num(m[1]) : undefined;
      if (v !== undefined) out[f.key] = v;
    } else if (f.role === 'measure' && f.unit) {
      const unit = f.unit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const m = new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?k?)\\s*${unit}\\b`, 'i').exec(text);
      const v = m ? num(m[1]) : undefined;
      if (v !== undefined) out[f.key] = v;
    } else if (f.key === 'year' && f.type === 'number') {
      const m = /^\s*((?:19|20)\d{2})\b/.exec(text);
      if (m) out[f.key] = Number(m[1]);
    } else if (f.role === 'link') {
      const m = /https?:\/\/[^\s<>"'()]+/.exec(text);
      if (m) out[f.key] = m[0].replace(/[.,;:!?]+$/, '');
    }
  }
  return out;
}

/** An option's price over its sightings, and the change from the first to the latest. */
function priceTrend(e: NotebookEntry, priceKey: string | undefined, history?: NotebookViewHistory): Pick<NotebookViewOption, 'priceHistory' | 'priceChange'> {
  if (!priceKey || !history) return { priceHistory: [] };
  const all = history.sightings(e.id);
  // A corrected price replaces what came before it: the wrong one isn't a price move.
  const from = all.reduce((at, s, i) => (s.correctedBy && s.data[priceKey] !== undefined ? i : at), 0);
  const points = all.slice(from)
    .map((s) => ({ at: s.at, value: fieldNumber(s.data[priceKey]) }))
    .filter((p): p is { at: string; value: number } => p.value !== undefined);
  // Only changes count: the same price seen five times is one point.
  const priceHistory = points.filter((p, i) => i === 0 || p.value !== points[i - 1].value);
  const first = priceHistory[0];
  const last = priceHistory[priceHistory.length - 1];
  return { priceHistory, ...(first && last && first.value !== last.value ? { priceChange: { from: first.value, to: last.value, since: first.at } } : {}) };
}

const TITLE_STOP = new Set(['the', 'and', 'for', 'with', 'used', 'sale', 'new', 'near', 'from', 'car', 'cars', 'listing', 'listings', 'search', 'results']);

/**
 * Is this page about this option? A listing's own page names it; a results
 * page ("Used Subaru Forester for sale in Seattle") usually doesn't carry the
 * year and model together. A year in the option's title must appear, and so
 * must one other distinctive word.
 */
export function previewMatchesOption(pageTitle: string, optionTitle: string): boolean {
  const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length >= 3 && !TITLE_STOP.has(w));
  const page = new Set(words(pageTitle));
  const opt = words(optionTitle);
  const years = opt.filter((w) => /^(19|20)\d{2}$/.test(w));
  if (years.length && !years.some((y) => page.has(y))) return false;
  const rest = opt.filter((w) => !/^\d+$/.test(w));
  return rest.some((w) => page.has(w)) && (years.length > 0 || rest.filter((w) => page.has(w)).length >= 2);
}

/**
 * Does this address look like one listing (it carries an id: five or more
 * digits in its path or query) rather than a page of search results?
 */
export function looksLikeOneListing(url: string): boolean {
  try {
    const u = new URL(url);
    if (/\/l-used-|searchresults|\/search\b|\/results\b/i.test(u.pathname)) return false;
    return /\d{5,}/.test(u.pathname + u.search);
  } catch { return false; }
}

/**
 * Options that share a short name ("Staff Software Engineer" seven times in a
 * job search) are told apart: whose it is goes first ("Acme · Staff Software
 * Engineer"), and two of the same name from the same place also keep the
 * next part of their title ("…, Applied AI"). A name nothing else shares
 * stays as it is. Changes `name` in place.
 */
export function distinctNames(options: Array<{ name: string; title: string; org?: string }>): void {
  const key = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const groups = (of: typeof options) => {
    const m = new Map<string, typeof options>();
    for (const o of of) m.set(key(o.name), [...(m.get(key(o.name)) ?? []), o]);
    return [...m.values()].filter((g) => g.length > 1);
  };
  for (const g of groups(options)) {
    // Whose it is tells them apart only when they aren't all the same one's.
    if (new Set(g.map((o) => key(o.org ?? ''))).size < 2) continue;
    for (const o of g) if (o.org && !key(o.name).includes(key(o.org))) o.name = `${o.org} · ${o.name}`;
  }
  for (const g of groups(options)) {
    for (const o of g) {
      const short = shortName(o.title);
      if (short === o.title || !o.title.startsWith(short)) continue;
      const next = /^\s*(?:,|[—–-])\s*((?:[^,(]|\([^)]*\))+?)(?:,|\s[—–-]\s|$)/.exec(o.title.slice(short.length))?.[1]?.trim();
      if (next && !/[\d$]/.test(next)) o.name = `${o.name}, ${next}`;
    }
  }
}

/**
 * "2016 Toyota Corolla iM, 81,300 mi, $9,800, Fairview" → "2016 Toyota Corolla iM".
 * Only when what follows is facts (numbers, a price): "Staff Engineer, Stripe" stays whole.
 */
export function shortName(title: string): string {
  // Commas inside brackets ("Director, Accounting (Remote, US)") don't end a part.
  const m = /^((?:[^,(]|\([^)]*\))+?)(?:,|\s[—–-]\s)(.*)$/.exec(title);
  if (!m) return title;
  const head = m[1].trim();
  if (!(head.length >= 4 && /[\d$]/.test(m[2]))) return title;
  // One word ("Director, Accounting Operations, $192k–$300k") says too little: keep the next part too.
  if (!/\s/.test(head)) {
    const next = /^\s*((?:[^,(]|\([^)]*\))+?)(?:,|\s[—–-]\s|$)/.exec(m[2])?.[1]?.trim();
    if (next && !/[\d$]/.test(next)) return `${head}, ${next}`;
  }
  return head;
}

/**
 * Do two values of a number agree? Rounded text ("157k mi") still agrees
 * with 157,000 or 156,870; a number agrees with a range it falls in ("from
 * $150k" with $150k–$160k), and two ranges when both ends do.
 */
function agrees(x: NotebookFieldValue, v: NotebookFieldValue): boolean {
  const tol = (n: number) => Math.max(1, Math.abs(n) * 0.01);
  const near = (p: number, q: number) => Math.abs(p - q) <= tol(q);
  const within = (n: number, r: { min: number; max: number }) => n >= r.min - tol(r.min) && n <= r.max + tol(r.max);
  if (isRange(x) && isRange(v)) return near(x.min, v.min) && near(x.max, v.max);
  if (isRange(x) && typeof v === 'number') return within(v, x);
  if (typeof x === 'number' && isRange(v)) return within(x, v);
  const nx = fieldNumber(x); const nv = fieldNumber(v);
  return nx === undefined || nv === undefined || near(nx, nv);
}

/** Do two sets of facts disagree on a number both state (year, price, the measure)? */
function contradicts(a: Record<string, NotebookFieldValue>, b: Record<string, NotebookFieldValue>): boolean {
  for (const [k, v] of Object.entries(b)) {
    const x = a[k];
    if (x === undefined) continue;
    if (!agrees(x, v)) return true;
    // Text (a link especially) isn't evidence of a mix-up: an option's text
    // often cites another page, a source or the post it's quoted from.
  }
  return false;
}

/**
 * The first link in an option's text only stands in for its link when it
 * has none: the text may cite a source, not the option's own page.
 */
function withoutTextLink(stated: Record<string, NotebookFieldValue>, fields: readonly NotebookField[], known: Record<string, unknown>): Record<string, NotebookFieldValue> {
  const linkKey = fields.find((f) => f.role === 'link')?.key;
  if (!linkKey || stated[linkKey] === undefined || known[linkKey] === undefined) return stated;
  const { [linkKey]: _cited, ...rest } = stated;
  return rest;
}

/**
 * What decides the best option: the notebook's score field when it has one
 * (higher is better unless it says otherwise), else its price field (lower
 * is better unless it says otherwise, as for a salary).
 */
export function rankBy(nb: Pick<Notebook, 'fields'>): { field?: NotebookField; by: 'score' | 'price'; better: 'higher' | 'lower' } {
  const score = nb.fields.find((f) => f.role === 'score');
  if (score) return { field: score, by: 'score', better: score.better ?? 'higher' };
  const price = nb.fields.find((f) => f.role === 'price');
  return { field: price, by: 'price', better: price?.better ?? 'lower' };
}

/**
 * Steps as given (an agent, a sentence, a form): known kinds, a title, a
 * valid agent id, a whole-number target; at most MAX_STEPS. `prior` keeps a
 * step's status and tries when its id is kept.
 */
export function cleanSteps(list: readonly unknown[], prior: readonly NotebookStep[] = []): NotebookStep[] {
  const out: NotebookStep[] = [];
  const given = new Set((Array.isArray(list) ? list : []).map((x) => (x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string' ? (x as { id: string }).id : '')).filter(Boolean));
  for (const raw of Array.isArray(list) ? list : []) {
    if (!raw || typeof raw !== 'object') continue;
    // A step given sua's site reader as its agent reads a page, whatever kind it was given: as a find or source step
    // it would run without the page's address and fail before starting. It's a read step, which the reader does.
    const x: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
    if (x.agentId === SITE_READER_AGENT) { x.kind = 'read'; delete x.agentId; delete x.target; delete x.note; }
    const kind = NOTEBOOK_STEP_KINDS.find((k) => k === x.kind);
    const title = typeof x.title === 'string' ? x.title.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
    if (!kind || !title) continue;
    let id = typeof x.id === 'string' && ID_RE.test(x.id) ? x.id : '';
    // A new step never takes an id another step in the list already has (a step added in front doesn't renumber the rest).
    if (!id || out.some((s) => s.id === id)) { let n = out.length + 1; while (out.some((s) => s.id === `s${String(n)}`) || given.has(`s${String(n)}`)) n++; id = `s${String(n)}`; }
    const was = prior.find((s) => s.id === id && s.kind === kind);
    const status = STEP_STATUSES.find((v) => v === x.status) ?? was?.status ?? 'todo';
    const target = typeof x.target === 'number' && Number.isFinite(x.target) ? Math.min(100, Math.max(1, Math.round(x.target))) : undefined;
    const top = typeof x.top === 'number' && Number.isFinite(x.top) ? Math.min(50, Math.max(1, Math.round(x.top))) : undefined;
    const tries = typeof x.tries === 'number' && x.tries >= 0 ? Math.floor(x.tries) : was?.tries ?? 0;
    const note = typeof x.note === 'string' && x.note.trim() ? x.note.trim().slice(0, 200) : was?.note;
    const doneAt = typeof x.doneAt === 'string' ? x.doneAt : was?.doneAt;
    const stalled = typeof x.stalled === 'boolean' ? x.stalled : was?.status === status ? was?.stalled : undefined;
    const movedOn = typeof x.movedOn === 'boolean' ? x.movedOn : was?.status === status ? was?.movedOn : undefined;
    const why = typeof x.why === 'string' && x.why.trim() ? x.why.replace(/\s+/g, ' ').trim().slice(0, 300) : was?.status === status ? was?.why : undefined;
    const blocked = typeof x.blocked === 'string' ? x.blocked.replace(/\s+/g, ' ').trim().slice(0, 300) : was?.status === status ? was?.blocked : undefined;
    const facts = kind === 'source' && Array.isArray(x.facts)
      ? [...new Set(x.facts.filter((f): f is string => typeof f === 'string').map((f) => f.trim()).filter(Boolean))].slice(0, 12)
      : [];
    out.push({
      id, title, kind, status, tries,
      ...(typeof x.agentId === 'string' && ID_RE.test(x.agentId) ? { agentId: x.agentId } : {}),
      ...((kind === 'find' || kind === 'narrow' || kind === 'decide' || kind === 'write') && target !== undefined ? { target } : {}),
      ...(facts.length ? { facts } : {}),
      ...((kind === 'source' || kind === 'check') && top !== undefined ? { top } : {}),
      ...(kind === 'profile' && typeof x.subject === 'string' && x.subject.trim() ? { subject: x.subject.replace(/\s+/g, ' ').trim().slice(0, 80) } : {}),
      ...(kind === 'read' && typeof x.page === 'string' && /^https?:\/\/\S+$/i.test(x.page.trim()) ? { page: x.page.trim().slice(0, 500) } : {}),
      ...(kind === 'write' && (x.shape === 'answer' || x.shape === 'plan' || x.shape === 'writeup') ? { shape: x.shape } : {}),
      ...(note ? { note } : {}),
      ...(status === 'stuck' && stalled ? { stalled: true } : {}),
      ...(status === 'done' && movedOn ? { movedOn: true } : {}),
      ...(why && (status === 'stuck' || (status === 'done' && movedOn)) ? { why } : {}),
      ...(blocked && status === 'todo' ? { blocked } : {}),
      ...(status === 'done' && doneAt ? { doneAt } : {}),
    });
    if (out.length === MAX_STEPS) break;
  }
  return out;
}

/** The facts worth looking up for an option: not its link or picture (it has one or doesn't), not its fit score (sua gives it). */
export function trackedFacts(nb: Pick<Notebook, 'fields'>): NotebookField[] {
  return nb.fields.filter((f) => f.role !== 'link' && f.role !== 'image' && f.role !== 'score' && f.type !== 'image' && f.type !== 'url');
}

/** The facts a source step looks up: the ones it names that the notebook tracks, else all it tracks. */
export function stepFacts(nb: Pick<Notebook, 'fields'>, step: Pick<NotebookStep, 'facts'>): NotebookField[] {
  const tracked = trackedFacts(nb);
  // Named, a step may also look up each option's own page (the link field).
  const named = step.facts?.length ? nb.fields.filter((f) => step.facts!.includes(f.key) && (tracked.includes(f) || f.role === 'link')) : [];
  return named.length ? named : tracked;
}

/** How far a step is toward its goal: `have` of `want`, and what's still missing (one line each). */
export interface NotebookStepProgress {
  met: boolean; have: number; want: number; missing: string[];
  /** What it counts, when not options ("publishers": an answer's find step, ADR-0081). */
  unit?: string;
  /** A check step's option-by-check pairs: how many are still open (neither met nor not met), of how many. A try is judged by how many it settles. */
  cells?: { open: number; total: number };

}

/**
 * Whether a step has met its goal, from the notebook alone (no model):
 * find, enough options in the running; source, every one has the facts the
 * step looks up (counted fact by fact); check, every one has each check ticked (a failed one is ruled out,
 * so it's no longer in the running); decide, only when you've confirmed it.
 */
/** Hosts that publish for many companies (applicant-tracking job boards): one host, many sources. */
const MANY_PUBLISHER_HOSTS = /(^|\.)(ashbyhq\.com|greenhouse\.io|lever\.co|myworkdayjobs\.com|workable\.com|smartrecruiters\.com|bamboohr\.com|recruitee\.com|jobvite\.com|icims\.com|breezy\.hr)$/i;

/** A shortlist's find step counts at most this share of its target from one site (rounded up), once the target is at least SPREAD_MIN. */
export const SPREAD_MIN = 4;

/**
 * Whether a shortlist's options lean on one site: the most common site among
 * their own links, and how many from it are over half the target (rounded up).
 * None when the target is small, few options have links, or the notebook names
 * that site (you asked for it), or the site is a job board that hosts many
 * companies' postings. The find step uses it for one more try elsewhere. Pure.
 */
export function siteSpread(nb: Notebook, entries: readonly NotebookEntry[], options: ReadonlyArray<{ id: string; fields: Record<string, NotebookFieldValue> }>, step: { title?: string }, want: number): { host: string; over: number } | undefined {
  if (want < SPREAD_MIN) return undefined;
  const byId = new Map(entries.map((e) => [e.id, e]));
  const hostOf = (u: string | undefined) => { try { return u && /^https?:/i.test(u) ? new URL(u).hostname.replace(/^www\./, '').toLowerCase() : undefined; } catch { return undefined; } };
  const counts = new Map<string, number>();
  let linked = 0;
  for (const o of options) {
    const h = hostOf(optionLink(nb.fields, o.fields) ?? byId.get(o.id)?.fingerprint);
    if (!h) continue;
    linked++;
    counts.set(h, (counts.get(h) ?? 0) + 1);
  }
  if (linked < SPREAD_MIN) return undefined;
  const [host, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
  const cap = Math.ceil(want / 2);
  // A job board that hosts many companies' postings is many publishers on one host.
  if (!host || n <= cap || MANY_PUBLISHER_HOSTS.test(host)) return undefined;
  // You asked for that site ("on Crutchfield", "site:crutchfield.com"): one site is what you want.
  const name = host.split('.').slice(-2, -1)[0] ?? host;
  const asked = [nb.title, nb.statement, nb.asked ?? '', step.title ?? '', ...nb.params].join(' ').toLowerCase();
  if (asked.includes(host) || (name.length >= 4 && asked.includes(name))) return undefined;
  return { host, over: n - cap };
}

/** A profile step is met with this many facts learned about who the notebook is about. */
export const PROFILE_FACTS_WANTED = 4;
/** The pages an answer's check step traces: its evidence with a page, one per page (the first filed), newest first. */
export function answerTracePages(entries: readonly NotebookEntry[]): NotebookEntry[] {
  const seen = new Set<string>();
  return entries.filter((e) => e.kind === 'evidence' && e.fingerprint && /^https?:\/\//i.test(e.fingerprint))
    .filter((e) => { const k = e.fingerprint!.toLowerCase().replace(/[#?].*$/, '').replace(/\/+$/, ''); if (seen.has(k)) return false; seen.add(k); return true; });
}

/** How many publishers outside an answer's subjects its find step wants (agreement among the subjects' own pages isn't corroboration). */
export const ANSWER_OUTSIDE_PUBLISHERS = 2;

/** A write step with no target is met with this many talking points. */
export const BRIEFING_POINTS_WANTED = 3;

export function stepProgress(nb: Notebook, entries: readonly NotebookEntry[], step: Pick<NotebookStep, 'kind' | 'target' | 'status' | 'facts' | 'top'> & { shape?: NotebookStep['shape']; title?: string }): NotebookStepProgress {
  const ranked = rankOptions(nb, notebookViewData(nb, entries).notebook.options);
  // A source or check step on the top N counts only those.
  const options = (step.kind === 'source' || step.kind === 'check') && step.top ? ranked.slice(0, step.top) : ranked;
  if (step.kind === 'profile') {
    // About who it's about, not its options: a few facts learned about them (person and company together).
    const facts = [...(nb.about?.person?.facts ?? []), ...(nb.about?.company?.facts ?? [])];
    const want = PROFILE_FACTS_WANTED;
    const have = Math.min(want, facts.length);
    const missing = have >= want ? [] : [...new Set([...(nb.about?.person?.notFound ?? []), ...(nb.about?.company?.notFound ?? [])])].slice(0, 6);
    return { met: have >= want, have, want, missing: have >= want ? [] : missing.length ? missing : ['who they are'] };
  }
  if (step.kind === 'read') {
    // About a page, not its options: the page read, with at least one note that quotes it.
    const have = nb.siteRead?.observations.length ? 1 : 0;
    return { met: have === 1, have, want: 1, missing: have ? [] : ['how the page reads'] };
  }
  if (step.kind === 'write' && step.shape === 'plan') {
    // About the notebook, not its options: the plan written.
    const have = nb.plan?.items.length ? 1 : 0;
    return { met: have === 1, have, want: 1, missing: have ? [] : ['the plan'] };
  }
  if (step.kind === 'write' && (step.shape === 'answer' || step.shape === 'writeup')) {
    // About the notebook, not its options: the answer (or the shortlist's write-up, kept as one) written.
    const have = nb.answer?.text ? 1 : 0;
    return { met: have === 1, have, want: 1, missing: have ? [] : [step.shape === 'writeup' ? 'the write-up' : 'the answer'] };
  }
  if (step.kind === 'write') {
    // About the notebook, not its options: enough talking points written.
    const want = step.target ?? BRIEFING_POINTS_WANTED;
    const have = Math.min(want, nb.briefing?.points.length ?? 0);
    return { met: have >= want, have, want, missing: have >= want ? [] : ['the talking points'] };
  }
  if (step.kind === 'find') {
    const want = step.target ?? 5;
    // An answer is explained from sources, and counts who publishes them: several pages from one publisher are one voice (SIFT, ADR-0081).
    const answers = nb.steps?.some((s) => s.kind === 'write' && s.shape === 'answer');
    // A briefing on one subject counts its pages (it has its own rule for outside sources, ADR-0080); a shortlist, its options.
    if (!answers || nb.briefOn) {
      const n = options.length + (answers ? new Set(entries.filter((e) => e.kind === 'evidence').map((e) => e.fingerprint || e.title)).size : 0);
      return { met: n >= want, have: n, want, missing: n >= want ? [] : [`${String(want - n)} more`] };
    }
    const subjects = answerSubjects(nb);
    const pages = new Map<string, NotebookSourceOrigin>();
    for (const e of entries) {
      if (e.kind !== 'evidence') continue;
      const o = evidenceOrigin(e, subjects) ?? { publisher: e.title };
      pages.set((e.fingerprint || e.title).toLowerCase(), o);
    }
    const spread = sourceSpread([...pages.values()]);
    const have = options.length + spread.publishers;
    // Agreement among the subjects' own pages isn't corroboration: it needs two from outside them.
    const outsideShort = subjects.length && spread.outside < ANSWER_OUTSIDE_PUBLISHERS ? ANSWER_OUTSIDE_PUBLISHERS - spread.outside : 0;
    const missing = [...(have < want ? [`${String(want - have)} more publisher${want - have === 1 ? '' : 's'}`] : []), ...(outsideShort ? [`${String(outsideShort)} from outside ${subjects.join(', ')}`] : [])];
    return { met: !missing.length, have, want, missing, unit: 'publishers' };
  }
  if (step.kind === 'source') {
    const tracked = stepFacts(nb, step);
    const gaps = options.map((o) => ({ o, gaps: missingFacts(nb, o, step) }));
    const missing = gaps.filter((x) => x.gaps.length).map((x) => `${x.o.name} — ${x.gaps.map((f) => f.label.toLowerCase()).join(', ')}`);
    // Fact by fact, so each one found shows (a company with 2 of its 3 facts isn't 0).
    const want = options.length * tracked.length;
    const have = want - gaps.reduce((n, x) => n + x.gaps.length, 0);
    return { met: options.length > 0 && tracked.length > 0 && !missing.length, have, want, missing };
  }
  if (step.kind === 'check' && !options.length && nb.steps?.some((s) => s.kind === 'write' && s.shape === 'answer')) {
    // An answer has no options to check: it traces its sources, each quote looked for on its page (ADR-0082).
    const pages = answerTracePages(entries);
    const left = pages.filter((e) => !e.trace);
    return { met: pages.length > 0 && !left.length, have: pages.length - left.length, want: pages.length, missing: left.map((e) => e.title), unit: 'sources traced' };
  }
  if (step.kind === 'check') {
    const missing = nb.checks.length ? options.map((o) => ({ o, left: checksLeft(nb, o) }))
      .filter((x) => x.left.length).map((x) => `${x.o.name} — ${x.left.join(', ')}`) : [];
    const want = options.length;
    const open = nb.checks.length ? options.reduce((k, o) => k + checksLeft(nb, o).length, 0) : 0;
    // A notebook that writes an answer or a write-up also traces the pages it learned from (ADR-0082): not done while one isn't.
    const writes = nb.steps?.some((s) => s.kind === 'write' && (s.shape === 'answer' || s.shape === 'writeup'));
    const untraced = writes ? answerTracePages(entries).filter((e) => !e.trace).map((e) => `source not traced yet — ${e.title}`) : [];
    // No checks yet: nothing is checked (the step waits for some).
    return { met: want > 0 && nb.checks.length > 0 && !missing.length && !untraced.length, have: nb.checks.length ? want - missing.length : 0, want, missing: [...missing, ...untraced], cells: { open, total: want * nb.checks.length } };
  }
  if (step.kind === 'narrow') {
    // Yours: done when you keep some. Before then, how many are in the running against how many to keep.
    const want = step.target ?? options.length;
    return { met: step.status === 'done', have: step.status === 'done' ? options.length : 0, want: step.status === 'done' ? options.length : want, missing: [] };
  }
  const want = step.target ?? Math.min(options.length, 5);
  const chosen = options.filter((o) => o.chosen).length;
  return { met: step.status === 'done', have: chosen || (step.status === 'done' ? want : 0), want, missing: [] };
}

/**
 * A writer's <briefing> as one to keep, against the options it may cite: each
 * point's `from` only names options the notebook has (the rest are dropped,
 * so a quote shown is always one an option has), at most 8 points, 8
 * questions and 4 things to watch for. Pure.
 */
export function cleanBriefing(raw: unknown, optionIds: ReadonlySet<string>, by: string, at = new Date().toISOString()): NotebookBriefing | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const v = raw as Record<string, unknown>;
  // Long ones end at a word, with "…".
  const line = (x: unknown, n: number) => {
    const t = typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '';
    if (t.length <= n) return t;
    const cut = t.slice(0, n - 1);
    return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 40)).replace(/[\s,;:.—-]+$/, '')}…`;
  };
  const points = (Array.isArray(v.points) ? v.points : []).map((p): NotebookBriefingPoint | undefined => {
    const o = (typeof p === 'string' ? { text: p } : p ?? {}) as Record<string, unknown>;
    const text = line(o.text ?? o.point, 240);
    if (!text) return undefined;
    const from = (Array.isArray(o.from) ? o.from : []).filter((id): id is string => typeof id === 'string' && optionIds.has(id));
    const why = line(o.why, 300);
    const ask = line(o.ask, 240);
    return { text, ...(why ? { why } : {}), ...(ask ? { ask } : {}), from: [...new Set(from)].slice(0, 4) };
  }).filter((p): p is NotebookBriefingPoint => !!p).slice(0, 8);
  if (!points.length) return undefined;
  const lines = (x: unknown, n: number) => (Array.isArray(x) ? x : []).map((q) => line(q, 240)).filter(Boolean).slice(0, n);
  return { points, questions: lines(v.questions, 8), watch: (Array.isArray(v.watch) ? v.watch : []).map((q) => line(q, 320)).filter(Boolean).slice(0, 4), at, by };
}

/**
 * A writer's <answer> as one to keep, against the options it may cite: an
 * answer is required; each finding's `from` only names options the notebook
 * has; at most 6 findings and 5 open questions; confidence is high, medium
 * or low (else low). Pure.
 */
export function cleanAnswer(raw: unknown, optionIds: ReadonlySet<string>, question: string, by: string, at = new Date().toISOString(), opts: { criteria?: readonly string[]; amounts?: readonly number[]; briefing?: BriefingRules } = {}): NotebookAnswer | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const v = raw as Record<string, unknown>;
  const line = (x: unknown, n: number) => {
    const t = typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '';
    if (t.length <= n) return t;
    const cut = t.slice(0, n - 1);
    return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 40)).replace(/[\s,;:.—-]+$/, '')}…`;
  };
  const text = line(v.answer ?? v.text, 900);
  if (!text) return undefined;
  const confidence = (['high', 'medium', 'low'] as const).find((c) => c === String(v.confidence ?? '').toLowerCase()) ?? 'low';
  const basis = line(v.basis ?? v.why, 300);
  const findings = (Array.isArray(v.findings) ? v.findings : []).map((f): NotebookAnswerFinding | undefined => {
    const o = (typeof f === 'string' ? { text: f } : f ?? {}) as Record<string, unknown>;
    const t = line(o.text ?? o.finding, 320);
    if (!t) return undefined;
    const from = (Array.isArray(o.from) ? o.from : []).filter((id): id is string => typeof id === 'string' && optionIds.has(id));
    const kind = o.kind === 'fact' || o.kind === 'interpretation' ? o.kind : undefined;
    // A judgment says what it rests on: one that cites nothing isn't kept.
    if (kind === 'interpretation' && !from.length) return undefined;
    // A finding about a group cites each of them (a row naming 12 jobs, 12 sources), not the first few.
    return { text: t, from: [...new Set(from)].slice(0, ANSWER_CITES), ...(kind ? { kind } : {}) };
  }).filter((f): f is NotebookAnswerFinding => !!f).slice(0, 6);
  const open = (Array.isArray(v.open) ? v.open : []).map((q) => line(q, 240)).filter(Boolean).slice(0, 5);
  // Where its sources disagree: each names the sources on both sides (two at least), else it isn't one.
  const contradictions = (Array.isArray(v.contradictions) ? v.contradictions : []).map((c): NotebookAnswerContradiction | undefined => {
    const o = (c ?? {}) as Record<string, unknown>;
    const t = line(o.text, 300);
    const from = [...new Set((Array.isArray(o.from) ? o.from : []).filter((id): id is string => typeof id === 'string' && optionIds.has(id)))];
    return t && from.length >= 2 ? { text: t, from: from.slice(0, ANSWER_CITES) } : undefined;
  }).filter((c): c is NotebookAnswerContradiction => !!c).slice(0, 3);
  // The case against it, what would change it, what to test next: the case against cites what it rests on, or it isn't one.
  const ag = (v.against && typeof v.against === 'object' ? v.against : typeof v.against === 'string' ? { text: v.against } : {}) as Record<string, unknown>;
  const agText = line(ag.text, 300);
  const agFrom = [...new Set((Array.isArray(ag.from) ? ag.from : []).filter((id): id is string => typeof id === 'string' && optionIds.has(id)))];
  const against = agText && agFrom.length ? { text: agText, from: agFrom.slice(0, ANSWER_CITES) } : undefined;
  const wouldChange = line(v.would_change ?? v.wouldChange, 240);
  const testNext = (Array.isArray(v.test_next ?? v.testNext) ? (v.test_next ?? v.testNext) as unknown[] : []).map((x) => line(x, 200)).filter(Boolean).slice(0, 3);
  const sections = cleanAnswerSections(v.sections, optionIds, opts.criteria ?? [], line, opts.amounts ?? [], opts.briefing);
  // A runbook at a glance: each a short line, kept only when the answer has steps to take.
  const g = (v.glance && typeof v.glance === 'object' ? v.glance : {}) as Record<string, unknown>;
  const glance = sections.some((x) => x.kind === 'steps') ? { ...(line(g.time, 40) ? { time: line(g.time, 40) } : {}), ...(line(g.level, 60) ? { level: line(g.level, 60) } : {}), ...(line(g.makes, 120) ? { makes: line(g.makes, 120) } : {}) } : {};
  // A runbook as a lesson: kept only with steps to take, and only when it says something.
  const lesson = sections.some((x) => x.kind === 'steps') ? cleanRunbookLesson(v.lesson, line) : undefined;
  return { question: line(question, 240), text, confidence, ...(basis ? { basis } : {}), findings, open, ...(contradictions.length ? { contradictions } : {}), ...(against ? { against } : {}), ...(wouldChange ? { wouldChange } : {}), ...(testNext.length ? { testNext } : {}), ...(sections.length ? { sections } : {}), ...(Object.keys(glance).length ? { glance } : {}), ...(lesson ? { lesson } : {}), at, by };
}

/** One part of a briefing on a subject (ADR-0080): its title on the page, and how a done-when names it. */
export interface BriefingPart { id: 'is' | 'offers' | 'works' | 'others'; title: string; covers: string; says: RegExp }

/** The parts a briefing on a subject is written in, in order. A part nothing supports is left out. */
export const BRIEFING_PARTS: readonly BriefingPart[] = [
  { id: 'is', title: 'What it is and who is behind it', covers: 'what it is in plain words, who runs or made it, where and since when', says: /what (it|they|he|she) (is|are)|who (is|are) behind|who (runs|made|founded)/i },
  { id: 'offers', title: 'What it offers and who it is for', covers: 'its products, programs, services or content, and the people it serves', says: /what (it|they) offers?|who (it|they) (is|are) for|who it serves/i },
  { id: 'works', title: 'How it works and what it costs', covers: 'how someone uses or takes part in it, prices or fees, or how it makes money, when a source says', says: /how (it|they) works?|what (it|they) costs?|pric/i },
  { id: 'others', title: 'What others say', covers: 'what people other than the subject say about it: press, reviews, ratings, listings', says: /what others say|others say|reviews?|reception/i },
];

/**
 * What holds for a briefing's parts beyond an answer's: `outside`, the ids
 * of its sources that are not on the subject's own site (undefined when the
 * subject has no site of its own, a topic).
 */
export interface BriefingRules { outside?: ReadonlySet<string> }

/** The part a written section is, by the id the writer gave or its title. Pure. */
export function briefingPartOf(id: unknown, title: string): BriefingPart | undefined {
  return BRIEFING_PARTS.find((p) => p.id === id) ?? BRIEFING_PARTS.find((p) => p.title.toLowerCase() === title.trim().toLowerCase()) ?? BRIEFING_PARTS.find((p) => p.says.test(title));
}

/** How many sources one finding, row or step of an answer cites at most: enough for a group the writer names whole. */
export const ANSWER_CITES = 12;

/**
 * An answer's sections as a writer gave them, kept only as far as they
 * hold: at most 5 (one of them text), each cut to size, every cite one it
 * could cite, a table's rows as wide as its columns, and `delivers` only a
 * done-when the notebook has (as the notebook words it). Unknown kinds go.
 */
function cleanAnswerSections(raw: unknown, ids: ReadonlySet<string>, criteria: readonly string[], line: (x: unknown, n: number) => string, amounts: readonly number[] = [], briefing?: BriefingRules): NotebookAnswerSection[] {
  const cites = (x: unknown) => [...new Set((Array.isArray(x) ? x : []).filter((id): id is string => typeof id === 'string' && ids.has(id)))].slice(0, ANSWER_CITES);
  const out: NotebookAnswerSection[] = [];
  for (const r of Array.isArray(raw) ? raw : []) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const title = line(o.title, 90);
    if (!title) continue;
    const want = line(o.delivers, 240).toLowerCase();
    // A briefing's part delivers the done-when that names it, whether or not the writer said so.
    const part = briefing ? briefingPartOf(o.part, title) : undefined;
    const delivers = (want ? criteria.find((c) => c.trim().toLowerCase() === want) : undefined) ?? (part ? criteria.find((c) => part.says.test(c)) : undefined);
    if (briefing && part) {
      // Each part rests on sources; what others say rests on at least one that isn't the subject's own.
      const cited = [...cites(o.from), ...(Array.isArray(o.rows) ? (o.rows as Array<{ from?: unknown }>).flatMap((r) => cites(r?.from)) : []), ...(Array.isArray(o.items) ? (o.items as Array<{ from?: unknown }>).flatMap((i) => cites(i?.from)) : [])];
      if (!cited.length) continue;
      if (part.id === 'others' && briefing.outside && !cited.some((id) => briefing.outside!.has(id))) continue;
    }
    const role = !briefing && typeof o.role === 'string' && (RUNBOOK_ROLES as readonly string[]).includes(o.role) ? o.role as NotebookRunbookRole : undefined;
    // Its point in a line, for when it's folded (ADR-0110): the writer's, at most 12 words.
    const gist = line(o.gist, 120).split(/\s+/).filter(Boolean).slice(0, 12).join(' ');
    const head = { title: part ? part.title : title, ...(delivers ? { delivers } : {}), ...(role ? { role } : {}), ...(gist ? { gist } : {}) };
    if (o.kind === 'steps') {
      const items = (Array.isArray(o.items) ? o.items : []).map((i) => {
        const x = (typeof i === 'string' ? { text: i } : i ?? {}) as Record<string, unknown>;
        const text = line(x.text, 240);
        const detail = line(x.detail, 400);
        const how = line(x.how, 300), see = line(x.see, 240), ifNot = line(x.ifNot ?? x.if_not, 300), time = line(x.time, 24), copy = line(x.copy, 90), phase = line(x.phase, 32);
        const from = cites(x.from);
        // Advice is the writer's own: it cites nothing (a step a source supports is that source's).
        const advice = x.advice === true && !from.length;
        return text ? { text, ...(detail ? { detail } : {}), ...(how ? { how } : {}), ...(see ? { see } : {}), ...(ifNot ? { ifNot } : {}), ...(time ? { time } : {}), ...(advice ? { advice: true as const } : {}), ...(copy ? { copy } : {}), ...(phase ? { phase } : {}), from } : undefined;
      }).filter((i): i is NonNullable<typeof i> => !!i).slice(0, 10);
      if (items.length >= 2) out.push({ ...head, kind: 'steps', items });
    } else if (o.kind === 'table') {
      const columns = (Array.isArray(o.columns) ? o.columns : []).map((c) => line(c, 40)).filter(Boolean).slice(0, 6);
      if (columns.length < 2) continue;
      const rows = (Array.isArray(o.rows) ? o.rows : []).map((row) => {
        const x = (Array.isArray(row) ? { cells: row } : row ?? {}) as Record<string, unknown>;
        const cells = columns.map((_, i) => line(Array.isArray(x.cells) ? x.cells[i] : undefined, 200));
        // A row's mark (ADR-0111): "outside" only with something cited; with nothing cited, the page's own word at most.
        const from = cites(x.from);
        const said = typeof x.mark === 'string' && ROW_MARKS.has(x.mark) ? x.mark as NotebookRowMark : undefined;
        const mark = said === 'outside' && !from.length ? 'own' : said;
        return cells.some(Boolean) ? { cells, from, ...(mark ? { mark } : {}) } : undefined;
      }).filter((row): row is NonNullable<typeof row> => !!row).slice(0, 12);
      const note = line(o.note, 240);
      // How a page draws it: the writer's "checks" or "compare" (chips are sua's own, for a read's words).
      const shape = o.shape === 'checks' || o.shape === 'compare' ? o.shape : undefined;
      if (rows.length) out.push({ ...head, kind: 'table', columns, rows, ...(note ? { note } : {}), ...(shape ? { shape } : {}) });
    } else if (o.kind === 'diagram' && out.filter((x) => x.kind === 'diagram').length < 2) {
      const diagram = cleanAnswerDiagram(o.diagram, line, amounts);
      const caption = line(o.caption, 200);
      if (diagram) out.push({ ...head, kind: 'diagram', diagram, ...(caption ? { caption } : {}) });
    } else if (o.kind === 'copy' && !briefing && out.filter((x) => x.kind === 'copy').length < 3) {
      // Kept as written (line breaks and all): it's to be copied.
      const body = typeof o.body === 'string' ? o.body.replace(/\r\n?/g, '\n').replace(/^\n+|\s+$/g, '').slice(0, 4000) : '';
      const label = line(o.label, 120);
      const lang = typeof o.lang === 'string' && ['prompt', 'html', 'css', 'js', 'shell', 'text'].includes(o.lang) ? o.lang as 'prompt' : undefined;
      if (body) out.push({ ...head, kind: 'copy', body, ...(label ? { label } : {}), ...(lang ? { lang } : {}) });
    } else if (o.kind === 'text' && (briefing || !out.some((x) => x.kind === 'text'))) {
      const body = line(o.body ?? o.text, briefing ? 900 : 700);
      const from = cites(o.from);
      if (body) out.push({ ...head, kind: 'text', body, ...(from.length ? { from } : {}) });
    }
    // A runbook has more parts (its steps, what to copy, what goes wrong, its guides): seven when it has something to copy.
    if (out.length >= (briefing ? 6 : out.some((x) => x.kind === 'copy') ? 7 : 5)) break;
  }
  // Each part a key of its own, from its title; a second part with the same title gets "-2".
  const keys = new Set<string>();
  return out.map((s) => {
    const base = sectionSlug(s.title);
    let key = base;
    for (let n = 2; keys.has(key); n++) key = `${base}-${String(n)}`;
    keys.add(key);
    return { ...s, key };
  });
}

/**
 * A diagram as a writer gave it, only when its numbers hold: real,
 * not negative, a ladder's terms start before they end (within 30 years),
 * and a split adds up to the amount the notebook names (within 1%), when
 * it names one, so a made-up total never gets drawn.
 */
function cleanAnswerDiagram(raw: unknown, line: (x: unknown, n: number) => string, amounts: readonly number[]): NotebookAnswerDiagram | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const d = raw as Record<string, unknown>;
  const num = (x: unknown): number | undefined => { const n = typeof x === 'number' ? x : typeof x === 'string' && x.trim() ? Number(x.replace(/[$,\s]/g, '')) : NaN; return Number.isFinite(n) && n >= 0 ? n : undefined; };
  const list = (x: unknown) => (Array.isArray(x) ? x : []).filter((v): v is Record<string, unknown> => !!v && typeof v === 'object');
  const withParams = (out: Exclude<NotebookAnswerDiagram, { type: 'flow' }>): NotebookAnswerDiagram => { const params = cleanDiagramParams(d.params, out, line, num); return params.length ? { ...out, params } : out; };
  if (d.type === 'ladder') {
    const rungs = [];
    for (const r of list(d.rungs).slice(0, 8)) {
      const label = line(r.label, 60); const start = num(r.start); const end = num(r.end);
      if (!label || start === undefined || end === undefined || start >= end || end > 360) return undefined;
      const amount = r.amount === undefined || r.amount === null || r.amount === '' ? undefined : num(r.amount);
      if (r.amount !== undefined && r.amount !== null && r.amount !== '' && amount === undefined) return undefined;
      const rate = line(r.rate, 20);
      rungs.push({ label, start, end, ...(amount !== undefined ? { amount } : {}), ...(rate ? { rate } : {}) });
    }
    return rungs.length >= 2 ? withParams({ type: 'ladder', rungs }) : undefined;
  }
  if (d.type === 'split') {
    const parts = [];
    for (const p of list(d.parts).slice(0, 6)) {
      const label = line(p.label, 60); const amount = num(p.amount);
      if (!label || amount === undefined) return undefined;
      const note = line(p.note, 80);
      parts.push({ label, amount, ...(note ? { note } : {}) });
    }
    if (parts.length < 2) return undefined;
    const sum = parts.reduce((t, p) => t + p.amount, 0);
    if (!(sum > 0)) return undefined;
    const total = num(d.total);
    if (total !== undefined && Math.abs(total - sum) > total * 0.01) return undefined;
    if (amounts.length === 1 && Math.abs(amounts[0] - sum) > amounts[0] * 0.01) return undefined;
    return withParams({ type: 'split', ...(total !== undefined ? { total } : {}), parts });
  }
  if (d.type === 'flow') {
    const nodes = list(d.nodes).slice(0, 7).map((n) => ({ label: line(n.label, 60), note: line(n.note, 80) })).filter((n) => n.label).map((n) => ({ label: n.label, ...(n.note ? { note: n.note } : {}) }));
    return nodes.length >= 2 ? { type: 'flow', nodes } : undefined;
  }
  return undefined;
}

/**
 * A diagram's what-ifs as the writer named them ({"key": "amount", "label":
 * "Amount to ladder", "min": …, "max": …, "step": …}): at most two, each a
 * key the diagram can move (a split: amount; a ladder: amount, months,
 * count; a ladder without every rung's amount can't move the amount), its
 * value always the diagram's own, a range given only kept when it holds the
 * value (else sua's), so the slider's rest is always what was written.
 */
function cleanDiagramParams(raw: unknown, d: NotebookAnswerDiagram, line: (x: unknown, n: number) => string, num: (x: unknown) => number | undefined): NotebookDiagramParam[] {
  const keys: NotebookDiagramParam['key'][] = d.type === 'split' ? ['amount'] : d.type === 'ladder' ? ['amount', 'months', 'count'] : [];
  const out: NotebookDiagramParam[] = [];
  for (const p of (Array.isArray(raw) ? raw : []).slice(0, 4)) {
    const o = (typeof p === 'string' ? { key: p } : p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
    const key = keys.find((k) => k === o.key);
    if (!key || out.some((x) => x.key === key)) continue;
    const value = diagramParamValue(d, key);
    if (value === undefined || !(value > 0)) continue;
    const given = { min: num(o.min), max: num(o.max), step: num(o.step) };
    const range = diagramParamRange(key, value);
    const min = given.min !== undefined && given.min <= value ? given.min : range.min;
    const max = given.max !== undefined && given.max >= value && given.max <= (key === 'months' ? 360 : key === 'count' ? 8 : Infinity) ? given.max : range.max;
    const step = given.step !== undefined && given.step > 0 && given.step <= max - min ? given.step : range.step;
    const label = line(o.label, 40) || PARAM_LABEL[key];
    out.push({ key, label, value, min: key === 'count' ? Math.max(2, min) : min, max, step });
    if (out.length >= 2) break;
  }
  return out;
}

/** The money amounts a notebook names ("$25,000 investable budget"): what a split must add up to. Pure. */
export function notebookAmounts(nb: Pick<Notebook, 'statement' | 'title' | 'params'>): number[] {
  const text = [nb.statement, nb.title, ...nb.params].join(' ');
  const out = new Set<number>();
  for (const m of text.matchAll(/\$\s?(\d[\d,]*(?:\.\d+)?)\s*([kKmM])?\b/g)) {
    const n = Number(m[1].replace(/,/g, '')) * (m[2]?.toLowerCase() === 'k' ? 1000 : m[2]?.toLowerCase() === 'm' ? 1_000_000 : 1);
    if (Number.isFinite(n) && n > 0) out.add(n);
  }
  return [...out];
}

const MEETING_WHEN = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/;

/**
 * A meeting as one to keep: `when` a real date ("2026-10-29") or date and
 * time ("2026-10-29T14:00", local); goal and notes trimmed and capped.
 * Undefined when nothing's left. Pure.
 */
export function cleanMeeting(raw: unknown): NotebookMeeting | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const v = raw as Record<string, unknown>;
  const line = (x: unknown, n: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const m = MEETING_WHEN.exec(line(v.when, 20));
  const okDate = m && Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[3]) >= 1 && Number(m[3]) <= 31 && (!m[4] || (Number(m[4]) < 24 && Number(m[5]) < 60));
  const when = okDate ? `${m![1]}-${m![2]}-${m![3]}${m![4] ? `T${m![4]}:${m![5]}` : ''}` : '';
  const goal = line(v.goal, 300);
  const notes = line(v.notes, 600);
  return when || goal || notes ? { ...(when ? { when } : {}), ...(goal ? { goal } : {}), ...(notes ? { notes } : {}) } : undefined;
}

/**
 * Why a notebook can't be worked on now (start a step, search again, check
 * again), or undefined when it can: an archived one is put away until it is
 * restored, and a decided or stopped one is closed until it is reopened.
 * `to` finishes the sentence ("work on its steps").
 */
export function notebookClosedReason(nb: Pick<Notebook, 'status' | 'archivedAt'>, to: string): string | undefined {
  if (nb.archivedAt) return `This notebook is archived. Restore it on its Edit page to ${to}.`;
  if (nb.status !== 'active') return `Reopen the notebook to ${to}.`;
  return undefined;
}

/** The links you gave it (in what it's for, its meeting notes, what you asked), each once, in order. Pure. */
export function notebookGivenLinks(nb: Pick<Notebook, 'statement' | 'params' | 'meeting'> & Partial<Pick<Notebook, 'asked' | 'given'>>): string[] {
  const from = [nb.statement, nb.asked, nb.meeting?.notes, nb.meeting?.goal, ...(nb.params ?? []), ...(nb.given ?? []).map((g) => g.link)].filter((x): x is string => typeof x === 'string');
  const urls = from.flatMap((t) => t.match(/https?:\/\/[^\s<>"')\]]+/gi) ?? []).map((u) => u.replace(/[.,;:!?]+$/, ''));
  return [...new Set(urls)];
}

/**
 * A shortlist that gets written up: its write step has shape writeup and
 * none has shape answer or plan (a notebook has one answer, ADR-0069).
 */
export function writesUp(nb: Pick<Notebook, 'steps'>): boolean {
  const steps = nb.steps ?? [];
  return steps.some((s) => s.kind === 'write' && s.shape === 'writeup') && !steps.some((s) => s.kind === 'write' && (s.shape === 'answer' || s.shape === 'plan'));
}

/** Whether a notebook prepares for a meeting: the meeting briefing page, or a write step that writes talking points. */
export function isMeetingNotebook(nb: Pick<Notebook, 'layout' | 'steps' | 'meeting'>): boolean {
  return !!nb.meeting || nb.layout?.preset === 'dossier' || !!nb.steps?.some((s) => s.kind === 'write' && !s.shape);
}

/**
 * A writer's <plan> as one to keep, against the options it may use: items
 * need a title (a missing "when" joins the one before it, else "Anytime");
 * `from` only names options the notebook has; at most 40 items, 8 things to
 * do before and 5 open questions. Pure.
 */
export function cleanPlan(raw: unknown, optionIds: ReadonlySet<string>, by: string, at = new Date().toISOString(), opts: { criteria?: readonly string[]; amounts?: readonly number[] } = {}): NotebookPlan | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const v = raw as Record<string, unknown>;
  const line = (x: unknown, n: number) => {
    const t = typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '';
    return t.length <= n ? t : `${t.slice(0, n - 1).replace(/[\s,;:.—-]+$/, '')}…`;
  };
  let last = 'Anytime';
  const items = (Array.isArray(v.items) ? v.items : []).map((it): NotebookPlanItem | undefined => {
    const o = (it ?? {}) as Record<string, unknown>;
    const title = line(o.title ?? o.what, 200);
    if (!title) return undefined;
    const when = line(o.when ?? o.day, 40) || last;
    last = when;
    const detail = line(o.detail ?? o.note, 300);
    const from = (Array.isArray(o.from) ? o.from : []).filter((id): id is string => typeof id === 'string' && optionIds.has(id));
    return { when, title, ...(detail ? { detail } : {}), from: [...new Set(from)].slice(0, 4) };
  }).filter((i): i is NotebookPlanItem => !!i).slice(0, 40);
  if (!items.length) return undefined;
  const lines = (x: unknown, n: number) => (Array.isArray(x) ? x : []).map((q) => line(q, 240)).filter(Boolean).slice(0, n);
  const sections = cleanAnswerSections(v.sections, optionIds, opts.criteria ?? [], line, opts.amounts ?? []);
  return { summary: line(v.summary, 600), items, before: lines(v.before, 8), open: lines(v.open, 5), ...(sections.length ? { sections } : {}), at, by };
}

/** The facts a source step looks up that an option doesn't have yet. */
function missingFacts(nb: Pick<Notebook, 'fields'>, o: Pick<NotebookViewOption, 'fields' | 'linkIsList'>, step: Pick<NotebookStep, 'facts'>): NotebookField[] {
  // A link to a search page isn't the option's own page yet.
  return stepFacts(nb, step).filter((f) => o.fields[f.key] === undefined || o.fields[f.key] === '' || (f.role === 'link' && !!o.linkIsList));
}

/**
 * A source step's work, option by option: the options it covers (best first,
 * the top N when it has one; not ruled out) that still lack some of its
 * facts, each with its own page (none when its link is a search page) and
 * the facts it lacks. For an agent that reads one item's page per run.
 */
export function sourceJobs(nb: Notebook, entries: readonly NotebookEntry[], step: Pick<NotebookStep, 'facts' | 'top'>): Array<{ entryId: string; name: string; link?: string; missing: NotebookField[] }> {
  const ranked = rankOptions(nb, notebookViewData(nb, entries).notebook.options).filter((o) => !o.ruledOut);
  const options = step.top ? ranked.slice(0, step.top) : ranked;
  return options
    .map((o) => ({ entryId: o.id, name: o.name, ...(o.linkIsList ? {} : { link: optionLink(nb.fields, o.fields) }), missing: missingFacts(nb, o, step).filter((f) => f.role !== 'link') }))
    .map((j) => (j.link ? j : { entryId: j.entryId, name: j.name, missing: j.missing }))
    .filter((j) => j.missing.length > 0);
}

/** The notebook's checks not yet ticked for an option. */
/** The notebook's checks an option still needs: not ticked, and not failed (a failed one on an option you kept is done). */
export function checksLeft(nb: Pick<Notebook, 'checks'>, o: Pick<NotebookViewOption, 'checked'> & { failed?: string[] }): string[] {
  const done = [...o.checked, ...(o.failed ?? [])].map((d) => d.toLowerCase());
  return nb.checks.filter((c) => !done.includes(c.toLowerCase()));
}

/**
 * Whether one option got through a step: found (it's here), its facts
 * sourced, every check ticked, or picked in the decision.
 */
export function optionPassesStep(nb: Pick<Notebook, 'fields' | 'checks'>, o: Pick<NotebookViewOption, 'fields' | 'checked' | 'chosen' | 'ruledOut' | 'linkIsList'> & { failed?: string[] }, step: Pick<NotebookStep, 'kind' | 'facts'> & { status?: NotebookStep['status'] }): boolean {
  if (step.kind === 'find') return true;
  if (step.kind === 'profile' || step.kind === 'read' || step.kind === 'write') return true;
  // Kept when you narrowed (a narrow step not done yet has kept nothing).
  if (step.kind === 'narrow') return step.status === 'done' && !o.ruledOut;
  if (step.kind === 'source') return stepFacts(nb, step).length > 0 && missingFacts(nb, o, step).length === 0;
  if (step.kind === 'check') return nb.checks.length > 0 && checksLeft(nb, o).length === 0;
  return !!o.chosen;
}

/** The steps options go through (a profile step is about who the notebook is about, a read step about a page, a write step about all of it, not its options). */
export function optionSteps<T extends Pick<NotebookStep, 'kind'>>(steps: readonly T[]): T[] {
  return steps.filter((s) => s.kind !== 'profile' && s.kind !== 'read' && s.kind !== 'write');
}

const STEP_FUNNEL_WORD: Record<NotebookStepKind, string> = { profile: 'Learned', read: 'Read', find: 'Found', source: 'Facts sourced', check: 'Checked', narrow: 'Kept', decide: 'Chosen', write: 'Written' };

/** The funnel's stage names for a notebook's steps: "Found", "Checked"…; a kind used twice goes by its steps' titles. */
export function stepFunnelLabels(steps: readonly Pick<NotebookStep, 'kind' | 'title'>[]): string[] {
  return steps.map((s) => (steps.filter((x) => x.kind === s.kind).length > 1 ? s.title : STEP_FUNNEL_WORD[s.kind]));
}

/** The options still in the running, best first by `rankBy` (ones without a value last). */
export function rankOptions<T extends Pick<NotebookViewOption, 'price' | 'score' | 'ruledOut'>>(nb: Pick<Notebook, 'fields'>, options: readonly T[]): T[] {
  const r = rankBy(nb);
  const val = (o: T) => (r.by === 'score' ? o.score : o.price);
  return options.filter((o) => !o.ruledOut).sort((a, b) => {
    const x = val(a); const y = val(b);
    if (x === undefined) return y === undefined ? 0 : 1;
    if (y === undefined) return -1;
    return r.better === 'lower' ? x - y : y - x;
  });
}

/**
 * Where a fact came from (an https link), whether it's an estimate, and the
 * words in the source that back it ("checked": code found them there).
 */
export interface NotebookFactMeta { source?: string; estimate?: boolean; quote?: string; checked?: boolean; /** How sure the source makes it (a score's evidence). */ confidence?: 'high' | 'medium' | 'low' }

/**
 * An agent can give a fact as a plain value, or as {value, source, estimate}
 * when it says where a figure came from or that it's a guess. Splits the two.
 */
export function splitFacts(data: Record<string, unknown> | undefined, opts: { trusted?: boolean } = {}): { values: Record<string, unknown>; meta: Record<string, NotebookFactMeta> } {
  const values: Record<string, unknown> = {};
  const meta: Record<string, NotebookFactMeta> = {};
  for (const [k, v] of Object.entries(data ?? {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && 'value' in (v as object)) {
      const x = v as { value: unknown; source?: unknown; estimate?: unknown; confidence?: unknown; quote?: unknown; checked?: unknown };
      values[k] = x.value;
      const m: NotebookFactMeta = {};
      if (typeof x.source === 'string') m.source = x.source;
      if (x.estimate === true || x.confidence === 'estimate' || x.confidence === 'low') m.estimate = true;
      if (typeof x.quote === 'string' && x.quote.trim()) m.quote = x.quote.replace(/\s+/g, ' ').trim();
      // Only an agent's own code may say it found the quote in the source; a model's say-so isn't a check.
      if (m.quote && opts.trusted && x.checked === true) m.checked = true;
      if (x.confidence === 'high' || x.confidence === 'medium' || x.confidence === 'low') m.confidence = x.confidence;
      if (m.source || m.estimate || m.quote || m.confidence) meta[k] = m;
    } else values[k] = v;
  }
  return { values, meta };
}

/** Meta only for facts that were kept, with sources that are plain https links. */
function cleanFactMeta(meta: Record<string, NotebookFactMeta>, kept: Record<string, unknown>): Record<string, NotebookFactMeta> {
  const out: Record<string, NotebookFactMeta> = {};
  for (const [k, m] of Object.entries(meta)) {
    if (!(k in kept)) continue;
    const c: NotebookFactMeta = {};
    if (m.source) { try { const u = new URL(m.source); if (u.protocol === 'https:' || u.protocol === 'http:') c.source = u.toString().slice(0, 500); } catch { /* not a link */ } }
    if (m.estimate) c.estimate = true;
    if (m.quote && m.quote.length >= 15) { c.quote = m.quote.slice(0, 300); if (m.checked && c.source) c.checked = true; }
    if (m.confidence === 'high' || m.confidence === 'medium' || m.confidence === 'low') c.confidence = m.confidence;
    if (c.source || c.estimate || c.quote || c.confidence) out[k] = c;
  }
  return out;
}

/** A newly stated fact replaces its source and estimate (or clears them); others keep theirs. */
function mergeFactMeta(prev: Record<string, NotebookFactMeta> | undefined, stated: Record<string, unknown>, next: Record<string, NotebookFactMeta>): Record<string, NotebookFactMeta> | undefined {
  const out: Record<string, NotebookFactMeta> = { ...(prev ?? {}) };
  for (const k of Object.keys(stated)) delete out[k];
  Object.assign(out, next);
  return Object.keys(out).length ? out : undefined;
}

/** Which options a CSV has: the chosen ones, the ones in the running, or all of them (ruled out too). */
export type NotebookCsvRows = 'chosen' | 'running' | 'all';

/**
 * The shortlist as a spreadsheet (CSV): best first by `rankBy` (chosen first
 * once there's a decision), one column per field (numbers raw, ranges
 * "min-max"), then whether it was chosen, where facts came from, the quote
 * that backs the ranking, the checks done and when it was seen. `rows` picks
 * the options; `ids`, when given, keeps just those (the shortlist as you
 * filtered it). Ruled-out ones come last, with why. Excel-safe: a UTF-8 BOM,
 * CRLF lines, and text that could run as a formula is prefixed with '.
 */
export function notebookCsv(nb: Pick<Notebook, 'fields' | 'checks' | 'steps'>, options: readonly NotebookViewOption[], opts: { ruledOut?: boolean; rows?: NotebookCsvRows; ids?: readonly string[] } = {}): string {
  const rows: NotebookCsvRows = opts.rows ?? (opts.ruledOut ? 'all' : 'running');
  const keep = opts.ids ? new Set(opts.ids) : undefined;
  const pool = options.filter((o) => !keep || keep.has(o.id));
  const withOut = rows === 'all' && pool.some((o) => o.ruledOut);
  const anyChosen = pool.some((o) => o.chosen && !o.ruledOut);
  // With steps, the stage is how far it got through them (the funnel's words), not one moved to by hand.
  const osteps = optionSteps(nb.steps ?? []);
  const stepLabels = osteps.length > 1 ? stepFunnelLabels(osteps) : undefined;
  const decideAt = osteps.findIndex((x) => x.kind === 'decide');
  const cell = (v: unknown): string => {
    if (v === undefined || v === null) return '';
    let s = typeof v === 'number' ? String(v) : String(v);
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const value = (v: NotebookFieldValue | undefined): string | number | undefined =>
    v === undefined ? undefined : isRange(v) ? `${String(v.min)}-${String(v.max)}` : v;
  const label = (f: NotebookField) => (f.unit ? `${f.label} (${f.unit})` : f.label);
  const scoreKey = rankBy(nb).field?.key;
  // With a link field: each one's own page, and the search page when that's all it has.
  const hasLink = nb.fields.some((f) => f.role === 'link');
  const head = ['Rank', 'Option', 'Stage', ...(hasLink ? ['Own page', 'Found on'] : []), ...nb.fields.map(label), ...(anyChosen ? ['Chosen'] : []), 'Estimates', 'Sources', 'Quote', 'Quote source', 'Quote checked',
    ...(nb.checks.length ? ['Checks done'] : []), 'First seen', 'Last seen', ...(withOut ? ['Ruled out'] : [])];
  const row = (o: NotebookViewOption, rank: number | undefined): string[] => {
    const meta = o.factMeta ?? {};
    const byKey = new Map(nb.fields.map((f) => [f.key, f.label]));
    const qKey = [scoreKey, ...nb.fields.map((f) => f.key)].find((k) => k && meta[k]?.quote);
    const q = qKey ? meta[qKey] : undefined;
    return [
      // A pick reads as chosen, as the funnel counts it, whatever the steps before it got to.
      rank === undefined ? '' : String(rank), o.title, (stepLabels ? (o.chosen && !o.ruledOut && decideAt >= 0 ? stepLabels[decideAt] : stepLabels[o.stageIndex]) : o.stage) ?? '',
      ...(hasLink ? [o.link && !o.linkIsList ? o.link : '', o.link && o.linkIsList ? o.link : ''] : []),
      ...nb.fields.map((f) => value(o.fields[f.key])),
      ...(anyChosen ? [o.chosen && !o.ruledOut ? 'yes' : ''] : []),
      Object.entries(meta).filter(([, m]) => m.estimate).map(([k]) => byKey.get(k) ?? k).join('; '),
      Object.entries(meta).filter(([, m]) => m.source).map(([k, m]) => `${byKey.get(k) ?? k}: ${m.source ?? ''}`).join('; '),
      q?.quote ?? '', q?.source ?? '', q ? (q.checked ? 'yes' : 'no') : '',
      ...(nb.checks.length ? [`${String(nb.checks.filter((c) => o.checked.includes(c)).length)} of ${String(nb.checks.length)}`] : []),
      o.firstSeenAt.slice(0, 10), o.lastSeenAt.slice(0, 10),
      ...(withOut ? [o.ruledOut?.reason ?? ''] : []),
    ].map(cell);
  };
  // Best first, chosen ahead of the rest (a stable sort keeps the ranking within each).
  const ranked = rankOptions(nb, pool).map((o, i) => [o, i] as const)
    .sort((a, b) => Number(!!b[0].chosen) - Number(!!a[0].chosen) || a[1] - b[1]).map(([o]) => o)
    .filter((o) => rows !== 'chosen' || o.chosen);
  const lines = [head.map(cell), ...ranked.map((o, i) => row(o, i + 1)), ...(withOut ? pool.filter((o) => o.ruledOut).map((o) => row(o, undefined)) : [])];
  return `﻿${lines.map((l) => l.join(',')).join('\r\n')}\r\n`;
}

/** "A rubric written", "Steps to open them included": a part of an answer someone asked for, written. */
const WRITTEN_DELIVERABLE = /\b(answer|briefing|talking points|points|rubric|scorecard|framework|comparison|table|matrix|steps?|how-to|how to|guide|sop|playbook|checklist|procedure|instructions|explanation|summary|overview|report|diagram|chart|timeline|schedule|ladder|split|allocation|flowchart|plan|itinerary|agenda)\b.*\b(written|recorded|included|drafted|given|laid out|in place|drawn|shown|mapped)\b/;
/** "A final list of 10 recorded", "Recommendations written": in a notebook that writes up its shortlist, the write-up's own table gives these. */
const WRITEUP_DELIVERABLE = /\b(list|shortlist|write-?up|recommendations?|ranking)\b.*\b(written|recorded|included|drafted|given|laid out|in place|shown)\b/;

/** "… with dates", "… and dated": a done-when that asks for when. */
const DATED_WORDS = /\b(with (their |its )?dates?|and dates?|dated|by date)\b/;
/** What such a done-when is about: what was said or what happened. */
const DATED_THINGS = /\b(statements?|posts?|news|developments?|updates?|announcements?|articles?|interviews?|coverage|events?|releases?|activity|sources?)\b/;
/** How a done-when says the profile's facts were got. */
const PROFILE_VERBS = /\b(identified|found|named|learned|known|verified|confirmed|documented|established|listed|summari[sz]ed|described|covered)\b/;
/** "Whether X established or marked unresolved": the write-up says X, or says X isn't known. */
const SETTLED_RE = /\bwhether\b(.+?)\b(?:is |are |was |were )?(?:established|confirmed|determined|resolved|settled|verified|answered)\b.*\bor\b.*\b(?:unresolved|open|unverified|unknown|unanswered|unsettled)\b/;
/** Words that say something isn't known. */
const NOT_KNOWN_RE = /\b(unverified|unresolved|unknown|unclear|unconfirmed|not (yet )?(been )?(reported|known|confirmed|verified|stated|clear|established)|could ?n[o'’]t (be )?(verif|confirm|find|establish)\w*|do(n['’]t| not) (assume|treat)|remains\b|whether)\b/i;
const SETTLED_STOP = new Set(['that', 'this', 'with', 'from', 'have', 'been', 'their', 'they', 'them', 'will', 'does', 'into', 'yet', 'still', 'already', 'ever', 'actually', 'currently', 'started', 'begun', 'began', 'start']);

/**
 * Whether what was written speaks to a question: one of its lines (a fact, a
 * talking point, something to watch, an open point) uses the question's own
 * distinctive words and either states it or says it isn't known. Pure.
 */
export function writeUpSettles(nb: Pick<Notebook, 'about' | 'answer' | 'briefing' | 'plan'>, about: string): boolean {
  const names = [nb.about?.person?.name ?? '', nb.about?.company?.name ?? ''].join(' ').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const words = [...new Set(about.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !SETTLED_STOP.has(w) && !names.includes(w)))];
  if (!words.length) return false;
  const facts = [...(nb.about?.person?.facts ?? []), ...(nb.about?.company?.facts ?? [])].map((f) => f.value);
  const said = [
    ...(nb.briefing?.points ?? []).flatMap((p) => [p.text, p.why ?? '', p.ask ?? '']), ...(nb.briefing?.watch ?? []), ...(nb.briefing?.questions ?? []),
    nb.answer?.text ?? '', ...(nb.answer?.findings ?? []).map((f) => f.text), ...(nb.answer?.open ?? []),
  ];
  // A word and its other forms ("charging", "charge", "charged").
  const has = (line: string, w: string) => line.toLowerCase().includes(w.slice(0, Math.max(4, w.length - 3)));
  const about_ = (line: string) => words.filter((w) => has(line, w)).length >= Math.ceil(words.length / 2);
  return facts.some((f) => about_(f)) || said.some((l) => about_(l) && NOT_KNOWN_RE.test(l)) || said.some((l) => words.every((w) => has(l, w)) && !/\?\s*$/.test(l.trim()));
}

/** How many dated pages a "with dates" done-when takes. */
export const DATED_MIN = 2;

/** The found pages still in the running that carry a date (their published date, as the page gave it). Pure. */
export function datedPages(entries: readonly NotebookEntry[], fields: readonly NotebookField[] = []): NotebookEntry[] {
  return entries.filter((e) => (e.kind === 'option' || e.kind === 'evidence') && !e.ruledOut && /^https?:\/\//i.test(e.fingerprint ?? '') && !!entryDate(e, fields));
}

/**
 * The date a found page carries: the value of the notebook's date field
 * (whatever it is called: "published", "shipped_on"), else of a field named
 * like one. A day or a month, or nothing. Pure.
 */
export function entryDate(e: Pick<NotebookEntry, 'data'>, fields: readonly NotebookField[] = []): string | undefined {
  const dateKeys = new Set(fields.filter((f) => f.type === 'date' || f.role === 'when').map((f) => f.key));
  for (const [k, v] of Object.entries(e.data ?? {})) {
    if (!(dateKeys.has(k) || /^(published|date|posted|when)|(_on|_at|_date)$/i.test(k)) || (typeof v !== 'string' && typeof v !== 'number')) continue;
    const d = dateInText(String(v));
    if (d) return d;
  }
  return undefined;
}

const NUMBER_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const loose = (t: string) => t.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * What a done-when is about, when it repeats the notebook's own work: the
 * decision ("A decision recorded", "decided yes/no", "A final set recorded"),
 * a count of options ("At least 10 companies"), facts sourced ("Revenue …
 * sourced for each"), or one of its checks ("clean title" for "Clean title
 * (VIN)"). Anything else is yours to tick.
 */
export function criterionLink(nb: Pick<Notebook, 'checks'> & Partial<Pick<Notebook, 'steps'>>, text: string): { kind: 'decide' } | { kind: 'count'; n: number } | { kind: 'source' } | { kind: 'check'; check: string } | { kind: 'written'; what: 'table' | 'steps' | 'text' | 'diagram' | 'any' } | { kind: 'profile'; topics: ProfileTopic[] } | { kind: 'checked' } | { kind: 'dated' } | { kind: 'settled'; about: string } | undefined {
  const t = text.toLowerCase();
  const check = nb.checks.find((c) => { const a = loose(c); const b = loose(text); return !!a && !!b && (a === b || a.includes(b) || b.includes(a)); });
  if (check) return { kind: 'check', check };
  // What they said or what happened lately, with dates ("Recent posts and statements cited with dates", "Recent statements
  // are attributed to him and dated"): the find step's pages that carry a date. Before the profile rule, which "recent" would also match.
  if ((nb.steps ?? []).some((s) => s.kind === 'find') && DATED_WORDS.test(t) && DATED_THINGS.test(t)) return { kind: 'dated' };
  // A question the write-up either answers or says is open ("Whether Acme has started charging established or marked unresolved").
  const settled = SETTLED_RE.exec(t);
  if (settled && (nb.steps ?? []).some((s) => s.kind === 'write')) return { kind: 'settled', about: settled[1]!.trim() };
  // Who it's about, found with sources ("Their current role and company identified with sources", "His current roles and
  // projects verified with sources", "His current work is described with sources"): the profile step's facts.
  if ((nb.steps ?? []).some((s) => s.kind === 'profile') && PROFILE_VERBS.test(t) && /\b(sources?|sourced|cited)\b/.test(t)) {
    // Only what it names that a profile learns (role, company, background, recent work, location); anything else is yours to tick.
    const topics = PROFILE_TOPICS.filter((x) => x.words.test(t)).map((x) => x.topic);
    if (topics.length) return { kind: 'profile', topics };
  }
  // In a notebook that ends in a written answer or plan (or writes up its shortlist), "A decision rubric written" is something written, not a decision.
  // Any write step (an answer, a plan, a write-up, or a meeting's talking points) writes what a done-when may name.
  const writes = (nb.steps ?? []).some((s) => s.kind === 'write');
  const writesUp = (nb.steps ?? []).some((s) => s.kind === 'write' && s.shape === 'writeup');
  if (writesUp && WRITEUP_DELIVERABLE.test(t) && !WRITTEN_DELIVERABLE.test(t)) return { kind: 'written', what: /\b(list|shortlist|ranking)\b/.test(t) ? 'table' : 'any' };
  if (writes && WRITTEN_DELIVERABLE.test(t)) {
    const what = /\b(diagram|chart|timeline|flowchart)\b/.test(t) || /\b(ladder|split|allocation|schedule)\b.*\b(drawn|shown|mapped)\b/.test(t) ? 'diagram'
      : /\b(rubric|scorecard|framework|comparison|table|matrix)\b/.test(t) ? 'table'
      : /\b(steps?|how-to|how to|guide|sop|playbook|checklist|procedure|instructions)\b/.test(t) ? 'steps'
        : /\b(explanation|summary|overview|report)\b/.test(t) ? 'text' : 'any';
    return { kind: 'written', what };
  }
  if (/\b(decid\w*|decision)\b/.test(t) || /\bfinal\b.*\b(recorded|chosen|picked)\b/.test(t) || /\b(selected|chosen|picked)\b\s*\.?$/.test(t)) return { kind: 'decide' };
  const count = /\bat least (\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/.exec(t);
  if (count) return { kind: 'count', n: NUMBER_WORDS[count[1]] ?? Number(count[1]) };
  // "Several distinct gift ideas found": a few is three.
  if (/^\s*(several|multiple|a few|a handful of)\b/.test(t) && /\b(found|listed|gathered|collected|identified)\b/.test(t)) return { kind: 'count', n: 3 };
  // "Prices, availability, and product links checked": the check step's work, done to its goal.
  if ((nb.steps ?? []).some((s) => s.kind === 'check') && /\b(checked|verified|confirmed)\b\s*\.?$/.test(t)) return { kind: 'checked' };
  if (/\bsourced\b/.test(t)) return { kind: 'source' };
  return undefined;
}

/** Whether the notebook's work meets a done-when (see criterionLink); false when it can't tell. */
export function criterionMet(nb: Notebook, entries: readonly NotebookEntry[], text: string): boolean {
  // A part of the answer or plan that says it gives this one ("Account terms and tradeoffs compared"), however it's worded.
  const parts = [...(nb.answer?.sections ?? []), ...(nb.plan?.sections ?? [])];
  if (parts.some((x) => x.delivers?.toLowerCase() === text.trim().toLowerCase())) return true;
  const link = criterionLink(nb, text);
  if (!link) return false;
  if (link.kind === 'decide') return nb.status === 'decided';
  if (link.kind === 'written') {
    const sections = parts;
    // One of the kind it names; "the plan written" by a plan.
    if (link.what === 'any') return !!nb.answer?.text || !!nb.plan?.items.length || !!nb.briefing?.points.length;
    return sections.some((x) => x.kind === link.what) || (link.what === 'steps' && !!nb.plan?.items.length) || (link.what === 'text' && !!nb.answer?.text);
  }
  if (link.kind === 'profile') return profileGaps(nb, link.topics).length === 0;
  if (link.kind === 'dated') {
    const step = nb.steps?.find((s) => s.kind === 'find');
    return !!step && (step.status === 'done' || step.status === 'met') && datedPages(entries, nb.fields).length >= DATED_MIN;
  }
  if (link.kind === 'settled') return (!!nb.answer?.text || !!nb.briefing?.points.length || !!nb.plan?.items.length) && writeUpSettles(nb, link.about);
  if (link.kind === 'checked') {
    const step = nb.steps?.find((s) => s.kind === 'check');
    return !!step && !step.movedOn && (step.status === 'done' || step.status === 'met');
  }
  const options = notebookViewData(nb, entries).notebook.options.filter((o) => !o.ruledOut);
  if (link.kind === 'count') return options.length >= link.n;
  if (link.kind === 'source') {
    const step = nb.steps?.find((s) => s.kind === 'source');
    // A step you moved on from short of its goal didn't source them all.
    return step ? stepProgress(nb, entries, { ...step, top: undefined }).met : false; // "for each" means all, not a top N
  }
  const chosen = options.filter((o) => o.chosen);
  const c = link.check.toLowerCase();
  return nb.status === 'decided' && chosen.length > 0 && chosen.every((o) => o.checked.some((d) => d.toLowerCase() === c));
}

/** What a profile done-when can name, and the facts (by key or label) that answer it. */
export type ProfileTopic = 'role' | 'company' | 'background' | 'recent' | 'location';
const PROFILE_TOPICS: Array<{ topic: ProfileTopic; words: RegExp; facts: RegExp }> = [
  { topic: 'role', words: /\b(roles?|titles?|positions?|jobs?)\b|\bcurrent(ly)? (work|projects?)\b/, facts: /^(role|title|position|job)/ },
  { topic: 'company', words: /\b(company|employer|organi[sz]ation|firm)\b/, facts: /^(company|organi[sz]ation|employer)/ },
  { topic: 'background', words: /\b(background|career|experience|history)\b/, facts: /^(background|career|known[ _]for|experience)/ },
  { topic: 'recent', words: /\brecent\b|\bnews\b|\bnow\b/, facts: /^(recent|news|known[ _]for|latest)/ },
  { topic: 'location', words: /\b(location|based|city|where)\b/, facts: /^(location|based)/ },
];

/**
 * The pages a fact rests on: its own page, or, when it was read from
 * something you gave (the page your question named), that page. Pure.
 */
export function aboutFactSources(nb: Pick<Notebook, 'given'>, f: Pick<NotebookAboutFact, 'source' | 'from'> & Partial<Pick<NotebookAboutFact, 'quote' | 'value'>>): string[] {
  if (f.source && /^https?:\/\//i.test(f.source)) return [f.source];
  if (!f.from) return [];
  const pages = (nb.given ?? []).filter((x) => x.state === 'given').map((g) => ({ g, url: g.text?.split('\n')[0]?.trim() ?? '' })).filter((x) => /^https?:\/\/\S+$/i.test(x.url));
  const named = pages.find((x) => x.g.label === f.from);
  if (named) return [named.url];
  // Several things were given, so the fact only says "what you gave it": the pages whose words (or sua's reading of them) say it.
  return [...new Set(pages.filter((x) => givenSays(x.g, f)).map((x) => x.url))];
}

/** The things you gave a notebook that say a fact (by its quote): for naming the one it came from. Pure. */
export function givenSaying(nb: Pick<Notebook, 'given'>, f: Partial<Pick<NotebookAboutFact, 'quote' | 'value'>>): NotebookGiven[] {
  return (nb.given ?? []).filter((g) => g.state === 'given' && givenSays(g, f));
}

/** Whether something you gave says a fact: the fact's quote is in its text, names it, or is one of the facts sua read from it. Pure. */
function givenSays(g: NotebookGiven, f: Partial<Pick<NotebookAboutFact, 'quote' | 'value'>>): boolean {
  const bare = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '');
  const quote = bare(f.quote ?? '');
  if (quote.length < 12) return false;
  if (quote.includes(bare(g.label))) return true;
  if (bare(g.text ?? '').includes(quote)) return true;
  return (g.read?.facts ?? []).some((r) => {
    const said = [`${r.label}: ${r.value}`, r.value, r.quote ?? ''].map(bare).filter((x) => x.length >= 12);
    return said.some((x) => x.includes(quote) || quote.includes(x));
  });
}

/** Why a profile done-when isn't met: a topic with no fact, or with no page for it; [] when met. Pure. */
export function profileGaps(nb: Pick<Notebook, 'about' | 'given'>, topics: readonly ProfileTopic[]): string[] {
  const who = nb.about?.person ?? nb.about?.company;
  if (!who) return ['nothing has been learned about who it is about yet'];
  const facts = who.facts.filter((f) => f.value);
  const want = topics.length ? PROFILE_TOPICS.filter((x) => topics.includes(x.topic)) : [];
  if (!want.length) {
    const bare = facts.filter((f) => !aboutFactSources(nb, f).length).map((f) => f.label);
    return facts.length ? bare.map((l) => `no page for ${l}`) : ['no facts learned yet'];
  }
  const out: string[] = [];
  for (const w of want) {
    const these = facts.filter((f) => w.facts.test(f.key.toLowerCase()) || w.facts.test(f.label.toLowerCase()));
    if (!these.length) out.push(`no ${w.topic === 'recent' ? 'recent news or work' : w.topic} found`);
    else if (!these.some((f) => aboutFactSources(nb, f).length)) out.push(`no page for ${these.map((f) => f.label).join(', ')}`);
  }
  return out;
}

/** One done-when as a reader needs it: met or not, and why not, in a line. */
export interface CriterionReport {
  text: string; met: boolean; why?: string;
  /** false: its wording is one sua's work can't be read against, so it is the person's to tick; it isn't a sign the work is unfinished. */
  checkable?: boolean;
}

/** Each done-when, met or not, and why not (from the same rules that tick them). Pure. */
export function criteriaReport(nb: Notebook, entries: readonly NotebookEntry[]): CriterionReport[] {
  return nb.criteria.map((c) => {
    if (c.met) return { text: c.text, met: true };
    if (c.held) return { text: c.text, met: false, why: 'you marked it not met' };
    const link = criterionLink(nb, c.text);
    if (!link) return { text: c.text, met: false, checkable: false, why: 'sua can\'t check this one itself; tick it in sua when it\'s done' };
    // Its work meets it now (sua ticks it when a step next ends): it counts as met.
    if (criterionMet(nb, entries, c.text)) return { text: c.text, met: true };
    if (link.kind === 'profile') return { text: c.text, met: false, why: profileGaps(nb, link.topics).join('; ') || 'not found yet' };
    if (link.kind === 'dated') {
      const step = nb.steps?.find((s) => s.kind === 'find');
      const n = datedPages(entries, nb.fields).length;
      return { text: c.text, met: false, why: step && step.status !== 'done' && step.status !== 'met' ? `the find step is ${step.status}` : `${String(n)} found ${n === 1 ? 'page has' : 'pages have'} a date; it takes ${String(DATED_MIN)}` };
    }
    if (link.kind === 'checked' || link.kind === 'source') {
      const step = nb.steps?.find((s) => s.kind === (link.kind === 'checked' ? 'check' : 'source'));
      return { text: c.text, met: false, why: step ? `the ${step.kind} step ${step.movedOn ? 'moved on short of its goal' : `is ${step.status}`}${step.note ? ` (${step.note})` : ''}` : `there's no ${link.kind === 'checked' ? 'check' : 'source'} step` };
    }
    if (link.kind === 'settled') return { text: c.text, met: false, why: nb.answer?.text || nb.briefing?.points.length ? 'the write-up doesn\'t say either way' : 'it isn\'t written yet' };
    if (link.kind === 'decide') return { text: c.text, met: false, why: 'nothing has been decided yet' };
    if (link.kind === 'count') return { text: c.text, met: false, why: `fewer than ${String(link.n)} found so far` };
    if (link.kind === 'written') return { text: c.text, met: false, why: 'it isn\'t written yet' };
    return { text: c.text, met: false, why: 'not done yet' };
  });
}
