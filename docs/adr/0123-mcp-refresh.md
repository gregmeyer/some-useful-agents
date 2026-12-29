# 0123. Refreshing an answer from Claude updates it in place

- Status: accepted
- Date: 2026-12-28

## Context

A user asked Claude to refresh a person briefing. No MCP tool did that. `sua-ask` found the existing answer and started nothing, so Claude called it again with `anyway: true` and got a second answer: a new ID, a new conversation, the first one left as it was, and nothing saying what had changed between them.

The dashboard already updates an answer in place (`updateBriefing`, the **Update it** button): its finished profile, read, find and write steps run again, source and check steps run only on what is newly found, and sua posts "What's new since…" in the answer's conversation. Nothing in the MCP queue reached it.

## Decision

- **A new tool, `sua-refresh`, taking an answer's ID.** Not a flag on `sua-ask`: a refresh has no question, and a separate tool lets the description say when to use which.
- **It queues, like `sua-ask`.** The MCP server never runs research. It writes a `notebook_requests` row with `refresh: <notebook id>`; the dashboard claims it and calls `actOnStep(…, 'update')`, the same path as the button, so the card and the "what's new" message land in the answer's conversation. With only one step that can run again it calls that step's own again. The request then points at the existing answer, so `sua-show` on its `rq:` ID follows it as it follows a new one.
- **Same answer.** No notebook is created, no conversation opened, nothing recorded for undo. The tool says it can't be undone.
- **Refused with a reason** when the answer is gone, archived, not written yet, or being researched. A second call within ten minutes returns the refresh under way (`refreshKey`).
- **A refresh under way is followed, though the answer reads as written.** A written answer has no step marked running during an update, so `sua-show` would call it finished and `wait` would return at once. `refreshUnderWay` reads the request, the step runs started since it, and the conversation: it is under way from the moment the dashboard starts it until sua posts "Updated …", or no step has run for three minutes, or 45 minutes pass. A step run left open for over 15 minutes (a restart) doesn't count as running. While it is under way `sua-show` says so first, says what's below is from before, and `wait` returns as each step finishes.
- **What changed comes from the conversation.** `sua-show` on a written answer reads the latest "Updated …" message sua left in its thread and gives it as "Changed in the last refresh".
- **Claude is told which tool is which**: in the server instructions, and in `sua-ask`'s reply when an answer already covers the question.
- A refresh request is not listed by `sua-find` among answers being made (`pendingAsks` leaves it out): the answer itself is already listed.

## Consequences

- A refresh spends from the answer's own budget and can be refused for it, like the button.
- The "what changed" block depends on the wording of the dashboard's update message (`Updated **…**`). A test pins it on the MCP side.
- A single-step answer's refresh (search again) doesn't post a "what's new" summary, so its changed block is absent.
- Over HTTP, the `sua-ask` tool policy rule also governs `sua-refresh`.
