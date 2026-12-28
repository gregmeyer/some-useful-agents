---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

Following an answer from Claude: a look with nothing new says "still working", with the time so far and about how long is left.

- `sua-show` with `wait` used to send the whole view again when nothing had changed, so Claude retold it. It now sends a short reply (the step it is on, how long that has run, the time so far, a range for what's left) and a small status card whose clock counts up. The first look, a look without `wait`, `full`, and any look with news still get the whole view, which carries the same times.
- The time left is an estimate from past step runs on this machine. New in core: `NotebookStore.stepRunTimes`, `stepTimeRanges`, `answerTiming`, `spanWords`, `leftWords`. A step past its usual time gets "longer than usual" and no figure.
- More pages found mid-step now count as news at the next look (ADR-0121).
