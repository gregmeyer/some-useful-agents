/**
 * The answer-poster example agent: a model picks what goes on the poster
 * and Fable draws it, but code decides what may be on it. Every number has
 * to be the answer's, every phrase to mark has to be on the page, every
 * quote the page's or the answer's, and the page's screenshot has to be in
 * it. These run those steps on fixtures (no model, no network).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { withShellHelpers } from './node-spawner.js';
import { parseAgent } from './agent-yaml.js';

const yaml = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'agents', 'examples', 'answer-poster.yaml'), 'utf8');
const hasPython = spawnSync('python3', ['--version']).status === 0;

function shellNode(id: string, env: Record<string, string>): Promise<Record<string, unknown>> {
  const node = parseAgent(yaml).nodes.find((n) => n.id === id) as { command: string };
  return new Promise((resolve, reject) => {
    const p = spawn('bash', ['-c', node.command], { env: withShellHelpers({ ...process.env, ...env } as Record<string, string>) });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => { out += String(d); });
    p.stderr.on('data', (d) => { err += String(d); });
    p.on('close', (code) => { if (code !== 0) reject(new Error(err)); else resolve(JSON.parse(out.trim().split('\n').at(-1)!) as Record<string, unknown>); });
  });
}

const ANSWER = JSON.stringify({
  text: 'Lead with "Your coding agents are working. See which one needs you." AI’s share of committed code rose from 42% to 65% in a year (Sonar, 1,026 developers).',
  findings: [{ text: 'Jellyfish shows 84% of users peak at one or two concurrent agents, 11.4% at three and 4.7% at four or more.' }],
});
const PAGE = 'Give your coding agents room to build. Manage multiple agents working in parallel. Give them direction, answer questions.';
const pick = (p: Record<string, unknown>) => `<poster>${JSON.stringify({ skip: '', lead_label: 'Recommended lead', lead: 'Your coding agents are working. See which one needs you.', dropped: null, confidence: 'fairly sure', sources: ['Sonar', 'Jellyfish'],
  blocks: [{ title: 'Why now', kind: 'change', items: [{ label: 'then', value: '42%' }, { label: 'now', value: '65%' }], caption: 'of code AI-made or assisted', source: 'Sonar' }],
  marks: [{ phrase: 'Manage multiple agents working in parallel', note: '84% of Claude Code users peak at 1–2 at once', source: 'Jellyfish' }], ...p })}</poster>`;
/** What shows on the page's first screen, one piece per line (web-screenshot's `visible`). */
const SHOWN = 'Give your coding agents room to build.\nManage multiple agents working in parallel. Give them direction, answer questions.';
const env = (extra: Record<string, string>) => ({ ANSWER, PAGE_TEXT: `${PAGE} Agents now do the bulk of the coding.`, PAGE_URL: 'https://rooms.example/', UPSTREAM_LOOK_OUTPUTS: JSON.stringify({ visible: SHOWN }), ...extra });

describe('answer-poster wiring', () => {
  it('picks, checks in code, screenshots with the phrases, draws on Fable with one look, verifies, fixes only when needed, renders', () => {
    const agent = parseAgent(yaml);
    expect(agent.nodes.map((n) => n.id)).toEqual(['look', 'pick', 'check', 'shot', 'photo', 'draw', 'verify', 'fix', 'final', 'render']);
    // A named page is screenshotted; with none, a free photo of the thing (else Fable draws it).
    expect(agent.nodes.find((n) => n.id === 'photo')).toMatchObject({ tool: 'free-photo', onlyIf: { upstream: 'check', field: 'photo', equals: true }, toolInputs: { query: '{{upstream.check.search}}' } });
    // It looks at the page first, so a mark is chosen from what shows.
    expect(agent.nodes.find((n) => n.id === 'look')).toMatchObject({ tool: 'web-screenshot', optional: true });
    expect(agent.nodes.find((n) => n.id === 'pick')!.prompt).toContain('{{upstream.look.visible}}');
    expect(agent.skills).toEqual(['drawing-artboards', 'drawing-scenes']);
    expect(agent.nodes.find((n) => n.id === 'shot')).toMatchObject({ tool: 'web-screenshot', onlyIf: { upstream: 'check', field: 'page', equals: true }, toolInputs: { find: '{{upstream.check.phrases}}' } });
    expect(agent.nodes.find((n) => n.id === 'draw')).toMatchObject({ provider: 'claude', model: 'fable', tools: ['picture-from-svg'], maxTurns: 4 });
    expect(agent.nodes.find((n) => n.id === 'fix')).toMatchObject({ onlyIf: { upstream: 'verify', field: 'ok', equals: false }, maxTurns: 1 });
    expect(agent.nodes.find((n) => n.id === 'render')).toMatchObject({ tool: 'picture-from-svg', onlyIf: { upstream: 'final', field: 'ok', equals: true }, toolInputs: { svg: '{{upstream.final.svg}}', form: 'annotated-page' } });
    // Only the drawing step has a tool; the pick never researches.
    expect(agent.nodes.filter((n) => n.type === 'llm-prompt' && n.tools?.length).map((n) => n.id)).toEqual(['draw']);
  });
});

describe.skipIf(!hasPython)('answer-poster check', () => {
  it('a good pick passes, with the phrases to find; a mark not on the first screen is dropped; its sources are what it shows', async () => {
    const out = await shellNode('check', env({ UPSTREAM_PICK_RESULT: pick({ sources: ['Made-up Inc'], marks: [
      { phrase: 'Manage multiple agents working in parallel', note: 'Most peak at 1–2 at once', source: 'Jellyfish' },
      { phrase: 'Agents that never sleep', note: 'Not on the page', source: '' },
      // On the page, but further down than the picture shows.
      { phrase: 'Agents now do the bulk of the coding', note: 'Below the first screen', source: 'Sonar' },
    ] }) }));
    expect(out).toMatchObject({ ok: true, phrases: 'Manage multiple agents working in parallel', dropped_marks: 2 });
    const poster = JSON.parse(String(out.poster)) as { marks: unknown[]; sources: string[] };
    expect(poster.marks).toHaveLength(1);
    expect(poster.sources).toEqual(['Sonar', 'Jellyfish']);
  });

  it("no picture of the page: no poster, and it says so", async () => {
    expect(await shellNode('check', env({ UPSTREAM_PICK_RESULT: pick({}), UPSTREAM_LOOK_OUTPUTS: JSON.stringify({ visible: '' }) }))).toMatchObject({ ok: false, reason: "Couldn't take a picture of the page." });
  });

  it('no page named: a photo of the thing, its parts marked (no phrases to find on a page)', async () => {
    const out = await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: pick({ subject: { search: 'hot dog', what: 'a hot dog in its bun' }, marks: [
      { part: 'the split roll', note: 'Sonar: 65% of committed code', source: 'Sonar' },
      { part: '', note: 'no part named' },
      { phrase: 'Manage multiple agents working in parallel', note: 'a page mark, not a part' },
    ] }) }), PAGE_URL: '' });
    expect(out).toMatchObject({ ok: true, picture: 'photo', page: false, photo: true, search: 'hot dog', what: 'a hot dog in its bun', phrases: '' });
    expect((JSON.parse(String(out.poster)) as { marks: unknown[] }).marks).toEqual([{ part: 'the split roll', note: 'Sonar: 65% of committed code', source: 'Sonar' }]);
    // A named page is screenshotted, never photographed.
    expect(await shellNode('check', env({ UPSTREAM_PICK_RESULT: pick({ subject: { search: 'hot dog' } }) }))).toMatchObject({ ok: true, picture: 'page', page: true, photo: false });
  });

  it('an answer without numbers: two lines it quotes are enough; a quote that is not the answer\'s words is not', async () => {
    const said = JSON.stringify({ text: 'Your coding agents are working. See which one needs you.', findings: [{ text: 'Dictionary.com calls a hot dog "a sandwich consisting of a frankfurter in a split roll".' }, { text: 'Hodgman says sandwiches are "meant to be cut in half".' }] });
    const quotes = (lines: string[]) => pick({ blocks: [{ title: 'Who says', kind: 'quotes', items: lines.map((value, i) => ({ label: `Source ${String(i + 1)}`, value })), caption: 'The split', source: 'Dictionary.com' }], marks: [] });
    expect(await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: quotes(['a sandwich consisting of a frankfurter in a split roll', '“meant to be cut in half”']) }), ANSWER: said })).toMatchObject({ reason: '', ok: true });
    expect(await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: quotes(['a sandwich consisting of a frankfurter in a split roll', 'a hot dog is a taco']) }), ANSWER: said })).toMatchObject({ ok: false, reason: expect.stringContaining("Quoted lines that aren't the answer's words: \"a hot dog is a taco") });
    expect(await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: quotes(['meant to be cut in half']) }), ANSWER: said })).toMatchObject({ ok: false, reason: expect.stringContaining('Nothing from the answer to show') });
  });

  it('an unsure answer with no numbers or quotes: its findings stand behind the lead, and it says what is unchecked', async () => {
    const said = JSON.stringify({ text: 'Your coding agents are working. See which one needs you.', confidence: 'low', basis: 'Only one customer account and an older benchmark; neither verifies the core company details.',
      findings: [{ text: 'Discord describes its migration from Cassandra and says hot partitions can still occur.', kind: 'fact' }] });
    const findings = (value: string, unsure = '') => pick({ blocks: [{ title: 'What we found', kind: 'findings', items: [{ label: 'Fact', value }], caption: '', source: 'Discord' }], marks: [], unsure, confidence: 'low' });
    const ok = await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: findings('Discord describes its migration from Cassandra and says hot partitions…', 'neither verifies the core company details') }), ANSWER: said, PAGE_URL: '' });
    expect(ok).toMatchObject({ ok: true, reason: '', picture: 'drawing' });
    expect((JSON.parse(String(ok.poster)) as { unsure: string }).unsure).toBe('neither verifies the core company details');
    // An unsure line in other words is dropped, not a failure: the confidence still shows.
    const dropped = await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: findings('Discord describes its migration from Cassandra and says hot partitions can still occur.', 'nobody has checked anything at all') }), ANSWER: said, PAGE_URL: '' });
    expect(dropped).toMatchObject({ ok: true });
    expect((JSON.parse(String(dropped.poster)) as { unsure: string }).unsure).toBe('');
    // A finding that isn't the answer's words: no poster.
    expect(await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: findings('Discord says ScyllaDB is the fastest database ever made.') }), ANSWER: said, PAGE_URL: '' })).toMatchObject({ ok: false, reason: expect.stringContaining("Findings that aren't the answer's words") });
  });

  it('a lead may drop a hedge ("is described as" -> "is") and nothing else', async () => {
    const said = JSON.stringify({ text: '**ScyllaDB is described as a distributed NoSQL database vendor** selling managed cloud plans.', confidence: 'low',
      findings: [{ text: 'The notebook lists DynamoDB, MongoDB, Cassandra and Aerospike as competitors.', kind: 'fact' }] });
    const lead = (l: string) => pick({ lead: l, blocks: [{ title: 'Big picture', kind: 'findings', items: [{ label: 'Competes with', value: 'The notebook lists DynamoDB, MongoDB, Cassandra and Aerospike as competitors.' }], caption: '', source: '' }], marks: [], confidence: 'low' });
    expect(await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: lead('ScyllaDB is a distributed NoSQL database vendor') }), ANSWER: said, PAGE_URL: '' })).toMatchObject({ ok: true });
    expect(await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: lead('ScyllaDB is described as a distributed NoSQL database vendor') }), ANSWER: said, PAGE_URL: '' })).toMatchObject({ ok: true });
    expect(await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: lead('ScyllaDB is the leading NoSQL database vendor') }), ANSWER: said, PAGE_URL: '' })).toMatchObject({ ok: false, reason: expect.stringContaining("Its lead isn't the answer's own words") });
  });

  it('no poster: when the model says why, a number the answer never gave, too few numbers, or no page', async () => {
    expect(await shellNode('check', env({ UPSTREAM_PICK_RESULT: '<poster>{"skip": "The answer has no clear point."}</poster>' }))).toMatchObject({ ok: false, reason: 'The answer has no clear point.' });
    const stray = await shellNode('check', env({ UPSTREAM_PICK_RESULT: pick({ blocks: [{ title: 'Why now', kind: 'change', items: [{ label: 'then', value: '42%' }, { label: 'now', value: '71%' }], caption: '', source: 'Sonar' }] }) }));
    expect(stray).toMatchObject({ ok: false, reason: expect.stringContaining("Numbers that aren't in the answer: 71.") });
    const few = await shellNode('check', env({ UPSTREAM_PICK_RESULT: pick({ blocks: [{ title: 'Why now', kind: 'number', items: [{ label: 'now', value: '65%' }], caption: '', source: 'Sonar' }] }) }));
    expect(few).toMatchObject({ ok: false, reason: expect.stringContaining('Nothing from the answer to show') });
    // No page named and nothing to photograph: a drawing of it.
    expect(await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: pick({ marks: [] }) }), PAGE_URL: '' })).toMatchObject({ ok: true, picture: 'drawing', page: false, photo: false });
    // A lead in other words than the answer's misleads: no poster.
    expect(await shellNode('check', env({ UPSTREAM_PICK_RESULT: pick({ lead: 'Agents everywhere, all the time.' }) }))).toMatchObject({ ok: false, reason: expect.stringContaining("Its lead isn't the answer's own words") });
  });
});

describe.skipIf(!hasPython)('answer-poster check, a site review', () => {
  const ANS = JSON.stringify({ text: 'A stranger would say it is a VR thing.', sections: [{ title: 'The top changes', rows: [
    { cells: ['"BUILDING SOFTWARE IN MIXED REALITY" (under "Hero")', 'Direct your coding agents from one room. (Needs proof: one room.)', 'Says where, not what for.'] },
    { cells: ['"Reclaim your attention."', 'See which agent needs you next.', 'Vague. A visitor can\'t say what changes.'] },
  ] }] });
  const REVIEW = JSON.stringify({ changes: [
    { before: 'BUILDING SOFTWARE IN MIXED REALITY', after: 'Direct your coding agents from one room.', why: 'Says where, not what for.', needsProof: ['one room'], section: 'Hero' },
    { before: '“Reclaim your attention.”', after: 'See which agent needs you next.', why: 'Vague. A visitor can\'t say what changes.' },
    { before: 'Not on the first screen at all, further down.', after: 'x', why: 'y' },
  ] });
  const shown = 'Building software in mixed reality\nReclaim your attention. Direct the work.';
  const run = (pickJson: Record<string, unknown>) => shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: `<poster>${JSON.stringify(pickJson)}</poster>`, UPSTREAM_LOOK_OUTPUTS: JSON.stringify({ visible: shown }) }), ANSWER: ANS, REVIEW });

  it('leads with the first "after" that needs no proof, word for word, under the line it replaces, whatever the model picked; rings each "before" that shows', async () => {
    const out = await run({ skip: 'No numbers.', lead: 'Something else entirely.', notes: ['Says where, not what it is for.'], blocks: [], marks: [], confidence: 'fairly sure' });
    expect(out).toMatchObject({ ok: true, review: true, page: true, phrases: 'Building software in mixed reality\nReclaim your attention' });
    const poster = JSON.parse(String(out.poster)) as Record<string, unknown>;
    expect(poster).toMatchObject({ lead_label: 'Say instead', lead: 'See which agent needs you next.', lead_more: '', before: { text: 'Reclaim your attention.', where: '' }, needs_proof: [] });
    // The model's note where it wrote one, else the change's own why, its first sentence; the one the lead replaces is marked.
    expect(poster.marks).toEqual([
      { phrase: 'Building software in mixed reality', note: 'Says where, not what it is for.', source: '', change: 1, lead: false },
      { phrase: 'Reclaim your attention', note: 'Vague.', source: '', change: 2, lead: true },
    ]);
  });

  it('an after of two lines leads with its first, the second under it', async () => {
    const two = JSON.stringify({ changes: [{ before: 'Reclaim your attention.', after: 'See which agent needs you. / Then answer it from the room.', why: 'Concrete.' }] });
    const out = await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: '<poster>{}</poster>', UPSTREAM_LOOK_OUTPUTS: JSON.stringify({ visible: 'Reclaim your attention. Direct the work.' }) }), ANSWER: JSON.stringify({ text: 'x' }), REVIEW: two });
    expect(JSON.parse(String(out.poster))).toMatchObject({ lead: 'See which agent needs you.', lead_more: 'Then answer it from the room.' });
  });

  it('every after needs proof: the first leads, saying what needs proof; nothing that shows: no poster', async () => {
    const one = JSON.stringify({ changes: [JSON.parse(REVIEW).changes[0]] });
    const out = await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: '<poster>{}</poster>', UPSTREAM_LOOK_OUTPUTS: JSON.stringify({ visible: shown }) }), ANSWER: ANS, REVIEW: one });
    expect(JSON.parse(String(out.poster))).toMatchObject({ lead: 'Direct your coding agents from one room.', needs_proof: ['one room'], before: { where: 'under "Hero"' } });
    const none = await shellNode('check', { ...env({ UPSTREAM_PICK_RESULT: '<poster>{}</poster>', UPSTREAM_LOOK_OUTPUTS: JSON.stringify({ visible: 'Something else' }) }), ANSWER: ANS, REVIEW: one });
    expect(none).toMatchObject({ ok: false, reason: expect.stringContaining("None of the lines the review changes shows") });
  });
});

describe.skipIf(!hasPython)('answer-poster verify and final', () => {
  const good = '<svg viewBox="0 0 1600 1000" width="1600" height="1000"><image href="run:shot-1.png" x="900" y="146" width="644" height="429"/><text x="56" y="222" font-size="64">Your coding agents are working.</text><text x="324" y="694">65%</text><text x="66" y="796">42%</text><text x="924" y="690">84% peak at 1–2 at once</text></svg>';

  it('a drawing with only the answer\'s numbers, no made-up quotes and the screenshot in it passes, as the svg alone', async () => {
    const out = await shellNode('verify', env({ UPSTREAM_DRAW_RESULT: `TITLE: Poster\nFORM: annotated-page\n${good}` }));
    expect(out).toEqual({ ok: true, problems: '', svg: good });
  });

  it('a stray number, a quote that is neither the page\'s nor the answer\'s, or no screenshot fails, saying what', async () => {
    const bad = good.replace('65%', '72%').replace('Your coding agents are working.', '“Agents that never sleep, ever again”').replace('href="run:shot-1.png"', 'href="#x"');
    const out = await shellNode('verify', env({ UPSTREAM_DRAW_RESULT: bad }));
    expect(out.ok).toBe(false);
    expect(String(out.problems)).toContain("Numbers that aren't in the answer: 72.");
    expect(String(out.problems)).toContain('Quotes that aren\'t the page\'s or the answer\'s words: "Agents that never sleep, ever again"');
    expect(String(out.problems)).toContain("The page's screenshot isn't in it");
    // A quote that is the page's own words is fine.
    expect(await shellNode('verify', env({ UPSTREAM_DRAW_RESULT: good.replace('Your coding agents are working.', '“Manage multiple agents working in parallel.”') }))).toMatchObject({ ok: true });
  });

  it('a photo: it must be in the drawing with its credit word for word (the licence version is no stray number); a drawing needs neither', async () => {
    const photo = { UPSTREAM_CHECK_OUTPUTS: JSON.stringify({ picture: 'photo' }), UPSTREAM_PHOTO_OUTPUTS: JSON.stringify({ file: 'photo-1.png', credit: 'Photo: Benimoto, CC BY 2.0, via Wikimedia Commons' }) };
    const withPhoto = good.replace('run:shot-1.png', 'run:photo-1.png').replace('</svg>', '<text x="950" y="420">Photo: Benimoto, CC BY 2.0, via Wikimedia Commons</text></svg>');
    expect(await shellNode('verify', { ...env({ UPSTREAM_DRAW_RESULT: withPhoto }), ...photo })).toMatchObject({ ok: true });
    const noCredit = await shellNode('verify', { ...env({ UPSTREAM_DRAW_RESULT: good.replace('run:shot-1.png', 'run:photo-1.png') }), ...photo });
    expect(String(noCredit.problems)).toContain("The photo's credit isn't on it word for word");
    const noPhoto = await shellNode('verify', { ...env({ UPSTREAM_DRAW_RESULT: withPhoto.replace('href="run:photo-1.png"', 'href="#x"') }), ...photo });
    expect(String(noPhoto.problems)).toContain("The photo isn't in it");
    // A drawing of the thing (no page, no photo): nothing to embed, no credit.
    expect(await shellNode('verify', { ...env({ UPSTREAM_DRAW_RESULT: good.replace('href="run:shot-1.png"', 'href="#x"') }), UPSTREAM_CHECK_OUTPUTS: JSON.stringify({ picture: 'drawing' }) })).toMatchObject({ ok: true });
  });

  it('final takes the fixed drawing when a fix ran, else the first', async () => {
    const fixed = good.replace('Your coding agents are working.', 'Fixed lead.');
    expect(await shellNode('final', env({ UPSTREAM_DRAW_RESULT: good.replace('65%', '72%'), UPSTREAM_FIX_RESULT: fixed }))).toEqual({ ok: true, problems: '', svg: fixed });
    expect(await shellNode('final', env({ UPSTREAM_DRAW_RESULT: good, UPSTREAM_FIX_RESULT: '' }))).toEqual({ ok: true, problems: '', svg: good });
  });
});
