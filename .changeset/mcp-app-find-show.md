---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

Find and show your answers and inbox from Claude, over HTTP or stdio.

sua's MCP server gains `sua-find` (your answers by words or tag, or the inbox threads waiting on you, each with a stable ID) and `sua-show` (what an answer concluded, how sure and why, its top findings and sources; or what a thread asks and what sua proposes, shown but never run). Words quoted from your notebooks come fenced as data, not instructions. `sua mcp stdio --data-dir <absolute path>` serves just these to a client that starts it, like Claude Desktop, with no token and no way to run agents; it refuses a folder with no sua database. The MCP server also reports its real version now. This is the first part of sua's MCP App: cards Claude draws inline come next.
