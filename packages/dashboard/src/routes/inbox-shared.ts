import { type Request } from 'express';
import {
  type InboxActionMeta,
  type InboxResponse,
  type InboxResponseRole,
  type InboxStore,
  type TriageLearning,
  budgetTranscript,
  droppedNote,
  takeWithinBudget,
  stripInlineWidgets,
  threadAsk,
} from '@some-useful-agents/core';
import { getContext } from '../context.js';
import { GLOBAL_INBOX_CHANNEL } from '../lib/inbox-event-bus.js';

/** A thread's latest reply and proposed actions, for one-line previews. */
export interface InboxRowPreviewPayload {
  /** Most recent non-action response, or undefined when none exists. */
  latestResponse?: { role: InboxResponseRole; body: string; createdAt: number };
  /** Count + first agent of the thread's proposed action cards. */
  proposedActions?: { count: number; firstAgentId?: string };
}

export const PENDING_USER_REPLY_WINDOW_MS = 30_000;

/**
 * Max characters in an auto-derived title. The inbox-list grid is
 * tight enough that anything past this gets ellipsized anyway, so we
 * truncate at the route layer with a trailing ellipsis instead of
 * relying on CSS overflow alone.
 */
export const TITLE_FROM_BODY_MAX = 60;

/**
 * Squash a freeform reply body into a single-line title. Replaces
 * whitespace runs (incl. newlines) with single spaces, trims, and
 * truncates with an ellipsis past TITLE_FROM_BODY_MAX. Returns the
 * original (trimmed) body when it's already short enough.
 */
export function deriveTitleFromBody(body: string): string {
  const single = body.replace(/\s+/g, ' ').trim();
  if (single.length <= TITLE_FROM_BODY_MAX) return single;
  return single.slice(0, TITLE_FROM_BODY_MAX - 1).trimEnd() + '…';
}

/**
 * Agent ids that are themselves part of the inbox-triage scaffolding —
 * they exist to make triage work, not as candidates to recommend back
 * to the operator. `agent-catalog-search` filters these out of its
 * result set so "find me an agent that does X" never proposes a system
 * agent. Kept here (vs in the YAML) so the list stays in sync with the
 * allowlist as new sub-agents are added.
 */
export { SYSTEM_AGENT_IDS } from '@some-useful-agents/core';

/** The inbox-triage system agent id. Lives here (the leaf) because both the
 *  catalog and the engine reference it. */
export const TRIAGE_AGENT_ID = 'inbox-triage';

/**
 * Thin wrapper around `ctx.inboxEventBus.publish`. Swallows errors so
 * a misbehaving subscriber can't break a route. Bus presence is
 * optional — the inbox surface works without it (modal falls back to
 * the 1.5s fragment poll).
 */
export function publishInboxEvent(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  type: string,
  data: Record<string, unknown>,
): void {
  if (!ctx.inboxEventBus) return;
  try { ctx.inboxEventBus.publish(messageId, { type, data }); }
  catch { /* telemetry path — never break a route */ }
}

/**
 * Publish a coarse `inbox:changed` event to the global channel so the
 * cross-app badge + live list can react without a full-page poll. Called
 * explicitly at the state-change sites (thread created, status changed) —
 * deliberately NOT fanned out automatically inside `publishInboxEvent`,
 * because (a) the per-token `triage:token` stream would flood the global
 * channel's ring buffer, and (b) several mutations (dismiss, resolve,
 * bulk-dismiss, new-thread `add`) touch the store WITHOUT a matching
 * `publishInboxEvent`, so a filter there would miss exactly the events the
 * list most needs. The event is only a "something changed, id=X → status"
 * wake signal; clients refetch the count / rows fragment from source.
 */
export function publishInboxChanged(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  status?: string,
): void {
  if (!ctx.inboxEventBus) return;
  try {
    ctx.inboxEventBus.publish(GLOBAL_INBOX_CHANNEL, {
      type: 'inbox:changed',
      data: status === undefined ? { id: messageId } : { id: messageId, status },
    });
  } catch { /* telemetry path — never break a route */ }
}

/**
 * Is autonomous triage paused for this thread (operator hit Stop)?
 * The persisted `paused` column is authoritative — it survives dashboard
 * restarts, so the sweeper can't re-engage a silenced thread after a
 * reboot. The in-memory stop set remains as a same-process fast path
 * (and covers the instant between the Stop click and the row update).
 * Fails open to "not paused" on a store hiccup — the engine's other
 * guards (turn cap, action cap) still bound the loop.
 */
export function isTriagePaused(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
): boolean {
  if (ctx.inboxTriageStopped?.has(messageId)) return true;
  try {
    return ctx.inboxStore?.get(messageId)?.paused ?? false;
  } catch {
    return false;
  }
}

/**
 * Add a `system`-role message AND publish the `message:created` SSE event so an
 * open modal refreshes live. Every triage system note must go through this — a
 * bare `addResponse` leaves the message invisible until a manual page refresh
 * (the bug where triage "finished" but the thread didn't update).
 */
export function addSystemMessage(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  body: string,
  metaJson?: string,
): InboxResponse {
  const reply = ctx.inboxStore!.addResponse(messageId, 'system', body, metaJson);
  publishInboxEvent(ctx, messageId, 'message:created', {
    responseId: reply.id, role: 'system', body: reply.body, createdAt: reply.createdAt,
  });
  return reply;
}

/**
 * The status a thread settles in after sua has had its say: `awaiting_user` only when it asks you
 * something (a card, buttons, a question, a note to reply; core threadAsk), else `triaged`, so a
 * reply that only reports back doesn't count as needing you.
 */
export function waitingStatus(store: InboxStore, messageId: string): 'awaiting_user' | 'triaged' {
  const message = store.get(messageId);
  // Asked as if waiting: the question is whether this turn leaves you something to do.
  return message && threadAsk({ ...message, status: 'awaiting_user' }, store.listResponses(messageId)) ? 'awaiting_user' : 'triaged';
}

/** Re-settle a thread waiting on you that no longer asks anything (its last card was skipped). */
export function settleWaitingThread(ctx: ReturnType<typeof getContext>, messageId: string): void {
  const store = ctx.inboxStore;
  if (!store || store.get(messageId)?.status !== 'awaiting_user') return;
  if (waitingStatus(store, messageId) === 'awaiting_user') return;
  store.updateStatus(messageId, 'triaged');
  publishInboxChanged(ctx, messageId, 'triaged');
}

/**
 * A card in a thread has finished (or the work it started has): the thread
 * is settled again. It stays waiting on you only if it still asks something
 * (another card, a question); a reply's "waiting for you: …" chip, which
 * promised that work, goes once no card is proposed or running. Without
 * this a thread kept saying it was your turn after its refresh had finished.
 * `stillWorking`: the card started work that runs on (an update of several
 * steps): the chip stays until that ends and this is called again.
 * `waitsOnPerson`: its answer has a step that is the person's (a pick to make,
 * a step that stopped short): it is their turn whatever the thread's last words.
 */
export function settleAfterAction(ctx: ReturnType<typeof getContext>, messageId: string, opts: { stillWorking?: boolean; waitsOnPerson?: boolean } = {}): void {
  const store = ctx.inboxStore;
  if (!store?.get(messageId)) return;
  const responses = store.listResponses(messageId);
  const metaOf = (r: InboxResponse): Record<string, unknown> | undefined => { try { return r.metaJson ? JSON.parse(r.metaJson) as Record<string, unknown> : undefined; } catch { return undefined; } };
  // Work is still under way: nothing is settled until it ends (and this is called again).
  if (opts.stillWorking) return;
  const pending = responses.some((r) => { const m = metaOf(r); return m?.kind === 'action' && (m.status === 'proposed' || m.status === 'running'); });
  if (!pending) {
    for (const r of responses) {
      const m = metaOf(r);
      if (r.role !== 'triage' || !m || typeof m.commitmentSummary !== 'string') continue;
      const { commitmentSummary: _done, ...kept } = m;
      store.updateResponse(r.id, { metaJson: Object.keys(kept).length ? JSON.stringify(kept) : null });
    }
  }
  if (opts.waitsOnPerson) return;
  settleWaitingThread(ctx, messageId);
}

/** Humanize an inbox status for the thread-summary block. */
export function humanInboxStatus(status: string): string {
  switch (status) {
    case 'awaiting_user': return 'Your turn';
    case 'triaged': return 'Answered';
    case 'run-failure': return 'Run failure';
    default: return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
}

/** Collapse whitespace and clip to `max` chars with an ellipsis. */
export function summarizeInline(text: string | undefined, max = 180): string | undefined {
  const single = (text ?? '').replace(/\s+/g, ' ').trim();
  if (!single) return undefined;
  if (single.length <= max) return single;
  return single.slice(0, max - 1).trimEnd() + '…';
}

/**
 * The operator's most recent real ask in the thread — the authoritative
 * "current intent" for triage. Scans responses newest-first for a `user`
 * row, skipping the synthetic "Ask triage" marker. Returns undefined when
 * the operator hasn't replied yet (triage is the first responder), in
 * which case the original message body is the only intent on record.
 *
 * Triage gets this as a first-class `CURRENT_REQUEST` input so a mid-thread
 * pivot ("actually, run the HN summary instead") wins over the frozen
 * original `MESSAGE_BODY`, which never changes after the thread is created.
 */
export function latestUserRequest(responses: readonly InboxResponse[]): string | undefined {
  for (let i = responses.length - 1; i >= 0; i -= 1) {
    const response = responses[i];
    if (response.role !== 'user') continue;
    const body = response.body.trim();
    if (body === '(Asked triage to take another look.)') continue;
    if (!body) continue;
    return body;
  }
  return undefined;
}

/**
 * Current wall-clock time as an ISO 8601 string WITH the machine's local UTC
 * offset (e.g. `2026-06-14T14:50:00-07:00`), not the `Z`/UTC form. sua is
 * local-first, so the dashboard process timezone IS the operator's, which
 * lets triage turn relative phrasing ("before 4:30pm today", "tomorrow 9am")
 * into a correct absolute timestamp it can hand to a reminder agent. The
 * offset form round-trips through Swift's ISO8601DateFormatter (it accepts
 * `.withInternetDateTime` offsets), so the computed due-date lands correctly.
 * Takes an optional `now` so the formatting is unit-testable.
 */
export function localIsoNow(now: Date = new Date()): string {
  const offsetMin = -now.getTimezoneOffset(); // minutes east of UTC
  const sign = offsetMin >= 0 ? '+' : '-';
  const pad = (n: number): string => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const local = new Date(now.getTime() + offsetMin * 60_000).toISOString().slice(0, 19);
  return `${local}${sign}${pad(offsetMin / 60)}:${pad(offsetMin % 60)}`;
}

/** Parse a message's contextJson into a plain object (empty on absent/invalid). */
export function normalizeContextJson(raw: string | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/** Retarget a thread: point its agent link at `agentId`, recording provenance. */
export function updateThreadAgentLink(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  agentId: string,
): void {
  if (!ctx.inboxStore) return;
  const message = ctx.inboxStore.get(messageId);
  if (!message) return;
  const context = normalizeContextJson(message.contextJson);
  ctx.inboxStore.updateMessage(messageId, {
    agentId,
    contextJson: JSON.stringify({ ...context, linkedAgentId: agentId, linkedAt: Date.now() }),
  });
}

export function parseFlash(req: Request): { kind: 'ok' | 'error' | 'info'; message: string } | undefined {
  if (typeof req.query.ok === 'string') return { kind: 'ok', message: req.query.ok };
  if (typeof req.query.error === 'string') return { kind: 'error', message: req.query.error };
  if (typeof req.query.info === 'string') return { kind: 'info', message: req.query.info };
  return undefined;
}

export function isAjax(req: Request): boolean {
  const xrw = req.get('x-requested-with');
  if (xrw && xrw.toLowerCase() === 'fetch') return true;
  const accept = req.get('accept') ?? '';
  return accept.includes('application/json');
}

/**
 * Parse the `meta_json` payload of an `action`-role response. Returns
 * null when the row isn't an action or the meta is missing / malformed —
 * callers treat that as "not an actionable action."
 */
export function parseActionMeta(r: InboxResponse): InboxActionMeta | null {
  if (r.role !== 'action' || !r.metaJson) return null;
  try {
    const parsed = JSON.parse(r.metaJson) as Partial<InboxActionMeta>;
    if (parsed && parsed.kind === 'action' && typeof parsed.agentId === 'string' && typeof parsed.status === 'string') {
      return parsed as InboxActionMeta;
    }
  } catch { /* swallow */ }
  return null;
}

/**
 * Compute a thread's list-row preview in one pass: the latest non-action
 * response (role + body + time) and a count of still-proposed action cards.
 * Shared by the inbox list (`buildInboxListView`) and the home cadence feed
 * (`buildHomeFeedData`) so the two previews never drift. One `listResponses`
 * roundtrip per row — the same cost the inbox list already pays.
 */
export function buildRowPreview(store: InboxStore, messageId: string): InboxRowPreviewPayload {
  const responses = store.listResponses(messageId);
  let latest: { role: 'user' | 'triage' | 'system'; body: string; createdAt: number } | undefined;
  let proposedCount = 0;
  let firstProposedAgentId: string | undefined;
  // Newest-first: listResponses returns ascending by created_at.
  for (let i = responses.length - 1; i >= 0; i--) {
    const resp = responses[i];
    if (resp.role !== 'action' && !latest && (resp.role === 'user' || resp.role === 'triage' || resp.role === 'system')) {
      latest = { role: resp.role, body: resp.body, createdAt: resp.createdAt };
    }
    if (resp.role === 'action') {
      const meta = parseActionMeta(resp);
      if (meta?.status === 'proposed') {
        proposedCount += 1;
        if (!firstProposedAgentId) firstProposedAgentId = meta.agentId;
      }
    }
    if (latest && proposedCount > 0) break;
  }
  return {
    latestResponse: latest,
    proposedActions: proposedCount > 0 ? { count: proposedCount, firstAgentId: firstProposedAgentId } : undefined,
  };
}

export function stableStringifyInputs(inputs: Record<string, string>): string {
  return JSON.stringify(
    Object.keys(inputs)
      .sort()
      .reduce<Record<string, string>>((acc, key) => {
        acc[key] = inputs[key];
        return acc;
      }, {}),
  );
}

export const TRIAGE_REJECTION_RECOVERY_NOTE =
  'The proposed action was rejected before execution. Choose a different next step or offer alternatives/links instead of retrying the same action.';

/** Byte budget for the RELEVANT_LEARNINGS prompt block (after the top-K cap). */
export const LEARNINGS_PROMPT_BUDGET = 1500;

/**
 * Byte budget for the thread replayed into triage (CONVERSATION). The thread
 * used to be replayed whole; a long one crowded the rest of the prompt. The
 * most recent turns are kept, and a note says how many earlier ones were
 * left out (the original ask is always in MESSAGE_BODY, and the latest one
 * in CURRENT_REQUEST). Same budget rule as agent conversations (core
 * transcript.ts).
 */
export const CONVERSATION_PROMPT_BUDGET = 16 * 1024;
/** Per-entry cap inside the replay, so one huge entry can't take the budget. */
export const CONVERSATION_ENTRY_MAX_CHARS = 4000;

/**
 * Render retrieved lessons as a numbered plain-text block for the triage
 * prompt: `N. [category] lesson`. Already top-K capped by the store query;
 * this trims to a byte budget so a burst of lessons can't bloat the prompt.
 * Returns '' for an empty list (the kernel section then no-ops).
 */
export function formatLearnings(learnings: readonly TriageLearning[]): string {
  return takeWithinBudget(
    learnings.map((l, i) => `${i + 1}. ${l.category ? `[${l.category}] ` : ''}${l.lesson}`),
    LEARNINGS_PROMPT_BUDGET,
  ).join('\n');
}

/** "just now", "12m ago", "7h ago", "3d ago". Pure. */
export function howLongAgo(at: number, now: number): string {
  const min = Math.max(0, Math.round((now - at) / 60_000));
  if (min < 1) return 'just now';
  if (min < 60) return `${String(min)}m ago`;
  const h = Math.round(min / 60);
  return h < 48 ? `${String(h)}h ago` : `${String(Math.round(h / 24))}d ago`;
}

/** When the person last wrote in the thread, if they have. Pure. */
export function latestAskAt(responses: readonly Pick<InboxResponse, 'role' | 'createdAt'>[]): number | undefined {
  let at: number | undefined;
  for (const r of responses) if (r.role === 'user' && (at === undefined || r.createdAt > at)) at = r.createdAt;
  return at;
}

/**
 * The thread as `[role] body` lines, oldest first, for triage and the
 * learning extractor. Action rows carry their structured status so the model
 * sees what already ran rather than just the rationale. Budgeted: see
 * CONVERSATION_PROMPT_BUDGET.
 */
export function formatConversationSnapshot(
  responses: readonly InboxResponse[],
  maxBytes: number = CONVERSATION_PROMPT_BUDGET,
  now: number = Date.now(),
): string {
  // A failure from before what they last asked is history, not news: it says how long ago, and that it came before.
  const latestAsk = latestAskAt(responses);
  const entries = responses.map((r) => {
    if (r.role === 'action') {
      const m = parseActionMeta(r);
      const failed = m?.status === 'failed' || m?.status === 'refused';
      const when = failed ? `; ${howLongAgo(r.createdAt, now)}${latestAsk !== undefined && r.createdAt < latestAsk ? '; before your latest ask' : ''}` : '';
      const why = failed && m.refusalReason ? `; why=${m.refusalReason.slice(0, 200)}${when}` : when;
      const waiting = m?.status === 'proposed' && m.waitingFor ? `; approved, waiting for ${m.waitingFor}` : '';
      const suffix = m ? ` (status=${m.status}${m.resultSummary ? `; result=${m.resultSummary.slice(0, 200)}` : ''}${m.notebookFiled ? `; already filed in the notebook: ${m.notebookFiled.slice(0, 200)}` : ''}${why}${waiting})` : '';
      return `[action] ${r.body}${suffix}`;
    }
    // A widget's JSON is noise here; what the person picked from it is their next message.
    return `[${r.role}] ${stripInlineWidgets(r.body)}`;
  });
  const note = (n: number) => droppedNote(n, 'entry', 'entries');
  // Reserve room for the note so adding it can't push the block past budget.
  const { lines, dropped } = budgetTranscript(entries, {
    maxBytes: maxBytes - Buffer.byteLength(note(entries.length)) - 1,
    lineMaxChars: CONVERSATION_ENTRY_MAX_CHARS,
  });
  return dropped > 0 ? [note(dropped), ...lines].join('\n') : lines.join('\n');
}
