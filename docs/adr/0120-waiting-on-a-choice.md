# 0120. An answer waiting on a choice says so, with why and where to choose

- Status: accepted
- Date: 2026-12-24

## Context

A shortlist asked for from Claude stopped twice, and Claude was told the wrong thing both times:

1. A check step stopped short and asked **Try again** or **Move on**. `sua-show` said "its research got stuck (failed)". ADR-0116 made `failed` the end state for "nothing runs, nothing written", and a stuck step counted as ended. Claude reported the job as failed.
2. A look-up step had no agent. The step stayed "to do", and `answerStatus` reads a to-do step of sua's as about to start, so `sua-show` said "researching" and `wait` sat out its full time for news that never came.

In both cases the reason and the buttons were only in the answer's inbox thread, which `sua-show` on the answer didn't read. In sua itself, pressing Next step on the agentless step answered "This step needs an agent. Ask sua to pick or build one." and changed nothing.

Separately, Claude could read an answer but not one of its options: a listing's page in sua had no ID and a pasted link to it wasn't understood.

## Decision

- **A stuck step is a wait, not an end.** `answerStatus` returns `waiting on you` for an unwritten answer with a stuck step, or whose next step is marked as unable to start. `failed` now means decided or stopped, or every step done, with nothing written. This narrows ADR-0116's `failed`.
- **A step records why it can't start.** `NotebookStep.blocked` is set when a start is refused (no agent, an agent that isn't installed, no checks, a spent budget) and dropped when the step's status changes.
- **`answerWaiting` gives the reason and the choices.** It takes the answer and its thread's responses and returns the step, the reason, the step cards still proposed for that notebook (label and what each does) and the thread's ID. A met step with a Continue card left in its thread counts as waiting too. It lives in core so the dashboard can use it later.
- **`sua-show` leads with it.** The text says "waiting on the user (it has not failed)", the step, the reason, the choices and the thread to show or reply to. The card draws the same block with a button to the thread. `waitStamp` returns undefined, so `wait` comes back at once. Claude still can't press a choice (ADR-0118): it shows the thread's card or relays a reply.
- **Nothing running for three minutes is a stop.** An answer made before this change, or one whose Continue press was refused, has no reason on its step and no card left. `sua-show` treats an answer that reads as researching, with no step running and nothing changed for three minutes, as waiting: it gives what sua last said it couldn't do, and points at Next step on the answer's page.
- **Steps are checked before a run starts.** `stepsThatCantStart` runs at the first start and says in the conversation which later steps no agent can do. It reads the agent store only, so it sets nothing up.
- **A press skips what can't start.** A look-up or check that can't start, with any step after it, is skipped with a "Not done:" note. ADR-0119 limited this to plans with a write-up later and to runs going straight through. It now also applies before a step of the person's and on their own press.
- **An option has an ID.** `op:<notebook id>/<entry id>`. `sua-show` returns its facts with sources, checks, standing and own link, and accepts a link to a notebook, option or thread page on the dashboard's own address in place of an ID.

## Consequences

- An answer that used to read `failed` with a stuck step now reads `waiting on you`. A handoff packet for it is a `draft`, not `failed`.
- A skipped look-up before a decide step leaves only a note and a line in the conversation: no write-up states the gap.
- The pre-run check does not catch a check step with no checks, since an earlier step may add them.
- `sua-find` list rows show `waiting on you` from the steps alone. Only `sua-show` reads the thread, so a met step waiting on a Continue card still lists as researching.

## Alternatives considered

- **Let Claude press Try again or Move on.** Rejected: ADR-0118 keeps the press the person's.
- **Refuse to start a run with an agentless step.** Rejected: the steps before it are useful, and most such steps can be skipped.
- **Give look-up steps a default agent.** No agent of sua's looks up arbitrary facts per option yet. Worth doing later; skipping with a note is honest until then.
