#!/usr/bin/env node
/**
 * Build sua's MCP App as an MCP Bundle for Claude Desktop (ADR-0114):
 *
 *   npm run build                                   # first: the server's dist
 *   node packages/mcp-server/scripts/build-mcpb.mjs # → packages/mcp-server/dist-mcpb/sua-<version>.mcpb
 *
 * The bundle is the stdio app server as one file (server/index.js), its two
 * pages (assets/), a package.json and the manifest. It carries no data: on
 * install, Claude Desktop asks for the sua data folder and passes it as
 * --data-dir. Before packing, every file is checked for anything personal
 * (a database, a token, sua's config, this computer's home folder or user
 * name); the build fails on any. Needs network once, for esbuild and mcpb.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir, userInfo } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mcpbManifest, privacyProblems } from './mcpb-manifest.mjs';

const ESBUILD = '0.25.12';
const MCPB = '2.1.2';
const here = dirname(fileURLToPath(import.meta.url));
const pkg = resolve(here, '..');
/** Libraries the app never runs (the web reader's), swapped for a stub that says so. */
const NO_WEB = ['playwright', 'playwright-core', 'linkedom', '@mozilla/readability', 'turndown'];

const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });

async function build() {
  const { version } = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf-8'));
  const tools = mkdtempSync(join(tmpdir(), 'sua-mcpb-tools-'));
  const stage = mkdtempSync(join(tmpdir(), 'sua-mcpb-'));
  try {
    writeFileSync(join(tools, 'package.json'), JSON.stringify({ name: 'sua-mcpb-tools', private: true }));
    execFileSync('npm', ['install', '--silent', '--no-audit', '--no-fund', `esbuild@${ESBUILD}`, `@anthropic-ai/mcpb@${MCPB}`], { cwd: tools, stdio: 'inherit' });
    const esbuild = await import(join(tools, 'node_modules', 'esbuild', 'lib', 'main.js'));
    mkdirSync(join(stage, 'server'));
    await esbuild.build({
      entryPoints: [join(pkg, 'mcpb', 'entry.mjs')], bundle: true, platform: 'node', format: 'esm', target: 'node22', minify: true, legalComments: 'none',
      outfile: join(stage, 'server', 'index.js'), absWorkingDir: pkg, logLevel: 'warning',
      alias: { '@some-useful-agents/core': join(pkg, 'mcpb', 'core-lite.mjs'), ...Object.fromEntries(NO_WEB.map((m) => [m, join(pkg, 'mcpb', 'no-web.cjs')])) },
      // Bundled CommonJS (zod's, the SDK's) may call require: give the ES module one.
      banner: { js: "import { createRequire as __suaRequire } from 'node:module'; const require = __suaRequire(import.meta.url);" },
    });
    cpSync(join(pkg, 'assets'), join(stage, 'assets'), { recursive: true });
    writeFileSync(join(stage, 'package.json'), `${JSON.stringify({ name: 'sua-mcp-app', version, private: true, type: 'module', license: 'MIT' }, null, 2)}\n`);
    writeFileSync(join(stage, 'manifest.json'), `${JSON.stringify(mcpbManifest(version), null, 2)}\n`);
    cpSync(resolve(pkg, '..', '..', 'LICENSE'), join(stage, 'LICENSE'));

    // Nothing personal goes out: no data, no token, nothing naming this computer.
    const files = walk(stage).map((p) => ({ path: relative(stage, p), content: readFileSync(p) }));
    const problems = privacyProblems(files, { home: homedir(), user: userInfo().username, secrets: (process.env.SUA_MCPB_SECRETS ?? '').split(',').filter(Boolean) });
    if (problems.length) throw new Error(`The bundle would carry something personal:\n- ${problems.join('\n- ')}`);

    const mcpb = join(tools, 'node_modules', '.bin', 'mcpb');
    execFileSync(mcpb, ['validate', join(stage, 'manifest.json')], { stdio: 'inherit' });
    const outDir = join(pkg, 'dist-mcpb');
    mkdirSync(outDir, { recursive: true });
    const out = join(outDir, `sua-${version}.mcpb`);
    execFileSync(mcpb, ['pack', stage, out], { stdio: 'inherit' });
    console.log(`wrote ${out} (${String(Math.round(statSync(out).size / 1024))} KB): ${files.map((f) => f.path).sort().join(', ')}`);
  } finally {
    rmSync(tools, { recursive: true, force: true });
    rmSync(stage, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await build();
