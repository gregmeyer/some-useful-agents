# 0119. A recommendation: a write-up that picks, with nothing waiting on the person

- Status: accepted
- Date: 2026-12-24

## Context

"Find vintage jerseys, size M, under $125, made before 2002, and recommend one to buy and a runner-up" went wrong in seven ways on a real run:

1. Its plan had a look-up step ("Find recent sold prices") with no agent. A source step has no agent of sua's, so it stopped at a Continue card and sat at "to do" for ten minutes. Asked from Claude, nothing said it had stopped.
2. A vaguer ask ("research vintage jerseys") was researched without a size, a budget or an era, and didn't say what it assumed.
3. The search stopped at its count (6 found, goal 5) and missed a cheaper one a search by player would have found.
4. The first search's notes called three options "buy picks" before anything had been checked.
5. Sold prices were a later step (the one that never ran), so asking prices had no context.
6. Its plan ended with a decide step, which is the person's: sua never recommended.
7. The earlier answer said "fairly sure" while the pick's availability and era were both unconfirmed.

## Decision

- **A recommendation is a write-up that picks.** When a shortlist gets written up (a write step, shape `writeup`) and the ask asks sua to choose (`asksForPick`: "recommend", "which should I…", "a buy and a runner-up"), the drafter ends the plan with that write step and no decide step. No new step kind or shape: it is detected from the ask, so notebooks made before it keep working.
- **The writer returns a `pick`** (buy, runner-up, skip, each with a reason and what's unverified; and the facts' confidence). Code keeps a buy or runner-up only when it is an option still in the running, lays the pick out as the first part, and adds a Sold prices part that says none were found when the writer wrote none.
- **Two ratings.** The answer's confidence is the recommendation's. Code caps it by what is open about the buy: the notebook's checks it hasn't passed plus what the writer listed as unverified (one: medium at most; two or more, or no buy: low). The facts' confidence is kept on `pick.facts` and named in the basis.
- **A step that can't start is skipped** when sua is going straight through and a write-up comes later: marked moved on with why, a "Not done:" note filed for the writer, a line in the conversation, and the next step started. Only source and check steps; never a step that is the person's. A writer that fails gets one more try.
- **The find step for a recommendation** makes five searches a try, is told to split by variant, to note facts and never rank, and to make one search a learn search for sold prices with sale dates. Once it has its count it makes one more pass for better ones, and another while a pass adds any (within the three tries a step has).
- **Assumptions are limits.** The drafter returns `assumed` (up to 3) when a buying ask leaves out a limit; each is kept in the notebook's limits as "Assumed: …", so every agent's brief, the page and the writer carry it with no new field. sua's first message lists them. `sua-ask` tells Claude to ask for those limits first.

## Consequences

The test ask finishes without a press and ends with a buy, a runner-up and what to skip. It costs more searching: five searches a try and up to two extra passes, about a minute and a half each, which the question's budget still bounds. "Better" in the stopping rule is "a pass added one that fits": code doesn't compare prices, so a pass that adds a worse option still earns another (three tries bound it). The cap makes most recommendations from marketplaces that refuse automated reading "low": their checks can't be confirmed, and the answer now says so. Skipping a step trades completeness for an answer: the gap is stated, not hidden, and the step is still there to run from the page. A hung run is still bounded by each agent node's own timeout, not by a step-level clock.
