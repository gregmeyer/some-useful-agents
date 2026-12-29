---
"@some-useful-agents/core": patch
"@some-useful-agents/cli": patch
"@some-useful-agents/mcp-server": patch
"@some-useful-agents/temporal-provider": patch
"@some-useful-agents/dashboard": patch
---

An update (or a refresh from Claude) also looks again for what the profile missed about their company.

The second look for missing company facts ran only when a first run's find step ended. A refresh searches again by another path, so it skipped that look: a refreshed briefing still listed its company's headquarters as not found without having looked. The update now runs it after its search and before the write-up, and says what it found in "what's new".
