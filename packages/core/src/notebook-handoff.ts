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
  type Notebook,
  type NotebookAboutFact,
  type NotebookEntry,
} from './notebooks.js';
import { answerStatus, notebookWritten } from './notebook-request.js';

export type HandoffStatus = 'answered' | 'answered_with_gaps' | 'draft' | 'failed';

interface Sourced { text: string; sources: string[]; as_of?: string; confidence?: 'high' | 'medium' | 'low' }

export interface PersonBriefingPacket {
  schema: 'person-briefing/v1';
  answer_id: string;
  status: HandoffStatus;
  completed_at?: string;
  /** Done-whens not met yet, and why (with status draft). */
  unmet?: Array<{ criterion: string; why: string }>;
  person: { name: string; linkedin?: string; identity: { confidence: 'confirmed' | 'likely' | 'unsure'; evidence: string; sources: string[] } };
  role: { text: string; sources: string[] };
  background: string;
  facts: Sourced[];
  recent_news: Array<{ text: string; date?: string; source: string }>;
  talking_points: Array<{ text: string; based_on: string }>;
  gaps: string[];
  sources: string[];
}

export interface AnswerPacket {
  schema: 'answer/v1';
  answer_id: string;
  status: HandoffStatus;
  completed_at?: string;
  unmet?: Array<{ criterion: string; why: string }>;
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
const uniq = (xs: Iterable<string>) => [...new Set([...xs].filter(http).map((u) => u.trim()))];

/** A moment as ISO 8601 with this computer's offset ("2026-12-23T18:00:14-08:00"). */
export function isoWithOffset(ms: number, offsetMinutes = -new Date(ms).getTimezoneOffset()): string {
  const t = new Date(ms + offsetMinutes * 60_000);
  const pad = (n: number) => String(Math.abs(n)).padStart(2, '0');
  const sign = offsetMinutes >= 0 ? '+' : '-';
  return `${t.toISOString().slice(0, 19)}${sign}${pad(Math.trunc(offsetMinutes / 60))}:${pad(offsetMinutes % 60)}`;
}

/** The page the question named (a LinkedIn profile, given when it was asked), and whether sua read it. */
function namedProfile(nb: Pick<Notebook, 'given'>): { url: string; read: boolean } | undefined {
  const g = (nb.given ?? []).find((x) => x.state === 'given' && /^the page you named/i.test(x.label) && http(x.text?.split('\n')[0]));
  if (!g) return undefined;
  return { url: g.text!.split('\n')[0]!.trim(), read: !!g.read || (g.text ?? '').split('\n').length > 1 };
}

/** The packet's status: draft while any done-when is unmet (or work still runs), else answered, with gaps, or failed. */
function packetStatus(nb: Notebook, entries: readonly NotebookEntry[], gaps: readonly string[]): { status: HandoffStatus; unmet?: Array<{ criterion: string; why: string }> } {
  const report = criteriaReport(nb, entries);
  const s = answerStatus({ ...nb, criteria: report.map((c) => ({ text: c.text, met: c.met })) });
  const unmet = report.filter((c) => !c.met).map((c) => ({ criterion: c.text, why: c.why ?? 'not met yet' }));
  if (s === 'failed') return { status: 'failed', ...(unmet.length ? { unmet } : {}) };
  if (unmet.length || !notebookWritten(nb) || s === 'researching' || s === 'not started' || s === 'waiting on you') return { status: 'draft', ...(unmet.length ? { unmet } : {}) };
  return { status: gaps.length ? 'answered_with_gaps' : 'answered' };
}

/** When its work finished: the newest step done, else when it was written. */
function completedAt(nb: Notebook): string | undefined {
  const times = [...(nb.steps ?? []).map((s) => s.doneAt), nb.answer?.at, nb.briefing?.at].filter((x): x is string => !!x).map((x) => Date.parse(x)).filter(Number.isFinite);
  return times.length ? isoWithOffset(Math.max(...times)) : undefined;
}

/** The pages an entry rests on: its own page. */
const entryPage = (e: NotebookEntry | undefined) => (e?.fingerprint && http(e.fingerprint) ? [e.fingerprint] : []);

/** A person briefing as a packet (person-briefing/v1). For a notebook about a person only. */
export function personHandoff(nb: Notebook, entries: readonly NotebookEntry[]): PersonBriefingPacket {
  const person = nb.about!.person!;
  const company = nb.about?.company;
  const profile = namedProfile(nb);
  const byId = new Map(entries.map((e) => [e.id, e]));
  const gaps: string[] = [];
  const confidenceOf = (urls: string[]): 'high' | 'medium' | 'low' => {
    const own = [profile?.url, ...(company?.facts ?? []).filter((f) => /^website$/i.test(f.key) || /^website$/i.test(f.label)).map((f) => f.value)].filter(http).map(host);
    if (urls.some((u) => own.includes(host(u)))) return 'high';
    return urls.length && urls.every((u) => PEOPLE_DATA.test(host(u))) ? 'low' : 'medium';
  };
  const isNews = (f: NotebookAboutFact) => /^(recent|news|latest)/i.test(f.key) || /^(recent|news|latest)/i.test(f.label);
  const isLink = (f: NotebookAboutFact) => /^(linkedin|website|site|url)$/i.test(f.key) || /^(linkedin|website)$/i.test(f.label);
  const facts: Sourced[] = [];
  const news: PersonBriefingPacket['recent_news'] = [];
  for (const [who, f] of [...person.facts.map((x) => ['person', x] as const), ...(company?.facts ?? []).map((x) => ['company', x] as const)]) {
    if (!f.value?.trim()) continue;
    const sources = aboutFactSources(nb, f);
    const label = who === 'company' && company ? `${company.name} ${f.label.toLowerCase()}` : f.label;
    if (!sources.length) { gaps.push(`${label}: no page found that states it`); continue; }
    if (isNews(f)) { news.push({ text: plain(f.value), ...(day(/\d{4}-\d{2}-\d{2}/.exec(f.value)?.[0]) ?? day(f.at) ? { date: day(/\d{4}-\d{2}-\d{2}/.exec(f.value)?.[0]) ?? day(f.at)! } : {}), source: sources[0]! }); continue; }
    if (isLink(f)) continue;
    facts.push({ text: plain(`${label}: ${f.value}`), sources, ...(day(f.at) ? { as_of: day(f.at)! } : {}), confidence: confidenceOf(sources) });
  }
  for (const nf of [...(person.notFound ?? []), ...(company?.notFound ?? []).map((x) => `${company!.name} ${x.toLowerCase()}`)]) {
    if (/recent news/i.test(nf)) continue;
    gaps.push(`${nf}: looked for, not found`);
  }
  if (!news.length) gaps.push('No recent news found.');

  // Who it is: the page the question named, read, ties these facts to this person.
  const personSources = uniq(person.facts.flatMap((f) => aboutFactSources(nb, f)));
  const hosts = new Set(personSources.map(host));
  const identity: PersonBriefingPacket['person']['identity'] = profile?.read
    ? { confidence: 'confirmed', evidence: `The question named this person's profile page, and sua read it; the facts were found from it and checked against it.`, sources: [profile.url] }
    : profile && hosts.size >= 2
      ? { confidence: 'likely', evidence: `The question named a profile page sua couldn't read; ${String(hosts.size)} other sites describe the same person.`, sources: personSources.slice(0, 5) }
      : { confidence: 'unsure', evidence: profile ? 'The profile page the question named couldn\'t be read, and too few other pages agree.' : 'No profile page was given, so these pages may be about someone else with the same name.', sources: personSources.slice(0, 5) };

  const roleFact = person.facts.find((f) => /^(role|title|position)/i.test(f.key) || /^(role|title|position)/i.test(f.label));
  const orgFact = person.facts.find((f) => /^(organi[sz]ation|company|employer)/i.test(f.key) || /^(company|organi[sz]ation)/i.test(f.label));
  const roleSources = roleFact ? aboutFactSources(nb, roleFact) : [];
  const role = identity.confidence !== 'unsure' && roleFact?.value && roleSources.length
    ? { text: plain(`${roleFact.value}${orgFact?.value && !roleFact.value.toLowerCase().includes(orgFact.value.toLowerCase()) ? ` at ${orgFact.value}` : ''}`).slice(0, 300), sources: uniq([...roleSources, ...(orgFact ? aboutFactSources(nb, orgFact) : [])]) }
    : { text: '', sources: [] };

  const points = (nb.briefing?.points ?? []).map((p) => {
    const from = p.from.map((id) => byId.get(id)).find(Boolean);
    return { text: plain(p.text), based_on: plain(p.why ?? from?.title ?? '') };
  });

  const where = person.facts.find((f) => /^(location|based)/i.test(f.key))?.value;
  const background = [
    identity.confidence === 'unsure' ? `Unsure this is the right ${person.name}: ${identity.evidence}` : '',
    person.summary ? plain(person.summary) : `${person.name}${role.text ? ` is ${role.text}` : ''}${where ? `, based in ${where}` : ''}.`,
    // Their background, when the summary doesn't already say it.
    person.summary ? '' : plain(person.facts.find((f) => /^(background|career)/i.test(f.key))?.value ?? ''),
    news.length ? `What's new: ${news[0]!.text}` : 'No recent news found.',
    points.length ? `To talk about: ${points[0]!.text}` : '',
  ].filter(Boolean).join(' ');

  const used = [
    ...facts.flatMap((f) => f.sources), ...news.map((n) => n.source), ...role.sources, ...identity.sources,
    ...(nb.briefing?.points ?? []).flatMap((p) => p.from.flatMap((id) => entryPage(byId.get(id)))),
  ];
  const { status, unmet } = packetStatus(nb, entries, gaps);
  const at = completedAt(nb);
  return {
    schema: 'person-briefing/v1', answer_id: `nb:${nb.id}`, status, ...(at ? { completed_at: at } : {}), ...(unmet ? { unmet } : {}),
    person: { name: person.name, ...(profile ? { linkedin: profile.url } : {}), identity },
    role, background, facts, recent_news: news, talking_points: points, gaps, sources: uniq(used),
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
    const sources = aboutFactSources(nb, f);
    if (!sources.length) { gaps.push(`${f.label}: no page found that states it`); continue; }
    facts.push({ text: plain(`${f.label}: ${f.value}`), sources, ...(day(f.at) ? { as_of: day(f.at)! } : {}) });
  }
  for (const nf of company?.notFound ?? []) gaps.push(`${nf}: looked for, not found`);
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
  const { status, unmet } = packetStatus(nb, entries, gaps);
  const at = completedAt(nb);
  return {
    schema: 'answer/v1', answer_id: `nb:${nb.id}`, status, ...(at ? { completed_at: at } : {}), ...(unmet ? { unmet } : {}),
    title: plain(nb.title), ...(nb.asked || nb.answer?.question ? { question: plain(nb.asked ?? nb.answer!.question!) } : {}),
    summary, facts, gaps, sources: uniq(facts.flatMap((f) => f.sources)),
  };
}

/** The packet for an answer: a person briefing when it's about a person, else the answer packet. */
export function notebookHandoff(nb: Notebook, entries: readonly NotebookEntry[]): PersonBriefingPacket | AnswerPacket {
  return nb.about?.person?.name ? personHandoff(nb, entries) : answerHandoff(nb, entries);
}
