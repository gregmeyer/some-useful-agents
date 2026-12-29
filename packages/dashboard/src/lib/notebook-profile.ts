/**
 * A profile step: learn about who a notebook is about (a person, their
 * company), not its options. sua's researcher (`research-one`) looks the
 * person up once, then their company if it found one; a company alone is
 * looked up as a company. What it finds is kept with the notebook, each fact
 * with its source (NotebookStore.setAbout), plus a copy of their picture: the
 * person's photo when the research found a direct image of them, the
 * company's logo from its own site. Those feed ProfileCard and FactSheet
 * (`/notebook/person`, `/notebook/company`, `/notebook/facts`) and the cover.
 */
import { notebookAffiliations } from './notebook-widgets.js';
import { NotebookStore, type NotebookAboutOne, givenForStep, givenSaying, cleanAffiliations, cleanCompetitors, fetchImage, notebookGivenLinks, findPersonPhoto, imageSize, type Notebook, type NotebookAboutWho, type NotebookStep, type PersonPhotoFound } from '@some-useful-agents/core';
import type { getContext } from '../context.js';
import { runDispatchedAgentToTerminal } from '../routes/inbox-engine.js';
import { defaultLogoDeps, findLogo } from './notebook-logos.js';
import { NOTEBOOK_RESEARCHER_ID } from './notebook-step-agents.js';

type Ctx = ReturnType<typeof getContext>;

const RESEARCH_ONE_ID = NOTEBOOK_RESEARCHER_ID;

interface Ask { key: string; label: string; hint?: string }

/** What's looked up about a person. `kind` and `photo_url` steer the step and aren't kept as facts. */
export const PERSON_ASK: readonly Ask[] = [
  { key: 'kind', label: 'Person or company', hint: '"person" if this is a person, "company" if it is an organization' },
  { key: 'role', label: 'Role', hint: 'their current title' },
  { key: 'organization', label: 'Company', hint: 'where they work now (its name only)' },
  { key: 'company_website', label: 'Company website', hint: "the company's own site, https://…" },
  { key: 'location', label: 'Based in', hint: 'city and country' },
  { key: 'background', label: 'Background', hint: 'one sentence: their career so far' },
  { key: 'known_for', label: 'Known for', hint: 'one sentence: what they write, talk or post about' },
  { key: 'website', label: 'Their site', hint: 'their own site or newsletter, https://…' },
  { key: 'linkedin', label: 'LinkedIn', hint: 'their LinkedIn profile address' },
  { key: 'other_companies', label: 'Other companies', hint: 'other companies they lead, founded, invest in or work with now, besides the one under organization, as a list: [{"name": "…", "role": "their role there", "website": "https://…", "source": "the page that says so"}]' },
  { key: 'photo_url', label: 'Photo', hint: 'a direct image address (.jpg, .png or .webp) of a photo of them alone, from a page about them (their own site, an author, speaker or guest page; not LinkedIn); its source is that page, which must name them' },
];

/** What's looked up about a company. */
export const COMPANY_ASK: readonly Ask[] = [
  { key: 'what_they_do', label: 'What they do', hint: 'one sentence' },
  { key: 'website', label: 'Website', hint: 'its own site, https://…' },
  { key: 'industry', label: 'Industry', hint: 'the market it is in, a few words ("accounting software")' },
  { key: 'business_model', label: 'Business model', hint: 'how it makes money and from whom, one sentence' },
  { key: 'competitors', label: 'Competitors', hint: 'up to 5 companies a page names as its competitors or alternatives (a comparison, an alternatives list, an analyst or review page), as a list: [{"name": "…", "website": "https://…", "how": "how it competes, one line", "source": "the page that names it"}]' },
  { key: 'size', label: 'Size', hint: 'employees, roughly' },
  { key: 'revenue', label: 'Revenue', hint: 'annual revenue with its year, or an estimate said as one' },
  { key: 'stage', label: 'Stage', hint: 'funding stage and latest round, or public' },
  { key: 'founded', label: 'Founded', hint: 'year' },
  { key: 'headquarters', label: 'Headquarters', hint: 'city and country' },
  { key: 'recent_news', label: 'Recent news', hint: 'one recent item, with its date' },
];

/** Keys that steer the step, not facts to show. */
// competitors are a list of their own (the company's competitors), not a fact.
const NOT_FACTS = new Set(['kind', 'photo_url', 'competitors', 'other_companies']);

interface Found { found: Record<string, { value?: unknown; source?: unknown; quote?: unknown }>; notFound: string[]; summary?: string }

/** research-one's printed JSON: what it found by key, what it didn't, a summary. Pure. */
export function readResearch(raw: string | undefined): Found | undefined {
  if (!raw) return undefined;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return undefined;
  try {
    const v = JSON.parse(raw.slice(start, end + 1)) as { found?: unknown; not_found?: unknown; summary?: unknown };
    const found = v.found && typeof v.found === 'object' && !Array.isArray(v.found) ? v.found as Found['found'] : {};
    const notFound = Array.isArray(v.not_found) ? v.not_found.filter((x): x is string => typeof x === 'string') : [];
    return { found, notFound, ...(typeof v.summary === 'string' && v.summary.trim() ? { summary: v.summary.trim() } : {}) };
  } catch {
    return undefined;
  }
}

const text = (f: Found, key: string): string => {
  const v = f.found[key]?.value;
  if (typeof v === 'string' || typeof v === 'number') return String(v).trim();
  // A range ({"min": 2, "max": 10}, as research-one gives numbers): "2–10".
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const { min, max } = v as { min?: unknown; max?: unknown };
    const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? (Math.abs(x) >= 10000 ? x.toLocaleString('en-US') : String(x)) : ''); // a year stays 2019
    return n(min) && n(max) ? (min === max ? n(min) : `${n(min)}–${n(max)}`) : n(min) ? `${n(min)}+` : n(max) ? `up to ${n(max)}` : '';
  }
  return '';
};

/** Found facts as the notebook keeps them (labelled, sourced), and what wasn't found by label. Pure. */
export function aboutFrom(f: Found, ask: readonly Ask[], from?: string | ((quote: string | undefined) => string)): { facts: Array<{ key: string; label: string; value: string; source?: string; quote?: string; from?: string }>; notFound: string[] } {
  const label = (k: string) => ask.find((a) => a.key === k)?.label ?? k.replace(/_/g, ' ');
  const facts = ask.filter((a) => !NOT_FACTS.has(a.key) && text(f, a.key)).map((a) => {
    const x = f.found[a.key]!;
    return {
      key: a.key, label: a.label, value: text(f, a.key),
      ...(typeof x.source === 'string' && x.source !== GIVEN_SOURCE ? { source: x.source } : {}),
      ...(typeof x.quote === 'string' ? { quote: x.quote } : {}),
      ...(x.source === GIVEN_SOURCE && from ? { from: typeof from === 'string' ? from : from(typeof x.quote === 'string' ? x.quote : undefined) } : {}),
    };
  });
  const notFound = f.notFound.filter((k) => !NOT_FACTS.has(k)).map(label);
  return { facts, notFound };
}

/**
 * A person's main company after a look: the one you settled ("ARV, not
 * Arrive") stands over what the research says; the research's other answer,
 * and the main company before when it changes, become other companies of
 * theirs (`also`). Pure.
 */
export function mainCompany(was: NotebookAboutOne | undefined, facts: ReturnType<typeof aboutFrom>['facts'], source?: unknown): { org: string; facts: ReturnType<typeof aboutFrom>['facts']; also: Array<{ name: string; source?: string }> } {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const found = facts.find((f) => f.key === 'organization');
  // A company you said is wrong (settled empty) isn't their main one either.
  const settled = (was?.conflicts ?? []).find((c) => c.fact === 'organization' && c.settled?.value)?.settled;
  const before = was?.facts.find((f) => f.key === 'organization')?.value;
  const also: Array<{ name: string; source?: string }> = [];
  let org = found?.value ?? '';
  let kept = facts;
  if (settled && !same(org, settled.value)) {
    if (org) also.push({ name: org, ...(typeof source === 'string' ? { source } : {}) });
    org = settled.value;
    const fact = { key: 'organization', label: found?.label ?? 'Company', value: settled.value, ...(settled.source ? { source: settled.source } : {}) };
    // Its website was the other company's: not kept as theirs.
    kept = (found ? facts.map((f) => (f === found ? fact : f)) : [...facts, fact]).filter((f) => f.key !== 'company_website');
  }
  if (before && org && !same(before, org)) also.push({ name: before });
  return { org, facts: kept, also };
}

const sameName = (a: string, b: string) => a.replace(/\s+/g, ' ').trim().toLowerCase() === b.replace(/\s+/g, ' ').trim().toLowerCase();

/** Who a profile step is about: its own subject, else the notebook's title without "Prepare for a meeting with". Pure. */
export function profileSubject(nb: Pick<Notebook, 'title'>, step: Pick<NotebookStep, 'subject'>): string {
  if (step.subject) return step.subject;
  return nb.title.replace(/^(prepare|get ready|prep)\s+(for\s+)?(a\s+|the\s+|my\s+)?(meeting|call|chat|interview|coffee)\s+(with\s+)?/i, '').replace(/^(learn about|research|meet)\s+/i, '').trim() || nb.title;
}

/**
 * What the researcher is told about why and who: the links you gave first (so
 * they survive the cut, and it can tell which of a shared name it is), then
 * what the notebook is for, what you asked, and the meeting. Pure.
 */
export function profileContext(nb: Pick<Notebook, 'statement' | 'params' | 'meeting'>): string {
  const links = notebookGivenLinks(nb);
  return [
    links.length ? `Links you were given about them (the right one is the one these are about): ${links.join(' ')}` : '',
    nb.statement, ...nb.params, nb.meeting?.goal ? `Meeting goal: ${nb.meeting.goal}` : '', nb.meeting?.notes ? `Already known: ${nb.meeting.notes}` : '',
  ].filter(Boolean).join('; ').slice(0, 900);
}

/** The company facts a second look may fill in (never its competitors or news: those have their own places). */
const GAP_KEYS = new Set(['what_they_do', 'website', 'industry', 'business_model', 'size', 'revenue', 'stage', 'founded', 'headquarters']);
/** The gaps already looked for again, by notebook: the same ones aren't asked twice while sua runs. */
const gapsLooked = new WeakMap<NotebookStore, Map<string, { pages: number; keys: Set<string> }>>();

/**
 * A second look for what the profile didn't find about a person's company.
 * The first look is quick (a few pages for eleven facts), and the find step
 * then files pages that often say what it missed (where the company is
 * based, how big it is). One research run asks only for the facts still
 * "not found", with those pages to open first. What it finds is kept as any
 * fact is: with its page and a quote. Never from where the person lives.
 * Returns a line on what it did, or nothing when there was nothing to do.
 */
export async function fillProfileGaps(ctx: Ctx, store: NotebookStore, notebookId: string, onRun?: (runId: string) => void): Promise<string | undefined> {
  const nb = store.get(notebookId);
  const person = nb?.about?.person;
  const company = nb?.about?.company;
  if (!nb || !person?.name || !company?.name || !company.notFound?.length) return undefined;
  const missing = COMPANY_ASK.filter((a) => GAP_KEYS.has(a.key) && company.notFound!.some((l) => l.toLowerCase() === a.label.toLowerCase()));
  if (!missing.length) return undefined;
  const pages = store.entries(notebookId, 1000).filter((e) => (e.kind === 'option' || e.kind === 'evidence') && !e.ruledOut && /^https?:\/\//i.test(e.fingerprint ?? '')).slice(-10);
  if (!pages.length) return undefined;
  // Each missing fact is asked for once per set of found pages: not again until more pages are filed.
  const looked = gapsLooked.get(store) ?? new Map<string, { pages: number; keys: Set<string> }>();
  gapsLooked.set(store, looked);
  const was = looked.get(notebookId);
  const asked = was && was.pages === pages.length ? was.keys : new Set<string>();
  const asks = missing.filter((a) => !asked.has(a.key));
  if (!asks.length) return undefined;
  looked.set(notebookId, { pages: pages.length, keys: new Set([...asked, ...asks.map((a) => a.key)]) });
  const site = company.facts.find((f) => f.key === 'website')?.value;
  const r = await research(ctx, {
    SUBJECT: company.name,
    ASK: JSON.stringify(asks),
    CONTEXT: [
      `${person.name}'s company${site ? `, ${site}` : ''}. An earlier look didn't find these facts.`,
      `These pages were found since and may say; open the likeliest first: ${pages.map((e) => `${e.title.slice(0, 80)} (${e.fingerprint!})`).join('; ')}.`,
      `Each is a fact about ${company.name} itself, as a page says it of the company. Its headquarters is where the company is based: never where ${person.name} lives or works from, unless the page says that is the company's base.`,
    ].join(' ').slice(0, 2400),
    DEPTH: 'quick',
  });
  if (r.runId) onRun?.(r.runId);
  const found = readResearch(r.result);
  if (!found) return undefined;
  // Their own pages say where they are, not where the company is: a headquarters from one of them isn't kept.
  const own = new Set(person.facts.filter((f) => /^(website|linkedin)$/.test(f.key)).map((f) => hostOf(f.value)).filter(Boolean));
  const facts = aboutFrom(found, asks).facts.filter((f) => f.source && f.quote && !(f.key === 'headquarters' && own.has(hostOf(f.source))));
  if (!facts.length) return `Looked again for ${asks.map((a) => a.label.toLowerCase()).join(', ')} about ${company.name}: still not found.`;
  store.setAbout(notebookId, 'company', { name: company.name, facts });
  return `Looked again for what was missing about ${company.name}: found ${facts.map((f) => f.label.toLowerCase()).join(', ')}.`;
}
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };

/** The source research-one gives a fact it took from what you gave the notebook, not from a page. */
export const GIVEN_SOURCE = 'given';

/**
 * What you gave the notebook, for the researcher: sua's reading of each
 * (summary and facts), else its text, up to `max` in all. First-hand, so it
 * stands over what a search finds. Empty when you gave nothing. Pure.
 */
export function profileGiven(nb: Pick<Notebook, 'given'>, max = 6000): string {
  const parts = (nb.given ?? []).filter((g) => g.state === 'given' && g.text).map((g) => {
    const f = givenForStep(g, 3000);
    return `${g.label}:\n${f.lines ? f.lines.join('\n') : (g.text ?? '').slice(0, 3000)}`;
  });
  return parts.join('\n\n').slice(0, max);
}

/** What one fact taken from what you gave is said to be from: the one thing that says it (by the fact's quote), else as `givenFromWords`. Pure. */
export function givenFor(nb: Pick<Notebook, 'given'>, quote: string | undefined): string {
  const says = givenSaying(nb, { quote });
  return says.length === 1 ? says[0]!.label : givenFromWords(nb);
}

/** What a fact taken from what you gave is said to be from: the one thing you gave, else "what you gave it". Pure. */
export function givenFromWords(nb: Pick<Notebook, 'given'>): string {
  const have = (nb.given ?? []).filter((g) => g.state === 'given');
  return have.length === 1 ? have[0].label : 'what you gave it';
}

/** A LinkedIn profile you gave is their LinkedIn (it can't be read, so research never finds it): kept as given, over any found. Pure. */
export function withGivenLinkedIn<T extends { facts: Array<{ key: string; label: string; value: string; source?: string; quote?: string }>; notFound: string[] }>(f: T, links: readonly string[]): T {
  const given = links.find((u) => /^https?:\/\/([a-z]+\.)?linkedin\.com\/in\/[^/?#]+/i.test(u));
  if (!given) return f;
  const label = PERSON_ASK.find((a) => a.key === 'linkedin')!.label;
  return { ...f, facts: [...f.facts.filter((x) => x.key !== 'linkedin'), { key: 'linkedin', label, value: given, source: given }], notFound: f.notFound.filter((x) => x !== label) };
}

/**
 * The site you gave for the organization a briefing is on is its site: kept
 * as its website over one the research found on another host (a namesake's,
 * a directory's), and left alone when the research found the same host. Pure.
 */
export function withGivenSite<T extends { facts: Array<{ key: string; label: string; value: string; source?: string; quote?: string; from?: string }>; notFound: string[] }>(f: T, site: string | undefined): T {
  if (!site) return f;
  const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
  const found = f.facts.find((x) => x.key === 'website');
  if (found && hostOf(found.value) === hostOf(site)) return f;
  const label = COMPANY_ASK.find((a) => a.key === 'website')!.label;
  return { ...f, facts: [...f.facts.filter((x) => x.key !== 'website'), { key: 'website', label, value: site, source: site }], notFound: f.notFound.filter((x) => x !== label) };
}

const host = (u: string): string | undefined => {
  try { const h = new URL(u).hostname.replace(/^www\./, ''); return h.includes('.') ? h : undefined; } catch { return undefined; }
};

export async function research(ctx: Ctx, inputs: Record<string, string>): Promise<{ runId?: string; result?: string; error?: string }> {
  if (ctx.notebookResearchRun) return { result: await ctx.notebookResearchRun(inputs) };
  const agent = ctx.agentStore.getAgent(RESEARCH_ONE_ID);
  if (!agent) return { error: `${RESEARCH_ONE_ID} isn't installed` };
  const run = await runDispatchedAgentToTerminal(ctx, agent, inputs);
  return run.status === 'completed' ? { runId: run.id, result: run.result } : { runId: run.id, error: run.error ?? run.status };
}

/** At most this many pages are read looking for a picture of them. */
const PHOTO_PAGES = 5;

/**
 * A picture that's them: the research's own (only when the page it came
 * from shows it as theirs), else one on a page about them among those their
 * facts came from (core personPhotoOnPage). Pictures you said aren't them
 * are skipped. Never LinkedIn: it isn't read.
 */
async function personPhoto(ctx: Ctx, nb: Notebook, name: string, research: Found): Promise<PersonPhotoFound | undefined> {
  const check = ctx.notebookPersonPhotoCheck ?? findPersonPhoto;
  const rejected = new Set(nb.about?.person?.rejectedPhotos ?? []);
  const readable = (u: unknown): u is string => typeof u === 'string' && /^https?:\/\//i.test(u) && !/linkedin\.com|licdn\.com/i.test(u);
  const tries: Array<{ page: string; want?: string }> = [];
  const want = text(research, 'photo_url');
  const from = research.found.photo_url?.source;
  if (readable(want) && readable(from)) tries.push({ page: from, want });
  for (const f of Object.values(research.found)) if (readable(f?.source)) tries.push({ page: f.source });
  for (const k of ['website']) { const u = text(research, k); if (readable(u)) tries.push({ page: u }); }
  const seen = new Set<string>();
  for (const t of tries) {
    const key = `${t.page}|${t.want ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if ([...seen].length > PHOTO_PAGES) break;
    const found = await check(t.page, name, t.want);
    if ('image' in found && !rejected.has(found.image)) return found;
  }
  return undefined;
}

/** Why a picture is kept when you gave it: research doesn't replace it. */
export const YOUR_PICTURE = 'you picked it';

/**
 * A picture you gave for them (a correction: "use this one"): the image's
 * own link, or a page it's on (their picture there, found as research
 * finds one). Fetched with the same guards as any picture, and kept over
 * what research finds. Never throws.
 */
export async function keepGivenPicture(ctx: Ctx, store: NotebookStore, notebookId: string, who: NotebookAboutWho, link: string): Promise<{ from: string } | { why: string }> {
  const deps = ctx.notebookLogoDeps ?? defaultLogoDeps;
  const get = (u: string) => (ctx.notebookLogoDeps ? deps.fetchImage(u) : fetchImage(u, { maxBytes: 3 * 1024 * 1024 }));
  let image = link;
  let page: string | undefined;
  let img: { bytes: Uint8Array; contentType: string } | undefined;
  try { img = await get(link); } catch { img = undefined; }
  if (!img) {
    // Not a picture: a page with theirs on it.
    const name = store.get(notebookId)?.about?.[who]?.name ?? '';
    const found = await (ctx.notebookPersonPhotoCheck ?? findPersonPhoto)(link, name);
    if (!('image' in found)) return { why: `that link isn't a picture, and ${found.why}` };
    image = found.image;
    page = found.page;
    try { img = await get(image); } catch (err) { return { why: `couldn't fetch the picture on that page (${err instanceof Error ? err.message.slice(0, 80) : 'it failed'})` }; }
  }
  store.saveAboutPhoto(notebookId, who, image, img, who === 'person' ? 'photo' : 'logo', { ...(page ? { page } : {}), why: YOUR_PICTURE });
  return { from: page ?? image };
}

/** Keep a copy of a picture of them; none that checks out just leaves their initials. One you picked stays. */
async function keepPicture(ctx: Ctx, store: NotebookStore, nb: Notebook, who: NotebookAboutWho, how: { photo?: PersonPhotoFound; site?: string }): Promise<string | undefined> {
  const deps = ctx.notebookLogoDeps ?? defaultLogoDeps;
  if (store.aboutPhoto(nb.id, who)?.why === YOUR_PICTURE) return undefined;
  try {
    if (how.photo) {
      const img = ctx.notebookLogoDeps ? await deps.fetchImage(how.photo.image) : await fetchImage(how.photo.image, { maxBytes: 3 * 1024 * 1024 });
      // A portrait, not a banner or an icon: roughly square to tall, and big enough to see.
      const size = imageSize(img.bytes);
      const fits = !size || (Math.min(size.width, size.height) >= 96 && size.width / size.height <= 1.6 && size.height / size.width <= 2.2);
      if (fits) {
        store.saveAboutPhoto(nb.id, who, how.photo.image, { contentType: img.contentType, bytes: img.bytes }, 'photo', { page: how.photo.page, why: how.photo.why });
        return 'photo';
      }
    }
    const h = how.site ? host(how.site) : undefined;
    if (h) {
      const logo = await findLogo(h, deps);
      if (logo) { store.saveAboutPhoto(nb.id, who, logo.url, logo, 'logo'); return 'logo'; }
    }
  } catch { /* no picture: initials */ }
  return undefined;
}

/** What a quick look at one of a person's other companies asks. */
export const OTHER_COMPANY_ASK: readonly Ask[] = [
  { key: 'what_they_do', label: 'What they do', hint: 'one sentence' },
  { key: 'website', label: 'Website', hint: 'its own site, https://…' },
  { key: 'industry', label: 'Industry', hint: 'the market it is in, a few words' },
  { key: 'stage', label: 'Stage or size', hint: 'funding stage, or roughly how many people, when a page says' },
];
/** At most this many of a person's other companies get a quick look, this many at once. */
const OTHER_LOOKS = 5;
const OTHER_AT_ONCE = 3;

/**
 * A quick look at each of a person's other companies not looked at yet (one
 * research-one run each, three at a time): what it does, its site, industry
 * and stage, kept on the company with the page they came from. Returns how
 * many it looked at; never throws.
 */
export async function lookAtOtherCompanies(ctx: Ctx, store: NotebookStore, notebookId: string, person: string, onRun?: (runId: string) => void): Promise<number> {
  const nb = store.get(notebookId);
  if (!nb?.about?.person) return 0;
  const all = notebookAffiliations(nb);
  const todo = all.filter((a) => !a.what).slice(0, OTHER_LOOKS);
  if (!todo.length) return 0;
  const found = new Map<string, Found>();
  for (let i = 0; i < todo.length; i += OTHER_AT_ONCE) {
    await Promise.all(todo.slice(i, i + OTHER_AT_ONCE).map(async (a) => {
      try {
        const r = await research(ctx, {
          SUBJECT: `${a.name}${a.website ? ` (${a.website})` : ''}`,
          ASK: JSON.stringify(OTHER_COMPANY_ASK),
          CONTEXT: `A company ${person} is ${a.role ? `${a.role} of` : 'connected with'}${a.source ? ` (${a.source} says so)` : ''}. Make sure a page is about this company, not another of the same name.`,
          DEPTH: 'quick',
        });
        if (r.runId) onRun?.(r.runId);
        const f = readResearch(r.result);
        if (f) found.set(a.name, f);
      } catch { /* a company it couldn't look at stays as it was */ }
    }));
  }
  if (!found.size) return 0;
  const src = (f: Found) => ['what_they_do', 'industry', 'stage'].map((k) => f.found[k]?.source).find((x): x is string => typeof x === 'string');
  const next = all.map((a) => {
    const f = found.get(a.name);
    if (!f) return a;
    return {
      ...a,
      ...(text(f, 'what_they_do') ? { what: text(f, 'what_they_do') } : {}),
      ...(!a.website && /^https?:\/\//i.test(text(f, 'website')) ? { website: text(f, 'website') } : {}),
      ...(text(f, 'industry') ? { industry: text(f, 'industry') } : {}),
      ...(text(f, 'stage') ? { stage: text(f, 'stage') } : {}),
      ...(src(f) ? { factsSource: src(f) } : {}),
    };
  });
  store.setAbout(notebookId, 'person', { facts: [], affiliations: next });
  return found.size;
}

/**
 * Learn about who the notebook is about. Returns notes for the step's log
 * (each research run, what was kept); never throws.
 */
export async function learnAbout(ctx: Ctx, store: NotebookStore, notebookId: string, step: NotebookStep, onRun?: (runId: string) => void): Promise<string[]> {
  const notes: string[] = [];
  const nb = store.get(notebookId);
  if (!nb) return notes;
  const subject = profileSubject(nb, step);
  const ask = (list: readonly Ask[]) => JSON.stringify(list);
  const context = profileContext(nb);

  // What you gave the notebook (a profile saved as a PDF, notes): first-hand, so it stands over what a search finds.
  const given = profileGiven(nb);
  // Each fact names the one thing you gave that says it, so its page can be found again.
  const from = (quote: string | undefined) => givenFor(nb, quote);
  const first = await research(ctx, { SUBJECT: subject, ASK: ask(PERSON_ASK), CONTEXT: context, DEPTH: 'thorough', ...(given ? { GIVEN: given } : {}) });
  if (first.runId) onRun?.(first.runId);
  const person = readResearch(first.result);
  if (!person) { notes.push(`${RESEARCH_ONE_ID}: ${first.error ?? 'no answer'}`); return notes; }
  const isCompany = /^(company|organi[sz]ation|business)/i.test(text(person, 'kind'));

  let company: { name: string; site?: string } | undefined;
  if (isCompany) {
    company = { name: subject, ...(text(person, 'website') ? { site: text(person, 'website') } : {}) };
  } else {
    const { facts, notFound } = withGivenLinkedIn(aboutFrom(person, PERSON_ASK, from), notebookGivenLinks(nb));
    // Their main company: the one you settled, if you did; the research's (and the one before) are others then.
    const { org: mainOrg, facts: kept, also } = mainCompany(nb.about?.person, facts, person.found.organization?.source);
    // Their other companies: their own list, never their main one.
    const others = cleanAffiliations([...also, ...(Array.isArray(person.found.other_companies?.value) ? person.found.other_companies.value : [])], mainOrg);
    // Their company is another one now (what you gave says so, or a newer page): the old one's site isn't theirs.
    const orgBefore = nb.about?.person?.facts.find((f) => f.key === 'organization')?.value;
    if (orgBefore && mainOrg && !sameName(orgBefore, mainOrg) && !kept.some((f) => f.key === 'company_website')) store.forgetAbout(nb.id, 'person', ['company_website']);
    store.setAbout(nb.id, 'person', { name: subject, facts: kept, notFound, ...(person.summary ? { summary: person.summary } : {}), ...(others.length ? { affiliations: others } : {}) });
    if (others.length) notes.push(`found ${String(others.length)} other compan${others.length === 1 ? 'y' : 'ies'} of theirs`);
    // A quick look at each other company not looked at yet: what it does, its industry and stage.
    const looked = await lookAtOtherCompanies(ctx, store, nb.id, subject, onRun);
    if (looked) notes.push(`looked at ${String(looked)} of their other compan${looked === 1 ? 'y' : 'ies'}`);
    notes.push(`learned ${String(facts.length)} about ${subject}`);
    // The photo you picked stays: no need to look for one.
    const yours = store.aboutPhoto(nb.id, 'person')?.why === YOUR_PICTURE;
    const photo = yours ? undefined : await personPhoto(ctx, store.get(nb.id) ?? nb, subject, person);
    const pic = photo ? await keepPicture(ctx, store, nb, 'person', { photo }) : undefined;
    notes.push(yours ? 'kept the photo you picked' : pic ? `kept a photo (${photo!.why})` : 'no photo that is clearly them');
    const org = mainOrg;
    const site = org === text(person, 'organization') ? text(person, 'company_website') : '';
    if (org) company = { name: org, ...(site ? { site } : {}) };
  }

  if (company) {
    // Another company than the one learned about before: that one's facts and logo go, so they never show under this name.
    const was = store.get(nb.id)?.about?.company;
    if (was?.name && !sameName(was.name, company.name)) { store.forgetAbout(nb.id, 'company'); notes.push(`their company is ${company.name} now, not ${was.name}`); }
    const second = await research(ctx, { SUBJECT: company.name, ASK: ask(COMPANY_ASK), CONTEXT: isCompany ? context : `${subject}'s company${company.site ? `, ${company.site}` : ''}`, DEPTH: isCompany ? 'thorough' : 'quick', ...(given ? { GIVEN: given } : {}) });
    if (second.runId) onRun?.(second.runId);
    const c = readResearch(second.result);
    if (c) {
      // A briefing on this organization, with the site you gave: that is its site.
      const givenSite = isCompany && nb.briefOn?.kind === 'organization' ? nb.briefOn.site : undefined;
      const { facts, notFound } = withGivenSite(aboutFrom(c, COMPANY_ASK, from), givenSite);
      // Its competitors: their own list, each from the page that names it (the answer's page for any that don't say).
      const rivals = cleanCompetitors(c.found.competitors?.value, company.name, typeof c.found.competitors?.source === 'string' ? c.found.competitors.source : undefined);
      store.setAbout(nb.id, 'company', { name: company.name, facts, notFound, ...(c.summary ? { summary: c.summary } : {}), ...(rivals.length ? { competitors: rivals } : {}) });
      if (rivals.length) notes.push(`named ${String(rivals.length)} competitor${rivals.length === 1 ? '' : 's'}`);
      notes.push(`learned ${String(facts.length)} about ${company.name}`);
      const pic = await keepPicture(ctx, store, nb, 'company', { site: givenSite || text(c, 'website') || company.site });
      if (pic) notes.push(`kept its ${pic}`);
    } else {
      notes.push(`${RESEARCH_ONE_ID} on ${company.name}: ${second.error ?? 'no answer'}`);
    }
  }
  return notes;
}
