---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/dashboard": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
---

An answer reads the page its question names before anything else.

A question that names a site ("rebrand this site https://…") used to be researched by name, which could find another product with the same name, and a site drawn by script was never read. Now sua reads the named page first (in a browser when it needs one) and drafts the plan from what it says. The page goes in as something you gave the answer, which sua reads before any step runs, and every step is told that a namesake elsewhere isn't it. The answer writer is told that a true quote about a different buyer, market or product doesn't support a claim about the subject. This works for questions asked in a conversation and through MCP.

Also fixed: an answer asked for in a conversation now starts its first step by itself once sua has read what it was given. Its greeting came while sua was still reading, so it waited for a Start press.
