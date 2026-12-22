import { describe, it, expect } from 'vitest';
import { cleanSiteReview, droppedQualifiers, needsProof, siteReviewSections } from './notebook-site-review.js';
import { answerConfidence } from './notebook-confidence.js';
import { cleanSiteRead, type NotebookEntry, type NotebookSiteRead } from './notebooks.js';

const READ = cleanSiteRead({
  url: 'https://agents.example/', at: '2026-12-22T02:07:00.000Z',
  buyer: { who: 'A developer who runs coding agents.', given: false },
  goal: { what: 'Request beta access.', given: false },
  five_second: { desktop: { is: 'A headset app', for: 'developers', do: 'request access', repeat_back: 'Some VR coding thing?', matches: false } },
  works: [{ quote: 'Direct the work, not the windows.', why: 'Names the job.' }],
  observations: [
    { quote: 'BUILDING SOFTWARE IN MIXED REALITY', section: 'Hero', viewport: 'desktop', verdict: 'weak', kind: 'opinion', why: 'Where, not what for.' },
    { quote: 'Pair Vision Pro with T3 Code or OpenCode 2.x.', section: 'Setup', verdict: 'weak', kind: 'observation', why: 'Buried.' },
    { quote: 'Reclaim your attention.', verdict: 'weak', kind: 'opinion', why: 'Vague.' },
  ],
  cta: { quote: 'Request beta access', competing: 2, after: 'Not said.', fits: true },
  proof: [{ claim: 'Agents now do the bulk of the coding.', would_land: 'A named survey.' }],
  objections: [{ objection: 'Do I need a headset?', answer: 'Apple Vision Pro with visionOS 26 or later.' }],
  jargon: [{ quote: 'Context Orb', explained: false }],
  has: { pricing: false, social_proof: false },
  couldnt_see: ['The demo panel stayed blank.'],
  quotes: { checked: 12, dropped: 1, examples: [] },
}) as NotebookSiteRead;
const PAGE = 'Agent Vision. Direct the work, not the windows. Pair Vision Pro with T3 Code or OpenCode 2.x. A limited beta is in the works.';

describe('a site review\'s changes', () => {
  it('keeps a change only when its before is the page\'s words, at most three, saying how many went', () => {
    const r = cleanSiteReview({ changes: [
      { before: 'BUILDING SOFTWARE IN MIXED REALITY', after: 'Direct your coding agents from one room.', why: 'Says what it does.' },
      { before: 'Build agents in VR, fast', after: 'x', why: 'not on the page' },
      { before: '“Reclaim your attention.”', after: 'See which agents need you.', why: 'Concrete.', assumes_buyer: true },
      { before: 'Pair Vision Pro with T3 Code or OpenCode 2.x.', after: 'Works with T3 Code or OpenCode.', why: 'Plainer.' },
      { before: 'Direct the work, not the windows.', after: 'Keep it.', why: 'Works.' },
    ] }, READ, PAGE, (q) => (q === 'Reclaim your attention.' ? 'e-3' : undefined))!;
    expect(r.changes.map((c) => c.before)).toEqual(['BUILDING SOFTWARE IN MIXED REALITY', '“Reclaim your attention.”', 'Pair Vision Pro with T3 Code or OpenCode 2.x.']);
    expect(r.dropped).toBe(1);
    expect(r.changes[0]).toMatchObject({ section: 'Hero', viewport: 'desktop' });
    expect(r.changes[1]).toMatchObject({ assumesBuyer: true, from: ['e-3'] });
    // The qualifier "2.x" is left out of the after.
    expect(r.changes[2]!.drops).toEqual(['2.x']);
  });

  it('marks what an after adds that the page and its owner never said', () => {
    expect(needsProof('Trusted by 500 teams at Stripe, free for a year.', PAGE)).toEqual(['500', 'Stripe', 'free']);
    expect(needsProof('Pair Vision Pro with OpenCode.', PAGE)).toEqual([]);
    // A run in capitals is the page's when each word is.
    expect(needsProof('BUILDING SOFTWARE ON VISION PRO WITH OPENCODE', `${PAGE} Building software in mixed reality.`)).toEqual([]);
    expect(needsProof('Built for Acme Robotics and Vision Pro.', PAGE)).toEqual(['Acme Robotics']);
    expect(droppedQualifiers('A limited beta is in the works.', 'A beta is coming.')).toEqual(['limited', 'in the works']);
  });

  it('says a change rests on the assumed buyer only while the buyer is assumed', () => {
    const given = { ...READ, buyer: { who: 'Staff engineers', given: true } };
    const r = cleanSiteReview({ changes: [{ before: 'Reclaim your attention.', after: 'See which agents need you.', why: 'x', assumes_buyer: true }] }, given, PAGE)!;
    expect(r.changes[0]!.assumesBuyer).toBeUndefined();
  });

  it('has nothing to keep when no before is the page\'s', () => {
    expect(cleanSiteReview({ changes: [{ before: 'Not on it', after: 'a', why: 'b' }] }, READ, PAGE)).toBeUndefined();
  });
});

describe('a site review\'s parts', () => {
  it('are laid out in one order from the read, in full, with what it couldn\'t see and every note the changes didn\'t use', () => {
    const review = cleanSiteReview({ changes: [{ before: 'BUILDING SOFTWARE IN MIXED REALITY', after: 'Trusted by 500 teams.', why: 'Proof.' }] }, READ, PAGE)!;
    const s = siteReviewSections(READ, review, () => undefined, 'A friend\'s link');
    expect(s.map((x) => x.title)).toEqual(["Who it's for", 'The top changes', 'The first five seconds', 'What works', 'The call to action', 'Claims and their proof', 'What a buyer would ask', "Words a stranger won't know", "What the read couldn't see", 'Every note on the page']);
    const who = s[0] as { body: string };
    expect(who.body).toContain('assumed from the page');
    const prefixed = siteReviewSections({ ...READ, buyer: { who: 'Assumed (the owner left it blank): a developer.', given: false } }, undefined)[0] as { body: string };
    expect(prefixed.body).toMatch(/^\*\*Who it's for:\*\* A developer\. \(assumed from the page/);
    expect(who.body).toContain("**Where they come from:** A friend's link");
    const changes = s[1] as { rows: Array<{ cells: string[] }> };
    expect(changes.rows[0]!.cells[0]).toBe('"BUILDING SOFTWARE IN MIXED REALITY" (under "Hero", on a desktop)');
    expect(changes.rows[0]!.cells[1]).toBe('Trusted by 500 teams. (Needs proof: 500.)');
    const unseen = s[8] as { body: string };
    expect(unseen.body).toContain('Read on 2026-12-22, on a desktop and a phone. 12 quotes were checked against the page; 1 weren\'t on it word for word and were left out.');
    expect(unseen.body).toContain('- The demo panel stayed blank.');
    // The note a change used isn't repeated.
    expect((s[9] as { rows: Array<{ cells: string[] }> }).rows.map((r) => r.cells[0])).toEqual(['"Pair Vision Pro with T3 Code or OpenCode 2.x."', '"Reclaim your attention."']);
  });

  it('leaves out a part the read has nothing for', () => {
    const bare = { ...READ, works: [], proof: [], objections: [], jargon: [], has: {}, cta: undefined, couldntSee: [], notes: [] };
    expect(siteReviewSections(bare, undefined).map((x) => x.title)).toEqual(["Who it's for", 'The first five seconds', "What the read couldn't see", 'Every note on the page']);
  });
});

describe('a site review of a page with others one click away (ADR-0109)', () => {
  it('says what is on a page it links to is one click away, never missing, and which pages it glanced at', () => {
    const read = cleanSiteRead({
      ...READ, url: 'https://agents.example/', at: '2026-12-22T02:07:00.000Z', five_second: { desktop: { is: 'x', repeat_back: 'y' } },
      observations: [{ quote: 'Reclaim your attention.', verdict: 'weak', why: 'Vague.' }],
      linked: [{ url: 'https://agents.example/pricing', label: 'Pricing', kind: 'pricing' }, { url: 'https://agents.example/customers', label: 'Customers', kind: 'customers' }],
      has: { pricing: false, social_proof: false, found_on: { pricing: 'https://agents.example/pricing', social_proof: 'https://nowhere.example/' } },
      proof: [{ claim: 'Agents now do the bulk of the coding.', proof: 'Used by 40 teams.', on: 'https://agents.example/customers' }],
      objections: [{ objection: 'What does it cost?', answer: 'Free during the beta.', on: 'https://agents.example/pricing' }, { objection: 'Headset?', answer: 'Yes.', on: 'https://unread.example/' }],
    })!;
    expect(read.has).toEqual({ pricing: false, socialProof: false, foundOn: { pricing: 'https://agents.example/pricing' } });
    expect(read.objections[1]).toEqual({ objection: 'Headset?', answer: 'Yes.' });
    const s = siteReviewSections(read, undefined);
    const proof = s.find((x) => x.key === 'site-proof') as { columns: string[]; rows: Array<{ cells: string[] }>; note: string };
    expect(proof.columns[1]).toBe('Proof on the site');
    expect(proof.rows[0]!.cells[1]).toBe('"Used by 40 teams." (one click away, on Customers)');
    expect(proof.note).toBe('Pricing: not on the page, but one click away (Pricing). Social proof (customers, reviews, logos) on the page: no, nor on the pages it links to that the read glanced at.');
    const asks = s.find((x) => x.key === 'site-objections') as { rows: Array<{ cells: string[] }> };
    expect(asks.rows[0]!.cells[1]).toBe('"Free during the beta." (one click away, on Pricing)');
    const unseen = s.find((x) => x.key === 'site-unseen') as { body: string };
    expect(unseen.body).toContain('it glanced at 2 pages it links to, as text only');
    expect(unseen.body).toContain('Nothing further away was read.');
  });
});

describe('a site review\'s parts on the page (ADR-0110)', () => {
  it('shows the changes and folds the read, each folded part naming its worst thing in its closed line', () => {
    const review = cleanSiteReview({ changes: [{ before: 'BUILDING SOFTWARE IN MIXED REALITY', after: 'Direct your coding agents from one room.', why: 'Says what it does.' }] }, READ, PAGE)!;
    const s = siteReviewSections(READ, review);
    const by = Object.fromEntries(s.map((x) => [x.key, x]));
    expect(by['site-changes']).toMatchObject({ place: 'changes', gist: 'say "Direct your coding agents from one room."' });
    expect(by['site-five-second']).toMatchObject({ place: 'read', gist: 'a stranger says "Some VR coding thing?", not what it means' });
    expect(by['site-cta']!.gist).toBe('"Request beta access": nothing says what happens next');
    expect(by['site-proof']!.gist).toBe('no pricing on the page; 1 claims unbacked');
    expect(by['site-jargon']!.gist).toBe('"Context Orb" unexplained');
    expect(by['site-unseen']).toMatchObject({ place: 'appendix', gist: 'The demo panel stayed blank' });
    expect(by['site-objections']!.gist).toBe('each question answered');
  });
});

describe('a site review\'s confidence', () => {
  const ev = (id: string, by: string, source: string): NotebookEntry => ({ id, notebookId: 'n', kind: 'evidence', title: id, body: '"x"', by, fingerprint: source, createdAt: '2026-12-22T00:00:00Z' });
  const nb = (given: boolean) => ({
    title: 'Does agents.example read well?', statement: '', steps: [], siteRead: { ...READ, buyer: { who: 'Devs', given } },
    answer: { question: 'q', text: 'A stranger would say it is a VR thing.', confidence: 'high' as const, findings: [{ text: 'The hero says where, not what.', from: ['r1', 'r2'], kind: 'interpretation' as const }], open: [], at: 'x', by: 'w', siteReview: { changes: [] } },
  });
  const entries = [ev('r1', 'agent:site-reader', 'https://agents.example/'), ev('r2', 'agent:site-reader', 'https://agents.example/')];

  it('is capped when who the page is for was assumed, and the page\'s own read isn\'t one publisher to corroborate', () => {
    expect(answerConfidence(nb(false), entries)).toEqual({ said: 'high', shown: 'medium', why: ['who the page is for is assumed, not something you said'] });
    expect(answerConfidence(nb(true), entries)).toEqual({ said: 'high', shown: 'high', why: [] });
  });
});
