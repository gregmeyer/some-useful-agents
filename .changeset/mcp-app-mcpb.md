---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

Install sua's MCP App in Claude Desktop as one file (.mcpb), with none of your data in it.

`node packages/mcp-server/scripts/build-mcpb.mjs` builds `sua-<version>.mcpb`: the stdio app server as one file, its card and panel, and a manifest that asks for your sua data folder when you install it. The build checks every file for a database, a token, sua's config or anything naming your computer, and fails on any. The bundle needs Node.js 22.5 or newer and says so if it gets an older one.
