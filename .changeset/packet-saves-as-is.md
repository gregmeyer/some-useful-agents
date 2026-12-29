---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

A person briefing's packet can be saved to a contact record without changing a word.

- No sentence is cut off. A summary or fact kept at the 300-character limit is stored in whole sentences (a long first sentence is kept whole), and a packet drops any sentence an earlier version cut with "…".
- "What's new" is only from the 12 months before the answer was completed. Older or undated items are in the new `earlier_news`; with none recent, the packet says "No recent news found."
- Each fact is data as well as words: `key`, `value` and `about` (person or company).
- Sources that differ only in percent-encoding or letter case appear once.
- New in core: `clipWhole`, `wholeSentences`, `sentenceEnds`, `sameAddressKey` (ADR-0126).
