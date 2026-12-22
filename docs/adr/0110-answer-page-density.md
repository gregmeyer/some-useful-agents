# 0110. An answer page shows a few parts open; the rest fold with their point in a line, whoever lays it out

- Status: accepted
- Date: 2026-12-22

## Context

An answer's page drew every written part open: every table row, every long cell, a 200-word lead. On a site review that came to about 7,400px and 3,100 words under a poster that already said the point. DESIGN.md asks for "a few strong parts" and "long lists in a feature or a fold". Nothing enforced it, and the page agent and templates draw their own A2UI layouts, so a fix in one preset would be undone by the next page an agent draws.

## Decision

The rules live where no layout can route around them.

- **In the data.**
  - **New fields:** each written part (`NotebookAnswerSection`) can carry `place` (lead, changes, case, read, appendix), `fold` and `gist`. The `gist` is its point in 12 words: the worst or most important thing in it, never only a count.
  - **Site parts:** `siteReviewSections` sets all three. Older answers get them from their keys and their stored read when shown.
  - **The writer's parts:** the writer gives its own `gist`.
  - **`settleFolds` decides what opens:**
    - parts placed to lead get the budget first;
    - then parts with no place, in order;
    - at most 2 parts open, and about 500 words;
    - a read's details and appendices fold.
  - **Where it runs:** on the widget data, so every layout that binds the answer's parts gets the same folds.
- **In the renderer.**
  - `AnswerSections` draws a folded part as one line: its title, then its gist.
  - A layout opens a folded part only by placing it by key (`only`) or naming it in `open` (two at most).
  - Shared part drawing clips tables to 5 rows ("Show N more"), cells past about 14 words ("… more"), and prose past 80 words ("Read all").
  - The answer's lead shows two sentences when it's long. Its "How sure" line always shows.
  - Findings and sources take `maxPoints`.
  - **Print:** a `beforeprint` handler opens every fold in every component, and print CSS shows the folds' content, so the PDF and print stay complete. The brief is drawn from the data and ignores folds.
- **In the layout check, when an agent draws a page.** `lintNotebookDensity` runs in `parsePageAnswer`, never on load, so a saved page keeps working. It sends back, with what to do instead:
  - two heroes;
  - all the parts drawn together outside a feature Panel or Disclosure;
  - a Table or QuoteList over 5 rows outside a closed fold;
  - a typed prop over 40 words;
  - two open Disclosures, or nested open Disclosures;
  - a part placed twice.

  The agent draws it again with those notes.
- **At the source.** The writer keeps the answer to 60 words and a table cell to 14, gives each part a gist, and says each thing once. The page agent's instructions carry the same rules.

## Consequences

- The rebrand answer went from 7,422px to 4,280px and the linear.app review from 5,400px to 3,874px, every part still one press away. The first screen (the poster, the verdict, the next step) is the next change.
- A drawn page can still bind a long list through a part other than these. The lint catches tables and quote lists, and the composer is told the budget.
- Some saved custom layouts break these rules. They keep working, and the parts inside them still fold.
