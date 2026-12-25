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
    const from = posterInputs(nb, 'Fonts: Charter.');
    if ('reason' in from) throw new Error(from.reason);
    expect(from.inputs).toMatchObject({ PAGE_URL: 'https://rooms.example/', PAGE_TEXT: 'Rooms\n\nGive your coding agents room to build.', TITLE: 'Position the rebrand', STYLE: 'Fonts: Charter.' });
    expect(JSON.parse(from.inputs.ANSWER)).toMatchObject({ text: expect.stringContaining('42% to 65%'), findings: [{ text: 'Sonar: 65% of committed code.' }, { text: 'Jellyfish: 84% peak at one or two.' }] });
    const unanswered = store.create({ title: 'Nothing yet' });
    expect(posterInputs(unanswered)).toEqual({ reason: 'There is nothing in it to make a poster of yet. Run its first step, or add an option.' });
    const { nb: noPage } = await answered(false);
    // No page named: no screenshot; the agent shows a photo (or a drawing) of what the answer is about.
    const none = posterInputs(noPage);
    if ('reason' in none) throw new Error(none.reason);
    expect(none.inputs).toMatchObject({ PAGE_URL: '', PAGE_TEXT: '' });
    expect(none.page).toBeUndefined();
  });

  it('a site review: the poster gets its checked changes, and the page its read read', async () => {
    const { posterInputs } = await import('../lib/notebook-poster.js');
    const { nb: plain } = await answered();
    const from = posterInputs(plain);
    if ('reason' in from) throw new Error(from.reason);
    expect(from.inputs.REVIEW).toBe('');
    const review = { ...plain, given: [], siteRead: { url: 'https://agents.example/' } as never,
      answer: { ...plain.answer!, siteReview: { changes: [{ before: 'Reclaim your attention.', after: 'See which agent needs you next.', why: 'Vague.', needsProof: ['next'], section: 'Hero', from: ['e-1'] }] } } };
    const r = posterInputs(review);
    if ('reason' in r) throw new Error(r.reason);
    expect(r.page).toBe('https://agents.example/');
    expect(JSON.parse(r.inputs.REVIEW)).toEqual({ changes: [{ before: 'Reclaim your attention.', after: 'See which agent needs you next.', why: 'Vague.', needsProof: ['next'], section: 'Hero' }] });
  });

  it('no page named: the TL;DR page says it shows a photo or a drawing, and a typed "poster" ask makes one', async () => {
    const { asksForPoster } = await import('../lib/notebook-poster.js');
    const { app, store, ctx } = await answered(false);
    const nb = store.create({ title: 'Settle the hot dog' } as never);
    store.setAnswer(nb.id, { question: 'Is a hot dog a sandwich?', by: 'agent:notebook-writer', text: 'Yes, by the dictionary.', confidence: 'medium', basis: 'Dictionaries.', findings: [], open: [], at: new Date().toISOString() });
    const page = await get(app, `/notebooks/${nb.id}/tldr`);
    expect(page).toContain('marks up a free photo of what the answer is about, credited (or a drawing when none fits)');
    expect(page).toContain('>Illustrated poster</button>');
    expect(asksForPoster('make an annotated tldr')).toBe(true);
    expect(asksForPoster('Make it a poster')).toBe(true);
    expect(asksForPoster('Make it suitable for sharing on LinkedIn')).toBe(false);
    let ran = '';
    ctx.notebookPosterRun = async (inputs: Record<string, string>) => { ran = inputs.PAGE_URL ?? 'none'; return { runId: 'run-poster-3', status: 'completed', result: JSON.stringify({ ok: false, reason: 'x' }) }; };
    try {
      expect((await post(app, `/notebooks/${nb.id}/tldr/redraw`, { ask: 'make an annotated tldr' })).headers.location).toBe(`/notebooks/${nb.id}/tldr`);
      for (let i = 0; i < 100 && ctx.notebookPosters?.get(nb.id)?.status === 'working'; i++) await new Promise((r) => setTimeout(r, 20));
      expect(ran).toBe('');
    } finally { ctx.notebookPosterRun = undefined; }
    // Nothing in it yet: no poster pill, and a typed ask says why.
    const bare = store.create({ title: 'Nothing written yet' } as never);
    expect(await get(app, `/notebooks/${bare.id}/tldr`)).not.toContain('Illustrated poster');
    expect(decodeURIComponent((await post(app, `/notebooks/${bare.id}/tldr/redraw`, { ask: 'Make it an illustrated poster' })).headers.location)).toContain('There is nothing in it to make a poster of yet.');
  });

  it('every kind of notebook can have one: a shortlist, a decision, a plan, talking points; drawn from what it holds', async () => {
    const { posterAnswerOf, posterInputs } = await import('../lib/notebook-poster.js');
    const { app, store, ctx } = await answered();
    // A shortlist that ends in a step of yours: nothing is written, so it is drawn from its options.
    const list = store.create({ title: 'Clock radios', statement: 'Find a split-flap clock radio under $100.' });
    store.setFields(list.id, [{ key: 'asking_price', label: 'Asking price', type: 'money', role: 'price' }, { key: 'listing_url', label: 'Listing', type: 'link' }]);
    store.upsertOption(list.id, { title: 'GE 7-4305', by: 'you', fingerprint: 'https://a.example/1', data: { asking_price: 38.33, listing_url: 'https://a.example/1' } });
    store.upsertOption(list.id, { title: 'Sony 8FC-59W', by: 'you', fingerprint: 'https://b.example/2', data: { asking_price: 64 } });
    const made = posterAnswerOf(store.get(list.id)!, store.entries(list.id, 100))!;
    expect(made).toMatchObject({ question: 'Find a split-flap clock radio under $100.', confidence: 'low', basis: 'A shortlist still being worked on: nothing is chosen yet.' });
    expect(made.text).toMatch(/^2 options are in the running\. Nothing is chosen yet; the first is /);
    // Each option with its facts, in the notebook's own words and numbers; a link isn't a fact to draw.
    expect(made.findings).toEqual(expect.arrayContaining(['GE 7-4305: Asking price $38.33', 'Sony 8FC-59W: Asking price $64']));
    const from = posterInputs(store.get(list.id)!, undefined, store.entries(list.id, 100));
    if ('reason' in from) throw new Error(from.reason);
    expect(JSON.parse(from.inputs.ANSWER)).toMatchObject({ text: made.text, findings: made.findings.map((f) => ({ text: f })) });
    // Its TL;DR page offers the poster, and the ask starts one.
    expect(await get(app, `/notebooks/${list.id}/tldr`)).toContain('Illustrated poster');
    let got = '';
    ctx.notebookPosterRun = async (inputs: Record<string, string>) => { got = inputs.ANSWER ?? ''; return { runId: 'r-list', status: 'failed', error: 'stopped for the test' }; };
    try {
      expect((await post(app, `/notebooks/${list.id}/tldr/redraw`, { ask: 'Make it an illustrated poster' })).headers.location).toBe(`/notebooks/${list.id}/tldr`);
      for (let i = 0; i < 100 && ctx.notebookPosters?.get(list.id)?.status === 'working'; i++) await new Promise((r) => setTimeout(r, 20));
      expect(JSON.parse(got)).toMatchObject({ findings: made.findings.map((f) => ({ text: f })) });
    } finally { ctx.notebookPosterRun = undefined; }

    // A plan and a meeting's talking points: from their own parts.
    const plan = posterAnswerOf({ ...store.get(list.id)!, plan: { summary: 'Three days in Lisbon.', items: [{ when: 'Day 1', title: 'Alfama on foot' }, { when: 'Day 2', title: 'Sintra by train' }], before: [], open: ['Book the train'] } } as never, []);
    expect(plan).toMatchObject({ text: 'Three days in Lisbon.', findings: ['Day 1: Alfama on foot', 'Day 2: Sintra by train'], open: ['Book the train'], basis: 'A plan in order, not a researched answer.' });
    const talk = posterAnswerOf({ ...store.get(list.id)!, briefing: { points: [{ text: 'Ask about the Q3 roadmap', why: 'it slipped twice' }], questions: ['Who owns pricing?'], watch: [] } } as never, []);
    expect(talk).toMatchObject({ text: '1 talking point for Clock radios. First: Ask about the Q3 roadmap', findings: ['Ask about the Q3 roadmap (it slipped twice)'], open: ['Who owns pricing?'] });
    // Nothing in it: nothing to draw.
    expect(posterAnswerOf(store.create({ title: 'Empty' }), [])).toBeUndefined();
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
      // A pill among the other ways to draw it, which asks the redraw for the poster.
      expect(page).toContain('value="Make it an illustrated poster"');
      expect(page).toContain('<strong>rooms.example</strong>, the page you named');
      expect(page).not.toContain('nbt__poster');
      const before = /tldr\.png\?v=([^"&]+)/.exec(page)![1];
      const res = await post(app, `/notebooks/${nb.id}/tldr/redraw`, { ask: 'Make it an illustrated poster' });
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
