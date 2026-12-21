# 0106. A question that needs different places to look is answered in parts

- Status: accepted
- Date: 2026-12-21

## Context

A question like "what why and why now should lead the AgentVision rebrand?" was planned as one search: "find 5 publishers". One search for a question with several parts returns sources about the easiest part (here, adoption surveys) and nothing for the others. In this case, nothing about what the product actually does or how its competitors position themselves. The written answer then summarizes what was found, and a gap in one part never shows.

Splitting every question doesn't help either. "Is a hot dog a sandwich?" is one question, and more parts mean more searches, more pages to check and more cost.

## Decision

- **A question can have parts, and most have none.** The drafter splits a question into two or three parts only when answering it means finding out different things in different places (the product's own site, independent surveys, competitors' sites). Each part is a short question with where to look. The conclusion is never a part: the write step draws it from the parts.
- **Parts are setup, checked in code.** `cleanParts` keeps two or three, numbered `p1…`, drops duplicates, and treats one as no split. Only a question that ends in a written answer, and isn't a briefing on one named thing, gets parts (a briefing has its own parts, ADR-0080). They're kept with the notebook (`parts_json`), shown on the draft to edit, and on the answer page.
- **Every step knows the parts.** The brief every step gets lists them, and says to look into each on its own and give each source the ids of the part(s) it answers.
- **The writer covers each part, then concludes.** The answer's first sections are one per part, saying what the sources show for it or that they show nothing yet. The answer then concludes across them, with the case against it (ADR-0083 and the composing write).

## Consequences

- A gap shows: a part nothing speaks to says so in its own section instead of disappearing into a summary.
- Searching, stopping and re-planning by part is the next step. Sources need their part kept, the find step needs to stop when one part is thin, and the plan needs a re-plan after the first part reads the subject. Until then, parts shape the searches and the write-up, but progress is still counted for the step as a whole.
- Parts cost more searches. The drafter is told most questions are one part, and code caps them at three.

## Alternatives considered

- **One bigger search.** More sources from the same easy place: the gap stays.
- **A model decides at run time, without parts in the setup.** Then the split isn't visible to edit before it starts, and nothing can check it.
