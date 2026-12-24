import { describe, it, expect } from 'vitest';
import { claudeCodeAddArgs, desktopConfigPath, extensionWithName, mergeDesktopConfig, shellLine, stableNode, stdioEntry } from './mcp-connect.js';

describe('sua mcp connect', () => {
  const entry = stdioEntry({ node: '/opt/node/bin/node', cli: '/opt/sua/dist/index.js', dataDir: '/Users/me/my agents/data', dashboardUrl: 'http://127.0.0.1:3000' });

  it('the entry starts this Node and this CLI by full path, on the data folder', () => {
    expect(entry).toEqual({ command: '/opt/node/bin/node', args: ['/opt/sua/dist/index.js', 'mcp', 'stdio', '--data-dir', '/Users/me/my agents/data', '--dashboard-url', 'http://127.0.0.1:3000'] });
  });

  it('knows where Claude Desktop keeps its config', () => {
    expect(desktopConfigPath('darwin', '/Users/me')).toBe('/Users/me/Library/Application Support/Claude/claude_desktop_config.json');
    expect(desktopConfigPath('linux', '/home/me', { XDG_CONFIG_HOME: '/home/me/.cfg' })).toBe('/home/me/.cfg/Claude/claude_desktop_config.json');
    expect(desktopConfigPath('linux', '/home/me')).toBe('/home/me/.config/Claude/claude_desktop_config.json');
  });

  it('adds sua to a config and keeps everything else as it was', () => {
    const before = JSON.stringify({ theme: 'dark', mcpServers: { other: { command: 'x', args: [] } } });
    const out = mergeDesktopConfig(before, 'sua', entry);
    if ('error' in out) throw new Error(out.error);
    expect(out).toMatchObject({ same: false, replaced: false });
    expect(JSON.parse(out.text)).toEqual({ theme: 'dark', mcpServers: { other: { command: 'x', args: [] }, sua: entry } });
  });

  it('makes a config where there is none, says when the entry is already there, and when it replaces another', () => {
    const made = mergeDesktopConfig(undefined, 'sua', entry);
    if ('error' in made) throw new Error(made.error);
    expect(JSON.parse(made.text)).toEqual({ mcpServers: { sua: entry } });
    expect(mergeDesktopConfig(made.text, 'sua', entry)).toMatchObject({ same: true, replaced: false });
    expect(mergeDesktopConfig(JSON.stringify({ mcpServers: { sua: { command: 'sua', args: ['mcp', 'stdio'] } } }), 'sua', entry)).toMatchObject({ same: false, replaced: true });
  });

  it('refuses a config it cannot safely change', () => {
    expect(mergeDesktopConfig('{ not json', 'sua', entry)).toEqual({ error: "it isn't valid JSON" });
    expect(mergeDesktopConfig('[]', 'sua', entry)).toEqual({ error: "it isn't a JSON object" });
    expect(mergeDesktopConfig('{"mcpServers": []}', 'sua', entry)).toEqual({ error: 'its "mcpServers" isn\'t an object' });
  });

  it('gives Claude Code the same server for every project, and shows the line quoted', () => {
    const args = claudeCodeAddArgs('sua', entry);
    expect(args.slice(0, 6)).toEqual(['mcp', 'add', '--scope', 'user', 'sua', '--']);
    expect(shellLine('claude', args)).toContain("--data-dir '/Users/me/my agents/data'");
  });

  it("starts sua with the stable `node` on PATH when it is this one, not a path with a version in it", () => {
    const real = (p: string) => { if (p === '/opt/homebrew/bin/node' || p === '/opt/homebrew/Cellar/node/25.9.0/bin/node') return '/opt/homebrew/Cellar/node/25.9.0/bin/node'; if (p === '/usr/bin/node') return '/usr/bin/node'; throw new Error('none'); };
    expect(stableNode('/opt/homebrew/Cellar/node/25.9.0/bin/node', '/usr/bin:/opt/homebrew/bin', real)).toBe('/opt/homebrew/bin/node');
    expect(stableNode('/opt/homebrew/Cellar/node/25.9.0/bin/node', '/usr/bin', real)).toBe('/opt/homebrew/Cellar/node/25.9.0/bin/node');
  });

  it('sees a Claude Desktop extension installed under the same name, on or off, since Desktop then refuses the entry', () => {
    const installed = JSON.stringify({ extensions: { 'local.mcpb.someone.orbit': { id: 'x' }, 'local.mcpb.some-useful-agents-contributors.sua': { id: 'y' } } });
    expect(extensionWithName(installed, 'sua')).toBe('local.mcpb.some-useful-agents-contributors.sua');
    expect(extensionWithName(installed, 'some-useful-agents')).toBeUndefined();
    expect(extensionWithName(undefined, 'sua')).toBeUndefined();
    expect(extensionWithName('{ not json', 'sua')).toBeUndefined();
  });
});
