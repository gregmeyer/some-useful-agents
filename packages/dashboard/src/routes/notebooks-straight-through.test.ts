import { describe, it, expect, afterEach } from 'vitest';
import request from 'supertest';
import { join } from 'node:path';
import { InboxStore } from '@some-useful-agents/core';
import { S, makeApp, COOKIE, PORT } from './notebooks.test-kit.js';

// Ask once, the answer arrives: a step that met its goal goes straight on to
// the next of sua's, with no Continue to press. You're asked only when it's
// stuck, needs something of yours, or the next step is yours.
describe('steps run straight through', () => {
  afterEach(() => { S.stepsReply = undefined; });

  const setup = async () => {
    const app = await makeApp({ straightThrough: true });
    const post = (path: string, body: Record<string, string> = {}) => request(app).post(path)
      .set('Host', `127.0.0.1:${PORT}`).set('Origin', `http://127.0.0.1:${PORT}`).set('Cookie', COOKIE).type('form').send(body);
    const counter = join(S.dir, 'n');
    // One new company a run…
    S.agentStore.createAgent({ id: 'finder', name: 'Finder', status: 'active', source: 'local', mcp: false, nodes: [{ id: 'n', type: 'shell', command: `n=$(cat ${counter} 2>/dev/null || echo 0); n=$((n+1)); echo $n > ${counter}; echo '<notebook>{"entries":[{"kind":"option","title":"Company '$n'"}]}</notebook>'` }] } as never, 'cli');
    // …and one that only ever finds the same company.
    S.agentStore.createAgent({ id: 'samey', name: 'Samey', status: 'active', source: 'local', mcp: false, nodes: [{ id: 'n', type: 'shell', command: `echo '<notebook>{"entries":[{"kind":"option","title":"Company 1"}]}</notebook>'` }] } as never, 'cli');
    const { NotebookStore } = await import('@some-useful-agents/core');
    const store = NotebookStore.fromHandle(S.runStore.databaseHandle());
    const inbox = InboxStore.fromHandle(S.runStore.databaseHandle());
    const quiet = async (id: string) => {
      // Settled: nothing running, and no hop to the next step about to start.
      for (let calm = 0, i = 0; i < 400 && calm < 4; i++) {
        await new Promise((r) => setTimeout(r, 25));
        const busy = (store.get(id)!.steps ?? []).some((x) => x.status === 'running') || S.ctx!.notebookPipelines?.has(id);
        calm = busy ? 0 : calm + 1;
      }
    };
    const cards = (id: string) => inbox.listResponses(store.get(id)!.conversationId!).filter((r) => r.role === 'action')
      .map((r) => JSON.parse(r.metaJson!) as { status: string; ctaLabel: string });
    return { post, store, inbox, quiet, cards };
  };

  it('goes on to the next step by itself, and stops at a step of yours', async () => {
    const { post, store, inbox, quiet, cards } = await setup();
    const nb = store.create({ title: 'Peers', pipeline: ['sched-agent'] });
    store.setSteps(nb.id, [
      { title: 'Find 2 companies', kind: 'find', agentId: 'finder', target: 2 },
      { title: 'Find 3 companies', kind: 'find', agentId: 'finder', target: 3 },
      { title: 'Pick the final set', kind: 'decide', target: 1 },
    ]);
    await post(`/notebooks/${nb.id}/run`);
    await quiet(nb.id);
    const steps = store.get(nb.id)!.steps!;
    expect(steps.map((x) => x.status)).toEqual(['done', 'met', 'todo']);
    const said = inbox.listResponses(store.get(nb.id)!.conversationId!);
    expect(said.some((r) => r.body.includes('Step 1 of 3 is done: **Find 2 companies** (2 of 2 found). Going on to **Find 3 companies**, with finder.'))).toBe(true);
    // No Continue was ever offered; the step of yours is its own button on the page.
    expect(cards(nb.id).filter((c) => c.ctaLabel === 'Continue')).toEqual([]);
  });

  it('stops when a step is stuck, and asks: Move on or Try again', async () => {
    const { post, store, quiet, cards } = await setup();
    const nb = store.create({ title: 'Peers', pipeline: ['sched-agent'] });
    store.setSteps(nb.id, [
      { title: 'Find 1 company', kind: 'find', agentId: 'samey', target: 1 },
      { title: 'Find 5 companies', kind: 'find', agentId: 'samey', target: 5 },
      { title: 'Pick the final set', kind: 'decide', target: 1 },
    ]);
    await post(`/notebooks/${nb.id}/run`);
    await quiet(nb.id);
    expect(store.get(nb.id)!.steps!.map((x) => x.status)).toEqual(['done', 'stuck', 'todo']);
    expect(cards(nb.id).filter((c) => c.status === 'proposed').map((c) => c.ctaLabel)).toEqual(['Move on', 'Try again']);
  });

  it('a next step that can\'t start says why, and leaves its Continue', async () => {
    const { post, store, inbox, quiet, cards } = await setup();
    const nb = store.create({ title: 'Peers', pipeline: ['sched-agent'] });
    store.setSteps(nb.id, [
      { title: 'Find 1 company', kind: 'find', agentId: 'finder', target: 1 },
      { title: 'Check them', kind: 'check' },
    ]);
    await post(`/notebooks/${nb.id}/run`);
    await quiet(nb.id);
    expect(store.get(nb.id)!.steps!.map((x) => x.status)).toEqual(['met', 'todo']);
    expect(inbox.listResponses(store.get(nb.id)!.conversationId!).some((r) => r.body.startsWith("I couldn't go on to **Check them**: The notebook has no checks yet."))).toBe(true);
    expect(cards(nb.id).filter((c) => c.status === 'proposed').map((c) => c.ctaLabel)).toEqual(['Continue']);
  });

  it('a new notebook starts on its own: the greeting says so, and there is no Start card', async () => {
    const { post, store, inbox, quiet, cards } = await setup();
    S.stepsReply = () => `<draft>${JSON.stringify({ title: 'x', statement: 'x', steps: [{ title: 'Find 2 roles', kind: 'find', agent: 'finder', target: 2 }, { title: 'Pick one', kind: 'decide', target: 1 }] })}</draft>`;
    await post('/notebooks', { title: 'Find a staff role', statement: 'Remote, product company' });
    for (let i = 0; i < 200 && !store.get('find-a-staff-role')?.conversationId; i++) await new Promise((r) => setTimeout(r, 25));
    await quiet('find-a-staff-role');
    const nb = store.get('find-a-staff-role')!;
    const said = inbox.listResponses(nb.conversationId!);
    expect(said[0].body).toContain("I've started on **Find 2 roles**. I'll go straight through and only stop if I get stuck or need you.");
    expect(said[0].body).not.toContain('Press **Start**');
    expect(cards(nb.id).filter((c) => c.ctaLabel === 'Start')).toEqual([]);
    expect(nb.steps!.map((x) => x.status)).toEqual(['met', 'todo']);
  });
});

// Every kind checks its sources (ADR-0082): the pages a step filed are traced
// on their own, in code, not only an answer's at its Check step.
describe('sources are traced after every step that files them', () => {
  const evidence = (n: number, option = true) => `<notebook>${JSON.stringify({ entries: [
    ...(option ? [{ kind: 'option', title: `Pair ${String(n)}` }] : []),
    { kind: 'evidence', title: `Review ${String(n)}`, body: `"the noise cancelling is the best we have tested" Review ${String(n)} (found by the Web search)`, source: `https://reviews.example/${String(n)}`, fingerprint: `https://reviews.example/${String(n)}` },
    { kind: 'evidence', title: `Forum ${String(n)}`, body: `"mine broke at the hinge after a month" Forum ${String(n)} (found by the Web search)`, source: `https://forum.example/missing-${String(n)}`, fingerprint: `https://forum.example/missing-${String(n)}` },
  ] })}</notebook>`;

  it('a shortlist with no check or write step: its find step\'s pages are traced', async () => {
    const app = await makeApp({ straightThrough: true, traceOnItsOwn: true });
    const { getContext } = await import('../context.js');
    const { NotebookStore } = await import('@some-useful-agents/core');
    const { tracingNow } = await import('../lib/notebook-trace-step.js');
    const ctx = getContext(app.locals);
    const read: string[] = [];
    ctx.notebookTrace = async (url: string) => { read.push(url); return url.includes('missing') ? 'missing' : 'found'; };
    const store = NotebookStore.fromHandle(S.runStore.databaseHandle());
    const nb = store.create({ title: 'Headphones', pipeline: ['sched-agent'] });
    store.setSteps(nb.id, [{ title: 'Find 1 pair', kind: 'find', agentId: 'notebook-finder', target: 1 }, { title: 'Pick one', kind: 'decide', target: 1 }]);
    S.finderReply = () => evidence(1);
    const { startNotebookStep } = await import('../lib/notebook-steps.js');
    expect(startNotebookStep(ctx, nb.id).started).toBe(true);
    for (let i = 0; i < 200 && (ctx.notebookPipelines?.has(nb.id) || store.get(nb.id)!.steps![0].status === 'running'); i++) await new Promise((r) => setTimeout(r, 25));
    await tracingNow(nb.id);
    expect(read.sort()).toEqual(['https://forum.example/missing-1', 'https://reviews.example/1']);
    const traced = Object.fromEntries(store.entries(nb.id, 1000).filter((e) => e.kind === 'evidence').map((e) => [e.title, e.trace?.status]));
    expect(traced).toEqual({ 'Review 1': 'found', 'Forum 1': 'missing' });
    S.finderReply = undefined;
    ctx.notebookTrace = undefined;
  });

  it('a Check step after it waits for that trace: no page is read twice', async () => {
    const app = await makeApp({ straightThrough: true, traceOnItsOwn: true });
    const { getContext } = await import('../context.js');
    const { NotebookStore } = await import('@some-useful-agents/core');
    const ctx = getContext(app.locals);
    const read: string[] = [];
    ctx.notebookTrace = async (url: string) => { read.push(url); await new Promise((r) => setTimeout(r, 30)); return 'found'; };
    const store = NotebookStore.fromHandle(S.runStore.databaseHandle());
    const nb = store.create({ title: 'Is a hot dog a sandwich' });
    store.setSteps(nb.id, [{ title: 'Find sources', kind: 'find', agentId: 'notebook-finder', target: 1 }, { title: 'Check the sources', kind: 'check' }, { title: 'Write the answer', kind: 'write', shape: 'answer' }]);
    S.finderReply = () => evidence(2, false);
    const { startNotebookStep } = await import('../lib/notebook-steps.js');
    expect(startNotebookStep(ctx, nb.id).started).toBe(true);
    for (let i = 0; i < 400 && store.get(nb.id)!.steps![1].status !== 'met' && store.get(nb.id)!.steps![1].status !== 'done'; i++) await new Promise((r) => setTimeout(r, 25));
    expect(store.get(nb.id)!.steps![1].status).toMatch(/met|done/);
    expect(read.sort()).toEqual(['https://forum.example/missing-2', 'https://reviews.example/2']);
    for (let i = 0; i < 200 && ctx.notebookPipelines?.has(nb.id); i++) await new Promise((r) => setTimeout(r, 25));
    S.finderReply = undefined;
    ctx.notebookTrace = undefined;
  });

  it('is off for an experiment\'s copy, and when there\'s nothing new to trace', async () => {
    const app = await makeApp({ traceOnItsOwn: true });
    const { getContext } = await import('../context.js');
    const { NotebookStore } = await import('@some-useful-agents/core');
    const { traceOnItsOwn, tracingNow } = await import('../lib/notebook-trace-step.js');
    const ctx = getContext(app.locals);
    const read: string[] = [];
    ctx.notebookTrace = async (url: string) => { read.push(url); return 'found'; };
    const store = NotebookStore.fromHandle(S.runStore.databaseHandle());
    const nb = store.create({ title: 'Nothing filed' });
    traceOnItsOwn(ctx, store, nb.id);
    expect(tracingNow(nb.id)).toBeUndefined();
    store.addEntry(nb.id, { kind: 'evidence', title: 'A page', body: '"a quote long enough to look for" A page', by: 'x', source: 'https://a.example/x' });
    traceOnItsOwn(ctx, store, nb.id);
    await tracingNow(nb.id);
    expect(read).toEqual(['https://a.example/x']);
    // Traced once: nothing new, nothing read again.
    traceOnItsOwn(ctx, store, nb.id);
    expect(tracingNow(nb.id)).toBeUndefined();
    ctx.notebookTrace = undefined;
  });
});

// A question asked in sua's bar: sua proposes `notebook-ask`, which runs on
// its own; the answer is drafted, made and started, and linked in the thread.
describe('a question asked in sua\'s bar starts the answer', () => {
  it('is a card that runs on its own and needs the question', async () => {
    const { parseProposedActions } = await import('./inbox-plan.js');
    const { accepted, rejected } = parseProposedActions([
      { type: 'notebook-ask', rationale: 'Find out about the headphones', inputs: { ASK: 'Best noise-cancelling headphones under $300 for flights', TITLE: 'Headphones for flights' } },
      { type: 'notebook-ask', inputs: { ASK: '  ' } },
    ], [], []);
    expect(accepted).toEqual([expect.objectContaining({ agentId: 'notebook-ask', ctaLabel: 'Find out', inputs: { ASK: 'Best noise-cancelling headphones under $300 for flights', TITLE: 'Headphones for flights' } })]);
    expect(rejected[0].reason).toMatch(/needs inputs.ASK/);
    const app = await makeApp({ straightThrough: true });
    const { getContext } = await import('../context.js');
    const { isAutoApproved } = await import('./inbox-engine.js');
    expect(isAutoApproved(getContext(app.locals), 'notebook-ask')).toBe(true);
  });

  it('carries what the conversation said: the drafter reads it, sua reads it first, cited pages wait as unchecked sources, and a need for it is dropped', async () => {
    const app = await makeApp({ straightThrough: false });
    const { getContext } = await import('../context.js');
    const { startAskedNotebook } = await import('../lib/notebook-request.js');
    const { writeBriefing } = await import('../lib/notebook-write.js');
    const { NotebookStore } = await import('@some-useful-agents/core');
    const ctx = getContext(app.locals);
    const inbox = InboxStore.fromHandle(S.runStore.databaseHandle());
    const thread = inbox.add({ priority: 'medium', source: 'manual', title: 'Rebrand', body: 'why and why now' })!;
    inbox.addResponse(thread.id, 'user', 'What "why" and "why now" should lead a rebrand of https://agents.example/?');
    inbox.addResponse(thread.id, 'triage', 'Why now: adoption rose from 27% to 40% in a year ([adoption source](https://research.example/state-of-ai)).');
    const drafted: Record<string, string>[] = [];
    const was = { drafter: ctx.notebookDrafterRun, reader: ctx.notebookGivenReaderRun };
    ctx.notebookDrafterRun = async (inputs) => { drafted.push(inputs); return `<draft>${JSON.stringify({
      title: 'Position the rebrand', statement: 'A sourced why and why now.', params: [], criteria: ['A lead line is recommended'], fields: [], checks: [], stages: [], pipeline: [],
      steps: [{ title: 'Find sources', kind: 'find', target: 5 }, { title: 'Check them', kind: 'check' }, { title: 'Write the answer', kind: 'write', shape: 'answer' }],
      needs: [{ label: 'Prior research from this thread', why: 'The answer builds on it.' }],
    })}</draft>`; };
    ctx.notebookGivenReaderRun = async () => `<read>${JSON.stringify({ summary: 'A conversation about a rebrand.', facts: [] })}</read>`;
    try {
      const out = await new Promise<{ notebook?: { id: string } } | { error: string }>((res) => startAskedNotebook(ctx, { ask: 'Make this a sourced answer', title: 'Position the rebrand', threadId: thread.id }, res));
      const id = (out as { notebook: { id: string } }).notebook.id;
      const store = NotebookStore.fromHandle(S.runStore.databaseHandle());
      expect(drafted[0].CONTEXT).toContain('sua (not checked): Why now: adoption rose from 27% to 40%');
      const nb = store.get(id)!;
      // No need for what it already has; what was said is given (wanted, not waited on).
      expect(nb.given!.map((g) => g.label)).toEqual(['what was said in the conversation it came from']);
      expect(nb.given![0]).toMatchObject({ state: 'given', optional: true });
      expect(nb.given![0].text).toContain('You: What "why" and "why now"');
      const carried = store.entries(id, 100).filter((e) => e.by === 'conversation');
      expect(carried).toHaveLength(1);
      expect(carried[0]).toMatchObject({ kind: 'evidence', fingerprint: 'https://research.example/state-of-ai', title: 'adoption source' });
      expect(carried[0].body).toMatch(/^From the conversation, not checked yet: Why now: adoption rose/);
      // Not checked yet: the answer can't cite it, so it doesn't write from it alone.
      const write = store.get(id)!.steps!.find((x) => x.kind === 'write')!;
      expect(await writeBriefing(ctx, store, id, write)).toEqual(['there is nothing to answer from yet: nothing found is in the running']);
      // Once its check finds the quote on the page, it counts.
      store.setEntryTrace(id, carried[0].id, 'found');
      const { hasSomethingToWriteFrom } = await import('../lib/notebook-steps.js');
      expect(hasSomethingToWriteFrom(store.get(id)!, store.entries(id, 100), write)).toBe(true);
    } finally { ctx.notebookDrafterRun = was.drafter; ctx.notebookGivenReaderRun = was.reader; }
  });

  it('reads the page the question names first: the drafter plans from it, sua reads it before any step, and steps are told a namesake is not it', async () => {
    const app = await makeApp({ straightThrough: false });
    const { getContext } = await import('../context.js');
    const { startAskedNotebook } = await import('../lib/notebook-request.js');
    const { notebookBrief } = await import('../lib/notebook-pipeline.js');
    const { NotebookStore } = await import('@some-useful-agents/core');
    const ctx = getContext(app.locals);
    const inbox = InboxStore.fromHandle(S.runStore.databaseHandle());
    const thread = inbox.add({ priority: 'medium', source: 'manual', title: 'Rebrand', body: 'why now' })!;
    inbox.addResponse(thread.id, 'user', 'What should lead a rebrand of https://rooms.example/ ?');
    inbox.addResponse(thread.id, 'triage', 'I would lead with oversight ([survey](https://survey.example/agents)).');
    const fetched: string[] = [];
    S.namedPage = (url) => { fetched.push(url); return { url, title: 'Rooms', content: 'Give your coding agents room to build. Direct the work, not the windows: your attention is the bottleneck.', method: 'browser', status: 200, truncated: false, error: null }; };
    const drafted: Record<string, string>[] = [];
    const was = { drafter: ctx.notebookDrafterRun, reader: ctx.notebookGivenReaderRun };
    ctx.notebookDrafterRun = async (inputs) => { drafted.push(inputs); return `<draft>${JSON.stringify({ title: 'Position the rebrand', statement: 'Why and why now.', params: [], criteria: ['A lead line'], fields: [], checks: [], stages: [], pipeline: [], steps: [{ title: 'Find sources', kind: 'find', target: 4 }, { title: 'Write the answer', kind: 'write', shape: 'answer' }] })}</draft>`; };
    ctx.notebookGivenReaderRun = async () => `<read>${JSON.stringify({ summary: 'Read.', facts: [] })}</read>`;
    try {
      const out = await new Promise<{ notebook?: { id: string } } | { error: string }>((res) => startAskedNotebook(ctx, { ask: 'Make this an answer', threadId: thread.id }, res));
      const id = (out as { notebook: { id: string } }).notebook.id;
      // Only the page you named, not the source sua cited.
      expect(fetched).toEqual(['https://rooms.example/']);
      expect(drafted[0].CONTEXT).toMatch(/^The page they named, https:\/\/rooms\.example\/, says .*\nGive your coding agents room to build/);
      const nb = NotebookStore.fromHandle(S.runStore.databaseHandle()).get(id)!;
      // A rebrand of a named page reads it first (ADR-0108): the three things a read judges by are asked, none needed.
      expect(nb.given!.map((g) => g.label)).toEqual(['the page you named, rooms.example', 'who the page is for', 'what the page must get a visitor to do', 'where its visitors come from', 'what was said in the conversation it came from']);
      expect(nb.given![0].text).toMatch(/^https:\/\/rooms\.example\/\nRooms\n\nGive your coding agents/);
      expect(notebookBrief(nb)).toContain("It's about what's at https://rooms.example/ (read above, in its own words): pages about something else with the same name don't count");
      // The page is one of its sources, its first sentence quoted so the check step can find it.
      const own = NotebookStore.fromHandle(S.runStore.databaseHandle()).entries(id, 100).find((e) => e.fingerprint === 'https://rooms.example/')!;
      expect(own).toMatchObject({ kind: 'evidence', by: 'you', title: 'Rooms' });
      expect(own.body).toMatch(/^"Give your coding agents room to build\." The page the question named/);
    } finally { ctx.notebookDrafterRun = was.drafter; ctx.notebookGivenReaderRun = was.reader; S.namedPage = undefined; }
  });

  it('with something to read first, its first step starts by itself once sua has read it (the greeting came while it was reading)', async () => {
    const app = await makeApp({ straightThrough: true });
    const { getContext } = await import('../context.js');
    const { startAskedNotebook } = await import('../lib/notebook-request.js');
    const { NotebookStore } = await import('@some-useful-agents/core');
    const ctx = getContext(app.locals);
    const inbox = InboxStore.fromHandle(S.runStore.databaseHandle());
    const thread = inbox.add({ priority: 'medium', source: 'manual', title: 'Headphones', body: 'headphones' })!;
    inbox.addResponse(thread.id, 'user', 'Best noise-cancelling headphones under $300 for flights?');
    inbox.addResponse(thread.id, 'triage', 'Two good ones are on [this list](https://reviews.example/headphones).');
    let letGo: () => void = () => undefined;
    const gate = new Promise<void>((r) => { letGo = r; });
    const was = ctx.notebookGivenReaderRun;
    ctx.notebookGivenReaderRun = async () => { await gate; return `<read>${JSON.stringify({ summary: 'A question about headphones.', facts: [{ label: 'Budget', value: 'under $300', quote: 'Best noise-cancelling headphones under $300 for flights?' }] })}</read>`; };
    S.finderReply = () => '<notebook>{"entries":[{"kind":"option","title":"Pair A"},{"kind":"option","title":"Pair B"},{"kind":"option","title":"Pair C"},{"kind":"option","title":"Pair D"},{"kind":"option","title":"Pair E"}]}</notebook>';
    try {
      const out = await new Promise<{ notebook?: { id: string } } | { error: string }>((res) => startAskedNotebook(ctx, { ask: 'Best noise-cancelling headphones under $300 for flights', threadId: thread.id }, res));
      const id = (out as { notebook: { id: string } }).notebook.id;
      const store = NotebookStore.fromHandle(S.runStore.databaseHandle());
      await new Promise((r) => setTimeout(r, 200));
      // Still reading: nothing has started.
      expect(store.get(id)!.steps![0].status).toBe('todo');
      letGo();
      for (let i = 0; i < 200 && store.get(id)!.steps![0].status === 'todo'; i++) await new Promise((r) => setTimeout(r, 25));
      expect(store.get(id)!.steps![0].status).not.toBe('todo');
    } finally { ctx.notebookGivenReaderRun = was; S.finderReply = undefined; }
  });

  it('drafts it, makes it, starts it, and links it in the conversation it was asked in', async () => {
    const app = await makeApp({ straightThrough: true });
    const { getContext } = await import('../context.js');
    const { startAskedNotebook } = await import('../lib/notebook-request.js');
    const { NotebookStore } = await import('@some-useful-agents/core');
    const ctx = getContext(app.locals);
    const inbox = InboxStore.fromHandle(S.runStore.databaseHandle());
    const thread = inbox.add({ priority: 'medium', source: 'manual', title: 'Headphones', body: 'Best noise-cancelling headphones under $300 for flights' })!;
    S.finderReply = () => '<notebook>{"entries":[{"kind":"option","title":"Pair A"},{"kind":"option","title":"Pair B"},{"kind":"option","title":"Pair C"},{"kind":"option","title":"Pair D"},{"kind":"option","title":"Pair E"}]}</notebook>';
    const out = await new Promise<{ notebook?: { id: string } } | { error: string }>((res) => startAskedNotebook(ctx, { ask: 'Best noise-cancelling headphones under $300 for flights', title: 'Headphones for flights', threadId: thread.id }, res));
    expect('notebook' in out).toBe(true);
    const id = (out as { notebook: { id: string } }).notebook.id;
    const store = NotebookStore.fromHandle(S.runStore.databaseHandle());
    expect(store.get(id)).toMatchObject({ title: 'Headphones for flights', asked: 'Best noise-cancelling headphones under $300 for flights' });
    const said = inbox.listResponses(thread.id).map((r) => r.body);
    expect(said.at(-1)).toBe(`It's under way: [Headphones for flights](/notebooks/${id}). I'm starting with **Find 5 pairs**, and I'll say here when it's done.`);
    // Its own greeting started the first step: no Start card.
    for (let i = 0; i < 200 && store.get(id)!.steps?.[0]?.status !== 'met'; i++) await new Promise((r) => setTimeout(r, 25));
    expect(store.get(id)!.steps![0].status).not.toBe('todo');
    S.finderReply = undefined;
  });
});
