import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { NotebookStore } from './notebooks.js';
import { factChangesSince, onlyReworded } from './notebook-fact-changes.js';
import { notebookHandoff, type PersonBriefingPacket } from './notebook-handoff.js';

const SITE = 'https://www.danareyes.example/about/';
const T0 = '2026-12-20T10:00:00.000Z';
const T1 = '2026-12-29T18:00:00.000Z';

// A refresh said what changed only as prose ("Changed: Background, … → …"), and most of those
// "changes" were the same fact in other words. A client updating a contact record needs the
// old and new values as data, and to tell a rewording from a real change (ADR-0127).
describe('what a refresh changed, as data', () => {
  const refreshed = () => {
    const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
    const nb = s.create({ title: 'Briefing: Dana Reyes', statement: 'Brief me.', params: [], criteria: [] });
    s.setAbout(nb.id, 'person', { name: 'Dana Reyes', facts: [
      { key: 'role', label: 'Role', value: 'Founder and CEO', source: SITE },
      { key: 'background', label: 'Background', value: 'Reyes founded Harbor and worked at Trade Wire before leading Northwind.', source: SITE },
    ], affiliations: [{ name: 'Harbor Labs', role: 'Board member', source: SITE }] }, T0);
    s.setAbout(nb.id, 'company', { name: 'Northwind Ops', facts: [
      { key: 'what_they_do', label: 'What they do', value: 'Northwind helps teams hire their first operations lead using an AI co-pilot.', source: SITE },
      { key: 'size', label: 'Size', value: '4', source: SITE },
      { key: 'stage', label: 'Stage', value: 'Seed stage; its listed round is a seed round.', source: SITE },
    ] }, T0);
    // The refresh: one fact reworded, two really changed, one the same, one new, and a company added.
    s.setAbout(nb.id, 'person', { name: 'Dana Reyes', facts: [
      { key: 'role', label: 'Role', value: 'Founder and CEO', source: SITE },
      { key: 'background', label: 'Background', value: 'Reyes founded Harbor and Volt, and worked at Trade Wire before leading Northwind.', source: SITE },
    ], affiliations: [{ name: 'Harbor Labs', role: 'Board member', source: SITE }, { name: 'Volt', role: 'Board member', source: SITE }] }, T1);
    s.setAbout(nb.id, 'company', { name: 'Northwind Ops', facts: [
      { key: 'what_they_do', label: 'What they do', value: 'Northwind helps teams hire a first operations lead with an AI co-pilot.', source: SITE },
      { key: 'size', label: 'Size', value: '9', source: SITE },
      { key: 'stage', label: 'Stage', value: 'Private; seed stage, with one funding round listed.', source: SITE },
      { key: 'headquarters', label: 'Headquarters', value: 'Seattle, United States', source: 'https://tradewire.example/northwind' },
    ] }, T1);
    return { s, nb: s.get(nb.id)! };
  };

  it('each fact that is new or changed, with the old and new values; real changes first, rewordings last and marked', () => {
    const { nb } = refreshed();
    const c = factChangesSince(nb, Date.parse(T1) - 1000);
    expect(c.since).toBe(new Date(Date.parse(T1) - 1000).toISOString());
    expect(c.facts.map((f) => [f.change, f.about, f.key])).toEqual([
      ['changed', 'person', 'background'], ['changed', 'company', 'size'],
      ['new', 'company', 'headquarters'],
      ['reworded', 'company', 'what_they_do'], ['reworded', 'company', 'stage'],
    ]);
    expect(c.facts.find((f) => f.key === 'size')).toEqual({ about: 'company', key: 'size', label: 'Size', change: 'changed', old: '4 employees', new: '9 employees', sources: [SITE] });
    expect(c.facts.find((f) => f.key === 'headquarters')).toEqual({ about: 'company', key: 'headquarters', label: 'Headquarters', change: 'new', new: 'Seattle, United States', sources: ['https://tradewire.example/northwind'] });
    expect(c.facts.find((f) => f.key === 'what_they_do')).toMatchObject({ change: 'reworded', old: expect.stringContaining('their first operations lead'), new: expect.stringContaining('a first operations lead') });
    // A fact that didn't change isn't listed.
    expect(c.facts.some((f) => f.key === 'role')).toBe(false);
    expect(c.other_companies_added).toEqual(['Volt']);
    // Counted from before the first run: everything is new.
    expect(factChangesSince(nb, Date.parse(T0) - 1000).facts.filter((f) => f.change === 'new').map((f) => f.key)).toContain('role');
    // Counted from after the refresh: nothing.
    expect(factChangesSince(nb, Date.parse(T1) + 1000)).toMatchObject({ facts: [], other_companies_added: [] });
  });

  it('a rewording keeps the same numbers and names and most of the words; a new name, a moved number or much new wording is a change', () => {
    expect(onlyReworded('Seed stage; its listed round is a seed round.', 'Private; seed stage, with one funding round listed.')).toBe(true);
    expect(onlyReworded('AI startup-building software', 'AI software for startup founders')).toBe(true);
    expect(onlyReworded('Reyes founded Harbor and worked at Trade Wire.', 'Reyes founded Harbor and Volt, and worked at Trade Wire.')).toBe(false);
    expect(onlyReworded('Pre-revenue as of August 2026.', 'Pre-revenue as of October 2026.')).toBe(false);
    expect(onlyReworded('Raised $1 million in 2025.', 'Raised $4 million in 2025.')).toBe(false);
    expect(onlyReworded('It sells subscriptions to operations teams.', 'It runs a marketplace for freelance recruiters.')).toBe(false);
    // The subject's own name, in one value and not the other, is not a new name.
    expect(onlyReworded('He writes about fundraising and startup programs.', 'He writes about fundraising, startup programs and Northwind.', new Set(['northwind']))).toBe(true);
  });

  it('a refreshed answer\'s packet carries them; one never refreshed has none', () => {
    const { s, nb } = refreshed();
    s.setBriefing(nb.id, { points: [{ text: 'Ask about Northwind.', why: 'It is her company.', ask: 'How is it going?', from: [] }], questions: [], watch: [], at: T1, by: 'agent:notebook-writer' });
    const now = s.get(nb.id)!;
    const p = notebookHandoff(now, [], { refreshedAt: Date.parse(T1) - 1000 }) as PersonBriefingPacket;
    expect(p.changes_since_refresh!.facts.map((f) => f.change)).toEqual(['changed', 'changed', 'new', 'reworded', 'reworded']);
    expect(notebookHandoff(now, []) as PersonBriefingPacket).not.toHaveProperty('changes_since_refresh');
  });
});
