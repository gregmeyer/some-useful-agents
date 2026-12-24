---
"@some-useful-agents/core": patch
"@some-useful-agents/cli": patch
"@some-useful-agents/mcp-server": patch
"@some-useful-agents/temporal-provider": patch
"@some-useful-agents/dashboard": patch
---

A check's second look at pages runs side by side.

When a quote isn't in a page's downloaded text, sua's checker takes a screenshot and looks. It used to look at up to four pages one after another in one model run (40 to 90 seconds of every check try); now each page is its own small run (`notebook-look-one`) and they run at the same time. Nothing about what gets ticked changes.
