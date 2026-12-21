/** A question's parts (ADR-0106): two or three sub-questions, kept with the notebook. */
import { describe, expect, it } from 'vitest';
import { cleanParts } from './notebooks.js';

describe('cleanParts', () => {
  it('two or three parts, numbered in order, with where to look; one, none, or past three is not a split', () => {
    expect(cleanParts([{ question: 'What does it do?', where: 'its own site' }, { question: 'What changed in the market?' }])).toEqual([
      { id: 'p1', question: 'What does it do?', where: 'its own site' },
      { id: 'p2', question: 'What changed in the market?' },
    ]);
    expect(cleanParts([{ question: 'Only one?' }])).toEqual([]);
    expect(cleanParts('not a list')).toEqual([]);
    expect(cleanParts(['A?', 'B?', 'C?', 'D?']).map((p) => p.question)).toEqual(['A?', 'B?', 'C?']);
    // The same part twice is one; blanks go; strings are questions.
    expect(cleanParts(['A?', 'a?', '', 'B?']).map((p) => p.id)).toEqual(['p1', 'p2']);
  });
});
