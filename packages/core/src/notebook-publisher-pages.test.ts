import { describe, it, expect } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { NotebookStore } from './notebooks.js';

// An answer's find step filed two posts by the same person. The notebook's
// "Publisher" field has the organization role, both titles began with the
// publisher's name, and the second post was merged into the first: one entry
// with the first post's title and link and the second's details.
describe('two pages from one publisher are two things', () => {
  const store = (orgKey: string, orgLabel: string) => {
    const s = NotebookStore.fromHandle(new DatabaseSync(':memory:'));
    const nb = s.create({ title: 'Briefing', statement: 'Find sources.' });
    s.setFields(nb.id, [{ key: 'page_title', label: 'Page title', type: 'text' }, { key: 'source_url', label: 'Source link', type: 'url', role: 'link' }, { key: orgKey, label: orgLabel, type: 'text', role: 'org' }]);
    return { s, id: nb.id };
  };
  const post = (slug: string, title: string, org: string, orgKey = 'publisher') => ({ title, body: 'Their own post.', by: 'agent:notebook-finder', fingerprint: `https://posts.example/${slug}`, data: { page_title: title, source_url: `https://posts.example/${slug}`, [orgKey]: org } });

  it('both are kept, each with its own details', () => {
    const { s, id } = store('publisher', 'Publisher');
    const a = s.upsertOption(id, post('next-job', 'Dana Reyes on planning your next job', 'Dana Reyes'));
    const b = s.upsertOption(id, post('five-motions', 'Dana Reyes on practical AI adoption', 'Dana Reyes'));
    expect(b.seenAgain).toBe(false);
    expect(b.entry.id).not.toBe(a.entry.id);
    const kept = s.entries(id, 100).filter((e) => e.kind === 'option');
    expect(kept).toHaveLength(2);
    // Each entry's details are about its own link.
    for (const e of kept) expect(e.data?.source_url).toBe(e.fingerprint);
    // The same page found again is still the same one.
    expect(s.upsertOption(id, post('next-job', 'Dana Reyes on planning your next job', 'Dana Reyes')).seenAgain).toBe(true);
  });

  it('a shortlist of companies still treats the same company, keyed two ways, as one', () => {
    const { s, id } = store('company', 'Company');
    s.upsertOption(id, { title: 'Northwind Ops', body: '', by: 'agent:x', fingerprint: 'northwind.example', data: { company: 'Northwind Ops' } });
    expect(s.upsertOption(id, { title: 'Northwind Ops: hiring', body: '', by: 'agent:x', fingerprint: 'lever:northwind', data: { company: 'Northwind Ops' } }).seenAgain).toBe(true);
  });
});
