/**
 * How long an answer being made has taken and about how long is left, from
 * how long its kinds of step took before on this machine. Pure, apart from
 * the store reading the past runs. An estimate, said as a range; a step past
 * its usual time gets no figure.
 */
import type { Notebook, NotebookPass, NotebookStepKind } from './notebooks.js';

/** One step's whole time in a past answer (its tries added up). */
export interface StepRunTime { kind: NotebookStepKind; ms: number }
/** What a kind of step usually takes: a quarter are quicker than `low`, half than `mid`, three quarters than `high`. */
export interface StepTimeRange { low: number; mid: number; high: number }
export type StepTimeRanges = Record<NotebookStepKind, StepTimeRange>;

/** Past steps a kind needs before its own times are used over the built-in ones. */
export const STEP_TIME_MIN_SAMPLES = 5;
/** Step runs further apart than this belong to different runs of the answer. */
export const RUN_GAP_MS = 30 * 60 * 1000;

const around = (seconds: number): StepTimeRange => ({ low: seconds * 500, mid: seconds * 1000, high: seconds * 2000 });
/** What each kind took at the middle on a machine with a few hundred steps behind it; the person's steps take no time of sua's. */
export const DEFAULT_STEP_TIMES: StepTimeRanges = {
  profile: around(105), read: around(60), find: around(175), source: around(55), check: around(215), write: around(40),
  narrow: { low: 0, mid: 0, high: 0 }, decide: { low: 0, mid: 0, high: 0 },
};

const YOURS = (kind: NotebookStepKind): boolean => kind === 'decide' || kind === 'narrow';

/** What each kind of step usually takes, from past ones; a kind with too few behind it keeps the built-in times. */
export function stepTimeRanges(times: readonly StepRunTime[]): StepTimeRanges {
  const out: StepTimeRanges = { ...DEFAULT_STEP_TIMES };
  const by = new Map<NotebookStepKind, number[]>();
  for (const t of times) if (t.ms > 0 && !YOURS(t.kind)) by.set(t.kind, [...(by.get(t.kind) ?? []), t.ms]);
  for (const [kind, all] of by) {
    if (all.length < STEP_TIME_MIN_SAMPLES) continue;
    const v = [...all].sort((a, b) => a - b);
    const at = (q: number) => v[Math.min(v.length - 1, Math.floor(v.length * q))]!;
    out[kind] = { low: at(0.25), mid: at(0.5), high: at(0.75) };
  }
  return out;
}

export interface AnswerTiming {
  /** When this run of the answer began. */
  startedAt: string;
  elapsedMs: number;
  /** The step it is on (running, or next to start), when that step is sua's. */
  step?: { index: number; title: string; elapsedMs: number; usual: { lowMs: number; highMs: number }; over: boolean };
  /** About how long until its last step of sua's ends. None when the step it is on has run past its usual time. */
  left?: { lowMs: number; highMs: number };
}

/**
 * Where an answer being made stands in time. Its run began with the oldest
 * step run in the latest stretch with no long gap (an earlier run of the same
 * answer doesn't count), or when it was made if that was just before, or
 * when it was asked for if that was just before it was made.
 */
export function answerTiming(nb: Pick<Notebook, 'steps' | 'createdAt'>, passes: readonly NotebookPass[], ranges: StepTimeRanges, now = Date.now(), askedAt?: number): AnswerTiming {
  const steps = nb.steps ?? [];
  const own = passes.filter((p) => p.stepId && steps.some((st) => st.id === p.stepId))
    .map((p) => ({ stepId: p.stepId!, from: Date.parse(p.startedAt), to: p.finishedAt ? Date.parse(p.finishedAt) : now }))
    .filter((p) => Number.isFinite(p.from) && Number.isFinite(p.to)).sort((a, b) => b.from - a.from);
  const stretch: typeof own = [];
  for (const p of own) {
    if (stretch.length && stretch[stretch.length - 1]!.from - p.to > RUN_GAP_MS) break;
    stretch.push(p);
  }
  const made = Date.parse(nb.createdAt);
  const first = stretch.length ? stretch[stretch.length - 1]!.from : NaN;
  // Made just before its first step: making it is part of the wait.
  const fromMade = !Number.isFinite(first) ? (Number.isFinite(made) ? made : now)
    : stretch.length === own.length && Number.isFinite(made) && first - made >= 0 && first - made <= RUN_GAP_MS ? made : first;
  // Asked for just before it was made (the ask was being worked out): the wait began with the ask.
  const start = askedAt !== undefined && fromMade === made && made - askedAt >= 0 && made - askedAt <= RUN_GAP_MS ? askedAt : fromMade;
  const timing: AnswerTiming = { startedAt: new Date(start).toISOString(), elapsedMs: Math.max(0, now - start) };
  const at = steps.findIndex((st) => st.status === 'running') >= 0 ? steps.findIndex((st) => st.status === 'running') : steps.findIndex((st) => st.status === 'todo');
  const cur = at >= 0 ? steps[at]! : undefined;
  if (!cur || YOURS(cur.kind)) return timing;
  const began = stretch.filter((p) => p.stepId === cur.id).map((p) => p.from);
  const spent = cur.status === 'running' && began.length ? Math.max(0, now - Math.min(...began)) : 0;
  const usual = ranges[cur.kind] ?? DEFAULT_STEP_TIMES[cur.kind];
  const over = spent > usual.high;
  timing.step = { index: at, title: cur.title, elapsedMs: spent, usual: { lowMs: usual.low, highMs: usual.high }, over };
  if (over) return timing;
  let low = Math.max(0, usual.low - spent);
  let high = Math.max(0, usual.high - spent);
  for (const st of steps.slice(at + 1)) {
    if (st.status !== 'todo' || YOURS(st.kind)) continue;
    const r = ranges[st.kind] ?? DEFAULT_STEP_TIMES[st.kind];
    low += r.low; high += r.high;
  }
  timing.left = { lowMs: low, highMs: high };
  return timing;
}

/** "3m 10s", "40s", "1h 5m": a length of time to read at a glance. */
export function spanWords(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${String(s)}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 ? `${String(m)}m ${String(s % 60)}s` : `${String(m)}m`;
  return m % 60 ? `${String(Math.floor(m / 60))}h ${String(m % 60)}m` : `${String(Math.floor(m / 60))}h`;
}

/** "about 3 to 7 min", "under a minute": what's left, as a range in whole minutes. */
export function leftWords(left: { lowMs: number; highMs: number }): string {
  const lo = Math.round(left.lowMs / 60000);
  const hi = Math.max(1, Math.ceil(left.highMs / 60000));
  if (hi <= 1) return 'under a minute';
  return lo >= hi || lo < 1 ? `about ${String(hi)} min at most` : `about ${String(lo)} to ${String(hi)} min`;
}
