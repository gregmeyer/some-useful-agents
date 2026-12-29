import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { NotebookStore, aboutFactSources, criteriaReport, criterionLink, hedgedFactValue, mergeAbout, readableMoney } from './notebooks.js';
import { dateInText } from './notebook-dates.js';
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

  it('a common name with no profile page given, on one page: unsure, said in identity only; the role it found is still given', () => {
    const { nb, entries } = personBriefing({ named: false, oneSource: true });
    const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
    expect(p.person.identity.confidence).toBe('unsure');
    expect(p.person.linkedin).toBeUndefined();
    expect(p.person.identity.evidence).toMatch(/^No profile page was given, so these pages may be about someone else/);
    // A note saved to their record doesn't open with sua's doubt, and a role a page states isn't blanked for it.
    expect(p.background).not.toMatch(/unsure/i);
    expect(p.role).toEqual({ text: 'Founder', sources: ['https://people.example/dana-reyes'] });
    expect(p.facts.map((f) => f.text)).toEqual(['Role: Founder']);
  });

  it('a profile page given but not read, and few other pages: not confirmed', () => {
    const { nb, entries } = personBriefing({ read: false, oneSource: true });
    expect((notebookHandoff(nb, entries) as PersonBriefingPacket).person.identity.confidence).toBe('unsure');
  });

  it('recent news has its date and page; with none, gaps says so; email addresses are never passed on', () => {
    const withNews = notebookHandoff(personBriefing({ news: true }).nb, personBriefing({ news: true }).entries) as PersonBriefingPacket;
    expect(withNews.recent_news).toEqual([{ text: 'On 2026-12-01, Northwind Ops opened a Seattle office.', date: '2026-12-01', source: 'https://news.example/northwind-seattle', retrieved_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }]);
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

  // A report on two real briefings (one asked as a refresh, with two pages named): a blank role, known facts
  // listed as gaps, the dated pages it found missing from the news, a news item dated the day of the run, the
  // person's own site in `linkedin`, a "contents were not supplied" fact, and a bare 1000000 (ADR-0122).
  describe('the packet says what the answer knows (ADR-0122)', () => {
    const SITE = 'https://www.danareyes.example/about/';
    const refreshed = () => {
      const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
      const nb = s.create({
        title: 'Briefing: Dana Reyes (refreshed)', statement: 'Keep my briefing current.', asked: `Refresh my briefing on Dana Reyes. Her page: ${SITE} and LinkedIn: ${LINKEDIN}`,
        params: [], criteria: ['3–5 talking points about her current work written'],
        given: [
          { key: 'page-you-named-danareyes-example', label: 'the page you named, danareyes.example', state: 'given', optional: true, text: `${SITE}\nAbout me\n\nI'm the founder and CEO of Northwind Ops, an operations co-pilot. Northwind helps teams hire their first operations lead.`, read: { summary: 'Dana Reyes says she is founder and CEO of Northwind Ops.', facts: [{ label: 'Current role', value: 'Founder and CEO of Northwind Ops, which she calls an operations co-pilot', quote: "I'm the founder and CEO of Northwind Ops" }, { label: 'Northwind purpose', value: 'Helps teams hire their first operations lead', quote: 'Northwind helps teams hire their first operations lead.' }] } },
          { key: 'page-you-named-linkedin-com', label: 'the page you named, linkedin.com', state: 'given', optional: true, text: `${LINKEDIN}\nOps Friday #6: Questions & Answers\n\nAbout I'm an operator living and working in Portland.`, read: { summary: 'A LinkedIn profile.', facts: [{ label: 'Current role', value: 'Founder and CEO of Northwind Ops; start date not stated.', quote: "I'm the founder and CEO of Northwind Ops…" }, { label: 'Recent article', value: 'Ops Friday #6 was listed on Dec 3, 2026.', quote: 'Dec 3, 2026 ### Ops Friday #6' }] } },
        ],
      });
      s.setFields(nb.id, [{ key: 'publisher', label: 'Publisher', type: 'text' }, { key: 'key_facts', label: 'Key facts', type: 'text' }, { key: 'published', label: 'Published', type: 'date' }]);
      s.setSteps(nb.id, [{ id: 's1', title: 'Profile Dana Reyes', kind: 'profile', subject: 'Dana Reyes' }, { id: 's2', title: 'Find 8 current sources', kind: 'find', target: 8 }, { id: 's4', title: 'Write the talking points', kind: 'write' }]);
      for (const id of ['s1', 's2']) s.updateStep(nb.id, id, { status: 'done', tries: 1 }, '2026-12-28T23:55:00.000Z');
      s.updateStep(nb.id, 's4', { status: 'met', tries: 1 }, '2026-12-28T23:57:00.000Z');
      const found = (title: string, url: string, published: string, facts: string) => s.upsertOption(nb.id, { title, body: 'Dated reporting.', by: 'agent:notebook-finder', fingerprint: url, data: { publisher: 'Trade Wire', key_facts: facts, published } }).entry;
      const pilot = found('Pilot enters early testing at Northwind', 'https://tradewire.example/2026/pilot-testing', '2026-12-18', 'On Dec. 18, Trade Wire reported that a small group was testing Northwind’s Pilot.');
      found('Northwind release notes, Oct 31', 'https://www.linkedin.com/pulse/northwind-release-notes-oct-31', '2026-11-01', 'Teams can draft a hiring plan from the canvas.');
      found('What 3,061 ops teams taught us', 'https://www.linkedin.com/pulse/what-3061-ops-teams-taught-us', '2026-11-02', 'Reyes analyzed 3,061 ops teams.');
      found('Ops Friday #6: fall wrap-up', 'https://www.linkedin.com/pulse/ops-friday-6', '2026-12-03', 'Reyes ran the sixth and last Ops Friday of the fall.');
      // Its key facts were kept cut off mid-sentence: only the whole sentences are passed on.
      found('Northwind names a CTO', 'https://tradewire.example/2026/northwind-cto', '2026-08-13', 'On Aug. 13, Trade Wire reported a new CTO. The article is base');
      // Found, but with no date: not news.
      s.upsertOption(nb.id, { title: 'Northwind pricing page', body: 'No prices shown.', by: 'agent:notebook-finder', fingerprint: 'https://northwind.example/pricing', data: { publisher: 'Northwind' } });
      const given = { from: 'what you gave it' };
      s.setAbout(nb.id, 'person', {
        name: 'Dana Reyes', summary: 'Northwind’s Pilot was in early testing on December 18.',
        facts: [
          { key: 'role', label: 'Role', value: 'Founder and CEO', quote: 'Current role: Founder and CEO of Northwind Ops', ...given },
          { key: 'organization', label: 'Company', value: 'Northwind Ops', quote: 'Current role: Founder and CEO of Northwind Ops', ...given },
          { key: 'location', label: 'Based in', value: 'Portland, United States', source: SITE, quote: 'living and working in Portland' },
          { key: 'website', label: 'Their site', value: 'https://www.danareyes.example/', quote: 'the page you named, danareyes.example', ...given },
          { key: 'linkedin', label: 'LinkedIn', value: LINKEDIN, source: LINKEDIN },
          { key: 'hobby', label: 'Hobby', value: 'Sails on weekends.', quote: 'She told me she sails most weekends.', ...given },
        ],
        affiliations: [{ name: 'Harbor Labs', role: 'Venture partner', website: 'https://harbor.example/', source: SITE }],
      });
      s.setAbout(nb.id, 'company', {
        name: 'Northwind Ops',
        facts: [
          { key: 'what_they_do', label: 'What they do', value: 'Helps teams hire their first operations lead.', quote: 'Helps teams hire their first operations lead', ...given },
          { key: 'stage', label: 'Stage', value: 'Private spinout; its studio had invested more than 1000000 by August 2026.', source: 'https://tradewire.example/2026/northwind-cto', quote: 'has invested more than $1 million' },
        ],
        notFound: ['Headquarters'],
      });
      s.setBriefing(nb.id, { points: [{ text: 'Ask what testers of Pilot have found.', why: 'Trade Wire reported a small test group.', ask: 'What still needs work?', from: [pilot.id] }], questions: [], watch: [], at: '2026-12-28T23:57:09.000Z', by: 'agent:notebook-writer' });
      const now = s.get(nb.id)!;
      // As stored by an earlier version: the placeholder fact is in the data.
      now.about!.company!.facts.push({ key: 'recent_news', label: 'Recent news', value: 'Northwind release notes dated 2026-10-31 were listed on 2026-11-01; their contents were not supplied.', from: 'what you gave it', at: '2026-12-28T23:52:52.224Z' });
      return { nb: now, entries: s.entries(nb.id, 1000), s };
    };

    it('a role a named page states is given, with that page, though the fact only says "what you gave it"', () => {
      const { nb, entries } = refreshed();
      const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
      expect(p.role).toEqual({ text: 'Founder and CEO at Northwind Ops', sources: [SITE, LINKEDIN] });
      expect(p.person.identity).toMatchObject({ confidence: 'confirmed', sources: [SITE, LINKEDIN] });
      // The same pages reach everything that asks where a fact came from (sua-show's key facts, the profile done-whens).
      expect(aboutFactSources(nb, nb.about!.person!.facts[0]!)).toEqual([SITE, LINKEDIN]);
    });

    it('nothing is both a fact and a gap; a fact with no page says why; gaps are what was looked for and not found', () => {
      const { nb, entries } = refreshed();
      const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
      expect(p.gaps).toEqual(['Northwind Ops headquarters: looked for, not found']);
      const labels = p.facts.map((f) => f.text.split(':')[0]!.toLowerCase());
      for (const g of p.gaps) expect(labels).not.toContain(g.split(':')[0]!.toLowerCase());
      expect(p.facts.find((f) => f.text.startsWith('Northwind Ops what they do'))).toMatchObject({ sources: [SITE], confidence: 'high' });
      // Said by the user, on no page: kept, marked, never a gap.
      expect(p.facts.find((f) => f.text.startsWith('Hobby'))).toMatchObject({ sources: [], basis: 'given by the user, no page', confidence: 'low' });
      // Words that only say nothing was learned aren't passed on as a fact.
      expect(JSON.stringify(p)).not.toContain('not supplied');
    });

    it('the dated pages it found are the news, newest first, each with its own date; the background never says there is none', () => {
      const { nb, entries } = refreshed();
      const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
      expect(p.recent_news.map((n) => n.date)).toEqual(['2026-12-18', '2026-12-03', '2026-11-02', '2026-11-01', '2026-08-13']);
      expect(p.recent_news[4]!.text).toBe('On Aug. 13, Trade Wire reported a new CTO.');
      expect(p.recent_news[0]).toEqual({ text: 'On Dec. 18, Trade Wire reported that a small group was testing Northwind’s Pilot.', date: '2026-12-18', source: 'https://tradewire.example/2026/pilot-testing', publisher: 'Trade Wire', retrieved_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
      expect(p.background).toContain("What's new: On Dec. 18, Trade Wire reported");
      expect(p.background).not.toContain('No recent news found');
      expect(p.gaps).not.toContain('No recent news found.');
      for (const n of p.recent_news) expect(p.sources).toContain(n.source);
    });

    it('a news date is the day it happened as its words say, never the day sua learned it', () => {
      const a = personBriefing({ named: false });
      a.nb.about!.person!.facts.push({ key: 'recent_news', label: 'Recent news', value: 'On May 6, 2026, Trade Wire reported that Reyes became Northwind’s CEO.', source: 'https://tradewire.example/2026/reyes-ceo', at: '2026-12-28T20:50:35.470Z' });
      a.nb.about!.person!.facts.push({ key: 'latest', label: 'Latest', value: 'She spoke at a hiring summit this spring.', source: 'https://summit.example/talks', at: '2026-12-28T20:50:35.470Z' });
      const p = notebookHandoff(a.nb, a.entries) as PersonBriefingPacket;
      expect(p.recent_news.find((n) => n.source.includes('reyes-ceo'))).toMatchObject({ date: '2026-05-06', retrieved_at: expect.stringMatching(/^2026-12-2[89]$/) });
      // No date in its words: none given, not the run's.
      expect(p.recent_news.find((n) => n.source.includes('summit'))).not.toHaveProperty('date');
    });

    it('linkedin holds a linkedin.com link or nothing; their own site has its own field', () => {
      const p = notebookHandoff(refreshed().nb, refreshed().entries) as PersonBriefingPacket;
      expect(p.person.linkedin).toBe(LINKEDIN);
      expect(p.person.website).toBe('https://www.danareyes.example/');
      // Only their site was named, and no LinkedIn was found: no linkedin.
      const only = refreshed();
      only.nb.given = only.nb.given!.filter((g) => !/linkedin/.test(g.label));
      only.nb.about!.person!.facts = only.nb.about!.person!.facts.filter((f) => f.key !== 'linkedin');
      expect((notebookHandoff(only.nb, only.entries) as PersonBriefingPacket).person.linkedin).toBeUndefined();
    });

    it('a bare amount of money reads as money; their other companies are given with the page that says so', () => {
      const p = notebookHandoff(refreshed().nb, refreshed().entries) as PersonBriefingPacket;
      expect(p.facts.find((f) => f.text.startsWith('Northwind Ops stage'))!.text).toBe('Northwind Ops stage: Private spinout; its studio had invested more than $1 million by August 2026.');
      expect(p.affiliations).toEqual([{ name: 'Harbor Labs', role: 'Venture partner', sources: [SITE] }]);
    });

    it('no page named, but the question said where they work and the pages agree: likely, and the role is given', () => {
      const s = personBriefing({ named: false });
      s.nb.asked = 'Person briefing: Dana Reyes, founder of Northwind Ops.';
      s.nb.about!.person!.facts.find((f) => f.key === 'organization')!.source = 'https://blog.example/dana-reyes-ops';
      const p = notebookHandoff(s.nb, s.entries) as PersonBriefingPacket;
      expect(p.person.identity).toMatchObject({ confidence: 'likely', evidence: expect.stringContaining('Northwind Ops') });
      expect(p.role.text).toBe('Founder at Northwind Ops');
    });
  });
});

describe('what the packet is built from', () => {
  it('reads a date as a page writes it, and makes none up', () => {
    expect(dateInText('On May 6, 2026, Trade Wire reported')).toBe('2026-05-06');
    expect(dateInText('Published Dec. 18, 2026.')).toBe('2026-12-18');
    expect(dateInText('listed on 6 May 2026')).toBe('2026-05-06');
    expect(dateInText('dated 2026-10-31, listed on 2026-11-01')).toBe('2026-10-31');
    expect(dateInText('pre-revenue as of August 2026')).toBe('2026-08');
    expect(dateInText('Feb 30, 2026')).toBeUndefined();
    expect(dateInText('this spring, on the 6th')).toBeUndefined();
    expect(dateInText(undefined)).toBeUndefined();
  });

  it('writes a bare amount as money only where the words are about money', () => {
    expect(readableMoney('had invested more than 1000000 by August 2026')).toBe('had invested more than $1 million by August 2026');
    expect(readableMoney('Raised 2500000000; fewer than 10 employees')).toBe('Raised $2.5 billion; fewer than 10 employees');
    expect(readableMoney('raised 1000000', 'a €1 million round')).toBe('raised 1 million');
    expect(readableMoney('analyzed 3061000 companies')).toBe('analyzed 3061000 companies');
    expect(readableMoney('raised $1000000')).toBe('raised $1000000');
  });

  it('a "fact" that only says nothing was learned is not kept: it is still to find', () => {
    expect(hedgedFactValue('Release notes were listed on 2026-11-01; their contents were not supplied.')).toBe(true);
    expect(hedgedFactValue('Not stated')).toBe(true);
    expect(hedgedFactValue('Unknown.')).toBe(true);
    // States something, with a caveat: a fact.
    expect(hedgedFactValue('Planned a freemium subscription; I could not verify whether charging began.')).toBe(false);
    expect(hedgedFactValue('Not stated publicly, but Trade Wire puts it at 40 people.')).toBe(false);
    const about = mergeAbout(undefined, { name: 'Northwind Ops', facts: [{ key: 'recent_news', label: 'Recent news', value: 'Their contents were not supplied.' }, { key: 'founded', label: 'Founded', value: '2026' }] }, '2026-12-28T00:00:00.000Z');
    expect(about.facts.map((f) => f.key)).toEqual(['founded']);
    expect(about.notFound).toEqual(['Recent news']);
  });
});