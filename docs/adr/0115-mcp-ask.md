# 0115. Claude may start a new answer: queued for the dashboard, one undo, never twice

- Status: accepted
- Date: 2026-12-23

## Context

ADR-0114's app tools let Claude find, show and open answers, suggest tags and add notes. They can't ask a new question: told "make me a new answer", Claude had to send the user to sua. ADR-0114 also says the stdio server starts nothing, and that a save needs the user's press on the card.

Starting an answer isn't a save of the user's words. sua drafts the answer from the question (an LLM call, about a minute), makes it, and researches it: web reads and checks that spend from the question's budget. Only the dashboard does that; the MCP server shares the database and nothing else. `notebook-create` (HTTP) already queues requests for the dashboard to make (`notebook_requests`), so a second way to create answers wasn't needed.

## Decision

- **`sua-ask` queues; it doesn't make.** It checks the question (3 to 1,000 characters; over the limit is an error, not a silent cut), cleans up to 3 tags with the existing tag rules, and queues an `ask` with `start: true` in `notebook_requests`. The dashboard drafts it, makes it, adds the tags and starts its research, as for `notebook-create`. It returns at once with `rq:<request id>`, a new ID kind, and an undo ID. The answer's own `nb:` ID exists only once it's made; `sua-show rq:…` says how it's going (queued, drafting, then the answer's status and `nb:` ID) and `sua-find` lists asks still being made first.
- **Claude may start it without a press.** The user asks for it in the chat; the tool description says never to use it unasked or for something Claude can answer itself, and to ask for a topic when none is given. Claude Desktop's own tool approval, the per-question budget and undo are the guards. Over HTTP the person's tool policy for `notebook-create` applies too. This changes ADR-0114's "the stdio server starts nothing": it still runs no agent itself, but it may queue research.
- **Never two answers for one question.** A question's key is its words, lower case, without punctuation. Asking the same again while it's unfinished, or within 10 minutes of it being made, returns that request (and its undo ID) instead of a new one.
- **An answer that already covers it holds the ask.** `similarNotebooks`' same-topic matches only (not same-kind), archived ones included and marked: nothing is queued, the reply lists them, and `anyway: true` asks again regardless. Unlike `notebook-create`, there's no hold for a template that fits.
- **sua may not be running.** The dashboard writes a heartbeat while it watches the queue (every 4 seconds), so the reply can say "sua will start it within a minute" or "saved; it starts when sua opens". An ask still queued after a day is given up as failed: nothing ever stacks up to fire at once.
- **Undo is a request too.** Still queued: the MCP side cancels the row atomically; nothing was made. Claimed or made: it records an undo the dashboard carries out on its next look (stop the steps, then delete the answer). It refuses, from either side, when the answer is written (archive it in sua instead) or the person has touched it since it was made: a note or decision by them, or a change to its title, statement, tags or given inputs compared with a snapshot taken when it was made. sua's own work on it doesn't count. If research had already begun, what it fetched goes with the answer.
- **It gets a conversation, as an ask in sua's bar does.** When the dashboard picks it up, it opens an inbox conversation titled for the answer: the question as the person's turn, then sua saying it was asked from Claude and that it's being drafted. Once made, that is the answer's own conversation (its greeting and step updates come there) and the thread it was asked in. A draft that fails, an undo carried out, and an undo refused are each said there too. It replaces the "an answer was started for you" note that `notebook-create` posts.
- **The question is data.** It's stored as the ask and only ever shown back inside the data fence.
- **find and show say where an unwritten answer is:** not started, researching (a step running or done), failed (a step stuck with nothing written), or answered. The card and panel show that instead of "not answered yet".

## Consequences

From Claude, a user can ask sua a question and follow it to its answer without opening sua, and take it back while it's new. Because it's queued, nothing happens until the dashboard runs, and the reply says so. A URL in the question is read by the dashboard when it drafts (as for an ask from sua's bar). An undo asked while sua isn't running waits until it is. Unlike an ask from sua's bar, the question and the answer share one conversation (the bar keeps the conversation you asked in and the answer's own apart), and it carries nothing said before: the chat with Claude stays in Claude.
