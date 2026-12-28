# 0121. A follow-up with no news says "still working", with the time

- Status: accepted
- Date: 2026-12-28

## Context

Claude follows an answer being made by calling `sua-show` with `wait` until it is written (ADR-0115). When a wait ran out with nothing new, `sua-show` sent the whole view again: the same steps, the same pages found, the same card. Claude retold it, and a chat filled with the same card. Nothing said how long the answer had been going or how long was left, so "is it stuck?" had no answer short of opening sua.

## Decision

- **A waited look with nothing new gets a short reply.** `sua-show` keeps, per client session and item, a stamp of what it last sent in whole: the step stamp `wait` already watches (`waitStamp`) plus how many entries the answer has. When a call passes `wait`, the answer is still coming on its own, and the stamp is the same, it replies in a few lines: still working, the step it is on, the time so far and about how long is left, and an instruction to say so in one line. Its card is a small status card (`view: 'working'`).
- **Only a follow-up is cut short.** The first look, a look without `wait`, `full`, `pictures`, a handoff, and any answer that has ended or waits on the person get the whole view. A look without `wait` is a read: Claude may have lost what it was sent.
- **What the server remembers is in memory.** Keyed by the MCP session ID (one key over stdio), capped at 400 items, gone when the server stops. Losing it costs one repeated view.
- **The time left comes from this machine's past steps.** `NotebookStore.stepRunTimes` reads finished step runs (`notebook_passes` with a step ID), a step's tries added up, with the step's kind. `stepTimeRanges` gives each kind the 25th, 50th and 75th percentile; a kind with fewer than five uses built-in times. `answerTiming` adds what remains of the step it is on to the ranges of the later steps of sua's. It is said as a range ("about 3 to 7 min").
- **No figure when there's no basis.** A step past its 75th percentile gets "longer than usual" and no time left. A step of the person's (Decide, Narrow) is not counted.
- **A run starts at its latest stretch of step runs.** Step runs more than 30 minutes apart belong to different runs of the same answer, so "so far" doesn't count last week's run. An answer made just before its first step counts from when it was made, or from when it was asked for through `sua-ask`.

## Consequences

- A long step shows as one full view and then short replies, each with a later time, until something changes.
- The estimate is only as good as the past runs: a new kind of question, a slow provider or a step that retries will miss it. It is always called an estimate, and the range is the middle half, so about half of steps fall outside it.
- New pages found mid-step now bring the whole view back at the next look, though `wait` still doesn't return early for them.
- The status card doesn't refresh itself from sua; only its clock counts up. Claude's next call brings the next state.
- Inbox threads and asked-for answers that fail are unchanged.
