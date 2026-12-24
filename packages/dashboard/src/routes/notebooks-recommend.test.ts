import { describe, it, expect, afterEach } from 'vitest';
import { InboxStore, asksForPick, type NotebookAnswer } from '@some-useful-agents/core';
import { S, makeApp } from './notebooks.test-kit.js';

// "Find me X and recommend one" (a real ask, 2026-12-24: vintage jerseys, a
// size, a budget, an era). Its plan had a look-up step no agent could do,
// and it sat at "to do" until someone pressed Continue; it stopped at its
// count one search short of the cheapest one; and its answer said "fairly
// sure" with the pick's availability and era both unconfirmed.
describe('a recommendation ("find me X and recommend one")', () => {
  afterEach(() => { S.checkerReply = undefined; S.finderReply = undefined; S.writerReply = undefined; });

  const setup = async () => {
    const app = await makeApp({ straightThrough: true });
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

  const option = (n: string) => ({ kind: 'option', title: `Jersey ${n}`, fingerprint: `https://shop${n}.example/item`, data: {} });
  const found = (...names: string[]) => `<notebook>${JSON.stringify({ entries: names.map(option) })}</notebook>`;
  const written = (pick: Record<string, unknown>, confidence = 'high') => `<answer>${JSON.stringify({ answer: '**Buy Jersey A**.', confidence, basis: 'Its page was read.', findings: [], open: [], pick })}</answer>`;

  it('asksForPick: a shortlist that gets written up and asks sua to choose', () => {
    const steps = [{ id: 's1', title: 'Write it up', kind: 'write' as const, shape: 'writeup' as const, status: 'todo' as const, tries: 0 }];
    expect(asksForPick({ title: 'Vintage jerseys', statement: 'Find jerseys and recommend one to buy and a runner-up.', steps })).toBe(true);
    expect(asksForPick({ title: 'A laptop', statement: 'Which one should I get for travel?', steps })).toBe(true);
    expect(asksForPick({ title: 'Vintage jerseys', statement: 'Find jerseys under $125.', steps })).toBe(false);
    // Asked for in the words they typed, when the statement was reworded.
    expect(asksForPick({ title: 'Vintage jerseys', statement: 'Find jerseys.', asked: 'find jerseys, then recommend one', steps })).toBe(true);
    // No write-up: they pick, so nothing is recommended for them.
    expect(asksForPick({ title: 'Jerseys', statement: 'Recommend one to buy.', steps: [{ ...steps[0], kind: 'decide', shape: undefined }] })).toBe(false);
  });

  it('a step that cannot start (a look-up with no agent) is skipped, noted as a gap, and the write-up still runs', async () => {
    const { store, settle, said, start } = await setup();
    const nb = store.create({ title: 'Vintage jerseys', statement: 'Find jerseys and recommend one to buy.' });
    store.setSteps(nb.id, [{ title: 'Find 2 jerseys', kind: 'find', target: 2 }, { title: 'Find recent sold prices', kind: 'source', facts: ['sold'] }, { title: 'Recommend a buy', kind: 'write', shape: 'writeup' }]);
    S.finderReply = () => found('A', 'B');
    S.writerReply = () => written({ buy: { id: store.entries(nb.id, 100).find((e) => e.title === 'Jersey A')!.id, why: 'Cheapest that fits.' } });
    expect(start(nb.id).started).toBe(true);
    await settle(nb.id);
    const [find, source, write] = store.get(nb.id)!.steps!;
    expect(find.status).toBe('done');
    expect(source).toMatchObject({ status: 'done', movedOn: true, note: 'skipped: it couldn’t start', why: 'This step needs an agent.' });
    expect(write.status).toBe('met');
    // The gap is a note the writer reads, and it's said where the question was asked.
    const note = store.entries(nb.id, 100).find((e) => e.kind === 'note' && e.title.startsWith('Not done: Find recent sold prices'))!;
    expect(note.title).toContain('This step needs an agent.');
    expect(JSON.parse(S.writerAsked.at(-1)!.NOTEBOOK).notes.join(' ')).toContain('Not done: Find recent sold prices');
    expect(said(nb.id).some((b) => b.startsWith('I skipped **Find recent sold prices**: This step needs an agent. The write-up will say that’s missing.') || b.startsWith("I skipped **Find recent sold prices**: This step needs an agent. The write-up will say that's missing."))).toBe(true);
    // With no sold prices found, the answer says so rather than leave asking prices to stand in.
    expect(store.get(nb.id)!.answer!.sections!.find((x) => x.title === 'Sold prices')).toMatchObject({ kind: 'text', body: 'No sold prices were found, so the prices here are asking prices only.' });
  });

  it('a find step with its count looks again for better ones by variant, and stops when a pass adds none', async () => {
    const { store, settle, start } = await setup();
    const nb = store.create({ title: 'Vintage jerseys', statement: 'Find jerseys and recommend one to buy.' });
    store.setFields(nb.id, [{ key: 'price', label: 'Asking price', type: 'money', role: 'price' }]);
    store.setSteps(nb.id, [{ title: 'Find 2 jerseys', kind: 'find', target: 2 }, { title: 'Recommend a buy', kind: 'write', shape: 'writeup' }]);
    const asked: Array<Record<string, string>> = [];
    S.finderReply = (inputs) => { asked.push(inputs); return asked.length === 1 ? found('A', 'B') : asked.length === 2 ? found('C') : found(); };
    S.writerReply = () => written({});
    start(nb.id);
    await settle(nb.id);
    expect(asked).toHaveLength(3);
    // Every try is told to note facts, search by variant and bring back sold prices; the later ones to look for better.
    expect(asked[0].NOTEBOOK).toContain('never call one a pick');
    expect(asked[0].NOTEBOOK).toContain('Search by the obvious variants');
    expect(asked[0].NOTEBOOK).toContain('It needs price context');
    expect(asked[0].NOTEBOOK).not.toContain('looks for BETTER ones');
    expect(asked[1].NOTEBOOK).toContain('this pass looks for BETTER ones');
    expect(store.get(nb.id)!.steps![0]).toMatchObject({ status: 'done', tries: 3, note: '3 found, goal 2' });
    expect(store.get(nb.id)!.steps![1].status).toBe('met');
  });

  it('withPick: the buy must be in the running, confidence is capped by what is open about it, and the facts are rated apart', async () => {
    const { store } = await setup();
    const { withPick } = await import('../lib/notebook-write.js');
    const nb0 = store.create({ title: 'Vintage jerseys', statement: 'Recommend one to buy.' });
    store.setChecks(nb0.id, ['Tag matches the era', 'Still for sale']);
    store.setSteps(nb0.id, [{ title: 'Recommend a buy', kind: 'write', shape: 'writeup' }]);
    const [a, b, c] = ['A', 'B', 'C'].map((n) => store.upsertOption(nb0.id, { title: `Jersey ${n}`, by: 'you', fingerprint: `https://shop${n}.example/i` }).entry.id);
    store.ruleOut(nb0.id, c, 'Over the budget', 'you');
    const nb = store.get(nb0.id)!;
    const entries = store.entries(nb.id, 100);
    const base: NotebookAnswer = { question: 'q', text: '**Buy Jersey A**.', confidence: 'high', basis: 'It is the cheapest that fits.', findings: [], open: [], at: '', by: 'w', sections: [{ kind: 'steps', title: 'The top three and why', items: [{ text: 'x', from: [a] }] }] };
    const out = withPick(base, { pick: { buy: { id: a, why: 'Cheapest that fits.', unverified: ['still available'] }, runner_up: { id: b, why: 'Better condition, dearer.' }, skip: [{ id: c, why: 'Over the budget.' }, { id: 'nope', why: 'x' }], facts_confidence: 'medium', facts_basis: 'Two pages were read; one refused.' } }, nb, entries);
    // Three open things about the buy (one from the writer, two checks not passed): low, whatever the writer said.
    expect(out.confidence).toBe('low');
    expect(out.pick!.buy).toMatchObject({ id: a, name: 'Jersey A', unverified: ['still available', 'not confirmed: Tag matches the era', 'not confirmed: Still for sale'] });
    expect(out.pick!.runnerUp!.id).toBe(b);
    expect(out.pick!.skip!.map((x) => x.id)).toEqual([c]);
    expect(out.pick!.facts).toEqual({ confidence: 'medium', basis: 'Two pages were read; one refused.' });
    expect(out.basis).toBe('Recommendation: It is the cheapest that fits. Lowered from high: 3 things about the buy aren’t confirmed. Facts: medium (Two pages were read; one refused).');
    // The pick leads as its own part; the writer's "top three" doesn't repeat it.
    expect(out.sections!.map((x) => x.title)).toEqual(['The pick', 'Sold prices']);
    const items = (out.sections![0] as { items: Array<{ text: string; detail?: string }> }).items;
    expect(items.map((x) => x.text)).toEqual(['Buy: Jersey A', 'Runner-up: Jersey B', 'Skip: Jersey C']);
    expect(items[0].detail).toContain('Not confirmed: still available; not confirmed: Tag matches the era');
    // A ruled-out option can't be the buy; with none, it's low and says so.
    const none = withPick(base, { pick: { buy: { id: c, why: 'x' } } }, nb, entries);
    expect(none.pick!.buy).toBeUndefined();
    expect(none.confidence).toBe('low');
    expect(none.basis).toContain('nothing is recommended to buy');
    // Everything confirmed: the writer's confidence stands.
    for (const c of ['Tag matches the era', 'Still for sale']) store.checkOption(nb.id, a, c, true);
    const sure = withPick(base, { pick: { buy: { id: a, why: 'x', unverified: [] } } }, store.get(nb.id)!, store.entries(nb.id, 100));
    expect(sure.confidence).toBe('high');
    expect(sure.pick!.capped).toBeUndefined();
  });

  it('the comparison keeps all six of its columns, the date checked among them', async () => {
    const { cleanAnswer } = await import('@some-useful-agents/core');
    const columns = ['Option', 'Price with shipping', 'Size and measurements', 'Condition', "Evidence it's what it claims", 'Checked on'];
    const a = cleanAnswer({ answer: 'Buy A.', sections: [{ kind: 'table', title: 'Compared', columns, rows: [{ cells: ['A', '$70', 'M', 'Used', 'Tag shown', '2026-12-24'], from: ['x'] }] }] }, new Set(['x']), 'q', 'w')!;
    expect(a.sections![0]).toMatchObject({ columns, rows: [{ cells: ['A', '$70', 'M', 'Used', 'Tag shown', '2026-12-24'] }] });
  });

  it('a draft’s assumptions become limits that say they were assumed', async () => {
    const { parseNotebookDraft } = await import('../lib/notebook-draft.js');
    const d = parseNotebookDraft(`<draft>${JSON.stringify({ title: 'Vintage jerseys', statement: 'Research vintage jerseys.', params: ['Seahawks'], assumed: ['any size', 'Assumed: no budget cap'], criteria: [], fields: [], checks: [], stages: [], pipeline: [], steps: [], cadence: '' })}</draft>`, new Set());
    expect('error' in d ? d.error : d.params).toEqual(['Seahawks', 'Assumed: any size', 'Assumed: no budget cap']);
  });
});
