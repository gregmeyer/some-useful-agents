---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

A finished briefing reads as finished: more done-whens tick themselves, and the ones only you can tick no longer make it a draft.

- Done-whens like "His current roles and projects verified with sources" and "Recent posts and statements cited with dates" were worded in ways sua couldn't read its work against, so finished briefings stayed `draft` for good. More wordings are read now, and a done-when that asks for dates is met when two of the pages found carry one.
- A done-when sua can't check itself is yours to tick. The handoff packet lists those under `needs_review` and is `answered` (or `answered_with_gaps`) once the work is done; `draft` is for work still running or a checkable done-when not met. `sua-show` lists "the user's to tick" apart from "not met yet".
- The drafter is told which wordings sua can check.
- Another company's stage that is only a head count ("11–50") now reads "11–50 employees" (ADR-0124).
