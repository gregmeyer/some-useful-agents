---
"@some-useful-agents/core": patch
"@some-useful-agents/cli": patch
"@some-useful-agents/mcp-server": patch
"@some-useful-agents/temporal-provider": patch
"@some-useful-agents/dashboard": patch
---

A notebook step given sua's site reader as its agent is a read step.

A step saved as a find step with the site reader as its agent ran the reader without the page's address, so it failed before starting ("Missing required input URL") on every try. Such a step is now read as a read step wherever steps are loaded or saved, so the reader gets the page from the step or the question; notebooks already saved that way are fixed when they load.
