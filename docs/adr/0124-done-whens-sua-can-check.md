# 0124. Research is complete without the done-whens only a person can tick

- Status: accepted
- Date: 2026-12-28
- Amends: [0116](0116-handoff-packet.md)

## Context

Two finished person briefings, and a third made while fixing them, stayed `draft` for good. All their steps were done and the talking points written, but seven of their nine done-whens read "sua can't check this one itself":

- "His current roles and projects verified with sources", "His current work is described with sources"
- "Recent public statements summarized with dates and sources", "Recent posts and statements cited with dates", "Recent statements are attributed to him and dated", "… developments since August 2026 documented with dates"
- "Whether … has started charging established or marked unresolved"

ADR-0116 ticks a done-when by code when its wording matches a rule, and accepted that an unusually worded one stays unmet. The drafter writes them freely, so most were unusually worded, and `packetStatus` made any unmet done-when a draft. A tool importing the packet could not tell "research still running" from "a person hasn't ticked a box".

## Decision

- **More wordings are read.** A profile done-when may say verified, confirmed, documented, established, listed, summarized, described or covered, and may name roles, positions, or "current work" and "current projects".
- **A new kind, `dated`.** A done-when that asks for dates ("with dates", "and dated") about statements, posts, news, developments or the like is met when the find step is done and at least two found pages still in the running carry a date. When unmet it says how many do.
- **A done-when sua can't check doesn't make a draft.** `criteriaReport` marks it `checkable: false`. `packetStatus` lists those under `needs_review` and gives `answered` or `answered_with_gaps` once the work is done and written. `unmet`, and `draft`, are for done-whens sua can check that aren't met, and for work still running.
- **`sua-show` says them apart**: "Not met yet" and "The user's to tick". An answer whose only open done-whens are the user's reads "answered (its research is complete; N done-whens are the user's to tick)".
- **The drafter is told the wordings sua can check**, and to avoid ones that need a person's judgment.
- Another company's stage that is only a head count is stored as "N employees".

## Consequences

- A packet with `needs_review` is not a draft. An importer that wants a human's sign-off must read that field.
- `sua-find` rows and the dashboard still say "answered with gaps" for an answer with an unticked done-when of either kind: `answerStatus` reads the stored ticks only.
- "At least two dated pages" is a low bar: it shows dates were found, not that every statement is dated.
- A done-when like "established or marked unresolved" still can't be checked by code; it is listed for review.
