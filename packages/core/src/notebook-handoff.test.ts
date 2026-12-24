import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { NotebookStore, criteriaReport, criterionLink } from './notebooks.js';
import { answerStatus } from './notebook-request.js';
import { notebookHandoff, isoWithOffset, type PersonBriefingPacket, type AnswerPacket } from './notebook-handoff.js';

const LINKEDIN = 'https://www.linkedin.com/in/dana-reyes-example/';

/** A meeting briefing shaped like the live one: a profile, sources, a check, talking points; criteria worded as the drafter writes them. */
function personBriefing(opts: { named?: boolean; read?: boolean; criteria?: string[]; email?: boolean; news?: boolean; oneSource?: boolean } = {}) {
  const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
  const named = opts.named ?? true;
  const nb = s.create({
    title: 'Meeting briefing: Dana Reyes', statement: 'Prepare for a meeting with Dana Reyes', asked: `Meeting briefing for Dana Reyes${named ? ` (${LINKEDIN})` : ''}`,
    params: [], criteria: opts.criteria ?? ['Dana Reyes’s current role and company identified with sources', 'Relevant background and recent work identified with sources', 'Three to five talking points written, each with why it matters and a question to ask'],
    ...(named ? { given: [{ key: 'page-you-named-linkedin-com', label: 'the page you named, linkedin.com', text: opts.read === false ? LINKEDIN : `${LINKEDIN}\nDana Reyes - Founder at Northwind Ops`, state: 'given', optional: true, ...(opts.read === false ? {} : { read: { summary: 'Dana Reyes runs Northwind Ops.' } }) }] } : {}),
  });
  s.setSteps(nb.id, [
    { id: 's1', title: 'Profile Dana Reyes', kind: 'profile', subject: 'Dana Reyes' },
    { id: 's2', title: 'Find 8 sources on Dana Reyes', kind: 'find', target: 8 },
    { id: 's3', title: 'Check sources and claims', kind: 'check' },
    { id: 's4', title: 'Write the talking points', kind: 'write' },
  ]);
  for (const id of ['s1', 's2', 's3']) s.updateStep(nb.id, id, { status: 'done', tries: 1 }, '2026-12-23T17:40:00.000Z');
  s.updateStep(nb.id, 's4', { status: 'met', tries: 1 }, '2026-12-23T17:45:55.000Z');
  const bio = s.addEntry(nb.id, { kind: 'option', title: 'Dana Reyes on ops at Northwind', by: 'agent:notebook-finder', source: 'https://blog.example/dana-reyes-ops' });
  s.setAbout(nb.id, 'person', {
    name: 'Dana Reyes',
    summary: `Dana Reyes is an operations leader in Portland and the founder of Northwind Ops.${opts.email ? ' Reach her at dana@northwind.example.' : ''}`,
    facts: [
      { key: 'role', label: 'Role', value: 'Founder', source: opts.oneSource ? 'https://people.example/dana-reyes' : 'https://www.signalhire.com/profiles/dana-reyes/1' },
      ...(opts.oneSource ? [] : [{ key: 'organization', label: 'Company', value: 'Northwind Ops', ...(named ? { from: 'the page you named, linkedin.com', quote: 'Founder at Northwind Ops' } : {}) }]),
      ...(opts.oneSource ? [] : [{ key: 'location', label: 'Based in', value: 'Portland, United States', ...(named ? { from: 'the page you named, linkedin.com' } : {}) }]),
      ...(opts.oneSource ? [] : [{ key: 'background', label: 'Background', value: 'She ran operations at two logistics firms.', source: 'https://blog.example/dana-reyes-ops' }]),
      ...(opts.oneSource ? [] : [{ key: 'known_for', label: 'Known for', value: 'She writes about hiring for operations.', source: 'https://blog.example/dana-reyes-ops' }]),
      ...(opts.news ? [{ key: 'recent_news', label: 'Recent news', value: 'On 2026-12-01, Northwind Ops opened a Seattle office.', source: 'https://news.example/northwind-seattle' }] : []),
    ],
    notFound: ['Their site'],
  });
  s.setBriefing(nb.id, { points: [{ text: 'Ask how Northwind picks its first ops hire.', why: 'She wrote about hiring for ops.', ask: 'What do you look for?', from: [bio.id] }], questions: [], watch: [], at: '2026-12-23T17:45:55.000Z', by: 'agent:notebook-writer' });
  const now = s.get(nb.id)!;
  return { s, nb: now, entries: s.entries(nb.id, 1000) };
}

describe('person briefings ready to hand off (ADR-0116)', () => {
  it('a finished briefing ends answered (with gaps), never "researching": its profile criteria are met by facts with pages, including ones read from the page you named', () => {
    const { nb, entries } = personBriefing();
    expect(answerStatus(nb)).toBe('answered with gaps'); // stored ticks: two criteria never ticked
    const report = criteriaReport(nb, entries);
    expect(report.map((c) => c.met)).toEqual([true, true, true]);
    expect(criterionLink(nb, nb.criteria[0]!.text)).toMatchObject({ kind: 'profile', topics: ['role', 'company'] });
    const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
    expect(p.schema).toBe('person-briefing/v1');
    expect(p.answer_id).toBe(`nb:${nb.id}`);
    expect(p.completed_at).toMatch(/^2026-12-23T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/);
    expect(p.person).toMatchObject({ name: 'Dana Reyes', linkedin: LINKEDIN, identity: { confidence: 'confirmed', sources: [LINKEDIN] } });
    expect(p.role).toEqual({ text: 'Founder at Northwind Ops', sources: ['https://www.signalhire.com/profiles/dana-reyes/1', LINKEDIN] });
    // Every fact has a page; one read from the page you named carries that page.
    for (const f of p.facts) expect(f.sources.length).toBeGreaterThan(0);
    expect(p.facts.find((f) => f.text.startsWith('Company:'))).toMatchObject({ sources: [LINKEDIN], confidence: 'high' });
    expect(p.facts.find((f) => f.text.startsWith('Role:'))).toMatchObject({ confidence: 'low' });
    expect(p.talking_points).toEqual([{ text: 'Ask how Northwind picks its first ops hire.', based_on: 'She wrote about hiring for ops.' }]);
    expect(p.gaps).toEqual(['Their site: looked for, not found', 'No recent news found.']);
    expect(p.background).toBe('Dana Reyes is an operations leader in Portland and the founder of Northwind Ops. No recent news found. To talk about: Ask how Northwind picks its first ops hire.');
    expect(p.sources).toEqual(expect.arrayContaining([LINKEDIN, 'https://blog.example/dana-reyes-ops']));
    expect(p.sources.every((u) => /^https?:\/\//.test(u))).toBe(true);
    expect(p.status).toBe('answered_with_gaps');
  });

  it('with a done-when unmet, the packet is a draft that says which and why', () => {
    const { nb, entries } = personBriefing({ criteria: ['Dana Reyes’s current role and company identified with sources', 'Their board seats identified with sources and a quote'] });
    const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
    expect(p.status).toBe('draft');
    expect(p.unmet).toEqual([{ criterion: 'Their board seats identified with sources and a quote', why: 'sua can\'t check this one itself; tick it in sua when it\'s done' }]);
    expect(p.background).toContain('Dana Reyes is an operations leader');
  });

  it('a common name with no profile page given, on one page: unsure, said first, no role, nothing blended', () => {
    const { nb, entries } = personBriefing({ named: false, oneSource: true });
    const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
    expect(p.person.identity.confidence).toBe('unsure');
    expect(p.person.linkedin).toBeUndefined();
    expect(p.background).toMatch(/^Unsure this is the right Dana Reyes: No profile page was given/);
    expect(p.role).toEqual({ text: '', sources: [] });
    expect(p.facts.map((f) => f.text)).toEqual(['Role: Founder']);
  });

  it('a profile page given but not read, and few other pages: not confirmed', () => {
    const { nb, entries } = personBriefing({ read: false, oneSource: true });
    expect((notebookHandoff(nb, entries) as PersonBriefingPacket).person.identity.confidence).toBe('unsure');
  });

  it('recent news has its date and page; with none, gaps says so; email addresses are never passed on', () => {
    const withNews = notebookHandoff(personBriefing({ news: true }).nb, personBriefing({ news: true }).entries) as PersonBriefingPacket;
    expect(withNews.recent_news).toEqual([{ text: 'On 2026-12-01, Northwind Ops opened a Seattle office.', date: '2026-12-01', source: 'https://news.example/northwind-seattle' }]);
    expect(withNews.gaps).not.toContain('No recent news found.');
    expect(withNews.background).toContain("What's new: On 2026-12-01");
    const { nb, entries } = personBriefing({ email: true });
    expect(JSON.stringify(notebookHandoff(nb, entries))).not.toMatch(/@northwind\.example/);
  });

  it('any other answer is answer/v1: its findings each with their pages, what is open as gaps', () => {
    const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
    const nb = s.create({ title: 'Understand Typst', statement: 'What is Typst?', asked: 'What is Typst?', params: [], criteria: [] });
    const page = s.addEntry(nb.id, { kind: 'evidence', title: 'Typst docs', by: 'agent:notebook-finder', source: 'https://typst.app/docs/' });
    s.setAnswer(nb.id, { question: 'What is Typst?', text: '**Typst is a markup-based typesetting system.**', confidence: 'medium', findings: [{ text: 'Typst compiles in milliseconds.', from: [page.id] }, { text: 'Some say it replaces LaTeX.', from: [] }], open: ['How well it handles journals.'], at: '2026-12-20T10:00:00.000Z', by: 'agent:notebook-writer' } as never);
    const p = notebookHandoff(s.get(nb.id)!, s.entries(nb.id, 100)) as AnswerPacket;
    expect(p).toMatchObject({ schema: 'answer/v1', status: 'answered_with_gaps', title: 'Understand Typst', question: 'What is Typst?', summary: 'Typst is a markup-based typesetting system.' });
    expect(p.facts).toEqual([{ text: 'Typst compiles in milliseconds.', sources: ['https://typst.app/docs/'] }]);
    expect(p.gaps).toEqual(['Some say it replaces LaTeX.: no page behind it', 'Still open: How well it handles journals.']);
    expect(p.sources).toEqual(['https://typst.app/docs/']);
  });

  it('a decided shortlist whose check moved on: answered with gaps, and the reason names the check step', () => {
    const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
    const nb = s.create({ title: 'Find unique Star Trek gifts', statement: 'Gifts', params: [], criteria: ['Several distinct gift ideas found', 'Prices, availability, and product links checked', 'A set of gifts to show selected'] });
    s.setSteps(nb.id, [{ id: 'f', title: 'Find 5 gifts', kind: 'find', target: 5 }, { id: 'c', title: 'Check', kind: 'check' }, { id: 'd', title: 'Select gifts', kind: 'decide' }]);
    s.updateStep(nb.id, 'f', { status: 'done', tries: 1 });
    s.updateStep(nb.id, 'c', { status: 'done', tries: 3, movedOn: true, note: '2 of 12 checked, moved on' });
    s.updateStep(nb.id, 'd', { status: 'done' });
    for (const t of ['Mug', 'Poster', 'Pin']) s.addEntry(nb.id, { kind: 'option', title: t, by: 'agent:notebook-finder', source: `https://shop.example/${t.toLowerCase()}` });
    s.decide(nb.id, 'Chose the mug.');
    const now = s.get(nb.id)!;
    const report = criteriaReport(now, s.entries(nb.id, 100));
    expect(report.map((c) => [c.met, c.why ?? ''])).toEqual([[true, ''], [false, 'the check step moved on short of its goal (2 of 12 checked, moved on)'], [true, '']]);
    expect(answerStatus({ ...now, criteria: report.map((c) => ({ text: c.text, met: c.met })) })).toBe('answered with gaps');
    expect((notebookHandoff(now, s.entries(nb.id, 100)) as AnswerPacket).status).toBe('draft');
  });

  it('criteria you set by hand are left alone; a running briefing is researching with no final status', () => {
    const { s, nb } = personBriefing();
    s.markCriterion(nb.id, 0, false);
    expect(criteriaReport(s.get(nb.id)!, s.entries(nb.id, 100))[0]).toEqual({ text: nb.criteria[0]!.text, met: false, why: 'you marked it not met' });
    s.updateStep(nb.id, 's4', { status: 'running' });
    expect(answerStatus(s.get(nb.id)!)).toBe('researching');
    expect(isoWithOffset(Date.UTC(2026, 11, 24, 1, 45, 55), -480)).toBe('2026-12-23T17:45:55-08:00');
  });
});
