---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

Faster answers, and sua in Claude in one command.

- **Answers come sooner.** A find step that has most of what it looks for (60%, at least 3) goes on to the next step instead of searching again for the last one or two, when a write-up follows; on a real briefing those top-up tries were 2.3 of its 7.7 minutes. The finder's searches now run all at once instead of three at a time.
- **Claude follows a new answer for you.** `sua-show` takes `wait` (up to 50 seconds): it replies as soon as there's news and says what sua has so far (each step, the facts learned, the latest pages found). After `sua-ask`, Claude calls it until the answer is written, so you hear first findings in a minute or two without asking again.
- **`sua mcp connect`** adds sua to Claude Desktop and Claude Code in one command, with full paths to this Node, this sua and your data folder (`--print` shows what it would add and changes nothing).
