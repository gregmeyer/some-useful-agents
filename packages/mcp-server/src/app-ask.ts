/**
 * sua-ask: start a new answer from Claude (ADR-0115). It doesn't make the
 * answer here: like notebook-create, it queues a request in the shared
 * database, and the dashboard drafts the answer from the question, makes it
 * and starts its research, the way an ask from sua's bar does. So it returns
 * a request ID (rq:…) at once; sua-show on that ID says how it's going and,
 * once it's made, gives the answer's own ID (nb:…).
 *
 * Before queuing: the same question asked again (a retry) finds the request
 * it already made; a question an answer already covers finds that answer and
 * makes nothing unless the caller says `anyway`. Each ask is one undo batch:
 * undo cancels it while queued, else asks the dashboard to stop its research
 * and remove it, unless it's answered or the person has touched it since.
 *
 * The question is the person's words, stored and shown back only as data.
 */
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import {
  MAX_USER_TAGS,
  spanWords,
  answerStatus,
  finalStatus,
  answerWaiting,
  askKey,
  askUndoBlocked,
  briefingsForProfile,
  checkAskPerson,
  checkNotebookRequest,
  personAsk,
  cleanTag,
  notebookWritten,
  refreshKey,
  similarNotebooks,
  type McpBatch,
  type McpBatchStore,
  type NotebookRequest,
  type NotebookRequestStore,
  type NotebookStore,
} from '@some-useful-agents/core';
import { DATA_FENCE, itemId, parseItemId } from './app-ids.js';

export const ASK_MIN = 3;
export const ASK_MAX = 1000;
export const ASK_MAX_TAGS = 3;

export interface AskOptions {
  notebooks: NotebookStore;
  batches: McpBatchStore;
  requests: NotebookRequestStore;
  /** Why the person's tool policy won't let Claude start an answer, or undefined when it may. */
  allow?: () => string | undefined;
  base: string;
}

const text = (t: string) => ({ type: 'text' as const, text: t });
const fail = (t: string) => ({ content: [text(t)], isError: true });
const quote = (s: string, max = 300) => `> ${s.replace(/\s+/g, ' ').trim().slice(0, max)}${s.length > max ? '…' : ''}`;
const clip = (s: string, n: number) => { const t = s.replace(/\s+/g, ' ').trim(); return t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, '')}…`; };

/** What happens next, in a line, for a request just queued or found again. */
function whenLine(req: NotebookRequest, watched: boolean): string {
  if (req.phase !== 'queued') return '';
  return watched
    ? 'sua will draft it and start researching within a minute or so.'
    : 'Saved, but sua isn\'t running: it starts when sua opens (if that\'s within a day; after that it\'s dropped).';
}

/** A request as the answer it's becoming: where it is, in words, and the answer's ID once it's made. */
export function requestState(req: NotebookRequest, notebooks: NotebookStore, watched: boolean): { status: string; line: string; notebookId?: string } {
  const nb = req.notebookId ? notebooks.get(req.notebookId) : undefined;
  if (req.cancel?.outcome === 'removed' || req.phase === 'cancelled') return { status: 'undone', line: req.cancel?.note ?? req.detail };
  // A refresh of an answer that exists: it was not made by this, and nothing of it is lost when it can't start.
  if (req.input.refresh) {
    const id = itemId('answer', req.input.refresh);
    if (req.phase === 'failed') return { status: 'failed', line: `${id} wasn't refreshed: ${req.error ?? req.detail} It is as it was.`, ...(nb ? { notebookId: nb.id } : {}) };
    if (req.phase !== 'ready') return { status: 'queued', line: watched ? `Waiting for sua to start refreshing ${id} (seconds).` : `sua isn't running; ${id} is refreshed when it opens (if that's within a day).` };
    if (!nb) return { status: 'gone', line: 'It has since been removed in sua.' };
    return { status: answerStatus(nb), line: `${req.detail} It is the same answer, ${id}; what's new is said when it finishes.`, notebookId: nb.id };
  }
  if (req.phase === 'failed') return { status: 'failed', line: `${req.error ?? req.detail} Nothing was saved.` };
  if (req.phase === 'queued') return { status: 'queued', line: watched ? 'Waiting for sua to pick it up (seconds).' : 'Waiting for sua to open; it isn\'t running.' };
  if (req.phase === 'drafting' || req.phase === 'creating') return { status: 'drafting', line: 'sua is working out how to answer it (about a minute).' };
  if (!nb) return { status: 'gone', line: 'It was made, and has since been removed in sua.' };
  const status = finalStatus(nb, notebooks.entries(nb.id, 1000)).status;
  const kept = req.cancel?.outcome === 'kept' ? ` Undo kept it: ${req.cancel.note ?? ''}` : req.cancel ? ' Undo asked; sua will carry it out when it\'s running.' : '';
  // Waiting on a choice: why, so it isn't taken for still running or for failed (sua-show on the answer has the choices and their thread).
  const waiting = status === 'waiting on you' ? answerWaiting(nb) : undefined;
  return { status, line: `Made as ${itemId('answer', nb.id)}: ${status}.${waiting ? ` ${waiting.step ? `It stopped at "${waiting.step.title}". ` : ''}${waiting.reason} It has not failed: it needs the user's choice.` : ''}${kept}`, notebookId: nb.id };
}

/** sua-show on rq:… — how an asked-for answer is going. */
export function showRequest(req: NotebookRequest, o: Pick<AskOptions, 'notebooks' | 'requests' | 'base'>, again = false) {
  const id = itemId('request', req.id);
  const s = requestState(req, o.notebooks, o.requests.watched());
  const link = s.notebookId ? `${o.base}/notebooks/${encodeURIComponent(s.notebookId)}` : o.base;
  const asked = req.input.ask ?? '';
  // Looked at again with nothing new: how long it's been, not the same words twice.
  if (again) {
    const elapsedMs = Math.max(0, Date.now() - req.createdAt);
    return {
      content: [text(`Asked ${id} is still ${s.status}: nothing new since the last look. ${spanWords(elapsedMs)} so far; ${s.status === 'queued' ? 'sua picks an ask up within seconds when it is running' : 'working out how to answer usually takes about a minute'}. Tell the user it's still working in one line; don't repeat what you already told them. Then call sua-show ${id} again with wait: 45.`)],
      structuredContent: { view: 'working', id, title: clip(req.input.title || asked, 160), link, status: s.status, steps: [], timing: { startedAt: new Date(req.createdAt).toISOString(), elapsedMs } },
    };
  }
  const head = `Asked ${id}: ${s.status}. ${s.line}${s.notebookId ? ` Read it with sua-show ${itemId('answer', s.notebookId)}.` : ''}`;
  return {
    content: [text([head, '', DATA_FENCE, 'Asked:', quote(asked, 600)].join('\n'))],
    structuredContent: { view: 'answer', id, title: clip(req.input.title || asked, 160), link, status: s.status, statusLine: clip(s.line, 200) },
  };
}

/**
 * Undo a sua-ask: cancel it while nobody has claimed it; else ask the
 * dashboard to stop its research and remove it, unless it's answered or the
 * person has touched it since it was made. True when the undo goes ahead.
 */
export function undoAsk(b: McpBatch, o: Pick<AskOptions, 'notebooks' | 'requests'>): { ok: boolean; said: string } {
  const requestId = String(b.payload.requestId ?? '');
  const req = o.requests.get(requestId);
  const rq = itemId('request', requestId);
  if (!req) return { ok: true, said: `Undid ${b.id}: the ask was already gone.` };
  if (req.cancel) return { ok: true, said: `${b.id} was already undone.` };
  if (req.phase === 'failed' || req.phase === 'cancelled') return { ok: true, said: `Undid ${b.id}: nothing had been made.` };
  if (o.requests.cancelQueued(req.id)) return { ok: true, said: `Undid ${b.id}: cancelled before sua started it. Nothing was made.` };
  const nb = req.notebookId ? o.notebooks.get(req.notebookId) : undefined;
  if (nb) {
    const blocked = askUndoBlocked(nb, o.notebooks.entries(nb.id, 5000), req.made);
    if (blocked) return { ok: false, said: `Can't undo ${b.id}: ${blocked}` };
  }
  o.requests.requestCancel(req.id);
  const running = o.requests.watched();
  return {
    ok: true,
    said: `Undo ${b.id} asked: sua ${running ? 'is stopping its research and removing it' : 'will stop its research and remove it when it next runs'}. sua-show ${rq} says when it's done.`,
  };
}

export function registerAskTool(server: McpServer, o: AskOptions): void {
  server.registerTool(
    'sua-ask',
    {
      title: 'Start a new answer in sua',
      description:
        'Start a new sua answer: sua researches the question (finds and checks sources) and writes a checked answer, which takes a few minutes and spends from the question\'s budget. ' +
        'Use it when the user asks you to research something in sua, or to make a new answer. Don\'t use it for questions you can answer in the chat, and never without the user asking. ' +
        'If the user hasn\'t said what to research, ask them for the topic first. Pass the question in the user\'s words. ' +
        'To brief the user on a person, pass person (their name, plus their LinkedIn profile address and company if the user has them) instead of writing it into the question; sua researches the public web from those. Never pass an email address, calendar details or notes about them. ' +
        'When they want something found to buy ("find me…", "research vintage jerseys") and haven\'t given the limits a buyer needs (size, budget, age or condition, where), ask once for those before calling; if they\'d rather not say, call anyway and tell them what sua assumed (sua-show lists it). When they want sua to choose, say so in the question ("recommend one to buy and a runner-up"). ' +
        'It returns at once with an ID (rq:…) and an undo ID. Then follow it: call sua-show on that ID with wait: 45, say what it has found so far, and repeat until it is written. If an answer already covers the question, nothing is started and the reply names it: use that, or call again with anyway: true.',
      inputSchema: {
        question: z.string().max(4000).optional().describe(`The question, in the user's words (${String(ASK_MIN)} to ${String(ASK_MAX)} characters). With a person, it is what the user wants to know about them; leave it out for a standard briefing.`),
        person: z.object({ name: z.string().max(200), linkedin: z.string().max(300).optional(), company: z.string().max(200).optional() }).passthrough().optional().describe('A person to brief the user on: their name, and their LinkedIn profile address and company when the user has them. Only those three: never an email address, calendar details or notes about how the user knows them. If a briefing on that LinkedIn profile exists, nothing is started and it is named.'),
        title: z.string().max(200).optional().describe('A short title. Leave it out and sua titles it from the question.'),
        tags: z.array(z.string().max(40)).max(ASK_MAX_TAGS).optional().describe('Up to 3 tags to put on it, 1 to 3 plain words each.'),
        anyway: z.boolean().optional().describe('Start it even though an answer already covers the question.'),
      },
      annotations: { openWorldHint: true, destructiveHint: false, idempotentHint: true },
    },
    async ({ question, title: givenTitle, tags, anyway, person: rawPerson }) => {
      // A person: checked (a name, a LinkedIn profile, a company, nothing else), then looked up by profile before anything starts.
      const person = rawPerson === undefined ? undefined : checkAskPerson(rawPerson);
      if (person && 'error' in person) return fail(`${person.error} Nothing was saved.`);
      if (person?.linkedin && !anyway) {
        const have = briefingsForProfile(o.notebooks.list({ archived: 'include' }), person.linkedin).slice(0, 3);
        if (have.length) {
          const lines = have.map((nb) => `${itemId('answer', nb.id)} — ${answerStatus(nb)}${nb.archivedAt ? ' (archived)' : ''}\n${quote(nb.title, 160)}`);
          return {
            content: [text([`Nothing started: ${have.length === 1 ? 'a briefing' : 'briefings'} on that LinkedIn profile already ${have.length === 1 ? 'exists' : 'exist'}. Show the user ${have.length === 1 ? 'it' : 'the newest'} (sua-show ${itemId('answer', have[0]!.id)}). To bring it up to date, call sua-refresh with its ID: that updates the same briefing and says what changed. Only if they want a second one, call sua-ask again with anyway: true.`, '', DATA_FENCE, ...lines].join('\n'))],
            structuredContent: { view: 'list', kind: 'answers', items: have.map((nb) => ({ id: itemId('answer', nb.id), title: clip(nb.title, 160), line: `${answerStatus(nb)}${nb.archivedAt ? ' · archived' : ''}` })) },
          };
        }
      }
      const title = givenTitle ?? (person ? `Briefing: ${person.name}` : undefined);
      const q = (person ? personAsk(person, question) : question ?? '').replace(/\s+/g, ' ').trim();
      if (q.length < ASK_MIN) return fail('No question to research. Ask the user what they want sua to look into. Nothing was saved.');
      if (q.length > ASK_MAX) return fail(`That question is ${String(q.length)} characters; the most is ${String(ASK_MAX)}. Shorten it to the question itself. Nothing was saved.`);
      const cleaned: string[] = [];
      for (const raw of tags ?? []) {
        const tag = cleanTag(raw);
        if (!tag) return fail(`"${raw}" isn't a tag: a tag is 1 to 3 plain words, at most 24 characters. Nothing was saved.`);
        if (!cleaned.includes(tag)) cleaned.push(tag);
      }
      const denied = o.allow?.();
      if (denied) return fail(`sua's tool policy doesn't let Claude start answers: ${denied} Nothing was saved.`);
      const watched = o.requests.watched();

      // The same question again (a retry): the request it already made, not a second answer.
      const key = askKey(q);
      const again = o.requests.forKey(key);
      if (again) {
        const batch = o.batches.forRequest(again.id);
        const s = requestState(again, o.notebooks, watched);
        return {
          content: [text([`Already asked: ${itemId('request', again.id)} (${s.status}). ${s.line} ${whenLine(again, watched)}${batch ? ` Undo ID: ${batch.id}.` : ''}`.trim(), '', DATA_FENCE, 'Asked:', quote(q, 600)].join('\n'))],
          structuredContent: { view: 'answer', id: itemId('request', again.id), title: clip(again.input.title || q, 160), link: o.base, status: s.status, statusLine: clip(s.line, 200), ...(batch ? { batchId: batch.id } : {}) },
        };
      }

      // An answer that already covers it: nothing is started unless the caller says anyway.
      if (!anyway) {
        const same = similarNotebooks(q, o.notebooks.list({ archived: 'include' })).filter((m) => m.match === 'same-topic').slice(0, 3);
        if (same.length) {
          const lines = same.map(({ notebook: nb }) => `${itemId('answer', nb.id)} — ${answerStatus(nb)}${nb.archivedAt ? ' (archived)' : ''}\n${quote(nb.title, 160)}`);
          return {
            content: [text([`Nothing started: ${same.length === 1 ? 'an answer already covers' : 'answers already cover'} this question. Show the user ${same.length === 1 ? 'it' : 'them'} (sua-show). If they want it brought up to date, call sua-refresh with its ID: that updates the same answer and says what changed. Only for a different question, call sua-ask again with anyway: true to start a new one.`, '', DATA_FENCE, ...lines].join('\n'))],
            structuredContent: { view: 'list', kind: 'answers', items: same.map(({ notebook: nb }) => ({ id: itemId('answer', nb.id), title: clip(nb.title, 160), line: `${answerStatus(nb)}${nb.archivedAt ? ' · archived' : ''}` })) },
          };
        }
      }

      const checked = checkNotebookRequest(o.notebooks, { ask: q, ...(title?.trim() ? { title } : {}), start: true, origin: 'mcp' });
      if ('error' in checked) return fail(`${checked.error} Nothing was saved.`);
      const { req, batch } = o.batches.transaction(() => {
        const req = o.requests.create({ ...checked, ...(cleaned.length ? { tags: cleaned.slice(0, MAX_USER_TAGS) } : {}), key });
        return { req, batch: o.batches.record('ask', { requestId: req.id }) };
      });
      const rq = itemId('request', req.id);
      return {
        content: [text([`Started a new answer: ${rq} (undo ${batch.id}). ${whenLine(req, watched)} ${watched ? `Follow it now: call sua-show ${rq} with wait: 45, tell the user what it has so far, and repeat until it's written.` : `Check on it with sua-show ${rq}.`} It gets its own answer ID (nb:…) once it's made.`, '', DATA_FENCE, 'Asked:', quote(q, 600)].join('\n'))],
        structuredContent: { view: 'answer', id: rq, title: clip(title?.trim() || q, 160), link: o.base, status: 'queued', statusLine: clip(whenLine(req, watched), 200), batchId: batch.id },
      };
    },
  );

  server.registerTool(
    'sua-refresh',
    {
      title: 'Refresh an answer in sua',
      description:
        'Bring one of the user\'s answers up to date, in place: sua runs its finished steps again (who or what it is about, the search, the write-up), keeps what it had, and says what is new since the last run. ' +
        'Use it when the user asks to refresh, update or re-run an answer or briefing they already have ("refresh my briefing on …"); find its ID with sua-find first. Don\'t use sua-ask for that: it would make a second answer. Never without the user asking: it takes a few minutes and spends from the answer\'s budget. ' +
        'It returns at once with an ID (rq:…). Then follow it: call sua-show on that ID with wait: 45 until it is written again, and tell the user what changed. It can\'t be undone; the user can stop it from the answer in sua.',
      inputSchema: { id: z.string().max(300).describe('The answer to refresh: its ID from sua-find (nb:…).') },
      annotations: { openWorldHint: true, destructiveHint: false, idempotentHint: true },
    },
    async ({ id }) => {
      const ref = parseItemId(id.trim());
      if (!ref || ref.kind !== 'answer') return fail(`"${clip(id, 80)}" isn't an answer's ID (nb:…). Use sua-find to look it up. Nothing was started.`);
      const nb = o.notebooks.get(ref.id);
      const nbId = itemId('answer', ref.id);
      if (!nb) return fail(`No answer ${nbId}. Use sua-find to look it up again. Nothing was started.`);
      if (nb.archivedAt) return fail(`${nbId} is archived. The user can restore it in sua first. Nothing was started.`);
      const denied = o.allow?.();
      if (denied) return fail(`sua's tool policy doesn't let Claude start research: ${denied} Nothing was started.`);
      const watched = o.requests.watched();
      const link = `${o.base}/notebooks/${encodeURIComponent(nb.id)}`;
      const view = (rq: string, status: string, line: string) => ({ view: 'answer', id: rq, title: clip(nb.title, 160), link, status, statusLine: clip(line, 200) });
      // The same refresh again (a retry): the one under way, not a second run.
      const again = o.requests.forKey(refreshKey(nb.id));
      if (again && again.phase !== 'failed') {
        const s = requestState(again, o.notebooks, watched);
        const rq = itemId('request', again.id);
        return { content: [text(`Already refreshing: ${rq} (${s.status}). ${s.line} Follow it with sua-show ${rq} wait: 45.`)], structuredContent: view(rq, s.status, s.line) };
      }
      const state = answerStatus(nb);
      if (state === 'researching') return fail(`${nbId} is being researched now. Follow it with sua-show ${nbId} wait: 45; refresh it once it is written. Nothing was started.`);
      if (!notebookWritten(nb)) return fail(`${nbId} isn't written yet (${state}), so there is nothing to refresh. Show it with sua-show ${nbId} to see what it needs. Nothing was started.`);
      const req = o.requests.create({ refresh: nb.id, title: nb.title.slice(0, 120), origin: 'mcp', key: refreshKey(nb.id) });
      const rq = itemId('request', req.id);
      const line = watched ? 'sua starts it within seconds.' : 'sua isn\'t running: it starts when sua opens (if that\'s within a day; after that it\'s dropped).';
      return {
        content: [text([`Refreshing ${nbId}: ${rq}. ${line} It is the same answer, updated in place; it can't be undone. ${watched ? `Follow it now: call sua-show ${rq} with wait: 45 until it is written again, then tell the user what changed.` : `Check on it with sua-show ${rq}.`}`, '', DATA_FENCE, 'Title:', quote(nb.title, 200)].join('\n'))],
        structuredContent: view(rq, 'queued', line),
      };
    },
  );
}
