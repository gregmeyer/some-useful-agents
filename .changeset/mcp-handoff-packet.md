---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/dashboard": minor
"@some-useful-agents/temporal-provider": minor
---

Answers end in a final status, and come as a packet another tool can save.

A finished meeting briefing or a decided shortlist no longer reads as "researching" forever. An answer now ends as answered, answered with gaps (each unmet done-when named, with why), or failed. While it runs, sua-show says which step it's on, how many are done, and when it last did something. Done-whens the work already meets count as met, for example "role and company identified with sources" or "a set of gifts … selected". Facts read from the page you named now show that page as their source.

`sua-show` with `format: "handoff"` returns an answer as one packet to save in another tool as it is. A person briefing comes as `person-briefing/v1`: identity (confirmed, likely or unsure), role, facts each with their pages, recent news, talking points, a background that stands alone, gaps and sources. Any other answer comes as `answer/v1`. A draft says which done-whens aren't met. Only public pages are used as sources, and no email address is passed on (ADR-0116).
