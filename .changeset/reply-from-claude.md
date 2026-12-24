---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

Reply to an inbox thread from Claude.

New MCP tool `sua-reply`: tell Claude what to say to a thread and sua gets it as your reply, marked as sent from Claude, and answers in the thread. Claude reads the answer back with `sua-show` and `wait`. One undo ID, good until sua has read the reply. sua has to be running; a reply waits up to a day if it isn't.
