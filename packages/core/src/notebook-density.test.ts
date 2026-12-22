import { describe, it, expect } from 'vitest';
import { settleFolds, defaultGist, openWords, firstWords, fitWords, PAGE_OPEN_WORDS } from './notebook-density.js';
import { lintNotebookDensity, layoutPreset } from './notebook-layout.js';
import type { NotebookAnswerSection } from './notebooks.js';

const long = (n: number, w = 'word') => Array.from({ length: n }, () => w).join(' ');
const table = (key: string, rows: number, cell = 'a short cell'): NotebookAnswerSection => ({ kind: 'table', key, title: key, columns: ['A', 'B'], rows: Array.from({ length: rows }, (_, i) => ({ cells: [`Row ${String(i + 1)} ${cell}`, cell], from: [] })) });
const text = (key: string, body: string, extra: Partial<NotebookAnswerSection> = {}): NotebookAnswerSection => ({ kind: 'text', key, title: key, body, ...extra } as NotebookAnswerSection);

describe('how much of an answer a page shows open (ADR-0110)', () => {
  it('counts what a part shows open: five rows, fourteen words a cell, eighty of prose', () => {
    expect(openWords(table('t', 12, long(30)))).toBe(5 * 2 * 14);
    expect(openWords(text('p', long(200)))).toBe(80);
  });

  it('opens the lead parts and folds the read, then folds whatever is past the budget, top part always open', () => {
    const parts = [
      text('case', long(70), { place: 'case' }),
      table('changes', 3, long(20)),
      text('five', 'The first screen says where, not what.', { place: 'read' }),
      table('big', 12, long(20)),
      table('more', 12, long(20)),
      table('most', 12, long(20)),
    ];
    const out = settleFolds(parts);
    // The case leads; then parts with no place, in order, until two are open; a read's part folds.
    expect(out.map((x) => [x.key, x.fold])).toEqual([['case', false], ['changes', false], ['five', true], ['big', true], ['more', true], ['most', true]]);
    // A part placed to lead gets the budget before earlier parts with no place.
    const late = settleFolds([table('w1', 12, long(20)), table('w2', 12, long(20)), table('w3', 12, long(20)), { ...table('site-changes', 3), title: 'The top changes' }]);
    expect(late.map((x) => [x.key, x.fold])).toEqual([['w1', false], ['w2', true], ['w3', true], ['site-changes', false]]);
    // An old site part is placed by its key: the read folds.
    expect(settleFolds([text('site-buyer', 'A developer.')])[0]).toMatchObject({ place: 'read', fold: true });
    const used = out.filter((x) => !x.fold).reduce((n, x) => n + openWords(x), 0);
    expect(used).toBeLessThanOrEqual(PAGE_OPEN_WORDS);
    // A huge first part still shows (clipped); a part the layout names opens whatever its place.
    expect(settleFolds([text('only', long(2000))])[0]!.fold).toBe(false);
    expect(settleFolds(parts, { open: ['five'] }).find((x) => x.key === 'five')!.fold).toBe(false);
    // Code's own fold stands.
    expect(settleFolds([text('x', 'Hi.', { fold: true })])[0]!.fold).toBe(true);
  });

  it('gives every part a closed line: its own, else its point (never only a count), twelve words at most', () => {
    expect(settleFolds([text('x', 'Body.', { gist: long(30, 'gist') })])[0]!.gist.split(' ')).toHaveLength(12);
    expect(defaultGist(text('p', 'The page says where, not what. Then more.'))).toBe('The page says where, not what.');
    expect(defaultGist(table('t', 4))).toBe('Row 1 a short cell and 3 more');
    expect(firstWords('one two three', 2)).toBe('one two…');
    // A closed line ends at a clause, not mid-quote.
    expect(fitWords('The panel beside the hero was an empty gradient, so the read could not tell whether it loaded', 12)).toBe('The panel beside the hero was an empty gradient');
  });
});

describe('a drawn page that would be a wall of text, checked when it is drawn', () => {
  const ok = (layout: unknown[]) => lintNotebookDensity(layout as never);
  it('passes the ready-made answer page', () => {
    expect(ok(layoutPreset('answer')!.layout.components!)).toEqual([]);
  });

  it('sends back two heroes, all the parts open high up, an uncapped table, a long typed note, two open folds, a part placed twice', () => {
    const errors = ok([
      { id: 'root', component: 'Column', children: ['a', 'b', 'all', 'tbl', 'd1', 'd2', 'x', 'y'] },
      { id: 'a', component: 'Panel', child: 'x', hero: true, title: 'A' },
      { id: 'b', component: 'Panel', child: 'y', hero: true, title: 'B', note: long(50) },
      { id: 'all', component: 'AnswerSections', sections: { path: '/notebook/answerSections' } },
      { id: 'tbl', component: 'Table', rows: { path: '/notebook/rows' } },
      { id: 'd1', component: 'Disclosure', label: 'One', child: 'q', open: true },
      { id: 'd2', component: 'Disclosure', label: 'Two', child: 'q2', open: true },
      { id: 'x', component: 'AnswerSections', sections: { path: '/notebook/answerSections' }, only: ['case'] },
      { id: 'y', component: 'AnswerSections', sections: { path: '/notebook/answerSections' }, only: ['case'] },
    ]).join(' | ');
    for (const said of ['a page has one hero', 'all: the written parts all together', 'tbl: a Table outside a closed Disclosure', 'its "note" is over 40 words', 'at most one Disclosure starts open', 'the part "case" is already placed']) expect(errors).toContain(said);
  });

  it('lets a table sit in a closed fold, or show five rows', () => {
    expect(ok([
      { id: 'root', component: 'Column', children: ['d', 't2'] },
      { id: 'd', component: 'Disclosure', label: 'All rows', child: 't' },
      { id: 't', component: 'Table', rows: { path: '/notebook/rows' } },
      { id: 't2', component: 'Table', rows: { path: '/notebook/rows' }, maxRows: 5 },
    ])).toEqual([]);
  });
});
