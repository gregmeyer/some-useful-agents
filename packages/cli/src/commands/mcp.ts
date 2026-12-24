import { Command } from 'commander';
import chalk from 'chalk';
import {
  ensureMcpToken,
  getMcpTokenPath,
  readMcpToken,
  rotateMcpToken,
} from '@some-useful-agents/core';
import { loadConfig, getAgentDirs, getDataRoot, getDbPath, getSecretsPath, resolveProvider, getDashboardBaseUrl } from '../config.js';
import { createProvider } from '../provider-factory.js';
import * as ui from '../ui.js';

export const mcpCommand = new Command('mcp')
  .description('MCP server management');

mcpCommand
  .command('start')
  .description('Start the MCP server')
  .option('-p, --port <port>', 'Port to listen on')
  .option(
    '--host <host>',
    'Bind host (default 127.0.0.1; set 0.0.0.0 only if you genuinely need LAN exposure)',
  )
  .option(
    '--provider <kind>',
    'Run backend: "local" (default) or "temporal". Overrides config/SUA_PROVIDER. ' +
      'Temporal requires the server (docker compose up -d) and a worker (sua worker start).',
  )
  .action(async (options) => {
    const config = loadConfig();
    const port = options.port ? parseInt(options.port, 10) : config.mcpPort;
    const host: string = options.host ?? '127.0.0.1';
    const dirs = getAgentDirs(config);
    const dbPath = getDbPath(config);
    const tokenPath = getMcpTokenPath();
    const { token } = ensureMcpToken(tokenPath);
    const providerKind = resolveProvider(config, options.provider);

    // Build the run provider up front so an unreachable Temporal server fails
    // before we advertise the MCP endpoint.
    let provider;
    try {
      provider = await createProvider(config, { providerOverride: options.provider });
    } catch (err) {
      const msg = (err as Error).message;
      ui.fail(`Could not start the ${providerKind} provider: ${msg}`);
      if (providerKind === 'temporal' && /ECONNREFUSED|connection refused/i.test(msg)) {
        console.error(ui.dim(`\nIs Temporal running? Start it with: ${ui.cmd('docker compose up -d')}`));
        console.error(ui.dim(`Then start a worker in another terminal: ${ui.cmd('sua worker start')}`));
      }
      process.exit(1);
    }

    // Dynamic import to avoid loading MCP deps when not needed
    const { startMcpServer } = await import('@some-useful-agents/mcp-server');

    ui.banner('Starting MCP server', [
      `Host:     ${host}`,
      `Port:     ${port}`,
      `Provider: ${providerKind}${providerKind === 'temporal' ? ' (needs `sua worker start`)' : ''}`,
      `Agents:   ${dirs.all.join(', ')}`,
      `DB:       ${dbPath}`,
      `Token:    ${tokenPath}`,
    ]);

    if (host !== '127.0.0.1' && host !== '::1' && host !== 'localhost') {
      ui.warn(
        `MCP is binding to ${host}. The bearer token is your only defense ` +
          `against remote callers. Keep ${tokenPath} secret.`,
      );
      console.log('');
    }

    ui.section('Add this to your MCP client config (Claude Desktop, etc.)');
    const snippet = {
      mcpServers: {
        'some-useful-agents': {
          url: `http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}/mcp`,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      },
    };
    console.log(chalk.cyan(JSON.stringify(snippet, null, 2)));
    console.log('');

    await startMcpServer({
      port,
      host,
      // MCP sees runnable + catalog; the `mcp: true` filter in tools.ts
      // decides which agents are actually callable from MCP clients.
      agentDirs: dirs.all,
      dbPath,
      secretsPath: getSecretsPath(config),
      tokenPath,
      provider,
      dashboardUrl: getDashboardBaseUrl(config),
    });
  });

mcpCommand
  .command('stdio')
  .description("Serve sua's MCP App tools (find and show answers and the inbox) over stdio, for a client that starts it (Claude Desktop). Prints nothing but the protocol.")
  .option('--data-dir <path>', "sua's data folder, as an absolute path or starting with ~ (the one holding runs.db). Default: SUA_DATA_DIR.")
  .option('--dashboard-url <url>', 'Where the dashboard is, for "Open in sua" links (default http://127.0.0.1:3000).')
  .action(async (options: { dataDir?: string; dashboardUrl?: string }) => {
    const { resolveDataDir, startStdioServer, stdioDataDirProblem } = await import('@some-useful-agents/mcp-server');
    const dataDir = resolveDataDir(options.dataDir ?? process.env.SUA_DATA_DIR);
    const problem = stdioDataDirProblem(dataDir);
    if (problem) {
      // stderr only: stdout belongs to the protocol.
      console.error(problem);
      process.exit(1);
    }
    startStdioServer({ dataDir: dataDir!, ...(options.dashboardUrl ? { dashboardUrl: options.dashboardUrl } : {}) });
  });

mcpCommand
  .command('connect')
  .description("Put sua in Claude: adds sua's answers and inbox tools to Claude Desktop and Claude Code, started with this Node and this sua by full path. Then ask Claude \"ask sua …\".")
  .option('--client <which>', 'desktop, code, or both (default: both, each only if found)', 'both')
  .option('--name <name>', 'What to call the server in Claude', 'sua')
  .option('--print', "Change nothing: print the config entry and the command instead")
  .action(async (options: { client: string; name: string; print?: boolean }) => {
    const { existsSync, readFileSync, writeFileSync, copyFileSync, mkdirSync, realpathSync } = await import('node:fs');
    const { dirname, join } = await import('node:path');
    const { homedir } = await import('node:os');
    const { spawnSync } = await import('node:child_process');
    const { stdioDataDirProblem } = await import('@some-useful-agents/mcp-server');
    const { NotebookRequestStore } = await import('@some-useful-agents/core');
    const { CLASH_NAME, claudeCodeAddArgs, desktopConfigPath, extensionWithName, mergeDesktopConfig, shellLine, stableNode, stdioEntry } = await import('../mcp-connect.js');
    if (!['desktop', 'code', 'both'].includes(options.client)) { ui.fail(`--client is desktop, code or both, not "${options.client}".`); process.exit(1); }
    const config = loadConfig();
    const dataDir = getDataRoot(config);
    const problem = stdioDataDirProblem(dataDir);
    if (problem) {
      ui.fail(`${problem} Run this from your sua folder (the one \`sua init\` made), after \`sua init\`.`);
      process.exit(1);
    }
    const entry = stdioEntry({ node: stableNode(process.execPath, process.env.PATH), cli: realpathSync(process.argv[1]!), dataDir, dashboardUrl: getDashboardBaseUrl(config) });
    const done: string[] = [];

    if (options.print) {
      ui.section('Claude Desktop (claude_desktop_config.json)');
      console.log(JSON.stringify({ mcpServers: { [options.name]: entry } }, null, 2));
      ui.section('Claude Code');
      console.log(shellLine('claude', claudeCodeAddArgs(options.name, entry)));
      return;
    }

    if (options.client !== 'code') {
      const path = desktopConfigPath(process.platform, homedir(), process.env);
      if (!existsSync(dirname(path))) {
        (options.client === 'desktop' ? ui.fail : ui.info)(`Claude Desktop isn't installed here (no ${dirname(path)}).`);
        if (options.client === 'desktop') process.exit(1);
      } else {
        const current = existsSync(path) ? readFileSync(path, 'utf8') : undefined;
        // An extension installed under this name (even turned off) makes Desktop refuse a config entry with it: use another.
        const installs = join(dirname(path), 'extensions-installations.json');
        const clash = extensionWithName(existsSync(installs) ? readFileSync(installs, 'utf8') : undefined, options.name);
        const desktopName = clash ? (options.name === CLASH_NAME ? `${CLASH_NAME}-local` : CLASH_NAME) : options.name;
        if (clash) ui.info(`Claude Desktop has an extension called "${options.name}" installed (${clash}), and refuses a second server by that name, so this one is called "${desktopName}". Turn the extension off in Settings → Extensions so its tools don't show twice.`);
        const merged = mergeDesktopConfig(current, desktopName, entry);
        if ('error' in merged) {
          ui.fail(`Left ${path} alone: ${merged.error}. Add this to it by hand:`);
          console.log(JSON.stringify({ mcpServers: { [desktopName]: entry } }, null, 2));
          process.exit(1);
        }
        if (merged.same) ui.ok(`Claude Desktop already has "${desktopName}".`);
        else {
          if (current !== undefined) {
            const backup = `${path}.bak-${new Date().toISOString().replace(/[:.]/g, '-')}`;
            copyFileSync(path, backup);
            ui.info(`Kept the old config at ${backup}.`);
          } else mkdirSync(dirname(path), { recursive: true });
          writeFileSync(path, merged.text);
          ui.ok(`${merged.replaced ? 'Updated' : 'Added'} "${desktopName}" in Claude Desktop. Quit and reopen Claude Desktop to load it.`);
        }
        done.push('Claude Desktop');
      }
    }

    if (options.client !== 'desktop') {
      const found = spawnSync('claude', ['--version'], { encoding: 'utf8' });
      if (found.error || found.status !== 0) {
        (options.client === 'code' ? ui.fail : ui.info)("Claude Code isn't on your PATH (no `claude`).");
        if (options.client === 'code') process.exit(1);
      } else {
        // Its entry replaced, so a moved folder or a new Node takes effect; no entry yet is fine.
        spawnSync('claude', ['mcp', 'remove', '--scope', 'user', options.name], { encoding: 'utf8' });
        const added = spawnSync('claude', claudeCodeAddArgs(options.name, entry), { encoding: 'utf8' });
        if (added.status === 0) { ui.ok(`Added "${options.name}" to Claude Code, for every project. New sessions have it.`); done.push('Claude Code'); }
        else {
          ui.fail(`Claude Code didn't take it${added.stderr?.trim() ? `: ${added.stderr.trim().split('\n')[0]}` : ''}. Run it yourself:`);
          console.log(shellLine('claude', claudeCodeAddArgs(options.name, entry)));
        }
      }
    }

    if (!done.length) { ui.warn('Nothing was changed. `sua mcp connect --print` shows what to add by hand.'); process.exit(1); }
    // An answer asked from Claude is researched by the dashboard: say now if it isn't running.
    let watched = false;
    try { const store = new NotebookRequestStore(getDbPath(config)); try { watched = store.watched(); } finally { store.close(); } } catch { /* an older database: no heartbeat yet */ }
    if (!watched) ui.warn('sua isn\'t running, so a question asked from Claude would wait. Start it: `sua dashboard start` (or `sua daemon start`).');
    ui.section('Try it');
    console.log(`In ${done.join(' or ')}: ${chalk.cyan('"Ask sua: what do people say about <something you care about>?"')}`);
    console.log('Claude starts the answer, says what sua has found as it goes, and gives you the answer when it\'s written.');
  });

mcpCommand
  .command('rotate-token')
  .description('Generate a new MCP bearer token (existing clients will need to be updated)')
  .action(() => {
    const tokenPath = getMcpTokenPath();
    const existing = readMcpToken(tokenPath);
    const action = existing ? 'Rotated' : 'Created';
    const newToken = rotateMcpToken(tokenPath);
    ui.ok(`${action} bearer token at ${tokenPath} (mode 0600).`);
    ui.section('New bearer token');
    console.log(chalk.cyan(newToken));
    console.log('');
    ui.warn(
      'Update your MCP client configs (Claude Desktop, etc.) with the new token. ' +
        'Restart any running `sua mcp start` to pick it up.',
    );
  });

mcpCommand
  .command('token')
  .description('Print the current MCP bearer token')
  .action(() => {
    const tokenPath = getMcpTokenPath();
    const existing = readMcpToken(tokenPath);
    if (!existing) {
      ui.fail(`No MCP token at ${tokenPath}. Run \`sua init\` or \`sua mcp rotate-token\`.`);
      process.exit(1);
    }
    console.log(existing);
  });
