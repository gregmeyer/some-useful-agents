---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/dashboard": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
---

Answer poster: an answer's TL;DR as one picture you can share.

A new example agent draws an answer as one poster:
- the point first and biggest;
- the numbers behind it;
- the page the question named, screenshotted and marked where the answer speaks to it.

A model picks what goes on it from the written answer, and code checks the pick before anything is drawn:
- every number must be the answer's;
- every phrase to mark must be on the page;
- there must be at least two numbers.

Fable then draws it in the new `annotated-page` form of the drawing-artboards skill, with the screenshot in the drawing and rings placed from where each phrase was found. Code checks the drawing again: numbers, quotes and the screenshot. One fix is tried when something's wrong; otherwise there's no poster, and the reason is given.

`web-screenshot` also returns `visible`: the words that show on the picture, in page order, so a drawing marks only what's on screen. The templating docs now say how a shell step reads an upstream's outputs (`$UPSTREAM_<ID>_OUTPUTS`, one JSON object).
