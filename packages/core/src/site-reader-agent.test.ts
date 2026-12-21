/**
 * The site-reader example agent: Fable reads a page, but code decides which
 * of its notes stay: every quote must be on the page word for word (curly
 * quotes, dashes, spacing and capitals aside), and the run says how many
 * weren't. No model, no browser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { withShellHelpers } from './node-spawner.js';
import { parseAgent } from './agent-yaml.js';

const yaml = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'agents', 'examples', 'site-reader.yaml'), 'utf8');
const hasPython = spawnSync('python3', ['--version']).status === 0;

function check(env: Record<string, string>): Promise<{ ok: boolean; reason: string; read: string }> {
  const node = parseAgent(yaml).nodes.find((n) => n.id === 'check') as { command: string };
  return new Promise((resolve, reject) => {
    const p = spawn('bash', ['-c', node.command], { env: withShellHelpers({ ...process.env, ...env } as Record<string, string>) });
    let out = ''; let err = '';
    p.stdout.on('data', (d) => { out += String(d); });
    p.stderr.on('data', (d) => { err += String(d); });
    p.on('close', (code) => { if (code !== 0) reject(new Error(err)); else resolve(JSON.parse(out.trim().split('\n').at(-1)!) as { ok: boolean; reason: string; read: string }); });
  });
}

const PAGE = 'Agent Vision\nBUILDING SOFTWARE IN MIXED REALITY\nGive your coding agents room to build.\nManage multiple agents working in parallel. Give them direction, answer questions.\nRequest beta access\nDirect the work, not the windows.';
const look = JSON.stringify({ text: PAGE, visible: 'Give your coding agents room to build.', phone_visible: 'Agent Vision', notes: ['Declined a cookie banner (nothing accepted).'] });
const read = (r: Record<string, unknown>) => `<siteread>${JSON.stringify({
  buyer: { who: 'A developer running several coding agents', given: false }, goal: { what: 'Request beta access', given: false },
  five_second: { desktop: { is: 'A headset app for coding agents', for: 'developers', do: 'request beta access', repeat_back: 'Some VR thing for coding agents', matches: false }, phone: { is: '?', for: '?', do: '?', repeat_back: 'Not sure', matches: false } },
  works: [{ quote: 'Direct the work, not the windows.', why: 'A clear promise.' }],
  observations: [
    { quote: 'Building software in mixed reality', section: 'Hero', viewport: 'desktop', job: 'say what it is', verdict: 'works', kind: 'observation', why: 'Says the category.' },
    { quote: 'Manage multiple agents working in parallel', section: 'Hero', viewport: 'desktop', job: 'say who it is for', verdict: 'weak', kind: 'opinion', why: 'Most run one or two.' },
    { quote: 'Agents that never sleep', section: 'Hero', viewport: 'desktop', job: 'x', verdict: 'weak', kind: 'opinion', why: 'Not on the page.' },
  ],
  cta: { quote: 'Request beta access', competing: 1, after: 'Unclear', fits: false, why: 'The beta is not open.' },
  proof: [{ claim: 'Give your coding agents room to build.', proof: 'Ten thousand happy users', would_land: 'A short demo video' }],
  objections: [{ objection: 'Do I need a headset?', answer: null }],
  jargon: [{ quote: 'mixed reality', explained: false }],
  has: { pricing: false, social_proof: false }, couldnt_see: [], ...r,
})}</siteread>`;

describe('site-reader wiring', () => {
  it('looks (outline, words, phone), reads on Fable with its own screenshots, then checks in code', () => {
    const agent = parseAgent(yaml);
    expect(agent.nodes.map((n) => n.id)).toEqual(['look', 'read', 'check']);
    expect(agent.nodes.find((n) => n.id === 'look')).toMatchObject({ tool: 'web-screenshot', toolInputs: { full_page: 'true', outline: 'true', phone: 'true' } });
    expect(agent.nodes.find((n) => n.id === 'read')).toMatchObject({ provider: 'claude', model: 'fable', tools: ['web-screenshot'] });
  });
});

describe.skipIf(!hasPython)('site-reader check', () => {
  it('keeps quotes on the page (capitals and quote marks aside), drops the rest and counts them, and keeps a claim but not its made-up proof', async () => {
    const out = await check({ UPSTREAM_LOOK_OUTPUTS: look, UPSTREAM_READ_RESULT: read({}), URL: 'https://agentvision.example/' });
    expect(out.ok).toBe(true);
    const r = JSON.parse(out.read) as Record<string, any>;
    // "Building software in mixed reality" is upper-cased on the page; it's still the page's words.
    expect(r.observations.map((o: { quote: string }) => o.quote)).toEqual(['Building software in mixed reality', 'Manage multiple agents working in parallel']);
    expect(r.proof).toEqual([{ claim: 'Give your coding agents room to build.', proof: null, would_land: 'A short demo video' }]);
    expect(r.cta.quote).toBe('Request beta access');
    expect(r.quotes).toEqual({ checked: 8, dropped: 2, examples: ['Agents that never sleep'] });
    expect(r.notes).toEqual(['Declined a cookie banner (nothing accepted).']);
    expect(r.url).toBe('https://agentvision.example/');
  });

  it('curly quotes and dashes in a quote still match; nothing left that quotes the page, or no page text, is no read', async () => {
    const curly = await check({ UPSTREAM_LOOK_OUTPUTS: JSON.stringify({ text: 'It’s the work — not the windows.' }), UPSTREAM_READ_RESULT: read({ observations: [{ quote: "It's the work - not the windows.", verdict: 'works' }], works: [], jargon: [], proof: [], cta: {} }) });
    expect(JSON.parse(curly.read).observations).toHaveLength(1);
    expect(await check({ UPSTREAM_LOOK_OUTPUTS: look, UPSTREAM_READ_RESULT: read({ observations: [{ quote: 'Not there at all', verdict: 'weak' }] }) })).toMatchObject({ ok: false, reason: 'The read had no observations left that quote the page.' });
    expect(await check({ UPSTREAM_LOOK_OUTPUTS: '{}', UPSTREAM_READ_RESULT: read({}) })).toMatchObject({ ok: false, reason: 'There was no page text to check the read against.' });
  });
});
