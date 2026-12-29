---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

`sua-ask` takes up to five people in one request: it states the total budget first, then returns one ID that follows them all.

- Pass `people` (each a name, LinkedIn profile and company). The first call starts nothing: it says who would be briefed, who already has a briefing (it would be refreshed, not made twice) and the most it could spend in all.
- Call again with `start: true` to start them. Each is its own briefing; the reply's one ID lists where each is, and its wait returns as any of them has news.
- More than five, a person twice, or any other detail about a person is refused (ADR-0128).
