import { describe, it, expect } from 'vitest';
import { withListCaps } from './notebook-widgets.js';

describe('an answer\'s findings and sources on any page (ADR-0110)', () => {
  it('show three before "Show N more" when the layout didn\'t say how many; a layout\'s own number stands; other lists are as they were', () => {
    const out = withListCaps([
      { id: 'f', component: 'Agenda', points: { path: '/notebook/findings' } },
      { id: 's', component: 'Agenda', points: { path: '/notebook/sources' }, maxPoints: 6 },
      { id: 't', component: 'Agenda', points: { path: '/notebook/talkingPoints' } },
    ] as never);
    expect(out.map((c) => c.maxPoints)).toEqual([3, 6, undefined]);
  });
});
