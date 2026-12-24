---
"@some-useful-agents/core": patch
"@some-useful-agents/cli": patch
"@some-useful-agents/mcp-server": patch
"@some-useful-agents/temporal-provider": patch
"@some-useful-agents/dashboard": patch
---

First facts reach Claude sooner, and research runs five at a time.

`sua-show` with `wait` now also replies when sua learns its first facts about who or what an answer is on, about a minute before that step ends. `research-fanout` runs five small research runs at once instead of three, so checking five options takes one round, not two.
