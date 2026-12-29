# 0125. A packet's news items are events, and every view gives one status

- Status: accepted
- Date: 2026-12-29
- Amends: [0116](0116-handoff-packet.md), [0122](0122-what-a-handoff-packet-says.md)

## Context

A second read of two exported person briefings, after ADR-0122 and ADR-0124, found the packet still awkward to save into a contact record:

- `role.text` read "Founder and CEO at Lev"; contact tools keep role and company apart.
- One story reported by two sites was two news items, and the `background` quoted the second-hand one.
- "What's new" read like notes on a page: "Published Dec. 18, 2026. Says Lev was building Orbit…", "The episode notes list discussion of…", or a sentence with no date and no publisher.
- A talking point spoken to the person ("you urged people to export…") was copied into `background`.
- The list of other companies stopped at six, silently. Separately, a refresh that named one company replaced a list of six with that one.
- A news item built from a fact had no publisher, though the page it came from was filed with one.
- "Whether … established or marked unresolved" was left for the person, though the write-up said it wasn't known.
- `sua-show` said "answered" and the packet "answered_with_gaps": one read the done-whens, the other also counted what wasn't found.

## Decision

- **Role and company are separate.** `role.text` is the role. `company` has the name, site and sources.
- **A news item is an event.** Candidates (news facts, dated found pages) are grouped: the same link; or dates within a day and either one names the other's publisher or their titles and notes share at least four distinctive words and 40% of the shorter one's. The lead is the page the others report from, else one that isn't the person's own post. `source` is the lead; `sources` is all of them. A fact and its page are one item, with the page's publisher and title, and the fact's words when they already say when.
- **`summary` is a sentence built by code**: when, who reported or wrote it, then the first whole sentence of the notes. Notes that open with their date are kept as they are. A lead-in that repeats the date, or a bare "Says …", is dropped. With no publisher kept, the site is given in brackets and no verb is claimed. `background` uses `summary`. No model rewrites it.
- **`background` never addresses the person.** It takes the first talking point that doesn't say "you" outside a quotation, or none. Each point's `ask`, the words to say to them, is exported apart.
- **Other companies: twelve, added to, never dropped.** `MAX_AFFILIATIONS` is 12 (five are still looked into). A later look puts the ones it names first and keeps the earlier ones. A list cut at the limit is marked (`affiliationsCut`), and the packet says `affiliations_complete: false`; it also says so for a stored list of exactly six, the old limit.
- **A new done-when kind, `settled`**: "whether X established … or marked unresolved" is met when something written (a fact, a point, what to watch, an open point) uses X's distinctive words and states it or says it isn't known.
- **One status.** `finalStatus(nb, entries)` gives `answerStatus`'s words while work runs and the packet's once it is written. `sua-show`, `sua-find` rows and an asked-for answer's line use it.
- **`sources_detail`** gives each cited page's filed title and publisher.

## Consequences

- `role.text` no longer contains the company. An importer that read both from it must read `company.name`.
- An answer `sua-show` called "answered" may now read "answered with gaps", with what wasn't found listed.
- Grouping is by words, so two different stories on one day with much shared vocabulary could merge, and one story told in different words could stay apart. The thresholds were set on three real briefings.
- `summary` is only as good as the notes' first sentence: "The episode notes list discussion of …" becomes "On September 17, 2026, Half Baked reported: The episode notes list …". The finder's prompt is changed separately so new notes open with who did what.
- A list of exactly six other companies kept after this change is also reported as possibly cut short.
- Companies a past refresh already dropped are not restored; a new look adds the ones it names.
