---
"@some-useful-agents/core": patch
"@some-useful-agents/cli": patch
"@some-useful-agents/mcp-server": patch
"@some-useful-agents/temporal-provider": patch
"@some-useful-agents/dashboard": patch
---

Reopen (and Star, Summarize) in a conversation's ⋯ menu now shows its result.

The action went through, but the menu stayed open, and an open menu stopped the conversation from refreshing, so a reopened thread still looked closed. Choosing an action from the menu now closes it, and the conversation updates.
