import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { NotebookStore, aboutFactSources, criteriaReport, criterionLink, criterionMet, datedPages, entryDate, hedgedFactValue, mergeAbout, readableMoney, writeUpSettles } from './notebooks.js';
import { dateInText } from './notebook-dates.js';
import { clipWhole, wholeSentences } from './sentences.js';
import { answerStatus } from './notebook-request.js';
import { addressesYou, finalStatus, firstSentence, newsSentence, notebookHandoff, sameAddressKey, isoWithOffset, type PersonBriefingPacket, type AnswerPacket } from './notebook-handoff.js';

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
    expect(p.role).toEqual({ text: 'Founder', sources: ['https://www.signalhire.com/profiles/dana-reyes/1'] });
    expect(p.company).toEqual({ name: 'Northwind Ops', sources: [LINKEDIN] });
    // Every fact has a page; one read from the page you named carries that page.
    for (const f of p.facts) expect(f.sources.length).toBeGreaterThan(0);
    expect(p.facts.find((f) => f.text.startsWith('Company:'))).toMatchObject({ sources: [LINKEDIN], confidence: 'high' });
    expect(p.facts.find((f) => f.text.startsWith('Role:'))).toMatchObject({ confidence: 'low' });
    expect(p.talking_points).toEqual([{ text: 'Ask how Northwind picks its first ops hire.', based_on: 'She wrote about hiring for ops.', ask: 'What do you look for?' }]);
    expect(p.gaps).toEqual(['Their site: looked for, not found', 'No recent news found.']);
    expect(p.background).toBe('Dana Reyes is an operations leader in Portland and the founder of Northwind Ops. No recent news found. To talk about: Ask how Northwind picks its first ops hire.');
    expect(p.sources).toEqual(expect.arrayContaining([LINKEDIN, 'https://blog.example/dana-reyes-ops']));
    expect(p.sources.every((u) => /^https?:\/\//.test(u))).toBe(true);
    expect(p.status).toBe('answered_with_gaps');
  });

  it('a done-when sua can check and that is unmet makes a draft, with which and why', () => {
    const { nb, entries } = personBriefing({ criteria: ['Dana Reyes’s current role and company identified with sources', 'At least 5 sources found'] });
    const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
    expect(p.status).toBe('draft');
    expect(p.unmet).toEqual([{ criterion: 'At least 5 sources found', why: 'fewer than 5 found so far' }]);
    expect(p.needs_review).toBeUndefined();
    expect(p.background).toContain('Dana Reyes is an operations leader');
  });

  // Both real briefings stayed "draft" for good: their done-whens were worded in ways sua couldn't read its work against (ADR-0122).
  it('a done-when sua can\'t check is the person\'s to tick: listed for review, and the finished research is not a draft', () => {
    const { nb, entries } = personBriefing({ criteria: ['Dana Reyes’s current role and company identified with sources', 'Reviewed by me before the meeting'] });
    const report = criteriaReport(nb, entries);
    expect(report[1]).toMatchObject({ met: false, checkable: false });
    const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
    expect(p.status).toBe('answered_with_gaps');
    expect(p.unmet).toBeUndefined();
    expect(p.needs_review).toEqual([{ criterion: 'Reviewed by me before the meeting', why: 'sua can\'t check this one itself; tick it in sua when it\'s done' }]);
    // While its work still runs it is a draft all the same.
    const s = personBriefing({ criteria: ['Reviewed by me before the meeting'] });
    s.nb.steps![1]!.status = 'running';
    expect((notebookHandoff(s.nb, s.entries) as PersonBriefingPacket).status).toBe('draft');
  });

  it('the done-whens the drafter really wrote are ones sua can check', () => {
    const { nb, entries, s } = personBriefing();
    // Profile facts, worded with other verbs and plurals.
    for (const text of ['His current roles and projects verified with sources', 'His current work is described with sources', 'Her role and company confirmed with sources']) {
      expect(criterionLink(nb, text), text).toMatchObject({ kind: 'profile' });
      expect(criterionMet(nb, entries, text), text).toBe(true);
    }
    expect(criterionLink(nb, 'His current roles and projects verified with sources')).toEqual({ kind: 'profile', topics: ['role'] });
    // What was said lately, with dates: the found pages that carry one.
    const dated = ['Recent public statements summarized with dates and sources', 'Recent posts and statements cited with dates', 'Recent statements are attributed to him and dated', 'Northwind and Pilot developments since August 2026 documented with dates'];
    for (const text of dated) expect(criterionLink(nb, text), text).toEqual({ kind: 'dated' });
    // One page found, with no date: not met, and it says how far it is.
    expect(criteriaReport({ ...nb, criteria: [{ text: dated[1]!, met: false }] }, entries)[0]).toMatchObject({ met: false, why: '0 found pages have a date; it takes 2' });
    s.setFields(nb.id, [{ key: 'published', label: 'Published', type: 'date' }]);
    for (const [i, day] of ['2026-12-18', 'Dec. 3, 2026'].entries()) s.upsertOption(nb.id, { title: `Dated page ${String(i)}`, body: '', by: 'agent:notebook-finder', fingerprint: `https://tradewire.example/${String(i)}`, data: { published: day } });
    const now = s.get(nb.id)!;
    const all = s.entries(nb.id, 1000);
    expect(datedPages(all)).toHaveLength(2);
    for (const text of dated) expect(criterionMet(now, all, text), text).toBe(true);
    // Nothing a step's work shows: still the person's.
    expect(criterionLink(nb, 'Reviewed by me before the meeting')).toBeUndefined();
    // The wording that already worked still reads as it did.
    expect(criterionLink(nb, 'Relevant background and recent work identified with sources')).toEqual({ kind: 'profile', topics: ['background', 'recent'] });
  });

  it('another company\'s stage that is only a head count says what it counts', () => {
    const about = mergeAbout(undefined, { name: 'Dana Reyes', affiliations: [{ name: 'Harbor Labs', stage: '11–50' }, { name: 'Volt', stage: '24' }, { name: 'Certo', stage: 'Seed' }, { name: 'Casa', stage: 'Raised 1000000; fewer than 10 employees' }] }, '2026-12-28T00:00:00.000Z');
    expect(about.affiliations!.map((a) => a.stage)).toEqual(['11–50 employees', '24 employees', 'Seed', 'Raised $1 million; fewer than 10 employees']);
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
    expect(withNews.recent_news).toEqual([{ text: 'On 2026-12-01, Northwind Ops opened a Seattle office.', summary: 'On December 1, 2026 (news.example): On 2026-12-01, Northwind Ops opened a Seattle office.', date: '2026-12-01', source: 'https://news.example/northwind-seattle', sources: ['https://news.example/northwind-seattle'], publisher: 'news.example', retrieved_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }]);
    expect(withNews.gaps).not.toContain('No recent news found.');
    expect(withNews.background).toContain("What's new: On December 1, 2026 (news.example): On 2026-12-01");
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
      expect(p.role).toEqual({ text: 'Founder and CEO', sources: [SITE, LINKEDIN] });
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
      expect(p.recent_news[0]).toEqual({ text: 'On Dec. 18, Trade Wire reported that a small group was testing Northwind’s Pilot.', summary: 'On Dec. 18, Trade Wire reported that a small group was testing Northwind’s Pilot.', title: 'Pilot enters early testing at Northwind', date: '2026-12-18', source: 'https://tradewire.example/2026/pilot-testing', sources: ['https://tradewire.example/2026/pilot-testing'], publisher: 'Trade Wire', retrieved_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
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
      // No date in its words: none given (not the run's), and it is not offered as recent.
      expect(p.recent_news.find((n) => n.source.includes('summit'))).toBeUndefined();
      expect(p.earlier_news.find((n) => n.source.includes('summit'))).not.toHaveProperty('date');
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
      expect(p.role.text).toBe('Founder');
      expect(p.company?.name).toBe('Northwind Ops');
    });
  });

  // A second read of the same two briefings: the role carried the company, one story was two news items, "What's
  // new" read like notes on a page, a point spoken to the person ("you urged…") was saved in the background, the
  // list of other companies stopped at six, and the packet's status differed from sua-show's (ADR-0125).
  describe('what a contact record is saved from (ADR-0125)', () => {
    const SITE = 'https://www.danareyes.example/about/';
    const briefing = () => {
      const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
      const nb = s.create({ title: 'Briefing: Dana Reyes', statement: 'Brief me.', asked: `Brief me on Dana Reyes: ${SITE}`, params: [], criteria: ['Whether Northwind has started charging established or marked unresolved'],
        given: [{ key: 'page', label: 'the page you named, danareyes.example', state: 'given', optional: true, text: `${SITE}\nAbout Dana\n\nI'm the founder and CEO of Northwind Ops.`, read: { summary: 'Her page.', facts: [] } }] });
      s.setFields(nb.id, [{ key: 'page_title', label: 'Page title', type: 'text' }, { key: 'publisher', label: 'Publisher', type: 'text' }, { key: 'key_facts', label: 'Key facts', type: 'text' }, { key: 'published', label: 'Published', type: 'date' }]);
      s.setSteps(nb.id, [{ id: 's2', title: 'Find sources', kind: 'find', target: 4 }, { id: 's4', title: 'Write the talking points', kind: 'write' }]);
      s.updateStep(nb.id, 's2', { status: 'done', tries: 1 }, '2026-12-28T23:55:00.000Z');
      s.updateStep(nb.id, 's4', { status: 'met', tries: 1 }, '2026-12-28T23:57:00.000Z');
      const found = (title: string, body: string, url: string, publisher: string, published: string, facts: string) => s.upsertOption(nb.id, { title, body, by: 'agent:notebook-finder', fingerprint: url, data: { page_title: `${title} | ${publisher}`, publisher, key_facts: facts, published } }).entry;
      // One story, two reports: the second says it is based on the first.
      found('Ops Brief covers Pilot and Reyes’s export advice', 'Third-party coverage; based on Trade Wire’s report.', 'https://opsbrief.example/pilot', 'Ops Brief', '2026-12-18', 'Published Dec. 18, 2026. Says Northwind was building Pilot and a small group was testing it.');
      const pilot = found('Pilot enters early testing at Northwind', 'Independent reporting.', 'https://tradewire.example/pilot', 'Trade Wire', '2026-12-18', 'A small group is testing Northwind’s Pilot, and Reyes said hundreds are on its waitlist.');
      // Two posts of her own on one day, on different things: two items.
      found('Reyes on raise timing', 'Her own post.', 'https://posts.example/raise-timing', 'Dana Reyes (LinkedIn)', '2026-11-16', 'Reyes says September and January are the two good windows to start a raise.');
      found('Reyes on accelerator applications', 'Her own post.', 'https://posts.example/accelerators', 'Dana Reyes (LinkedIn)', '2026-11-16', 'Reyes says she has mentored at an accelerator since 2008.');
      const src = 'https://tradewire.example/2026/reyes-ceo';
      found('Reyes on building Northwind', 'An interview.', src, 'Trade Wire', '2026-05-06', 'The interview notes list her four product pillars.');
      s.setAbout(nb.id, 'person', {
        name: 'Dana Reyes',
        facts: [{ key: 'role', label: 'Role', value: 'Founder and CEO', source: SITE, quote: "I'm the founder and CEO of Northwind Ops." }, { key: 'organization', label: 'Company', value: 'Northwind Ops', source: SITE }, { key: 'company_website', label: 'Company website', value: 'https://northwind.example/', source: SITE }],
        affiliations: ['Harbor Labs', 'Volt', 'Zero', 'Casa', 'Certo', 'Recur', 'Trova'].map((name) => ({ name, role: 'Board member', source: SITE })),
      });
      s.setAbout(nb.id, 'company', { name: 'Northwind Ops', facts: [
        { key: 'recent_news', label: 'Recent news', value: 'On May 6, 2026, Trade Wire reported that Reyes became Northwind’s CEO.', source: src },
        { key: 'business_model', label: 'Business model', value: 'Northwind planned a freemium subscription; whether charging began is not reported.', source: src },
      ], notFound: ['Headquarters'] });
      s.setBriefing(nb.id, { points: [
        { text: 'On December 18 you urged people to export their contacts; what have you learned from testers?', why: 'Trade Wire reported a small test group.', ask: 'What still needs work?', from: [pilot.id] },
        { text: 'Ask what she has learned from Pilot’s testers.', why: 'Trade Wire reported a small test group.', ask: 'What have you learned from testers so far?', from: [pilot.id] },
      ], questions: [], watch: [], at: '2026-12-28T23:57:09.000Z', by: 'agent:notebook-writer' });
      return { s, nb: s.get(nb.id)!, entries: s.entries(nb.id, 1000) };
    };

    it('the role is the role, and where they work is its own field', () => {
      const p = notebookHandoff(briefing().nb, briefing().entries) as PersonBriefingPacket;
      expect(p.role).toEqual({ text: 'Founder and CEO', sources: [SITE] });
      expect(p.company).toEqual({ name: 'Northwind Ops', website: 'https://northwind.example/', sources: [SITE] });
    });

    it('two news items never cover the same event: reports of one story are one item, led by the one the other reports from', () => {
      const { nb, entries } = briefing();
      const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
      const dec = p.recent_news.filter((n) => n.date === '2026-12-18');
      expect(dec).toHaveLength(1);
      expect(dec[0]).toMatchObject({ publisher: 'Trade Wire', source: 'https://tradewire.example/pilot', sources: ['https://tradewire.example/pilot', 'https://opsbrief.example/pilot'], title: 'Pilot enters early testing at Northwind' });
      // Two things she posted the same day are two items.
      expect(p.recent_news.filter((n) => n.date === '2026-11-16')).toHaveLength(2);
      // A fact and the page it came from are one item, with the page's publisher (it had none).
      const may = p.recent_news.filter((n) => n.date === '2026-05-06');
      expect(may).toHaveLength(1);
      expect(may[0]).toMatchObject({ publisher: 'Trade Wire', text: 'On May 6, 2026, Trade Wire reported that Reyes became Northwind’s CEO.' });
      for (const n of p.recent_news) expect(n.publisher, n.source).toBeTruthy();
      // Every page of a merged item is among the sources.
      expect(p.sources).toContain('https://opsbrief.example/pilot');
    });

    it('each "What\'s new" sentence stands alone: it names who reported or wrote it, and when', () => {
      const { nb, entries } = briefing();
      const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
      expect(p.recent_news.map((n) => n.summary).sort()).toEqual([
        'On December 18, 2026, Trade Wire reported: A small group is testing Northwind’s Pilot, and Reyes said hundreds are on its waitlist.',
        'On November 16, 2026, Dana Reyes (LinkedIn) wrote: Reyes says September and January are the two good windows to start a raise.',
        'On November 16, 2026, Dana Reyes (LinkedIn) wrote: Reyes says she has mentored at an accelerator since 2008.',
        'On May 6, 2026, Trade Wire reported that Reyes became Northwind’s CEO.',
      ].sort());
      for (const n of p.recent_news) {
        expect(n.summary).toMatch(/\b(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}\b/);
        expect(n.summary).toMatch(/Trade Wire|Dana Reyes/);
        expect(n.summary).not.toMatch(/^(Published|Says|The (episode|article|interview) notes)/);
      }
      expect(p.background).toContain("What's new: On December 18, 2026, Trade Wire reported: A small group is testing");
      // Notes that open with a lead-in or a bare verb lose it.
      expect(newsSentence('Published Dec. 18, 2026. Says Northwind was building Pilot.', '2026-12-18', 'Ops Brief')).toBe('On December 18, 2026, Ops Brief reported: Northwind was building Pilot.');
      // A full stop after "Dec." or an initial doesn't end the sentence.
      expect(newsSentence('On Dec. 18, Trade Wire reported that D.A. Reyes spoke. More followed.', '2026-12-18', 'Trade Wire')).toBe('On Dec. 18, Trade Wire reported that D.A. Reyes spoke.');
      expect(firstSentence('Founded by T.A. Reyes in Dec. 2024. Then it grew.')).toBe('Founded by T.A. Reyes in Dec. 2024.');
      // Notes that already say who did what get their date, and the publisher isn't said twice.
      expect(newsSentence('Trade Wire reported that Northwind was launching Learn.', '2026-08-13', 'Trade Wire')).toBe('On August 13, 2026, Trade Wire reported that Northwind was launching Learn.');
      expect(newsSentence('Reyes announced that Northwind drafts applications.', '2026-10-31', 'Dana Reyes (LinkedIn)', true)).toBe('On October 31, 2026, Reyes announced that Northwind drafts applications.');
      // No publisher kept: the site is where it was read, not who reported it.
      expect(newsSentence('Northwind opened an office.', '2026-08', 'news.example', false, false)).toBe('In August 2026 (news.example): Northwind opened an office.');
    });

    it('the background never addresses the person as "you"; a point\'s question is kept apart, as words to say to them', () => {
      const { nb, entries } = briefing();
      const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
      expect(addressesYou(p.background)).toBe(false);
      expect(p.background).toContain('To talk about: Ask what she has learned from Pilot’s testers.');
      expect(p.talking_points[1]).toEqual({ text: 'Ask what she has learned from Pilot’s testers.', based_on: 'Trade Wire reported a small test group.', ask: 'What have you learned from testers so far?' });
      // Every point speaks to them: none goes into the background.
      nb.briefing!.points = [nb.briefing!.points[0]!];
      const only = notebookHandoff(nb, entries) as PersonBriefingPacket;
      expect(only.background).not.toContain('To talk about');
      expect(addressesYou(only.background)).toBe(false);
      expect(addressesYou('Ask about the post where she wrote “you have to start somewhere”.')).toBe(false);
      expect(addressesYou('In your March post you argued for it.')).toBe(true);
    });

    it('their other companies are all given, or the packet says the list is cut short; a later look adds, never drops', () => {
      const { s, nb, entries } = briefing();
      const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
      expect(p.affiliations.map((a) => a.name)).toEqual(['Harbor Labs', 'Volt', 'Zero', 'Casa', 'Certo', 'Recur', 'Trova']);
      expect(p.affiliations).toHaveLength(nb.about!.person!.affiliations!.length);
      expect(p).not.toHaveProperty('affiliations_complete');
      // A later look names one: it leads, and the others stay.
      s.setAbout(nb.id, 'person', { name: 'Dana Reyes', affiliations: [{ name: 'Harbor Labs', role: 'Venture partner', source: SITE }] });
      const again = s.get(nb.id)!.about!.person!.affiliations!;
      expect(again).toHaveLength(7);
      expect(again[0]).toMatchObject({ name: 'Harbor Labs', role: 'Venture partner' });
      // More named than are kept: cut, and said so.
      const many = mergeAbout(undefined, { name: 'Dana Reyes', affiliations: Array.from({ length: 15 }, (_, i) => ({ name: `Company ${String(i)}` })) }, '2026-12-28T00:00:00.000Z');
      expect(many.affiliations).toHaveLength(12);
      expect(many.affiliationsCut).toBe(true);
      nb.about!.person!.affiliationsCut = true;
      expect((notebookHandoff(nb, entries) as PersonBriefingPacket).affiliations_complete).toBe(false);
      // Kept under the old limit of six: it may have been cut then.
      nb.about!.person!.affiliationsCut = undefined;
      nb.about!.person!.affiliations = nb.about!.person!.affiliations!.slice(0, 6);
      expect((notebookHandoff(nb, entries) as PersonBriefingPacket).affiliations_complete).toBe(false);
    });

    it('a question the write-up says is not known is met, not left for the person', () => {
      const { nb, entries } = briefing();
      const text = nb.criteria[0]!.text;
      expect(criterionLink(nb, text)).toEqual({ kind: 'settled', about: 'northwind has started charging' });
      // Its facts say charging isn't reported.
      expect(criterionMet(nb, entries, text)).toBe(true);
      const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
      expect(p.needs_review).toBeUndefined();
      // Nothing written speaks to it: not met, and it says why; still not the person's to tick.
      nb.about!.company!.facts = nb.about!.company!.facts.filter((f) => f.key !== 'business_model');
      expect(criteriaReport(nb, entries)[0]).toMatchObject({ met: false, why: 'the write-up doesn\'t say either way' });
      expect(criteriaReport(nb, entries)[0]!.checkable).not.toBe(false);
      // Said in what to watch for: met.
      nb.briefing!.watch = ['Do not assume Northwind began charging after her August statement.'];
      expect(writeUpSettles(nb, 'northwind has started charging')).toBe(true);
    });

    it('a found page\'s date is read from the notebook\'s date field, whatever it is called', () => {
      const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
      const nb = s.create({ title: 'Briefing: Dana Reyes', statement: 'What has Northwind shipped?', params: [], criteria: ['Recent launches and announcements cited with dates'] });
      s.setFields(nb.id, [{ key: 'headline', label: 'Launch or update', type: 'text' }, { key: 'shipped_on', label: 'Date', type: 'date', role: 'when' }, { key: 'publisher', label: 'Publisher', type: 'text' }, { key: 'key_facts', label: 'Key facts', type: 'text' }]);
      s.setSteps(nb.id, [{ id: 'f', title: 'Find launches', kind: 'find', target: 2 }, { id: 'w', title: 'Write', kind: 'write' }]);
      s.updateStep(nb.id, 'f', { status: 'done', tries: 1 });
      s.updateStep(nb.id, 'w', { status: 'met', tries: 1 });
      for (const [i, day] of ['2026-12-01', '2026-12-26'].entries()) s.upsertOption(nb.id, { title: `Launch ${String(i)}`, body: '', by: 'agent:notebook-finder', fingerprint: `https://northwind.example/launch/${String(i)}`, data: { shipped_on: day, publisher: 'Northwind', key_facts: `Northwind shipped launch ${String(i)}.` } });
      s.setAbout(nb.id, 'person', { name: 'Dana Reyes', facts: [{ key: 'role', label: 'Role', value: 'Founder', source: 'https://northwind.example/about' }] });
      s.setBriefing(nb.id, { points: [{ text: 'Ask about the launches.', why: 'Two shipped in December.', ask: 'What is next?', from: [] }], questions: [], watch: [], at: '2026-12-28T23:57:09.000Z', by: 'agent:notebook-writer' });
      const now = s.get(nb.id)!;
      const all = s.entries(nb.id, 100);
      expect(entryDate(all[0]!, now.fields)).toMatch(/^2026-12-/);
      expect(datedPages(all, now.fields)).toHaveLength(2);
      expect(criterionMet(now, all, now.criteria[0]!.text)).toBe(true);
      const p = notebookHandoff(now, all) as PersonBriefingPacket;
      expect(p.recent_news.map((n) => n.date)).toEqual(['2026-12-26', '2026-12-01']);
      expect(p.status).not.toBe('draft');
      // One employee is one employee.
      expect(mergeAbout(undefined, { name: 'Northwind', facts: [{ key: 'size', label: 'Size', value: '1' }] }, '2026-12-29T00:00:00.000Z').facts[0]!.value).toBe('1 employee');
    });

    it('every view gives the same status, and a page\'s title is in the packet', () => {
      const { nb, entries } = briefing();
      const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
      expect(p.status).toBe('answered_with_gaps');
      expect(finalStatus(nb, entries)).toEqual({ status: 'answered with gaps', gaps: ['Northwind Ops headquarters: looked for, not found'] });
      expect(p.sources_detail.find((d) => d.url === SITE)).toEqual({ url: SITE, title: 'About Dana' });
      expect(p.sources_detail.find((d) => d.url === 'https://tradewire.example/pilot')).toEqual({ url: 'https://tradewire.example/pilot', title: 'Pilot enters early testing at Northwind | Trade Wire', publisher: 'Trade Wire' });
      expect(p.sources_detail.map((d) => d.url)).toEqual(p.sources);
      // Written again later (a refresh): completed then.
      const before = p.completed_at!;
      nb.briefing!.at = '2026-12-29T09:00:00.000Z';
      const after = (notebookHandoff(nb, entries) as PersonBriefingPacket).completed_at!;
      expect(Date.parse(after)).toBeGreaterThan(Date.parse(before));
      // While a step runs, the words are answerStatus's.
      nb.steps![0]!.status = 'running';
      expect(finalStatus(nb, entries).status).toBe('researching');
    });
  });

  // The client saves a packet into a contact record as it is. Four things made that unsafe: a summary cut
  // off at the 300-character limit ("…according to…"), "What's new" taken from a 13-month-old item, facts
  // only as one "Label: value" string, and addresses compared letter for letter (ADR-0126).
  describe('a packet is saved as it is (ADR-0126)', () => {
    const SITE = 'https://www.danareyes.example/about/';
    const made = (opts: { summary?: string; news?: Array<[string, string]>; extra?: (s: NotebookStore, id: string) => void } = {}) => {
      const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
      const nb = s.create({ title: 'Briefing: Dana Reyes', statement: 'Brief me.', asked: `Brief me on Dana Reyes: ${SITE}`, params: [], criteria: [],
        given: [{ key: 'page', label: 'the page you named, danareyes.example', state: 'given', optional: true, text: `${SITE}\nAbout Dana\n\nI'm the founder and CEO of Northwind Ops.`, read: { summary: 'Her page.', facts: [] } }] });
      s.setFields(nb.id, [{ key: 'publisher', label: 'Publisher', type: 'text' }, { key: 'key_facts', label: 'Key facts', type: 'text' }, { key: 'published', label: 'Published', type: 'date' }]);
      s.setSteps(nb.id, [{ id: 's2', title: 'Find sources', kind: 'find', target: 2 }, { id: 's4', title: 'Write the talking points', kind: 'write' }]);
      s.updateStep(nb.id, 's2', { status: 'done', tries: 1 }, '2026-12-28T23:55:00.000Z');
      s.updateStep(nb.id, 's4', { status: 'met', tries: 1 }, '2026-12-28T23:57:00.000Z');
      for (const [i, [day, url]] of (opts.news ?? [['2026-12-18', 'https://tradewire.example/pilot']]).entries()) s.upsertOption(nb.id, { title: `Report ${String(i)}`, body: 'Reporting.', by: 'agent:notebook-finder', fingerprint: url, data: { publisher: 'Trade Wire', key_facts: `Trade Wire reported that Northwind shipped update ${String(i)}.`, published: day } });
      s.setAbout(nb.id, 'person', { name: 'Dana Reyes', ...(opts.summary ? { summary: opts.summary } : {}), facts: [{ key: 'role', label: 'Role', value: 'Founder and CEO', source: SITE }, { key: 'organization', label: 'Company', value: 'Northwind Ops', source: SITE }, { key: 'location', label: 'Based in', value: 'Portland, United States', source: SITE }] });
      s.setAbout(nb.id, 'company', { name: 'Northwind Ops', facts: [{ key: 'headquarters', label: 'Headquarters', value: 'Seattle, United States', source: 'https://tradewire.example/pilot' }] });
      s.setBriefing(nb.id, { points: [{ text: 'Ask what she has learned from Pilot’s testers.', why: 'Trade Wire reported a small test group.', ask: 'What have you learned from testers so far?', from: [] }], questions: [], watch: [], at: '2026-12-28T23:57:09.000Z', by: 'agent:notebook-writer' });
      opts.extra?.(s, nb.id);
      return { s, nb: s.get(nb.id)!, entries: s.entries(nb.id, 1000) };
    };
    /** Every string in a packet. */
    const strings = (v: unknown): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);

    it('a summary kept cut off at the limit never reaches the background: its whole sentences are kept, or the built one', () => {
      const cut = made();
      // As an earlier version stored it: cut mid-sentence, with "…".
      cut.nb.about!.person!.summary = 'Northwind’s Pilot is in early testing. Reyes argued that contact exports make networks harder to move, according to…';
      const p = notebookHandoff(cut.nb, cut.entries) as PersonBriefingPacket;
      expect(p.background).toMatch(/^Northwind’s Pilot is in early testing\. What's new:/);
      expect(p.background).not.toContain('according to');
      // Nothing whole in it: the built sentence stands in.
      cut.nb.about!.person!.summary = 'Reyes argued that contact exports make networks harder to move, according to…';
      expect((notebookHandoff(cut.nb, cut.entries) as PersonBriefingPacket).background).toMatch(/^Dana Reyes is Founder and CEO at Northwind Ops, based in Portland, United States\./);
      // A fact value cut the same way: its whole sentences; one with none is not passed on.
      cut.nb.about!.company!.facts.push({ key: 'business_model', label: 'Business model', value: 'It sells subscriptions to operations teams. It also planned a marketplace that would let…', source: SITE, at: '2026-12-28T00:00:00.000Z' });
      cut.nb.about!.company!.facts.push({ key: 'stage', label: 'Stage', value: 'Its studio had invested an amount that the reports describe only as…', source: SITE, at: '2026-12-28T00:00:00.000Z' });
      const q = notebookHandoff(cut.nb, cut.entries) as PersonBriefingPacket;
      expect(q.facts.find((f) => f.key === 'business_model')!.value).toBe('It sells subscriptions to operations teams.');
      expect(q.facts.some((f) => f.key === 'stage')).toBe(false);
      for (const str of strings(q)) expect(str, str).not.toMatch(/…$|\.\.\.$/);
    });

    it('new text is stored in whole sentences: a long first sentence is kept whole, never cut with "…"', () => {
      const long = `Reyes is building Northwind Ops, an operations co-pilot for early teams, and ${'she argues that hiring a first operations lead is the decision founders most often delay, '.repeat(3)}which she says costs them months.`;
      expect(long.length).toBeGreaterThan(300);
      expect(long.length).toBeLessThan(600);
      const about = mergeAbout(undefined, { name: 'Dana Reyes', summary: `${long} A second sentence follows.`, facts: [{ key: 'background', label: 'Background', value: `First sentence here. ${long}` }] }, '2026-12-28T00:00:00.000Z');
      expect(about.summary).toBe(long);
      expect(about.facts[0]!.value).toBe('First sentence here.');
      expect(clipWhole('One. Two. Three.', 9)).toBe('One. Two.');
      expect(clipWhole(`${'word '.repeat(200)}end`, 100)).not.toMatch(/…$/);
      // Short text with no full stop is whole; text near the limit with none was cut.
      expect(wholeSentences('Founder and CEO')).toBe('Founder and CEO');
      expect(wholeSentences('Seed stage. 1–10 employees')).toBe('Seed stage. 1–10 employees');
      expect(wholeSentences(`A whole sentence. ${'and then a very long clause that goes on '.repeat(8)}`)).toBe('A whole sentence.');
      expect(wholeSentences('Founded by T.A. Reyes in Dec. 2024. It then grew to…')).toBe('Founded by T.A. Reyes in Dec. 2024.');
    });

    it('"What\'s new" is only from the 12 months before it was completed; older or undated items are kept apart', () => {
      // Completed 2026-12-28: one item in the window, one 13 months before.
      const p = notebookHandoff(...Object.values(((m) => ({ nb: m.nb, entries: m.entries }))(made({ news: [['2026-03-02', 'https://tradewire.example/a'], ['2025-11-13', 'https://tradewire.example/b']] }))) as [never, never]) as PersonBriefingPacket;
      expect(p.recent_news.map((n) => n.date)).toEqual(['2026-03-02']);
      expect(p.earlier_news.map((n) => n.date)).toEqual(['2025-11-13']);
      expect(p.background).toContain("What's new: On March 2, 2026, Trade Wire reported that Northwind shipped update 0.");
      expect(p.sources).toContain('https://tradewire.example/b');
      // Nothing in the window: said plainly, in the background and in gaps.
      const old = made({ news: [['2025-11-13', 'https://tradewire.example/b'], ['2024-06-01', 'https://tradewire.example/c']] });
      const q = notebookHandoff(old.nb, old.entries) as PersonBriefingPacket;
      expect(q.recent_news).toEqual([]);
      expect(q.earlier_news).toHaveLength(2);
      expect(q.background).toContain('No recent news found.');
      expect(q.background).not.toContain("What's new");
      expect(q.gaps).toContain('No recent news found.');
      // A month-only date counts by its month.
      const month = made({ news: [['December 2025', 'https://tradewire.example/d']] });
      expect((notebookHandoff(month.nb, month.entries) as PersonBriefingPacket).recent_news.map((n) => n.date)).toEqual(['2025-12']);
    });

    it('each fact is data: its key, its value and who it is about, beside the words to read', () => {
      const { nb, entries } = made();
      const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
      expect(p.facts.map((f) => [f.about, f.key, f.value])).toEqual([['person', 'role', 'Founder and CEO'], ['person', 'organization', 'Northwind Ops'], ['person', 'location', 'Portland, United States'], ['company', 'headquarters', 'Seattle, United States']]);
      for (const f of p.facts) {
        expect(f.text.endsWith(`: ${f.value!}`)).toBe(true);
        expect(['person', 'company']).toContain(f.about);
      }
      // Where the company is and where she is are two facts, each about its own.
      expect(p.facts.find((f) => f.key === 'headquarters')).toMatchObject({ about: 'company', text: 'Northwind Ops headquarters: Seattle, United States' });
    });

    it('two addresses that differ only in encoding or letter case are one source', () => {
      const { nb, entries } = made({ news: [['2026-12-18', 'https://tradewire.example/posts/Pilot-Launch_OIRv?l=en-GB'], ['2026-12-10', 'https://tradewire.example/caf%C3%A9-notes']],
        extra: (s, id) => {
          s.setAbout(id, 'company', { name: 'Northwind Ops', facts: [
            { key: 'recent_news', label: 'Recent news', value: 'On December 18, 2026, Trade Wire reported that Pilot launched.', source: 'https://tradewire.example/posts/pilot-launch_oirv?l=en-gb' },
            { key: 'industry', label: 'Industry', value: 'Operations software', source: 'https://tradewire.example/café-notes/' },
          ] });
        } });
      const p = notebookHandoff(nb, entries) as PersonBriefingPacket;
      const keys = p.sources.map(sameAddressKey);
      expect(new Set(keys).size).toBe(keys.length);
      expect(p.sources.filter((u) => /pilot-launch/i.test(u))).toHaveLength(1);
      expect(p.sources.filter((u) => /caf/.test(u))).toHaveLength(1);
      // The fact and its page are one news item, though their addresses are written differently.
      expect(p.recent_news.filter((n) => n.date === '2026-12-18')).toHaveLength(1);
      expect(p.sources_detail).toHaveLength(p.sources.length);
      expect(sameAddressKey('https://A.example/Caf%C3%A9/#top')).toBe(sameAddressKey('https://a.example/café'));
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