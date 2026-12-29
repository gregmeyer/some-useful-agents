---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

A person briefing's packet is ready to save to a contact record: role and company apart, one news item per event, and one status in every view.

- `role.text` is the role alone; `company` (name, site, sources) is new.
- News: two reports of one story are one item (`source` leads, `sources` lists all); each item has a `summary` sentence that says when and who reported it; an item built from a fact gets its page's publisher and title.
- `background` never addresses the person as "you"; each talking point's `ask` is exported apart.
- Other companies: up to 12 are kept (was 6), a later look adds to the list instead of replacing it, and `affiliations_complete: false` says when it may be cut short.
- "Whether … established or marked unresolved" ticks itself when the write-up says it or says it isn't known.
- `sua-show`, `sua-find` and the packet give the same status. `sua-show` lists what was "looked for, not found".
- `sources_detail` gives each page's filed title and publisher. New in core: `finalStatus`, `newsSentence`, `firstSentence`, `addressesYou`, `writeUpSettles` (ADR-0125).
