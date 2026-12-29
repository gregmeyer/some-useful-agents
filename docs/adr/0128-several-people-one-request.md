# 0128. Several people in one request: the budget first, then one ID

- Status: accepted
- Date: 2026-12-29
- Amends: [0115](0115-mcp-ask.md)

## Context

Preparing for a week of meetings means briefing several people. Asked one at a time from Claude, each briefing was its own `sua-ask`: nothing said what they would cost together before they started, a person who already had a briefing got a second one unless Claude looked first, and there were as many IDs to follow as people.

## Decision

- **`sua-ask` takes `people`, one to five.** Each is a person as in the single form: a name, a LinkedIn profile, a company, and nothing else.
- **The budget is stated before anything starts.** A call without `start: true` queues nothing. It returns, per person, what would happen (a new briefing; a refresh of the briefing already on that profile; or left as it is, when that one is running or unwritten) and the most the request could spend: the per-question budget times the number that would run. Claude tells the user and calls again with `start: true` when they agree. Two calls, so a spend of several budgets is never started by one.
- **Each person is their own request**, made by the dashboard as a single ask or refresh is. Nothing new runs in the MCP server, and each briefing is an ordinary answer afterward.
- **One more request is their group.** It holds their IDs and is marked ready as it is created, so the dashboard never tries to make it. `sua-show` on it lists where each one is; its wait returns when any of them has news and ends when none has more coming.
- **The budget is read from the settings file** (`.sua/llm-settings.json` in the data directory) by the stdio server each time, with the built-in default when it can't be read. The server started inside the dashboard's process uses the default unless given the setting.
- **Five is the limit**: enough for a day of meetings, small enough that the total is a number a person will read.

## Consequences

- The total is a ceiling, not an estimate: a briefing usually spends well under its budget.
- There is no single undo for a group. Each new briefing has its own undo ID, listed in the reply; a refresh has none.
- A person with no LinkedIn profile is always a new briefing: there is nothing to find an existing one by.
- Calling again with the same people makes a second group request over the same children; the children are not duplicated.
