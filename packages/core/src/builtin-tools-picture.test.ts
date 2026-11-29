/**
 * picture-from-svg's notes and look: it returns notes on what breaks an
 * artboard's rules, hands a model the picture to look at, and a draft is
 * drawn without being kept. The browser is stubbed (CI has none).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const drawn: Array<Record<string, unknown>> = [];
vi.mock('./web-fetch/browser.js', async (orig) => ({
  ...(await orig<typeof import('./web-fetch/browser.js')>()),
  htmlToPng: vi.fn(async (_html: string, opts: Record<string, unknown>) => {
    drawn.push(opts);
    return { available: true, data: opts.keep === false ? Buffer.alloc(0) : Buffer.from('png'), ...(opts.view ? { view: Buffer.from('jpeg') } : {}) };
  }),
}));
const { getBuiltinTool } = await import('./builtin-tools.js');

const reply = `TITLE: A day at the park
FORM: journey
<svg viewBox="0 0 1600 1000">${[1, 2, 3].map((n) => `<circle cx="${String(n * 300)}" cy="100" r="20"/><text x="${String(n * 300)}" y="108" font-size="24">${String(n)}</text>`).join('')}</svg>`;

describe('picture-from-svg notes and look', () => {
  beforeEach(() => { drawn.length = 0; });

  it('keeps the picture, returns notes (reading FORM from the reply) and attaches the picture for the model', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sua-svg-'));
    try {
      const out = await getBuiltinTool('picture-from-svg')!.execute({ svg: reply }, { runFiles: { runId: 'r1', nodeId: 'render', dir } });
      expect(out).toMatchObject({ title: 'A day at the park', file: 'render-1.png', width: 1600, height: 1000, error: null });
      expect(out.notes).toEqual([expect.stringMatching(/number badges \(1, 2, 3\), but a journey board has no numbers/)]);
      expect(JSON.parse(String(out.result)).notes).toEqual(out.notes);
      expect(out.images).toEqual([{ data: Buffer.from('jpeg').toString('base64'), mimeType: 'image/jpeg' }]);
      expect(drawn[0]).toMatchObject({ keep: true, view: true });
      expect(readdirSync(dir)).toEqual(['render-1.png']);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it('a draft is drawn to look at but not kept, needs no run, and a given form wins over the FORM line', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sua-svg-'));
    try {
      const tool = getBuiltinTool('picture-from-svg')!;
      const out = await tool.execute({ svg: reply, draft: true, form: 'steps' }, { runFiles: { runId: 'r1', nodeId: 'draw', dir } });
      expect(out).toMatchObject({ draft: true, notes: [], error: null });
      expect(out.graphic_path).toBeUndefined();
      expect(out.images).toHaveLength(1);
      expect(drawn[0]).toMatchObject({ keep: false, view: true });
      expect(readdirSync(dir)).toEqual([]);
      expect(await tool.execute({ svg: reply, draft: 'true' }, {})).toMatchObject({ draft: true, error: null });
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
