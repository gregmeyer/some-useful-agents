/**
 * Replies sent from Claude (the MCP tool sua-reply). The MCP server runs no
 * agents, so it queues each reply in the shared database; here the dashboard
 * puts it in its thread as the person's reply and has sua answer it, the same
 * as a reply typed in sua (addInboxReply). A note in the thread says it came
 * from Claude, so the thread shows where each of your replies was written.
 */
import { MCP_REPLY_TTL_MS, McpBatchStore } from '@some-useful-agents/core';
import type { getContext } from '../context.js';
import { addInboxReply } from '../routes/inbox.js';
import { publishInboxEvent } from '../routes/inbox-shared.js';

type Ctx = ReturnType<typeof getContext>;

/** Deliver each queued reply once: into its thread, or dropped with why (too old, or its thread is gone). How many were delivered. */
export function deliverQueuedReplies(ctx: Ctx, now = Date.now()): number {
  let sent = 0;
  let batches: McpBatchStore;
  try { batches = McpBatchStore.fromHandle(ctx.runStore.databaseHandle()); } catch { return 0; }
  for (const b of batches.queuedReplies()) {
    const threadId = String(b.payload.threadId ?? '');
    const body = String(b.payload.body ?? '');
    if (now - b.createdAt > MCP_REPLY_TTL_MS) { batches.settleReply(b.id, 'dropped', 'It waited more than a day for sua to open.', now); continue; }
    // Settled first, so a reply is never delivered twice (and an undo that got there first wins).
    if (!batches.settleReply(b.id, 'sent', undefined, now)) continue;
    const out = addInboxReply(ctx, threadId, body);
    if (!out.ok) { batches.dropSentReply(b.id, 'dropped', out.message); continue; }
    try {
      const note = ctx.inboxStore?.addResponse(threadId, 'system', 'That reply was sent from Claude.');
      if (note) publishInboxEvent(ctx, threadId, 'message:created', { responseId: note.id, role: 'system', body: note.body, createdAt: note.createdAt });
    } catch { /* the reply itself is in */ }
    sent++;
  }
  return sent;
}

/** Look for replies sent from Claude every couple of seconds (the timer never keeps the process alive). */
export function watchQueuedReplies(ctx: Ctx, everyMs = 2000): () => void {
  const tick = () => { try { deliverQueuedReplies(ctx); } catch { /* no table yet */ } };
  tick();
  const t = setInterval(tick, everyMs);
  t.unref?.();
  return () => clearInterval(t);
}
