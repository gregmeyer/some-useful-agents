---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

picture-from-svg notes what breaks an artboard's rules, shows a model the picture, and can draw a draft.

`picture-from-svg` now returns `notes`: one sentence each for the template habits the drawing-artboards skill warns against (number badges outside a steps board, a stamped person, the same shape drawn again and again, a grid of matching cards) and text that breaks its rules (too many sizes, too small, captions too long, off the canvas). It reads the form from a new `form` input or the drawing's `FORM:` line. Called by a model, it also hands back the picture as drawn, so the model can look at its own work; `draft: true` draws it to look at without keeping a file. Notes never fail a run.
