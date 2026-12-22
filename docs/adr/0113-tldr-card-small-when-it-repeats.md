# 0113. An answer's TL;DR card that only repeats it is shown small, even at Always

- Status: accepted
- Date: 2026-12-22

## Context

ADR-0093 shows an answer's TL;DR card on its page only when it adds something: a poster, its sources' photos, a chart, or who it's about. Set to Always, the card shows regardless. Without a poster, the card is a picture of the answer's first sentence and top findings, and the answer card and findings right under it say the same again. On a page set to Always, that put about 650px of repetition above the answer. Seven live answers are set to Always, each because someone asked for a page with the TL;DR picture.

## Decision

- **Always still means the card is on the page** (`showsTldrCard` is unchanged), and its brief and PDF show it full size.
- **Shown small when it only repeats the answer.** That is: set to Always, an answer that isn't a write-up, and a card that adds nothing (`tldrCardOnlyRepeats`). The page then draws it as a thumbnail, about 160px wide, with "The TL;DR picture, as it's shared · open it", not a second copy of the answer.
- **A poster, a photo, a chart or who it's about** keeps the card full size, as before.

## Consequences

The linear.app review, set to Always with no poster, went from 3,119px to 2,654px, and its answer reads once. ADR-0093 stands. This decision only changes how big the card is drawn when it would repeat the answer.
