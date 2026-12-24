import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { McpServer, InMemoryTransport } from '@modelcontextprotocol/server';
import { Client } from '@modelcontextprotocol/client';
import * as core from '@some-useful-agents/core';
import { registerAppTools } from './app-tools.js';
import { createAppServer } from './stdio.js';
import { NOTE_BY } from './app-changes.js';
// @ts-expect-error: a plain .mjs fixture script, no types.
import { writeSample } from '../scripts/mcp-sample-data.mjs';

type Out = { content: Array<{ type: string; text: string }>; structuredContent?: Record<string, any>; isError?: boolean };
const UI = { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } };
const NOTE_APP = 'nb:pick-a-note-taking-app-for-a-five-person-team';
const BAKERY = 'nb:is-the-harbor-street-bakery-open-on-mondays';

describe("sua's MCP App changes: suggest, Apply, Undo (ADR-0114)", () => {
  let dir: string;
  let db: DatabaseSync;
  let notebooks: core.NotebookStore;
  let batches: core.McpBatchStore;
  let client: Client;
  const call = async (name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as unknown as Out;
  const tags = (id: string) => core.notebookTags(notebooks.get(id.slice(3))!);

  beforeEach(async () => {
    dir = join(mkdtempSync(join(tmpdir(), 'sua-app-')), 'data');
    await writeSample(dir, core);
    db = new DatabaseSync(join(dir, 'runs.db'));
    notebooks = core.NotebookStore.fromHandle(db);
    batches = core.McpBatchStore.fromHandle(db);
    const server = createAppServer({ notebooks, inbox: core.InboxStore.fromHandle(db), batches });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    client = new Client({ name: 't', version: '0' }, { capabilities: UI });
    await client.connect(b);
  });
  afterEach(async () => { await client.close(); db.close(); rmSync(join(dir, '..'), { recursive: true, force: true }); });

  it('a suggestion saves nothing: it keeps the tags cleaned, each with its reason, and drops what is already there', async () => {
    notebooks.setUserTags(NOTE_APP.slice(3), { add: 'software' });
    const out = await call('sua-suggest-tags', { answers: [
      { id: NOTE_APP, tags: [{ tag: 'Team Tools', why: 'It picks an app for a team.' }, { tag: 'software', why: 'Already there.' }, { tag: '!!!', why: 'Not a tag.' }] },
      { id: 'nb:no-such', tags: [{ tag: 'x', why: 'y' }] },
    ] });
    expect(out.content[0]!.text).toMatch(/^Suggested 1 tag for 1 answer \(suggestion b_\w+\)\. Nothing is saved until the user presses Apply/);
    expect(out.content[0]!.text).toContain('nb:no-such: no such answer');
    expect(out.structuredContent).toMatchObject({ view: 'suggest-tags', items: [{ id: NOTE_APP, tags: [{ tag: 'team tools', why: 'It picks an app for a team.', used: 0 }] }] });
    expect(tags(NOTE_APP)).toEqual(['software']);
    expect(batches.get(out.structuredContent!.batchId)!.status).toBe('proposed');
  });

  it('Apply adds only the tags kept, once; Undo takes back exactly those and leaves the rest', async () => {
    const s = await call('sua-suggest-tags', { answers: [
      { id: NOTE_APP, tags: [{ tag: 'team tools', why: 'a' }, { tag: 'offline', why: 'b' }] },
      { id: BAKERY, tags: [{ tag: 'local', why: 'c' }] },
    ] });
    const batchId = s.structuredContent!.batchId as string;
    // Kept: one of the note app's two, the bakery's one; plus a tag nobody suggested, which is ignored.
    const applied = await call('sua-app-apply', { batchId, keep: [{ id: NOTE_APP, tags: ['offline', 'not suggested'] }, { id: BAKERY, tags: ['local'] }] });
    expect(applied.content[0]!.text).toBe(`Applied 2 tags to 2 answers (undo ${batchId}).`);
    expect(tags(NOTE_APP)).toEqual(['offline']);
    expect(tags(BAKERY)).toEqual(['local']);
    expect((await call('sua-app-apply', { batchId, keep: [{ id: NOTE_APP, tags: ['team tools'] }] })).content[0]!.text).toBe('That suggestion was already applied.');
    // A tag you add yourself afterwards isn't the batch's to take back.
    notebooks.setUserTags(NOTE_APP.slice(3), { add: 'mine' });
    expect((await call('sua-undo', { undoId: batchId })).content[0]!.text).toBe(`Undid ${batchId}: took off 2 tags.`);
    expect(tags(NOTE_APP)).toEqual(['mine']);
    expect(tags(BAKERY)).toEqual([]);
    expect((await call('sua-undo', { undoId: batchId })).content[0]!.text).toBe(`${batchId} was already undone.`);
  });

  it("an expired suggestion can't be applied, and a proposed one can't be undone", async () => {
    const s = await call('sua-suggest-tags', { answers: [{ id: BAKERY, tags: [{ tag: 'local', why: 'c' }] }] });
    const batchId = s.structuredContent!.batchId as string;
    expect((await call('sua-undo', { undoId: batchId })).content[0]!.text).toMatch(/was never applied/);
    db.prepare('UPDATE mcp_batches SET expires_at = 1 WHERE id = ?').run(batchId);
    expect((await call('sua-app-apply', { batchId, keep: [{ id: BAKERY, tags: ['local'] }] })).content[0]!.text).toMatch(/expired/);
    expect(tags(BAKERY)).toEqual([]);
  });

  it("an answer with a full set of your tags gets no more, and the suggestion says so", async () => {
    for (let i = 0; i < core.MAX_USER_TAGS; i++) notebooks.setUserTags(BAKERY.slice(3), { add: `tag ${String(i)}` });
    const out = await call('sua-suggest-tags', { answers: [{ id: BAKERY, tags: [{ tag: 'local', why: 'c' }] }] });
    expect(out.isError).toBe(true);
    expect(out.content[0]!.text).toContain(`has ${String(core.MAX_USER_TAGS)} tags of yours already`);
  });

  it('a note is added in your words as one change, and Undo takes it away', async () => {
    const out = await call('sua-add-note', { id: NOTE_APP, note: 'We tried Quillpad offline on a plane; it synced fine after.' });
    const undoId = out.structuredContent!.batchId as string;
    expect(out.content[0]!.text).toBe(`Added a note to ${NOTE_APP} (undo ${undoId}).`);
    const notes = () => notebooks.entries(NOTE_APP.slice(3), 100).filter((e) => e.kind === 'note' && e.by === NOTE_BY);
    expect(notes().map((e) => e.title)).toEqual(['We tried Quillpad offline on a plane; it synced fine after.']);
    expect((await call('sua-undo', { undoId })).content[0]!.text).toBe(`Undid ${undoId}: the note is gone.`);
    expect(notes()).toEqual([]);
  });
});

describe('who sees the tools that save', () => {
  const names = async (server: McpServer, caps: Record<string, unknown>) => {
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    const c = new Client({ name: 't', version: '0' }, { capabilities: caps });
    await c.connect(b);
    const list = (await c.listTools()).tools.map((t) => t.name);
    await c.close();
    return list;
  };
  const stores = () => {
    const db = new DatabaseSync(':memory:');
    return { db, notebooks: core.NotebookStore.fromHandle(db), inbox: core.InboxStore.fromHandle(db), batches: core.McpBatchStore.fromHandle(db) };
  };

  it('over stdio, a client that draws app pages gets Apply and suggestions; any other client gets neither', async () => {
    expect(await names(createAppServer(stores()), UI)).toEqual(['sua-find', 'sua-open', 'sua-show', 'sua-app-picture', 'sua-reply', 'sua-app-act', 'sua-suggest-tags', 'sua-app-apply', 'sua-undo', 'sua-add-note']);
    expect(await names(createAppServer(stores()), {})).toEqual(['sua-find', 'sua-open', 'sua-show', 'sua-reply', 'sua-undo', 'sua-add-note']);
  });

  it('Apply is marked for the card only', async () => {
    const [a, b] = InMemoryTransport.createLinkedPair();
    await createAppServer(stores()).connect(a);
    const c = new Client({ name: 't', version: '0' }, { capabilities: UI });
    await c.connect(b);
    const apply = (await c.listTools()).tools.find((t) => t.name === 'sua-app-apply')!;
    expect((apply._meta as { ui: { visibility: string[] } }).ui.visibility).toEqual(['app']);
    await c.close();
  });

  it('over HTTP (no Apply), there are no suggestions either', async () => {
    const s = new McpServer({ name: 't', version: '0' });
    const st = stores();
    registerAppTools(s, { notebooks: st.notebooks, inbox: st.inbox, batches: st.batches });
    expect(await names(s, UI)).toEqual(['sua-find', 'sua-open', 'sua-show', 'sua-app-picture', 'sua-reply', 'sua-undo', 'sua-add-note']);
  });
});
