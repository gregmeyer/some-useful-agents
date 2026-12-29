/**
 * Notebooks asked for from elsewhere (the MCP server's notebook-create tool):
 * a queued request in the shared database, which the dashboard claims and
 * makes, from a template or by drafting an ask, as New notebook would. The
 * same queue-and-claim shape as board builds (board-build.ts).
 */
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import { openStoreDb } from './sqlite-open.js';
import { TEMPLATE_SUBJECT, type Notebook, type NotebookEntry, type NotebookStep, type NotebookStore, type NotebookTemplate } from './notebooks.js';
import { layoutPreset } from './notebook-layout.js';

export type NotebookRequestPhase = 'queued' | 'drafting' | 'creating' | 'ready' | 'failed' | 'cancelled';

/** What was asked for: a template (by id) and who or what it's about, or an ask sua drafts a notebook from. */
export interface NotebookRequestInput {
  template?: string;
  subject?: string;
  title?: string;
  ask?: string;
  /** Start its first step once it's made. */
  start?: boolean;
  origin?: string;
  /** Tags of the person's to put on it once it's made (sua-ask). */
  tags?: string[];
  /** The asked question's key (askKey), so asking the same again finds this request instead of making a second answer. */
  key?: string;
  /** Several asked for at once (sua-ask with people): the requests made for each, by id. This one is only their group: nothing is made from it. */
  group?: string[];
  /** Not a new answer: update this one in place (its id), running its done steps again and saying what's new (sua-refresh). */
  refresh?: string;
}

/** The key of a refresh of one answer, so asking for the same refresh again finds the one under way. */
export const refreshKey = (notebookId: string): string => `refresh:${notebookId}`;

/** What a made answer was like when it was made, so undo can tell whether the person has touched it since. */
export interface AskMade {
  title: string;
  statement: string;
  tags: string[];
  given: string[];
}

/** An undo asked for (sua-undo on a sua-ask): when, and once the dashboard has done it, how it went. */
export interface AskCancel {
  at: number;
  /** Set once handled: removed, or why it was kept. */
  outcome?: 'removed' | 'kept';
  note?: string;
}

export interface NotebookRequest {
  id: string;
  phase: NotebookRequestPhase;
  detail: string;
  error?: string;
  notebookId?: string;
  input: NotebookRequestInput;
  /** What it was like when made (set when ready). */
  made?: AskMade;
  cancel?: AskCancel;
  createdAt: number;
  updatedAt: number;
}

const ACTIVE = "('drafting','creating')";

/** How long a queued ask waits for the dashboard before it's given up (sua wasn't running). */
export const ASK_QUEUE_TTL_MS = 24 * 60 * 60 * 1000;
/** How long after it's made asking the same again returns this one instead of a new answer. */
export const ASK_REPEAT_MS = 10 * 60 * 1000;
/** The dashboard counts as running when it looked for requests this recently. */
export const DASHBOARD_BEAT_MS = 30 * 1000;

/** A question's key: its words, lower case, without punctuation or spacing differences. Pure. */
export function askKey(question: string): string {
  const words = (question.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(' ');
  return createHash('sha256').update(words).digest('hex').slice(0, 24);
}

/** What a made answer is like now, to compare with what it was when made. Pure. */
export function askMadeOf(nb: Notebook): AskMade {
  return {
    title: nb.title,
    statement: nb.statement,
    tags: [...(nb.tags?.added ?? [])].sort(),
    given: (nb.given ?? []).map((g) => `${g.key}:${g.state}`).sort(),
  };
}

/**
 * Why a made answer can't be taken back from Claude, or undefined when it
 * can: it's answered (archive it in sua instead), or the person has touched
 * it since it was made (a note of theirs, a tag, an input given, a new title
 * or statement). sua's own work on it doesn't count. Pure.
 */
export function askUndoBlocked(nb: Notebook, entries: readonly NotebookEntry[], made: AskMade | undefined): string | undefined {
  if (nb.answer?.text) return 'It\'s already answered, so undo won\'t delete it. Archive it in sua if you don\'t want it.';
  if (entries.some((e) => /^you\b/i.test(e.by))) return 'You\'ve added a note or a decision to it since it was made, so undo won\'t delete it. Archive it in sua instead.';
  if (made) {
    const now = askMadeOf(nb);
    const changed = [
      now.title !== made.title ? 'its title' : '',
      now.statement !== made.statement ? 'what it\'s for' : '',
      now.tags.join(',') !== made.tags.join(',') ? 'its tags' : '',
      now.given.join(',') !== made.given.join(',') ? 'what you gave it' : '',
    ].filter(Boolean);
    if (changed.length) return `You've changed ${changed.join(' and ')} since it was made, so undo won't delete it. Archive it in sua instead.`;
  }
  return undefined;
}

/** Whether a notebook has its written result: an answer, a meeting's talking points, a plan, or a decision. Pure. */
export function notebookWritten(nb: Pick<Notebook, 'answer' | 'briefing' | 'plan' | 'status'>): boolean {
  return !!nb.answer?.text || !!nb.briefing?.points.length || !!nb.plan?.items.length || nb.status === 'decided';
}

/**
 * Where an answer is. While work runs: not started, researching, or waiting
 * on you (its next step is yours to take, a step stopped short and asks Try
 * again or Move on, or the next step can't start by itself: see
 * answerWaiting for which and why). Once nothing runs and nothing waits, it
 * has ended: answered (written, every done-when met), answered with gaps
 * (written, one isn't: see criteriaReport), or failed (nothing written). Pure.
 */
export type AnswerStatus = 'not started' | 'researching' | 'waiting on you' | 'answered' | 'answered with gaps' | 'failed';
export function answerStatus(nb: Pick<Notebook, 'answer' | 'briefing' | 'plan' | 'status' | 'steps' | 'criteria'>): AnswerStatus {
  const steps = nb.steps ?? [];
  const written = notebookWritten(nb);
  const ended = (): AnswerStatus => (!written ? 'failed' : (nb.criteria ?? []).every((c) => c.met) ? 'answered' : 'answered with gaps');
  if (steps.some((s) => s.status === 'running')) return 'researching';
  // Decided or stopped: its work is over, whatever steps were left.
  if (nb.status === 'decided' || nb.status === 'stopped') return ended();
  const todo = steps.filter((s) => s.status === 'todo');
  const begun = steps.some((s) => s.status !== 'todo' || s.tries > 0);
  if (!steps.length) return written ? ended() : 'not started';
  // A step that stopped short asks Try again or Move on: not written, it waits on that choice (ADR-0120).
  if (steps.some((s) => s.status === 'stuck')) return written ? ended() : 'waiting on you';
  if (!todo.length) return ended();
  // The next step can't start by itself (no agent, the budget is spent): it waits on you.
  if (todo[0]!.blocked) return 'waiting on you';
  if (!begun) return written ? ended() : 'not started';
  // A step is next but nothing runs: yours (a decision) waits on you; sua's starts on its own.
  return todo[0]!.kind === 'decide' || todo[0]!.kind === 'narrow' ? 'waiting on you' : 'researching';
}

/** A choice sua put in the answer's thread: its button's name and what pressing it does. */
export interface AnswerWaitingOption { label: string; what: string }
/** What an answer is waiting on you for: the step, why, the choices on offer and the thread they are in. */
export interface AnswerWaiting {
  step?: { id: string; title: string; kind: NotebookStep['kind'] };
  reason: string;
  options: AnswerWaitingOption[];
  threadId?: string;
  /** The choices are pressed on the answer's page in sua, not on a card in its thread. */
  onPage?: boolean;
}

/** The agent behind a step's cards (Start, Continue, Try again, Move on) in its thread. */
export const NOTEBOOK_STEP_CARD_AGENT = 'notebook-step';

/** The step cards still waiting for a press in a thread's responses, for one notebook, oldest first. */
export function proposedStepCards(notebookId: string, responses: ReadonlyArray<{ metaJson?: string | null; body: string }>): AnswerWaitingOption[] {
  const out: AnswerWaitingOption[] = [];
  for (const r of responses) {
    if (!r.metaJson) continue;
    try {
      const m = JSON.parse(r.metaJson) as { kind?: string; status?: string; agentId?: string; ctaLabel?: string; rationale?: string; inputs?: Record<string, string> };
      if (m.kind !== 'action' || m.status !== 'proposed' || m.agentId !== NOTEBOOK_STEP_CARD_AGENT || m.inputs?.NOTEBOOK !== notebookId) continue;
      const label = (m.ctaLabel ?? 'Run').trim();
      if (!out.some((o) => o.label === label)) out.push({ label, what: (m.rationale ?? r.body).replace(/\s+/g, ' ').trim() });
    } catch { /* not a card */ }
  }
  return out;
}

/**
 * What an answer waits on you for, or undefined when it isn't waiting: a step
 * that stopped short (Try again / Move on), a next step that can't start by
 * itself, a step that is yours, or a card sua left in its thread (Continue).
 * `responses` are its thread's (nb.conversationId); without them the reason
 * still comes from the steps, with no choices listed. Pure.
 */
export function answerWaiting(nb: Pick<Notebook, 'id' | 'answer' | 'briefing' | 'plan' | 'status' | 'steps' | 'criteria' | 'conversationId'>, responses?: ReadonlyArray<{ metaJson?: string | null; body: string }>): AnswerWaiting | undefined {
  const steps = nb.steps ?? [];
  if (steps.some((s) => s.status === 'running') || nb.status === 'decided' || nb.status === 'stopped') return undefined;
  const state = answerStatus(nb);
  const options = responses ? proposedStepCards(nb.id, responses) : [];
  const thread = nb.conversationId ? { threadId: nb.conversationId } : {};
  const of = (s: NotebookStep) => ({ id: s.id, title: s.title, kind: s.kind });
  const stuck = steps.find((s) => s.status === 'stuck');
  const next = steps.find((s) => s.status === 'todo');
  if (state === 'waiting on you') {
    if (stuck) return { step: of(stuck), reason: `It stopped short${stuck.note ? ` (${stuck.note})` : ''}${stuck.why ? `: ${stuck.why}` : '.'}`, options, ...thread };
    if (next?.blocked) return { step: of(next), reason: `It can't start: ${next.blocked}`, options, ...thread };
    if (next) return { step: of(next), reason: next.kind === 'decide' ? 'This step is the user\'s: choosing from what was found.' : 'This step is the user\'s: narrowing what was found.', options, ...thread };
  }
  // sua left a card and nothing runs (it waits between steps): the press is what it waits on.
  if (state === 'researching' && options.length && next && steps.some((s) => s.status === 'met')) return { step: of(next), reason: 'It is waiting for a press before it goes on.', options, ...thread };
  return undefined;
}

export class NotebookRequestStore {
  private db: DatabaseSync;
  private readonly ownsConnection: boolean;
  constructor(dbPathOrHandle: string | DatabaseSync) {
    if (typeof dbPathOrHandle === 'string') { this.db = openStoreDb(dbPathOrHandle); this.ownsConnection = true; } else { this.db = dbPathOrHandle; this.ownsConnection = false; }
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS notebook_requests (
        id TEXT PRIMARY KEY,
        phase TEXT NOT NULL,
        detail TEXT NOT NULL DEFAULT '',
        error TEXT,
        notebook_id TEXT,
        input_json TEXT NOT NULL DEFAULT '{}',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS notebook_requests_phase ON notebook_requests (phase, created_at);
      CREATE TABLE IF NOT EXISTS notebook_request_watch (id INTEGER PRIMARY KEY CHECK (id = 1), at INTEGER NOT NULL);
    `);
    const cols = new Set((this.db.prepare('PRAGMA table_info(notebook_requests)').all() as Array<{ name: string }>).map((c) => c.name));
    if (!cols.has('ask_key')) this.db.exec('ALTER TABLE notebook_requests ADD COLUMN ask_key TEXT');
    if (!cols.has('made_json')) this.db.exec('ALTER TABLE notebook_requests ADD COLUMN made_json TEXT');
    if (!cols.has('cancel_json')) this.db.exec('ALTER TABLE notebook_requests ADD COLUMN cancel_json TEXT');
    this.db.exec('CREATE INDEX IF NOT EXISTS notebook_requests_key ON notebook_requests (ask_key, created_at)');
  }

  /** The dashboard says it's watching for requests (every few seconds while it runs). */
  beat(now = Date.now()): void {
    this.db.prepare('INSERT INTO notebook_request_watch (id, at) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET at = excluded.at').run(now);
  }

  /** Whether the dashboard is watching for requests now (it looked within DASHBOARD_BEAT_MS). */
  watched(now = Date.now()): boolean {
    const r = this.db.prepare('SELECT at FROM notebook_request_watch WHERE id = 1').get() as { at: number } | undefined;
    return !!r && now - Number(r.at) <= DASHBOARD_BEAT_MS;
  }

  /** The request this question already made or is making: not finished, or made within ASK_REPEAT_MS. */
  forKey(key: string, now = Date.now()): NotebookRequest | undefined {
    const r = this.db.prepare(`SELECT * FROM notebook_requests WHERE ask_key = ? AND cancel_json IS NULL
      AND (phase IN ('queued','drafting','creating') OR (phase = 'ready' AND updated_at >= ?)) ORDER BY created_at DESC LIMIT 1`).get(key, now - ASK_REPEAT_MS) as Record<string, unknown> | undefined;
    return r ? this.row(r) : undefined;
  }

  /** Requests asked from Claude (sua-ask) that aren't made yet, newest first. */
  pendingAsks(): NotebookRequest[] {
    return (this.db.prepare("SELECT * FROM notebook_requests WHERE ask_key IS NOT NULL AND ask_key NOT LIKE 'refresh:%' AND cancel_json IS NULL AND phase IN ('queued','drafting','creating') ORDER BY created_at DESC LIMIT 20").all() as Array<Record<string, unknown>>).map((r) => this.row(r));
  }

  /** Cancel a request nobody has claimed yet; false once the dashboard has it. */
  cancelQueued(id: string, now = Date.now()): boolean {
    const r = this.db.prepare("UPDATE notebook_requests SET phase = 'cancelled', detail = 'Undone before it started: nothing was made.', cancel_json = ?, updated_at = ? WHERE id = ? AND phase = 'queued'")
      .run(JSON.stringify({ at: now, outcome: 'removed' } satisfies AskCancel), now, id);
    return Number(r.changes) === 1;
  }

  /** Ask the dashboard to undo a claimed or made request (stop its research, remove it if untouched). False if already asked. */
  requestCancel(id: string, now = Date.now()): boolean {
    const r = this.db.prepare('UPDATE notebook_requests SET cancel_json = ?, updated_at = ? WHERE id = ? AND cancel_json IS NULL')
      .run(JSON.stringify({ at: now } satisfies AskCancel), now, id);
    return Number(r.changes) === 1;
  }

  /** Made requests with an undo asked for and not handled yet. */
  cancelsToHandle(): NotebookRequest[] {
    return (this.db.prepare("SELECT * FROM notebook_requests WHERE cancel_json IS NOT NULL AND phase = 'ready'").all() as Array<Record<string, unknown>>)
      .map((r) => this.row(r)).filter((r) => !r.cancel?.outcome);
  }

  /** Record how an undo went: removed (the request reads as cancelled), or kept and why. */
  finishCancel(id: string, outcome: 'removed' | 'kept', note: string, now = Date.now()): void {
    const cur = this.get(id);
    if (!cur?.cancel) return;
    const cancel: AskCancel = { ...cur.cancel, outcome, note };
    this.db.prepare('UPDATE notebook_requests SET cancel_json = ?, phase = ?, detail = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(cancel), outcome === 'removed' ? 'cancelled' : cur.phase, outcome === 'removed' ? note : cur.detail, now, id);
  }

  /** What a made answer was like when made, for undo to compare against. */
  setMade(id: string, made: AskMade): void {
    this.db.prepare('UPDATE notebook_requests SET made_json = ? WHERE id = ?').run(JSON.stringify(made), id);
  }

  /** Give up on queued requests older than ASK_QUEUE_TTL_MS (sua wasn't running to make them). */
  expireQueued(now = Date.now()): number {
    const r = this.db.prepare("UPDATE notebook_requests SET phase = 'failed', detail = 'It never started: sua wasn’t running to make it.', error = 'Waited more than a day for sua to start. Ask again.', updated_at = ? WHERE phase = 'queued' AND created_at < ?")
      .run(now, now - ASK_QUEUE_TTL_MS);
    return Number(r.changes);
  }

  /** Queue a request for the dashboard to make. */
  create(input: NotebookRequestInput): NotebookRequest {
    const now = Date.now();
    const id = randomUUID();
    this.db.prepare('INSERT INTO notebook_requests (id, phase, detail, input_json, created_at, updated_at, ask_key) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, 'queued', 'Waiting for the dashboard to make it…', JSON.stringify(input), now, now, input.key ?? null);
    return this.get(id)!;
  }

  /** Claim a queued request for making (only one claimer wins). */
  claim(id: string): boolean {
    const r = this.db.prepare("UPDATE notebook_requests SET phase = 'creating', detail = 'Making the notebook…', updated_at = ? WHERE id = ? AND phase = 'queued'").run(Date.now(), id);
    return Number(r.changes) === 1;
  }

  queued(): NotebookRequest[] {
    return (this.db.prepare("SELECT * FROM notebook_requests WHERE phase = 'queued' ORDER BY created_at").all() as Array<Record<string, unknown>>).map((r) => this.row(r));
  }

  /** Requests a restart interrupted (being drafted or made). */
  unfinished(): NotebookRequest[] {
    return (this.db.prepare(`SELECT * FROM notebook_requests WHERE phase IN ${ACTIVE}`).all() as Array<Record<string, unknown>>).map((r) => this.row(r));
  }

  update(id: string, patch: Partial<Pick<NotebookRequest, 'phase' | 'detail' | 'error' | 'notebookId'>>): void {
    const cur = this.get(id);
    if (!cur) return;
    const next = { ...cur, ...patch };
    this.db.prepare('UPDATE notebook_requests SET phase = ?, detail = ?, error = ?, notebook_id = ?, updated_at = ? WHERE id = ?')
      .run(next.phase, next.detail, next.error ?? null, next.notebookId ?? null, Date.now(), id);
  }

  /** The request an answer was made from, when it was asked for (the latest, if asked twice). */
  forNotebook(notebookId: string): NotebookRequest | undefined {
    const r = this.db.prepare('SELECT * FROM notebook_requests WHERE notebook_id = ? ORDER BY created_at DESC LIMIT 1').get(notebookId) as Record<string, unknown> | undefined;
    return r ? this.row(r) : undefined;
  }

  get(id: string): NotebookRequest | undefined {
    const r = this.db.prepare('SELECT * FROM notebook_requests WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    return r ? this.row(r) : undefined;
  }

  private row(r: Record<string, unknown>): NotebookRequest {
    const json = <T>(v: unknown): T | undefined => { if (typeof v !== 'string' || !v) return undefined; try { return JSON.parse(v) as T; } catch { return undefined; } };
    const input = json<NotebookRequestInput>(r.input_json) ?? {};
    const made = json<AskMade>(r.made_json);
    const cancel = json<AskCancel>(r.cancel_json);
    return {
      id: String(r.id), phase: r.phase as NotebookRequestPhase, detail: String(r.detail ?? ''),
      ...(r.error ? { error: String(r.error) } : {}),
      ...(r.notebook_id ? { notebookId: String(r.notebook_id) } : {}),
      input, ...(made ? { made } : {}), ...(cancel ? { cancel } : {}),
      createdAt: Number(r.created_at), updatedAt: Number(r.updated_at),
    };
  }

  close(): void { if (this.ownsConnection) this.db.close(); }
}

/** Does a notebook from this template need to be told who or what it's about? */
export function templateNeedsSubject(t: NotebookTemplate): boolean {
  return !!t.setup.subject;
}

/**
 * One of your templates, by its id or by words from its name ("company
 * briefing"); archived ones only by exact id, so the error can say so.
 */
export function findNotebookTemplate(store: NotebookStore, ref: string): NotebookTemplate | undefined {
  const want = ref.trim();
  if (!want) return undefined;
  const exact = store.getTemplate(want);
  if (exact) return exact;
  const words = want.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length) return undefined;
  const live = store.listTemplates(200);
  const named = live.find((t) => t.name.toLowerCase() === want.toLowerCase());
  if (named) return named;
  return live.find((t) => { const n = `${t.name} ${t.id}`.toLowerCase(); return words.every((w) => n.includes(w)); });
}

/**
 * Check a request before it's queued: a template that exists, isn't
 * archived, and has its subject; or an ask. Returns the request to queue
 * (the template by its id) or why not.
 */
export function checkNotebookRequest(store: NotebookStore, input: NotebookRequestInput): NotebookRequestInput | { error: string } {
  const template = input.template?.trim() ?? '';
  const ask = input.ask?.replace(/\s+/g, ' ').trim() ?? '';
  const subject = input.subject?.replace(/\s+/g, ' ').trim().slice(0, 80) ?? '';
  const title = input.title?.replace(/\s+/g, ' ').trim().slice(0, 120) ?? '';
  if (!!template === !!ask) return { error: 'Give either template (start from one of their templates; list them with notebook-templates) or ask (what the notebook is for, in a sentence), not both.' };
  const rest = { ...(title ? { title } : {}), ...(input.start ? { start: true } : {}), ...(input.origin ? { origin: input.origin } : {}) };
  if (ask) return { ask: ask.slice(0, 1000), ...rest };
  const t = findNotebookTemplate(store, template);
  if (!t) return { error: `There's no template "${template}". List them with notebook-templates.` };
  if (t.archivedAt) return { error: `The template "${t.name}" is archived. The person can restore it from New notebook → Archived templates.` };
  if (templateNeedsSubject(t) && !subject) return { error: `The template "${t.name}" needs to know ${t.setup.subject!.label.replace(/^./, (c) => c.toLowerCase())} (subject), e.g. "${t.setup.subject!.example}".` };
  return { template: t.id, ...(subject ? { subject } : {}), ...rest };
}

/** What a template is for, in a line each, for a caller choosing one: its goal, steps, page and subject. Pure. */
export function describeNotebookTemplate(t: NotebookTemplate): string {
  const said = (x: string) => x.split(TEMPLATE_SUBJECT).join('<subject>').replace(/\s+/g, ' ').trim();
  const page = t.setup.layout?.preset ? layoutPreset(t.setup.layout.preset)?.label : undefined;
  return [
    `- ${t.id}: ${t.name}`,
    ...(t.setup.statement ? [`  For: ${said(t.setup.statement)}`] : []),
    ...(t.setup.steps.length ? [`  Steps: ${t.setup.steps.map((st) => said(st.title)).join(' → ')}`] : []),
    `  Page: ${page ?? 'chosen when it’s made, to fit what it’s for'}`,
    t.setup.subject ? `  Subject: ${t.setup.subject.label}, e.g. "${t.setup.subject.example}"` : '  Subject: none (every notebook from it is the same)',
    ...(t.setup.asks?.length ? [`  Asks the person for: ${t.setup.asks.map((a) => a.label.split(TEMPLATE_SUBJECT).join('<subject>')).join('; ')}`] : []),
  ].join('\n');
}

type TemplatePurpose = 'meeting' | 'report' | 'plan' | 'choose';
const MEETING_WORDS = /\b(meeting|interview)\b|\b(meet|call|chat|lunch|coffee) with\b|\bbefore (my|our|the|a) (call|meeting|chat)\b/i;
const PLAN_WORDS = /\b(plan|itinerary|trip|schedule for)\b/i;
const REPORT_WORDS = /\b(report|research|answer|find out|understand|brief|briefing|profile|tell me about|learn about|who is|what is|what does|overview of)\b/i;
const CHOOSE_WORDS = /\b(choose|pick|buy|shortlist|compare|decide|find|search|shop|looking for|options|job|role)\b/i;

function purposeOf(text: string): TemplatePurpose | undefined {
  if (MEETING_WORDS.test(text)) return 'meeting';
  if (PLAN_WORDS.test(text)) return 'plan';
  if (REPORT_WORDS.test(text)) return 'report';
  if (CHOOSE_WORDS.test(text)) return 'choose';
  return undefined;
}

const GRAMMAR = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'about', 'your', 'my', 'me', 'our', 'their', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'by', 'or', 'is', 'it', 'something', 'someone']);
const nameWords = (text: string): string[] => (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
  .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
  .filter((w) => w.length >= 3 && !GRAMMAR.has(w));

/**
 * The person's templates an ask fits, closest first (at most two): the same
 * kind of notebook (a meeting, a briefing, a plan, a choice), and for a
 * choice also a word of the template's name ("buy", "job"). No model; a
 * suggestion for the caller to weigh, not a decision. Pure.
 */
export function templatesForAsk(ask: string, templates: readonly NotebookTemplate[]): NotebookTemplate[] {
  const want = purposeOf(ask);
  if (!want) return [];
  const said = new Set(nameWords(ask));
  const scored: Array<{ t: NotebookTemplate; score: number }> = [];
  for (const t of templates) {
    if (t.archivedAt) continue;
    const own = t.setup.layout?.preset === 'dossier' ? 'meeting' : purposeOf(`${t.name} ${t.setup.statement}`) ?? 'choose';
    if (own !== want) continue;
    const shared = nameWords(t.name).filter((w) => said.has(w)).length;
    if (want === 'choose' && shared === 0) continue;
    scored.push({ t, score: shared * 2 + (t.setup.subject ? 1 : 0) + Math.min(t.uses, 5) / 10 });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, 2).map((x) => x.t);
}
