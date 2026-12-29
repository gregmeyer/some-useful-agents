import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { McpServer, InMemoryTransport } from '@modelcontextprotocol/server';
import { Client } from '@modelcontextprotocol/client';
import * as core from '@some-useful-agents/core';
import { registerAppTools } from './app-tools.js';
// @ts-expect-error: a plain .mjs fixture script, no types.
import { writeSample } from '../scripts/mcp-sample-data.mjs';

type Text = { content: Array<{ type: string; text: string }>; structuredContent?: Record<string, unknown> };

// A briefing asked with two pages named kept its role as "from what you gave
// it", with no page. sua-show listed the role; the handoff packet left it
// blank and listed it as a gap (ADR-0122).
describe('what sua-show says an answer knows, its handoff packet says too (ADR-0122)', () => {
  let dir: string;
  let db: DatabaseSync;
  let client: Client;
  let notebooks: core.NotebookStore;
  const call = async (args: Record<string, unknown>) => (await client.callTool({ name: 'sua-show', arguments: args })) as unknown as Text;
  const SITE = 'https://www.danareyes.example/about/';
  const LINKEDIN = 'https://www.linkedin.com/in/dana-reyes-example/';

  beforeAll(async () => {
    dir = join(mkdtempSync(join(tmpdir(), 'sua-handoff-')), 'data');
    await writeSample(dir, core);
    db = new DatabaseSync(join(dir, 'runs.db'));
    notebooks = core.NotebookStore.fromHandle(db);
    const server = new McpServer({ name: 'test', version: '0' });
    registerAppTools(server, { notebooks, dashboardUrl: 'http://sua.test:3000/' });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    client = new Client({ name: 't', version: '0' });
    await client.connect(b);
  });
  afterAll(async () => { await client.close(); db.close(); rmSync(join(dir, '..'), { recursive: true, force: true }); });

  it('a role read from a page the question named: shown with that page, and the same in the packet', async () => {
    const nb = notebooks.create({
      title: 'Briefing: Dana Reyes', statement: 'Brief me on Dana Reyes.', asked: `Brief me on Dana Reyes: ${SITE} and ${LINKEDIN}`, params: [], criteria: [],
      given: [
        { key: 'page-you-named-danareyes-example', label: 'the page you named, danareyes.example', state: 'given', optional: true, text: `${SITE}\nAbout me\n\nI'm the founder and CEO of Northwind Ops.`, read: { summary: 'Her own page.', facts: [{ label: 'Current role', value: 'Founder and CEO of Northwind Ops', quote: "I'm the founder and CEO of Northwind Ops." }] } },
        { key: 'page-you-named-linkedin-com', label: 'the page you named, linkedin.com', state: 'given', optional: true, text: `${LINKEDIN}\nDana Reyes\n\nAbout: I run Northwind.`, read: { summary: 'A profile.', facts: [{ label: 'About', value: 'Runs Northwind', quote: 'I run Northwind.' }] } },
      ],
    });
    notebooks.setAbout(nb.id, 'person', { name: 'Dana Reyes', facts: [
      { key: 'role', label: 'Role', value: 'Founder and CEO', quote: 'Current role: Founder and CEO of Northwind Ops', from: 'what you gave it' },
      { key: 'funding', label: 'Backing', value: 'Her studio invested more than 1000000 in it.', quote: 'invested more than $1 million', source: 'https://tradewire.example/northwind' },
      { key: 'recent_news', label: 'Recent news', value: 'Release notes were listed; their contents were not supplied.', from: 'what you gave it' },
    ] });
    notebooks.setBriefing(nb.id, { points: [{ text: 'Ask about Northwind.', why: 'It is her company.', ask: 'How is it going?', from: [] }], questions: [], watch: [], at: '2026-12-28T23:57:09.000Z', by: 'agent:notebook-writer' });

    const shown = await call({ id: `nb:${nb.id}`, full: true });
    const said = shown.content[0]!.text;
    expect(said).toContain(`> Role: Founder and CEO (${SITE})`);
    expect(said).not.toContain('Role: Founder and CEO (no page for it)');
    expect(said).not.toContain('not supplied');
    const facts = shown.structuredContent!.facts as Array<{ label: string; value: string; sources: string[] }>;
    expect(facts.find((f) => f.label === 'Role')).toMatchObject({ value: 'Founder and CEO', sources: [SITE] });

    const packet = (await call({ id: `nb:${nb.id}`, format: 'handoff' })).structuredContent!.packet as core.PersonBriefingPacket;
    expect(packet.role).toEqual({ text: 'Founder and CEO', sources: [SITE] });
    expect(packet.gaps.join(' ')).not.toMatch(/role/i);
    expect(packet.person).toMatchObject({ linkedin: LINKEDIN });
    // A key fact the normal view shows is never missing from the packet.
    for (const f of facts) expect(packet.facts.some((x) => x.text.startsWith(`${f.label}:`))).toBe(true);
  });

  it('a done-when sua can\'t check is said to be the user\'s to tick, apart from what is not met; the packet is not a draft for it', async () => {
    const nb = notebooks.create({ title: 'Briefing: Sam Ortiz', statement: 'Brief me on Sam Ortiz.', params: [], criteria: ['Talking points written', 'Reviewed by me before the meeting'] });
    notebooks.setSteps(nb.id, [{ id: 'w', title: 'Write the talking points', kind: 'write' }]);
    notebooks.updateStep(nb.id, 'w', { status: 'met', tries: 1 });
    notebooks.setAbout(nb.id, 'person', { name: 'Sam Ortiz', facts: [{ key: 'role', label: 'Role', value: 'Founder', source: 'https://harbor.example/about' }] });
    notebooks.setBriefing(nb.id, { points: [{ text: 'Ask about Harbor.', why: 'It is his company.', ask: 'How is it going?', from: [] }], questions: [], watch: [], at: '2026-12-28T23:57:09.000Z', by: 'agent:notebook-writer' });
    const shown = await call({ id: `nb:${nb.id}` });
    const said = shown.content[0]!.text;
    // The same words as its packet: nothing was found for news, so it has a gap.
    expect(said).toMatch(/^Answer nb:\S+: answered with gaps \(1 thing looked for and not found, below\) \(its research is complete; 1 done-when is the user's to tick, below\)\./);
    expect(said).toContain('Looked for, not found:\n> No recent news found.');
    expect(said).not.toContain('a draft');
    expect(said).not.toContain('Not met yet:');
    expect(said).toContain("The user's to tick (sua can't check these itself; they don't hold the answer up):\n> Reviewed by me before the meeting");
    expect(shown.structuredContent).toMatchObject({ review: ['Reviewed by me before the meeting'] });
    expect(shown.structuredContent).not.toHaveProperty('unmet');
    const out = await call({ id: `nb:${nb.id}`, format: 'handoff' });
    const packet = out.structuredContent!.packet as core.PersonBriefingPacket;
    // Both views report the same status.
    expect(packet.status).toBe('answered_with_gaps');
    expect(shown.structuredContent!.status).toBe(packet.status.replace(/_/g, ' '));
    expect(packet.needs_review).toHaveLength(1);
    expect(out.content[0]!.text).toContain("1 done-when is the user's to tick (needs_review): the research is complete without it.");
  });
});
