/**
 * What a conversation carries into an answer made from it (a real case,
 * 2026-12-21: sua cited two pages and proposed a lead line, then the answer
 * made from that conversation asked for "prior research from this thread"
 * and found nothing).
 */
import { describe, it, expect } from 'vitest';
import type { InboxResponse } from '@some-useful-agents/core';
import { asksForTheConversation, CARRY_MAX, conversationCarry } from './notebook-carry.js';

let n = 0;
const turn = (role: InboxResponse['role'], body: string, meta?: unknown): InboxResponse => ({ id: `r${String(++n)}`, messageId: 'm', createdAt: n, role, body, ...(meta ? { metaJson: JSON.stringify(meta) } : {}) });

const thread: InboxResponse[] = [
  turn('user', 'what\'s the "why" and "why now" you would use to rebrand this site https://agentvision.example/'),
  turn('action', 'The site needs to be read first.', { kind: 'action', status: 'completed', agentId: 'starter-research', resultSummary: JSON.stringify({ headline: 'Lead with visibility.', bullets: [{ point: 'The share of large organizations scaling agents rose from 27 to 40 percent.', source_title: 'mckinsey.com', source_url: 'https://www.mckinsey.example/state-of-ai' }] }) }),
  turn('triage', '**Why now:** adoption is accelerating ([adoption source](https://www.mckinsey.example/state-of-ai)), and a [2026 security survey](https://cloudsecurityalliance.example/agents) found visibility gaps. See [your answer](http://127.0.0.1:3000/notebooks/x).'),
  turn('user', 'make this into a SUA answer'),
];

describe('conversationCarry', () => {
  it('carries the turns (sua marked not checked) and each cited web page once, with the sentence it backs', () => {
    const c = conversationCarry(thread)!;
    expect(c.text).toMatch(/^You: what's the "why"/);
    expect(c.text).toContain('sua (not checked): What starter-research found:\n- The share of large organizations scaling agents rose from 27 to 40 percent. (https://www.mckinsey.example/state-of-ai)');
    expect(c.text).toContain('sua (not checked): **Why now:**');
    expect(c.text.trim().endsWith('You: make this into a SUA answer')).toBe(true);
    expect(c.sources.map((s) => s.url)).toEqual(['https://www.mckinsey.example/state-of-ai', 'https://cloudsecurityalliance.example/agents']);
    expect(c.sources[1]).toMatchObject({ title: '2026 security survey', claim: expect.stringContaining('found visibility gaps') });
    // sua's own pages aren't sources.
    expect(c.sources.some((s) => s.url.includes('127.0.0.1'))).toBe(false);
  });

  it('nothing to carry before sua has said anything', () => {
    expect(conversationCarry([turn('user', 'hello')])).toBeUndefined();
  });

  it('a long thread keeps what you said and sua\'s findings first, within the cap, in order', () => {
    const chatter = Array.from({ length: 40 }, (_, i) => turn('triage', `Small talk ${String(i)} `.repeat(30)));
    const c = conversationCarry([...thread.slice(0, 3), ...chatter, thread[3]])!;
    expect(c.text.length).toBeLessThanOrEqual(CARRY_MAX + 200);
    expect(c.text).toContain('You: make this into a SUA answer');
    expect(c.text).toContain('found visibility gaps');
    expect(c.text.indexOf('You: what')).toBeLessThan(c.text.indexOf('You: make this'));
  });

  it('knows a need that asks for the conversation itself', () => {
    expect(asksForTheConversation({ label: 'Prior research from this thread' })).toBe(true);
    expect(asksForTheConversation({ label: 'notes', why: 'What was said in the conversation' })).toBe(true);
    expect(asksForTheConversation({ label: 'your LinkedIn profile' })).toBe(false);
  });
});

describe('namedPages', () => {
  it('the web pages words name, once each, without sua\'s own or trailing punctuation', async () => {
    const { namedPages } = await import('./notebook-named-page.js');
    expect(namedPages('rebrand https://agentvision.example/, see http://127.0.0.1:3000/inbox/x and https://agentvision.example/ again; also https://b.example/p.')).toEqual(['https://agentvision.example/', 'https://b.example/p']);
  });
  it('a page with nothing to read is left out (never throws)', async () => {
    const { readNamedPages } = await import('./notebook-named-page.js');
    const pages = await readNamedPages(['https://a.example/', 'https://b.example/'], async (url) => (url.includes('a.')
      ? { url, title: 'A', content: 'A page that says what it is, at some length.', method: 'browser', status: 200, truncated: false, error: null }
      : Promise.reject(new Error('down'))));
    expect(pages).toEqual([{ url: 'https://a.example/', host: 'a.example', title: 'A', content: 'A page that says what it is, at some length.' }]);
  });
});
