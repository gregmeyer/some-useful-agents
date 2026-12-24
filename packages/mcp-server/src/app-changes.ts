/**
 * What sua's MCP App changes (ADR-0114), each change one batch with one undo
 * id:
 *
 * - sua-suggest-tags: Claude proposes tags for answers, each with a reason.
 *   It saves nothing to the answers: the suggestion is kept as a proposed
 *   batch, and the card draws it with Apply. Served with sua-app-apply only.
 * - sua-app-apply: only the card calls it (visibility ["app"]), when you
 *   press Apply, with the tags you kept. It adds them in one transaction and
 *   records exactly which ones it added. Served only to a client that draws
 *   app pages, so no other client sees a tool that saves on its own.
 * - sua-undo: takes back one batch: the tags it added, the note, or an
 *   answer asked for from Claude (sua-ask; app-ask.ts).
 * - sua-add-note: adds your note to an answer, as one batch.
 */
import { z } from 'zod';
import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer, RegisteredTool } from '@modelcontextprotocol/server';
import {
  MAX_USER_TAGS,
  cleanTag,
  notebookTags,
  type McpBatchStore,
  type NotebookRequestStore,
  type NotebookStore,
} from '@some-useful-agents/core';
import { CARD_URI, DATA_FENCE, itemId, parseItemId } from './app-ids.js';
import { undoAsk } from './app-ask.js';
import { undoReply } from './app-reply.js';

export interface AppChangeOptions {
  notebooks: NotebookStore;
  batches: McpBatchStore;
  /** Asked-for answers (sua-ask), so undo can take one back. */
  requests?: NotebookRequestStore;
  /** Register sua-app-apply (a client that draws app pages calls it from the card). */
  withApply?: boolean;
}

/** Most answers one suggestion covers, and tags per answer: the card shows them all, with no scrolling. */
export const SUGGEST_MAX_ANSWERS = 5;
export const SUGGEST_MAX_TAGS = 3;

/** Who a note added from Claude is by. */
export const NOTE_BY = 'you (via Claude)';

const text = (t: string) => ({ type: 'text' as const, text: t });
const fail = (t: string) => ({ content: [text(t)], isError: true });
const clip = (s: string, n: number) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, '')}…`; };

interface SuggestedTag { tag: string; why: string; used: number }
interface SuggestedAnswer { notebookId: string; title: string; has: string[]; tags: SuggestedTag[] }

/** How many answers use each tag now, so a suggestion can say which are already in use. */
function tagUse(notebooks: NotebookStore): Map<string, number> {
  const use = new Map<string, number>();
  for (const nb of notebooks.list()) for (const t of notebookTags(nb)) use.set(t, (use.get(t) ?? 0) + 1);
  return use;
}

/** Room for tags of your own on an answer. */
const room = (nb: { tags?: { added: string[] } }) => MAX_USER_TAGS - (nb.tags?.added.length ?? 0);

export function registerAppChangeTools(server: McpServer, opts: AppChangeOptions): { apply?: RegisteredTool; suggest?: RegisteredTool } {
  const { notebooks, batches } = opts;

  // Suggestions only where the card can apply them: anywhere else one would be a dead end.
  let suggest: RegisteredTool | undefined;
  if (opts.withApply) suggest = registerAppTool(server,
    'sua-suggest-tags',
    {
      title: 'Suggest tags for answers',
      description:
        'Suggest tags for sua answers, each with a one-line reason, for the user to approve. Saves nothing: it draws a card where the user keeps or drops each tag and presses Apply. ' +
        `Use it when the user asks to tag, sort or group their answers. At most ${String(SUGGEST_MAX_ANSWERS)} answers and ${String(SUGGEST_MAX_TAGS)} tags each; prefer tags already in use (sua-find lists each answer's tags). ` +
        'Don\'t use it to add tags without asking, and don\'t call it again to apply: only the card\'s Apply saves.',
      inputSchema: {
        answers: z.array(z.object({
          id: z.string().max(200).describe('An answer ID from sua-find (nb:…).'),
          tags: z.array(z.object({
            tag: z.string().max(40).describe('1 to 3 plain words, lower case.'),
            why: z.string().max(200).describe('Why this tag fits this answer, in one line.'),
          })).min(1).max(SUGGEST_MAX_TAGS),
        })).min(1).max(SUGGEST_MAX_ANSWERS),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: { ui: { resourceUri: CARD_URI } },
    },
    async ({ answers }) => {
      const use = tagUse(notebooks);
      const skipped: string[] = [];
      const items: SuggestedAnswer[] = [];
      for (const a of answers) {
        const ref = parseItemId(a.id);
        const nb = ref?.kind === 'answer' ? notebooks.get(ref.id) : undefined;
        if (!nb) { skipped.push(`${a.id}: no such answer`); continue; }
        const has = notebookTags(nb);
        const tags: SuggestedTag[] = [];
        for (const t of a.tags) {
          const tag = cleanTag(t.tag);
          if (!tag) { skipped.push(`"${t.tag}" on ${a.id}: a tag is 1 to 3 plain words, at most 24 characters`); continue; }
          if (has.includes(tag) || tags.some((x) => x.tag === tag)) continue;
          tags.push({ tag, why: clip(t.why, 200), used: use.get(tag) ?? 0 });
        }
        const fits = tags.slice(0, Math.max(0, room(nb)));
        if (fits.length < tags.length) skipped.push(`${a.id}: has ${String(MAX_USER_TAGS)} tags of yours already`);
        if (fits.length) items.push({ notebookId: nb.id, title: clip(nb.title, 160), has, tags: fits });
      }
      if (!items.length) return fail(`Nothing to suggest: ${skipped.join('; ') || 'every tag is already on its answer'}.`);
      const batch = batches.propose('tags', { items });
      const count = items.reduce((n, i) => n + i.tags.length, 0);
      const head = `Suggested ${String(count)} ${count === 1 ? 'tag' : 'tags'} for ${String(items.length)} ${items.length === 1 ? 'answer' : 'answers'} (suggestion ${batch.id}). Nothing is saved until the user presses Apply on the card; it expires in 30 minutes.${skipped.length ? ` Left out: ${skipped.join('; ')}.` : ''}`;
      const lines = items.flatMap((i) => [`${itemId('answer', i.notebookId)}:`, `> ${i.title}`, ...i.tags.map((t) => `  + ${t.tag}${t.used ? ` (on ${String(t.used)} other ${t.used === 1 ? 'answer' : 'answers'})` : ' (new)'}: ${t.why}`)]);
      return {
        content: [text([head, '', DATA_FENCE, ...lines].join('\n'))],
        structuredContent: { view: 'suggest-tags', batchId: batch.id, items: items.map((i) => ({ id: itemId('answer', i.notebookId), title: i.title, has: i.has.slice(0, 6), tags: i.tags })) },
      };
    },
  );

  let apply: RegisteredTool | undefined;
  if (opts.withApply) {
    apply = registerAppTool(server,
      'sua-app-apply',
      {
        title: 'Apply suggested tags',
        description: 'The card\'s Apply: adds the suggested tags the user kept, as one batch with one undo ID. Only the card calls it.',
        inputSchema: {
          batchId: z.string().max(40),
          keep: z.array(z.object({ id: z.string().max(200), tags: z.array(z.string().max(40)).max(SUGGEST_MAX_TAGS) })).max(SUGGEST_MAX_ANSWERS),
        },
        _meta: { ui: { resourceUri: CARD_URI, visibility: ['app'] } },
      },
      async ({ batchId, keep }) => {
        const b = batches.get(batchId);
        if (!b || b.kind !== 'tags') return fail('That suggestion is gone. Ask Claude to suggest again.');
        if (b.status === 'expired') return fail('That suggestion expired. Ask Claude to suggest again.');
        if (b.status !== 'proposed') return fail(`That suggestion was already ${b.status}.`);
        const offered = new Map((b.payload.items as SuggestedAnswer[]).map((i) => [i.notebookId, new Set(i.tags.map((t) => t.tag))]));
        const added: Record<string, string[]> = {};
        const missed: string[] = [];
        // Only what was suggested and kept; each tag added in one go, or none.
        batches.transaction(() => {
          for (const k of keep) {
            const ref = parseItemId(k.id);
            const may = ref ? offered.get(ref.id) : undefined;
            if (!ref || !may) continue;
            const nb = notebooks.get(ref.id);
            if (!nb) { missed.push(`${k.id} is gone`); continue; }
            for (const raw of k.tags) {
              const tag = cleanTag(raw);
              if (!tag || !may.has(tag) || notebookTags(notebooks.get(ref.id)!).includes(tag)) continue;
              if (room(notebooks.get(ref.id)!) <= 0) { missed.push(`${k.id} has ${String(MAX_USER_TAGS)} tags of yours`); break; }
              notebooks.setUserTags(ref.id, { add: tag });
              (added[ref.id] ??= []).push(tag);
            }
          }
          if (!batches.transition(batchId, 'proposed', 'applied', { items: b.payload.items, added })) throw new Error('That suggestion was already applied, or expired.');
        });
        const count = Object.values(added).reduce((n, t) => n + t.length, 0);
        const answers = Object.keys(added).length;
        const said = count
          ? `Applied ${String(count)} ${count === 1 ? 'tag' : 'tags'} to ${String(answers)} ${answers === 1 ? 'answer' : 'answers'} (undo ${batchId}).`
          : 'Nothing was applied: no tags were kept.';
        return {
          content: [text(`${said}${missed.length ? ` Left out: ${missed.join('; ')}.` : ''}`)],
          structuredContent: { view: 'applied', batchId, count, answers, added: Object.entries(added).map(([id, tags]) => ({ id: itemId('answer', id), tags })) },
        };
      },
    );
  }

  registerAppTool(server,
    'sua-undo',
    {
      title: 'Undo a change',
      description:
        'Undo one change made from Claude by its undo ID (b_…): the tags an Apply added, a note sua-add-note added, a reply sua-reply sent (only until sua has read it), or an answer sua-ask started (its research is stopped and it\'s removed, unless it\'s answered or the user has added to it since). Only that change is taken back. ' +
        'Use it when the user asks to undo. Don\'t use it to remove tags or notes the user added in sua itself.',
      inputSchema: { undoId: z.string().max(40).describe('The undo ID a change returned (b_…).') },
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
      _meta: { ui: { resourceUri: CARD_URI } },
    },
    async ({ undoId }) => {
      const b = batches.get(undoId);
      if (!b) return fail(`No change ${undoId}.`);
      if (b.status === 'undone') return { content: [text(`${undoId} was already undone.`)], structuredContent: { view: 'undone', batchId: undoId, already: true } };
      if (b.status !== 'applied') return fail(`${undoId} was never applied, so there's nothing to undo.`);
      if (b.kind === 'ask') {
        if (!opts.requests) return fail('Asked-for answers are not available on this server.');
        const requests = opts.requests;
        const out = batches.transaction(() => {
          const r = undoAsk(b, { notebooks, requests });
          if (r.ok && !batches.transition(undoId, 'applied', 'undone')) throw new Error(`${undoId} was already undone.`);
          return r;
        });
        return out.ok
          ? { content: [text(out.said)], structuredContent: { view: 'undone', batchId: undoId, kind: b.kind } }
          : fail(out.said);
      }
      if (b.kind === 'act') return fail(`${undoId} was a press of Run or Skip on a proposed action; that can't be undone here.`);
      if (b.kind === 'reply') {
        const out = batches.transaction(() => {
          // Read again inside the transaction: the dashboard may have delivered it since.
          const r = undoReply(batches.get(undoId) ?? b, batches);
          if (r.ok && !batches.transition(undoId, 'applied', 'undone')) throw new Error(`${undoId} was already undone.`);
          return r;
        });
        return out.ok ? { content: [text(out.said)], structuredContent: { view: 'undone', batchId: undoId, kind: b.kind } } : fail(out.said);
      }
      let said = '';
      batches.transaction(() => {
        if (b.kind === 'tags') {
          let n = 0;
          for (const [id, tags] of Object.entries((b.payload.added ?? {}) as Record<string, string[]>)) {
            const nb = notebooks.get(id);
            if (!nb) continue;
            for (const tag of tags) if (notebookTags(notebooks.get(id)!).includes(tag)) { notebooks.setUserTags(id, { remove: tag }); n++; }
          }
          said = `Undid ${undoId}: took off ${String(n)} ${n === 1 ? 'tag' : 'tags'}.`;
        } else {
          const { notebookId, entryId } = b.payload as { notebookId: string; entryId: string };
          const gone = notebooks.get(notebookId) ? notebooks.removeEntry(notebookId, entryId) : false;
          said = gone ? `Undid ${undoId}: the note is gone.` : `Undid ${undoId}: the note was already gone.`;
        }
        if (!batches.transition(undoId, 'applied', 'undone')) throw new Error(`${undoId} was already undone.`);
      });
      return { content: [text(said)], structuredContent: { view: 'undone', batchId: undoId, kind: b.kind } };
    },
  );

  registerAppTool(server,
    'sua-add-note',
    {
      title: 'Add a note to an answer',
      description:
        'Add the user\'s note to one sua answer, in their words, as one change with an undo ID. sua reads its notes when it looks again. ' +
        'Use it when the user asks to note, remember or add something to an answer. Don\'t use it for your own summaries or anything the user didn\'t ask to keep.',
      inputSchema: {
        id: z.string().max(200).describe('An answer ID from sua-find (nb:…).'),
        note: z.string().min(1).max(1000).describe('The note, in the user\'s words.'),
      },
      annotations: { openWorldHint: false },
      _meta: { ui: { resourceUri: CARD_URI } },
    },
    async ({ id, note }) => {
      const ref = parseItemId(id);
      const nb = ref?.kind === 'answer' ? notebooks.get(ref.id) : undefined;
      if (!nb) return fail(`No answer ${id}. Use sua-find to look it up again.`);
      const words = note.replace(/\s+/g, ' ').trim();
      const { entry, batch } = batches.transaction(() => {
        const entry = notebooks.addEntry(nb.id, { kind: 'note', title: clip(words, 160), ...(words.length > 160 ? { body: note.trim() } : {}), by: NOTE_BY });
        return { entry, batch: batches.record('note', { notebookId: nb.id, entryId: entry.id }) };
      });
      return {
        content: [text(`Added a note to ${id} (undo ${batch.id}).`)],
        structuredContent: { view: 'note', batchId: batch.id, id, title: clip(nb.title, 160), note: clip(entry.title, 160) },
      };
    },
  );

  return { ...(apply ? { apply } : {}), ...(suggest ? { suggest } : {}) };
}
