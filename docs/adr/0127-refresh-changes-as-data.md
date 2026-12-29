# 0127. What a refresh changed is data, and a rewording is told from a change

- Status: accepted
- Date: 2026-12-29
- Amends: [0123](0123-mcp-refresh.md)

## Context

After a refresh, `sua-show` gave what changed as the prose sua posted in the answer's conversation ("Changed: Background, … → …"). A client keeping a contact record had to parse sentences to find old and new values. And on a real refresh, three of the seven "changed" facts said the same thing in other words ("Seed stage; its listed round is a seed round." → "Private; seed stage, with one funding round listed."): the researcher writes each fact afresh on every look. Treating those as changes would churn the record on every refresh.

## Decision

- **`factChangesSince(nb, since)`** in core reads what each fact already keeps (`firstAt`, `changedAt`, `was`) and returns, for facts about the person and their company: `about`, `key`, `label`, `change` (`new`, `changed`, `reworded`), `old`, `new`, `sources`; plus the other companies first named since. No model, and nothing new is stored.
- **A rewording** has the same numbers and dates, the same names, and at least half of its distinctive words in common with what it replaced. Names are capitalized words that don't just open a sentence; the person's and company's own names are ignored (they are in every value). Anything else is `changed`.
- **Where it is returned.** `sua-show` on a written answer whose last request was a refresh that has ended: `structuredContent.refresh` and a block in the text, real changes first, rewordings last. A handoff packet: `changes_since_refresh`. `since` is when that refresh was asked for. While the refresh is still under way nothing is returned: the facts are still moving.
- `sua-refresh` itself still returns at once with an ID (ADR-0123); the changes come with the answer it leads to.

## Consequences

- Only facts about who the answer is about are compared. Findings and talking points are in the prose block as before.
- The rule is a heuristic. A rewording that also drops a detail with a number or a name is reported as `changed` (it did lose something). A real change that happens to keep every number and name and most words would be reported as `reworded`.
- Only the last change to a fact is kept (`was`), so the comparison is with the value just before, not with an older one.
- An update started from the answer's page (not from Claude) has no refresh request, so `sua-show` gives no data for it; the prose block still does.
