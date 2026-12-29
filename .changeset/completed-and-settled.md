---
"@some-useful-agents/core": patch
"@some-useful-agents/cli": patch
"@some-useful-agents/mcp-server": patch
"@some-useful-agents/temporal-provider": patch
"@some-useful-agents/dashboard": patch
---

`sua-find` shows when each answer was last completed, and a thread stops saying it's your turn once its refresh has finished.

- Each written answer in `sua-find` has `completed` (when its last step or write-up ended, with your computer's offset) and its line says "completed Dec 29", so a stale briefing can be told from a fresh one.
- A thread stayed "waiting on you" after the update its card started had finished: the turn that proposed the card set it waiting, and nothing settled it again when the card ran. A finished card, and a finished update, now settle the thread: it stays your turn only if it still asks something (another card, a question). The reply's "waiting for you: …" chip goes with it.
