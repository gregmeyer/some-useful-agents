import { Command } from 'commander';
import chalk from 'chalk';
import {
  ensureMcpToken,
  getMcpTokenPath,
  readMcpToken,
  rotateMcpToken,
} from '@some-useful-agents/core';
import { loadConfig, getAgentDirs, getDbPath, getSecretsPath, resolveProvider, getDashboardBaseUrl } from '../config.js';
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
