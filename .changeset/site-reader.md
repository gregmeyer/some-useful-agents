---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/dashboard": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
---

Site reader: reads a web page the way a first-time visitor does, and says how it reads, quoting the page's own words.

A new example agent reads a page and covers:
- who it's for and what it must get a visitor to do, marked given or assumed;
- the five-second read on desktop and phone, including what a stranger would repeat back;
- what works, and up to ten observations (each a quote, its section, the part's job, a verdict, and observation or opinion);
- the call to action;
- claims and their proof;
- the buyer's objections;
- jargon, pricing and social proof;
- what it couldn't see.

Every quote is checked in code against the page's words, and the read reports how many were dropped.

web-screenshot with `outline` now also opens folded sections, such as an FAQ's answers, so their words are read. Links and forms are never touched.
