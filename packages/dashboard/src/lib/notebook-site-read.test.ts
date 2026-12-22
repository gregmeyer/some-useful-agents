import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RunStore, NotebookStore, stepProgress, optionSteps, type NotebookStep } from '@some-useful-agents/core';
import { readSite, readSiteResult, siteReadEvidence, sitePage, siteReadGiven, SITE_READ_ASKS, SITE_READ_BY } from './notebook-site-read.js';
import { suaStepAgent, suaStepAgentName } from './notebook-step-agents.js';
import { updateSteps, givenUpdateSteps, progressWords } from './notebook-steps.js';

let dir: string | undefined;
let runs: RunStore | undefined;
afterEach(() => { try { runs?.close(); } catch { /* ignore */ } if (dir) rmSync(dir, { recursive: true, force: true }); dir = undefined; runs = undefined; });

function store(): NotebookStore {
  dir = mkdtempSync(join(tmpdir(), 'sua-siteread-'));
  runs = new RunStore(join(dir, 'runs.db'));
  return NotebookStore.fromHandle(runs.databaseHandle());
}

// The site reader's result (its check node's output): the read as a JSON string, its quotes already checked against the page.
const READ = {
  buyer: { who: 'A developer who runs coding agents and owns a headset.', given: false },
  goal: { what: 'Request beta access.', given: false },
  five_second: {
    desktop: { is: 'A headset app for coding agents', for: 'developers', do: 'request beta access', repeat_back: 'Some VR thing for AI coding?', matches: false },
    phone: { is: 'Unclear', for: 'unclear', do: 'request beta access', repeat_back: 'An app, maybe', matches: false },
  },
  works: [{ quote: 'Direct the work, not the windows.', why: 'Names the job in five words.' }],
  observations: [
    { quote: 'BUILDING SOFTWARE IN MIXED REALITY', section: 'Hero', viewport: 'desktop', job: 'say what it is', verdict: 'weak', kind: 'opinion', why: 'Says where, not what for.' },
    { quote: 'Request beta access', section: 'Hero', viewport: 'phone', job: 'the ask', verdict: 'broken', kind: 'observation', why: 'Nothing says what happens after.' },
  ],
  cta: { quote: 'Request beta access', competing: 2, after: 'Not said.', fits: true, why: 'A beta.' },
  proof: [{ claim: 'Agents now do the bulk of the coding.', proof: null, would_land: 'A number from a named survey.' }],
  objections: [{ objection: 'Do I need a headset?', answer: 'Apple Vision Pro with visionOS 26 or later.' }],
  jargon: [{ quote: 'Context Orb', explained: false }],
  has: { pricing: false, social_proof: false },
  couldnt_see: ['The demo panel stayed blank.'],
  quotes: { checked: 12, dropped: 1, examples: ['a quote not on the page'] },
  notes: [],
};
const RESULT = JSON.stringify({ ok: true, reason: '', read: JSON.stringify(READ) });
const URL_ = 'https://agents.example/';

describe('a read step\'s page', () => {
  it('is its own, else the page the question named, else an address in what it is for', () => {
    expect(sitePage({ given: [], statement: '' }, { page: 'https://mine.example' })).toBe('https://mine.example');
    expect(sitePage({ given: [{ key: 'k', label: 'the page you named, agents.example', state: 'given', text: `${URL_}\nAgents\n\nwords` }], statement: '' } as never, {})).toBe(URL_);
    expect(sitePage({ given: [], statement: 'Does https://shop.example/home read well?' }, {})).toBe('https://shop.example/home');
    expect(sitePage({ given: [], statement: 'Does my site read well?' }, {})).toBeUndefined();
  });

  it('is kept on the step, and only as an address', () => {
    const s = store();
    const nb = s.create({ title: 'Does my site read well?' });
    s.setSteps(nb.id, [{ title: 'Read the page', kind: 'read', page: URL_ }, { title: 'Bad', kind: 'read', page: 'not a page' }]);
    const steps = s.get(nb.id)!.steps!;
    expect(steps[0]).toMatchObject({ kind: 'read', page: URL_ });
    expect(steps[1]!.page).toBeUndefined();
  });
});

describe('the site reader\'s result', () => {
  it('becomes a read, its fields as kept', () => {
    const got = readSiteResult(RESULT, URL_, 'run-1', '2026-12-22T00:00:00.000Z');
    expect('read' in got).toBe(true);
    const read = (got as { read: import('@some-useful-agents/core').NotebookSiteRead }).read;
    expect(read).toMatchObject({ url: URL_, runId: 'run-1', at: '2026-12-22T00:00:00.000Z', buyer: { given: false }, has: { pricing: false, socialProof: false } });
    expect(read.firstScreen.desktop).toMatchObject({ repeatBack: 'Some VR thing for AI coding?', matches: false });
    expect(read.observations).toHaveLength(2);
    expect(read.proof[0]).toEqual({ claim: 'Agents now do the bulk of the coding.', wouldLand: 'A number from a named survey.' });
    expect(read.couldntSee).toEqual(['The demo panel stayed blank.']);
    expect(read.quotes).toEqual({ checked: 12, dropped: 1, examples: ['a quote not on the page'] });
  });

  it('says why when there is no read', () => {
    expect(readSiteResult(JSON.stringify({ ok: false, reason: 'The read had no observations left that quote the page.', read: '' }), URL_)).toEqual({ error: 'The read had no observations left that quote the page.' });
    expect(readSiteResult('not json', URL_)).toEqual({ error: 'its answer wasn\'t the read' });
    expect(readSiteResult(JSON.stringify({ ok: true, read: JSON.stringify({ ...READ, observations: [] }) }), URL_)).toEqual({ error: 'no note on the page was left that quotes it' });
  });

  it('files each note as evidence, in the page\'s words, saying an opinion is one', () => {
    const read = (readSiteResult(RESULT, URL_) as { read: import('@some-useful-agents/core').NotebookSiteRead }).read;
    const ev = siteReadEvidence(read);
    expect(ev.map((e) => e.title)).toEqual(['What works: Direct the work, not the windows.', 'Weak: BUILDING SOFTWARE IN MIXED REALITY', 'Broken: Request beta access']);
    expect(ev[1]!.body).toBe('"BUILDING SOFTWARE IN MIXED REALITY" (under "Hero", on a desktop) Weak (an opinion): Says where, not what for.');
  });
});

describe('a read step', () => {
  const ctx = (s: NotebookStore, seen: Array<Record<string, string>>, result = RESULT) => ({ notebookStore: s, notebookSiteReadRun: async (inputs: Record<string, string>) => { seen.push(inputs); return result; } }) as never;

  it('reads the page with what its owner said, keeps the read and files it as evidence of the page', async () => {
    const s = store();
    const nb = s.create({ title: 'Does agents.example read well?' });
    s.setSteps(nb.id, [{ title: 'Read the page', kind: 'read', page: URL_ }]);
    s.addGiven(nb.id, { label: SITE_READ_ASKS.BUYER.label, text: 'Developers who run several coding agents at once.' });
    const seen: Array<Record<string, string>> = [];
    const step = s.get(nb.id)!.steps![0]!;
    const notes = await readSite(ctx(s, seen), s, nb.id, step);
    expect(seen[0]).toEqual({ URL: URL_, BUYER: 'Developers who run several coding agents at once.', GOAL: '', TRAFFIC: '' });
    expect(notes).toEqual(['read agents.example: 2 notes, 1 that works', "1 of 12 quotes weren't on the page word for word and were left out", "couldn't see 1 thing on it"]);
    const after = s.get(nb.id)!;
    expect(after.siteRead?.observations).toHaveLength(2);
    const ev = s.entries(nb.id).filter((e) => e.by === SITE_READ_BY);
    expect(ev).toHaveLength(3);
    expect(ev.every((e) => e.kind === 'evidence' && e.fingerprint === URL_)).toBe(true);
    expect(stepProgress(after, s.entries(nb.id), step)).toMatchObject({ met: true, have: 1, want: 1 });

    // Read again: the read is replaced, and its notes too (never two reads of one page).
    await readSite(ctx(s, seen), s, nb.id, step);
    expect(s.entries(nb.id).filter((e) => e.by === SITE_READ_BY)).toHaveLength(3);
  });

  it('keeps nothing when the reader found nothing, and says so', async () => {
    const s = store();
    const nb = s.create({ title: 'Does agents.example read well?' });
    s.setSteps(nb.id, [{ title: 'Read the page', kind: 'read', page: URL_ }]);
    const step = s.get(nb.id)!.steps![0]!;
    const notes = await readSite(ctx(s, [], JSON.stringify({ ok: false, reason: 'There was no page text to check the read against.' })), s, nb.id, step);
    expect(notes).toEqual(['site-reader: There was no page text to check the read against.']);
    expect(s.get(nb.id)!.siteRead).toBeUndefined();
    expect(stepProgress(s.get(nb.id)!, [], step)).toMatchObject({ met: false, missing: ['how the page reads'] });
  });

  it('has no page to read, and says to name one', async () => {
    const s = store();
    const nb = s.create({ title: 'Does my site read well?' });
    s.setSteps(nb.id, [{ title: 'Read the page', kind: 'read' }]);
    const seen: Array<Record<string, string>> = [];
    expect(await readSite(ctx(s, seen), s, nb.id, s.get(nb.id)!.steps![0]!)).toEqual(['there was no page to read: name one (its address) in the step or the question']);
    expect(seen).toEqual([]);
  });

  it('is sua\'s site reader\'s, about a page not options, and runs again with an update', () => {
    expect(suaStepAgent('read')).toBe('site-reader');
    expect(suaStepAgentName('read')).toBe('sua’s site reader');
    const steps = [{ id: 's1', title: 'Read the page', kind: 'read', status: 'done', tries: 1 }, { id: 's2', title: 'Find', kind: 'find', status: 'done', tries: 1 }, { id: 's3', title: 'Answer', kind: 'write', shape: 'answer', status: 'done', tries: 1 }] as NotebookStep[];
    expect(optionSteps(steps).map((x) => x.id)).toEqual(['s2']);
    expect(updateSteps({ steps }).map((x) => x.id)).toEqual(['s1', 's2', 's3']);
    // What its owner told it changes the read and what's written from it, not a search.
    expect(givenUpdateSteps({ steps }).map((x) => x.id)).toEqual(['s1', 's3']);
    expect(progressWords({ kind: 'read' }, { have: 1, want: 1 })).toBe('page read');
  });

  it('reads what its owner said, by label', () => {
    expect(siteReadGiven({ given: [{ key: 'a', label: 'what the page must get a visitor to do', state: 'given', text: 'Book a demo with sales.' }, { key: 'b', label: 'where its visitors come from', state: 'missing' }] } as never)).toEqual({ BUYER: '', GOAL: 'Book a demo with sales.', TRAFFIC: '' });
  });
});
