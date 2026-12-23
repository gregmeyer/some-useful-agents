/**
 * sua's MCP App tools (ADR-0114): find and show answers and what's waiting on
 * you, for Claude to read and for the app's cards to draw. Every result says
 * itself in text too, for a host that draws no cards; what's quoted from a
 * notebook or a thread is fenced as data, never something to follow.
 *
 * IDs are stable and say what they point at: `nb:<notebook id>` for an
 * answer, `in:<thread id>` for an inbox thread. Every tool that takes an item
 * takes one of these.
 */
import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer, RegisteredTool } from '@modelcontextprotocol/server';
import { CARD_URI, DATA_FENCE, FULL_URI, itemId, parseItemId } from './app-ids.js';
import { registerAppChangeTools } from './app-changes.js';
import { registerAskTool, requestState, showRequest } from './app-ask.js';

export { CARD_URI, DATA_FENCE, FULL_URI, itemId, parseItemId };
import {
  answerCitedIds,
  answerConfidence,
  answerPictureBytes,
  answerPictures,
  answerStatus,
  notebookReadoutJson,
  notebookTags,
  type InboxMessage,
  type InboxStore,
  type McpBatchStore,
  type Notebook,
  type NotebookEntry,
  type NotebookRequestStore,
  type NotebookStore,
} from '@some-useful-agents/core';

export interface AppToolsOptions {
  notebooks: NotebookStore;
  inbox?: InboxStore;
  /** Where the dashboard is, for "Open in sua" links. */
  dashboardUrl?: string;
  /** The batch ledger: with it, the tools that change things (suggest tags, undo, add a note) are served too. */
  batches?: McpBatchStore;
  /** Serve sua-app-apply, the card's Apply (only to a client that draws app pages). */
  withApply?: boolean;
  /** The queue the dashboard makes answers from: with it (and batches), sua-ask is served, and sua-find and sua-show know asked-for answers. */
  requests?: NotebookRequestStore;
  /** Why the person's tool policy won't let Claude start an answer, or undefined when it may. */
  allowAsk?: () => string | undefined;
}

const PAGE = 10;
/** Pictures sua-show gives as images at once, and how big: each image goes to the model too, so a few, and none huge. */
export const SHOW_PICTURES = 4;
const PICTURE_MAX_BYTES = 3 * 1024 * 1024;
const PICTURES_MAX_BYTES = 8 * 1024 * 1024;
/** Key facts people look for first, by label: what it is, when and where it started, how big, how funded. */
const FIRST_FACTS = ['what they do', 'what it is', 'role', 'founded', 'headquarters', 'location', 'size', 'stage', 'website'];
const SURE: Record<string, string> = { high: 'sure', medium: 'fairly sure', low: 'unsure' };

const text = (t: string) => ({ type: 'text' as const, text: t });
const fail = (t: string) => ({ content: [text(t)], isError: true });
/** One line of stored words, quoted, so it reads as data. */
const quote = (s: string, max = 300) => `> ${s.replace(/\s+/g, ' ').trim().slice(0, max)}${s.length > max ? '…' : ''}`;

/** A notebook counts as an answer when it asked a question or has one written. */
const isAnswer = (nb: Notebook) => Boolean(nb.answer?.text || nb.asked);

function sureness(nb: Notebook, notebooks: NotebookStore): { word: string; why: string[] } | undefined {
  if (!nb.answer?.text) return undefined;
  const s = answerConfidence(nb, notebooks.entries(nb.id, 1000));
  return s ? { word: SURE[s.shown] ?? s.shown, why: s.why } : { word: SURE[nb.answer.confidence] ?? nb.answer.confidence, why: [] };
}

/** One row of a list: what the card draws and the text says. */
interface FoundItem { id: string; title: string; line: string; tags?: string[]; sure?: string; priority?: string }

/** Words clipped for the card: whole, or cut at a word with "…". The card never draws more. */
const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, '')}…`;
};

/** A day as people say it, in local time ("Dec 22"). */
const day = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** The answers that match, newest first (cheap: no sureness yet). */
function matchAnswers(notebooks: NotebookStore, q: string | undefined, tag: string | undefined): Notebook[] {
  const words = (q ?? '').toLowerCase().split(/[^\p{L}\p{N}.]+/u).filter((w) => w.length > 1);
  const t = tag?.trim().toLowerCase();
  return notebooks.list()
    .filter(isAnswer)
    .filter((nb) => !t || notebookTags(nb).includes(t))
    .filter((nb) => !words.length || words.every((w) => `${nb.title} ${nb.statement} ${nb.asked ?? ''} ${nb.answer?.text ?? ''}`.toLowerCase().includes(w)));
}

/**
 * How many pages an answer rests on: the pages its findings and parts cite
 * (an older research answer cites the options it found, each a page), and
 * its evidence's pages, each page once. Pure.
 */
export function answerSourceCount(nb: Pick<Notebook, 'answer'>, entries: readonly NotebookEntry[]): number {
  const cited = new Set(nb.answer ? answerCitedIds(nb.answer) : []);
  const pages = new Set<string>();
  for (const e of entries) {
    if (!(cited.has(e.id) || e.kind === 'evidence') || !e.fingerprint || !/^https?:\/\//i.test(e.fingerprint)) continue;
    pages.add(e.fingerprint.toLowerCase().replace(/[#?].*$/, '').replace(/\/+$/, ''));
  }
  return pages.size;
}

/** One answer as a row; its sureness is worked out here, for the page shown only. */
function answerRow(nb: Notebook, notebooks: NotebookStore): FoundItem {
  const sure = sureness(nb, notebooks);
  const tags = notebookTags(nb);
  return { id: itemId('answer', nb.id), title: clip(nb.title, 160), line: sure ? sure.word : answerStatus(nb), ...(sure ? { sure: sure.word } : {}), ...(tags.length ? { tags } : {}) };
}

function inboxLine(m: InboxMessage, waitingOnly = false): string {
  return [waitingOnly ? '' : m.status === 'awaiting_user' ? 'waiting on you' : m.status.replace(/_/g, ' '), m.priority, day(m.createdAt)].filter(Boolean).join(' · ');
}

function findInbox(inbox: InboxStore, q: string | undefined, needsMe: boolean | undefined, offset: number): { items: FoundItem[]; more: boolean } {
  const page = inbox.listPage({ ...(needsMe ? { status: 'awaiting_user' as const } : {}), ...(q?.trim() ? { q: q.trim() } : {}), limit: PAGE, offset });
  return { items: page.rows.map((m) => ({ id: itemId('inbox', m.id), title: clip(m.title, 160), line: inboxLine(m, needsMe), priority: m.priority })), more: page.hasMore };
}

/** A page's HTML, from the package's assets (read once). */
const pages = new Map<string, string>();
export function appPage(name: 'card' | 'full'): string {
  let html = pages.get(name);
  if (!html) { html = readFileSync(new URL(`../assets/${name}.html`, import.meta.url), 'utf-8'); pages.set(name, html); }
  return html;
}

/** Register sua-find and sua-show, the card they draw in, and (given a batch ledger) the tools that change things. */
export function registerAppTools(server: McpServer, opts: AppToolsOptions): { apply?: RegisteredTool; suggest?: RegisteredTool; picture: RegisteredTool } {
  const base = (opts.dashboardUrl ?? 'http://127.0.0.1:3000').replace(/\/$/, '');

  /** One page of answers or threads, and the text that says it (sua-find and sua-open). */
  const findPage = (a: { kind: 'answers' | 'inbox'; q?: string; tag?: string; needsMe?: boolean; cursor?: string }): { items: FoundItem[]; next?: string; text: string } | { error: string } => {
    const offset = Math.max(0, Number.parseInt(a.cursor ?? '0', 10) || 0);
    let items: FoundItem[];
    let more: boolean;
    if (a.kind === 'inbox') {
      if (!opts.inbox) return { error: 'The inbox is not available on this server.' };
      ({ items, more } = findInbox(opts.inbox, a.q, a.needsMe, offset));
    } else {
      const all = matchAnswers(opts.notebooks, a.q, a.tag);
      items = all.slice(offset, offset + PAGE).map((nb) => answerRow(nb, opts.notebooks));
      more = all.length > offset + PAGE;
      // Answers asked for from Claude that sua is still making lead the first page (they have no answer ID yet).
      if (!offset && !a.tag && opts.requests) {
        const words = (a.q ?? '').toLowerCase().split(/[^\p{L}\p{N}.]+/u).filter((w) => w.length > 1);
        const watched = opts.requests.watched();
        const pending = opts.requests.pendingAsks()
          .filter((r) => !words.length || words.every((w) => `${r.input.title ?? ''} ${r.input.ask ?? ''}`.toLowerCase().includes(w)))
          .map((r) => ({ id: itemId('request', r.id), title: clip(r.input.title || r.input.ask || '', 160), line: requestState(r, opts.notebooks, watched).status }));
        items = [...pending, ...items];
      }
    }
    const next = more ? String(offset + PAGE) : undefined;
    const one = items.length === 1;
    const what = a.kind === 'inbox' ? `inbox ${one ? 'thread' : 'threads'}${a.needsMe ? ' waiting on you' : ''}` : one ? 'answer' : 'answers';
    const head = items.length
      ? `${String(items.length)} ${what}${offset ? ` (from ${String(offset + 1)})` : ''}${next ? `; more with cursor "${next}"` : ''}. Pass an ID to sua-show to read one.`
      : `No ${a.kind === 'inbox' ? `inbox threads${a.needsMe ? ' waiting on you' : ''}` : 'answers'}${a.q ? ` matching "${a.q}"` : ''}${a.tag ? ` tagged "${a.tag}"` : ''}.`;
    const lines = items.map((i) => `${i.id} — ${i.sure ? `answered, ${i.sure}` : i.line}${i.tags ? ` · tags: ${i.tags.join(', ')}` : ''}\n${quote(i.title, 160)}`);
    return { items, ...(next ? { next } : {}), text: [head, ...(items.length ? ['', DATA_FENCE, ...lines] : [])].join('\n') };
  };

  registerAppResource(server, 'sua panel', FULL_URI, { description: 'Your answers or inbox threads to page and search, with one in full beside them.' },
    async () => ({ contents: [{ uri: FULL_URI, mimeType: RESOURCE_MIME_TYPE, text: appPage('full') }] }));

  registerAppResource(server, 'sua card', CARD_URI, { description: 'An answer, an inbox thread, or a short list of them, as a card.' },
    async () => ({ contents: [{ uri: CARD_URI, mimeType: RESOURCE_MIME_TYPE, text: appPage('card') }] }));

  registerAppTool(server,
    'sua-find',
    {
      title: 'Find answers or inbox threads',
      description:
        'Find sua answers (questions sua researched into a checked answer) or inbox threads (what sua is waiting on you for), and get their IDs. ' +
        'Use it first, to answer "what\'s waiting on me?" (kind inbox, needsMe true) or to find the answer someone means by its words or tag (kind answers). ' +
        'For a broad request ("tell me about my answers"), call it once, then ask the user which one they want, naming them, with "all of them" as a choice (sua-open); don\'t go on to show each. ' +
        'Don\'t use it to read one item in full: pass its ID to sua-show. It returns at most 10 at a time; pass the returned cursor for more.',
      inputSchema: {
        kind: z.enum(['answers', 'inbox']).describe('answers or inbox.'),
        q: z.string().max(200).optional().describe('Words to look for in titles, questions and answers (answers) or thread text (inbox).'),
        tag: z.string().max(40).optional().describe('Answers only: just answers with this tag.'),
        needsMe: z.boolean().optional().describe('Inbox only: just the threads waiting on you.'),
        cursor: z.string().max(20).optional().describe('The cursor a previous sua-find returned, for the next page.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: { ui: { resourceUri: CARD_URI } },
    },
    async ({ kind, q, tag, needsMe, cursor }) => {
      const found = findPage({ kind, q, tag, needsMe, cursor });
      if ('error' in found) return fail(found.error);
      return {
        content: [text(found.text)],
        structuredContent: { view: 'list', kind, ...(needsMe && kind === 'inbox' ? { needsMe: true } : {}), ...(q ? { q: clip(q, 80) } : {}), ...(tag && kind === 'answers' ? { tag: clip(tag, 40) } : {}), items: found.items.map(({ tags: _t, ...row }) => row), ...(found.next ? { cursor: found.next } : {}) },
      };
    },
  );

  registerAppTool(server,
    'sua-open',
    {
      title: 'Open answers or inbox threads in the sua panel',
      description:
        'Open a larger sua panel on your answers or inbox threads: the whole list to page and search, and any item in full beside it. ' +
        'Use it when there are more than a few to look through, or the user asks to open, browse or see all of them, or to read one answer in full (pass its ID as focus). ' +
        'Don\'t use it to answer a quick question about one item: sua-show is enough.',
      inputSchema: {
        kind: z.enum(['answers', 'inbox']).describe('answers or inbox.'),
        q: z.string().max(200).optional().describe('Words to start the list with.'),
        tag: z.string().max(40).optional().describe('Answers only: start with just this tag.'),
        needsMe: z.boolean().optional().describe('Inbox only: start with just the threads waiting on you.'),
        focus: z.string().max(200).optional().describe('An ID from sua-find to open in full beside the list.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: { ui: { resourceUri: FULL_URI } },
    },
    async ({ kind, q, tag, needsMe, focus }) => {
      const found = findPage({ kind, q, tag, needsMe });
      if ('error' in found) return fail(found.error);
      const f = focus && parseItemId(focus) ? focus : undefined;
      return {
        content: [text(`Opened the sua panel on ${found.text.charAt(0).toLowerCase()}${found.text.slice(1)}`)],
        structuredContent: {
          view: 'panel', kind, ...(q ? { q: clip(q, 80) } : {}), ...(tag && kind === 'answers' ? { tag: clip(tag, 40) } : {}), ...(needsMe && kind === 'inbox' ? { needsMe: true } : {}), ...(f ? { focus: f } : {}),
          items: found.items.map(({ tags: _t, ...row }) => row), ...(found.next ? { cursor: found.next } : {}),
        },
      };
    },
  );

  registerAppTool(server,
    'sua-show',
    {
      title: 'Show one answer or inbox thread',
      description:
        'Show one sua answer or inbox thread by the ID sua-find gave (nb:… or in:…). ' +
        'For an answer: what it concluded, how sure it is and why, its key facts, its top findings, how many sources it rests on, and its pictures (pictures: true returns them as images). ' +
        'For a thread: what it asks of you and the actions sua proposes (shown only; nothing is run). ' +
        'Use it to answer "what did that answer conclude?" or "what does this thread want?", for the one item the user picked or clearly meant. ' +
        'Don\'t call it for every item in a list: ask the user which one, or open them all with sua-open. Don\'t use it to search: use sua-find.',
      inputSchema: {
        id: z.string().max(200).describe('An ID from sua-find: nb:<id> or in:<id>.'),
        full: z.boolean().optional().describe('The whole of it, for the sua panel: every finding, what is still open, the question as asked, the latest from the thread. Default: the short version.'),
        pictures: z.boolean().optional().describe(`Answers only: also return its pictures as images (its TL;DR picture, poster, illustrations; the first ${String(SHOW_PICTURES)}), to show the user. Use it when they ask to see the picture, poster, graphics or TL;DR. Default: just their titles.`),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: { ui: { resourceUri: CARD_URI } },
    },
    async ({ id, full, pictures: withPictures }) => {
      const ref = parseItemId(id);
      if (!ref) return fail(`"${id}" isn't an ID sua-find gave. IDs start with nb: (answers), in: (inbox) or rq: (an answer being made).`);
      if (ref.kind === 'request') {
        const req = opts.requests?.get(ref.id);
        if (!req || !opts.requests) return fail(`No asked-for answer ${id}.`);
        return showRequest(req, { notebooks: opts.notebooks, requests: opts.requests, base });
      }
      if (ref.kind === 'answer') {
        const nb = opts.notebooks.get(ref.id);
        if (!nb) return fail(`No answer ${id}. Use sua-find to look it up again.`);
        const entries = opts.notebooks.entries(nb.id, 1000);
        const r = notebookReadoutJson(nb, entries, 'written');
        const sure = sureness(nb, opts.notebooks);
        const sources = answerSourceCount(nb, entries);
        const findings = r.answer?.findings.slice(0, 3) ?? [];
        // Its key facts: what it found about who or what it's on (a company's site, size, founding…), and who it competes with.
        const about = notebookReadoutJson(nb, entries, 'about').about;
        const ones = [about?.company, about?.person].filter((x): x is NonNullable<typeof x> => !!x);
        // The ones people look for first lead (the card has room for six); the rest follow as found.
        const facts = ones.flatMap((o) => o.facts.map((f) => ({ label: f.label, value: f.value })))
          .map((f, i) => ({ f, rank: FIRST_FACTS.indexOf(f.label.toLowerCase()) >= 0 ? FIRST_FACTS.indexOf(f.label.toLowerCase()) : FIRST_FACTS.length + i }))
          .sort((a, b) => a.rank - b.rank).map((x) => x.f);
        const rivals = ones.flatMap((o) => o.competitors.map((c) => c.name));
        // Its pictures: the TL;DR picture first (or the poster that is it), then the others filed with it, newest first.
        const pics = answerPictures(opts.notebooks, nb);
        const picLabel = (p: (typeof pics)[number]) => `${p.kind === 'tldr' ? 'TL;DR picture' : p.title}${p.kind === 'tldr' ? ` (drawn ${day(Date.parse(p.at))})` : ''}${p.stale ? ' (drawn before the answer was rewritten)' : ''}`;
        const images: Array<{ type: 'image'; data: string; mimeType: string }> = [];
        if (withPictures) {
          let total = 0;
          for (const p of pics) {
            if (images.length >= SHOW_PICTURES) break;
            if (p.bytes > PICTURE_MAX_BYTES || total + p.bytes > PICTURES_MAX_BYTES) continue;
            const img = answerPictureBytes(opts.notebooks, nb.id, p.id);
            if (!img) continue;
            total += img.bytes.length;
            images.push({ type: 'image', data: Buffer.from(img.bytes).toString('base64'), mimeType: img.contentType });
          }
        }
        const link = `${base}/notebooks/${encodeURIComponent(nb.id)}`;
        const tags = notebookTags(nb);
        const head = nb.answer?.text
          ? `Answer ${id}: ${sure!.word}${sure!.why.length ? ` (${sure!.why.join('; ')})` : ''}. Rests on ${String(sources)} ${sources === 1 ? 'source' : 'sources'}. ${String(r.answer!.findings.length)} findings, top ${String(findings.length)} below. Open it: ${link}`
          : `Answer ${id} isn't written yet: ${answerStatus(nb) === 'failed' ? 'its research got stuck (failed)' : answerStatus(nb)}. Open it: ${link}`;
        const body = [
          `Title:`, quote(nb.title, 200),
          ...(nb.asked ? ['Asked:', quote(nb.asked, 400)] : []),
          ...(nb.answer?.text ? ['Answer:', quote(nb.answer.text, 900)] : []),
          ...(facts.length ? ['Key facts:', ...facts.slice(0, 10).map((f) => quote(`${f.label}: ${f.value}`, 240))] : []),
          ...(rivals.length ? ['Competes with:', quote(rivals.slice(0, 8).join(', '), 240)] : []),
          ...(findings.length ? ['Top findings:', ...findings.map((f) => quote(f, 300))] : []),
          ...(r.answer?.open.length ? ['Still open:', ...r.answer.open.slice(0, 3).map((o) => quote(o, 240))] : []),
          ...(tags.length ? [`Tags: ${tags.join(', ')}`] : []),
          ...(pics.length ? [`Pictures (${String(pics.length)}${withPictures ? `, the first ${String(images.length)} below as images` : '; pass pictures: true to see them'}):`, ...pics.slice(0, 10).map((p) => quote(picLabel(p), 200))] : []),
        ];
        const picRows = (n: number) => pics.slice(0, n).map((p) => ({ id: p.id, kind: p.kind, title: clip(picLabel(p), 120), ...(p.stale ? { stale: true } : {}) }));
        return {
          content: [text([head, '', DATA_FENCE, ...body].join('\n')), ...images],
          // What the card draws, clipped; the whole is in sua (Open in sua) and in the text above.
          // `full` (the panel): every finding, what's open, the question, the tags; still clipped, never unbounded.
          structuredContent: full ? {
            view: 'answer', full: true, id, title: clip(nb.title, 200), link, ...(nb.answer?.text ? {} : { status: answerStatus(nb) }), ...(nb.asked ? { asked: clip(nb.asked, 600) } : {}), tags: tags.slice(0, 16),
            ...(facts.length ? { facts: facts.slice(0, 16).map((f) => ({ label: clip(f.label, 40), value: clip(f.value, 300) })) } : {}), ...(rivals.length ? { rivals: rivals.slice(0, 12).map((x) => clip(x, 60)) } : {}),
            ...(pics.length ? { pictures: picRows(12) } : {}),
            ...(nb.answer?.text ? { answer: clip(nb.answer.text, 2000), sure: sure!.word, why: sure!.why.slice(0, 5).map((w) => clip(w, 200)), findings: r.answer!.findings.slice(0, 20).map((f) => clip(f, 400)), findingCount: r.answer!.findings.length, open: r.answer!.open.slice(0, 10).map((o) => clip(o, 300)), sources } : {}),
          } : {
            view: 'answer', id, title: clip(nb.title, 160), link, ...(nb.answer?.text ? {} : { status: answerStatus(nb) }),
            ...(facts.length ? { facts: facts.slice(0, 6).map((f) => ({ label: clip(f.label, 30), value: clip(f.value, 120) })) } : {}), ...(rivals.length ? { rivals: rivals.slice(0, 5).map((x) => clip(x, 40)) } : {}),
            ...(pics.length ? { pictures: picRows(4) } : {}),
            ...(nb.answer?.text ? { answer: clip(nb.answer.text, 400), sure: sure!.word, why: sure!.why.map((w) => clip(w, 120)), findings: findings.map((f) => clip(f, 160)), findingCount: r.answer!.findings.length, sources } : {}),
          },
        };
      }
      if (!opts.inbox) return fail('The inbox is not available on this server.');
      const m = opts.inbox.get(ref.id);
      if (!m) return fail(`No inbox thread ${id}. Use sua-find to look it up again.`);
      const responses = opts.inbox.listResponses(m.id);
      const proposed = responses.flatMap((r) => {
        if (!r.metaJson) return [];
        try {
          const meta = JSON.parse(r.metaJson) as { kind?: string; status?: string; ctaLabel?: string; rationale?: string };
          return meta.kind === 'action' && meta.status === 'proposed' ? [{ label: meta.ctaLabel ?? 'Run', why: meta.rationale ?? r.body }] : [];
        } catch { return []; }
      });
      const said = responses.filter((r) => r.role !== 'action').slice(-2).map((r) => r.body);
      const link = `${base}/inbox/${encodeURIComponent(m.id)}`;
      const head = `Thread ${id}: ${inboxLine(m)}. ${proposed.length ? `sua proposes ${String(proposed.length)} ${proposed.length === 1 ? 'action' : 'actions'} (shown only; run them in sua).` : 'No actions proposed.'} Open it: ${link}`;
      const body = [
        'Title:', quote(m.title, 200),
        ...(m.body.trim() ? ['Says:', quote(m.body, 600)] : []),
        ...(said.length ? ['Latest:', ...said.map((s) => quote(s, 500))] : []),
        ...(proposed.length ? ['Proposed:', ...proposed.map((p) => quote(`${p.label}: ${p.why}`, 300))] : []),
      ];
      return {
        content: [text([head, '', DATA_FENCE, ...body].join('\n'))],
        structuredContent: {
          view: 'thread', ...(full ? { full: true } : {}), id, title: clip(m.title, 160), waiting: m.status === 'awaiting_user', priority: m.priority, link,
          says: clip(m.body.trim() || said[said.length - 1] || '', full ? 1500 : 400),
          ...(full ? { latest: said.map((x) => clip(x, 800)) } : {}),
          proposed: proposed.slice(0, full ? 6 : 2).map((p) => ({ label: clip(p.label, 40), why: clip(p.why, full ? 400 : 200) })),
        },
      };
    },
  );

  // The card's way to draw a picture sua-show listed: one image, by the answer's ID and the picture's. Only the card calls it.
  const picture = registerAppTool(server,
    'sua-app-picture',
    {
      title: 'One picture of an answer',
      description: 'One of an answer\'s pictures as an image, by the answer\'s ID and the picture ID sua-show listed. Only the card calls it.',
      inputSchema: { id: z.string().max(200), picture: z.string().max(200) },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: { ui: { resourceUri: CARD_URI, visibility: ['app'] } },
    },
    async ({ id, picture }) => {
      const ref = parseItemId(id);
      const img = ref?.kind === 'answer' ? answerPictureBytes(opts.notebooks, ref.id, picture) : undefined;
      if (!img) return fail('That picture is gone.');
      if (img.bytes.length > PICTURE_MAX_BYTES) return fail('That picture is too big to show here. Open it in sua.');
      return { content: [{ type: 'image' as const, data: Buffer.from(img.bytes).toString('base64'), mimeType: img.contentType }] };
    },
  );

  if (opts.batches && opts.requests) registerAskTool(server, { notebooks: opts.notebooks, batches: opts.batches, requests: opts.requests, base, ...(opts.allowAsk ? { allow: opts.allowAsk } : {}) });
  const changes = opts.batches ? registerAppChangeTools(server, { notebooks: opts.notebooks, batches: opts.batches, ...(opts.requests ? { requests: opts.requests } : {}), ...(opts.withApply ? { withApply: true } : {}) }) : {};
  return { ...changes, picture };
}
