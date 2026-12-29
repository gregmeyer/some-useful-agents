---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

After a refresh, `sua-show` returns the facts it changed as data, with rewordings told apart from real changes.

- `structuredContent.refresh` (and `changes_since_refresh` in a handoff packet) lists each fact about the person or their company that is `new`, `changed` or only `reworded`, with its old and new values and its pages, plus the other companies the refresh added.
- A fact written again in other words, with the same numbers, dates and names, is `reworded`, so a client can update a record only for real changes.
- New in core: `factChangesSince`, `onlyReworded` (ADR-0127).
