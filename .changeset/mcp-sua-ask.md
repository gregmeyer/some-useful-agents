---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/dashboard": minor
"@some-useful-agents/temporal-provider": minor
---

Start a new answer from Claude with sua-ask.

Ask Claude to research something in sua and it starts a new answer: sua drafts it, makes it and researches it, through the same queue the dashboard already makes asked-for notebooks from. Claude gets an ID (`rq:…`) and an undo ID at once and can follow it with sua-show to its answer. A question one of your answers already covers starts nothing unless you say so. Asking twice makes one answer. It gets a conversation in sua's inbox, as an ask in sua's bar does, with your question and sua's updates. If sua isn't running, it's saved for when sua opens. Undo cancels it, or stops its research and removes it, unless it's answered or you've added to it. sua-find and sua-show now say whether an unwritten answer is not started, researching or failed (ADR-0115).
