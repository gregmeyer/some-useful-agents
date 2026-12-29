/**
 * sua's MCP App over stdio (ADR-0114): the app tools only, on an existing
 * sua data folder, for a client that starts the server itself (Claude
 * Desktop, a .mcpb). No run provider, so nothing here runs an agent itself:
 * sua-ask only queues an answer for the dashboard to make and research
 * (ADR-0115). No token, because only the client that spawned it can talk to it.
 *
 * stdout carries the protocol and nothing else: anything logged goes to
 * stderr. The data folder must be given as an absolute path and must already
 * hold sua's database; this never creates one.
 */
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { homedir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { NotebookStore, InboxStore, McpBatchStore, NotebookRequestStore, perQuestionBudget } from '@some-useful-agents/core';
import { getUiCapability } from '@modelcontextprotocol/ext-apps/server';
import { registerAppTools } from './app-tools.js';
import { APP_INSTRUCTIONS } from './app-ids.js';

export interface StdioServerOptions {
  /** sua's data folder (the one holding runs.db), as an absolute path. */
  dataDir: string;
  /** Where the dashboard is, for "Open in sua" links. */
  dashboardUrl?: string;
}

/** This package's version, for the server's name card. */
export function serverVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf-8')) as { version?: string };
    return pkg.version ?? '0.0.0';
  } catch { return '0.0.0'; }
}

/**
 * The data folder as given, with a leading ~ for the home folder (Claude
 * Desktop passes a typed "~/…" through as it is, and nothing expands it).
 */
export function resolveDataDir(dataDir: string | undefined): string | undefined {
  const d = dataDir?.trim();
  if (!d) return undefined;
  return d === '~' ? homedir() : d.startsWith('~/') ? join(homedir(), d.slice(2)) : d;
}

/** Why a data folder can't be served; undefined when it can. */
export function stdioDataDirProblem(dataDir: string | undefined): string | undefined {
  if (!dataDir?.trim()) return 'Give sua\'s data folder: --data-dir <absolute path> (or SUA_DATA_DIR).';
  if (!isAbsolute(dataDir)) return `The data folder must be an absolute path, not "${dataDir}".`;
  if (!existsSync(join(dataDir, 'runs.db'))) return `No sua database at ${join(dataDir, 'runs.db')}. Point --data-dir at the folder sua uses (its "data" folder).`;
  return undefined;
}

/**
 * One connection's server: the app tools, with Apply. Once the client says
 * what it can do, a client that draws no app pages loses Apply and the
 * suggestions it couldn't apply, so nothing it sees saves on its own.
 */
export function createAppServer(stores: { notebooks: NotebookStore; inbox: InboxStore; batches: McpBatchStore; requests?: NotebookRequestStore; dashboardUrl?: string; questionBudgetUsd?: () => number }): McpServer {
  const s = new McpServer({ name: 'some-useful-agents', version: serverVersion() }, { instructions: APP_INSTRUCTIONS });
  const { apply, suggest, picture, act } = registerAppTools(s, { ...stores, withApply: true });
  s.server.oninitialized = () => {
    if (getUiCapability(s.server.getClientCapabilities())) return;
    apply?.disable();
    suggest?.disable();
    // The card's picture call: a client with no card gets pictures from sua-show (pictures: true).
    picture.disable();
    // Run and Skip are the card's buttons: no card, no tool.
    act?.disable();
  };
  return s;
}

export function startStdioServer(options: StdioServerOptions): { close(): Promise<void> } {
  const problem = stdioDataDirProblem(options.dataDir);
  if (problem) throw new Error(problem);
  // The protocol owns stdout: anything a store or a dependency logs goes to stderr.
  console.log = console.error;
  console.info = console.error;
  const db = new DatabaseSync(join(options.dataDir, 'runs.db'));
  db.exec('PRAGMA busy_timeout = 5000');
  const notebooks = NotebookStore.fromHandle(db);
  const inbox = InboxStore.fromHandle(db);
  const batches = McpBatchStore.fromHandle(db);
  const requests = new NotebookRequestStore(db);
  batches.prune();
  // What one question may spend, as Settings, Usage has it now (read each time: it can change while this runs).
  const questionBudgetUsd = () => {
    try { return perQuestionBudget((JSON.parse(readFileSync(join(options.dataDir, '.sua', 'llm-settings.json'), 'utf8')) as { settings?: { spendLimits?: { perQuestionUsd?: number } } }).settings?.spendLimits); } catch { return perQuestionBudget(undefined); }
  };
  const handle = serveStdio(() => createAppServer({ notebooks, inbox, batches, requests, questionBudgetUsd, ...(options.dashboardUrl ? { dashboardUrl: options.dashboardUrl } : {}) }));
  return {
    async close() {
      await handle.close();
      db.close();
    },
  };
}
