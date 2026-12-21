/**
 * A question in parts (ADR-0106): the drafter splits a question that needs
 * different places to look into two or three parts; they're kept with the
 * answer, every step is told to look into each and say which part a source
 * answers, the writer covers each before concluding, and the page lists them.
 */
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { S, makeApp, COOKIE, PORT } from './notebooks.test-kit.js';

describe('a question in parts', () => {
  it('drafted in parts: kept, briefed to every step, given to the writer, listed on the page', async () => {
    const app = await makeApp({ straightThrough: false });
    const { getContext } = await import('../context.js');
    const { startAskedNotebook } = await import('../lib/notebook-request.js');
    const { notebookBrief } = await import('../lib/notebook-pipeline.js');
    const { writerInputs } = await import('../lib/notebook-write.js');
    const { NotebookStore } = await import('@some-useful-agents/core');
    const ctx = getContext(app.locals);
    const was = ctx.notebookDrafterRun;
    ctx.notebookDrafterRun = async () => `<draft>${JSON.stringify({
      title: 'Position the rebrand', statement: 'Why and why now.', params: [], criteria: ['A lead line is recommended'], fields: [], checks: [], stages: [], pipeline: [],
      steps: [{ title: 'Find sources for each part', kind: 'find', target: 6 }, { title: 'Write the answer', kind: 'write', shape: 'answer' }],
      parts: [{ question: 'What does the product do?', where: 'its own site' }, { question: "What's changed in agent adoption?", where: 'independent surveys' }],
    })}</draft>`;
    try {
      const out = await new Promise<{ notebook?: { id: string } } | { error: string }>((res) => startAskedNotebook(ctx, { ask: 'What should lead the rebrand?' }, res));
      const id = (out as { notebook: { id: string } }).notebook.id;
      const nb = NotebookStore.fromHandle(S.runStore.databaseHandle()).get(id)!;
      expect(nb.parts).toEqual([{ id: 'p1', question: 'What does the product do?', where: 'its own site' }, { id: 'p2', question: "What's changed in agent adoption?", where: 'independent surveys' }]);
      expect(notebookBrief(nb)).toContain("It's a question in 2 parts. Look into each on its own, where it says to look, and give each source \"parts\"");
      expect(notebookBrief(nb)).toContain('- p1: What does the product do? (look: its own site)');
      const write = nb.steps!.find((s) => s.kind === 'write')!;
      expect(JSON.parse(writerInputs(nb, [], write).NOTEBOOK).parts).toEqual([{ part: 'p1', question: 'What does the product do?' }, { part: 'p2', question: "What's changed in agent adoption?" }]);
      const page = (await request(app).get(`/notebooks/${id}`).set('Host', `127.0.0.1:${PORT}`).set('Cookie', COOKIE)).text;
      expect(page).toContain('<span class="nb-parts__label">In parts</span>');
      expect(page).toContain('What does the product do? <span class="nb-parts__where">its own site</span>');
    } finally { ctx.notebookDrafterRun = was; }
  });

  it('only for a question to answer, not a briefing on one thing; parts edited on the draft keep where to look when unchanged', async () => {
    const { draftParts, partsFromForm } = await import('../lib/notebook-draft.js');
    const parts = [{ question: 'A?', where: 'here' }, { question: 'B?' }];
    const answer = [{ kind: 'find' }, { kind: 'write', shape: 'answer' }];
    expect(draftParts({ steps: answer, parts }).parts).toHaveLength(2);
    expect(draftParts({ steps: [{ kind: 'find' }, { kind: 'decide' }], parts })).toEqual({});
    expect(draftParts({ steps: answer, parts, about: { name: 'Acme', kind: 'organization' } })).toEqual({});
    const before = [{ id: 'p1', question: 'A?', where: 'here' }, { id: 'p2', question: 'B?' }];
    expect(partsFromForm({ part: ['A?', 'C instead?'] }, before)).toEqual([{ id: 'p1', question: 'A?', where: 'here' }, { id: 'p2', question: 'C instead?' }]);
    expect(partsFromForm({}, before)).toEqual(before);
    expect(partsFromForm({ part: 'A?' }, before)).toEqual([]);
  });
});
