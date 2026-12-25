---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

An answer waiting on a choice says so in Claude, with why and where to choose; one option can be read by ID or pasted link.

- `sua-show` reported "stuck (failed)" for a step asking Try again or Move on, and "researching" for a step no agent could do. Both now read **waiting on you**, with the step, the reason, the choices and the inbox thread they are in. `wait` returns at once on a waiting answer.
- `answerStatus` returns `waiting on you` for an unwritten answer with a stuck step or a next step that can't start. `failed` now means ended with nothing written. New `answerWaiting` and `NotebookStep.blocked` in core.
- At a run's first step sua checks every later step for an agent and says which can't run. Pressing Next step on a look-up or check that can't start skips it with a note and goes on, where it used to answer "This step needs an agent" and stay put.
- `sua-show` takes an option's ID (`op:<answer>/<option>`) and returns its facts with sources, its checks and its own link. It also takes a link to an answer, option or thread page in sua.
