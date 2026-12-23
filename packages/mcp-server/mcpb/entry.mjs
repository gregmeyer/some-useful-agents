// sua's MCP App as an MCP Bundle (.mcpb), for Claude Desktop (ADR-0114).
// Claude Desktop starts this with the data folder the person picked when
// installing it: `node server/index.js --data-dir <folder>`. It serves only
// the app tools over stdio, on that folder's existing sua database.
import { resolveDataDir, startStdioServer, stdioDataDirProblem } from '../dist/stdio.js';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 5)) {
  console.error(`sua needs Node.js 22.5 or newer for its database (node:sqlite); this is ${process.versions.node}.`);
  process.exit(1);
}
const args = process.argv.slice(2);
const at = args.indexOf('--data-dir');
// A typed "~/…" comes through as it is: it means the home folder.
const dataDir = resolveDataDir(at >= 0 ? args[at + 1] : process.env.SUA_DATA_DIR);
const problem = stdioDataDirProblem(dataDir);
if (problem) {
  // stderr only: stdout belongs to the protocol.
  console.error(problem);
  process.exit(1);
}
startStdioServer({ dataDir });
