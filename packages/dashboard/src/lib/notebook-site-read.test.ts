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

describe('a site review', () => {
  it('is what "does my site read well?" asks, not any question with a link', async () => {
    const { asksForSiteReview } = await import('./notebook-site-read.js');
    for (const q of ['Does my site read well? https://a.example', 'Review my homepage https://a.example', 'Is our messaging clear on https://a.example?', 'give me feedback on my landing page', 'Would a first-time visitor get what my site does?']) expect(asksForSiteReview(q), q).toBe(true);
    for (const q of ['What does https://a.example sell?', 'Compare these three pages', 'Read this article and summarise it']) expect(asksForSiteReview(q), q).toBe(false);
  });

  it('is planned as a read of the named page, three optional short asks, and the written answer, nothing between', async () => {
    const { asSiteReview } = await import('./notebook-site-read.js');
    const setup = { asked: 'Does my site read well? https://agents.example', statement: 'How agents.example reads', steps: [{ title: 'Find 5 sources', kind: 'find', target: 5, status: 'todo', tries: 0 }] as NotebookStep[], given: [{ label: 'the page you named, agents.example', text: 'https://agents.example\n…', state: 'given' }] };
    const out = asSiteReview(setup, [{ url: 'https://agents.example', host: 'agents.example' }]);
    expect(out.steps!.map((x) => [x.kind, x.title])).toEqual([['read', 'Read agents.example as a first-time visitor'], ['write', 'Write the site review']]);
    expect(out.steps![0]).toMatchObject({ page: 'https://agents.example' });
    expect(out).toMatchObject({ layout: { preset: 'answer' }, layoutBy: 'picked' });
    expect((out.given as Array<{ label: string; optional?: boolean; short?: boolean }>).slice(1)).toEqual(Object.values(SITE_READ_ASKS).map((a) => ({ label: a.label, why: a.why, optional: true, short: true })));
    // No page named, or not a review: as it was.
    expect(asSiteReview(setup, [])).toBe(setup);
    expect(asSiteReview({ ...setup, asked: 'What does it sell?', statement: 'x' }, [{ url: 'https://agents.example', host: 'agents.example' }]).steps!.map((x) => x.kind)).toEqual(['find']);
  });

  it('greets with what it will do and the one thing that sharpens it, not a shortlist\'s limits', async () => {
    const { notebookGreeting } = await import('./notebook-chat.js');
    const s = store();
    const nb = s.create({ title: 'Review how agents.example reads', statement: 'How agents.example reads' });
    s.setSteps(nb.id, [{ title: 'Read the page', kind: 'read', page: 'https://www.agents.example/' }, { title: 'Write', kind: 'write', shape: 'answer' }]);
    const g = notebookGreeting(s.get(nb.id)!);
    expect(g).toContain("I'll read agents.example the way a first-time visitor does");
    expect(g).toContain('**Who is the page for, and what should it get them to do?**');
    expect(g).not.toContain('limits');
  });

  it('takes who the page is for in a few words, kept as said and never read into a short form', () => {
    const s = store();
    const nb = s.create({ title: 'Does agents.example read well?' });
    s.addGiven(nb.id, { label: SITE_READ_ASKS.BUYER.label, why: 'x', optional: true, short: true });
    const g = s.get(nb.id)!.given![0]!;
    expect(g).toMatchObject({ short: true, state: 'missing' });
    s.answerGiven(nb.id, g.key, { text: 'Founders' });
    expect(siteReadGiven(s.get(nb.id)!).BUYER).toBe('Founders');
    expect(() => s.answerGiven(nb.id, g.key, { text: 'x' })).toThrow('Say it in a few words');
    // A paste still needs a few lines.
    s.addGiven(nb.id, { label: 'their pitch deck', why: 'x' });
    const deck = s.get(nb.id)!.given!.find((x) => x.label === 'their pitch deck')!;
    expect(() => s.answerGiven(nb.id, deck.key, { text: 'Founders' })).toThrow('Paste the text itself');
  });

  it('is written from the read: the writer\'s changes checked, its parts laid out in code, confidence capped on an assumed buyer', async () => {
    const { writeBriefing } = await import('./notebook-write.js');
    const { answerConfidence } = await import('@some-useful-agents/core');
    const s = store();
    const nb = s.create({ title: 'Does agents.example read well?', statement: 'How agents.example reads to a first-time visitor' });
    s.setSteps(nb.id, [{ title: 'Read the page', kind: 'read', page: URL_ }, { title: 'Write the site review', kind: 'write', shape: 'answer' }]);
    const steps = s.get(nb.id)!.steps!;
    await readSite({ notebookStore: s, notebookSiteReadRun: async () => RESULT } as never, s, nb.id, steps[0]!);
    let told: Record<string, unknown> = {};
    const writer = async (inputs: Record<string, string>) => {
      told = JSON.parse(inputs.NOTEBOOK!) as Record<string, unknown>;
      const ids = (JSON.parse(inputs.THEMES!) as Array<{ id: string }>).map((t) => t.id);
      return `<answer>${JSON.stringify({
        answer: 'After five seconds a stranger would say it is **some VR coding thing**.', confidence: 'high', basis: 'The page itself.',
        findings: [{ text: 'The hero says where, not what for.', from: ids.slice(0, 1), kind: 'interpretation' }], open: [],
        sections: [{ kind: 'text', title: 'Mine', body: 'The writer\'s own part.' }],
        site_review: { changes: [
          { before: 'BUILDING SOFTWARE IN MIXED REALITY', after: 'Direct your coding agents from one room, trusted by 500 teams.', why: 'Says what it does.' },
          { before: 'Words that are nowhere on the page', after: 'x', why: 'y' },
        ] },
      })}</answer>`;
    };
    const said = await writeBriefing({ notebookStore: s, notebookWriterRun: writer } as never, s, nb.id, steps[1]!);
    expect(said[0]).toMatch(/^wrote the answer \(high confidence\)/);
    expect((told.siteReview as { page: string; buyer: { given: boolean } })).toMatchObject({ page: URL_, buyer: { given: false } });
    const a = s.get(nb.id)!.answer!;
    expect(a.siteReview).toMatchObject({ dropped: 1, changes: [{ before: 'BUILDING SOFTWARE IN MIXED REALITY', section: 'Hero', needsProof: ['500'] }] });
    // Its note on the page is what the change cites.
    const note = s.entries(nb.id).find((e) => e.by === SITE_READ_BY && e.body.startsWith('"BUILDING SOFTWARE'))!;
    expect(a.siteReview!.changes[0]!.from).toEqual([note.id]);
    expect(a.sections!.map((x) => x.title)).not.toContain('Mine');
    expect(a.sections![0]!.title).toBe("Who it's for");
    expect(answerConfidence(s.get(nb.id)!, s.entries(nb.id))).toMatchObject({ shown: 'medium', why: expect.arrayContaining(['who the page is for is assumed, not something you said']) });
  });
});

describe('a question about what a page should say (ADR-0108)', () => {
  const REBRAND = "What 'why' and 'why now' should lead a rebrand of https://agentvision.app/?";

  it('is told from a review: research words want the read and the research; a review stays a review', async () => {
    const { asksWhatPageShouldSay, asksForPageResearch, asksForSiteReview, asksAboutOwnPage } = await import('./notebook-site-read.js');
    for (const q of [REBRAND, 'What should our homepage lead with? https://a.example', 'Rewrite this vendor\'s headline https://v.example', 'Our positioning on https://a.example']) expect(asksWhatPageShouldSay(q), q).toBe(true);
    for (const q of ['Is this vendor any good? https://v.example', 'Does my site read well? https://a.example']) expect(asksWhatPageShouldSay(q), q).toBe(false);
    // "Is my messaging clear?" is a review: no research words.
    expect(asksForSiteReview('Is my messaging clear on https://a.example?')).toBe(true);
    expect(asksForPageResearch('Is my messaging clear on https://a.example?')).toBe(false);
    expect(asksAboutOwnPage(REBRAND)).toBe(false);
    expect(asksAboutOwnPage('Rewrite our headline')).toBe(true);
  });

  it('reads the page first and keeps the drafter\'s research, with the three asks; a review is still read then write; anything else as it was', async () => {
    const { withPageRead } = await import('./notebook-site-read.js');
    const pages = [{ url: 'https://agentvision.app/', host: 'agentvision.app' }];
    const drafted = [{ title: 'Find sources for the rebrand case', kind: 'find', status: 'todo', tries: 0 }, { title: 'Check claims', kind: 'check', status: 'todo', tries: 0 }, { title: 'Write the sourced answer', kind: 'write', shape: 'answer', status: 'todo', tries: 0 }] as NotebookStep[];
    const out = withPageRead({ asked: REBRAND, statement: 'Why and why now for the rebrand', steps: drafted }, pages);
    expect(out.steps!.map((x) => x.kind)).toEqual(['read', 'find', 'check', 'write']);
    expect(out.steps![0]).toMatchObject({ page: 'https://agentvision.app/' });
    expect(((out as { given?: unknown }).given as Array<{ label: string }>).map((g) => g.label)).toEqual(Object.values(SITE_READ_ASKS).map((a) => a.label));
    expect(out).toMatchObject({ layout: { preset: 'answer' }, layoutBy: 'picked' });
    // Six steps at most: the read and the write stay.
    const many = Array.from({ length: 6 }, (_, i) => ({ title: `Find ${String(i)}`, kind: 'find', status: 'todo', tries: 0 })) as NotebookStep[];
    const capped = withPageRead({ asked: REBRAND, statement: 'x', steps: [...many, drafted[2]!] }, pages);
    expect(capped.steps!.map((x) => x.kind)).toEqual(['read', 'find', 'find', 'find', 'find', 'write']);
    expect(withPageRead({ asked: 'Does my site read well? https://agentvision.app/', statement: 'x', steps: drafted }, pages).steps!.map((x) => x.kind)).toEqual(['read', 'write']);
    const other = { asked: 'Is this vendor any good? https://agentvision.app/', statement: 'x', steps: drafted };
    expect(withPageRead(other, pages)).toBe(other);
  });

  it('an answer already written about a page it never read: the read goes before its write, which is done again', async () => {
    const { stepsWithRead } = await import('./notebook-site-read.js');
    const s = store();
    const nb = s.create({ title: 'Position the AgentVision rebrand', statement: REBRAND });
    s.setSteps(nb.id, [{ title: 'Find', kind: 'find' }, { title: 'Check', kind: 'check' }, { title: 'Write', kind: 'write', shape: 'answer' }]);
    for (const st of s.get(nb.id)!.steps!) s.updateStep(nb.id, st.id, { status: 'done' });
    const plan = stepsWithRead(s.get(nb.id)!);
    if ('reason' in plan) throw new Error(plan.reason);
    expect(plan.page).toBe('https://agentvision.app/');
    expect(plan.steps.map((x) => [x.kind, x.status])).toEqual([['find', 'done'], ['check', 'done'], ['read', 'todo'], ['write', 'todo']]);
    s.setSteps(nb.id, plan.steps);
    expect(stepsWithRead(s.get(nb.id)!)).toEqual({ reason: 'It already reads the page.' });
    const none = s.create({ title: 'No page', statement: 'Why now for our rebrand?' });
    s.setSteps(none.id, [{ title: 'Write', kind: 'write', shape: 'answer' }]);
    expect(stepsWithRead(s.get(none.id)!)).toEqual({ reason: 'Its question names no page to read.' });
  });

  it('greets with the line, the case and the changes toward it', async () => {
    const { notebookGreeting } = await import('./notebook-chat.js');
    const s = store();
    const nb = s.create({ title: 'Position the rebrand', statement: REBRAND });
    s.setSteps(nb.id, [{ title: 'Read', kind: 'read', page: 'https://agentvision.app/' }, { title: 'Find', kind: 'find' }, { title: 'Write', kind: 'write', shape: 'answer' }]);
    expect(notebookGreeting(s.get(nb.id)!)).toContain('then research the case, and write the line to lead with, why, and the changes that move the page toward it');
  });

  it('is written with both halves: the writer\'s case first, then the changes, then who it\'s for; the research keeps its source slots', async () => {
    const { writeBriefing } = await import('./notebook-write.js');
    const s = store();
    const nb = s.create({ title: 'Position the rebrand', statement: REBRAND });
    s.setSteps(nb.id, [{ title: 'Read the page', kind: 'read', page: URL_ }, { title: 'Find', kind: 'find' }, { title: 'Write', kind: 'write', shape: 'answer' }]);
    const steps = s.get(nb.id)!.steps!;
    await readSite({ notebookStore: s, notebookSiteReadRun: async () => RESULT } as never, s, nb.id, steps[0]!);
    for (let i = 0; i < 9; i++) s.addEntry(nb.id, { kind: 'evidence', title: `Survey ${String(i)}`, body: `"Agents write ${String(40 + i)}% of code."`, by: 'agent:finder', source: `https://survey${String(i)}.example/report` });
    let told: Record<string, unknown> = {};
    let themes: Array<{ id: string; source?: string }> = [];
    const writer = async (inputs: Record<string, string>) => {
      told = JSON.parse(inputs.NOTEBOOK!) as Record<string, unknown>;
      themes = JSON.parse(inputs.THEMES!) as typeof themes;
      return `<answer>${JSON.stringify({
        answer: 'Lead with **Direct your coding agents from one room.** Agents now write most code.', confidence: 'high', basis: 'Surveys and the page.',
        findings: [{ text: 'Agents write 48% of code.', from: [themes[0]!.id], kind: 'fact' }], open: [],
        sections: [{ kind: 'text', title: 'Why now', body: 'The share of code agents write rose.' }, { kind: 'table', title: 'The case', shape: 'checks', columns: ['Part', 'What backs it'], rows: [
          { cells: ['Why now', 'A survey'], from: [themes[0]!.id], mark: 'outside' },
          { cells: ['Why', 'The page'], from: [themes.find((t) => t.source === URL_)!.id], mark: 'outside' },
        ] }],
        site_review: { changes: [{ before: 'BUILDING SOFTWARE IN MIXED REALITY', after: 'Direct your coding agents from one room.', why: 'Says what it does.' }] },
      })}</answer>`;
    };
    await writeBriefing({ notebookStore: s, notebookWriterRun: writer } as never, s, nb.id, steps[2]!);
    expect(told.siteReview).toMatchObject({ withResearch: true, ownPage: false });
    // Eight research sources, then the read's notes in slots of their own.
    const research = themes.filter((t) => t.source?.includes('survey'));
    expect(research).toHaveLength(8);
    expect(themes.some((t) => t.source === URL_)).toBe(true);
    const a = s.get(nb.id)!.answer!;
    expect(a.sections!.slice(0, 4).map((x) => x.title)).toEqual(['Why now', 'The case', 'The top changes', "Who it's for"]);
    // An "outside source" that cites only the page's own read is the page's own word (ADR-0111).
    const kase = a.sections!.find((x) => x.title === 'The case') as { rows: Array<{ mark?: string }> };
    expect(kase.rows.map((r) => r.mark)).toEqual(['outside', 'own']);
  });
});
