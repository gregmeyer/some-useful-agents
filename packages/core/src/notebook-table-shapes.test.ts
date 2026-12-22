import { describe, it, expect } from 'vitest';
import { cleanAnswer, cleanSiteRead, type NotebookSiteRead } from './notebooks.js';
import { cleanSiteReview, siteReviewSections, withSiteShape } from './notebook-site-review.js';

const ids = new Set(['sonar', 'page']);

describe('a table drawn by its shape (ADR-0111)', () => {
  it('keeps the writer\'s checks or compare shape and each row\'s mark, and "outside" needs something cited', () => {
    const a = cleanAnswer({
      answer: 'Lead with oversight.', confidence: 'medium', findings: [{ text: 'x', from: ['sonar'] }],
      sections: [
        { kind: 'table', title: 'The case', shape: 'checks', columns: ['Part', 'What backs it'], rows: [
          { cells: ['Why now', 'Sonar: 65%'], from: ['sonar'], mark: 'outside' },
          { cells: ['Why', 'The page says so'], from: [], mark: 'outside' },
          { cells: ['Scale', 'Nothing'], from: [], mark: 'none' },
          { cells: ['Odd', 'x'], from: [], mark: 'maybe' },
        ] },
        { kind: 'table', title: 'Other', shape: 'sideways', columns: ['A', 'B'], rows: [{ cells: ['a', 'b'] }] },
      ],
    }, ids, 'Why now?', 'w')!;
    const [c, o] = a.sections as Array<{ shape?: string; rows: Array<{ mark?: string }> }>;
    expect(c!.shape).toBe('checks');
    expect(c!.rows.map((r) => r.mark)).toEqual(['outside', 'own', 'none', undefined]);
    expect(o!.shape).toBeUndefined();
  });

  it('a site review: the changes as compare rows, proof and questions as checks, words as chips', () => {
    const read = cleanSiteRead({
      url: 'https://a.example/', at: '2026-12-22T00:00:00Z', five_second: { desktop: { is: 'x', repeat_back: 'y' } },
      observations: [{ quote: 'Reclaim your attention.', verdict: 'weak', why: 'Vague.' }],
      linked: [{ url: 'https://a.example/pricing', label: 'Pricing' }],
      proof: [{ claim: 'Fast.', proof: 'Used by 40 teams.', on: 'https://a.example/pricing' }, { claim: 'Loved.', proof: 'A quote.' }, { claim: 'Secure.' }],
      objections: [{ objection: 'Cost?', answer: 'Free.', on: 'https://a.example/pricing' }, { objection: 'Who?' }],
      jargon: [{ quote: 'Context Orb', explained: true }, { quote: 'immersive space', explained: false }],
      has: { pricing: false },
    }) as NotebookSiteRead;
    const review = cleanSiteReview({ changes: [{ before: 'Reclaim your attention.', after: 'See which agent needs you.', why: 'Concrete.' }] }, read, '')!;
    const by = Object.fromEntries(siteReviewSections(read, review).map((x) => [x.key, x as { shape?: string; rows?: Array<{ mark?: string }> }]));
    expect(by['site-changes']!.shape).toBe('compare');
    expect(by['site-proof']).toMatchObject({ shape: 'checks' });
    expect(by['site-proof']!.rows!.map((r: { mark?: string }) => r.mark)).toEqual(['away', 'own', 'none']);
    expect(by['site-objections']!.rows!.map((r: { mark?: string }) => r.mark)).toEqual(['away', 'none']);
    expect(by['site-jargon']).toMatchObject({ shape: 'chips' });
    expect(by['site-jargon']!.rows!.map((r: { mark?: string }) => r.mark)).toEqual(['yes', 'no']);
  });

  it('a site part written before shapes gets its shape and marks from its key and cells', () => {
    const old = { kind: 'table' as const, key: 'site-objections', title: 'Q', columns: ['Objection', 'The site answers'], rows: [{ cells: ['Cost?', '"Free." (one click away, on Pricing)'], from: [] }, { cells: ['Who?', 'Not answered'], from: [] }, { cells: ['Where?', '"Here."'], from: [] }] };
    expect(withSiteShape(old)).toMatchObject({ shape: 'checks', rows: [{ mark: 'away' }, { mark: 'none' }, { mark: 'own' }] });
    expect(withSiteShape({ ...old, key: 'other' })).not.toHaveProperty('shape');
  });
});
