---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/dashboard": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
---

A drawing can show a page sua screenshotted and mark exactly where a phrase is on it.

`web-screenshot` takes `find`: up to 8 phrases from the page, each returned in `found` with the box it fills on the picture. `picture-from-svg` takes a picture the same run already kept by name (`<image href="run:research-1.png"/>`), so a drawing can show a screenshot and ring a sentence on it without fetching or pasting the picture. Its notes now flag text set straight on a picture with no solid shape behind it. This is the groundwork for answers that look at a page and give a result you can share as one picture.
