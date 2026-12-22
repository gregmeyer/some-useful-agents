# 0107. A site review is an answer drawn from a read of the page, its words checked in code

- Status: accepted
- Date: 2026-12-22

## Context

A founder asking "does my site read well?" needs to know what a specific buyer understands and does on the first screen, in the page's own words, and to get one rewrite they can ship today. Answered as research, the question got sources about the market and a summary. The page itself was read for its claims, not for how it reads, and nothing stopped an answer from "quoting" words the page doesn't have, or from proposing a rewrite with a customer count the founder never gave.

The site reader (#1356) reads the page as a first-time visitor does, and code drops any quote that isn't on the page word for word. The read step (#1358) runs it in a notebook and keeps the read (`siteRead`).

## Decision

- **A site review is a written answer, not a new kind of notebook.** The question names the page, and the planner recognises how-does-it-read questions ("does my site read well?", "review my homepage", "is my messaging clear?"). It adds a read step first and a written answer last, and asks for three things as optional one-line answers: who the page is for, what it must get a visitor to do, and where visitors come from. None of them holds anything up. Left out, the read infers them and says so.
- **The writer writes the verdict and the changes; code decides what stands.** The answer itself is the verdict, kept once and shown everywhere the answer is. The writer proposes up to three changes, each a "before" and an "after". Code then:
  - keeps a change only when its "before" is one of the read's quotes (already checked against the page), and counts any it drops. So only code can show words as the page's own;
  - marks a number, name or promise in the "after" that neither the page nor its owner said as *needs proof*;
  - names a qualifier the "before" had and the "after" left out ("2.x", "beta", "in the works");
  - drops a change's "rests on the assumed buyer" tag once the buyer is given.
- **Its parts are laid out in code, from the read, in one order.** The order is: who it's for, the top changes, the first five seconds (desktop and phone), what works, the call to action, claims and their proof, what a buyer would ask, words a stranger won't know, what the read couldn't see, and every note the changes didn't use. Counts and dates come from the read, what it couldn't see is listed in full, and a part with nothing in it is left out. The writer writes no sections of its own for a site review.
- **Confidence is capped in code.** An assumed buyer caps it at medium. The read's notes on the page don't count as "one publisher": the page is what's being judged, not a source to corroborate.
- **Answers in a few words are allowed.** A given input can be `short` (who the page is for): it takes two characters or more, is kept as said, and isn't read into a short form.

## Consequences

- The answer page and the brief show a site review with the parts they already draw (text and tables), so it needs no new layout or widget.
- Competitors' first screens (2–4, quoted and dated) are the next PR. Until then the review has no competitor part rather than an empty one.
- The poster still draws the answer's TL;DR as before. Leading it with a recommended "after" is part of generalising the poster.
- A writer that quotes the page loosely loses changes, and the review says how many.

## Alternatives considered

- **A separate site-review page and widgets.** Another layout to keep in step with the brief, for parts the answer page already draws.
- **Trust the writer's quotes, checked against the whole page text.** The read's quotes are already checked, and they carry where on the page each sits.
- **Ask for the buyer before anything runs.** It holds up founders who just want a first look. An assumed buyer, said plainly and capping confidence, is the better default.
