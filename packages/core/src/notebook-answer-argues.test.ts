/**
 * A written answer argues, not just summarizes: the strongest case against
 * what it concludes (citing what it rests on), what would change it, and
 * what to test next. A judgment that cites nothing isn't kept.
 */
import { describe, expect, it } from 'vitest';
import { cleanAnswer } from './notebooks.js';

const ids = new Set(['sonar', 'jelly']);
const at = '2026-12-21T00:00:00.000Z';

describe('an answer that argues', () => {
  it('keeps the case against with its sources, what would change it, and up to three things to test', () => {
    const a = cleanAnswer({
      answer: 'Lead with attention.', confidence: 'medium',
      findings: [{ text: 'AI-made code rose to 65%.', from: ['sonar'], kind: 'fact' }, { text: 'So review, not writing, is the work now (on one survey).', from: ['sonar'], kind: 'interpretation' }],
      against: { text: 'Most users peak at one or two agents, so "many agents" is a narrow buyer.', from: ['jelly', 'made-up'] },
      would_change: 'If buyers pick on cost, lead with spend instead.',
      test_next: ['Two landing pages, one per line.', 'Ask five beta users what they watch.', 'Count agents per session.', 'One too many.'],
    }, ids, 'Why now?', 'w', at)!;
    expect(a.against).toEqual({ text: 'Most users peak at one or two agents, so "many agents" is a narrow buyer.', from: ['jelly'] });
    expect(a.wouldChange).toBe('If buyers pick on cost, lead with spend instead.');
    expect(a.testNext).toEqual(['Two landing pages, one per line.', 'Ask five beta users what they watch.', 'Count agents per session.']);
    expect(a.findings.map((f) => f.kind)).toEqual(['fact', 'interpretation']);
  });

  it('a case against that cites nothing, or a judgment with no sources, is left out; none given, none kept', () => {
    const a = cleanAnswer({
      answer: 'Lead with attention.', confidence: 'medium',
      findings: [{ text: 'A fact.', from: ['sonar'], kind: 'fact' }, { text: 'A hunch with nothing behind it.', from: [], kind: 'interpretation' }, { text: 'A judgment on made-up ids.', from: ['nope'], kind: 'interpretation' }],
      against: { text: 'Someone might disagree.', from: [] },
    }, ids, 'q', 'w', at)!;
    expect(a.findings.map((f) => f.text)).toEqual(['A fact.']);
    expect(a.against).toBeUndefined();
    expect(cleanAnswer({ answer: 'Yes.', confidence: 'low', findings: [] }, ids, 'q', 'w', at)).not.toHaveProperty('wouldChange');
    expect(cleanAnswer({ answer: 'Yes.', confidence: 'low', findings: [], would_change: '', test_next: [] }, ids, 'q', 'w', at)).not.toHaveProperty('testNext');
  });
});
