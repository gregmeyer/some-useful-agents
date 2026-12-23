import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { Client } from '@modelcontextprotocol/client';
import * as core from '@some-useful-agents/core';
import { createAppServer } from './stdio.js';
// @ts-expect-error: a plain .mjs build helper, no types.
import { MANIFEST_TOOLS, mcpbManifest, privacyProblems } from '../scripts/mcpb-manifest.mjs';

const UI = { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } };
const src = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf-8');

describe("sua's MCP Bundle for Claude Desktop (ADR-0114)", () => {
  it('lists exactly the tools Claude sees, never the one only the card calls', async () => {
    const db = new DatabaseSync(':memory:');
    const [a, b] = InMemoryTransport.createLinkedPair();
    await createAppServer({ notebooks: core.NotebookStore.fromHandle(db), inbox: core.InboxStore.fromHandle(db), batches: core.McpBatchStore.fromHandle(db), requests: new core.NotebookRequestStore(db) }).connect(a);
    const c = new Client({ name: 't', version: '0' }, { capabilities: UI });
    await c.connect(b);
    const forClaude = (await c.listTools()).tools
      .filter((t) => !((t._meta as { ui?: { visibility?: string[] } } | undefined)?.ui?.visibility?.every((v) => v === 'app')))
      .map((t) => t.name).sort();
    await c.close();
    expect((MANIFEST_TOOLS as Array<{ name: string }>).map((t) => t.name).sort()).toEqual(forClaude);
    expect(forClaude).not.toContain('sua-app-apply');
  });

  it('carries no data: it asks for the data folder when installed and hands it to the server', () => {
    const m = mcpbManifest('1.2.3');
    expect(m).toMatchObject({ manifest_version: '0.3', name: 'sua', version: '1.2.3', server: { type: 'node', entry_point: 'server/index.js' } });
    expect(m.server.mcp_config.args).toEqual(['${__dirname}/server/index.js', '--data-dir', '${user_config.data_dir}']);
    expect(m.user_config.data_dir).toMatchObject({ type: 'directory', required: true });
    expect(m.compatibility.runtimes.node).toBe('>=22.5.0');
    expect(JSON.stringify(m)).not.toMatch(/\/Users\/|\/home\/|@[a-z0-9-]+\.[a-z]{2,}/i);
  });

  it('refuses to ship a database, a token, sua\'s config or anything naming this computer', () => {
    const clean = [{ path: 'server/index.js', content: 'export {}' }, { path: 'assets/card.html', content: '<!doctype html>' }, { path: 'manifest.json', content: '{}' }];
    expect(privacyProblems(clean, { home: '/Users/someone', user: 'someone' })).toEqual([]);
    const bad = [
      { path: 'data/runs.db', content: '' }, { path: 'runs.db-wal', content: '' }, { path: '.sua/mcp-token', content: 'x' },
      { path: 'sua.config.json', content: '{}' }, { path: '.env', content: '' },
      { path: 'server/index.js', content: 'const p = "/Users/someone/repo/data";' },
      { path: 'manifest.json', content: '{"author":"pat@example.test"}' },
    ];
    const out = privacyProblems(bad, { home: '/Users/someone', user: 'someone', secrets: ['pat@example.test'] });
    expect(out.map((p: string) => p.split(':')[0])).toEqual(['data/runs.db', 'runs.db-wal', '.sua/mcp-token', 'sua.config.json', '.env', 'server/index.js', 'server/index.js', 'manifest.json']);
  });

  it("the bundle's slim core gives the app every value it imports from core", () => {
    const lite = src('../mcpb/core-lite.mjs');
    const exported = new Set([...lite.matchAll(/export \{([^}]*)\}/g)].flatMap((m) => m[1]!.split(',').map((x) => x.trim()).filter(Boolean)));
    for (const f of ['./app-tools.ts', './app-changes.ts', './app-ask.ts', './stdio.ts']) {
      for (const m of src(f).matchAll(/import \{([^}]*)\} from '@some-useful-agents\/core'/g)) {
        for (const name of m[1]!.split(',').map((x) => x.trim()).filter((x) => x && !x.startsWith('type '))) expect(exported, `${name} (imported in ${f})`).toContain(name);
      }
    }
  });
});
