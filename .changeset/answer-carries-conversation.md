---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/dashboard": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
---

An answer asked for in a conversation starts from what that conversation already found.

Asking for an answer partway through a conversation used to pass only a one-line summary, so the answer asked for "prior research from this thread" and searched again for sources sua had just cited. Now what was said comes with it, as something you gave it that sua reads before any step runs (sua's lines marked as not checked), and each page sua cited goes in as a source not checked yet. The find step is asked to read those pages and file what they actually say, and the answer can't cite one until its check finds the quote on the page. A drafted need for the conversation itself is dropped, and the drafter sees the conversation too. Ask a question now takes up to 4,000 characters.
