---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

Claude suggests tags for your answers; you apply them on the card, and Undo takes them back.

Over `sua mcp stdio`, in Claude Desktop or claude.ai, ask Claude to tag your answers. `sua-suggest-tags` saves nothing: the card shows each suggested tag with its reason and whether it's new or already in use. Drop any you don't want and press Apply; only Apply saves, as one change with one undo ID, and Undo takes back exactly the tags it added. `sua-add-note` adds your note to an answer the same way, and `sua-undo` undoes either by its ID. A client that can't draw the card never sees the suggestions or Apply. See ADR-0114.

Also fixed: `sua-show` said an older research answer rested on 0 sources, because it counted only evidence; it now counts each page the answer cites (the options it found, too) plus its evidence.
