---
"@some-useful-agents/core": patch
"@some-useful-agents/cli": patch
"@some-useful-agents/mcp-server": patch
"@some-useful-agents/temporal-provider": patch
"@some-useful-agents/dashboard": patch
---

Shortlists reach their write-up sooner.

Going straight through to a write-up, a source step that stopped short now goes on by itself instead of waiting for Move on, and a check step tries again only when its last try settled at least half of the checks still open. On a real shortlist those waits were about six of its twelve minutes.

One search of a find step can no longer hold the rest up: each has two minutes (it was five), so the step goes on with what the others found.
