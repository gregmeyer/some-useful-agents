---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

Refresh an answer from Claude: `sua-refresh` updates the same answer in place and says what changed.

- "Refresh my briefing on …" had no tool, so Claude started a second answer with `sua-ask`. The new `sua-refresh` takes an answer's ID and queues the same update as **Update it** on its page: the finished steps run again, what it had is kept, and sua says what's new.
- It returns an `rq:` ID to follow with `sua-show … wait`. When it's done, `sua-show` on the answer has a "Changed in the last refresh" block.
- Refused with a reason when the answer is archived, not written yet or being researched. Asking twice is one refresh. It can't be undone from Claude.
- `sua-ask` offers it when an answer already covers the question. New in core: `NotebookRequestInput.refresh`, `refreshKey` (ADR-0123).
