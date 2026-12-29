import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { Client } from '@modelcontextprotocol/client';
import * as core from '@some-useful-agents/core';
import { createAppServer } from './stdio.js';
import { APP_INSTRUCTIONS } from './app-ids.js';
import { STALLED_MS, refreshUnderWay, waitStamp } from './app-tools.js';
// @ts-expect-error: a plain .mjs fixture script, no types.
import { writeSample } from '../scripts/mcp-sample-data.mjs';

type Out = { content: Array<{ type: string; text: string }>; structuredContent?: Record<string, any>; isError?: boolean };

// "Refresh my briefing on …" had no tool: Claude started a second answer with
// sua-ask and anyway: true, and nothing said what had changed (ADR-0123).
describe('sua-refresh: an answer brought up to date in place (ADR-0123)', () => {
  let dir: string;
  let db: DatabaseSync;
  let notebooks: core.NotebookStore;
  let inbox: core.InboxStore;
  let requests: core.NotebookRequestStore;
  let client: Client;
  const call = async (name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as unknown as Out;
  const briefing = () => {
    const nb = notebooks.create({ title: 'Briefing: Dana Reyes', statement: 'Brief me on Dana Reyes.', asked: 'Brief me on Dana Reyes of Northwind Ops' });
    notebooks.setSteps(nb.id, [{ id: 'find', title: 'Find 3 sources', kind: 'find', target: 3 }, { id: 'write', title: 'Write the talking points', kind: 'write' }]);
    notebooks.updateStep(nb.id, 'find', { status: 'done', tries: 1 });
    notebooks.updateStep(nb.id, 'write', { status: 'met', tries: 1 });
    notebooks.setBriefing(nb.id, { points: [{ text: 'Ask about Northwind.', why: 'It is her company.', ask: 'How is it going?', from: [] }], questions: [], watch: [], at: '2026-12-20T10:00:00.000Z', by: 'agent:notebook-writer' });
    return notebooks.get(nb.id)!;
  };

  beforeEach(async () => {
    dir = join(mkdtempSync(join(tmpdir(), 'sua-refresh-')), 'data');
    await writeSample(dir, core);
    db = new DatabaseSync(join(dir, 'runs.db'));
    notebooks = core.NotebookStore.fromHandle(db);
    inbox = core.InboxStore.fromHandle(db);
    requests = new core.NotebookRequestStore(db);
    const server = createAppServer({ notebooks, inbox, batches: core.McpBatchStore.fromHandle(db), requests });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    client = new Client({ name: 't', version: '0' });
    await client.connect(b);
  });
  afterEach(async () => { await client.close(); db.close(); rmSync(join(dir, '..'), { recursive: true, force: true }); });

  it('queues a refresh of that answer and returns at once with an rq: ID; the same again is the one under way', async () => {
    const nb = briefing();
    requests.beat();
    const out = await call('sua-refresh', { id: `nb:${nb.id}` });
    expect(out.isError).toBeFalsy();
    expect(out.content[0]!.text).toMatch(new RegExp(`^Refreshing nb:${nb.id}: rq:\\S+\\. sua starts it within seconds\\. It is the same answer, updated in place; it can't be undone\\. Follow it now: call sua-show rq:\\S+ with wait: 45`));
    const queued = requests.queued();
    expect(queued).toHaveLength(1);
    expect(queued[0]!.input).toMatchObject({ refresh: nb.id, origin: 'mcp', key: core.refreshKey(nb.id) });
    // It is not an answer being made: sua-find doesn't list it as one.
    expect(requests.pendingAsks()).toHaveLength(0);
    const again = await call('sua-refresh', { id: `nb:${nb.id}` });
    expect(again.content[0]!.text).toMatch(/^Already refreshing: rq:/);
    expect(requests.queued()).toHaveLength(1);
    expect(again.structuredContent!.id).toBe(out.structuredContent!.id);
    // While it waits, sua-show on its ID says what it is waiting for, by the answer's ID.
    expect((await call('sua-show', { id: String(out.structuredContent!.id) })).content[0]!.text).toContain(`Waiting for sua to start refreshing nb:${nb.id}`);
  });

  it('refuses what can\'t be refreshed, starting nothing: not an answer, gone, archived, not written, already running', async () => {
    const nb = briefing();
    for (const [id, why] of [['in:abc', /isn't an answer's ID/], ['nb:no-such', /No answer nb:no-such/]] as const) {
      const out = await call('sua-refresh', { id });
      expect(out.isError).toBe(true);
      expect(out.content[0]!.text).toMatch(why);
    }
    notebooks.updateStep(nb.id, 'find', { status: 'running' });
    expect((await call('sua-refresh', { id: `nb:${nb.id}` })).content[0]!.text).toMatch(/is being researched now/);
    const raw = notebooks.create({ title: 'Not written', statement: 'x' });
    notebooks.setSteps(raw.id, [{ id: 'find', title: 'Find', kind: 'find' }]);
    expect((await call('sua-refresh', { id: `nb:${raw.id}` })).content[0]!.text).toMatch(/isn't written yet \(not started\), so there is nothing to refresh/);
    notebooks.archive(raw.id);
    expect((await call('sua-refresh', { id: `nb:${raw.id}` })).content[0]!.text).toMatch(/is archived/);
    expect(requests.queued()).toHaveLength(0);
  });

  it('a refresh that could not start says the answer is as it was; once it runs, sua-show on its ID is the answer itself', async () => {
    const nb = briefing();
    const out = await call('sua-refresh', { id: `nb:${nb.id}` });
    const rq = String(out.structuredContent!.id);
    requests.claim(rq.slice(3));
    requests.update(rq.slice(3), { phase: 'failed', detail: 'The answer wasn’t refreshed.', error: 'It’s already running.', notebookId: nb.id });
    expect((await call('sua-show', { id: rq })).content[0]!.text).toContain(`nb:${nb.id} wasn't refreshed: It’s already running. It is as it was.`);
    // A failed one doesn't block the next.
    const next = await call('sua-refresh', { id: `nb:${nb.id}` });
    expect(next.content[0]!.text).toMatch(/^Refreshing nb:/);
    const rq2 = String(next.structuredContent!.id);
    requests.claim(rq2.slice(3));
    requests.update(rq2.slice(3), { phase: 'ready', detail: 'Refreshing "Briefing: Dana Reyes": Find 3 sources, then Write the talking points.', notebookId: nb.id });
    const shown = await call('sua-show', { id: rq2, wait: 0.05 });
    expect(shown.structuredContent).toMatchObject({ view: 'answer', id: `nb:${nb.id}` });
  });

  it('a refresh under way keeps being followed though the answer reads as written; it ends when sua says what changed', async () => {
    const nb = briefing();
    const t = inbox.add({ priority: 'medium', source: 'manual', title: 'Answer: Briefing', body: '(empty)' });
    notebooks.setConversation(nb.id, t.id);
    requests.beat();
    const rq = String((await call('sua-refresh', { id: `nb:${nb.id}` })).structuredContent!.id);
    // Queued: not under way yet.
    expect(refreshUnderWay(notebooks.get(nb.id)!, { notebooks, requests, inbox })).toBeUndefined();
    requests.claim(rq.slice(3));
    requests.update(rq.slice(3), { phase: 'ready', detail: 'Refreshing "Briefing: Dana Reyes": Find 3 sources, then Write the talking points.', notebookId: nb.id });
    const pass = notebooks.startPass(nb.id, 'pipeline', undefined, { stepId: 'find' });
    const going = refreshUnderWay(notebooks.get(nb.id)!, { notebooks, requests, inbox });
    expect(going).toMatchObject({ running: true, done: 0 });
    expect(waitStamp({ kind: 'answer', id: nb.id }, { notebooks, requests, inbox })).toBe(`nb:${nb.id}:refresh:0:r`);

    const first = await call('sua-show', { id: rq, wait: 0.05 });
    expect(first.structuredContent).toMatchObject({ view: 'answer', id: `nb:${nb.id}` });
    expect(first.content[0]!.text).toMatch(new RegExp(`^${rq} is the refresh of nb:${nb.id}\\. It is being refreshed in place \\(a step is running; 0 done so far, \\d+s in\\)\\. What's below is from before the refresh\\. Call sua-show nb:${nb.id} again with wait: 45`));
    // Nothing new at the next look: the short reply, not the answer again.
    const again = await call('sua-show', { id: `nb:${nb.id}`, wait: 0.05 });
    expect(again.structuredContent).toMatchObject({ view: 'working' });
    expect(again.content[0]!.text).toContain('is still being refreshed: nothing new since the last look.');
    // Counted from when the refresh began, not from the answer's first run.
    expect(again.content[0]!.text).toMatch(/nothing new since the last look\. \d+s so far; 0 of its steps done again\./);
    // A step finished: news.
    notebooks.finishPass(pass, '2 new');
    expect(waitStamp({ kind: 'answer', id: nb.id }, { notebooks, requests, inbox })).toBe(`nb:${nb.id}:refresh:1:`);
    expect((await call('sua-show', { id: `nb:${nb.id}`, wait: 0.05 })).structuredContent).toMatchObject({ view: 'answer' });

    // sua says what changed: over, and the answer says so.
    inbox.addResponse(t.id, 'triage', 'Updated **Briefing: Dana Reyes** (Find 3 sources, then Write the talking points).\n\nWhat’s new since Dec 20: 2 new sources.');
    expect(refreshUnderWay(notebooks.get(nb.id)!, { notebooks, requests, inbox })).toBeUndefined();
    expect(waitStamp({ kind: 'answer', id: nb.id }, { notebooks, requests, inbox })).toBeUndefined();
    const done = (await call('sua-show', { id: `nb:${nb.id}`, wait: 0.05 })).content[0]!.text;
    expect(done).not.toContain('being refreshed');
    expect(done).toContain('> What’s new since Dec 20: 2 new sources.');
    // One that stopped with nothing said: not followed for ever.
    const later = Date.now() + STALLED_MS + 60_000;
    const stuck = briefing();
    const r2 = requests.create({ refresh: stuck.id, origin: 'mcp', key: core.refreshKey(stuck.id) });
    requests.claim(r2.id);
    requests.update(r2.id, { phase: 'ready', detail: 'Refreshing.', notebookId: stuck.id });
    expect(refreshUnderWay(notebooks.get(stuck.id)!, { notebooks, requests, inbox })).toBeDefined();
    expect(refreshUnderWay(notebooks.get(stuck.id)!, { notebooks, requests, inbox }, later)).toBeUndefined();
  });

  it('sua-find shows when each written answer was last completed; one not written has no time', async () => {
    const nb = briefing();
    const raw = notebooks.create({ title: 'Briefing: Sam Ortiz', statement: 'Brief me on Sam Ortiz.', asked: 'Brief me on Sam Ortiz' });
    notebooks.setSteps(raw.id, [{ id: 'find', title: 'Find', kind: 'find' }]);
    const out = await call('sua-find', { kind: 'answers', q: 'Dana Reyes' });
    const rows = out.structuredContent!.items as Array<{ id: string; line: string; completed?: string }>;
    const done = rows.find((r) => r.id === `nb:${nb.id}`)!;
    // The latest of its steps ending and its write-up, with this computer's offset.
    expect(done.completed).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
    expect(done.line).toMatch(/ · completed [A-Z][a-z]{2} \d{1,2}$/);
    expect(out.content[0]!.text).toContain(done.completed!);
    const open = ((await call('sua-find', { kind: 'answers', q: 'Sam Ortiz' })).structuredContent!.items as Array<{ id: string; line: string; completed?: string }>).find((r) => r.id === `nb:${raw.id}`)!;
    expect(open.completed).toBeUndefined();
    expect(open.line).not.toContain('completed');
    // Written again later: the time moves.
    notebooks.setBriefing(nb.id, { points: [{ text: 'Ask about Northwind.', why: 'It is her company.', ask: 'How is it going?', from: [] }], questions: [], watch: [], at: new Date(Date.now() + 3_600_000).toISOString(), by: 'agent:notebook-writer' });
    const later = ((await call('sua-find', { kind: 'answers', q: 'Dana' })).structuredContent!.items as Array<{ id: string; completed?: string }>).find((r) => r.id === `nb:${nb.id}`)!;
    expect(Date.parse(later.completed!)).toBeGreaterThan(Date.parse(done.completed!));
  });

  it('after a refresh, sua-show gives the facts it changed as data: old and new values, rewordings apart from real changes', async () => {
    const nb = briefing();
    const SITE = 'https://www.danareyes.example/about/';
    notebooks.setAbout(nb.id, 'person', { name: 'Dana Reyes', facts: [{ key: 'role', label: 'Role', value: 'Founder', source: SITE }] }, '2026-12-20T10:00:00.000Z');
    notebooks.setAbout(nb.id, 'company', { name: 'Northwind Ops', facts: [{ key: 'size', label: 'Size', value: '4', source: SITE }, { key: 'stage', label: 'Stage', value: 'Seed stage; its listed round is a seed round.', source: SITE }] }, '2026-12-20T10:00:00.000Z');
    // Never refreshed: no changes to report.
    expect((await call('sua-show', { id: `nb:${nb.id}` })).structuredContent).not.toHaveProperty('refresh');
    requests.beat();
    const rq = String((await call('sua-refresh', { id: `nb:${nb.id}` })).structuredContent!.id);
    requests.claim(rq.slice(3));
    requests.update(rq.slice(3), { phase: 'ready', detail: 'Refreshing.', notebookId: nb.id });
    // What the refresh learned.
    notebooks.setAbout(nb.id, 'company', { name: 'Northwind Ops', facts: [{ key: 'size', label: 'Size', value: '9', source: SITE }, { key: 'stage', label: 'Stage', value: 'Private; seed stage, with one funding round listed.', source: SITE }, { key: 'headquarters', label: 'Headquarters', value: 'Seattle, United States', source: 'https://tradewire.example/northwind' }] });
    // While it is still under way they are held back: the facts are still moving.
    expect((await call('sua-show', { id: `nb:${nb.id}` })).structuredContent).not.toHaveProperty('refresh');
    // sua says it is done.
    const t = inbox.add({ priority: 'medium', source: 'manual', title: 'Answer: Briefing', body: '(empty)' });
    notebooks.setConversation(nb.id, t.id);
    inbox.addResponse(t.id, 'triage', 'Updated **Briefing: Dana Reyes** (Find 3 sources, then Write the talking points).');
    const done = await call('sua-show', { id: `nb:${nb.id}` });
    const refresh = done.structuredContent!.refresh as { since: string; facts: Array<{ change: string; key: string; old?: string; new: string; about: string }>; other_companies_added: string[] };
    expect(refresh.facts.map((f) => [f.change, f.about, f.key])).toEqual([['changed', 'company', 'size'], ['new', 'company', 'headquarters'], ['reworded', 'company', 'stage']]);
    expect(refresh.facts[0]).toMatchObject({ old: '4 employees', new: '9 employees' });
    const said = done.content[0]!.text;
    expect(said).toContain('Facts its last refresh changed (1 changed, 1 new, 1 only reworded; the same as data in structuredContent.refresh):');
    expect(said).toContain('> Changed: their company\'s Size, "4 employees" → "9 employees"');
    expect(said).toContain('> Reworded (says the same): their company\'s Stage,');
    // The handoff packet carries the same.
    const packet = (await call('sua-show', { id: `nb:${nb.id}`, format: 'handoff' })).structuredContent!.packet as core.PersonBriefingPacket;
    expect(packet.changes_since_refresh!.facts.map((f) => f.change)).toEqual(['changed', 'new', 'reworded']);
  });

  it('sua-show says what the last refresh changed, from what sua said in the answer\'s conversation', async () => {
    const nb = briefing();
    const t = inbox.add({ priority: 'medium', source: 'manual', title: 'Answer: Briefing', body: '(empty)' });
    notebooks.setConversation(nb.id, t.id);
    inbox.addResponse(t.id, 'triage', 'Updated **Briefing: Dana Reyes** (Find 3 sources, then Write the talking points).\n\nWhat’s new since Dec 20: 2 new sources; the talking points were rewritten.\n\n- 2 new options in the notebook');
    const said = (await call('sua-show', { id: `nb:${nb.id}` })).content[0]!.text;
    expect(said).toMatch(/Changed in the last refresh \([A-Z][a-z]{2} \d+; tell the user this when they asked for a refresh\):/);
    expect(said).toContain('> What’s new since Dec 20: 2 new sources; the talking points were rewritten.');
    // Said before the talking points, so it is what Claude leads with.
    expect(said.indexOf('Changed in the last refresh')).toBeLessThan(said.indexOf('Talking points:'));
  });

  it('an answer that already covers a question offers the refresh; the server says which tool a refresh is', async () => {
    const nb = briefing();
    const out = await call('sua-ask', { question: 'Brief me on Dana Reyes of Northwind Ops' });
    if (/Nothing started/.test(out.content[0]!.text)) {
      expect(out.content[0]!.text).toContain('call sua-refresh with its ID');
      expect(out.content[0]!.text).toContain(`nb:${nb.id}`);
    }
    expect(APP_INSTRUCTIONS).toContain('call sua-refresh with its ID');
  });
});
