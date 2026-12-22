import { describe, it, expect } from 'vitest';
import { withAnswerNextSlot, withoutDoneWhenPanel, layoutPreset } from '@some-useful-agents/core';
import { answerNext } from './notebook-widgets.js';
import { newestPoster } from '../views/notebooks.js';

describe('an answer\'s first screen (ADR-0112)', () => {
  it('carries its next step right after the TL;DR card, else after the header, once, on any page', () => {
    const page = [
      { id: 'root', component: 'Column', children: ['header', 'tldr_card_p', 'answer'] },
      { id: 'header', component: 'NotebookHeader' },
      { id: 'tldr_card_p', component: 'Panel', title: 'In short', child: 'tldr_card' },
      { id: 'tldr_card', component: 'Picture', picture: { path: '/notebook/picture' } },
      { id: 'answer', component: 'Callout', text: 'x' },
    ];
    const out = withAnswerNextSlot(page as never);
    expect((out.find((c) => c.id === 'root')!.children as string[])).toEqual(['header', 'tldr_card_p', 'answer_next', 'answer']);
    expect(withAnswerNextSlot(out)).toEqual(out);
    const noCard = withAnswerNextSlot([{ id: 'root', component: 'Column', children: ['header', 'answer'] }, { id: 'header', component: 'NotebookHeader' }, { id: 'answer', component: 'Callout', text: 'x' }] as never);
    expect(noCard.find((c) => c.id === 'root')!.children).toEqual(['header', 'answer_next', 'answer']);
    // The ready-made answer page no longer frames "Done when" beside the answer: it's in Steps and details.
    expect(layoutPreset('answer')!.layout.components!.some((c) => c.id === 'steps_panel')).toBe(false);
  });

  it('says how sure and why not surer, and the first done-when not met, to ask as a follow-up', () => {
    const nb = { id: 'n 1', criteria: [{ text: 'A lead line', met: true }, { text: 'The why now is sourced', met: false }], answer: { open: ['Is there a survey?'] } } as never;
    expect(answerNext(nb, { shown: 'low', why: ['it rests on one publisher.'] })).toEqual({ sure: 'not sure yet', unsure: 'it rests on one publisher', todo: 'The why now is sourced', ask: '/notebooks/n%201/follow-up' });
    expect(answerNext(nb, { shown: 'medium', why: [] }).unsure).toBe('Is there a survey?');
    expect(answerNext({ ...(nb as object), criteria: [] } as never, { shown: 'high', why: [] })).toEqual({ sure: 'sure' });
  });

  it('the poster the TL;DR card shows isn\'t drawn again under Pictures: the newest one', () => {
    const e = (id: string, by: string, at: string) => ({ id, by, createdAt: at }) as never;
    expect(newestPoster([e('a', 'agent:answer-poster', '2026-12-20'), e('b', 'agent:answer-poster', '2026-12-22'), e('c', 'agent:artboard-illustrator', '2026-12-23')], ['a', 'b', 'c'])).toBe('b');
    expect(newestPoster([e('c', 'agent:artboard-illustrator', '2026-12-23')], ['c'])).toBeUndefined();
  });

  it('drops a framed "Done when" from an answer\'s page, with its width in the row it sat in', () => {
    const out = withoutDoneWhenPanel([
      { id: 'top', component: 'Columns', children: ['answer', 'steps_panel'], widths: [2, 1] },
      { id: 'answer', component: 'Callout', text: 'x' },
      { id: 'steps_panel', component: 'Panel', title: 'Done when', child: 'steps' },
      { id: 'steps', component: 'Steps', steps: { path: '/notebook/steps' } },
    ] as never);
    expect(out.map((c) => c.id)).toEqual(['top', 'answer']);
    expect(out[0]).toMatchObject({ children: ['answer'], widths: [2] });
  });
});
