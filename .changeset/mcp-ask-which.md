---
"@some-useful-agents/core": patch
"@some-useful-agents/cli": patch
"@some-useful-agents/mcp-server": patch
"@some-useful-agents/dashboard": patch
"@some-useful-agents/temporal-provider": patch
---

Claude asks which answer you mean, and the answer card shows its key facts.

Asked about your answers in general ("tell me about my answers"), Claude now lists them once and asks which one you want, offering all of them in the panel, instead of reading out every answer. sua's MCP server says so in its instructions to the client, and sua-find and sua-show say it in their descriptions.

Pressing an answer in the card (or asking Claude to show one) now shows its key facts in the card: a spec sheet of what sua found, such as what a company does, when it was founded, where it's based, its size and stage, and who it competes with. You no longer have to open sua to see them. The panel shows them all.

The Claude Desktop bundle and `sua mcp stdio` accept a data folder that starts with `~`. Desktop passes a typed `~/…` through unexpanded, so the server used to refuse it and exit, and the extension never started.
