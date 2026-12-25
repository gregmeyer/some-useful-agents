import { describe, it, expect, afterEach } from 'vitest';
import { InboxStore, answerStatus, answerWaiting } from '@some-useful-agents/core';
import { S, makeApp } from './notebooks.test-kit.js';

// A shortlist made from Claude had a look-up step no agent could do. It sat
// at "to do" while Claude was told "researching"; pressing Next step in sua
// answered "This step needs an agent. Ask sua to pick or build one." and
// stayed put (ADR-0120).
describe('a step that cannot start: said before the run, skipped or waited on, never silent', () => {
  afterEach(() => { S.finderReply = undefined; });

  const setup = async (straightThrough = true) => {
    const app = await makeApp({ straightThrough });
    const { NotebookStore } = await import('@some-useful-agents/core');
    const { getContext } = await import('../context.js');
    const steps = await import('../lib/notebook-steps.js');
    const ctx = getContext(app.locals);
    const store = NotebookStore.fromHandle(S.runStore.databaseHandle());
    const inbox = InboxStore.fromHandle(S.runStore.databaseHandle());
    const settle = async (id: string) => {
      for (let calm = 0, i = 0; i < 400 && calm < 4; i++) {
        await new Promise((r) => setTimeout(r, 25));
        const busy = (store.get(id)!.steps ?? []).some((x) => x.status === 'running') || ctx.notebookPipelines?.has(id);
        calm = busy ? 0 : calm + 1;
      }
    };
    const thread = (id: string) => inbox.listResponses(store.get(id)!.conversationId ?? '');
    return { ctx, store, settle, thread, steps };
  };
  const found = (...names: string[]) => `<notebook>${JSON.stringify({ entries: names.map((n) => ({ kind: 'option', title: `Jersey ${n}`, fingerprint: `https://shop${n}.example/item`, data: {} })) })}</notebook>`;

  it('a look-up with no agent, before a step of yours: said before the first step, skipped with a note, and the answer waits on you', async () => {
    const { store, settle, thread, steps, ctx } = await setup();
    const nb = store.create({ title: 'Vintage jerseys', statement: 'Find jerseys.' });
    store.setSteps(nb.id, [{ title: 'Find 2 jerseys', kind: 'find', target: 2 }, { title: 'Find recent sold prices', kind: 'source', facts: ['sold'] }, { title: 'Pick one', kind: 'decide' }]);
    S.finderReply = () => found('A', 'B');
    expect(steps.stepsThatCantStart(ctx, store.get(nb.id)!)).toMatchObject([{ step: { title: 'Find recent sold prices' }, reason: 'This step needs an agent. Ask sua to pick or build one.', skipped: true }]);
    expect(steps.startNotebookStep(ctx, nb.id).started).toBe(true);
    // Said at the start, not when the run reaches it.
    expect(thread(nb.id).map((r) => r.body).join('\n')).toMatch(/Before I start: step 2, \*\*Find recent sold prices\*\*, can't run \(This step needs an agent\. Ask sua to pick or build one\)\. I'll skip it when I get there/);
    await settle(nb.id);
    const [find, source, pick] = store.get(nb.id)!.steps!;
    expect(find.status).toBe('done');
    expect(source).toMatchObject({ status: 'done', movedOn: true, note: 'skipped: it couldn’t start' });
    expect(pick.status).toBe('todo');
    expect(store.entries(nb.id, 100).some((e) => e.kind === 'note' && e.title.startsWith('Not done: Find recent sold prices'))).toBe(true);
    expect(thread(nb.id).map((r) => r.body).join('\n')).toContain('Nothing in the answer comes from it; a note on its page says so. Next is yours: **Pick one**.');
    expect(answerStatus(store.get(nb.id)!)).toBe('waiting on you');
  });

  it('a step that cannot be skipped (its agent is not installed): marked from the start, and the answer waits on you with the reason', async () => {
    const { store, settle, thread, steps, ctx } = await setup();
    const nb = store.create({ title: 'Vintage jerseys', statement: 'Find jerseys.' });
    store.setSteps(nb.id, [{ title: 'Find 2 jerseys', kind: 'find', target: 2 }, { title: 'Write it up', kind: 'write', shape: 'writeup', agentId: 'no-such-writer' }]);
    S.finderReply = () => found('A', 'B');
    expect(steps.startNotebookStep(ctx, nb.id).started).toBe(true);
    expect(store.get(nb.id)!.steps![1]).toMatchObject({ status: 'todo', blocked: "Its agent, no-such-writer, isn't installed." });
    expect(thread(nb.id).map((r) => r.body).join('\n')).toContain("I'll stop there and ask");
    // While the first step runs it is researching; once that's done, it waits.
    expect(answerStatus(store.get(nb.id)!)).toBe('researching');
    await settle(nb.id);
    const now = store.get(nb.id)!;
    expect(now.steps![1]).toMatchObject({ status: 'todo', blocked: "Its agent, no-such-writer, isn't installed." });
    expect(answerStatus(now)).toBe('waiting on you');
    expect(answerWaiting(now, thread(nb.id))).toMatchObject({ step: { title: 'Write it up' }, reason: "It can't start: Its agent, no-such-writer, isn't installed.", threadId: now.conversationId });
  });

  it('your press on a step with no agent skips it and goes on, even where steps wait for a press', async () => {
    const { store, steps, ctx, thread } = await setup(false);
    const nb = store.create({ title: 'Vintage jerseys', statement: 'Find jerseys.' });
    store.setSteps(nb.id, [{ title: 'Find 2 jerseys', kind: 'find', target: 2 }, { title: 'Find recent sold prices', kind: 'source' }, { title: 'Pick one', kind: 'decide' }]);
    const [find, source] = store.get(nb.id)!.steps!;
    store.updateStep(nb.id, find.id, { status: 'met', tries: 1 });
    const out = steps.startNotebookStep(ctx, nb.id, { stepId: find.id, expect: 'met' });
    expect(out).toMatchObject({ started: false, reason: 'This step needs an agent. Ask sua to pick or build one.', step: { id: source.id } });
    expect(store.get(nb.id)!.steps![1]!.blocked).toBe('This step needs an agent. Ask sua to pick or build one.');
    // By itself it would wait here; the press goes on.
    expect(steps.skipStepThatCantStart(ctx, nb.id, find.id, source.id, out.reason!)).toBe(false);
    expect(steps.skipStepThatCantStart(ctx, nb.id, find.id, source.id, out.reason!, 0, true)).toBe(true);
    const after = store.get(nb.id)!.steps!;
    expect(after.map((x) => x.status)).toEqual(['done', 'done', 'todo']);
    expect(after[1]!.blocked).toBeUndefined();
    expect(thread(nb.id).map((r) => r.body).join('\n')).toContain('I skipped **Find recent sold prices**: This step needs an agent.');
  });
});
