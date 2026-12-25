import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { McpServer, InMemoryTransport } from '@modelcontextprotocol/server';
import { Client } from '@modelcontextprotocol/client';
import * as core from '@some-useful-agents/core';
import { itemIdFromLink, optionId, parseItemId } from './app-ids.js';
import { STALLED_MS, registerAppTools, waitStamp, waitingOf } from './app-tools.js';
// @ts-expect-error: a plain .mjs fixture script, no types.
import { writeSample } from '../scripts/mcp-sample-data.mjs';

type Text = { content: Array<{ type: string; text: string }>; structuredContent?: Record<string, unknown>; isError?: boolean };

// A shortlist stopped at a step for a choice (Try again or Move on), and
// another at a step no agent could do. From Claude both looked wrong: the
// first read "stuck (failed)", the second "researching". The reason and the
// buttons were only in the answer's inbox thread (ADR-0120).
describe('an answer waiting on a choice says so, and one option can be read (ADR-0120)', () => {
  let dir: string;
  let db: DatabaseSync;
  let client: Client;
  let notebooks: core.NotebookStore;
  let inbox: core.InboxStore;
  const call = async (name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as unknown as Text;
  const card = (nb: string, step: string, label: string, why: string, move = false) => JSON.stringify({ kind: 'action', status: 'proposed', agentId: 'notebook-step', effect: 'write', inputs: { NOTEBOOK: nb, STEP: step, WAS: 'stuck', ...(move ? { MOVE: '1' } : {}) }, rationale: why, ctaLabel: label });
  const withThread = (nbId: string) => {
    const t = inbox.add({ priority: 'medium', source: 'manual', title: 'Answer: jerseys', body: '(empty)' });
    notebooks.setConversation(nbId, t.id);
    return t.id;
  };

  beforeAll(async () => {
    dir = join(mkdtempSync(join(tmpdir(), 'sua-wait-')), 'data');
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

  it('a step that stopped short: waiting on you, with why, Try again and Move on, and the thread they are in', async () => {
    const nb = notebooks.create({ title: 'Vintage jerseys', statement: 'Find jerseys.', asked: 'find me jerseys' });
    notebooks.setSteps(nb.id, [{ id: 's1', title: 'Find 5 jerseys', kind: 'find', target: 5 }, { id: 's2', title: 'Check each one', kind: 'check' }, { id: 's3', title: 'Pick one', kind: 'decide' }]);
    notebooks.updateStep(nb.id, 's1', { status: 'done' });
    notebooks.updateStep(nb.id, 's2', { status: 'stuck', tries: 3, note: '0 of 5 checked', stalled: true, why: 'The shop refused to show its pages.' });
    const thread = withThread(nb.id);
    inbox.addResponse(thread, 'triage', '**Check each one** couldn\'t get any further.');
    inbox.addResponse(thread, 'action', 'Keep what it found', card(nb.id, 's2', 'Move on', 'Keep what Check each one found (0 of 5 checked) and go on to Pick one.', true));
    inbox.addResponse(thread, 'action', 'Run it again', card(nb.id, 's2', 'Try again', 'Run Check each one again with what\'s still missing.'));
    // Another notebook's card in the same thread isn't this one's choice.
    inbox.addResponse(thread, 'action', 'Other', card('another', 's1', 'Start', 'Start step 1.'));

    expect(core.answerStatus(notebooks.get(nb.id)!)).toBe('waiting on you');
    expect(waitStamp({ kind: 'answer', id: nb.id }, { notebooks, inbox })).toBeUndefined();
    const out = await call('sua-show', { id: `nb:${nb.id}`, wait: 30 });
    const said = out.content[0]!.text;
    expect(said).toMatch(/isn't written yet: waiting on the user \(it has not failed\)\. It stopped at step 2 of 3, "Check each one"\./);
    expect(said).toContain('The shop refused to show its pages.');
    expect(said).toContain('The choices: Move on (Keep what Check each one found (0 of 5 checked) and go on to Pick one.); Try again (');
    expect(said).toContain(`The choice is in thread in:${thread}: call sua-show in:${thread}`);
    expect(said).not.toMatch(/got stuck|Start \(Start step 1/);
    expect(said).toContain('Waiting on the user:');
    expect(out.structuredContent).toMatchObject({ status: 'waiting on you', waiting: { step: 'Check each one', thread: `in:${thread}`, options: [{ label: 'Move on' }, { label: 'Try again' }] } });
    // The thread it names shows the same two as actions to press.
    expect((await call('sua-show', { id: `in:${thread}` })).content[0]!.text).toContain('sua proposes 3 actions');
  });

  it('a next step no agent can do: waiting on you with the reason, not researching', async () => {
    const nb = notebooks.create({ title: 'Clock radios', statement: 'Find clock radios.', asked: 'find clock radios' });
    notebooks.setSteps(nb.id, [{ id: 's1', title: 'Find 5', kind: 'find', target: 5 }, { id: 's2', title: 'Find sold prices', kind: 'source' }, { id: 's3', title: 'Pick one', kind: 'decide' }]);
    notebooks.updateStep(nb.id, 's1', { status: 'done' });
    expect(core.answerStatus(notebooks.get(nb.id)!)).toBe('researching');
    notebooks.updateStep(nb.id, 's2', { blocked: 'This step needs an agent. Ask sua to pick or build one.' });
    expect(core.answerStatus(notebooks.get(nb.id)!)).toBe('waiting on you');
    const said = (await call('sua-show', { id: `nb:${nb.id}` })).content[0]!.text;
    expect(said).toContain('waiting on the user (it has not failed). It stopped at step 2 of 3, "Find sold prices". It can\'t start: This step needs an agent.');
    expect(said).toContain('They go on from the answer in sua');
    expect(said).toContain("2. Find sold prices: to do (can't start: This step needs an agent. Ask sua to pick or build one.)");
    // Once it starts, the reason is gone.
    expect(notebooks.updateStep(nb.id, 's2', { status: 'running' }).steps![1]!.blocked).toBeUndefined();
    expect(core.answerStatus(notebooks.get(nb.id)!)).toBe('researching');
  });

  it('nothing has run for a while between steps (an old answer, a refused press): it says it stopped, with what sua last said', async () => {
    const nb = notebooks.create({ title: 'Old jerseys', statement: 'Find jerseys.', asked: 'find jerseys' });
    notebooks.setSteps(nb.id, [{ id: 's1', title: 'Find 5', kind: 'find', target: 5 }, { id: 's2', title: 'Find sold prices', kind: 'source' }, { id: 's3', title: 'Pick one', kind: 'decide' }]);
    notebooks.updateStep(nb.id, 's1', { status: 'met', tries: 1 });
    const thread = withThread(nb.id);
    inbox.addResponse(thread, 'triage', "I couldn't go on to **Find sold prices**: This step needs an agent. Ask sua to pick or build one.");
    const now = notebooks.get(nb.id)!;
    // Just now: it may be about to go on, so it is followed.
    expect(waitingOf(now, inbox)).toBeUndefined();
    expect(waitStamp({ kind: 'answer', id: nb.id }, { notebooks, inbox })).toBeDefined();
    // Minutes later, still nothing running: stopped.
    const later = Date.parse(now.updatedAt) + STALLED_MS + 1000;
    expect(waitingOf(now, inbox, later)).toMatchObject({ step: { title: 'Find sold prices' }, reason: 'Nothing is running. sua said: "I couldn\'t go on to Find sold prices: This step needs an agent. Ask sua to pick or build one."', threadId: thread, options: [{ label: 'Next step' }] });
    expect(waitStamp({ kind: 'answer', id: nb.id }, { notebooks, inbox }, later)).toBeUndefined();
  });

  it('ended with nothing written is still failed, and a step of yours still waits on you', () => {
    const steps = (status: string) => [{ id: 's', title: 's', kind: 'find', status, tries: 1 }];
    expect(core.answerStatus({ status: 'stopped', steps: steps('stuck') } as never)).toBe('failed');
    expect(core.answerStatus({ steps: steps('done') } as never)).toBe('failed');
    expect(core.answerWaiting({ id: 'x', steps: steps('done') } as never)).toBeUndefined();
    const yours = core.answerWaiting({ id: 'x', steps: [{ id: 'a', title: 'Find', kind: 'find', status: 'done', tries: 1 }, { id: 'b', title: 'Pick one', kind: 'decide', status: 'todo', tries: 0 }] } as never);
    expect(yours).toMatchObject({ step: { title: 'Pick one' }, options: [] });
    // A met step with a Continue card left in its thread (steps that wait for a press): waiting, though no step says so.
    const met = { id: 'x', conversationId: 't', steps: [{ id: 'a', title: 'Find', kind: 'find', status: 'met', tries: 1 }, { id: 'b', title: 'Check', kind: 'check', status: 'todo', tries: 0 }] } as never;
    expect(core.answerWaiting(met)).toBeUndefined();
    expect(core.answerWaiting(met, [{ body: 'Start step 2', metaJson: card('x', 'a', 'Continue', 'Start step 2: Check.') }])).toMatchObject({ step: { title: 'Check' }, options: [{ label: 'Continue', what: 'Start step 2: Check.' }], threadId: 't' });
  });

  it('one option by its ID or its page link: facts with sources, checks, its own link', async () => {
    const nb = notebooks.create({ title: 'Split-flap clock radios', statement: 'Find one under $100.', asked: 'find a clock radio' });
    notebooks.setFields(nb.id, [{ key: 'asking_price', label: 'Asking price', type: 'money', role: 'price' }, { key: 'era', label: 'Era', type: 'text' }]);
    notebooks.setChecks(nb.id, ['Listing is still up', 'Seller says it works']);
    const { entry: e } = notebooks.upsertOption(nb.id, { title: 'GE 7-4305 clock radio', body: 'Woodgrain, lights work.', by: 'agent:notebook-finder', fingerprint: 'https://shop.example/item/1', data: { asking_price: { value: 38.33, source: 'https://shop.example/item/1' }, era: { value: 'late 1970s', estimate: true } } as never });
    notebooks.checkOption(nb.id, e.id, 'Seller says it works', true);
    const note = notebooks.addEntry(nb.id, { kind: 'note', title: 'Skipped the sold prices', by: 'sua' });
    const id = optionId(nb.id, e.id);
    expect(parseItemId(id)).toEqual({ kind: 'option', id: `${nb.id}/${e.id}` });

    const out = await call('sua-show', { id });
    const said = out.content[0]!.text;
    expect(said).toMatch(new RegExp(`^Option ${id} of nb:${nb.id}: in the running, 1 of 1\\. 2 facts, 1 of 2 checks passed\\.`));
    expect(said).toContain('> https://shop.example/item/1');
    expect(said).toMatch(/> Asking price: \$38\.33 \(from https:\/\/shop\.example\/item\/1\)/);
    expect(said).toContain('> Era: late 1970s (an estimate)');
    expect(said).toContain('> Seller says it works: passed');
    expect(said).toContain('> Listing is still up: not checked');
    expect(out.structuredContent).toMatchObject({ view: 'option', id, answer: `nb:${nb.id}`, link: `http://sua.test:3000/notebooks/${nb.id}/entries/${e.id}`, checks: [{ state: 'not checked' }, { state: 'passed' }] });

    // The same page, as the link in the browser's address bar.
    const byLink = await call('sua-show', { id: `http://sua.test:3000/notebooks/${nb.id}/entries/${e.id}` });
    expect(byLink.content[0]!.text).toBe(said);
    expect((await call('sua-show', { id: `http://sua.test:3000/notebooks/${nb.id}` })).content[0]!.text).toMatch(new RegExp(`^Answer nb:${nb.id}`));
    // The answer lists it with its ID, so it can be followed without a link.
    expect((await call('sua-show', { id: `nb:${nb.id}` })).content[0]!.text).toContain(`[${id}]`);
    // Another site's link isn't read as one of sua's; a note points back at its answer.
    const other = await call('sua-show', { id: `http://evil.example/notebooks/${nb.id}/entries/${e.id}` });
    expect(other.isError).toBe(true);
    expect((await call('sua-show', { id: optionId(nb.id, note.id) })).content[0]!.text).toContain(`That is a note in nb:${nb.id}, not an option.`);
    expect((await call('sua-show', { id: optionId(nb.id, 'nope') })).isError).toBe(true);
  });

  it('links: only sua\'s own address, and only pages it has an ID for', () => {
    const base = 'http://127.0.0.1:3000';
    expect(itemIdFromLink('http://127.0.0.1:3000/notebooks/a-b/entries/11302904-f564', base)).toBe('op:a-b/11302904-f564');
    expect(itemIdFromLink('http://localhost:3000/notebooks/a-b?tab=1#x', base)).toBe('nb:a-b');
    expect(itemIdFromLink('http://127.0.0.1:3000/inbox/t1', base)).toBe('in:t1');
    expect(itemIdFromLink('http://127.0.0.1:3001/notebooks/a-b', base)).toBeUndefined();
    expect(itemIdFromLink('https://127.0.0.1:3000/notebooks/a-b', base)).toBeUndefined();
    expect(itemIdFromLink('http://127.0.0.1:3000/agents/x', base)).toBeUndefined();
    expect(parseItemId('op:no-slash')).toBeUndefined();
  });
});
