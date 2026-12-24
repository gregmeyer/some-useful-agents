# 0116. An answer as a packet another tool saves as it is; every answer ends in a final status

- Status: accepted
- Date: 2026-12-23

## Context

A finished meeting briefing about a person was meant to be read from Claude with one call and saved in a contacts tool without rewriting it. It couldn't be:
- `sua-show` called it "researching" for good, with 0 of 3 done-whens met (later 1 of 3), though all four steps had finished and the talking points were written.
- Its key facts carried no page, so its founding year and location couldn't be traced.
- Nothing said why it was held up.

A decided gift shortlist read as "researching" too.

Three causes:
- **Writing:** `answerStatus` (ADR-0115) counted only a written answer, not a meeting's talking points, a plan or a decision.
- **Done-whens:** they tick only when their wording repeats the notebook's own work ("sourced", "at least N", "decision", "… written", a check's name). The drafter's "current role and company identified with sources", "several distinct gift ideas found" and "a set of gifts to show selected" matched none of these, so they waited for a tick by hand, with no reason given.
- **Sources:** facts read from the page you named (your LinkedIn profile) keep `from`, not `source`, so no page was shown for them.

## Decision

**An answer always ends.**
- `answerStatus` counts any written result: an answer, talking points, a plan or a decision.
- While work runs, an answer is not started, researching, or waiting on you (its next step is a decision of yours).
- Once nothing runs, it is answered (every done-when met), answered with gaps, or failed (nothing written).
- `criteriaReport` gives each done-when as met or not, and why not, from the same rules that tick them. A done-when the work already meets counts as met before the next tick.
- New wordings are recognised:
  - "… identified/found with sources" on a notebook with a profile step: met when its role, company, background, recent work or location facts each have a page. A profile done-when naming nothing a profile learns stays yours to tick.
  - "several/multiple/a few … found": at least three.
  - "… selected/chosen/picked": decided.
  - "… checked" with a check step: that step reached its goal, not moved on.
- One you set by hand is never changed.

**A fact's page.** `aboutFactSources` gives a fact's own page, or the page you named when it was read from that.

**`sua-show` says where an answer is.**
- While it runs: the step it's on, steps done out of total, and when it last did something.
- Written but not an answer: the talking points or plan, as a draft when a done-when is unmet, with each unmet one and why.
- In full: each key fact's pages.
- Its output is otherwise unchanged.

**The handoff packet.** `sua-show` with `format: "handoff"` returns one packet built by code from what the notebook keeps: no model, nothing reworded.
- **Two shapes:**
  - `person-briefing/v1` for a notebook about a person: identity, role, facts, recent news, talking points, background, gaps, sources;
  - `answer/v1` for any other answer: summary, facts and findings with their pages, gaps, sources.
- **Status:** `draft` while any done-when is unmet (with `unmet`), else `answered_with_gaps` when `gaps` isn't empty, `answered`, or `failed`.
- **Identity:**
  - `confirmed` only when you gave the profile page and sua read it;
  - `likely` when it couldn't be read but two other sites describe them;
  - otherwise `unsure`, said first in `background`, with `role` left empty.
- **Content rules:**
  - Only http(s) pages are sources, as full URLs.
  - A fact with no page goes to `gaps`, not `facts`.
  - No recent news is a gap, not filler.
  - Email addresses are stripped from every string.
  - Nothing about how the user knows the person.
  - Facts come only from this notebook's subject, never merged across people.

The packet is generic. The contacts tool that prompted it is an example in `docs/mcp.md`, not named in code or in the tool description.

## Consequences

- **Claude can save an answer elsewhere in one call,** with every fact traceable to a page and an honest status. A briefing whose done-whens are worded unusually still shows as a draft, with "sua can't check this one itself" as the reason, rather than passing silently.
- **Done-whens already met get ticked next time a step ends.** On the two notebooks that prompted this, they are ticked when their pages are next opened, so the dashboard agrees.
- **`background` is built from the notebook's own sentences.** It reads well when the profile wrote a summary, and is plainer when it didn't.
