---
"@some-useful-agents/core": patch
"@some-useful-agents/cli": patch
"@some-useful-agents/dashboard": patch
"@some-useful-agents/mcp-server": patch
"@some-useful-agents/temporal-provider": patch
---

Answer posters now work when the question named no page, and you can ask for one in words.

- **The page it marks up:** the one the question named, otherwise the web page the answer cites most. The TL;DR page says which page it will use, or why there can't be a poster, instead of hiding **Make a poster**.
- **Answers without numbers** (a definition, a ruling) can show the lines the answer quotes. Each line is checked against the answer's words.
- **Asking in words:** typing "make it a poster", "annotated" or "mark up the page" into **Redraw it** makes the poster, rather than redrawing the picture.
- **Heavy pages:** pages heavy with ads no longer time out when captured. The capture waits for the page's content, then up to ten seconds for the rest.
