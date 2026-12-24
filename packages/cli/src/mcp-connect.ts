/**
 * `sua mcp connect`: put sua in Claude in one command. Getting there by hand
 * meant finding the data folder's absolute path, writing JSON into Claude
 * Desktop's config, and hoping the app's PATH had a new enough `node` and
 * `sua` on it (it often doesn't: apps started from the Dock don't read your
 * shell profile). This writes the entry with this Node and this CLI by full
 * path, so what ran `sua mcp connect` is what Claude starts.
 *
 * Pure parts here (the entry, where the config is, the merge), so they can be
 * tested without touching anyone's real config.
 */
import { realpathSync } from 'node:fs';
import { delimiter, join } from 'node:path';

export interface StdioEntry { command: string; args: string[] }

/** The server entry Claude starts: this Node, this CLI, the data folder, all by absolute path. */
export function stdioEntry(o: { node: string; cli: string; dataDir: string; dashboardUrl?: string }): StdioEntry {
  return { command: o.node, args: [o.cli, 'mcp', 'stdio', '--data-dir', o.dataDir, ...(o.dashboardUrl ? ['--dashboard-url', o.dashboardUrl] : [])] };
}

/** Where Claude Desktop keeps its config on this system. */
export function desktopConfigPath(platform: NodeJS.Platform, home: string, env: Record<string, string | undefined> = {}): string {
  if (platform === 'darwin') return join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
  if (platform === 'win32') return join(env.APPDATA ?? join(home, 'AppData', 'Roaming'), 'Claude', 'claude_desktop_config.json');
  return join(env.XDG_CONFIG_HOME ?? join(home, '.config'), 'Claude', 'claude_desktop_config.json');
}

/**
 * Claude Desktop's config with sua's entry in it: everything else is kept as
 * it was. `same` when the entry is already there as given (nothing to write).
 * An error when the file isn't JSON we can safely change.
 */
export function mergeDesktopConfig(current: string | undefined, name: string, entry: StdioEntry): { text: string; same: boolean; replaced: boolean } | { error: string } {
  let config: Record<string, unknown> = {};
  if (current?.trim()) {
    try { config = JSON.parse(current) as Record<string, unknown>; } catch { return { error: 'it isn\'t valid JSON' }; }
    if (!config || typeof config !== 'object' || Array.isArray(config)) return { error: 'it isn\'t a JSON object' };
  }
  const servers = config.mcpServers ?? {};
  if (typeof servers !== 'object' || Array.isArray(servers)) return { error: 'its "mcpServers" isn\'t an object' };
  const had = (servers as Record<string, unknown>)[name];
  const same = JSON.stringify(had) === JSON.stringify(entry);
  const next = { ...config, mcpServers: { ...(servers as Record<string, unknown>), [name]: entry } };
  return { text: `${JSON.stringify(next, null, 2)}\n`, same, replaced: had !== undefined && !same };
}

/** The `claude mcp add` arguments that give Claude Code the same server, for every project (user scope). */
export function claudeCodeAddArgs(name: string, entry: StdioEntry): string[] {
  return ['mcp', 'add', '--scope', 'user', name, '--', entry.command, ...entry.args];
}

/** A command line to show, quoted where it needs it. */
export function shellLine(command: string, args: readonly string[]): string {
  return [command, ...args].map((a) => (/^[A-Za-z0-9_\-./:=@~]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`)).join(' ');
}

/**
 * The Node to start sua with: the `node` on PATH when it's this very one
 * (a package manager's stable link, like /opt/homebrew/bin/node), since the
 * running binary's own path often carries a version number that the next
 * upgrade removes. Otherwise the running binary.
 */
export function stableNode(execPath: string, path: string | undefined, real: (p: string) => string = realpathSync): string {
  let self: string;
  try { self = real(execPath); } catch { return execPath; }
  for (const dir of (path ?? '').split(delimiter).filter(Boolean)) {
    for (const name of ['node', 'node.exe']) {
      const candidate = join(dir, name);
      try { if (real(candidate) === self) return candidate; } catch { /* not there */ }
    }
  }
  return execPath;
}

/**
 * A Claude Desktop extension already installed under this name (the last
 * part of its id, as in local.mcpb.<author>.sua), turned on or off. Desktop
 * looks a config entry up by name among its extensions and starts it by the
 * extension's rules (its built-in Node, which takes only a command written
 * exactly `node`), so an entry with a full path to Node is refused with
 * "Node.js server requires a resolvable entry point". The id, or undefined.
 */
export function extensionWithName(installations: string | undefined, name: string): string | undefined {
  if (!installations?.trim()) return undefined;
  let parsed: unknown;
  try { parsed = JSON.parse(installations); } catch { return undefined; }
  const extensions = (parsed as { extensions?: unknown } | null)?.extensions;
  if (!extensions || typeof extensions !== 'object') return undefined;
  return Object.keys(extensions).find((id) => id.split('.').pop()?.toLowerCase() === name.toLowerCase());
}

/** The name to use instead when an extension has the one asked for. */
export const CLASH_NAME = 'some-useful-agents';
