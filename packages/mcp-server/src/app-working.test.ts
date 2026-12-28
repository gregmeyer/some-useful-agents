import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { McpServer, InMemoryTransport } from '@modelcontextprotocol/server';
import { Client } from '@modelcontextprotocol/client';
import * as core from '@some-useful-agents/core';
import { registerAppTools } from './app-tools.js';
// @ts-expect-error: a plain .mjs fixture script, no types.
import { writeSample } from '../scripts/mcp-sample-data.mjs';

type Text = { content: Array<{ type: string; text: string }>; structuredContent?: Record<string, unknown>; isError?: boolean };

// Claude follows an answer being made by calling sua-show again and again.
// With nothing new, it got the whole view each time and retold it; nothing
// said how long it had been or how long was left (ADR-0121).
describe('a follow-up with no news says "still working", with the time (ADR-0121)', () => {
  let dir: string;
  let db: DatabaseSync;
  let client: Client;
  let notebooks: core.NotebookStore;
  let inbox: core.InboxStore;
  const call = async (name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as unknown as Text;
  /** A look that waited for news first, as Claude follows an answer (the wait cut short for the test). */
  const follow = (id: string, more: Record<string, unknown> = {}) => call('sua-show', { id, wait: 0.05, ...more });
  const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  const running = (title: string) => {
    const nb = notebooks.create({ title, statement: 'Find radios.', asked: 'find me a radio' });
    notebooks.setSteps(nb.id, [{ id: 's1', title: 'Find 5 radios', kind: 'find', target: 5 }, { id: 's2', title: 'Check each one', kind: 'check' }, { id: 's3', title: 'Write it up', kind: 'write', shape: 'answer' }, { id: 's4', title: 'Pick one', kind: 'decide' }]);
    notebooks.finishPass(notebooks.startPass(nb.id, 'pipeline', ago(5), { stepId: 's1' }), '5 found', ago(2));
    notebooks.updateStep(nb.id, 's1', { status: 'done' });
    notebooks.startPass(nb.id, 'pipeline', ago(2), { stepId: 's2' });
    notebooks.updateStep(nb.id, 's2', { status: 'running' });
    return nb;
  };

  beforeAll(async () => {
    dir = join(mkdtempSync(join(tmpdir(), 'sua-working-')), 'data');
    await writeSample(dir, core);
    db = new DatabaseSync(join(dir, 'runs.db'));
    notebooks = core.NotebookStore.fromHandle(db);
    inbox = core.InboxStore.fromHandle(db);
    const server = new McpServer({ name: 'test', version: '0' });
    registerAppTools(server, { notebooks, inbox, dashboardUrl: 'http://sua.test:3000/' });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    client = new Client({ name: 't', version: '0' });
    await client.connect(b);
  });
  afterAll(async () => { await client.close(); db.close(); rmSync(join(dir, '..'), { recursive: true, force: true }); });

  it('the first look is the whole view with the time; the same again is one short reply', async () => {
    const nb = running('Clock radios');
    const first = await follow(`nb:${nb.id}`);
    expect(first.structuredContent).toMatchObject({ view: 'answer', status: 'researching', progress: { done: 1, total: 4 } });
    expect(first.content[0]!.text).toContain('Steps:');
    expect(first.content[0]!.text).toMatch(/5m \d+s so far|5m so far/);
    expect((first.structuredContent!.progress as { startedAt: string; left: { highMs: number } }).left.highMs).toBeGreaterThan(0);

    const again = await follow(`nb:${nb.id}`);
    const said = again.content[0]!.text;
    expect(said).toMatch(/^Answer nb:\S+ is still being researched: nothing new since the last look\. Step 2 of 4, "Check each one", running 2m( \d+s)? \(steps like it take about /);
    expect(said).toMatch(/so far; .* left \(an estimate from past answers here\)\./);
    expect(said).toContain('don\'t repeat what you already told them');
    expect(said).not.toContain('Steps:');
    expect(again.structuredContent).toMatchObject({
      view: 'working', status: 'researching',
      steps: [{ title: 'Find 5 radios', state: 'done' }, { title: 'Check each one', state: 'running' }, { title: 'Write it up', state: 'todo' }, { title: 'Pick one', state: 'yours' }],
      timing: { step: 2 },
    });
    // A look without wait is a read, not a follow-up: the whole view.
    expect((await call('sua-show', { id: `nb:${nb.id}` })).structuredContent).toMatchObject({ view: 'answer' });
    // Something more found, mid-step: the whole view again, with it.
    notebooks.upsertOption(nb.id, { title: 'GE 7-4305', body: 'Woodgrain.', by: 'agent:notebook-finder', fingerprint: 'https://shop.example/item/1' });
    const found = await follow(`nb:${nb.id}`);
    expect(found.structuredContent).toMatchObject({ view: 'answer' });
    expect(found.content[0]!.text).toContain('GE 7-4305');
    expect((await follow(`nb:${nb.id}`)).structuredContent).toMatchObject({ view: 'working' });
    // The whole of it when asked for, even with nothing new.
    expect((await follow(`nb:${nb.id}`, { full: true })).structuredContent).toMatchObject({ view: 'answer', full: true });
  });

  it('news brings the whole view back, then it is short again', async () => {
    const nb = running('Flip clocks');
    await follow(`nb:${nb.id}`);
    expect((await follow(`nb:${nb.id}`)).structuredContent).toMatchObject({ view: 'working' });
    notebooks.updateStep(nb.id, 's2', { status: 'done', note: '5 of 5 checked' });
    notebooks.updateStep(nb.id, 's3', { status: 'running' });
    const news = await follow(`nb:${nb.id}`);
    expect(news.structuredContent).toMatchObject({ view: 'answer', progress: { done: 2 } });
    expect(news.content[0]!.text).toContain('5 of 5 checked');
    expect((await follow(`nb:${nb.id}`)).structuredContent).toMatchObject({ view: 'working', timing: { step: 3 } });
  });

  it('an answer waiting on the user is never cut short', async () => {
    const nb = running('Tube radios');
    await follow(`nb:${nb.id}`);
    notebooks.updateStep(nb.id, 's2', { status: 'stuck', tries: 3, why: 'The shop refused to show its pages.' });
    for (let i = 0; i < 2; i++) {
      const out = await follow(`nb:${nb.id}`);
      expect(out.structuredContent).toMatchObject({ view: 'answer', status: 'waiting on you' });
      expect(out.content[0]!.text).toContain('The shop refused to show its pages.');
    }
  });

  it('past steps on this machine set what a step usually takes', () => {
    const times = notebooks.stepRunTimes();
    // The three answers above: each a finished find step of about three minutes.
    const finds = times.filter((t) => t.kind === 'find');
    expect(finds.length).toBeGreaterThanOrEqual(3);
    for (const f of finds.slice(0, 3)) expect(Math.round(f.ms / 60_000)).toBe(3);
  });
});
