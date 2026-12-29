# 0126. A packet is saved as it is

- Status: accepted
- Date: 2026-12-29
- Amends: [0122](0122-what-a-handoff-packet-says.md), [0125](0125-news-events-one-status.md)

## Context

An MCP client saves a `person-briefing/v1` packet into a contact record. It should not have to change a word. Four things in the packet still made it unsafe to save untouched, each confirmed in the code and in stored answers:

- **A sentence cut off.** A person's summary and each fact's value are kept to 300 characters. `clipSentences` cut at a sentence end when one fell in the last 60% of that, and otherwise cut at a word and added "…". A stored summary ended "…according to…", and the packet copied it into `background`.
- **Old news as "What's new".** Nothing limited how old a news item could be. A packet listed an item 13 months older than its own completion.
- **Facts only as a sentence.** A fact was one string, "Label: value". A client that keeps a field for headquarters had to parse it.
- **Addresses compared letter for letter.** Found pages have been filed with addresses that differ only in letter case or encoding. Each would be its own source.

## Decision

- **Whole sentences only.**
  - When stored: `clipWhole` keeps the sentences that fit. A first sentence longer than the limit is kept whole up to twice the limit. One longer still is cut at a word with no "…", so it is never taken for finished.
  - When exported: `wholeSentences` drops a sentence that was cut (it ends in "…", or the text is near the limit with no closing mark) and keeps the whole ones before it. With none, a fact is left out and `background` uses its built sentence. No model completes a sentence. Short text with no full stop ("Founder and CEO") is whole.
  - A page's title loses a trailing "…" the site cut it with.
- **News is the 12 months before the answer was completed**, not before today, so a packet reads the same next year. `recent_news` holds those items. Older or undated ones are in `earlier_news`. With none in range, `background` and `gaps` say "No recent news found."
- **A fact is data and words.** `key`, `value`, `about` (`person` or `company`) beside `text`.
- **One address once.** `sameAddressKey`: percent-encoding read, lower-cased, no fragment, no trailing slash. The first form written is kept. It is used for every list of sources and when news items are grouped by link.

The schema stays `person-briefing/v1`: fields are added, none removed.

## Consequences

- A stored summary that was cut loses its last sentence in the packet, and a summary that was one cut sentence is replaced by the built one. A refresh stores a whole one.
- A summary can now be up to 600 characters when it is one long sentence.
- Lower-casing a whole address treats two pages that differ only in letter case as one. Some sites do tell paths apart by case; for those the second page is dropped from `sources`.
- "Recent" is fixed at 12 months. A quiet subject has an empty `recent_news` and its older coverage in `earlier_news`.
- An answer with no completion time (still running) counts back from now.
