---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/dashboard": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
---

web-screenshot reads a page the way a visitor sees it: scrolled, on a phone too, with its outline and words, and stopping at walls.

`outline: true` scrolls the page first, so what loads as you scroll is there. It returns the page's headings and calls to action, top to bottom, and all its words, which is what a quote from the page is checked against. `phone: true` also takes the first screen on a phone, 390 wide.

The page is now read more reliably:
- It waits for the page to load and settle, instead of for a quiet network, which a page that keeps polling never reaches.
- It presents itself as an ordinary browser.
- A cookie banner is declined when it offers that, and never accepted.
- A sign-in, a bot check or a refused visit stops it, saying why.
- A phrase split across styled words is found.
