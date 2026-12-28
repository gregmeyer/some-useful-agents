import { describe, it, expect } from 'vitest';
import { DEFAULT_STEP_TIMES, answerTiming, leftWords, spanWords, stepTimeRanges } from './notebook-timing.js';
import type { NotebookPass, NotebookStep } from './notebooks.js';

const MIN = 60_000;
const T0 = Date.parse('2026-12-28T10:00:00Z');
const at = (min: number) => new Date(T0 + min * MIN).toISOString();
const pass = (stepId: string, from: number, to?: number): NotebookPass => ({ id: `${stepId}-${String(from)}`, notebookId: 'n', kind: 'pipeline', startedAt: at(from), ...(to !== undefined ? { finishedAt: at(to) } : {}), runIds: [], stepId });
const step = (id: string, kind: NotebookStep['kind'], status: NotebookStep['status']): NotebookStep => ({ id, title: `Step ${id}`, kind, status, tries: 0 });
const ranges = { ...DEFAULT_STEP_TIMES, find: { low: 2 * MIN, mid: 3 * MIN, high: 5 * MIN }, check: { low: 2 * MIN, mid: 4 * MIN, high: 6 * MIN }, write: { low: MIN / 2, mid: MIN, high: MIN } };

describe('how long an answer has taken and about how long is left', () => {
  it('a kind with enough past steps uses their quartiles; one with few keeps the built-in times', () => {
    const r = stepTimeRanges([...[1, 2, 3, 4, 5, 6, 7, 8].map((m) => ({ kind: 'find' as const, ms: m * MIN })), { kind: 'check', ms: 99 * MIN }]);
    expect(r.find).toEqual({ low: 3 * MIN, mid: 5 * MIN, high: 7 * MIN });
    expect(r.check).toEqual(DEFAULT_STEP_TIMES.check);
    expect(r.decide.high).toBe(0);
  });

  it('a running step: time in it, and what is left of it plus the later steps of sua\'s (not the person\'s)', () => {
    const nb = { createdAt: at(-1), steps: [step('a', 'find', 'done'), step('b', 'check', 'running'), step('c', 'write', 'todo'), step('d', 'decide', 'todo')] };
    const t = answerTiming(nb, [pass('b', 4), pass('a', 0, 4)], ranges, T0 + 7 * MIN);
    // Made a minute before its first step: that minute counts.
    expect(t.startedAt).toBe(at(-1));
    expect(t.elapsedMs).toBe(8 * MIN);
    // Asked for a minute before that: the wait began with the ask.
    expect(answerTiming(nb, [pass('b', 4), pass('a', 0, 4)], ranges, T0 + 7 * MIN, T0 - 2 * MIN).elapsedMs).toBe(9 * MIN);
    expect(t.step).toMatchObject({ index: 1, elapsedMs: 3 * MIN, over: false });
    // check: 2 to 6 min less 3 spent, plus write's half to one.
    expect(t.left).toEqual({ lowMs: MIN / 2, highMs: 4 * MIN });
  });

  it('a step past its usual time gets no figure for what is left', () => {
    const nb = { createdAt: at(0), steps: [step('a', 'find', 'running'), step('c', 'write', 'todo')] };
    const t = answerTiming(nb, [pass('a', 0)], ranges, T0 + 9 * MIN);
    expect(t.step?.over).toBe(true);
    expect(t.left).toBeUndefined();
  });

  it('an earlier run of the same answer does not count toward this one', () => {
    const nb = { createdAt: at(-600), steps: [step('a', 'find', 'running'), step('c', 'write', 'todo')] };
    const t = answerTiming(nb, [pass('a', 0), pass('c', -297, -296), pass('a', -300, -297)], ranges, T0 + MIN);
    expect(t.startedAt).toBe(at(0));
    expect(t.elapsedMs).toBe(MIN);
  });

  it('between steps, the next is about to start; a step that is the person\'s gets no times', () => {
    const next = answerTiming({ createdAt: at(0), steps: [step('a', 'find', 'done'), step('b', 'check', 'todo')] }, [pass('a', 0, 3)], ranges, T0 + 3 * MIN);
    expect(next.step).toMatchObject({ index: 1, elapsedMs: 0 });
    expect(next.left).toEqual({ lowMs: 2 * MIN, highMs: 6 * MIN });
    const yours = answerTiming({ createdAt: at(0), steps: [step('a', 'find', 'done'), step('d', 'decide', 'todo')] }, [pass('a', 0, 3)], ranges, T0 + 3 * MIN);
    expect(yours.step).toBeUndefined();
    expect(yours.left).toBeUndefined();
  });

  it('says times in plain words', () => {
    expect(spanWords(40_000)).toBe('40s');
    expect(spanWords(190_000)).toBe('3m 10s');
    expect(spanWords(65 * MIN)).toBe('1h 5m');
    expect(leftWords({ lowMs: 3 * MIN, highMs: 7 * MIN })).toBe('about 3 to 7 min');
    expect(leftWords({ lowMs: 10_000, highMs: 4 * MIN })).toBe('about 4 min at most');
    expect(leftWords({ lowMs: 0, highMs: 30_000 })).toBe('under a minute');
  });
});
