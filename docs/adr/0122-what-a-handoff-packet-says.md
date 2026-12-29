# 0122. A handoff packet says what the answer knows

- Status: accepted
- Date: 2026-12-28
- Amends: [0116](0116-handoff-packet.md)

## Context

Two person briefings were exported as `person-briefing/v1` and compared with what `sua-show` said about them. The packet was wrong in ways that would mislead a tool importing it:

- `role.text` was blank in both. In one, no profile page had been named, so identity was `unsure`, and ADR-0116 blanked the role for an unsure identity. In the other, the role came from a page the question named, but the fact only said "from what you gave it".
- Facts the answer had were listed as gaps ("no page found that states it"). The question had named two pages; with more than one thing given, a fact is marked "what you gave it", and `aboutFactSources` only found a page when the fact named one given thing by its label.
- `recent_news` was empty, and `background` said "No recent news found", though the find step had filed seven dated pages. News came only from one company fact.
- A news item was dated the day of the run: the date fell back to when sua learned the fact.
- `person.linkedin` held the person's own site: the first page the question named, whatever it was.
- A fact said only that something's "contents were not supplied".
- `background` opened with "Unsure this is the right …", which an importer saves to the person's record.
- A fact read "invested more than 1000000".

## Decision

- **A fact finds its page by what it quotes.** `aboutFactSources` still takes a fact's own page, then the given thing it names. Otherwise it returns every given page whose text, or sua's reading of it, says the fact's quote. New facts name the one given thing that says them (`givenFor`), so this is a repair for stored answers and for facts two pages both say.
- **The role is given whenever it is known.** How sure sua is of who they are is in `person.identity`, and nowhere else: not by blanking the role, and not in `background`.
- **A fact without a page is still a fact.** It is exported with `sources: []`, low confidence, and a `basis` ("given by the user, no page", or "no page recorded for it"). `gaps` holds only what was looked for and not found. ADR-0116 said every fact has a page; that held by hiding the others.
- **News is what was found with a date.** `recent_news` is the news facts plus the found pages still in the running that carry a published date, newest first, one per page, eight at most. `date` is read from the page's own date or the fact's words (`dateInText`) and is left out when there is none. When sua read it is `retrieved_at`.
- **Identity looks at every named page**, and with none named is `likely` when the question said where they work and the pages found say the same.
- **`linkedin` is a linkedin.com link or absent.** `person.website` is new.
- **Words that only say nothing was learned aren't a fact.** `hedgedFactValue` turns them away when facts are stored (the key goes to "not found", so the next look tries again) and when they are read. A fact that states something and adds a caveat is kept.
- **A bare amount in words about money is written as money** ("$1 million"), when stored and when read.
- **`affiliations` is new**: their other companies, with their role and the page that says so.

The schema stays `person-briefing/v1`: fields were added and values corrected; none was removed or renamed.

## Consequences

- Existing answers export correctly without a re-run. The same repair reaches `sua-show`'s key facts and the profile done-whens, which read the same function.
- A packet can now carry a fact with no source. An importer that needs a page must check `sources`.
- `recent_news` holds what the answer found, which may be older than "recent" for a quiet subject. Each item has its date.
- Matching a quote against a given page is by its letters and digits, 12 at least. A short quote finds no page and the fact is exported with its `basis`.
- A fact kept before this change that only says nothing was learned stays stored until the next look; it is hidden from the packet, the readout and `sua-show`.
