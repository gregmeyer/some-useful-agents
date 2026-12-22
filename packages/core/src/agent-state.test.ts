import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, existsSync, statSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stateDirFor, ensureStateDir, removeStateDir, stateDirSize, formatBytes, DEFAULT_STATE_MAX_BYTES } from './agent-state.js';

describe('agent-state', () => {
  let dataRoot: string;
  beforeEach(() => { dataRoot = mkdtempSync(join(tmpdir(), 'sua-state-')); });
  afterEach(() => { rmSync(dataRoot, { recursive: true, force: true }); });

  describe('stateDirFor', () => {
    it('returns <dataRoot>/agent-state/<id>', () => {
      const dir = stateDirFor('hn-digest', dataRoot);
      expect(dir).toBe(join(dataRoot, 'agent-state', 'hn-digest'));
    });

    it('rejects unsafe agent ids (path traversal defense)', () => {
      expect(() => stateDirFor('../escape', dataRoot)).toThrow(/unsafe agent id/);
      expect(() => stateDirFor('a/b', dataRoot)).toThrow(/unsafe agent id/);
      expect(() => stateDirFor('UPPER', dataRoot)).toThrow(/unsafe agent id/);
      expect(() => stateDirFor('', dataRoot)).toThrow(/unsafe agent id/);
    });

    it('does not create the directory', () => {
      const dir = stateDirFor('never-touched', dataRoot);
      expect(existsSync(dir)).toBe(false);
    });
  });

  describe('ensureStateDir', () => {
    it('creates the directory and chmod 0o700', () => {
      const dir = ensureStateDir('my-agent', dataRoot);
      expect(existsSync(dir)).toBe(true);
      // Permission check is best-effort across platforms; only assert when supported.
      if (process.platform !== 'win32') {
        const mode = statSync(dir).mode & 0o777;
        expect(mode).toBe(0o700);
      }
    });

    it('is idempotent — second call doesn\'t throw or wipe contents', () => {
      const dir = ensureStateDir('persist-test', dataRoot);
      writeFileSync(join(dir, 'state.json'), '{"count":1}');
      ensureStateDir('persist-test', dataRoot); // second call
      expect(readFileSync(join(dir, 'state.json'), 'utf-8')).toBe('{"count":1}');
    });

    it('creates parent agent-state/ dir lazily', () => {
      ensureStateDir('first', dataRoot);
      expect(existsSync(join(dataRoot, 'agent-state'))).toBe(true);
      ensureStateDir('second', dataRoot);
      expect(existsSync(join(dataRoot, 'agent-state', 'first'))).toBe(true);
      expect(existsSync(join(dataRoot, 'agent-state', 'second'))).toBe(true);
    });
  });

  describe('removeStateDir', () => {
    it('removes the directory and all contents', () => {
      const dir = ensureStateDir('to-delete', dataRoot);
      writeFileSync(join(dir, 'state.json'), '{}');
      removeStateDir('to-delete', dataRoot);
      expect(existsSync(dir)).toBe(false);
    });

    it('is idempotent — silently no-ops when the dir doesn\'t exist', () => {
      expect(() => removeStateDir('never-created', dataRoot)).not.toThrow();
    });

    it('rejects unsafe ids before touching the filesystem', () => {
      expect(() => removeStateDir('../etc', dataRoot)).toThrow(/unsafe agent id/);
    });
  });

  it('persists state across simulated runs', () => {
    // Run 1: write state
    const dir1 = ensureStateDir('cross-run', dataRoot);
    writeFileSync(join(dir1, 'last-fired.txt'), '2026-01-01');

    // Run 2: read state (same agent, same dataRoot)
    const dir2 = ensureStateDir('cross-run', dataRoot);
    expect(dir1).toBe(dir2);
    expect(readFileSync(join(dir2, 'last-fired.txt'), 'utf-8')).toBe('2026-01-01');
  });
});

describe('STATE_DIR env-var integration via buildNodeEnv', () => {
  let dataRoot: string;
  beforeEach(() => { dataRoot = mkdtempSync(join(tmpdir(), 'sua-state-env-')); });
  afterEach(() => { rmSync(dataRoot, { recursive: true, force: true }); });

  it('sets STATE_DIR in env when deps.dataRoot is configured', async () => {
    const { buildNodeEnv } = await import('./node-env.js');
    const agent = {
      id: 'env-test',
      name: 'env-test',
      status: 'active' as const,
      source: 'local' as const,
      mcp: false,
      version: 1,
      nodes: [{ id: 'main', type: 'shell' as const, command: 'echo hi' }],
    };
    const env = await buildNodeEnv(
      agent,
      agent.nodes[0],
      {},
      {},
      { runStore: { } as never, dataRoot },
    );
    expect(env.STATE_DIR).toBe(stateDirFor('env-test', dataRoot));
    expect(existsSync(env.STATE_DIR)).toBe(true);
  });

  it('omits STATE_DIR when deps.dataRoot is absent', async () => {
    const { buildNodeEnv } = await import('./node-env.js');
    const agent = {
      id: 'no-state',
      name: 'no-state',
      status: 'active' as const,
      source: 'local' as const,
      mcp: false,
      version: 1,
      nodes: [{ id: 'main', type: 'shell' as const, command: 'echo hi' }],
    };
    const env = await buildNodeEnv(
      agent,
      agent.nodes[0],
      {},
      {},
      { runStore: { } as never },
    );
    expect(env.STATE_DIR).toBeUndefined();
  });
});

describe('UPSTREAM_<ID>_RESULT_FILE fat-payload fallback', () => {
  let dataRoot: string;
  beforeEach(() => { dataRoot = mkdtempSync(join(tmpdir(), 'sua-upstream-')); });
  afterEach(() => { rmSync(dataRoot, { recursive: true, force: true }); });

  it('writes a tempfile + sets _FILE env when an upstream value exceeds the inline threshold', async () => {
    const { buildNodeEnv, UPSTREAM_INLINE_THRESHOLD } = await import('./node-env.js');
    const agent = {
      id: 'upstream-test',
      name: 'upstream-test',
      status: 'active' as const,
      source: 'local' as const,
      mcp: false,
      version: 1,
      nodes: [{ id: 'main', type: 'shell' as const, command: 'echo hi' }],
    };
    const fatValue = 'x'.repeat(UPSTREAM_INLINE_THRESHOLD + 5_000);
    const env = await buildNodeEnv(
      agent,
      agent.nodes[0],
      {},
      { 'fetch-jobs-html': fatValue },
      { runStore: { } as never, dataRoot },
      'run-abc',
    );
    expect(env.UPSTREAM_FETCH_JOBS_HTML_RESULT.length).toBeLessThan(fatValue.length);
    expect(env.UPSTREAM_FETCH_JOBS_HTML_RESULT).toContain('truncated');
    expect(env.UPSTREAM_FETCH_JOBS_HTML_RESULT_FILE).toBeTruthy();
    expect(existsSync(env.UPSTREAM_FETCH_JOBS_HTML_RESULT_FILE)).toBe(true);
    const onDisk = readFileSync(env.UPSTREAM_FETCH_JOBS_HTML_RESULT_FILE, 'utf8');
    expect(onDisk).toBe(fatValue);
  });

  it('writes outputs too big for the environment to a file, at _OUTPUTS_FILE, instead of leaving them out', async () => {
    const { buildNodeEnv, UPSTREAM_INLINE_THRESHOLD } = await import('./node-env.js');
    const agent = { id: 'outputs-test', name: 'outputs-test', status: 'active' as const, source: 'local' as const, mcp: false, version: 1, nodes: [{ id: 'main', type: 'shell' as const, command: 'echo hi' }] };
    const look = { text: 'w'.repeat(UPSTREAM_INLINE_THRESHOLD + 1_000), visible: 'Hi' };
    const env = await buildNodeEnv(agent, agent.nodes[0], {}, { look: 'ok' }, { runStore: { } as never, dataRoot }, 'run-out', { look, small: { a: 1 } });
    expect(env.UPSTREAM_LOOK_OUTPUTS).toBeUndefined();
    expect(JSON.parse(readFileSync(env.UPSTREAM_LOOK_OUTPUTS_FILE, 'utf8'))).toEqual(look);
    expect(env.UPSTREAM_SMALL_OUTPUTS).toBe('{"a":1}');
    expect(env.UPSTREAM_SMALL_OUTPUTS_FILE).toBeUndefined();
  });

  it('keeps small upstream values fully inline (no _FILE env, no tempfile)', async () => {
    const { buildNodeEnv } = await import('./node-env.js');
    const agent = {
      id: 'small-upstream',
      name: 'small-upstream',
      status: 'active' as const,
      source: 'local' as const,
      mcp: false,
      version: 1,
      nodes: [{ id: 'main', type: 'shell' as const, command: 'echo hi' }],
    };
    const env = await buildNodeEnv(
      agent,
      agent.nodes[0],
      {},
      { 'tiny-node': 'small-payload' },
      { runStore: { } as never, dataRoot },
      'run-xyz',
    );
    expect(env.UPSTREAM_TINY_NODE_RESULT).toBe('small-payload');
    expect(env.UPSTREAM_TINY_NODE_RESULT_FILE).toBeUndefined();
  });
});

describe('stateDirSize (PR D.1)', () => {
  let dataRoot: string;
  beforeEach(() => { dataRoot = mkdtempSync(join(tmpdir(), 'sua-state-size-')); });
  afterEach(() => { rmSync(dataRoot, { recursive: true, force: true }); });

  it('returns 0 when the dir doesn\'t exist (no pre-check needed at call site)', () => {
    expect(stateDirSize('never-touched', dataRoot)).toBe(0);
  });

  it('returns 0 for an empty dir', () => {
    ensureStateDir('empty', dataRoot);
    expect(stateDirSize('empty', dataRoot)).toBe(0);
  });

  it('sums file sizes', () => {
    const dir = ensureStateDir('with-files', dataRoot);
    writeFileSync(join(dir, 'a.txt'), 'hello'); // 5 bytes
    writeFileSync(join(dir, 'b.txt'), 'world!'); // 6 bytes
    expect(stateDirSize('with-files', dataRoot)).toBe(11);
  });

  it('walks subdirectories recursively', async () => {
    const { mkdirSync } = await import('node:fs');
    const dir = ensureStateDir('nested', dataRoot);
    mkdirSync(join(dir, 'sub'));
    writeFileSync(join(dir, 'top.txt'), 'top'); // 3 bytes
    writeFileSync(join(dir, 'sub', 'nested.txt'), 'nested!'); // 7 bytes
    expect(stateDirSize('nested', dataRoot)).toBe(10);
  });

  it('rejects unsafe agent ids before measuring', () => {
    expect(() => stateDirSize('../escape', dataRoot)).toThrow(/unsafe agent id/);
  });
});

describe('formatBytes', () => {
  it('formats bytes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(800)).toBe('800 B');
    expect(formatBytes(1023)).toBe('1023 B');
  });
  it('formats KB at the boundary', () => {
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(1024 * 100)).toBe('100.0 KB');
  });
  it('formats MB', () => {
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
    expect(formatBytes(1024 * 1024 * 105)).toBe('105.0 MB');
  });
  it('formats GB', () => {
    expect(formatBytes(1024 * 1024 * 1024)).toBe('1.00 GB');
  });
});

describe('DEFAULT_STATE_MAX_BYTES', () => {
  it('is 100 MB', () => {
    expect(DEFAULT_STATE_MAX_BYTES).toBe(100 * 1024 * 1024);
  });
});

describe('resolveStateTemplate', () => {
  // co-located test for the template helper since it's tightly coupled
  // to the agent-state primitive
  it('replaces {{state}} with the dir path', async () => {
    const { resolveStateTemplate } = await import('./node-templates.js');
    expect(resolveStateTemplate('cat {{state}}/log.txt', '/data/agent-state/x'))
      .toBe('cat /data/agent-state/x/log.txt');
  });

  it('replaces with empty string when stateDir is undefined', async () => {
    const { resolveStateTemplate } = await import('./node-templates.js');
    expect(resolveStateTemplate('cat {{state}}/log.txt', undefined))
      .toBe('cat /log.txt');
  });

  it('handles multiple references in one string', async () => {
    const { resolveStateTemplate } = await import('./node-templates.js');
    expect(resolveStateTemplate('{{state}}/a {{state}}/b', '/x'))
      .toBe('/x/a /x/b');
  });

  it('leaves text without {{state}} untouched', async () => {
    const { resolveStateTemplate } = await import('./node-templates.js');
    expect(resolveStateTemplate('no template here', '/x')).toBe('no template here');
  });
});
