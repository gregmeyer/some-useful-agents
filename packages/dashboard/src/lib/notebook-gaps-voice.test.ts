import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { NotebookStore } from '@some-useful-agents/core';
import { fillProfileGaps } from './notebook-profile.js';
import { swapTalkingPoint, writeBriefing } from './notebook-write.js';
import { notebookWidgetData } from './notebook-widgets.js';

const SITE = 'https://www.danareyes.example/about/';
const WIRE = 'https://tradewire.example/2026/reyes-ceo';

// A person's company is looked up quickly (a few pages for eleven facts). In three real briefings its
// headquarters was "not found", though the find step then filed an article that says where it is based.
describe('what the profile missed about their company is looked for again once pages are found', () => {
  const briefing = () => {
    const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
    const nb = s.create({ title: 'Briefing: Dana Reyes', statement: 'Brief me on Dana Reyes.' });
    s.setAbout(nb.id, 'person', { name: 'Dana Reyes', facts: [{ key: 'location', label: 'Based in', value: 'Portland, United States', source: SITE, quote: 'living and working in Portland' }, { key: 'website', label: 'Their site', value: 'https://www.danareyes.example/', source: SITE }] });
    s.setAbout(nb.id, 'company', { name: 'Northwind Ops', facts: [{ key: 'founded', label: 'Founded', value: '2026', source: WIRE }], notFound: ['Headquarters', 'Revenue'] });
    s.upsertOption(nb.id, { title: 'Reyes on building Northwind', body: 'An interview.', by: 'agent:notebook-finder', fingerprint: WIRE });
    return { s, id: nb.id };
  };
  const answering = (found: Record<string, unknown>, asked: Array<Record<string, string>> = []) => ({ notebookResearchRun: async (inputs: Record<string, string>) => { asked.push(inputs); return JSON.stringify({ found, not_found: ['revenue'] }); } }) as never;

  it('asks only for what is still not found, with the found pages to open first; what it finds leaves "not found"', async () => {
    const { s, id } = briefing();
    const asked: Array<Record<string, string>> = [];
    const said = await fillProfileGaps(answering({ headquarters: { value: 'Seattle, United States', source: WIRE, quote: 'the Seattle-based startup' } }, asked), s, id);
    expect(said).toBe('Looked again for what was missing about Northwind Ops: found headquarters.');
    expect(asked).toHaveLength(1);
    expect(asked[0]!.SUBJECT).toBe('Northwind Ops');
    expect((JSON.parse(asked[0]!.ASK!) as Array<{ key: string }>).map((a) => a.key)).toEqual(['revenue', 'headquarters']);
    expect(asked[0]!.CONTEXT).toContain(`Reyes on building Northwind (${WIRE})`);
    expect(asked[0]!.CONTEXT).toContain('never where Dana Reyes lives or works from');
    const company = s.get(id)!.about!.company!;
    expect(company.facts.find((f) => f.key === 'headquarters')).toMatchObject({ value: 'Seattle, United States', source: WIRE, quote: 'the Seattle-based startup' });
    expect(company.facts.find((f) => f.key === 'founded')?.value).toBe('2026');
    expect(company.notFound).toEqual(['Revenue']);
    // The same gaps aren't asked for twice.
    expect(await fillProfileGaps(answering({}, asked), s, id)).toBeUndefined();
    expect(asked).toHaveLength(1);
  });

  it('where the person lives is never taken for where the company is; a value with no page or quote is not kept', async () => {
    const own = briefing();
    expect(await fillProfileGaps(answering({ headquarters: { value: 'Portland, United States', source: SITE, quote: 'living and working in Portland' } }), own.s, own.id)).toMatch(/still not found/);
    expect(own.s.get(own.id)!.about!.company!.notFound).toContain('Headquarters');
    const bare = briefing();
    expect(await fillProfileGaps(answering({ headquarters: { value: 'Seattle' } }), bare.s, bare.id)).toMatch(/still not found/);
    expect(bare.s.get(bare.id)!.about!.company!.facts.some((f) => f.key === 'headquarters')).toBe(false);
  });

  it('does nothing when nothing is missing, no page was found, or it is not about a person', async () => {
    const asked: Array<Record<string, string>> = [];
    const full = briefing();
    full.s.setAbout(full.id, 'company', { name: 'Northwind Ops', facts: [{ key: 'headquarters', label: 'Headquarters', value: 'Seattle', source: WIRE }, { key: 'revenue', label: 'Revenue', value: 'Pre-revenue', source: WIRE }] });
    expect(await fillProfileGaps(answering({}, asked), full.s, full.id)).toBeUndefined();
    const none = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
    const nb = none.create({ title: 'B', statement: 'x' });
    none.setAbout(nb.id, 'person', { name: 'Dana Reyes', facts: [] });
    none.setAbout(nb.id, 'company', { name: 'Northwind Ops', facts: [], notFound: ['Headquarters'] });
    expect(await fillProfileGaps(answering({}, asked), none, nb.id)).toBeUndefined();
    expect(asked).toHaveLength(0);
  });
});

// One briefing's talking points instructed the reader; another's spoke to the person ("you urged people…").
describe('talking points are notes to the reader: one that speaks to the person goes back to the writer once', () => {
  const setup = () => {
    const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
    const nb = s.create({ title: 'Briefing: Dana Reyes', statement: 'Brief me on Dana Reyes.' });
    s.setSteps(nb.id, [{ id: 'w', title: 'Write the talking points', kind: 'write' }]);
    s.addEntry(nb.id, { kind: 'option', title: 'Pilot enters early testing', by: 'agent:notebook-finder', source: 'https://tradewire.example/pilot' });
    return { s, id: nb.id, step: s.get(nb.id)!.steps![0]! };
  };
  const points = (texts: string[], ids: string[]) => `<briefing>${JSON.stringify({ points: texts.map((text) => ({ text, why: 'Trade Wire reported a small test group.', ask: 'What have you learned from testers?', from: ids.slice(0, 1) })), questions: [], watch: [] })}</briefing>`;

  it('a second try with what was wrong; the rewritten points are kept, and their questions still say "you"', async () => {
    const { s, id, step } = setup();
    const told: Array<Record<string, string>> = [];
    const writer = async (inputs: Record<string, string>) => {
      told.push(inputs);
      const ids = (JSON.parse(inputs.THEMES!) as Array<{ id: string }>).map((t) => t.id);
      return inputs.FIX ? points(['Ask what she has learned from Pilot’s testers.'], ids) : points(['On December 18 you urged people to export their contacts; what have you learned?'], ids);
    };
    const said = await writeBriefing({ notebookStore: s, notebookWriterRun: writer } as never, s, id, step);
    expect(told).toHaveLength(2);
    expect(told[0]!.FIX).toBeUndefined();
    expect(told[1]!.FIX).toContain('spoke to the person they are about as "you"');
    expect(said[0]).toBe('wrote 1 talking points; rewrote points that spoke to the person as "you"');
    const p = s.get(id)!.briefing!.points[0]!;
    expect(p.text).toBe('Ask what she has learned from Pilot’s testers.');
    expect(p.ask).toBe('What have you learned from testers?');
  });

  it('points already written to the reader are not sent back; a second try that is no better is not taken, and it says so', async () => {
    const ok = setup();
    let calls = 0;
    const good = async (inputs: Record<string, string>) => { calls++; return points(['Raise her March post on hiring.'], (JSON.parse(inputs.THEMES!) as Array<{ id: string }>).map((t) => t.id)); };
    expect((await writeBriefing({ notebookStore: ok.s, notebookWriterRun: good } as never, ok.s, ok.id, ok.step))[0]).toBe('wrote 1 talking points');
    expect(calls).toBe(1);
    const bad = setup();
    const stubborn = async (inputs: Record<string, string>) => points(['You said hiring is hard; has that held up?'], (JSON.parse(inputs.THEMES!) as Array<{ id: string }>).map((t) => t.id));
    expect((await writeBriefing({ notebookStore: bad.s, notebookWriterRun: stubborn } as never, bad.s, bad.id, bad.step))[0]).toBe('wrote 1 talking points; 1 still speaks to the person as "you" after a second try');
  });
});

// The same improvements on the answer's own page: Replace on a point, and the fact sheet.
describe('the answer page gets them too', () => {
  it('a point written to replace one is voice-checked like the rest', async () => {
    const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
    const nb = s.create({ title: 'Briefing: Dana Reyes', statement: 'Brief me on Dana Reyes.' });
    s.setSteps(nb.id, [{ id: 'w', title: 'Write the talking points', kind: 'write' }]);
    const theme = s.upsertOption(nb.id, { title: 'Pilot enters early testing', body: 'Reporting.', by: 'agent:notebook-finder', fingerprint: 'https://tradewire.example/pilot' }).entry;
    s.setBriefing(nb.id, { points: [{ text: 'Old point.', why: 'Old.', ask: 'Old?', from: [theme.id] }], questions: [], watch: [], at: '2026-12-28T00:00:00.000Z', by: 'agent:notebook-writer' });
    const told: Array<Record<string, string>> = [];
    const writer = async (inputs: Record<string, string>) => {
      told.push(inputs);
      const text = inputs.FIX ? 'Ask what she has learned from Pilot’s testers.' : 'You said testers surprised you; how?';
      return `<briefing>${JSON.stringify({ points: [{ text, why: 'Trade Wire reported a small test group.', ask: 'What surprised you?', from: [theme.id] }], questions: [], watch: [] })}</briefing>`;
    };
    await swapTalkingPoint({ notebookStore: s, notebookWriterRun: writer } as never, s, nb.id, s.get(nb.id)!.steps![0]!, 0, 'Old point.');
    expect(told).toHaveLength(2);
    expect(told[1]!.FIX).toContain('spoke to the person the points are about as "you"');
    expect(s.get(nb.id)!.briefing!.points.map((p) => p.text)).toEqual(['Ask what she has learned from Pilot’s testers.']);
  });

  it('the fact sheet leaves out words that only say nothing was learned, and writes a bare amount as money', () => {
    const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
    const nb = s.create({ title: 'Briefing: Dana Reyes', statement: 'Brief me on Dana Reyes.' });
    s.setAbout(nb.id, 'company', { name: 'Northwind Ops', facts: [{ key: 'founded', label: 'Founded', value: '2026', source: WIRE }] });
    const now = s.get(nb.id)!;
    // As kept by an earlier version.
    now.about!.company!.facts.push({ key: 'recent_news', label: 'Recent news', value: 'Release notes were listed; their contents were not supplied.', at: '2026-12-28T00:00:00.000Z' });
    now.about!.company!.facts.push({ key: 'stage', label: 'Stage', value: 'Its studio had invested more than 1000000 by August 2026.', quote: 'has invested more than $1 million', source: WIRE, at: '2026-12-28T00:00:00.000Z' });
    const facts = notebookWidgetData(now, []).notebook.facts ?? [];
    expect(facts.map((f) => f.label)).toEqual(['Founded', 'Stage']);
    expect(facts[1]!.value).toBe('Its studio had invested more than $1 million by August 2026.');
  });
});
