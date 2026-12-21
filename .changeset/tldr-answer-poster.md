---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/dashboard": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
---

Make a poster: an answer's TL;DR as one picture of its point, its numbers and the page it names.

**Make a poster** appears on the TL;DR picture's page for a written answer whose question named a page. It runs the answer-poster agent in the background, within the question's budget, and the run counts toward it. The picture is filed under the answer's Pictures and, while it's the newest, is the whole TL;DR card, edge to edge.

The poster is set in the answer page's look: its fonts and colours, your brand theme's when you have one. When there's no poster, the page says why. `picture-from-svg` now loads JetBrains Mono where it draws, as the TL;DR card does, so drawings set in it no longer fall back.

Without a poster, an answer's card counts its sources and findings instead of "options in the running", and its lead ends at a whole sentence.
