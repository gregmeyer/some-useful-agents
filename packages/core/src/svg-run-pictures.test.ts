/** Pictures kept with a run, put into a drawing by name (never fetched, never pasted by a model). */
import { describe, it, expect } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { holdRunPictures, RUN_PICTURES_MAX } from './svg-run-pictures.js';
import { cleanSvg } from './svg-clean.js';

const withDir = (fn: (dir: string) => void) => { const dir = mkdtempSync(join(tmpdir(), 'sua-runpic-')); try { fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); } };

describe('holdRunPictures', () => {
  it('a run picture survives cleaning and goes in as its data; the same one twice is read once', () => withDir((dir) => {
    writeFileSync(join(dir, 'web-1.png'), Buffer.from('png-bytes'));
    const svg = '<svg viewBox="0 0 10 10"><image href="run:web-1.png" width="10" height="10"/><image xlink:href=\'run:web-1.png\' width="5" height="5"/><image href="https://evil.example/x.png"/></svg>';
    const held = holdRunPictures(svg, dir);
    if ('error' in held) throw new Error(held.error);
    const clean = cleanSvg(held.svg);
    if ('error' in clean) throw new Error(clean.error);
    const out = held.restore(clean.svg);
    const data = `data:image/png;base64,${Buffer.from('png-bytes').toString('base64')}`;
    expect(out.split(data)).toHaveLength(3);
    // Anything it would fetch is still taken out.
    expect(out).not.toContain('evil.example');
  }));

  it('only this run\'s pictures, by plain name, inside a run', () => withDir((dir) => {
    writeFileSync(join(dir, 'web-1.png'), Buffer.from('x'));
    expect(holdRunPictures('<svg><image href="run:../secret.png"/></svg>', dir)).toEqual({ error: '"run:../secret.png" isn\'t a picture name this run keeps (like web-1.png).' });
    expect(holdRunPictures('<svg><image href="run:web-2.png"/></svg>', dir)).toEqual({ error: 'This run has no picture named web-2.png.' });
    expect(holdRunPictures('<svg><image href="run:web-1.png"/></svg>', undefined)).toEqual({ error: 'A run picture (run:…) can only be used inside a run.' });
    const many = Array.from({ length: RUN_PICTURES_MAX + 1 }, (_, i) => { writeFileSync(join(dir, `p-${String(i)}.png`), 'x'); return `<image href="run:p-${String(i)}.png"/>`; }).join('');
    expect(holdRunPictures(`<svg>${many}</svg>`, dir)).toEqual({ error: `A drawing can use at most ${String(RUN_PICTURES_MAX)} run pictures.` });
    // No run pictures: the drawing as it is.
    const plain = holdRunPictures('<svg><rect/></svg>', undefined);
    expect('error' in plain ? plain : plain.restore('<svg><rect/></svg>')).toBe('<svg><rect/></svg>');
  }));
});
