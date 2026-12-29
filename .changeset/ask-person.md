---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

`sua-ask` takes a person, and finds an existing briefing by their LinkedIn profile.

- Pass `person: { name, linkedin, company }` to be briefed on someone. Only those three are taken: an email address or any other detail is refused.
- If an answer is already about that LinkedIn profile, nothing starts: the reply names it and offers `sua-refresh`. The profile is matched however its address is written.
- New in core: `checkAskPerson`, `linkedinKey`, `briefingsForProfile`, `personAsk`.
