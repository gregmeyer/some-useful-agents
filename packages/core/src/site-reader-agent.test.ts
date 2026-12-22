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
    expect(agent.nodes.find((n) => n.id === 'look')).toMatchObject({ tool: 'web-screenshot', toolInputs: { full_page: 'true', outline: 'true', phone: 'true', linked: '5' } });
    // The pages it links to are read as text beside it, for proof and answers only.
    expect(agent.nodes.find((n) => n.id === 'read')!.prompt).toContain('{{upstream.look.linked_text}}');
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

  it('proof or an answer on a page it links to is kept, saying which; a "found on" names only a page it read; one it couldn\'t read is said', async () => {
    const linked = [
      { url: 'https://agentvision.example/pricing', label: 'Pricing', kind: 'pricing', text: 'Free during the beta. Team plans later.' },
      { url: 'https://agentvision.example/customers', label: 'Customers', kind: 'customers', text: 'Used by 40 teams at Acme.' },
      { url: 'https://agentvision.example/about', label: 'About', kind: 'about', error: 'refused' },
    ];
    const out = await check({ UPSTREAM_LOOK_OUTPUTS: JSON.stringify({ ...JSON.parse(look), linked }), URL: 'https://agentvision.example/', UPSTREAM_READ_RESULT: read({
      proof: [{ claim: 'Give your coding agents room to build.', proof: 'Used by 40 teams at Acme.', would_land: 'Logos' }],
      objections: [{ objection: 'What does it cost?', answer: 'Not on this page. Pricing is a click away: "Free during the beta."' }, { objection: 'Do I need a headset?', answer: 'Made up answer' }],
      has: { pricing: false, social_proof: false, found_on: { pricing: 'https://agentvision.example/pricing', social_proof: 'https://elsewhere.example/' } },
    }) });
    const r = JSON.parse(out.read) as Record<string, any>;
    expect(r.proof[0]).toMatchObject({ proof: 'Used by 40 teams at Acme.', on: 'https://agentvision.example/customers' });
    // Words of its own around a quote: the quote is kept, from the page it's on.
    expect(r.objections).toEqual([{ objection: 'What does it cost?', answer: 'Free during the beta.', on: 'https://agentvision.example/pricing' }, { objection: 'Do I need a headset?', answer: null }]);
    expect(r.has).toEqual({ pricing: false, social_proof: false, found_on: { pricing: 'https://agentvision.example/pricing' } });
    expect(r.linked.map((l: { label: string }) => l.label)).toEqual(['Pricing', 'Customers']);
    expect(r.couldnt_see).toEqual(["Couldn't read the linked page About (refused)."]);
    // An observation still has to be on the page itself, not a linked one.
    const notHere = await check({ UPSTREAM_LOOK_OUTPUTS: JSON.stringify({ ...JSON.parse(look), linked }), UPSTREAM_READ_RESULT: read({ observations: [{ quote: 'Free during the beta.', verdict: 'weak' }] }) });
    expect(notHere.ok).toBe(false);
  });

  it('reads the page from a file when its words and linked pages are too big for the environment', async () => {
    const { mkdtempSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const file = join(mkdtempSync(join(tmpdir(), 'sua-look-')), 'look.outputs.json');
    writeFileSync(file, look);
    const out = await check({ UPSTREAM_LOOK_OUTPUTS_FILE: file, UPSTREAM_READ_RESULT: read({}), URL: 'https://agentvision.example/' });
    expect(out.ok).toBe(true);
  });
});
