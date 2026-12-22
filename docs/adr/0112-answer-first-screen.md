# 0112. An answer's first screen: the poster, how sure, and the next step

- Status: accepted
- Date: 2026-12-22

## Context

After the folds (ADR-0110) and the table shapes (ADR-0111), an answer's first screen still made the reader work. Above the poster sat:
- a "Looked again: nothing new" band;
- a "Get photos" row on answers with nothing to photograph;
- a caption under the poster.

Below it, a framed "Done when" sat beside the answer, repeating the header's Steps and details. And the poster showed a second time under Pictures. Nothing on the page said what to do next.

## Decision

- **Every answer page gets an `AnswerNext` strip** after its TL;DR card, or after its header when there's no card:
  - how sure the answer is, and the first reason it isn't surer;
  - the first done-when not yet met, with **Ask this →**, which asks it as a follow-up in one press.

  Code places the strip on the live page (`withAnswerNextSlot`), whoever drew the layout. A layout that places one keeps its own. The brief and PDF don't get it.
- **A framed "Done when" goes from answer pages** (`withoutDoneWhenPanel`), the row it sat in giving up its width. That covers saved layouts too. The list stays under the header's Steps and details, and its unmet item is the strip's Next.
- **A quieter first screen:**
  - "Looked again, nothing new" moves to the header's meta line;
  - "Get photos" shows only when there are options;
  - the poster's caption goes (the card links to its own page);
  - the newest answer poster isn't drawn again under Pictures while it's the TL;DR card;
  - the rail's "Runs not in this answer yet" folds to one line ("2 runs not filed here").

## Consequences

The first screen is the header, the poster, then one line of sureness and one next step. On the preview, the rebrand answer and the linear.app review now measure about 3,600px and 3,200px, against 7,422px and 5,400px before ADR-0110.
