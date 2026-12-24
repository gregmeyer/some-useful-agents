import { describe, it, expect, afterEach } from 'vitest';
import { InboxStore } from '@some-useful-agents/core';
import { S, makeApp } from './notebooks.test-kit.js';

// Answers that don't stall (a real question, 2026-11-25: its check step ran
// three tries of five minutes each, all five options from one store whose
// pages can't be read, and confirmed none). A check try that settles little
// is the last; a short check goes on to the write-up; a find step whose
// options all come from one site tries once elsewhere.
describe("answers that don't stall", () => {
  afterEach(() => { S.checkerReply = undefined; S.finderReply = undefined; S.writerReply = undefined; });

  const setup = async (straightThrough = true) => {
    const app = await makeApp({ straightThrough });
    const { NotebookStore } = await import('@some-useful-agents/core');
    const { getContext } = await import('../context.js');
    const { startNotebookStep } = await import('../lib/notebook-steps.js');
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
    const said = (id: string) => inbox.listResponses(store.get(id)!.conversationId ?? '').map((r) => r.body);
    return { ctx, store, settle, said, start: (id: string) => startNotebookStep(ctx, id) };
  };

  const shortlist = (store: Awaited<ReturnType<typeof setup>>['store'], steps: Parameters<Awaited<ReturnType<typeof setup>>['store']['setSteps']>[1]) => {
    const nb = store.create({ title: 'Headphones for flights' });
    store.setChecks(nb.id, ['Cancels engine noise', 'Has a wired mode']);
    const ids = ['A', 'B', 'C', 'D'].map((n) => store.upsertOption(nb.id, { title: `Pair ${n}`, by: 'you', fingerprint: `https://shop${n}.example/p` }).entry.id);
    store.setSteps(nb.id, steps);
    return { nb, ids };
  };

  it('a check try that settles under a quarter of what is open is the last; straight through, it goes on to the write-up', async () => {
    const { store, settle, said, start } = await setup();
    const { nb, ids } = shortlist(store, [{ title: 'Check them', kind: 'check' }, { title: 'Write up the field', kind: 'write', shape: 'writeup' }]);
    let asked = 0;
    // 1 of 8 pairs settled a try.
    S.checkerReply = () => { asked++; return `<notebook>${JSON.stringify({ facts: [{ id: ids[asked - 1], checked: ['Cancels engine noise'] }] })}</notebook>`; };
    expect(start(nb.id).started).toBe(true);
    await settle(nb.id);
    expect(asked).toBe(1);
    const [check, write] = store.get(nb.id)!.steps!;
    expect(check).toMatchObject({ status: 'done', movedOn: true, tries: 1 });
    expect(write.status).not.toBe('todo');
    const went = said(nb.id).find((b) => b.startsWith('**Check them** stopped after 1 try'))!;
    expect(went).toContain('1 of 8 checks confirmed or ruled out');
    expect(went).toContain('Going on to **Write up the field**: it marks what wasn’t confirmed as unconfirmed.');
  });

  it('waiting for you (no straight through), the short check stops after its one try and offers Try again and Move on', async () => {
    const { store, settle, start } = await setup(false);
    const { nb, ids } = shortlist(store, [{ title: 'Check them', kind: 'check' }, { title: 'Write up the field', kind: 'write', shape: 'writeup' }]);
    let asked = 0;
    S.checkerReply = () => { asked++; return `<notebook>${JSON.stringify({ facts: [{ id: ids[0], checked: ['Cancels engine noise'] }] })}</notebook>`; };
    start(nb.id);
    await settle(nb.id);
    expect(asked).toBe(1);
    expect(store.get(nb.id)!.steps!.map((x) => x.status)).toEqual(['stuck', 'todo']);
  });

  it('a find step that finds nothing gets one wider try (no site limits, broader words), then stops with Move on first', async () => {
    const { store, settle, start } = await setup(false);
    const nb = store.create({ title: 'Position a rebrand' });
    store.setSteps(nb.id, [{ title: 'Find 5 sources', kind: 'find', agentId: 'notebook-finder', target: 5 }, { title: 'Check them', kind: 'check' }]);
    const asked: string[] = [];
    S.finderReply = (inputs) => { asked.push(inputs.NOTEBOOK); return '<notebook>{"entries":[]}</notebook>'; };
    start(nb.id);
    await settle(nb.id);
    expect(asked).toHaveLength(2);
    expect(asked[0]).not.toContain('Search wider');
    expect(asked[1]).toContain('Search wider than the last try: drop any limit to particular sites or publishers');
    expect(store.get(nb.id)!.steps![0]).toMatchObject({ status: 'stuck', stalled: true, tries: 2 });
    expect(store.get(nb.id)!.lastRunNote).toContain('nothing new: one wider search');
  });

  it("straight through, a check with nothing to write from stops there and says so, rather than write from nothing", async () => {
    const { store, settle, said, start } = await setup();
    const nb = store.create({ title: 'Position a rebrand' });
    store.setSteps(nb.id, [{ title: 'Find sources', kind: 'find', status: 'done', target: 5, note: '0 of 5 publishers, moved on' }, { title: 'Check the claims', kind: 'check' }, { title: 'Write the answer', kind: 'write', shape: 'answer' }]);
    start(nb.id);
    await settle(nb.id);
    expect(store.get(nb.id)!.steps!.map((x) => x.status)).toEqual(['done', 'stuck', 'todo']);
    const stop = said(nb.id).find((b) => b.startsWith('**Check the claims** had nothing to check'))!;
    expect(stop).toContain("nothing found is in the running, so I've stopped here rather than write from nothing.");
    expect(stop).toContain('**Find sources** came back short (0 of 5 publishers, moved on).');
    expect(said(nb.id).some((b) => b.includes('Going on to **Write the answer**'))).toBe(false);
  });

  it('a check try that checks options through keeps going, as before', async () => {
    const { store, settle, start } = await setup(false);
    const { nb, ids } = shortlist(store, [{ title: 'Check them', kind: 'check' }, { title: 'Pick one', kind: 'decide', target: 1 }]);
    let asked = 0;
    const both = ['Cancels engine noise', 'Has a wired mode'];
    S.checkerReply = () => { asked++; const two = asked === 1 ? ids.slice(0, 2) : ids.slice(2); return `<notebook>${JSON.stringify({ facts: two.map((id) => ({ id, checked: both })) })}</notebook>`; };
    start(nb.id);
    await settle(nb.id);
    expect(asked).toBe(2);
    expect(store.get(nb.id)!.steps![0]).toMatchObject({ status: 'met', tries: 2 });
  });

  const finds = (host: (i: number) => string, from: number, n: number) => `<notebook>${JSON.stringify({ entries: Array.from({ length: n }, (_, i) => ({ kind: 'option', title: `Pair ${String(from + i)}`, fingerprint: `https://${host(i)}/p/${String(from + i)}` })) })}</notebook>`;

  it('a find step whose options all come from one site tries once elsewhere, told where not to look, then goes on', async () => {
    const { store, settle, start } = await setup(false);
    const nb = store.create({ title: 'Headphones for flights' });
    store.setSteps(nb.id, [{ title: 'Find 4 pairs', kind: 'find', agentId: 'notebook-finder', target: 4 }, { title: 'Check them', kind: 'check' }]);
    const asked: string[] = [];
    S.finderReply = (inputs) => { asked.push(inputs.NOTEBOOK); return asked.length === 1 ? finds(() => 'www.onestore.example', 1, 4) : finds(() => 'other.example', 5, 1); };
    start(nb.id);
    await settle(nb.id);
    expect(asked).toHaveLength(2);
    expect(asked[1]).toContain('Still needed:\n- 2 more from somewhere other than onestore.example');
    expect(store.get(nb.id)!.steps![0]).toMatchObject({ status: 'met', tries: 2 });
    expect(store.get(nb.id)!.lastRunNote).toContain('1 more from other sites, though most are still from onestore.example');
  });

  it('short of its count and leaning on one site, the next try is told to look elsewhere at once (no third try)', async () => {
    const { store, settle, start } = await setup(false);
    const nb = store.create({ title: 'Headphones for flights' });
    store.setSteps(nb.id, [{ title: 'Find 6 pairs', kind: 'find', agentId: 'notebook-finder', target: 6 }, { title: 'Check them', kind: 'check' }]);
    const asked: string[] = [];
    S.finderReply = (inputs) => { asked.push(inputs.NOTEBOOK); return asked.length === 1 ? finds(() => 'onestore.example', 1, 5) : finds(() => 'other.example', 10, 2); };
    start(nb.id);
    await settle(nb.id);
    expect(asked).toHaveLength(2);
    expect(asked[1]).toContain('Still needed:\n- 1 more, from somewhere other than onestore.example');
    expect(store.get(nb.id)!.steps![0]).toMatchObject({ status: 'met', tries: 2 });
    expect(store.get(nb.id)!.lastRunNote).toContain('2 more from other sites');
  });

  it('when the other sites have none, it still goes on, and says so', async () => {
    const { store, settle, start } = await setup(false);
    const nb = store.create({ title: 'Headphones for flights' });
    store.setSteps(nb.id, [{ title: 'Find 4 pairs', kind: 'find', agentId: 'notebook-finder', target: 4 }, { title: 'Check them', kind: 'check' }]);
    let asked = 0;
    S.finderReply = () => { asked++; return asked === 1 ? finds(() => 'onestore.example', 1, 4) : '<notebook>{"entries":[]}</notebook>'; };
    start(nb.id);
    await settle(nb.id);
    expect(asked).toBe(2);
    expect(store.get(nb.id)!.steps![0].status).toBe('met');
    expect(store.get(nb.id)!.lastRunNote).toContain('all from onestore.example still; the other sites had none that fit');
  });

  it('one try only, with no check after it, from a job board that hosts many companies, or a site you asked for', async () => {
    const { store, settle, start } = await setup(false);
    const run = async (title: string, host: string, steps: Parameters<typeof store.setSteps>[1]) => {
      const nb = store.create({ title });
      store.setSteps(nb.id, steps);
      let asked = 0;
      S.finderReply = () => { asked++; return finds(() => host, asked * 10, 4); };
      start(nb.id);
      await settle(nb.id);
      return asked;
    };
    const find = { title: 'Find 4', kind: 'find' as const, agentId: 'notebook-finder', target: 4 };
    expect(await run('Headphones', 'onestore.example', [find])).toBe(1);
    expect(await run('PM roles', 'jobs.ashbyhq.com', [find, { title: 'Check them', kind: 'check' }])).toBe(1);
    expect(await run('Headphones on Onestore', 'onestore.example', [find, { title: 'Check them', kind: 'check' }])).toBe(1);
  });
  // A real briefing, 2026-12-23: 5 of 8 sources after one try, then two more tries (2.3 of its 7.7 minutes) for the other 3.
  it('straight through, a find with most of its count and a write-up to come goes on after one try', async () => {
    const { store, settle, said, start } = await setup();
    const nb = store.create({ title: 'Brief me on a company' });
    store.setSteps(nb.id, [{ title: 'Find 8 sources', kind: 'find', agentId: 'notebook-finder', target: 8 }, { title: 'Write the answer', kind: 'write', shape: 'answer' }]);
    let asked = 0;
    S.finderReply = () => { asked++; return finds((i) => `site${String(i)}.example`, 1, 5); };
    start(nb.id);
    await settle(nb.id);
    expect(asked).toBe(1);
    const [find, write] = store.get(nb.id)!.steps!;
    expect(find).toMatchObject({ status: 'done', movedOn: true, tries: 1 });
    expect(write.status).not.toBe('todo');
    const went = said(nb.id).find((b) => b.startsWith('**Find 8 sources** has enough to go on'))!;
    expect(went).toContain('after 1 try. Going on to **Write the answer** rather than searching again for the rest.');
  });

  it('under most of its count, it tries again; and with no write-up to come, it tops up as before', async () => {
    const { store, settle, start } = await setup();
    const few = store.create({ title: 'Brief me on a company' });
    store.setSteps(few.id, [{ title: 'Find 8 sources', kind: 'find', agentId: 'notebook-finder', target: 8 }, { title: 'Write the answer', kind: 'write', shape: 'answer' }]);
    let asked = 0;
    S.finderReply = () => { asked++; return finds((i) => `site${String(asked)}${String(i)}.example`, asked * 10, 4); };
    start(few.id);
    await settle(few.id);
    expect(asked).toBe(2);
    expect(store.get(few.id)!.steps![0]).toMatchObject({ status: 'done', tries: 2 });
    expect(store.get(few.id)!.steps![0].movedOn).toBeFalsy();

    const list = store.create({ title: 'Headphones for flights' });
    store.setSteps(list.id, [{ title: 'Find 5 pairs', kind: 'find', agentId: 'notebook-finder', target: 5 }, { title: 'Pick one', kind: 'decide', target: 1 }]);
    asked = 0;
    S.finderReply = () => { asked++; return finds((i) => `shop${String(asked)}${String(i)}.example`, asked * 10, 3); };
    start(list.id);
    await settle(list.id);
    expect(asked).toBe(2);
    expect(store.get(list.id)!.steps![0]).toMatchObject({ status: 'met', tries: 2 });
  });
  // A real shortlist, 2026-12-23: its second check try took four minutes to settle 3 of 14 checks, and a third settled none.
  it('straight through to a write-up, a check try that settles under half of what is open is the last, even when it checks an option through', async () => {
    const { store, settle, start } = await setup();
    const { nb, ids } = shortlist(store, [{ title: 'Check them', kind: 'check' }, { title: 'Write up the field', kind: 'write', shape: 'writeup' }]);
    let asked = 0;
    const both = ['Cancels engine noise', 'Has a wired mode'];
    // 3 of 8 settled: one option checked through, and one check on another.
    S.checkerReply = () => { asked++; return `<notebook>${JSON.stringify({ facts: [{ id: ids[0], checked: both }, { id: ids[1], checked: [both[0]] }] })}</notebook>`; };
    start(nb.id);
    await settle(nb.id);
    expect(asked).toBe(1);
    expect(store.get(nb.id)!.steps![0]).toMatchObject({ status: 'done', movedOn: true, tries: 1 });
  });

  it('a try that settles half or more earns another', async () => {
    const { store, settle, start } = await setup();
    const { nb, ids } = shortlist(store, [{ title: 'Check them', kind: 'check' }, { title: 'Write up the field', kind: 'write', shape: 'writeup' }]);
    let asked = 0;
    const both = ['Cancels engine noise', 'Has a wired mode'];
    S.checkerReply = () => { asked++; const two = asked === 1 ? ids.slice(0, 2) : ids.slice(2); return `<notebook>${JSON.stringify({ facts: two.map((id) => ({ id, checked: both })) })}</notebook>`; };
    start(nb.id);
    await settle(nb.id);
    expect(asked).toBe(2);
    expect(store.get(nb.id)!.steps![0]).toMatchObject({ status: 'done', tries: 2 });
    expect(store.get(nb.id)!.steps![0].movedOn).toBeFalsy();
  });

  it('straight through, a source step that stopped short goes on when a write-up comes later, and says so; before a pick, or when steps wait, it asks as before', async () => {
    const { ctx, store, said } = await setup();
    const { goesOnPastShortSource, postStepCard } = await import('../lib/notebook-steps.js');
    const source = { title: 'Source the prices', kind: 'source' as const, status: 'stuck' as const, tries: 1, facts: ['price'], note: '2 of 4 facts sourced', why: 'The pages it read didn’t give the missing facts.' };
    const a = store.get(shortlist(store, [source, { title: 'Check them', kind: 'check' }, { title: 'Write up the field', kind: 'write', shape: 'writeup' }]).nb.id)!;
    expect(goesOnPastShortSource(ctx, a, a.steps![0]!)?.title).toBe('Check them');
    postStepCard(ctx, a, a.steps![0]!.id, { met: false, have: 2, want: 4, missing: ['price for Pair C'] });
    const went = said(a.id).find((m) => m.startsWith('**Source the prices** stopped short'))!;
    expect(went).toContain('The pages it read didn’t give the missing facts. Going on to **Check them**: the write-up says which facts weren’t found.');

    const b = store.get(shortlist(store, [source, { title: 'Pick one', kind: 'decide', target: 1 }]).nb.id)!;
    expect(goesOnPastShortSource(ctx, b, b.steps![0]!)).toBeUndefined();
    const c = store.get(shortlist(store, [source, { title: 'Check them', kind: 'check' }]).nb.id)!;
    expect(goesOnPastShortSource(ctx, c, c.steps![0]!)).toBeUndefined();
    const waiting = await setup(false);
    const d = waiting.store.get(shortlist(waiting.store, [source, { title: 'Write up the field', kind: 'write', shape: 'writeup' }]).nb.id)!;
    expect(goesOnPastShortSource(waiting.ctx, d, d.steps![0]!)).toBeUndefined();
  });
});
