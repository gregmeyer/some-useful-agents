/**
 * Changes made from an MCP App, each one batch with one undo id (ADR-0114).
 * A suggestion is kept here first as `proposed` (it saves nothing to the
 * notebooks), so the card that shows it can apply it from any process that
 * serves sua's MCP tools; it expires if nobody applies it. Applied, the batch
 * records exactly what it added, so undo takes away only that.
 */
import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

export type McpBatchStatus = 'proposed' | 'applied' | 'undone' | 'expired';
export type McpBatchKind = 'tags' | 'note' | 'ask' | 'reply' | 'act';

/** How long a reply sent from Claude waits for the dashboard to deliver it before it's dropped. */
export const MCP_REPLY_TTL_MS = 24 * 60 * 60 * 1000;

export interface McpBatch {
  id: string;
  createdAt: number;
  expiresAt?: number;
  status: McpBatchStatus;
  kind: McpBatchKind;
  /** What the batch holds: the suggestion while proposed, then what it changed. */
  payload: Record<string, unknown>;
}

/** How long a suggestion waits for Apply. */
export const MCP_SUGGESTION_TTL_MS = 30 * 60 * 1000;

interface Row { id: string; created_at: number; expires_at: number | null; status: string; kind: string; payload_json: string }

export class McpBatchStore {
  constructor(private readonly db: DatabaseSync) {
    this.db.exec(`CREATE TABLE IF NOT EXISTS mcp_batches (
      id TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      expires_at INTEGER,
      status TEXT NOT NULL,
      kind TEXT NOT NULL,
      payload_json TEXT NOT NULL
    )`);
  }

  static fromHandle(db: DatabaseSync): McpBatchStore {
    return new McpBatchStore(db);
  }

  /** A suggestion, kept until it's applied or it expires. */
  propose(kind: McpBatchKind, payload: Record<string, unknown>, now = Date.now(), ttlMs = MCP_SUGGESTION_TTL_MS): McpBatch {
    const id = `b_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
    this.db.prepare('INSERT INTO mcp_batches (id, created_at, expires_at, status, kind, payload_json) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, now, now + ttlMs, 'proposed', kind, JSON.stringify(payload));
    return this.get(id, now)!;
  }

  /** A change made at once (a note), already applied. */
  record(kind: McpBatchKind, payload: Record<string, unknown>, now = Date.now()): McpBatch {
    const id = `b_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
    this.db.prepare('INSERT INTO mcp_batches (id, created_at, expires_at, status, kind, payload_json) VALUES (?, ?, NULL, ?, ?, ?)')
      .run(id, now, 'applied', kind, JSON.stringify(payload));
    return this.get(id, now)!;
  }

  /** One batch; a proposed one past its time reads as expired. */
  get(id: string, now = Date.now()): McpBatch | undefined {
    const r = this.db.prepare('SELECT * FROM mcp_batches WHERE id = ?').get(id) as Row | undefined;
    if (!r) return undefined;
    const status = (r.status === 'proposed' && r.expires_at !== null && r.expires_at <= now ? 'expired' : r.status) as McpBatchStatus;
    let payload: Record<string, unknown> = {};
    try { payload = JSON.parse(r.payload_json) as Record<string, unknown>; } catch { /* kept empty */ }
    return { id: r.id, createdAt: r.created_at, ...(r.expires_at !== null ? { expiresAt: r.expires_at } : {}), status, kind: r.kind as McpBatchKind, payload };
  }

  /**
   * Move a batch from one status to the next, with what it now holds. False
   * when it isn't in `from` any more (applied twice, undone twice, expired),
   * so two clicks never apply or undo it twice.
   */
  transition(id: string, from: McpBatchStatus, to: McpBatchStatus, payload?: Record<string, unknown>, now = Date.now()): boolean {
    const r = this.db.prepare(`UPDATE mcp_batches SET status = ?, payload_json = COALESCE(?, payload_json)
      WHERE id = ? AND status = ? AND (? != 'proposed' OR expires_at IS NULL OR expires_at > ?)`)
      .run(to, payload ? JSON.stringify(payload) : null, id, from, from, now);
    return Number(r.changes) === 1;
  }

  /** The undo batch of an answer asked for from Claude (sua-ask), by its request. */
  forRequest(requestId: string): McpBatch | undefined {
    const r = this.db.prepare("SELECT id FROM mcp_batches WHERE kind = 'ask' AND json_extract(payload_json, '$.requestId') = ? ORDER BY created_at DESC LIMIT 1").get(requestId) as { id: string } | undefined;
    return r ? this.get(r.id) : undefined;
  }

  /**
   * Replies sent from Claude (sua-reply) that the dashboard hasn't put in
   * their threads yet, oldest first. The MCP server runs no agents, so a
   * reply waits here for the dashboard, which adds it and has sua answer.
   */
  queuedReplies(): McpBatch[] {
    const rows = this.db.prepare("SELECT id FROM mcp_batches WHERE kind = 'reply' AND status = 'applied' AND json_extract(payload_json, '$.state') = 'queued' ORDER BY created_at").all() as Array<{ id: string }>;
    return rows.map((r) => this.get(r.id)).filter((b): b is McpBatch => !!b);
  }

  /** Mark a queued reply delivered (`sent`) or given up on (`dropped`, with why). False when it's no longer queued (undone, or settled already), so it's never delivered twice. */
  settleReply(id: string, state: 'sent' | 'dropped', why?: string, now = Date.now()): boolean {
    const r = this.db.prepare(`UPDATE mcp_batches SET payload_json = json_set(payload_json, '$.state', ?, '$.settledAt', ?, '$.why', ?)
      WHERE id = ? AND kind = 'reply' AND status = 'applied' AND json_extract(payload_json, '$.state') = 'queued'`).run(state, now, why ?? null, id);
    return Number(r.changes) === 1;
  }

  /** A reply marked sent that its thread then refused (the thread is gone): recorded as dropped, with why. */
  dropSentReply(id: string, state: 'dropped', why: string): void {
    this.db.prepare("UPDATE mcp_batches SET payload_json = json_set(payload_json, '$.state', ?, '$.why', ?) WHERE id = ? AND kind = 'reply'").run(state, why, id);
  }

  /**
   * Presses on the thread card in Claude (Run or Skip on a proposed action)
   * that the dashboard hasn't carried out yet, oldest first. Queued the same
   * way a reply is: the dashboard is what runs things.
   */
  queuedActs(): McpBatch[] {
    const rows = this.db.prepare("SELECT id FROM mcp_batches WHERE kind = 'act' AND status = 'applied' AND json_extract(payload_json, '$.state') = 'queued' ORDER BY created_at").all() as Array<{ id: string }>;
    return rows.map((r) => this.get(r.id)).filter((b): b is McpBatch => !!b);
  }

  /** Mark a queued press carried out (`done`, with what happened) or given up on (`dropped`). False when it's no longer queued, so it's never carried out twice. */
  settleAct(id: string, state: 'done' | 'dropped', why?: string, now = Date.now()): boolean {
    const r = this.db.prepare(`UPDATE mcp_batches SET payload_json = json_set(payload_json, '$.state', ?, '$.settledAt', ?, '$.why', ?)
      WHERE id = ? AND kind = 'act' AND status = 'applied' AND json_extract(payload_json, '$.state') = 'queued'`).run(state, now, why ?? null, id);
    return Number(r.changes) === 1;
  }

  /** The latest thing done to a thread from Claude since `since` (a reply, or a press on its card), if any: sua's answer to it is worth waiting for. */
  changeFor(threadId: string, since = 0): McpBatch | undefined {
    const r = this.db.prepare("SELECT id FROM mcp_batches WHERE kind IN ('reply', 'act') AND status = 'applied' AND json_extract(payload_json, '$.threadId') = ? AND created_at >= ? ORDER BY created_at DESC LIMIT 1").get(threadId, since) as { id: string } | undefined;
    return r ? this.get(r.id) : undefined;
  }

  /** The latest reply sent from Claude to a thread since `since` (not undone), if any. */
  replyFor(threadId: string, since = 0): McpBatch | undefined {
    const r = this.db.prepare("SELECT id FROM mcp_batches WHERE kind = 'reply' AND status = 'applied' AND json_extract(payload_json, '$.threadId') = ? AND created_at >= ? ORDER BY created_at DESC LIMIT 1").get(threadId, since) as { id: string } | undefined;
    return r ? this.get(r.id) : undefined;
  }

  /** Run `fn` in one transaction on this database: all of it is saved, or none. */
  transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const out = fn();
      this.db.exec('COMMIT');
      return out;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  /** Forget proposed batches that expired more than a day ago. */
  prune(now = Date.now()): number {
    const r = this.db.prepare("DELETE FROM mcp_batches WHERE status = 'proposed' AND expires_at IS NOT NULL AND expires_at < ?").run(now - 24 * 60 * 60 * 1000);
    return Number(r.changes);
  }
}
