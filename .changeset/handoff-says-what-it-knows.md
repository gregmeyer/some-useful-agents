---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

A person briefing's handoff packet says what the answer knows: the role, facts with their pages, dated news, the right LinkedIn link.

- `role.text` was blank whenever no profile page was named, or when the role came from one of two pages the question named. It is now given whenever known, with its pages.
- Facts read from a page you named were listed as gaps ("no page found that states it"). A fact now finds its page by what it quotes; a fact with no page is still exported, with a `basis`. `gaps` holds only what wasn't found. The same fix gives `sua-show`'s key facts their pages.
- `recent_news` is built from the dated pages the answer found, newest first. A date is the page's own, never the day of the run; `retrieved_at` is new.
- `person.linkedin` is a linkedin.com link or absent; `person.website` and `affiliations` are new.
- `background` no longer opens with "Unsure this is the right …" (that is in `person.identity`) and never says there is no news when there is.
- "invested more than 1000000" reads "$1 million". Words that only say nothing was learned ("their contents were not supplied") are no longer kept as a fact.
- New in core: `dateInText`, `readableMoney`, `hedgedFactValue`, `givenSaying` (ADR-0122).
