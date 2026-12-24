# 0118. Run and Skip on the thread card in Claude: the person's press, queued for the dashboard

- Status: accepted
- Date: 2026-12-24

## Context

ADR-0117 let a user reply to a thread from Claude. It didn't let them do the thing most threads wait for: press Run or Skip on an action sua proposed. Shown such a thread, Claude said it couldn't apply the fix, then guessed at ways in (a reply that might apply it, a browser that might click it). `sua-show` said only that actions were "shown only".

Running a proposed action can change things (edit an agent, start a run). ADR-0114's rule for saves is that they take the person's own press on the card, through a tool the model never sees (`sua-app-apply`).

## Decision

- **The thread card has the buttons.** Each action still waiting shows its own label as a button, and Skip. One that changes something says so. Over stdio, to a client that draws the card, only.
- **`sua-app-act` is the card's call, not the model's** (visibility `["app"]`; turned off for a client that draws no card; not served over HTTP). It checks the action is still waiting and that sua is running, and queues the press (`mcp_batches`, kind `act`).
- **The dashboard carries it out as the same press in sua**: one shared function behind the Run and Skip routes and the queue, with the same atomic claim, so a card pressed in both places runs once. The thread gets a line saying it was pressed from the card in Claude.
- **A press is for now.** One the dashboard doesn't pick up within two minutes is dropped, never run late; the tool refuses outright when sua isn't running. A press can't be undone.
- **The card has a reply box**, which calls `sua-reply` (ADR-0117) with what the person typed.
- **Claude is told, and asked to follow.** After a Run or a reply from the card, the card puts a line in the chat as the user ("I pressed Run on … Tell me how it goes."), and Claude reads what happened with `sua-show` and `wait`.
- **`sua-show` on a thread says what the user can do**, ahead of the fenced data: reply through Claude; run or skip with their own press, on the card or in sua. It says Claude can't press, and that a reply of "go ahead" doesn't press either.

## Consequences

A thread can be cleared from Claude: read it, press Run or Skip, or say something else. The model still has no tool that runs an action. A host that draws no card gets the text and the link, as before. The line the card puts in the chat is the user's turn written by the card after their press; a host that doesn't take one leaves the note in Claude's context instead.
