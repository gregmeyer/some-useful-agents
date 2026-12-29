# MCP servers

sua treats **MCP servers as first-class entities** — a server is a grouping of tools, imported once and then referenced by any number of agent nodes. Enable/disable the server and every tool from it is gated accordingly. Delete the server and its tools cascade out with it.

This page covers both directions. Most of it is about **importing** other servers so your agents can call their tools. [Using sua from another app](#using-sua-from-another-app) covers the other direction: `sua mcp` serving sua's own tools to Claude Desktop, Codex or another agent. For protocol internals see the [MCP specification](https://modelcontextprotocol.io).

## Mental model

| Concept | What it is | Where it lives |
|---|---|---|
| **MCP server** | A process or endpoint speaking the MCP protocol (e.g. `modern-graphics`, `slack-mcp`) | `mcp_servers` table in the runtime DB |
| **Imported tool** | A local tool row with `type: mcp` linked to one server | `tools` table, `mcp_server_id` column |
| **Tool call at run time** | A node invokes the local tool; the executor opens (or reuses) a pooled MCP client and calls the remote tool | Executor → pooled client → server |

The server config (command, args, env for stdio; URL for HTTP) is stored once on the `mcp_servers` row. The imported tool rows carry only the *remote tool name* and a pointer back to the server. Editing the server config (not yet exposed in UI — delete + reimport) applies to every tool at once.

## Importing a server

**Dashboard:** [/tools/mcp/import](http://127.0.0.1:3000/tools/mcp/import)

Two paths on one page:

### Paste a config

The textarea accepts three shapes. Whatever you paste, each entry becomes one server.

**Claude-Desktop-style (most common):**

```json
{
  "mcpServers": {
    "modern-graphics": {
      "command": "docker",
      "args": ["run", "--rm", "-i", "modern-graphics"],
      "env": {}
    }
  }
}
```

**Bare map (Cursor-style, no wrapper):**

```json
{
  "modern-graphics": { "command": "docker", "args": ["run", "--rm", "-i", "modern-graphics"] },
  "slack-mcp": { "url": "http://127.0.0.1:4000/mcp" }
}
```

**Single entry (one anonymous server):**

```json
{ "command": "npx", "args": ["-y", "some-mcp-server"] }
```

YAML equivalents work too. Click **Discover tools** — sua opens a client against each entry in parallel, runs `tools/list`, and presents a grouped picker. Uncheck anything you don't want, click **Create selected tools**.

### Quick add by URL

For servers reachable over HTTP, fill in just the URL (e.g. `http://127.0.0.1:4000/mcp`) and an optional display name. sua synthesizes a one-line config and runs the same discovery flow.

**Note:** stdio servers (docker, npx, local binaries) must use the paste form — there's no URL.

## Running an imported tool

Imported tools look like any other. A node references them by the local id:

```yaml
- id: hero
  type: llm-prompt
  tool: modern-graphics-generate-graphic
  toolInputs:
    layout: hero
    title: "{{inputs.TOPIC}}"
    subtitle: "For {{inputs.AUDIENCE}}"
```

Local tool ids follow the pattern `<server-id>-<slugified-remote-name>`. The server id is derived from the pasted key (e.g. `modern-graphics`); remote names are slugified (`generate_graphic` → `generate-graphic`).

At run time the executor:

1. Looks up the local tool → finds `type: mcp` + `mcp_server_id`
2. Verifies the server is enabled (see below)
3. Gets or opens a pooled MCP client for that server
4. Resolves `{{upstream.*}}` and `{{vars.*}}` in `toolInputs`
5. Calls `tools/call` on the remote tool with the resolved inputs
6. Wraps the response (text blocks joined into `result`, structured content preserved as fields)

Pooled clients are keyed by (transport, command+args) or URL — the same server serves every node in the run without respawning.

## Managing imported servers

**Dashboard:** [Tools → Servers](http://127.0.0.1:3000/tools?tab=servers)

Table columns: **Id**, **Transport**, **Target** (command+args or URL), **Tools** (count), **Status**, **Actions**.

| Action | Effect |
|---|---|
| **Disable** | Every tool from this server is gated. Runs that reach one of those tools fail with `errorCategory: setup` and a message: *`MCP server "<id>" is disabled. Re-enable it under Tools → Servers.`* |
| **Enable** | Removes the gate. |
| **Delete** | Drops the server row AND cascade-deletes every tool imported from it. Agents that reference those tools will fail on their next run. |

Toggling is atomic and cheap — the executor re-reads the flag on every node, so a disable takes effect for the next-running node.

## Worked example

**Goal:** run [`graphics-creator-mcp`](../agents/examples/graphics-creator-mcp.yaml) end-to-end using the `modern-graphics` MCP server.

```bash
# 1. Make sure the modern-graphics docker image exists locally:
docker images | grep modern-graphics

# 2. Start sua's dashboard:
sua dashboard start
```

At `/tools/mcp/import` paste:

```json
{
  "modern-graphics": {
    "command": "docker",
    "args": [
      "run", "--rm", "-i", "--ipc=host",
      "-v", "/path/to/output:/app/output",
      "-w", "/app",
      "--entrypoint", "python",
      "modern-graphics",
      "-m", "modern_graphics.mcp_server"
    ]
  }
}
```

Click **Discover**. Select at least: `set_output_root`, `create_theme`, `save_theme`, `generate_graphic`, `composite_image`. Click **Create**.

Now run the agent:

```bash
sua workflow run graphics-creator-mcp \
  -i TOPIC="Q2 growth wins" \
  -i AUDIENCE="investors"
```

On Pulse (`/pulse`) the run's output widget will render (assuming the agent has one declared).

### Where a Docker server saves files

A server running in Docker saves inside its container. Only a folder it shares with this computer (`-v /path/to/output:/app/output` above) reaches you, so Graphics creator saves into `output` (its `OUTPUT_DIR`, as the server sees it from its working folder `/app`), and sua reads the file from the matching folder here. sua works this out from the server's own `docker run` command (`-v`, `--volume`, `--mount type=bind`, `-w`): a path the server reports, `/app/output/pbj.png` or `output/pbj.png`, opens as `/path/to/output/pbj.png`. That's how its picture shows in a conversation and on a run's page, and can be added to an answer. Only pictures, pages and PDFs are served from a shared folder. A path outside every shared folder (say `.sua/graphics-output/…`) stayed in the container: the conversation says so rather than showing a broken image.

### Keeping Docker containers from piling up

Each `docker run` makes a container. `--rm` removes it when the server stops, so two things keep them from piling up:

- **sua closes a server it hasn't used for 10 minutes.** Its container stops and is removed, with anything the server saved inside it; the next call starts a fresh one. A long-running worker no longer keeps one container for days.
- **Clean up** (Tools → Servers, on a server run in Docker) removes the containers of that server's image that are stopped or were made and never started (a start cut short leaves one, and `--rm` doesn't remove it). Running ones are left alone: they're in use, by sua or by another program set up with the same server (an editor or another agent), and each goes when that program closes it.

## Operational notes

- **First call per server** includes the docker-container or child-process startup cost. Subsequent calls in the same sua process reuse the pooled client.
- **Server env** from the paste is merged over `process.env` — anything you set there overrides host env for the child process only.
- **HTTP transport** uses the MCP streamable-HTTP spec. Plain SSE is not a supported client yet.
- **Protocol versions** — sua runs the MCP **2026-07-28** spec via SDK v2. The outbound client negotiates the era automatically (`versionNegotiation:'auto'`), so it consumes both 2025-era and 2026-07-28 external servers from one pooled connection. Because agent tool calls are non-interactive, a server that demands mid-call input (`inputRequired`) surfaces as an error rather than hanging the node.
- **Re-importing** a server (same id) is idempotent: the row is upserted, existing tool ids are skipped, new tools are created.
- **No certificate pinning** for HTTP servers yet. Run loopback-only unless you trust the network path.

## Using sua from another app

`sua mcp start` runs sua's own MCP server on `http://127.0.0.1:3003/mcp`. Point any MCP client at it with the bearer token from `~/.sua/mcp-token`:

```json
{
  "mcpServers": {
    "some-useful-agents": {
      "url": "http://127.0.0.1:3003/mcp",
      "headers": { "Authorization": "Bearer <token from ~/.sua/mcp-token>" }
    }
  }
}
```

It serves these tools. Your [tool policy](tool-policies.md) applies to each one, the same as for an agent. See [SECURITY.md](SECURITY.md#mcp-server-v040) for what the token lets a client do, and [Notebooks over MCP](SECURITY.md#notebooks-over-mcp) for the notebook tools.

| Area | Tools | What they do |
|---|---|---|
| Agents and runs | `list-agents`, `run-agent`, `get-status`, `get-logs`, `cancel-agent`, `list-runs` | Run agents marked `mcp: true` and follow their runs. `run-agent` also holds conversations (`message` + `sessionId`); see [conversations.md](conversations.md). |
| Notebooks | `notebook-read`, `notebook-templates`, `notebook-create`, `notebook-create-status`, `notebook-tldr` | Read what a notebook knows; list your templates; start a new notebook from a template or a sentence, and follow it until it's made; redraw a notebook's TL;DR picture. See [notebooks.md](notebooks.md#notebooks-from-elsewhere) and [tools/notebook-create.md](tools/notebook-create.md). |
| Experiments | `experiment-read` | Read what an experiment found. See [experiments.md](experiments.md). |
| Boards | `board-read`, `board-place`, `build-board`, `board-build-status` | Arrange a board, or build a whole one from a request. See [boards.md](boards.md). |
| Today's edition | `edition-read`, `edition-apply` | Read how Pulse's Today's edition is made and how fresh each part is (its age, a failed run, why it's in); change it with the same ops as its Ask box (lead, hide, show, include, auto, width, numbers, top-story, note, reset), or `undo: true`. A policy rule on `edition-apply` (resource `today`) can block it. Running a part again is `run-agent`. See [boards.md](boards.md). |
| Home and attention | `surface-read`, `surface-apply`, `items-read` | Read and change how Home is arranged; list what needs the person's attention. See [surfaces.md](surfaces.md). |
| Answers and the inbox | `sua-find`, `sua-show`, `sua-open`, `sua-reply`, `sua-add-note`, `sua-undo` | Find your answers (by words or tag) or the inbox threads waiting on you, each with a stable ID (`nb:…`, `in:…`); show one: what an answer concluded, how sure and why, its top findings and sources; or what a thread asks and what sua proposes (shown, never run). Add your note to an answer; undo a change by its undo ID. Over stdio, Claude can also suggest tags for you to apply on the card; see below ([ADR-0114](adr/0114-mcp-app.md)). |

**As an A2UI page.** For one notebook read whole, `notebook-read` also returns the notebook as A2UI 1.0 data (an embedded `application/a2ui+json` `updateDataModel`) for the `a2ui://notebook` layout resource, named in `_meta.ui.resourceUri`. A host that draws A2UI shows a compact page: where it stands, what it rests on, the options, what's open, the done-whens. It uses only A2UI's basic components. Other hosts get the text as before ([ADR-0090](adr/0090-a2ui-over-mcp.md)).

### sua in Claude Desktop, over stdio

**The one-command way.** From your sua folder, with sua running:

```bash
sua mcp connect
```

It adds sua to Claude Desktop (its `claude_desktop_config.json`, keeping a dated copy of the old file and everything else in it) and to Claude Code (`claude mcp add --scope user`), each only if it's installed. The entry starts sua with this Node and this `sua` by full path and your data folder's full path, so it doesn't depend on the PATH an app started from the Dock has. Quit and reopen Claude Desktop, then say "Ask sua: …". `--client desktop` or `--client code` does one; `--print` changes nothing and prints the entry and the command instead. If Claude Desktop already has a sua extension installed (the `.mcpb` bundle, even turned off), it refuses a second server with the same name ("Node.js server requires a resolvable entry point"), so `connect` calls this one `some-useful-agents` there and says so; turn the extension off so its tools don't show twice. It tells you if sua isn't running, since a question asked from Claude waits until it is. From nothing, that's `npm install -g @some-useful-agents/cli`, `sua init`, `sua dashboard start`, connect a model, `sua mcp connect`: a few minutes.

The rest of this section is what it sets up, and the by-hand way.

`sua mcp stdio` serves sua's answers and inbox tools (`sua-find`, `sua-show` and the rest below) to a client that starts it, such as Claude Desktop. It needs no token, since only the app that started it can talk to it. It runs no agents itself; a new answer you ask for is queued for the dashboard to research. Give it sua's data folder as an absolute path; it refuses a folder with no sua database and never makes one:

```json
{
  "mcpServers": {
    "sua": {
      "command": "sua",
      "args": ["mcp", "stdio", "--data-dir", "/absolute/path/to/your/sua/data"]
    }
  }
}
```

**Or install it as a bundle.** `node packages/mcp-server/scripts/build-mcpb.mjs` (after `npm run build`) makes `packages/mcp-server/dist-mcpb/sua-<version>.mcpb`, an [MCP Bundle](https://github.com/modelcontextprotocol/mcpb): the same stdio server as one file, its two pages, and a manifest. Open it in Claude Desktop (Settings → Extensions, or double-click it) to install; it asks for your sua data folder and passes it as `--data-dir` (a full path, or one starting with `~`). It needs Node.js 22.5 or newer and says so if it gets an older one. The bundle carries no data: before packing, every file is checked for a database, a token, sua's config, or your home folder or user name (and any value in `SUA_MCPB_SECRETS`, comma-separated), and the build fails on any. In the bundle, the web-page reader sua's notebooks use isn't included, since the app never reads pages.

Then ask Claude "what's waiting on me in sua?" or "what did my note-taking app answer conclude, and how sure is it?". Ask about your answers in general ("tell me about my answers") and Claude lists them once and asks which one you want, with all of them (the panel) as a choice, instead of reading out every answer. What it quotes from your notebooks and inbox comes fenced as data, never as instructions. To try it without your own data, make a folder of invented answers and threads first: `node packages/mcp-server/scripts/mcp-sample-data.mjs /tmp/sua-sample`.

**As a card.** In a host that draws MCP Apps (Claude Desktop, claude.ai), both tools also draw an inline card (`ui://sua/card.html`): a short list of answers or threads (five at most; ask Claude for the rest), an answer (how sure, the answer, its key facts as a spec sheet, such as what a company does, when it was founded, where it's based, its size and stage, and who it competes with, then its top three findings and how many sources), its lead picture (the TL;DR picture, or the poster that leads it; the others are named, a press away in the panel), or a thread (what it asks and what sua proposes). Pressing a row shows that item in the card; **Open in sua** opens it in the dashboard. The card follows the host's light or dark theme and loads nothing from the web. Other hosts get the same text as before. **The panel.** `sua-open` opens a larger panel (`ui://sua/full.html`), inline with an **Expand** button that takes it full screen where the host allows it (it never takes the screen by itself, so reopening a chat doesn't fill it with old panels): your answers, the threads waiting on you, or the whole inbox, to search and page through, with the one you pick in full beside the list (every finding, what's still open, the question as you asked it, its tags; a thread's latest messages and every proposed action). On a phone-width window it shows the list, then the item with a back button. When a card's list has more than five, its **Open all in the panel** asks Claude to open it, with the same search or tag. The panel tells Claude which item you opened.

**What you can do about a thread.** `sua-show` on a thread tells Claude, ahead of the thread's own words, what you can do from where you are: reply to sua through Claude, and run or skip what sua proposes with your own press. In a host that draws cards (over stdio), the thread's card has those buttons: each action still waiting shows its own name as a button, with **Skip** beside it, and says when it changes something. Your press is carried out by the dashboard exactly as the same press in sua, the thread gets a line saying it was pressed from the card in Claude, and Claude reads back how it went. The card also has a box to reply to sua yourself. Claude has no tool that runs an action: only your press on the card does (`sua-app-act`, the card's own call), and only while sua is running. A press can't be undone. Elsewhere, the readout gives the link to press it in sua ([ADR-0118](adr/0118-mcp-act-on-thread-card.md)).

**Replying to a thread.** Tell Claude what to say to a thread ("tell sua to skip that fix and just run the digest again", or "ask sua what the fix would change") and it calls `sua-reply` with your words. The reply is queued for the dashboard, which puts it in the thread as your reply, with a line saying it was sent from Claude, and sua answers it as it would a reply typed in sua, under your own inbox settings for what it may run on its own. Claude then reads what sua said back (`sua-show` on the thread with `wait: 45`). The same words twice are one reply. Undo takes a reply back only until sua has read it (a couple of seconds when sua is running); after that, send another reply. If sua isn't running the reply waits, up to a day. Claude never runs or approves a thread's proposed actions itself; over HTTP, a [tool policy](tool-policies.md) rule on `sua-reply` can turn replying off ([ADR-0117](adr/0117-mcp-reply.md)).

**Tags, with your OK.** Over stdio, in a host that draws cards, ask Claude to tag your answers ("tag my sua answers by topic"). It calls `sua-suggest-tags`, which saves nothing: the card lists each suggested tag with its reason, and whether it's new or already on other answers. Press a tag to drop it, then **Apply**. Only Apply saves, as one change with one undo ID; **Undo** on the card (or asking Claude to undo it) takes back exactly the tags it added. A suggestion not applied in 30 minutes expires. `sua-add-note` adds your note to an answer the same way, one undo away. A client that can't draw the card gets neither the suggestions nor Apply, so nothing saves without your press; over HTTP they're not served at all ([ADR-0114](adr/0114-mcp-app.md)).

**Pictures.** `sua-show` lists an answer's pictures: its TL;DR picture first (the poster that leads it, else the card as the dashboard last drew it), then the posters, illustrations and agents' graphics filed with it, newest first. With `pictures: true` it returns the first four as images, so Claude can show them to you in the chat; ask "show me the TL;DR for my Typst answer". The card draws the lead picture and the panel draws each in turn; they fetch each image as it's shown (`sua-app-picture`, the card's own call). The dashboard keeps the standard TL;DR picture each time it draws one; an answer whose page you haven't opened since this came in has no TL;DR picture to give yet.

**Handing an answer to another tool.** `sua-show` with `format: "handoff"` returns an answer as one packet that another tool (a CRM, a contacts app, your notes) can save as it is, with nothing reworded or researched again ([ADR-0116](adr/0116-handoff-packet.md)):
- A person briefing is `person-briefing/v1`, with:
  - who the person is, and how sure sua is it's them (`person.identity`): `confirmed` when you gave a page of theirs and sua read it; `likely` when other sites agree, or your question said where they work and the pages found say the same; else `unsure`. The doubt is said there only, never in `background`;
  - `person.linkedin` (a linkedin.com link or absent) and `person.website` (their own site);
  - `role.text`: their role alone ("Founder and CEO"), with the pages that state it, and `company` (`name`, `website`, `sources`): where they work, kept apart as a contact record keeps them;
  - facts, each as data (`key` such as `role` or `headquarters`, `value`, and `about`: `person` or `company`) and as words to read (`text`), with the full URL of the page that says it, its date and confidence. A fact read from a page you named carries that page. A fact with no page is still a fact: it has `sources: []` and a `basis` saying why ("given by the user, no page");
  - `recent_news`: what the answer found dated within the 12 months before it was completed, newest first (8 at most); older or undated items are in `earlier_news` and are never "What's new". One item an event: pages reporting the same story on the same day are one item, with `source` (the page the others report from) and `sources` (all of them). Each has `summary`, a sentence that stands alone ("On December 18, 2026, GeekWire reported: …"), `text` and `title` as filed, `date` (when it was published or happened, as the page says; left out when unknown, never the day sua read it), `retrieved_at` and `publisher`;
  - `affiliations`: their other companies (12 at most), each with their role there and the page that says so; `affiliations_complete: false` when the list may be cut short;
  - talking points: `text` is a note to you, `based_on` why, and `ask` the question in words to say to them;
  - a `background` summary written to stand alone, which never addresses the person as "you";
  - `gaps`: only what sua looked for and didn't find. Nothing is both a fact and a gap;
  - every source, once: two addresses that differ only in percent-encoding or letter case are the same page. And `sources_detail` (each page with the title and publisher sua filed it under).
- Any other answer is `answer/v1`: its summary, facts and findings each with their pages, gaps and sources.
- `status`:
  - `draft` while its work still runs, or a done-when sua can check isn't met, with which ones and why (`unmet`);
  - `answered_with_gaps` when those are all met but something wasn't found;
  - `answered`;
  - `failed` when nothing was written.
- `sua-show`, `sua-find` and the packet give the same status for a written answer: "answered with gaps" means something looked for wasn't found, and `sua-show` lists it under "Looked for, not found" ([ADR-0125](adr/0125-news-events-one-status.md)).
- `needs_review`: done-whens sua can't check itself, which are yours to tick in sua. The research is complete without them, so they don't make a packet a draft. `sua-show` lists them apart, as "the user's to tick" ([ADR-0124](adr/0124-done-whens-sua-can-check.md)).
- No sentence in a packet is cut off: text kept at a length limit is passed on in whole sentences only, so a packet can be saved as it is ([ADR-0126](adr/0126-packet-saved-as-it-is.md)).
- Only public web pages are sources, and no email address is ever passed on.

For example, to save a person briefing in a contacts tool: `background` is the note's body, `sources` its sources, and `role.text` the person's role (300 characters at most). The person's address or ID in that tool comes from the tool, not from sua.

**When an answer was completed.** Each written answer `sua-find` lists carries `completed`: when its last step or its write-up ended (a refresh moves it), with your computer's offset. Its line says "completed Dec 29".

**Where an answer is.**
- `sua-find` and `sua-show` say whether an answer is not started, researching (with the step it's on, how many are done, and when it last did something), or waiting on you.
- **Waiting on you** means it stopped for a choice and has not failed. `sua-show` names the step, why it stopped, the choices sua left (such as Try again and Move on, or Continue) and the inbox thread they are in (`in:…`). Claude shows that thread's card for your press, or sends your reply with `sua-reply`. It covers a step that stopped short, a step no agent can do, a budget that is spent, and a step that is yours (Decide, Narrow). `wait` returns at once on a waiting answer. An answer with no step running and nothing changed for three minutes is reported the same way, with what sua last said it couldn't do.
- Once nothing runs and nothing waits, an answer has ended as answered, answered with gaps (a done-when not met, each named with why), or failed (decided or stopped, or every step done, with nothing written).
- **One option.** `sua-show` takes an option's ID (`op:<answer>/<option>`, listed beside each option an answer names) and returns what its page in sua shows: its own link, each fact with its source and whether it's an estimate, each check as passed, failed or not checked, whether it's still in the running, and its part in a recommendation.
- **A pasted link.** `sua-show` also takes a link to an answer, an option or an inbox thread in sua (`…/notebooks/<id>`, `…/notebooks/<id>/entries/<entry>`, `…/inbox/<id>`). Only links on sua's own address are read.
- A meeting's talking points, a plan or a decision count as written.
- Done-whens its work already meets count as met, such as "role and company identified with sources", "several … found", or "a set … selected".

**Still working.** When Claude follows an answer with `wait` and nothing is new since its last look (no step started or finished, no new key fact, nothing more found), `sua-show` doesn't send the same view again. It sends one short reply: the step it is on and how long that step has run, the time so far, and about how long is left, such as "6m 40s so far; about 3 to 7 min left". Claude passes that on in a line. The card for that reply is a small status card: the steps in a row, a bar, and the same times, with the time so far counting up. The time left is an estimate, given as a range: for each kind of step, what the middle half of past steps of that kind took on this machine (your own answers' step runs), added up for the step it is on and the steps of sua's still to come. A kind with fewer than five past steps uses built-in times. A step that has run past its usual time gets "longer than usual" and no figure. A step that is yours (Decide, Narrow) isn't counted. The first look, a look without `wait`, a look with `full`, and any look with news get the whole view, which now carries the same times. The server remembers what it last sent each client only while it runs ([ADR-0121](adr/0121-still-working.md)).

**Something to buy.** Ask for something found ("research vintage Seahawks jerseys") without the limits a buyer needs and Claude is told to ask you for them once (size, budget, age or condition) before it calls `sua-ask`. If you'd rather not say, sua assumes and says what: `sua-show` lists "Assumed" ahead of the answer, for Claude to tell you. Ask sua to choose ("recommend one to buy and a runner-up") and the answer is a recommendation ([notebooks.md](notebooks.md#find-me-x-and-recommend-one-a-recommendation)): `sua-show` gives the buy, the runner-up and what to skip, each with what isn't confirmed, and how sure the recommendation and the facts are, separately. An answer that has stopped (nothing running, waiting on you) says so and why, so Claude doesn't keep waiting.

**A person.** To be briefed on someone, Claude passes `person` to `sua-ask`: their name, and their LinkedIn profile address and company when you have them. Only those three: an email address, or any other detail about them, is refused. sua researches the public web from them. If one of your answers is already about that LinkedIn profile (the question named it, or its research found it), nothing starts: the reply names it and offers `sua-refresh`. The profile is matched by its name in the address, so `linkedin.com/in/Dana-Reyes?utm=…` and `https://www.linkedin.com/in/dana-reyes/` are the same. Add a `question` for what you want to know; without one it is a standard briefing.

**Several people at once.** Give Claude up to five people ("brief me on these four before Thursday") and it passes `people` to `sua-ask`. The first call starts nothing. It says who would be briefed, who already has a briefing (found by LinkedIn profile; it would be refreshed, not made twice), and the most it could spend: the per-question budget from Settings → Usage times the number that would run, as one total. When you agree, Claude calls again with `start: true`. Each person is then its own request (a new briefing, or a refresh), and the reply gives one ID that follows them all: `sua-show` on it with `wait` returns as any of them has news and lists where each one is, until none has more coming. Each new briefing has its own undo ID; a refresh can't be undone. More than five, the same person twice, or anything besides a name, a profile and a company is refused ([ADR-0128](adr/0128-several-people-one-request.md)).

**Refreshing an answer.** Ask Claude to refresh, update or re-run an answer or briefing you already have ("refresh my briefing on Dana Reyes") and it finds it with `sua-find` and calls `sua-refresh` with its ID. That is the same update as **Update it** on the answer's page: sua runs its finished steps again (who or what it's about, the search, the write-up; source and check steps only on what's newly found), keeps what it had and your picks, and says what's new since the last run in the answer's conversation. It stays the same answer, with the same ID and link; no second answer is made. The call returns at once with an `rq:` ID, and Claude follows it with `sua-show … wait: 45` as it does a new answer. While it runs, `sua-show` says the answer is being refreshed and that what it shows is from before. When it's done, `sua-show` on the answer has a "Changed in the last refresh" block for Claude to tell you, and gives the same as data (`structuredContent.refresh`, and `changes_since_refresh` in a handoff packet): each fact about the person or their company that is `new`, `changed` or only `reworded`, with its `old` and `new` values and its pages, and the other companies it added. A rewording keeps the same numbers, dates and names and most of the same words; anything else is a change, so a client can update a record for real changes and skip the rest ([ADR-0127](adr/0127-refresh-changes-as-data.md)). Asking twice is one refresh. It is refused, with the reason, for an answer that is archived, not written yet, or being researched now. It can't be undone from Claude (nothing new was made); stop it from the answer in sua. When `sua-ask` finds an answer that already covers your question, its reply offers the refresh. Over HTTP it follows the same [tool policy](tool-policies.md) rule as `sua-ask` ([ADR-0123](adr/0123-mcp-refresh.md)).

**A new answer.** Ask Claude to research something in sua ("ask sua what people say about sync after leaving Notion") and it calls `sua-ask` with your question (and up to 3 tags). The call itself doesn't wait: sua drafts the answer, makes it and starts researching it within a minute or so, and the reply gives an ID (`rq:…`) and an undo ID. Claude then follows it for you: it calls `sua-show` on that ID with `wait: 45`, which replies as soon as there's news (the answer was made, its first facts about who or what it's on were learned, a step finished or got further, it was written) or after 45 seconds, and says what sua has so far: each step and how far it is, the key facts learned, and the latest pages found (marked not checked yet). Claude tells you that in a line or two and calls again until the answer is written, then gives it to you, so you get first findings in a minute or two instead of asking "is it done?". Say you'd rather not wait and it stops following; the answer carries on in sua. `wait` replies at once when nothing more is coming (the answer has ended, waits on you, or sua isn't running), and never waits longer than 50 seconds. `sua-find` lists it while it's being made; `sua-show` on the `rq:` ID without `wait` says where it is (queued, drafting, researching) and, once it's made, its answer ID (`nb:…`). If one of your answers already covers the question, nothing starts and Claude shows you that one; say "start it anyway" for a new one. Asking the same twice makes one answer. It gets a conversation in sua's inbox, as an ask in sua's bar does: your question, then sua's updates as it researches. The dashboard makes it, so sua has to be running; if it isn't, the reply says the question is saved and starts when sua opens (within a day). **Undo** cancels it while it's queued, or stops its research and removes it, unless it's answered or you've added to it since; then archive it in sua instead ([ADR-0115](adr/0115-mcp-ask.md)). Answers that aren't written say whether they're not started, researching or failed.

The card's source is `packages/mcp-server/app/`; after changing it, rebuild the page with `node packages/mcp-server/scripts/build-app.mjs` (a test fails until you do).

### Starting a notebook from another app

The notebook tools are meant to be used in order. Say another agent is asked to "make a company briefing on Duolingo":

1. **`notebook-templates`** lists your templates with what each is for, its steps, the page it opens on and the subject it needs. The agent sees that Company briefing fits (a company with no meeting in view), not Meeting briefing.
2. **`notebook-create`** with `{"template": "company-briefing", "subject": "Duolingo, duolingo.com", "start": true}`. The website is split off the name and kept as the company's own site. The reply carries a request id.
3. **`notebook-create-status`** with that id. A few seconds later the request is `ready`, with the notebook's id and link, `/notebooks/company-briefing-duolingo`.
4. **`notebook-read`** reads what it found once its steps have run.

If the agent sends a sentence (`ask`) instead and one of your templates fits it, nothing is started; the reply names the template to use. The dashboard makes the notebook, so it has to be running. You'll find a note in your inbox for each notebook another app starts.

## Related

- [Tool reference](tools.md) — including [`docs/tools/mcp.md`](tools/mcp.md) for the generic MCP tool type schema
- [Security model](SECURITY.md#mcp-server-trust) — trust boundaries around imported servers
- [`notebook-create`](tools/notebook-create.md) — starting notebooks from another app
- [ADR 0019: MCP servers as first-class](adr/0019-mcp-servers-first-class.md) — why a dedicated table rather than inline config on every tool
