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
  htmlToPng: vi.fn(async (html: string, opts: Record<string, unknown>) => {
    drawn.push({ ...opts, html });
    return { available: true, data: opts.keep === false ? Buffer.alloc(0) : Buffer.from('png'), ...(opts.view ? { view: Buffer.from('jpeg') } : {}) };
  }),
  // A page's screenshot, with where the phrases asked for sit on it.
  screenshotWithBrowser: vi.fn(async (_url: string, opts: { find?: string[] }) => ({
    available: true, png: Buffer.from('shot'), title: 'Rooms', finalUrl: 'https://rooms.example/', status: 200, width: 1280, height: 900, views: [],
    ...(opts.find ? { found: [{ text: opts.find[0], x: 64, y: 546, width: 325, height: 20 }] } : {}),
  })),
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

  it('a screenshot this run took goes into a drawing by name, and says where the phrases asked for sit', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sua-svg-'));
    try {
      const shot = await getBuiltinTool('web-screenshot')!.execute({ url: 'https://rooms.example/', find: ['Manage multiple agents working in parallel', 'not there'] }, { runFiles: { runId: 'r1', nodeId: 'shot', dir } });
      expect(shot).toMatchObject({ file: 'shot-1.png', found: [{ text: 'Manage multiple agents working in parallel', x: 64, y: 546, width: 325, height: 20 }] });
      expect(String(shot.result)).toContain('To put it in a drawing: <image href="run:shot-1.png" …/>');
      const out = await getBuiltinTool('picture-from-svg')!.execute({ svg: '<svg viewBox="0 0 1600 1000"><image href="run:shot-1.png" x="900" y="140" width="644" height="429"/><text x="930" y="420" font-size="26">On the picture</text></svg>' }, { runFiles: { runId: 'r1', nodeId: 'draw', dir } });
      expect(out.error).toBeNull();
      expect(String(drawn.at(-1)!.html)).toContain(`href="data:image/png;base64,${Buffer.from('shot').toString('base64')}"`);
      expect(out.notes).toEqual([expect.stringMatching(/1 piece of text sits straight on a picture \("On the picture"\)/)]);
      const bad = await getBuiltinTool('picture-from-svg')!.execute({ svg: '<svg viewBox="0 0 10 10"><image href="run:other-9.png"/></svg>' }, { runFiles: { runId: 'r1', nodeId: 'draw', dir } });
      expect(bad).toMatchObject({ isError: true, error: 'This run has no picture named other-9.png.' });
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
