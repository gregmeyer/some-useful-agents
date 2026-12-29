import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { McpServer, InMemoryTransport } from '@modelcontextprotocol/server';
import { Client } from '@modelcontextprotocol/client';
import * as core from '@some-useful-agents/core';
import { CARD_URI, DATA_FENCE, FULL_URI, answerSourceCount, appPage, parseItemId, registerAppTools } from './app-tools.js';
// @ts-expect-error: a plain .mjs build script, no types.
import { PAGES, sourceHash } from '../scripts/build-app.mjs';
import { resolveDataDir, stdioDataDirProblem } from './stdio.js';
import { homedir } from 'node:os';
// @ts-expect-error: a plain .mjs fixture script, no types.
import { writeSample } from '../scripts/mcp-sample-data.mjs';

type Text = { content: Array<{ type: string; text: string }>; structuredContent?: Record<string, unknown>; isError?: boolean };

describe("sua's MCP App tools: find and show (ADR-0114)", () => {
  let dir: string;
  let db: DatabaseSync;
  let client: Client;
  const call = async (name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as unknown as Text;

  beforeAll(async () => {
    dir = join(mkdtempSync(join(tmpdir(), 'sua-app-')), 'data');
    await writeSample(dir, core);
    db = new DatabaseSync(join(dir, 'runs.db'));
    const server = new McpServer({ name: 'test', version: '0' });
    registerAppTools(server, { notebooks: core.NotebookStore.fromHandle(db), inbox: core.InboxStore.fromHandle(db), dashboardUrl: 'http://sua.test/' });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    client = new Client({ name: 't', version: '0' });
    await client.connect(b);
  });
  afterAll(async () => { await client.close(); db.close(); rmSync(join(dir, '..'), { recursive: true, force: true }); });

  it('lists only the find and show tools, each saying when to use it and when not to', async () => {
    const tools = (await client.listTools()).tools;
    expect(tools.map((t) => t.name)).toEqual(['sua-find', 'sua-open', 'sua-show', 'sua-app-picture']);
    // The card's own picture call is for the card (visibility app); the rest say when to use them.
    expect((tools.find((t) => t.name === 'sua-app-picture')!._meta as { ui?: { visibility?: string[] } }).ui?.visibility).toEqual(['app']);
    for (const t of tools.filter((x) => x.name !== 'sua-app-picture')) {
      expect(t.description).toMatch(/Don't use it/);
      expect(t.annotations).toMatchObject({ readOnlyHint: true });
    }
    // A broad "tell me about my answers": one list, then ask which one (or all), not every answer shown.
    expect(tools.find((t) => t.name === 'sua-find')!.description).toContain('ask the user which one they want, naming them, with "all of them" as a choice (sua-open)');
    expect(tools.find((t) => t.name === 'sua-show')!.description).toContain("Don't call it for every item in a list");
  });

  it('both draw in the inline card, served as an MCP App page that loads nothing', async () => {
    const tools = (await client.listTools()).tools;
    for (const t of tools) expect((t._meta as { ui?: { resourceUri?: string } }).ui?.resourceUri).toBe(t.name === 'sua-open' ? FULL_URI : CARD_URI);
    for (const uri of [CARD_URI, FULL_URI]) {
      const page = (await client.readResource({ uri })).contents[0] as { mimeType: string; text: string };
      expect(page.mimeType).toBe('text/html;profile=mcp-app');
      expect(page.text).not.toMatch(/<script[^>]+src=|<link[^>]+href=|<img[^>]+src="?https?:/i);
    }
    const read = await client.readResource({ uri: CARD_URI });
    const page = read.contents[0] as { mimeType: string; text: string };
    expect(page.mimeType).toBe('text/html;profile=mcp-app');
    expect(page.text).toMatch(/^<!doctype html>/);
    // Self-contained: no script, style or image from anywhere else.
    expect(page.text).not.toMatch(/<script[^>]+src=|<link[^>]+href=|<img[^>]+src="?https?:/i);
  });

  it("answers \"what's waiting on me?\" with stable IDs, the threads' words fenced as data", async () => {
    const out = await call('sua-find', { kind: 'inbox', needsMe: true });
    const text = out.content[0]!.text;
    expect(text).toMatch(/^2 inbox threads waiting on you\./);
    expect(text).toContain(DATA_FENCE);
    expect(text).toContain('> A source for "31% of support volume" could not be read');
    const items = out.structuredContent!.items as Array<{ id: string }>;
    expect(items.every((i) => parseItemId(i.id)?.kind === 'inbox')).toBe(true);
  });

  it('finds answers by their words or tag, and says when nothing matches', async () => {
    const one = await call('sua-find', { kind: 'answers', q: 'harbor bakery' });
    expect(one.content[0]!.text).toMatch(/^1 answer\./);
    expect((one.structuredContent!.items as Array<{ id: string; status: string }>)[0]).toMatchObject({ id: 'nb:is-the-harbor-street-bakery-open-on-mondays', sure: 'sure', line: expect.stringMatching(/^sure · completed [A-Z][a-z]{2} \d{1,2}$/), completed: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) });
    expect((await call('sua-find', { kind: 'answers', tag: 'nothing-tagged' })).content[0]!.text).toBe('No answers tagged "nothing-tagged".');
    // A question asked but not answered yet is still one of your answers.
    expect((await call('sua-find', { kind: 'answers', q: 'campground' })).content[0]!.text).toContain('— not started');
  });

  it('shows what an answer concluded, how sure, its top findings and sources, with a link to open it', async () => {
    const out = await call('sua-show', { id: 'nb:pick-a-note-taking-app-for-a-five-person-team' });
    const text = out.content[0]!.text;
    expect(text).toMatch(/^Answer nb:pick-a-note-taking-app-for-a-five-person-team: fairly sure\. Rests on 3 sources\. 3 findings, top 3 below\. Open it: http:\/\/sua\.test\/notebooks\/pick-a-note-taking-app/);
    expect(text).toContain('> Use **Quillpad**');
    expect(out.structuredContent).toMatchObject({ view: 'answer', sure: 'fairly sure', sources: 3, findingCount: 3 });
    // The card gets only what it draws, clipped: never the question, what's open, or the tags.
    expect(Object.keys(out.structuredContent!).sort()).toEqual(['answer', 'findingCount', 'findings', 'id', 'link', 'sources', 'sure', 'title', 'view', 'why']);
  });

  it("carries a list's search and tag for the card's Open all, and never mixes the inbox's filter into answers", async () => {
    const out = await call('sua-find', { kind: 'answers', q: 'bakery', needsMe: true });
    expect(out.structuredContent).toMatchObject({ view: 'list', kind: 'answers', q: 'bakery' });
    expect(out.structuredContent).not.toHaveProperty('needsMe');
    expect((await call('sua-open', { kind: 'inbox', tag: 'x', needsMe: true })).structuredContent).toMatchObject({ kind: 'inbox', needsMe: true });
    expect((await call('sua-open', { kind: 'inbox', tag: 'x' })).structuredContent).not.toHaveProperty('tag');
  });

  it('opens the panel on a list, with one item to show in full beside it', async () => {
    const out = await call('sua-open', { kind: 'answers', focus: 'nb:is-the-harbor-street-bakery-open-on-mondays' });
    expect(out.content[0]!.text).toMatch(/^Opened the sua panel on 4 answers\./);
    expect(out.structuredContent).toMatchObject({ view: 'panel', kind: 'answers', focus: 'nb:is-the-harbor-street-bakery-open-on-mondays' });
    expect((out.structuredContent!.items as unknown[]).length).toBe(4);
  });

  it('shows an answer\'s key facts in the card, not only a link: a spec sheet of what it found, and who it competes with', async () => {
    const notebooks = core.NotebookStore.fromHandle(db);
    const id = 'why-and-why-now-for-the-brightline-rebrand';
    notebooks.setAbout(id, 'company', {
      name: 'Brightline',
      facts: [
        { key: 'what_they_do', label: 'What they do', value: 'Delivery tracking for small shops.', source: 'https://brightline.example/' },
        { key: 'founded', label: 'Founded', value: '2019', source: 'https://brightline.example/about' },
      ],
      competitors: [{ name: 'Routewise' }, { name: 'Parcelpath' }],
    });
    const out = await call('sua-show', { id: `nb:${id}` });
    expect(out.structuredContent).toMatchObject({
      facts: [{ label: 'What they do', value: 'Delivery tracking for small shops.' }, { label: 'Founded', value: '2019' }],
      rivals: ['Routewise', 'Parcelpath'],
    });
    expect(out.content[0]!.text).toContain('Key facts:\n> What they do: Delivery tracking for small shops.\n> Founded: 2019\nCompetes with:\n> Routewise, Parcelpath');
    expect((await call('sua-show', { id: `nb:${id}`, full: true })).structuredContent).toMatchObject({ facts: expect.arrayContaining([{ label: 'Founded', value: '2019', sources: ['https://brightline.example/about'] }]) });
  });

  it('lists an answer\'s pictures (its TL;DR picture first) and, asked, gives them as images; the card gets each by itself', async () => {
    const notebooks = core.NotebookStore.fromHandle(db);
    const id = 'is-the-harbor-street-bakery-open-on-mondays';
    // A tiny PNG (1x1), as an agent's illustration, and the TL;DR picture as the dashboard drew it.
    const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
    const pic = notebooks.addPicture(id, { title: 'A drawing of the bakery', by: 'agent:artboard-illustrator', contentType: 'image/png', bytes: png });
    notebooks.saveTldrPng(id, png, '2026-12-22T10:00:00.000Z');
    const plain = await call('sua-show', { id: `nb:${id}` });
    expect(plain.structuredContent?.pictures).toEqual([
      { id: 'tldr', kind: 'tldr', title: expect.stringMatching(/^TL;DR picture \(drawn \w+ \d+\)$/) },
      { id: pic.id, kind: 'picture', title: 'A drawing of the bakery' },
    ]);
    expect(plain.content).toHaveLength(1);
    expect(plain.content[0]!.text).toContain('Pictures (2; pass pictures: true to see them):');
    const withPics = await call('sua-show', { id: `nb:${id}`, pictures: true }) as unknown as { content: Array<{ type: string; data?: string; mimeType?: string; text?: string }> };
    expect(withPics.content.map((c) => c.type)).toEqual(['text', 'image', 'image']);
    expect(withPics.content[1]).toMatchObject({ mimeType: 'image/png', data: Buffer.from(png).toString('base64') });
    // The card's own call, one picture at a time; a picture of another answer isn't served.
    const one = await call('sua-app-picture', { id: `nb:${id}`, picture: pic.id }) as unknown as { content: Array<{ type: string }> };
    expect(one.content[0]).toMatchObject({ type: 'image' });
    expect((await call('sua-app-picture', { id: 'nb:pick-a-note-taking-app-for-a-five-person-team', picture: pic.id })).isError).toBe(true);
    // A poster drawn since the answer was written leads: it is the TL;DR picture, so the drawn card isn't listed too.
    const poster = notebooks.addPicture(id, { title: 'Poster: the bakery', by: 'agent:answer-poster', contentType: 'image/png', bytes: png });
    expect(core.answerPictures(notebooks, notebooks.get(id)!).map((p) => p.id)).toEqual([poster.id, pic.id]);
  });

  it('format "handoff" returns the answer as one packet to save elsewhere; without it, sua-show reads as before', async () => {
    const id = 'nb:is-the-harbor-street-bakery-open-on-mondays';
    const before = await call('sua-show', { id });
    const out = await call('sua-show', { id, format: 'handoff' });
    expect(out.content[0]!.text).toMatch(/^Handoff packet \(answer\/v1\) for nb:is-the-harbor-street-bakery-open-on-mondays: answered/);
    const packet = out.structuredContent?.packet as { schema: string; summary: string; sources: string[] };
    expect(out.structuredContent).toMatchObject({ view: 'handoff', what: 'answer' });
    expect(packet).toMatchObject({ schema: 'answer/v1', summary: 'No. It is closed on Mondays and opens 7am to 3pm Tuesday to Sunday.' });
    expect(JSON.parse(out.content[0]!.text.slice(out.content[0]!.text.indexOf('{')))).toEqual(packet);
    // Asking for the packet changes nothing about reading it.
    expect(await call('sua-show', { id })).toEqual(before);
  });

  it('shows an answer in full for the panel: every finding, what is open, the question and the tags', async () => {
    const out = await call('sua-show', { id: 'nb:why-and-why-now-for-the-brightline-rebrand', full: true });
    expect(out.structuredContent).toMatchObject({
      view: 'answer', full: true, sure: 'unsure', asked: 'What "why" and "why now" should lead a rebrand of brightline.example?',
      findings: ['One survey puts late-delivery calls at 31% of support volume.', 'The page never says who it is for.', 'No customer is named on the page.'],
      open: ['Whether the 31% figure holds for small shops.', 'Who the buyer is: ops or support.'], tags: [],
    });
  });

  it("shows a thread's ask and what sua proposes, without running anything", async () => {
    const found = await call('sua-find', { kind: 'inbox', q: 'offline claim' });
    const id = (found.structuredContent!.items as Array<{ id: string }>)[0]!.id;
    const out = await call('sua-show', { id });
    const said = out.content[0]!.text;
    expect(said).toContain("sua proposes 1 action, waiting for the user's press.");
    // It says outright what the person can do from here, before the fenced data: reply through Claude, press in sua.
    expect(said).toContain('What the user can do from here');
    // This server has no way to save (no change ledger), so it offers no reply; app-reply.test.ts covers the one that does.
    expect(said).not.toContain('sua-reply');
    expect(said).toContain("- Run or skip the proposed action: that is their own press in sua, at http");
    expect(said.indexOf('What the user can do from here')).toBeLessThan(said.indexOf(DATA_FENCE));
    expect(out.structuredContent).toMatchObject({ view: 'thread', proposed: [{ label: 'Look for a review' }] });
  });

  it('refuses an ID it never gave, or one that is gone', async () => {
    expect((await call('sua-show', { id: 'pick-a-note' })).isError).toBe(true);
    expect((await call('sua-show', { id: 'nb:no-such-answer' })).content[0]!.text).toMatch(/^No answer nb:no-such-answer/);
  });
});

describe('how many sources an answer rests on', () => {
  const entry = (id: string, kind: core.NotebookEntry['kind'], fingerprint?: string) => ({ id, notebookId: 'n', kind, title: id, by: 'x', createdAt: '2026-12-22T00:00:00Z', ...(fingerprint ? { fingerprint } : {}) }) as core.NotebookEntry;
  it('counts each page once: the pages its findings cite, options too (older answers), and its evidence', () => {
    const answer = { question: 'q', text: 't', confidence: 'medium' as const, open: [], findings: [{ text: 'a', from: ['o1', 'o2'] }, { text: 'b', from: ['o1'] }] };
    const entries = [
      entry('o1', 'option', 'https://github.com/typst/typst'), entry('o2', 'option', 'https://typst.app/docs/#intro'),
      entry('o3', 'option', 'https://uncited.example/'), entry('e1', 'evidence', 'https://typst.app/docs'), entry('n1', 'note'),
    ];
    expect(answerSourceCount({ answer } as never, entries)).toBe(2);
    expect(answerSourceCount({} as never, entries)).toBe(1);
  });
});

describe("sua's MCP App pages", () => {
  it('were built from their current sources (run packages/mcp-server/scripts/build-app.mjs after changing app/)', () => {
    for (const page of PAGES as string[]) expect(appPage(page as 'card')).toContain(`source ${String(sourceHash(page))}.`);
  });
});

describe('sua mcp stdio, its data folder', () => {
  it('must be absolute and already hold sua\'s database; it never makes one', () => {
    expect(stdioDataDirProblem(undefined)).toMatch(/--data-dir/);
    expect(stdioDataDirProblem('data')).toMatch(/absolute path/);
    // Claude Desktop passes a typed "~/…" through as it is: it's the home folder.
    expect(resolveDataDir('~/sua/data')).toBe(join(homedir(), 'sua/data'));
    expect(resolveDataDir(' ~ ')).toBe(homedir());
    expect(resolveDataDir('/abs/data')).toBe('/abs/data');
    expect(resolveDataDir('~other/data')).toBe('~other/data');
    expect(resolveDataDir('')).toBeUndefined();
    expect(stdioDataDirProblem(mkdtempSync(join(tmpdir(), 'sua-empty-')))).toMatch(/No sua database/);
  });
});
