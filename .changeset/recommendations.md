---
"@some-useful-agents/core": minor
"@some-useful-agents/cli": minor
"@some-useful-agents/mcp-server": minor
"@some-useful-agents/temporal-provider": minor
"@some-useful-agents/dashboard": minor
---

"Find me X and recommend one" finishes on its own and leads with a decision.

Ask sua to choose and the answer now leads with what to buy, the runner-up and what to skip, each with a reason and what isn't confirmed, then a comparison table and sold prices (or a line saying none were found). The recommendation and the facts are rated separately, and the recommendation's rating drops when the pick's checks aren't confirmed. The search splits by variant (player, maker, era), looks once more for better ones after reaching its count, and notes facts without ranking. A step that can't start (a look-up with no agent) is skipped and stated as a gap instead of waiting at "to do", and a vague ask says what it assumed.
