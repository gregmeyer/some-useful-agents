import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RunStore, NotebookStore } from '@some-useful-agents/core';
import { tldrCardOnlyRepeats } from './notebook-tldr.js';
import { notebookWidgetMessages } from '../lib/notebook-widgets.js';

let dir: string | undefined; let runs: RunStore | undefined;
afterEach(() => { try { runs?.close(); } catch { /* */ } if (dir) rmSync(dir, { recursive: true, force: true }); dir = undefined; });
const store = () => { dir = mkdtempSync(join(tmpdir(), 'sua-small-')); runs = new RunStore(join(dir, 'runs.db')); return NotebookStore.fromHandle(runs.databaseHandle()); };

describe('an answer\'s TL;DR card that only repeats it (ADR-0112)', () => {
  it('set to Always, with no poster, photo, chart or who: drawn small beside the answer, not as a second copy', () => {
    const s = store();
    const nb = s.create({ title: 'Does it read well?', statement: 'How a.example reads' });
    s.setLayout(nb.id, { preset: 'answer' } as never, 'picked');
    s.setAnswer(nb.id, { question: 'q', by: 'w', text: 'It reads well. Say what the button costs.', confidence: 'medium', findings: [{ text: 'The headline works.', from: [] }], open: [], at: new Date().toISOString() });
    s.setTldrCard(nb.id, 'always');
    const now = s.get(nb.id)!;
    expect(tldrCardOnlyRepeats(now, [])).toBe(true);
    const msgs = JSON.stringify(notebookWidgetMessages(now, [], undefined, { tldrCard: true, tldrSmall: true }));
    expect(msgs).toContain('"small":true');
    expect(msgs).toContain("The TL;DR picture, as it's shared");
    // On Auto it isn't shown at all (ADR-0093); with no answer, or Never, nothing to shrink.
    s.setTldrCard(nb.id, 'auto');
    expect(tldrCardOnlyRepeats(s.get(nb.id)!, [])).toBe(false);
  });
});
