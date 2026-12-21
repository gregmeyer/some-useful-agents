/**
 * What a conversation already knows, carried into an answer made from it.
 * A question asked in a conversation (a `notebook-ask` card) used to reach
 * the drafter as one line, so the answer started from nothing: it asked for
 * "prior research from this thread" and searched again for sources the
 * conversation had cited. Now the conversation comes with it, as material
 * to test, not results: what was said goes in as a given input (sua reads
 * it before the steps run), and each page sua cited goes in as evidence not
 * checked yet, which the check step traces like any other.
 */
import type { InboxResponse } from '@some-useful-agents/core';

/** At most this much of a conversation goes with the question (to the drafter and as a given input). */
export const CARRY_MAX = 6000;

/** At most this many pages cited in the conversation become evidence. */
export const CARRY_SOURCES_MAX = 8;

/** The given input's label: what the answer's steps are told it is. */
export const CARRY_LABEL = 'what was said in the conversation it came from';

/** `by` on an entry carried in from a conversation. */
export const CARRIED_BY = 'conversation';

export interface CarriedSource { title: string; url: string; claim: string }
export interface Carried { text: string; sources: CarriedSource[] }

/** A page on the web (not one of sua's own pages, which a step can't read). */
const webPage = (u: string) => /^https?:\/\//i.test(u) && !/^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\//i.test(u);

/** The sentence around `at` in `text`, as a claim (links reduced to their words). */
function sentenceAround(text: string, at: number): string {
  const before = text.slice(0, at).split(/(?<=[.!?])\s+|\n/).pop() ?? '';
  const after = text.slice(at).split(/(?<=[.!?])\s+|\n/)[0] ?? '';
  return `${before}${after}`.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 400);
}

/** Pages a reply cites ([words](url)), each with the sentence it backs. */
function linksIn(body: string): CarriedSource[] {
  const out: CarriedSource[] = [];
  for (const m of body.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)) {
    if (!webPage(m[2])) continue;
    out.push({ title: m[1].trim().slice(0, 160), url: m[2], claim: sentenceAround(body, m.index ?? 0) });
  }
  return out;
}

/** Pages a research run's result cites ({point, source_url} rows, as the research agents return them). */
function linksInResult(summary: string): CarriedSource[] {
  try {
    const out: CarriedSource[] = [];
    const walk = (v: unknown): void => {
      if (Array.isArray(v)) { v.forEach(walk); return; }
      if (!v || typeof v !== 'object') return;
      const o = v as Record<string, unknown>;
      const url = [o.source_url, o.url, o.link].find((x): x is string => typeof x === 'string' && webPage(x));
      const claim = [o.point, o.claim, o.text, o.summary].find((x): x is string => typeof x === 'string');
      if (url && claim) out.push({ title: String(o.source_title ?? o.title ?? new URL(url).hostname).slice(0, 160), url, claim: claim.replace(/\s+/g, ' ').trim().slice(0, 400) });
      Object.values(o).forEach(walk);
    };
    walk(JSON.parse(summary));
    return out;
  } catch { return []; }
}

/**
 * What a conversation carries into an answer made from it: its turns as
 * text (yours, and sua's marked as not checked), chosen so sua's latest
 * findings and every turn of yours come first, then the rest, newest first,
 * up to CARRY_MAX and set back in order; and the pages it cited, once each.
 * Undefined when there's nothing worth carrying (no reply from sua yet).
 */
export function conversationCarry(responses: readonly InboxResponse[]): Carried | undefined {
  type Turn = { i: number; who: 'you' | 'sua'; body: string; links: CarriedSource[] };
  const turns: Turn[] = [];
  responses.forEach((r, i) => {
    const body = r.body.trim();
    if (r.role === 'user' && body) turns.push({ i, who: 'you', body, links: [] });
    else if (r.role === 'triage' && body) turns.push({ i, who: 'sua', body, links: linksIn(body) });
    else if (r.role === 'action' && r.metaJson) {
      // A research run sua started here: its findings, with their pages.
      try {
        const meta = JSON.parse(r.metaJson) as { status?: string; resultSummary?: string; agentId?: string };
        if (meta.status !== 'completed' || typeof meta.resultSummary !== 'string') return;
        const links = linksInResult(meta.resultSummary);
        if (!links.length) return;
        turns.push({ i, who: 'sua', body: `What ${meta.agentId ?? 'a research run'} found:\n${links.map((l) => `- ${l.claim} (${l.url})`).join('\n')}`, links });
      } catch { /* not a run's result */ }
    }
  });
  if (!turns.some((t) => t.who === 'sua')) return undefined;
  // First what matters most: sua's findings (with pages) and every turn of yours, newest first; then the rest.
  const ranked = [...turns.filter((t) => t.who === 'you' || t.links.length), ...turns.filter((t) => t.who === 'sua' && !t.links.length)]
    .sort((a, b) => Number(b.who === 'you' || b.links.length > 0) - Number(a.who === 'you' || a.links.length > 0) || b.i - a.i);
  const kept: Turn[] = [];
  let size = 0;
  for (const t of ranked) {
    const line = `${t.who === 'you' ? 'You' : 'sua (not checked)'}: ${t.body}`;
    if (size + line.length > CARRY_MAX) continue;
    kept.push(t);
    size += line.length + 2;
  }
  kept.sort((a, b) => a.i - b.i);
  const text = kept.map((t) => `${t.who === 'you' ? 'You' : 'sua (not checked)'}: ${t.body}`).join('\n\n');
  const seen = new Set<string>();
  const sources = turns.flatMap((t) => t.links).filter((s) => {
    const k = s.url.toLowerCase().replace(/[#?].*$/, '').replace(/\/+$/, '');
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  }).slice(0, CARRY_SOURCES_MAX);
  return { text, sources };
}

/** A drafted need that asks for what the conversation already carries ("prior research from this thread"). */
export function asksForTheConversation(need: { label?: string; why?: string }): boolean {
  return /\b(?:this|the|that|our|earlier|previous|prior)\s+(?:thread|conversation|chat|discussion)\b|\bprior research\b|\bearlier research\b/i.test(`${need.label ?? ''} ${need.why ?? ''}`);
}
