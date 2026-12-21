/**
 * Make a poster: an answer's TL;DR as one picture, drawn by the
 * answer-poster agent from the written answer and the page the question
 * named. It's started from the TL;DR page, within the question's budget;
 * its picture is filed with the answer's pictures and becomes the whole
 * card. Without a poster, an answer's card counts its sources and findings
 * and its lead ends at a whole sentence. (The agent's run is stubbed.)
 */
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { S, makeApp, COOKIE, PORT } from './notebooks.test-kit.js';

// A real (tiny) PNG: 1×1 white.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');

describe('Make a poster', () => {
  const get = async (app: Awaited<ReturnType<typeof makeApp>>, path: string) => (await request(app).get(path).set('Host', `127.0.0.1:${PORT}`).set('Cookie', COOKIE)).text;
  const post = (app: Awaited<ReturnType<typeof makeApp>>, path: string, body: Record<string, string> = {}) => request(app).post(path).set('Host', `127.0.0.1:${PORT}`).set('Origin', `http://127.0.0.1:${PORT}`).set('Cookie', COOKIE).type('form').send(body);
  const answered = async (named = true) => {
    const app = await makeApp();
    const { NotebookStore } = await import('@some-useful-agents/core');
    const store = NotebookStore.fromHandle(S.runStore.databaseHandle());
    const nb = store.create({ title: 'Position the rebrand', ...(named ? { given: [{ label: 'the page you named, rooms.example', text: 'https://rooms.example/\nRooms\n\nGive your coding agents room to build.', state: 'given', optional: true }] } : {}) } as never);
    store.setAnswer(nb.id, { question: 'Why now?', by: 'agent:notebook-writer', text: 'Lead with attention, not accountability. AI’s share of committed code rose from 42% to 65% in a year. The rest of this is detail that goes on for a while and should not be cut mid-word on the card at all, ever, under any circumstances whatsoever, because it is long enough to pass the limit of three hundred and twenty characters that the card allows for its lead, which it now cuts only at a sentence.', confidence: 'medium', basis: 'Sonar.', findings: [{ text: 'Sonar: 65% of committed code.', from: [] }, { text: 'Jellyfish: 84% peak at one or two.', from: [] }], open: [], at: new Date().toISOString() });
    const { getContext } = await import('../context.js');
    return { app, store, nb: store.get(nb.id)!, ctx: getContext(app.locals) };
  };

  it('what it is drawn from: the answer and the named page, in the answer page\'s look; or why not', async () => {
    const { posterInputs } = await import('../lib/notebook-poster.js');
    const { nb, store } = await answered();
    const from = posterInputs(nb, [], 'Fonts: Charter.');
    if ('reason' in from) throw new Error(from.reason);
    expect(from.inputs).toMatchObject({ PAGE_URL: 'https://rooms.example/', PAGE_ABOUT: 'The page the question named', PAGE_TEXT: 'Rooms\n\nGive your coding agents room to build.', TITLE: 'Position the rebrand', STYLE: 'Fonts: Charter.' });
    expect(JSON.parse(from.inputs.ANSWER)).toMatchObject({ text: expect.stringContaining('42% to 65%'), findings: [{ text: 'Sonar: 65% of committed code.' }, { text: 'Jellyfish: 84% peak at one or two.' }] });
    const unanswered = store.create({ title: 'Nothing yet' });
    expect(posterInputs(unanswered, [])).toEqual({ reason: 'There is no written answer to make a poster of yet.' });
    const { nb: noPage } = await answered(false);
    expect(posterInputs(noPage, [])).toEqual({ reason: 'A poster marks up a web page: the one the question named, or a source the answer cites. This answer has neither, so there is nothing to show.' });
  });

  it('no page named: it marks up the source the answer cites most; the TL;DR page says which, and a typed "poster" ask makes one', async () => {
    const { posterInputs, asksForPoster } = await import('../lib/notebook-poster.js');
    const { app, store, nb: noPage, ctx } = await answered(false);
    const once = store.addEntry(noPage.id, { kind: 'evidence', title: 'NBC', body: 'covers a split roll', by: 'you', source: 'https://nbc.example/hot-dog' });
    const most = store.addEntry(noPage.id, { kind: 'evidence', title: 'Dictionary', body: 'a sandwich consisting of a frankfurter in a split roll', by: 'you', source: 'https://www.dict.example/browse/hot-dog' });
    const unsourced = store.addEntry(noPage.id, { kind: 'evidence', title: 'A note', body: 'no page', by: 'you' });
    store.setAnswer(noPage.id, { question: 'Is a hot dog a sandwich?', by: 'agent:notebook-writer', text: 'Yes, by the dictionary.', confidence: 'medium', basis: 'Dictionaries.', findings: [{ text: 'NBC covers a split roll.', from: [once.id] }, { text: 'The dictionary calls it a sandwich.', from: [most.id, unsourced.id] }, { text: 'Both sides disagree on the definition.', from: [most.id, once.id, unsourced.id, unsourced.id] }], open: [], at: new Date().toISOString() });
    const nb = store.get(noPage.id)!;
    // Cited twice each; the first cited wins the tie. A note with no page never counts.
    const from = posterInputs(nb, store.entries(nb.id, 100));
    if ('reason' in from) throw new Error(from.reason);
    expect(from.inputs).toMatchObject({ PAGE_URL: 'https://nbc.example/hot-dog', PAGE_ABOUT: 'The source the answer cites most', PAGE_TEXT: 'covers a split roll' });
    expect(from.page).toEqual({ url: 'https://nbc.example/hot-dog', named: false });
    const page = await get(app, `/notebooks/${nb.id}/tldr`);
    expect(page).toContain('<strong>nbc.example/hot-dog</strong>, the source the answer cites most');
    expect(asksForPoster('make an annotated tldr')).toBe(true);
    expect(asksForPoster('Make it a poster')).toBe(true);
    expect(asksForPoster('Make it suitable for sharing on LinkedIn')).toBe(false);
    let ran = false;
    ctx.notebookPosterRun = async () => { ran = true; return { runId: 'run-poster-3', status: 'completed', result: JSON.stringify({ ok: false, reason: 'x' }) }; };
    try {
      expect((await post(app, `/notebooks/${nb.id}/tldr/redraw`, { ask: 'make an annotated tldr' })).headers.location).toBe(`/notebooks/${nb.id}/tldr`);
      for (let i = 0; i < 100 && ctx.notebookPosters?.get(nb.id)?.status === 'working'; i++) await new Promise((r) => setTimeout(r, 20));
      expect(ran).toBe(true);
    } finally { ctx.notebookPosterRun = undefined; }
    // No page at all: the TL;DR page says why instead of hiding the option, and so does a typed ask.
    const bare = store.create({ title: 'Nothing to mark up' } as never);
    store.setAnswer(bare.id, { question: 'Why?', by: 'agent:notebook-writer', text: 'Because.', confidence: 'low', basis: '', findings: [], open: [], at: new Date().toISOString() });
    expect(await get(app, `/notebooks/${bare.id}/tldr`)).toContain('This answer has neither, so there is nothing to show.');
    expect(decodeURIComponent((await post(app, `/notebooks/${bare.id}/tldr/redraw`, { ask: 'annotate it' })).headers.location)).toContain('This answer has neither');
  });

  it('from the TL;DR page: it works in the background, files the picture, and the poster becomes the whole card', async () => {
    const { app, store, nb, ctx } = await answered();
    const dir = mkdtempSync(join(tmpdir(), 'sua-poster-'));
    const file = join(dir, 'render-1.png');
    writeFileSync(file, PNG);
    let letGo: () => void = () => undefined;
    const gate = new Promise<void>((r) => { letGo = r; });
    const seen: Record<string, string>[] = [];
    ctx.notebookPosterRun = async (inputs) => { seen.push(inputs); await gate; return { runId: 'run-poster-1', status: 'completed', result: JSON.stringify({ title: nb.title, graphic_path: file }) }; };
    try {
      const page = await get(app, `/notebooks/${nb.id}/tldr`);
      expect(page).toContain('Make a poster');
      const before = /tldr\.png\?v=([^"&]+)/.exec(page)![1];
      expect(page).toContain(`action="/notebooks/${nb.id}/tldr/poster"`);
      const res = await post(app, `/notebooks/${nb.id}/tldr/poster`);
      expect(res.headers.location).toBe(`/notebooks/${nb.id}/tldr`);
      expect((await request(app).get(`/notebooks/${nb.id}/tldr/state`).set('Host', `127.0.0.1:${PORT}`).set('Cookie', COOKIE)).body).toEqual({ status: 'working' });
      expect(await get(app, `/notebooks/${nb.id}/tldr`)).toContain('sua is drawing a poster');
      // Its look is the answer page's: sua's fonts and colours by default.
      expect(seen[0].STYLE).toContain('JetBrains Mono');
      // A second press while it draws doesn't start another.
      expect(decodeURIComponent((await post(app, `/notebooks/${nb.id}/tldr/poster`)).headers.location)).toContain('already drawing a poster');
      letGo();
      for (let i = 0; i < 100 && ctx.notebookPosters?.get(nb.id)?.status === 'working'; i++) await new Promise((r) => setTimeout(r, 20));
      expect(store.pictureNoteIds(nb.id)).toHaveLength(1);
      const card = await get(app, `/notebooks/${nb.id}/tldr.html`);
      expect(card).toContain('class="tl tl--poster"');
      expect(card).toContain('Drawn by');
      // The poster carries its own "Made with sua": the card doesn't say it twice.
      expect(card).not.toContain('<span>Made with sua</span>');
      const after = await get(app, `/notebooks/${nb.id}/tldr`);
      expect(after).toContain('An answer poster, drawn on');
      // A new picture address, so the browser doesn't show the card from before the poster.
      expect(/tldr\.png\?v=([^"&]+)/.exec(after)![1]).not.toBe(before);
      // Its run counts toward the question's budget: it's on a pass of the notebook's.
      expect(store.passes(nb.id).some((p) => p.runIds?.includes('run-poster-1'))).toBe(true);
    } finally { ctx.notebookPosterRun = undefined; }
  });

  it("no poster: the agent's own reason, said on the TL;DR page; over budget, it doesn't start", async () => {
    const { app, nb, ctx } = await answered();
    ctx.notebookPosterRun = async () => ({ runId: 'run-poster-2', status: 'completed', result: JSON.stringify({ ok: false, reason: 'Fewer than two of the answer\'s numbers to show.' }) });
    try {
      await post(app, `/notebooks/${nb.id}/tldr/poster`);
      for (let i = 0; i < 100 && ctx.notebookPosters?.get(nb.id)?.status === 'working'; i++) await new Promise((r) => setTimeout(r, 20));
      expect(await get(app, `/notebooks/${nb.id}/tldr`)).toContain("No poster: Fewer than two of the answer&#39;s numbers to show.");
      ctx.notebookQuestionSpend = () => 999;
      expect(decodeURIComponent((await post(app, `/notebooks/${nb.id}/tldr/poster`)).headers.location)).toMatch(/spent \$999\.00 of its \$[\d.]+ budget, so sua won't start a poster/);
    } finally { ctx.notebookPosterRun = undefined; ctx.notebookQuestionSpend = undefined; }
  });

  it("without a poster, an answer's card counts its sources and findings, and its lead ends at a whole sentence", async () => {
    const { app, nb } = await answered();
    const card = await get(app, `/notebooks/${nb.id}/tldr.html`);
    expect(card).not.toContain('in the running');
    expect(card).toMatch(/>2<\/[^>]+>\s*<[^>]+>findings</);
    expect(card).toContain('Lead with attention, not accountability. AI’s share of committed code rose from 42% to 65% in a year.');
    expect(card).not.toMatch(/that the card allows for its…/);
  });
});
