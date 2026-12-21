---
"@some-useful-agents/core": patch
"@some-useful-agents/cli": patch
"@some-useful-agents/dashboard": patch
"@some-useful-agents/mcp-server": patch
"@some-useful-agents/temporal-provider": patch
---

An answer stops when it has nothing, instead of running on empty.

A find step that finds nothing new gets one wider try (no site or publisher limits, broader words) before it stops with Move on first. A check step with nothing to write from no longer goes on to the write-up by itself: it stops and says the find came back short, rather than ending with "nothing to answer from yet".
