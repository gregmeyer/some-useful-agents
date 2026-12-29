/**
 * A person to research, as an MCP client gives one: a name, and optionally a
 * LinkedIn profile address and a company. Nothing else is taken: no email,
 * no notes on how the user knows them. The profile address is how an existing
 * briefing on the same person is found, so asking again doesn't make a second
 * one. Pure.
 */
import type { Notebook } from './notebooks.js';

export interface AskPerson { name: string; linkedin?: string; company?: string }

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/;
const one = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/**
 * A LinkedIn profile address as it is compared: "linkedin.com/in/<name>", in
 * lower case, whatever its scheme, subdomain, query or trailing slash.
 * Undefined when it isn't a profile address.
 */
export function linkedinKey(url: string | undefined): string | undefined {
  const m = /^(?:https?:\/\/)?(?:[a-z0-9-]+\.)?linkedin\.com\/in\/([^/?#\s]+)/i.exec((url ?? '').trim());
  if (!m) return undefined;
  let slug = m[1]!;
  try { slug = decodeURIComponent(slug); } catch { /* as written */ }
  return `linkedin.com/in/${slug.toLowerCase()}`;
}

/** A person as asked for, checked: only a name, a LinkedIn profile and a company, and no email address in any of them. */
export function checkAskPerson(raw: unknown): AskPerson | { error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'A person is given as { name, linkedin, company }.' };
  const r = raw as Record<string, unknown>;
  const extra = Object.keys(r).filter((k) => !['name', 'linkedin', 'company'].includes(k));
  if (extra.length) return { error: `A person takes only name, linkedin and company; not ${extra.map((k) => `"${k}"`).join(', ')}. sua researches the public web from those: don't send email addresses, notes or anything else about them.` };
  const name = one(r.name);
  const linkedin = one(r.linkedin);
  const company = one(r.company);
  if (name.length < 2 || name.length > 80) return { error: 'A person needs a name (2 to 80 characters).' };
  if (company.length > 80) return { error: 'A company name is at most 80 characters.' };
  if ([name, linkedin, company].some((x) => EMAIL.test(x))) return { error: 'That has an email address in it. sua takes a name, a LinkedIn profile address and a company only.' };
  if (linkedin && !linkedinKey(linkedin)) return { error: `"${linkedin.slice(0, 80)}" isn't a LinkedIn profile address (https://www.linkedin.com/in/…). Leave it out if there isn't one.` };
  return { name, ...(linkedin ? { linkedin: `https://www.${linkedinKey(linkedin)!}/` } : {}), ...(company ? { company } : {}) };
}

/** The question sua is asked about a person: who they are, then what the user wants to know (or what a briefing covers). */
export function personAsk(p: AskPerson, question?: string): string {
  const who = `Person briefing: ${p.name}${p.company ? `, ${p.company}` : ''}.${p.linkedin ? ` LinkedIn: ${p.linkedin}` : ''}`;
  const q = one(question);
  return `${who} ${q || 'What are they working on now, what have they said recently, and what should I talk to them about?'}`;
}

/** The answers already about this LinkedIn profile: one the question named, or one whose research found it. Newest first. */
export function briefingsForProfile(notebooks: readonly Notebook[], linkedin: string | undefined): Notebook[] {
  const key = linkedinKey(linkedin);
  if (!key) return [];
  const has = (nb: Notebook) => (nb.given ?? []).some((g) => linkedinKey(g.text?.split('\n')[0]) === key || linkedinKey(g.link) === key)
    || (nb.about?.person?.facts ?? []).some((f) => /^linkedin$/i.test(f.key) && linkedinKey(f.value) === key)
    || [...(nb.asked ?? '').matchAll(/https?:\/\/\S+/g)].some((m) => linkedinKey(m[0]) === key);
  return notebooks.filter(has).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}
