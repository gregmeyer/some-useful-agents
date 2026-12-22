---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

Ask "does my site read well?" with the page's address and get a site review.

The answer reads the page as a first-time visitor does, then gives a verdict and up to three changes, each a before and an after. Code decides what stands:
- **The before:** it must be the page's own words, found on the page. Any other change is dropped and counted.
- **The after:** anything it adds that the page or you never said (a number, a name, a promise) is marked *needs proof*. Any qualifier it drops from the before is named.

The review's parts follow one order: who it's for, the changes, the first five seconds on a desktop and a phone, what works, the call to action, proof, objections, jargon, and what the read couldn't see. Confidence is capped while who the page is for is assumed.

You can say who the page is for, what it must get a visitor to do and where visitors come from in a few words. Nothing waits for these answers; given later, they read the page again. A notebook's given inputs can now be short answers like these, not only pastes. See ADR-0107.
