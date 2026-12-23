import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { McpBatchStore, MCP_SUGGESTION_TTL_MS } from './mcp-batches.js';

describe("an MCP App's batches (ADR-0114)", () => {
  it('a suggestion waits as proposed, applies once, undoes once', () => {
    const s = McpBatchStore.fromHandle(new DatabaseSync(':memory:'));
    const b = s.propose('tags', { tags: { 'nb-1': ['pricing'] } }, 1000);
    expect(b).toMatchObject({ status: 'proposed', kind: 'tags', expiresAt: 1000 + MCP_SUGGESTION_TTL_MS });
    expect(s.transition(b.id, 'proposed', 'applied', { added: { 'nb-1': ['pricing'] } }, 2000)).toBe(true);
    expect(s.transition(b.id, 'proposed', 'applied', undefined, 2001)).toBe(false);
    expect(s.get(b.id)!.payload).toEqual({ added: { 'nb-1': ['pricing'] } });
    expect(s.transition(b.id, 'applied', 'undone')).toBe(true);
    expect(s.transition(b.id, 'applied', 'undone')).toBe(false);
  });

  it('a suggestion nobody applied in time expires and can no longer be applied', () => {
    const s = McpBatchStore.fromHandle(new DatabaseSync(':memory:'));
    const b = s.propose('tags', {}, 0, 10);
    expect(s.get(b.id, 10)!.status).toBe('expired');
    expect(s.transition(b.id, 'proposed', 'applied', undefined, 10)).toBe(false);
    expect(s.prune(10 + 24 * 60 * 60 * 1000 + 1)).toBe(1);
    expect(s.get(b.id)).toBeUndefined();
  });

  it('a change made at once is recorded applied, with no expiry', () => {
    const s = McpBatchStore.fromHandle(new DatabaseSync(':memory:'));
    const b = s.record('note', { notebookId: 'nb-1', entryId: 'e-1' }, 5);
    expect(b).toEqual({ id: b.id, createdAt: 5, status: 'applied', kind: 'note', payload: { notebookId: 'nb-1', entryId: 'e-1' } });
  });
});
