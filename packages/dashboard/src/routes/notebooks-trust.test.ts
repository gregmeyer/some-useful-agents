/**
 * What an answer shows can be trusted (Fable's review of a real answer,
 * 2026-12-21): a poster drawn before the answer was rewritten doesn't lead;
 * an answer's options are its sources, not things to pick; the sources it
 * counts and lists, on the page and in the brief, are the ones it cites; the
 * brief doesn't say "found 0".
 */
import { describe, it, expect } from 'vitest';
import type { Notebook, NotebookEntry } from '@some-useful-agents/core';

const at = (min: number) => new Date(Date.UTC(2026, 11, 21, 12, min)).toISOString();
const page = (id: string, url: string): NotebookEntry => ({ id, notebookId: 'nb', kind: 'evidence', title: url, body: '', by: 'agent:notebook-finder', fingerprint: url, createdAt: at(0) } as NotebookEntry);

describe('trusting what an answer shows', () => {
  it('a poster drawn before the answer was last written does not lead; other pictures do', async () => {
    const { freshPictures } = await import('./notebooks.js');
    const nb = { answer: { at: at(30) } } as Pick<Notebook, 'answer'>;
    const old = { at: at(10), agentId: 'answer-poster' }, fresh = { at: at(40), agentId: 'answer-poster' }, art = { at: at(10), agentId: 'artboard-illustrator' };
    expect(freshPictures(nb, [old, art])).toEqual([art]);
    expect(freshPictures(nb, [old, fresh])).toEqual([fresh]);
    expect(freshPictures({} as Pick<Notebook, 'answer'>, [old])).toEqual([old]);
  });

  it("an answer's options are its sources: no picking, ruling out or best price, wherever its page was drawn", async () => {
    const { answersWithSources, asSources } = await import('../lib/notebook-widgets.js');
    expect(answersWithSources({ steps: [{ id: 'w', title: 'Write', kind: 'write', shape: 'answer', status: 'todo', tries: 0 }] })).toBe(true);
    expect(answersWithSources({ steps: [{ id: 'd', title: 'Pick', kind: 'decide', status: 'todo', tries: 0 }] })).toBe(false);
    expect(asSources([{ id: 'g', component: 'OptionGrid', actions: true }, { id: 't', component: 'Text' }])).toEqual([{ id: 'g', component: 'OptionGrid', actions: false, sources: true }, { id: 't', component: 'Text' }]);
  });

  it('counts, and the brief lists, only the pages its answer cites (and the page it named); never "found 0"', async () => {
    const { sourcesCount } = await import('../views/notebooks.js');
    const { briefLinks } = await import('../views/notebook-page-brief.js');
    const { briefColophon } = await import('../views/brief-document.js');
    const { render } = await import('../views/html.js');
    const used = page('e1', 'https://sonar.example/survey'), unused = page('e2', 'https://www.mckinsey.example/state-of-ai');
    const nb = {
      id: 'nb', title: 'Rebrand', statement: 'Why now? See https://www.mckinsey.example/state-of-ai and https://sonar.example/survey', params: [], criteria: [],
      given: [{ key: 'pg', label: 'the page you named, rooms.example', text: 'https://rooms.example/\nRooms', state: 'given', at: at(0) }],
      answer: { question: 'q', text: 'Lead with attention.', confidence: 'medium', findings: [{ text: 'AI-made or assisted code rose.', from: ['e1'] }], open: [], at: at(5), by: 'w' },
    } as unknown as Notebook;
    expect(sourcesCount([used, unused], nb)).toBe(' · 1 source');
    // An answer whose sources are its options (each a page): those it cites count too.
    const opt = { ...page('o1', 'https://jelly.example/concurrency'), kind: 'option' } as NotebookEntry;
    const withOpt = { ...nb, answer: { ...nb.answer!, findings: [{ text: 'A', from: ['e1', 'o1'] }] } } as Notebook;
    expect(sourcesCount([used, unused, opt], withOpt)).toBe(' · 2 sources');
    expect(sourcesCount([used, unused])).toBe(' · 2 sources');
    expect(briefLinks(nb, [used, unused])).toEqual(['https://sonar.example/survey']);
    expect(render(briefColophon({ places: [{ name: 'the web', found: 0 }], note: 'A brief.' }))).not.toContain('Looked in');
    expect(render(briefColophon({ places: [{ name: 'the web', found: 4 }], note: 'A brief.' }))).toContain('Looked in 1 place and found 4');
  });
});
