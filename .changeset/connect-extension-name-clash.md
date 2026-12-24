---
"@some-useful-agents/core": patch
"@some-useful-agents/cli": patch
"@some-useful-agents/mcp-server": patch
"@some-useful-agents/temporal-provider": patch
"@some-useful-agents/dashboard": patch
---

`sua mcp connect` works when the sua extension is already installed in Claude Desktop.

Claude Desktop refused the entry with "Node.js server requires a resolvable entry point" when an extension of the same name was installed, even turned off. `connect` now sees that and names its entry `some-useful-agents` instead, and says to turn the extension off.
