import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { Client } from '@modelcontextprotocol/client';
import * as core from '@some-useful-agents/core';
import { createAppServer } from './stdio.js';
import { DATA_FENCE } from './app-ids.js';
// @ts-expect-error: a plain .mjs fixture script, no types.
import { writeSample } from '../scripts/mcp-sample-data.mjs';

type Out = { content: Array<{ type: string; text: string }>; structuredContent?: Record<string, any>; isError?: boolean };
const UI = { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } };

describe('sua-reply: answer an inbox thread from Claude', () => {
  let dir: string;
  let db: DatabaseSync;
  let inbox: core.InboxStore;
  let batches: core.McpBatchStore;
  let requests: core.NotebookRequestStore;
  let client: Client;
  let thread: string;
  const call = async (name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as unknown as Out;

  beforeEach(async () => {
    dir = join(mkdtempSync(join(tmpdir(), 'sua-reply-')), 'data');
    await writeSample(dir, core);
    db = new DatabaseSync(join(dir, 'runs.db'));
    inbox = core.InboxStore.fromHandle(db);
    batches = core.McpBatchStore.fromHandle(db);
    requests = new core.NotebookRequestStore(db);
    requests.beat();
    thread = inbox.add({ priority: 'high', source: 'manual', title: 'The digest failed', body: 'Apply the fix?' }).id;
    const server = createAppServer({ notebooks: core.NotebookStore.fromHandle(db), inbox, batches, requests });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    client = new Client({ name: 't', version: '0' }, { capabilities: UI });
    await client.connect(b);
  });
  afterEach(async () => { await client.close(); db.close(); rmSync(join(dir, '..'), { recursive: true, force: true }); });

  it('queues the reply for the dashboard with an undo ID, and puts nothing in the thread itself', async () => {
    const out = await call('sua-reply', { id: `in:${thread}`, reply: 'Yes, apply it, then run it once.' });
    expect(out.isError).toBeFalsy();
    const said = out.content[0]!.text;
    expect(said).toMatch(/^Sent your reply to in:\S+ \(undo b_\w+\)\. sua answers in the thread/);
    expect(said).toContain(`call sua-show in:${thread} with wait: 45`);
    expect(said.indexOf(DATA_FENCE)).toBeLessThan(said.indexOf('Yes, apply it'));
    expect(batches.queuedReplies().map((b) => b.payload)).toEqual([{ threadId: thread, body: 'Yes, apply it, then run it once.', state: 'queued' }]);
    expect(inbox.listResponses(thread)).toEqual([]);
    // The same words again are the same reply.
    const again = await call('sua-reply', { id: `in:${thread}`, reply: 'Yes, apply it, then run it once.' });
    expect(again.content[0]!.text).toMatch(/^Already sent to in:/);
    expect(batches.queuedReplies()).toHaveLength(1);
  });

  it('refuses an ID that is not a thread, a thread that is gone, and an empty or overlong reply', async () => {
    for (const args of [{ id: 'nb:pick-a-note-taking-app-for-a-five-person-team', reply: 'hi' }, { id: 'in:nope', reply: 'hi' }, { id: `in:${thread}`, reply: '   ' }, { id: `in:${thread}`, reply: 'x'.repeat(2001) }]) {
      const out = await call('sua-reply', args);
      expect(out.isError).toBe(true);
      expect(out.content[0]!.text).toContain('Nothing was sent.');
    }
    expect(batches.queuedReplies()).toEqual([]);
  });

  it('undo takes a reply back while it waits, and refuses once sua has read it', async () => {
    const a = await call('sua-reply', { id: `in:${thread}`, reply: 'Skip it.' });
    const undone = await call('sua-undo', { undoId: a.structuredContent!.batchId });
    expect(undone.content[0]!.text).toContain('taken back before sua read it');
    expect(batches.queuedReplies()).toEqual([]);
    const b = await call('sua-reply', { id: `in:${thread}`, reply: 'Apply it.' });
    batches.settleReply(b.structuredContent!.batchId, 'sent');
    const late = await call('sua-undo', { undoId: b.structuredContent!.batchId });
    expect(late.isError).toBe(true);
    expect(late.content[0]!.text).toContain('sua has already read that reply');
  });

  it("says so when sua isn't running, and sua-show with wait returns once sua answers the reply", async () => {
    db.exec('DELETE FROM notebook_request_watch');
    expect((await call('sua-reply', { id: `in:${thread}`, reply: 'Hold on.' })).content[0]!.text).toContain("sua isn't running");
    requests.beat();
    await call('sua-reply', { id: `in:${thread}`, reply: 'What would the fix change?' });
    const t0 = Date.now();
    setTimeout(() => {
      inbox.addResponse(thread, 'user', 'What would the fix change?');
      inbox.addResponse(thread, 'triage', 'It raises the search step timeout to 180 seconds.');
    }, 300);
    const out = await call('sua-show', { id: `in:${thread}`, wait: 20 });
    expect(Date.now() - t0).toBeLessThan(8000);
    expect(out.content[0]!.text).toContain('It raises the search step timeout to 180 seconds.');
    // A thread nobody replied to from Claude isn't waited on.
    const quiet = inbox.add({ priority: 'low', source: 'manual', title: 'Quiet', body: 'Nothing new.' }).id;
    const t1 = Date.now();
    await call('sua-show', { id: `in:${quiet}`, wait: 20 });
    expect(Date.now() - t1).toBeLessThan(2000);
  }, 15000);

  it('sua-show on a thread says what the user can do: reply through Claude, and press in sua to run what it proposes', async () => {
    inbox.addResponse(thread, 'action', 'Apply the fix.', JSON.stringify({ kind: 'action', status: 'proposed', agentId: 'agent-editor', ctaLabel: 'Apply the fix', rationale: 'It raises the timeout.', effect: 'write', inputs: {} }));
    const said = (await call('sua-show', { id: `in:${thread}` })).content[0]!.text;
    expect(said).toContain('- Reply to sua in their own words (you send it with sua-reply)');
    expect(said).toContain('- Run or skip the proposed action: that is their own press, on the card shown with this (its Run and Skip buttons, if their app drew the card) or in sua at http');
    expect(said).toContain("You can't press it.");
    expect(said).toContain('A reply saying "go ahead" doesn\'t press it either');
    expect(said).toContain('- A reply sets aside the actions waiting now');
    expect(said).toContain('> Apply the fix (changes something): It raises the timeout.');
    expect(said.indexOf('What the user can do from here')).toBeLessThan(said.indexOf(DATA_FENCE));
  });

  it("the card's Run and Skip queue the user's press for the dashboard; the model never sees that tool", async () => {
    const tools = (await client.listTools()).tools;
    expect((tools.find((t) => t.name === 'sua-app-act')!._meta as { ui: { visibility: string[] } }).ui.visibility).toEqual(['app']);
    const action = inbox.addResponse(thread, 'action', 'Apply the fix.', JSON.stringify({ kind: 'action', status: 'proposed', agentId: 'agent-editor', ctaLabel: 'Apply the fix', rationale: 'It raises the timeout.', effect: 'write', inputs: {} }));
    // The card gets what it needs to draw the buttons: the action's id, that it changes something, and that pressing is served.
    const shown = (await call('sua-show', { id: `in:${thread}` })).structuredContent!;
    expect(shown).toMatchObject({ act: true, reply: true, proposed: [{ label: 'Apply the fix', rid: action.id, writes: true }] });
    const out = await call('sua-app-act', { id: `in:${thread}`, rid: action.id, do: 'run' });
    expect(out.structuredContent).toMatchObject({ view: 'acted', did: 'run', label: 'Apply the fix' });
    expect(batches.queuedActs().map((b) => b.payload)).toEqual([{ threadId: thread, responseId: action.id, do: 'run', state: 'queued' }]);
    // Nothing is changed here: the action is still proposed until the dashboard carries the press out.
    expect(JSON.parse(inbox.listResponses(thread).find((r) => r.id === action.id)!.metaJson!).status).toBe('proposed');
    // A press can't be undone, and isn't taken for something that can.
    expect((await call('sua-undo', { undoId: out.structuredContent!.batchId })).content[0]!.text).toContain("can't be undone here");
  });

  it("refuses a press on an action that's gone or no longer waiting, and when sua isn't running", async () => {
    const done = inbox.addResponse(thread, 'action', 'Ran it.', JSON.stringify({ kind: 'action', status: 'completed', agentId: 'agent-editor', ctaLabel: 'Apply the fix', inputs: {} }));
    expect((await call('sua-app-act', { id: `in:${thread}`, rid: done.id, do: 'run' })).content[0]!.text).toContain("no longer waiting (it's completed)");
    expect((await call('sua-app-act', { id: `in:${thread}`, rid: 'nope', do: 'skip' })).content[0]!.text).toBe('That action is gone.');
    const waiting = inbox.addResponse(thread, 'action', 'Apply the fix.', JSON.stringify({ kind: 'action', status: 'proposed', agentId: 'agent-editor', ctaLabel: 'Apply the fix', inputs: {} }));
    db.exec('DELETE FROM notebook_request_watch');
    expect((await call('sua-app-act', { id: `in:${thread}`, rid: waiting.id, do: 'run' })).content[0]!.text).toContain("sua isn't running");
    expect(batches.queuedActs()).toEqual([]);
  });
});
