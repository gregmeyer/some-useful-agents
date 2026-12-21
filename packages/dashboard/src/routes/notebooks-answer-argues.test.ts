/**
 * The answer page shows an answer's argument: the case against what it
 * concludes among what it rests on (linked to its sources), and what would
 * change it and what to test next among what's still open.
 */
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { S, makeApp, COOKIE, PORT } from './notebooks.test-kit.js';

describe('an answer that argues, on its page', () => {
  it('shows the case against with its source, what would change it, and what to test next', async () => {
    const app = await makeApp();
    const { NotebookStore } = await import('@some-useful-agents/core');
    const store = NotebookStore.fromHandle(S.runStore.databaseHandle());
    const nb = store.create({ title: 'Position the rebrand' });
    const src = store.addEntry(nb.id, { kind: 'evidence', title: 'Jellyfish: agent concurrency', body: '"84% peak at one or two"', by: 'agent:notebook-finder', source: 'https://jellyfish.example/concurrency' });
    store.setSteps(nb.id, [{ title: 'Write the answer', kind: 'write', shape: 'answer', status: 'done' }]);
    store.setAnswer(nb.id, {
      question: 'Why now?', by: 'agent:notebook-writer', text: 'Lead with attention.', confidence: 'medium', basis: 'One survey.', at: new Date().toISOString(),
      findings: [{ text: 'Review is the work now.', from: [src.id], kind: 'interpretation' }], open: ['Who buys?'],
      against: { text: 'Most users peak at one or two agents.', from: [src.id] },
      wouldChange: 'If buyers pick on cost, lead with spend instead.',
      testNext: ['Two landing pages, one per line.'],
    });
    const page = (await request(app).get(`/notebooks/${nb.id}`).set('Host', `127.0.0.1:${PORT}`).set('Cookie', COOKIE)).text;
    const { notebookWidgetData } = await import('../lib/notebook-widgets.js');
    const data = notebookWidgetData(store.get(nb.id)!, store.entries(nb.id, 100), store);
    expect(data.notebook.findings.at(-1)).toMatchObject({ text: 'The case against: Most users peak at one or two agents.', refs: [expect.anything()] });
    // After what to weigh about its sources (one publisher here), then where they disagree: what would change it, what to test, what's open.
    expect(data.notebook.openQuestions.map((q) => q.text)).toEqual(['It rests on one publisher (jellyfish.example); no second source confirms what it says.', 'What would change it: If buyers pick on cost, lead with spend instead.', 'Test next: Two landing pages, one per line.', 'Who buys?']);
    expect(page).toContain('Position the rebrand');
  });
});
