# @some-useful-agents/dashboard

## 0.33.0

### Minor Changes

- c28bad3: Views, notebook pages and boards are drawn with A2UI 1.0.
  
  The A2UI renderer and validator move from v0.9 (web_core 0.12 in the browser, 0.15 on the server: they had drifted) to A2UI 1.0, built from the A2UI project at a pinned commit and vendored into both sides, so the server validates with exactly the code the browser draws with. Layouts and views written in v0.9's form still draw: a heading variant becomes markdown, a regexp becomes a check, an id with a hyphen is renamed, and bindings are sent in 1.0 form. `@some-useful-agents/core` no longer depends on `@a2ui/web_core` from npm; it ships its own copy under `vendor/`.
- cf9e9fb: A notebook's page can search its options as you type.
  
  Using A2UI 1.0 agent functions, a notebook page can ask the dashboard for something while you use it: `findOptions` (the options matching what you typed, best first) and `optionFacts` (one option's facts). A search box over a long shortlist now filters as you type, without redrawing the page. They answer only about that page's own notebook and only read it.
- 13b5267: The sua component catalog is published as an A2UI 1.0 catalog document.
  
  `suaCatalogDocument()` writes the whole catalog (A2UI's basic components and functions, plus every sua component with its props, a description and an example) as A2UI 1.0 catalog JSON, and the dashboard serves it at `/a2ui/catalogs/sua/v1.json`, where its catalog id points. A2UI's own loader reads it back and validates surfaces against it.
- 24c5a5d: sua can ask with a form: typed and picked answers, a button that waits until they're valid.
  
  In a conversation (the inbox or an agent's chat), sua and chat agents can now put a small form in a reply when the answer is typed or picked (a budget, a date, which of several): inputs, and one button that stays off until its checks pass (required, an email, a number). Pressing it sends the answers as your reply, written as a sentence ("Budget 400, rental"). This uses A2UI 1.0's input bindings, checks and `userMessage`; a list in that message is said as words, not JSON.
- abf6bee: Views and pages can say a list as words, "3 days ago", a salary range, and a count.
  
  Four new A2UI functions in the sua catalog, worked out in the browser: `join` ("hotel, rental and villa"), `relativeTime` ("3 days ago"), `formatRange` ("$120K–$140K") and `count`. They can be used on their own or inside a `formatString` template, and the server validates them like the built-in ones. A form's message now says a chosen option as a word ("rental") at the source.
- 14a5f99: Notebook pages and boards update in place instead of redrawing.
  
  When a notebook page or board finds something new (a step finished, a part appeared, a finding changed), only the components and data that changed are sent to what's already drawn, using A2UI 1.0's component and data updates. Nothing else redraws, so the page doesn't flicker or jump and an open panel stays open. Before, any change to a page's parts redrew the whole column.
- 8517ea1: Over MCP, a notebook can be drawn as an A2UI page.
  
  `notebook-read` now also returns a notebook as A2UI 1.0 data, for an `a2ui://notebook` layout the MCP server publishes, so an MCP host that draws A2UI shows a compact page (where it stands, what it rests on, the options, what's open) instead of text. It uses A2UI's basic components only, so any A2UI renderer can draw it; other hosts get the text as before. Also: `notebook-tldr` no longer counts a note's timestamp as one of the notebook's numbers when checking a takeaway.
- e21daac: Agents and notebook pages can draw any chart (VegaChart).
  
  A new `VegaChart` component draws any Vega-Lite chart (stacked bars, layered lines, heatmaps, facets) from data in its spec or bound to the page's data. It is the same component as A2UI's vegachart catalog. Vega loads only on a page that draws one, runs safely under the dashboard's content security policy (no `eval`), and never fetches anything, so a chart shows only the data it's given.
- 5f75250: Notebooks keep what a rerun replaced, so a briefing can say what's new.
  
  A briefing's facts about someone now keep when each was first learned, and when a rerun changes one, the value it replaced. A competitor or other company keeps when it was first named. When sua writes the talking points, answer or plan again, the version it replaced is kept one level back (its main lines); your own edits don't count as a rewrite. Nothing shows this yet; it's what "What's new since the last run" will read.
- 356a771: Act on an inbox thread from its card in Claude.
  
  A thread's card in Claude now has a button for each action sua proposes, with Skip beside it, and a box to reply. Your press is carried out as the same press in sua, and Claude tells you how it went. `sua-show` on a thread also says outright what you can do about it (reply through Claude; run or skip with your own press), where before it said only that actions were "shown only" and Claude guessed. Claude itself still can't run an action.
- 8314b4c: A quick look at each of a person's other companies.
  
  After a profile step learns a person's other companies, it now takes a quick look at each one not looked at yet (at most 5, three at a time): what it does, its site, industry and stage or size, with the page they came from. **Also runs** shows what each does, and sua's writer reads it.
- cb67535: Pictures an agent makes show in the conversation and can be added to an answer.
  
  A tool server running in Docker saves inside its container, so Graphics creator's artboards never reached sua: the run said it worked, but nothing could show the file. sua now reads the folders a Docker server shares from its own `docker run` command and opens a path the server reports from the matching folder here (pictures, pages and PDFs only), and Graphics creator and Chart creator save into that shared `output` folder by default. A finished run's picture shows inline in the conversation with **Add this picture to [answer]**, the conversation's answer first. Adding it keeps a copy in the answer, as a note, and the answer's page shows it under **Pictures** in any layout. A picture left inside the container is said plainly, with its path, instead of a broken image. Graphics creator also picks its layout from the topic now (`auto`, the new default: a numbered grid for steps or panels, a timeline for dates, hero otherwise), and the shipped agent lists the graphics tools it calls.
  
  Docker-run tool servers no longer pile up containers. sua closes a server it hasn't used for 10 minutes (its `--rm` container goes with whatever was saved inside it; the next call starts a fresh one), and **Clean up** on Tools → Servers removes the stopped and never-started containers a Docker-run server left behind, leaving running ones alone.
- 538397c: A written answer argues: the case against it, what would change it, and what to test next.
  
  When an answer recommends or concludes something, the writer now also gives:
  - the strongest case against it, citing its sources (shown last among what the answer rests on);
  - what would change the answer;
  - up to three things to test next (both in Still open).
  
  A judgment that cites nothing is no longer kept, and one resting on a single or unconfirmed source says so. An answer poster gets these too.
  
  Also fixed: an answer resting on one outside publisher no longer reads "Only one of its 1 publishers is from outside the subjects…; the rest are their own pages ()". It says it rests on one publisher, with no second source to confirm it.
- 16efd4b: An answer asked for in a conversation starts from what that conversation already found.
  
  Asking for an answer partway through a conversation used to pass only a one-line summary, so the answer asked for "prior research from this thread" and searched again for sources sua had just cited. Now what was said comes with it, as something you gave it that sua reads before any step runs (sua's lines marked as not checked), and each page sua cited goes in as a source not checked yet. The find step is asked to read those pages and file what they actually say, and the answer can't cite one until its check finds the quote on the page. A drafted need for the conversation itself is dropped, and the drafter sees the conversation too. Ask a question now takes up to 4,000 characters.
- 5ade22b: An answer is only as sure as its evidence, and says why it isn't surer.
  
  An answer's confidence was the writer's word. Code now caps it where it's shown, from the evidence: at most "fairly sure" when fewer than two of its publishers are from outside what it's about, when its sources haven't been traced, when no finding traces to a primary page, when some quotes weren't found on their pages, or when its sources disagree; "not sure yet" when most weren't found. The page adds **Why not higher:** with the reasons. The writer now marks each finding as a fact or an interpretation (tagged *Interpretation*), and names where its sources disagree, which leads Still open.
- bec9278: An answer can show diagrams drawn from its own numbers, and a small drawing of what it's about.
  
  The writer can add up to two diagrams to an answer: a ladder of terms on a month axis (a CD ladder, a schedule), a split of an amount, or a decision's steps in order. sua checks the numbers (a ladder runs forward, a split adds up to the amount the notebook names) and draws them as plain bars and boxes in the page's colours, on the Answer page and in the brief, with a text version. Beside the answer is a small flat drawing of what the question is about (money, a home, a trip and so on), drawn in code like an option's illustration.
- 29943cc: An answer says Done, once, with the way to it.
  
  - **Done message:** when the last of sua's steps finishes, the conversation says "Done: 5 options, 6 sources, 5 quotes found on their pages. One step is yours: Pick one. Open the answer →", once a question.
  - **The conversation's card:**
    - it shows the answer's kind and a short list of its steps (✓ done, running, ! stopped short, ● yours, ○ to do), each with its own note;
    - it opens with **Open the answer →**;
    - two or more "Step i of N is done" messages in a row fold behind **Show each step**.
  - **Pill:** for half an hour, the top bar's pill reads "✓ Done: <title>" and opens the answer.
  - **"Under way" message:** it now says sua will say here when it's done.
- bcea8ef: An answer's first screen: the poster, how sure, and the next step.
  
  Every answer page now has a strip after its TL;DR poster. It says how sure the answer is and why not surer, then its next step: the first done-when not yet met, with **Ask this →** to ask it as a follow-up in one press. The strip appears whoever drew the page. The first screen is quieter:
  - "Looked again, nothing new" moves to the meta line;
  - "Get photos" shows only when there are options to photograph;
  - the poster loses its caption and isn't repeated under Pictures;
  - a framed "Done when" no longer sits beside the answer (it's under Steps and details);
  - the runs not filed here fold to one line.
- 073f922: The answer first: a shortlist leads with the answer and its options, and its sources sit beside it.
  
  - **The Shortlist page** now leads with:
    - where it stands (or its lay of the land, once written up);
    - the options;
    - the write-up and what it rests on;
    - where its sources are from.
  - **Folded:** its charts, head to head, checklist, timeline, search log and limits are under one fold, "Charts, checks and how it was found".
  - **Saved pages:** answers that kept the Shortlist page get the new order, and still say Shortlist.
  - **Sources · N** is a new card beside the answer. It shows the first three pages, found quotes first, with whether each quote was found, and counts the rest.
- 37290d4: A notebook that answers a question finds pages that explain, and its answer cites them.
  
  sua's finder now runs one or two "learn" searches for a notebook that ends in a written answer or plan: pages from regulators, official bodies and reputable guides that explain how it works and what to weigh. Each page is filed as evidence with its address and a sentence from it, instead of being lost because it isn't an option ("Ladder guidance (0)"). The writer reads and cites those pages, and the Answer page links each one. The drafter's last done-when for a question names what gets written ("A rubric written"), not a decision.
- e905f3d: A calmer answer header: the one thing to do now, Print and More.
  
  - **The header shows** the answer's kind, title, what you asked, one meta line, and three actions: the one thing to do now (the next step, Try again, Narrow…, Decide…, Reopen, or Stop while it runs), **Print** and **More**.
  - **More holds** Edit (or press e), + Add entry, Decide…/Narrow… when they aren't the main thing, and every format to share it in.
  - **"Steps and details"** is a fold under the header with everything else: the steps and their buttons, Update all, what you gave it, its limits and schedule, what's new, How it was made and Done when. It opens by itself when a step stopped short, and remembers being open.
  - **While a step runs,** a compact list of its steps shows in the header.
  - **Bands** show one at a time.
  - **Nothing was removed:** every action is still on the page.
- 318dc0f: An answer's header shows what you asked, its sources and where it was asked; ask a follow-up from its foot.
  
  Each answer's header now shows your question as you typed it, a count of its sources and how many were checked ("12 sources, 9 checked"), a **Print** button, and **From this conversation →** when it was asked in one. Download / share is now **More formats**. A conversation lists the answers it started. The foot of each answer has **Ask a follow-up**: a new answer, asked in this one's conversation, listed under Follow-ups. New in core: `Notebook.askedIn`, with `NotebookStore.setAskedIn` and `askedInThread`. Answer files leave it out.
- 08ff100: An answer's Find step looks for sources from outside what it's about.
  
  An answer notebook's Find step now counts publishers, not pages ("4 of 8 publishers"), so several pages of one project's docs count as one voice. When the question names what it's about (A2UI, AG-UI, CopilotKit), the step also wants at least two publishers from outside them. sua's finder is told who the sources are from so far and, when too few are from outside, runs an independent search for third-party comparisons, analyses and press that leaves out the subjects' own sites; code adds that search if the finder's plan didn't.
- c879c7d: An answer says when sources came after it, and the writer reads the best sources first.
  
  When a notebook finds sources after its answer was written, the page says how many (and how many are primary or from outside what it's about) with **Answer again →**. The writer now reads sources best first, not newest first: those from outside the subjects and primary sources (traced ones first), no more than 3 from one publisher up front. A done-when worded as the answer itself ("The answer on how they differ written") now ticks itself once there's an answer.
- 6baf8be: An answer page shows a few parts open; the rest fold with their point in a line.
  
  Whoever lays an answer's page out (the ready-made page, the page sua draws, or a template), its written parts come with a fold and a one-line point set by code. The parts that lead open first, up to two parts and about 500 words, and a site read's details fold into one line each that names the worst thing in them. Tables show five rows, then "Show N more"; long cells and prose are clipped; findings and sources show three. A page the agent draws that would open a wall of text is sent back with what to change. Print and the brief still show everything. The writer keeps its answer to 60 words and its cells to 14, and says each thing once. Lists in written parts now draw as lists.
- d2b8b4d: Answer poster: an answer's TL;DR as one picture you can share.
  
  A new example agent draws an answer as one poster:
  - the point first and biggest;
  - the numbers behind it;
  - the page the question named, screenshotted and marked where the answer speaks to it.
  
  A model picks what goes on it from the written answer, and code checks the pick before anything is drawn:
  - every number must be the answer's;
  - every phrase to mark must be on the page;
  - there must be at least two numbers.
  
  Fable then draws it in the new `annotated-page` form of the drawing-artboards skill, with the screenshot in the drawing and rings placed from where each phrase was found. Code checks the drawing again: numbers, quotes and the screenshot. One fix is tried when something's wrong; otherwise there's no poster, and the reason is given.
  
  `web-screenshot` also returns `visible`: the words that show on the picture, in page order, so a drawing marks only what's on screen. The templating docs now say how a shell step reads an upstream's outputs (`$UPSTREAM_<ID>_OUTPUTS`, one JSON object).
- 994770a: An answer reads the page its question names before anything else.
  
  A question that names a site ("rebrand this site https://…") used to be researched by name, which could find another product with the same name, and a site drawn by script was never read. Now sua reads the named page first (in a browser when it needs one) and drafts the plan from what it says. The page goes in as something you gave the answer, which sua reads before any step runs, and every step is told that a namesake elsewhere isn't it. The answer writer is told that a true quote about a different buyer, market or product doesn't support a claim about the subject. This works for questions asked in a conversation and through MCP.
  
  Also fixed: an answer asked for in a conversation now starts its first step by itself once sua has read what it was given. Its greeting came while sua was still reading, so it waited for a Start press.
- 50a2f30: An answer gives the parts it was asked for: a rubric, the steps, a short explanation.
  
  A notebook's answer could only be a few sentences and findings, so "a report and a simple rubric" got three sentences. The writer now adds sections when the question or its done-whens ask for them: a table for a rubric or comparison, numbered steps for a how-to or SOP, and a short explanation. Each step and row cites its sources. The Answer page shows them under The details (saved pages too), the brief prints them, notebook-read and sua's chat read them, and a step or row you say is wrong is taken out. A done-when like "A rubric written" ticks itself when the answer has one, instead of waiting for a decision.
- 1eef768: An answer's sources say who publishes them.
  
  Each page an answer notebook learns from now keeps its publisher, what kind of source it is (primary, vendor, independent, community), and whether it's one of the notebook's subjects describing itself. The finder reports it, and the page's address checks it. The writer judges how sure it is by how independent its sources are, not by how many agree, and the page names each source link by its publisher. When every source an answer cites is a subject's own page, **Still open** says so first. A new **Where its sources are from** part on the Answer page lists each publisher with its pages.
- 496ee33: Answer tables can draw as before → after rows, ✓ ○ ✗ checks, or chips.
  
  A site review's changes now read as numbered before → after rows, with why one press away. Its proof and a buyer's questions are ✓ ○ ✗ lines that say how each stands in words: an outside source, only the page's own word or one click away, or nothing. The words a stranger won't know are chips. The writer can give the case for its answer the same ✓ ○ ✗ shape, and code keeps those marks honest. The brief and print still read them as tables. Reviews written before this get the new shapes too.
- 190b8bc: An answer's Check step traces its sources, and each finding says whether what it cites is really there.
  
  An answer notebook's Check step used to do nothing ("0 of 0 checked"). It now reads each page the answer learned from and looks for the quote the finder copied from it, word for word, in code: "9 of 12 sources traced". Each finding is tagged **Verified** (its quote is on a primary page, the thing's own spec or docs), **Supported** (on another page) or **Unverified** (none of its quotes found), on the page and in the brief. The writer is told which sources' quotes weren't found.
- e32a270: Answers don't stall on a check that can't confirm anything, or on options from one site.
  
  A check step now has to earn another try: a try that settles fewer than a quarter of its open option-by-check pairs, and checks no option all the way through, is its last. A check that stops short with a write-up next goes on by itself, and the write-up marks what wasn't confirmed. A shortlist's find step whose options mostly come from one site, with a check after it, tries once more elsewhere before going on, and says how that went. It doesn't apply to a site you asked for or to job boards that host many companies. A find step's agent is now told what's still needed beyond the count. New in core: `stepProgress` reports a check step's `cells`, and `siteSpread`.
- 0f65b40: A question that needs different places to look is answered in parts (ADR-0106).
  
  When answering a question means finding out two or three different things in different places, the draft splits it into parts, each with where to look. For example: what the product does, what's changed in the market, how others position themselves.
  
  - **On the draft and the page:** the parts are kept with the answer, editable on the draft and listed on its page.
  - **In the steps:** every step is told to look into each part and to say which part each source answers.
  - **In the written answer:** it covers each part in its own section, then concludes across them.
  
  Most questions are one part, and none has more than three.
- 138bd95: Notebooks are called Answers in the dashboard.
  
  The top bar, Home's shelf, the list, the page that starts one ("Ask a question"), each answer's page, its conversation's title, Help and sua's replies now say "answer". `/answers` and anything under it go to the same page under `/notebooks`, which stays the URL. The page kinds are renamed: Meeting brief, Company brief, Topic brief, Explainer (was Answer) and How-to (was Runbook); Shortlist, Plan and Watch stay. A page drawn under an old name shows the new one, and an edit naming an old one still picks it. The share menu's brief row is now "Print version". The Ask bar reads "Ask a question, or ask sua to run, build or fix something…". The code, MCP tools and CLI still say notebook.
- 04460d4: Archive an answer in one press.
  
  A card on the answers list has an archive button on its cover's top-right corner (Restore on the Archived tab), and you stay on the same tab. On an answer's page, Archive sits beside Reopen once it's decided or stopped, and under More while it's active. Before, it was only on the Edit page.
- 35b05bd: Illustrated artboards that are actually drawn, and pictures that land in the answer they're for.
  
  Graphics creator can only fill the graphics server's templates, so "illustrated steps" came out as numbered text boxes. A new **Artboard illustrator** example agent draws the artboard itself as an SVG (each panel a small scene with its caption), following a new shipped `drawing-artboards` skill plus any skill you name, and a new built-in tool, **`picture-from-svg`**, cleans the drawing (no scripts, handlers, embedded pages or outside fetches) and turns it into a PNG kept with the run. sua is told to use it when you want drawings.
  
  A finished run's picture in a conversation about one answer now goes into that answer by itself, and the conversation says so. Under the picture: "In [answer] · Remove", or one **Add to [answer]** button with the others behind **Another answer** (no more select of every answer); a picture is added to an answer once. The widget's repeated "Open Output" link is gone. An answer's brief (on screen, downloaded and as a PDF) shows its pictures in a **Pictures** section.
- 7205dc3: `sua-ask` takes up to five people in one request: it states the total budget first, then returns one ID that follows them all.
  
  - Pass `people` (each a name, LinkedIn profile and company). The first call starts nothing: it says who would be briefed, who already has a briefing (it would be refreshed, not made twice) and the most it could spend in all.
  - Call again with `start: true` to start them. Each is its own briefing; the reply's one ID lists where each is, and its wait returns as any of them has news.
  - More than five, a person twice, or any other detail about a person is refused (ADR-0128).
- 70bb032: `sua-ask` takes a person, and finds an existing briefing by their LinkedIn profile.
  
  - Pass `person: { name, linkedin, company }` to be briefed on someone. Only those three are taken: an email address or any other detail is refused.
  - If an answer is already about that LinkedIn profile, nothing starts: the reply names it and offers `sua-refresh`. The profile is matched however its address is written.
  - New in core: `checkAskPerson`, `linkedinKey`, `briefingsForProfile`, `personAsk`.
- 98f0083: A question asked in sua's bar starts the answer.
  
  When a question needs research, sua no longer replies with a link to New notebook. It proposes a `notebook-ask` card ("Look into …") that runs on its own: sua drafts the notebook from your words, makes it and starts it, and its steps run straight through. The notebook is linked in the same conversation. New notebook stays for when you'd rather check the setup first.
- 077a057: Choose which kinds of file sua takes, and Word files are read.
  
  **Settings → General → Files sua takes** lists the kinds of file sua reads where you'd otherwise paste (a notebook's Add a file or paste, the paperclip on a message): PDF, plain text (.txt), Markdown (.md) and Word (.docx), all on to start. A kind that is off is refused by the pickers and by the server.
  
  Word (.docx) files are new: sua reads the document's paragraphs as text (no library added; the file itself is still not kept). Pictures and older .doc files can't be read yet.
- cc66cee: New `sua backups prune` deletes old database backups.
  
  It keeps the newest 5 backup sets (`*.db.bak-YYYYMMDD-HHMMSS`), plus the newest set from each of the last 7 days, in the data dir and `~/.sua`. A backup with any other name is never deleted. `--dry-run` shows what it would remove, and `--keep-last` and `--keep-days` change the counts. The repo now has `scripts/live-update.sh`, which updates an install that runs from a checkout and then prunes. Before, backups were never pruned and filled 120 GB in seven weeks.
- 2b392a4: A board's review can suggest content, and every board has its figures.
  
  "Improve this board" now also suggests content drawn from what the board's agents already return: the day's headline, a "By the numbers" band, the top item of a list, or a line of context. sua only suggests what the results can carry, and taking one has it redraw the board's own page. Every board's page data now carries its agents' day-by-day figures (`/board/figures`), so any board can show a figure with its days as columns and others with trend lines.
- 5ec26dc: A board's review can suggest drafting a new agent, and a built board arrives with its first review.
  
  When a board's goal needs something none of your agents returns, "Improve this board" can suggest a new agent to draft. Taking it drafts the agent in the background and asks you once to approve it before anything is added, the same way a board build does. A board built from a request now gets sua's first review automatically, and the planner that picks its agents is told what each one returns (its latest fields and first line), not only its description.
- 26da46f: A board has a goal: what it's for, in a sentence, under its title.
  
  A board built from a request starts with that request as its goal; any board can be given one or have it edited. sua is told the goal every time it draws the board's page (before, only the first build knew what the board was for). It is kept apart from the layout, so arranging, a new look and Undo leave it alone.
- e31829e: A board decides its own page, and you can pick how it looks.
  
  Once a board built from a request has run its tiles, the new `board-page` agent reads what the board is for and what its agents' results hold (their fields, never their values) and keeps the grid, takes the front page, or composes a page that fits (ADR-0070). "How it looks" under the board's toolbar offers Grid, Front page, Let sua pick, and the page sua made for it; each is saved as a new version of the board (Undo last save puts it back). Asking sua from a board in words ("make it read like a newspaper") proposes a `board-page` card whose Compose has the agent draw the page as asked. Pulse keeps its grid.
- e6b8327: A board's page can be composed from its agents' results, like a notebook's page.
  
  A board's document can now carry the notebook page's parts (Panel treatments, Columns, Lead, Callout, StatStrip…) bound to a board data model under `/board/...`: the board's name and date, and per agent its latest result's fields, its run, and its numbers. Parts carry `when: <agentId>` so they're drawn once the agent has run, stay as skeletons while it runs, and take new data in place as the agents rerun. A `front-page` preset fills a masthead, a lede, a story column beside a rail of numbers and a band of figures from the agents' output shapes. `AgentTile` takes `chrome: bare` inside a Panel. The notebook's layout resolver is now a generic one (`resolveLayout`), with the notebook's behaviour unchanged. Existing boards (grids of tiles) draw exactly as before. ADR-0070.
- 5f48988: "Improve this board": sua reviews a board against its goal and suggests agents to add or leave out.
  
  New system agent `board-reviewer`. It reads the board's goal (or proposes one), what each agent on the board returns, and up to 25 of your other agents, and suggests what to add or leave out, each with a reason. Suggestions appear on the board with their own buttons; applying one is a new board version you can undo, and sua redraws the board's own page with the goal. "Look again" runs another round and remembers what you skipped.
- e352583: A board's tile can run another tile beside it, and a table's rows can be clicked to run an agent.
  
  A `Table` in a view takes `rowAction: { name: run-agent, agent?, inputs: { INPUT: row field } }`: clicking a row runs the agent with each input read from that row (a scoreboard row sends its league and game link to the game-details agent). On a board, a run action (a Button's or a row's) may name another agent placed on the same board; that tile runs with the values and refreshes in place. Anywhere else, and for an agent not on the board, the action still runs the view's own agent, as before (ADR-0047 amendment).
- 08b32b9: A notebook's brief downloads as a real PDF file, ready to share.
  
  Download / share → Download as PDF now gives a PDF named after the notebook, made by sua with a headless browser: no print dialog, no print time or dashboard address on every page, a footer with the title, date and page number, pictures inside it, white paper and a tighter layout (a shortlist of eight is three pages, not four). Links print their site, not their whole address. Without a browser installed it falls back to the print dialog. New `brief.pdf` route (`?full=1`, `?latest=1`, `?paper=a4`); core gains `htmlToPdf` and `htmlToPng`.
- cae5f3c: A notebook's brief and PDF leave out "What's new" unless you ask for it.
  
  After a briefing runs again, its brief and PDF no longer start with what's new since the last run: the brief is where the notebook stands. To include it, use **The brief with what's new** under **Download / share** (or add `?new=1` to `brief.html` or `brief.pdf`).
- 73e5631: A busy model tries a fallback model, then the next provider, and failures say why.
  
  When a provider's model is busy (OpenAI's "Selected model is at capacity", Anthropic's 529 overloaded, "servers are busy"), sua now classifies it as `model_busy` instead of an unknown error, which used to stop the waterfall dead. The same provider first tries its fallback model once (new **If it's busy** picker on each provider in Settings → LLM, stored as `fallbackModels`; Claude defaults to Sonnet), then the next provider. A node whose attempts all fail says what each one ran into in words, and sua's reply in a conversation says why it couldn't answer and what to do, instead of "I hit a triage failure".
- 9a4f134: Cmd/Ctrl+I opens the inbox drawer.
  
  Like Cmd/Ctrl+K, it opens or closes the sua drawer (your inbox) from any page. It leaves rich-text editors alone (italic there) and passes Cmd+Shift+I and Cmd+Alt+I to the browser.
- 3bcd78f: A ready-made Company briefing look, and template pages that name the right company.
  
  Edit → How it looks has **Company briefing**: who the company is beside its facts, its competitors, what the research found and how sure, then the sources (sua can pick it for a notebook about a company with no meeting). A template now swaps its subject for `{subject}` in its page's words too, and a notebook started from one fills it in, so a briefing on another company no longer says "who Arrive is" (templates saved before this are filled in the same way).
- 6a726ca: Comparison templates, fixed after a real run: answers you already gave fill a new notebook's asks, and drafts are checked for what broke.
  
  A notebook started from a template no longer waits for something you already told sua (a budget, the tools you use). The **Create notebook** card carries those answers (`GIVEN`) and lists them. Each one is kept as given and as read, so neither the first step nor the page asks for it again. A template drafted from a skill is now refused, with the reason, when it has more than 12 facts (before, the facts past 12 were silently dropped and the weights looked wrong) or a source step with no agent. The drafter is told to keep criterion labels short and step titles under 60 characters, and to leave no placeholders. New ADR-0105 records why comparison scores are worked out in code, unknown is never 0, and templates come from skills.
- 591dbca: A Comparison page: the scorecard and a fit-against-feasibility 2x2.
  
  A new ready-made page, Comparison, for notebooks that score options on weighted criteria. Its Scorecard shows each option's score as a range out of 100 (the unknown part dashed), how much is known, its gates, and its 0–4 on each criterion, with — for unknown and a link to each score's source; provisional and ruled-out options say why, and it names the leader and any weights that would change that. Its 2x2 plots suitability by feasibility with midlines and a word in each corner, the leader highlighted, and leaves out an option with too little known. The Scatter view component gains these 2x2 options (`domain`, `xMid`, `yMid`, `quadrants`, `bestBy`), and `Scorecard` is a new notebook component.
- ec5005f: A company's competitors get their own list and panel.
  
  A profile step now keeps a company's competitors as their own list (up to 5 a page names as competitors or alternatives), each with its site, a line on how it competes and the page that names it, instead of a single "Competitors" fact. The meeting briefing shows them under **Their competitors**, and any drawn page can bind `/notebook/competitors` (with a new `competitors` flag). `firmographic-research` also asks for each company's industry and competitors: a `competitors` CSV cell ("A; B; C") plus a `competitor_list` with sources.
- 4dbf69c: Attach a file to a message to sua.
  
  The paperclip beside Send (Home's Ask sua, the side panel, a conversation, a notebook's Talk to sua box) attaches a PDF or text file, and a file can be dropped on the box. In a notebook's conversation the file is added to that notebook as something you gave it, and read, before sua replies. Elsewhere it stays with the conversation: sua sees its name and the start of its text, and a notebook started from that conversation gets it. Only the text is kept.
- c00bbd7: Describe a tool and sua drafts it: Tools → + New tool → Describe it.
  
  A sentence in, and sua's new `tool-drafter` agent writes the tool (id, inputs, output fields, the command or prompt, and a sample to try). The draft is checked like a tool you wrote, must use every input it declares and have no key written into it, and is sent back with what was wrong up to twice more. It then opens in the New tool form, filled in, for you to read, Try and Save; nothing runs or is saved before you press those. Try it's sample inputs now read `name: value` lines by their first colon, so a value can contain colons, and a command that reads an input by name (`os.environ["text"]`) counts as using it.
- 2e3bb15: A `Stories` view component, and the two-step digest example uses it.
  
  `Stories` draws articles or posts as a feed gives them: a thumbnail (or the source's initials when there is no picture), the title linked to the article, a line of summary, then source · date, with Show N more past `maxItems`. Any agent whose result is a list of `{title, url?, summary?, image?, source?, at?}` can bind it.
  
  The `two-step-digest` example's sample headlines now carry a link, a one-line summary and a thumbnail, and its view is a `Stories` list instead of a two-column table, so the tutorial tile reads like a news digest. Reimport the example to see it (`sua agent reimport packages/core/examples/two-step-digest.yaml`).
- b0adf08: A finished briefing reads as finished: more done-whens tick themselves, and the ones only you can tick no longer make it a draft.
  
  - Done-whens like "His current roles and projects verified with sources" and "Recent posts and statements cited with dates" were worded in ways sua couldn't read its work against, so finished briefings stayed `draft` for good. More wordings are read now, and a done-when that asks for dates is met when two of the pages found carry one.
  - A done-when sua can't check itself is yours to tick. The handoff packet lists those under `needs_review` and is `answered` (or `answered_with_gaps`) once the work is done; `draft` is for work still running or a checkable done-when not met. `sua-show` lists "the user's to tick" apart from "not met yet".
  - The drafter is told which wordings sua can check.
  - Another company's stage that is only a head count ("11–50") now reads "11–50 employees" (ADR-0124).
- c7fd013: Ask sua about Today's edition, a change at a time.
  
  - **sua sees how fresh the edition is.** The edition's Ask box can answer "what's stale?": sua sees each part's age, a failed last run, why the part is shown, and whether the scheduler is running.
  - **It can offer two new things:**
    - **Run a part again**: an old or failed one, with its last inputs, on its own **Run** button and never inside Apply all.
    - **Stop always showing a part** (the new `auto` change).
  - **Each change is a row you Apply or Skip.** **Apply all** covers only the changes, and **Undo last change** goes back to before the whole ask.
  - **The card's numbers come from the page**, not from sua's words.
- e34bfee: Change Today's edition by asking.
  
  A box on Pulse's edition takes a change in your own words ("lead with markets", "drop the evening routine", "always show my journal"). New system agent `edition-editor` works out the changes; they are shown in plain words and saved only when you apply them, as preferences the edition follows each day. What the edition can't do (three columns, colours) it says, and does the rest.
- dcc8f44: Today's edition has a data-driven band, and there is a new page part for a number by day.
  
  Pulse's edition now shows "By the numbers" under its headline: the count that leads the day, its last days as columns with today's marked, and up to three other figures each over a line of its last days. New A2UI component `DayBars` (one number on each of the last days as columns), usable on any board or notebook page.
- 82007a8: Today's edition can get a new agent for a gap, and can be changed from Ask sua or an MCP client.
  
  - **A new agent for a gap.** "Improve today's edition" and the edition's Ask box can now offer to draft a new agent for something none of your agents covers, behind one approval in your inbox. Approved, it runs once and is always shown (ADR-0101).
  - **Ask sua.** The bar at the top takes a change to the edition ("lead the edition with markets", "what's stale on Pulse?") and links to the rows waiting on Pulse.
  - **MCP.** New tools `edition-read` and `edition-apply` read how the edition is made and how fresh each part is, and change it, with undo and a policy rule.
- ae6e195: Today's edition on Pulse can be improved, and remembers how you want it.
  
  The edition now has a goal and "Improve today's edition": sua reviews it and suggests what to leave out, which of your other agents to bring in, which result should lead, and whether to show a top item. What you take is kept as preferences the edition follows each day (it is still generated fresh, never saved as a page), with Undo, "Back to automatic", and Show beside anything you left out. A fully handled round of suggestions now folds to one line on any board.
- 241ad08: Enhance this prompt: sua makes a notebook's definition sharper for its goal.
  
  On Edit → Prompt, **✦ Enhance this prompt** has sua rewrite the notebook as it is in the box (your edits included) into a better prompt for what it's for. It makes what it's for one specific sentence, the limits concrete and checkable, and the done-whens outcomes you can tick off. It also gives the facts the right types and roles, makes the checks confirmable with a source, and fits the steps to the goal (decide, answer, plan or watch). It never adds new goals or facts. While it works, the tab says so. It comes back as a change to preview, with a line on what it made sharper, and nothing is saved until you save.
- f6e10fb: `experiment-read`: an agent, another app or a conversation can read an experiment.
  
  A new built-in tool, also offered over MCP, reads what an experiment found: its question, the finding and what it rests on, how it is set up, each condition against the baseline with any scores, each change by itself, where each item landed, and its runs. Every number is counted from the experiment's stored runs, and the readout says to repeat them as given and for that set only. It only reads; archived experiments too; a tool policy can keep one private. In a conversation, sua now reads an experiment in full when the thread links it or you name it, so it can answer what the headline doesn't.
- 9253bf0: Experiments now compare what whole runs produce (ADR-0079).
  
  An experiment used to copy a list of items, re-rank that same list under each condition, and compare the orders. That couldn't see what an agent finds, which is most of what it recommends. An experiment now gives one of your agents the same ask under different versions of it (an earlier version against a later one, another model, another value for one of its inputs), runs the whole agent a few times under each, reads the items each run's output lists, and counts how much the versions' results have in common against how much two runs of the same version do. Its page shows what each version found, the items they disagree on first.
  
  Setting one up is six steps: the question, the agent (yours, the most run first, searchable), what you ask it (starting from its last run's inputs), what changes, scoring, and a summary. Scores are now "should be in the results" and "should not be", counted, and a judge that reads what a run produced.
  
  Removed: the frozen-list kind, the Experiment ranker and Experiment set advisor agents, the golden set and its suggestions. Experiments made with the old kind are no longer listed.
- fc9e658: Experiments, part 1: the store and the measures (ADR-0078).
  
  An experiment holds a frozen set of items, the things to vary (factors and their levels: an agent version, instructions, a model, inputs) and how many times to repeat. A pass runs every combination and is kept cell by cell, so it can be stopped, resumed and survives a restart. What changed the result is counted in code from the rankings the runs returned: how many of the top items stayed and how far items moved, for each factor, against the variation between repeats of the same condition. Experiment runs are filed under their own id (`experiment--<agent>`), so they never show up as the agent's own results or count against its daily spend. No pages yet; those follow.
- b37144f: Experiments, part 5: sua offers one from a conversation.
  
  Ask sua to test, prove or compare what changes an agent's answer and it now offers **Set up the experiment**: a link to the setup page with your question and its draft of the changes filled in, for you to check and edit. It no longer starts a notebook or builds an agent for such an ask, never invents the set to rank (it names one of your notebooks or leaves it for you to choose), and never answers the question from reasoning. sua is also told what each of your experiments found, in the words its page uses, so asking "what did it find?" gets the counted finding and what it rests on. The setup page gains **Also make a notebook that shows its results**.
- afc5161: Experiments: sua suggests the set to hold fixed.
  
  Choosing which set every run ranks was the hardest step. Your notebooks are now ranked for your question, each with what speaks for it and against it (whether it is about what you asked, how many options, which facts are noted or missing, whether you picked any), and the best fit is marked Suggested. Choosing one shows what would be copied: a short list whole, or a golden set of about ten from a long one (your picks, a spread of the rest from best to worst, and a couple you ruled out), with every option listed to tick or untick. When the notebook has your picks, one box scores each result against them, so the experiment says which version agrees with what you chose. The counted score can now also count items kept out of the top, and a notebook's own fit score is no longer copied into the set. All of it is counted; no model is involved.
- b51499b: Experiments, part 4: an experiment's results as a notebook.
  
  An experiment's results only showed on its own page. **Show it in a notebook** now makes a notebook of a new type for it: the page leads with what the experiment found, then the figures, each condition against the baseline with every score, each change by itself, and where each item landed. It is read from the experiment's latest pass each time, so it never goes stale, and an open page redraws as runs come back. The notebook is where you talk to sua about the results, and sua is given the counted finding and tables. It has no steps and nothing to decide; its main button opens the experiment, which is still where runs are made.
- b884205: An experiment can run a whole notebook.
  
  On New experiment, choose one of your notebooks in place of an agent. Every run is then a fresh copy of the notebook, taken through its steps with nobody pressing Continue, stopping before the step where you decide. You can change its limits and checks, the text of something you gave it, who does one of its steps (another agent, or an earlier version of the one it has), or the model. The experiment compares the options each copy is left with, the same way it compares agent runs.
  
  Your notebook is not touched. Copies are kept, archived and marked with their experiment; they stay out of your notebook lists, have no conversation and raise nothing in your inbox, and each opens from the experiment's page. A pass makes 12 copies at most.
- 07aeb8a: Experiments, part 2: set one up, run it, and read what it found.
  
  A new **Experiments** area. **New experiment** copies a notebook's options (or a pasted list) as the set to hold fixed, takes the things to vary (each level can change the agent's instructions, the person's preferences, the provider and model, or the agent version) and how many times to run each condition. **Run it** makes the runs two at a time; it can be stopped and gone on with, and a restart leaves it where it was. The page says what changed the result in a sentence, with how far the result moved for each thing varied against how far it moves between two runs of the same thing, each condition against the baseline, where each item landed, and every run. A new system agent, **Experiment ranker**, is the default thing run: it ranks a fixed list for a person's preferences following the instructions it is given. Experiment runs are kept out of the agent's own history, spend limit and state.
- 5661a5d: Experiments, part 3: score each result, by counting or with a judge.
  
  An experiment could say which conditions gave different results, not which gave better ones. It can now carry up to three scorers. **Items that should be near the top** is counted in code. A **judge** is a model that reads each result against a rubric you write and gives 0 to 100% with a reason; it is shown the items, the person's preferences and the ranking, never which build produced it, and its answer counts only when it is a number in range with a reason that names real items. Each condition's row shows every score averaged over its runs, with the lowest and highest, and every run lists its scores with a link to the judge's own run. A new system agent, **Experiment judge**, does the judging.
- 63e1ce8: Experiments: sua reads your question to help choose the set.
  
  The set step ranked your notebooks on what they hold, but couldn't tell what your question needs. Now, when the step opens, sua reads the question (and what you change) and names the facts the rankings will turn on. Each notebook then says for how many of its options those facts are noted, counted by code, and one that lacks them says so; the suggestion moves to sua's pick only when that notebook has enough options and notes those facts for most. sua can only name facts your notebooks note and notebooks that are listed. It takes about ten seconds, the counted list shows meanwhile, and it stands if the reading fails. A new system agent, **Experiment set advisor**, does the reading.
- 3ff91d6: A daily cap on fallback spend: money spent only because an earlier provider failed.
  
  When codex ran out of quota, every node fell back to Claude, about $75 a day for several days, with nothing to stop it. Settings → LLM now has **Daily cap on fallbacks** (USD a day, off by default) and shows today's total. At the cap, a node stops instead of falling back to a paid provider (Claude, or one with a price), and says why. A paid fallback with room left is held to what's left. A node whose first provider answers, and a free fallback, are never held back. The cap reaches nodes on the Temporal worker too.
- 9361a55: Faster answers, and sua in Claude in one command.
  
  - **Answers come sooner.** A find step that has most of what it looks for (60%, at least 3) goes on to the next step instead of searching again for the last one or two, when a write-up follows; on a real briefing those top-up tries were 2.3 of its 7.7 minutes. The finder's searches now run all at once instead of three at a time.
  - **Claude follows a new answer for you.** `sua-show` takes `wait` (up to 50 seconds): it replies as soon as there's news and says what sua has so far (each step, the facts learned, the latest pages found). After `sua-ask`, Claude calls it until the answer is written, so you hear first findings in a minute or two without asking again.
  - **`sua mcp connect`** adds sua to Claude Desktop and Claude Code in one command, with full paths to this Node, this sua and your data folder (`--print` shows what it would add and changes nothing).
- 3991b33: A person briefing's packet is ready to save to a contact record: role and company apart, one news item per event, and one status in every view.
  
  - `role.text` is the role alone; `company` (name, site, sources) is new.
  - News: two reports of one story are one item (`source` leads, `sources` lists all); each item has a `summary` sentence that says when and who reported it; an item built from a fact gets its page's publisher and title.
  - `background` never addresses the person as "you"; each talking point's `ask` is exported apart.
  - Other companies: up to 12 are kept (was 6), a later look adds to the list instead of replacing it, and `affiliations_complete: false` says when it may be cut short.
  - "Whether … established or marked unresolved" ticks itself when the write-up says it or says it isn't known.
  - `sua-show`, `sua-find` and the packet give the same status. `sua-show` lists what was "looked for, not found".
  - `sources_detail` gives each page's filed title and publisher. New in core: `finalStatus`, `newsSentence`, `firstSentence`, `addressesYou`, `writeUpSettles` (ADR-0125).
- 934f63f: A person briefing's handoff packet says what the answer knows: the role, facts with their pages, dated news, the right LinkedIn link.
  
  - `role.text` was blank whenever no profile page was named, or when the role came from one of two pages the question named. It is now given whenever known, with its pages.
  - Facts read from a page you named were listed as gaps ("no page found that states it"). A fact now finds its page by what it quotes; a fact with no page is still exported, with a `basis`. `gaps` holds only what wasn't found. The same fix gives `sua-show`'s key facts their pages.
  - `recent_news` is built from the dated pages the answer found, newest first. A date is the page's own, never the day of the run; `retrieved_at` is new.
  - `person.linkedin` is a linkedin.com link or absent; `person.website` and `affiliations` are new.
  - `background` no longer opens with "Unsure this is the right …" (that is in `person.identity`) and never says there is no news when there is.
  - "invested more than 1000000" reads "$1 million". Words that only say nothing was learned ("their contents were not supplied") are no longer kept as a fact.
  - New in core: `dateInText`, `readableMoney`, `hedgedFactValue`, `givenSaying` (ADR-0122).
- 00305b7: Home leads with Ask a question; the top bar is Answers, Settings and More.
  
  Home now opens with an **Ask a question** box: the one-line pitch, a place to type, and three example questions. A new Home shows Today and your answers, and its other parts are a Show away. A Home you've arranged keeps its own parts. The top bar is **Answers · Settings · More**, with Agents, Experiments, Pulse and Help in a short menu that names the page you're on. The Agents tabs are **Agents · Runs · Scheduled · More** (Start here, Behaviors, Tools and Packs). The README, DESIGN.md and the quickstart now lead with asking a question.
- 463df55: Home opens with Today's brief: what your scheduled agents found, as numbers.
  
  The large item at the top of Home is now a data-driven brief: a headline in the lead agent's own words, the largest count found today with its week as columns, up to three other figures each with a trend line, and the top story a list agent found. Every number is read from an agent's output (a top-level number that changes from day to day); nothing is written by a model. Next up sits under it as plain rows. It is a part of Home's page, so Adjust Home can move or hide it.
- 3c0d873: Home leads with Next up: specific things to do next, from your own notebooks, agents and conversations.
  
  On a quiet day Home said "All clear" over rows of generic starter pills. Now it leads with up to five things picked from what you have, each with the one button that does it and "Not now": a notebook step that's yours, a conversation sua left on a question, another of the notebooks you keep making (your templates, and the topic you return to), an agent you use that hasn't run today, one worth a schedule, and one that keeps failing. Archived notebooks count only as patterns. Clean-up (schedules on drafts, a draft never started) is folded under Housekeeping. Ask sua keeps its box and a Start row; the Run, Build or fix and Look up rows are gone.
- 16a5d33: sua orders Home's Next up and writes each item's line of why.
  
  New system agent `home-next`. Code still picks the items and builds their buttons; the agent is given the items and the facts behind each, and returns the order and one sentence per item. A sentence is used only when every number in it is in that item's facts. The wording is cached per list for half a day and never holds up the page: Home shows the plain version until the worded one is ready, and whenever the agent fails.
- 83b0d7b: Home has one Ask sua card: Try next is its Run row.
  
  Home had an Ask sua card (a three-line box and five rows of starters) and a Try next rail suggesting the same agents. Now Try next's agents are the card's Run row: one click runs one, and hovering shows what it does, what it runs with and why it's suggested. The box is one line, Fix joins Build ("Build or fix"), each row has at most three starters, and the right column is just your notebooks.
- 9d39bc9: Adjust Home can move or hide the parts of Home's page, Next up included.
  
  Home's surface document gains `parts` (Today, Next up, Ask sua, Housekeeping, Today's reads, Your notebooks) and three ops: `movePart` (within its column), `hidePart` and `showPart`. Ask sua "hide Next up" or "put Ask sua first" and it shows a card to apply. A hidden part isn't read, and is named at the foot of Home with Show. Today can't be hidden.
- ea35362: Home's reads are short and link into today's edition; recent notebooks are on Home.
  
  Today's reads on Home is now one line per agent and only what's news: the agent the brief leads with and results that say nothing happened are left out. Each read, each figure in the brief and "Read today's edition" open the agent's result on Pulse's edition, drawn as its own view, where they used to open the raw run page. Home's notebooks card lists your four most recently changed notebooks, with ones you decided or archived marked.
- 6172b11: Home shows Today's reads: what your scheduled agents produced in the last day.
  
  At the top of Home's right column, a line per scheduled agent that finished a run in the last 24 hours (up to six, newest first): its name, which opens that run, and the first line of what it said. The agents you read every morning are on the page you land on, without opening Pulse.
- 5fa2fa3: /inbox is the Inbox page, not Home's.
  
  - **The page:** "Home › Inbox", the title Inbox, and one line of where it stands ("3 need you · 21 open") with Autonomy on it, then the list and the open conversation.
  - **Removed from this page:** Home's goal text, its intro card, the answers button and Adjust Home. They stay on Home.
- 70ce3a4: The inbox's rows and panel, calmer: each row says what it is, and the panel has less in the way.
  
  - **Each row** in the inbox (the side panel, /inbox and Home's Today):
    - what it is in small caps (ANSWER, DIGEST, CHAT · agent, FAILING · agent, DRAFT…) and its age;
    - its title, without the "Answer: " a notebook's conversation is stored with;
    - one line of where it stands ("Done · 7 options · 4 sources · one step is yours").
  - **The dot** is amber when it needs you, pulsing while it's being answered, and hollow otherwise.
  - **On Today:** a card's own action and Not now are quiet text on the row. ⋯ (on hover) moves, pins or hides it, and says why it's there.
  - **The panel:**
    - its bar reads INBOX, with + and ⋯ (Widen, Minimize, Refresh, Open full inbox);
    - the tabs are underlined;
    - things to ask show under the search only while it's focused and empty.
- 1621d2d: A calmer conversation header in the inbox.
  
  - **The header** says what the conversation is in small caps (ANSWER, CHAT · agent…), shows its title without "Answer: ", and keeps ★ and ⋯ beside it.
  - **One meta line** replaces the status, agent and tag pills: its state (amber while it's waiting on you), who it's with as plain links, its run, its age and its #tags.
  - **Details:** the answers it started, its context and its summary sit under one "Details" fold.
  - **Avatars:** you're in a teal-tinted circle and everyone else in stone.
- 5f1a7df: An `llm-prompt` node can put its fixed instructions in `systemPrompt`, and sua's inbox triage now does.
  
  `systemPrompt` is templated like `prompt` and holds what's the same on every call. Claude gets it as an appended system prompt, which its prompt cache keeps between calls. Other providers get it at the head of the prompt, as before. The inbox triage agent moves its kernel, tool policy and source playbook there. Those were about 25k tokens processed afresh on every sua reply, out of a prompt of about 120k with little cache reuse, so replies should start sooner and cost less.
- 26cefbf: Your answers and inbox as a card in Claude.
  
  In Claude Desktop or claude.ai, `sua-find` and `sua-show` now draw an inline card: a short list of answers or threads waiting on you, an answer with how sure it is and its top findings, or a thread with what it asks and what sua proposes. Press a row to see that item in the card; Open in sua opens it in the dashboard. The card follows Claude's light or dark theme and loads nothing from the web; hosts that don't draw cards get the same text as before.
- 5cbf3d1: Find and show your answers and inbox from Claude, over HTTP or stdio.
  
  sua's MCP server gains `sua-find` (your answers by words or tag, or the inbox threads waiting on you, each with a stable ID) and `sua-show` (what an answer concluded, how sure and why, its top findings and sources; or what a thread asks and what sua proposes, shown but never run). Words quoted from your notebooks come fenced as data, not instructions. `sua mcp stdio --data-dir <absolute path>` serves just these to a client that starts it, like Claude Desktop, with no token and no way to run agents; it refuses a folder with no sua database. The MCP server also reports its real version now. This is the first part of sua's MCP App: cards Claude draws inline come next.
- 4b97380: Install sua's MCP App in Claude Desktop as one file (.mcpb), with none of your data in it.
  
  `node packages/mcp-server/scripts/build-mcpb.mjs` builds `sua-<version>.mcpb`: the stdio app server as one file, its card and panel, and a manifest that asks for your sua data folder when you install it. The build checks every file for a database, a token, sua's config or anything naming your computer, and fails on any. The bundle needs Node.js 22.5 or newer and says so if it gets an older one.
- 224c624: A sua panel in Claude: all your answers or threads, searchable, with one in full beside them.
  
  `sua-open` opens a larger panel, with Expand to take it full screen where Claude allows it: your answers, the threads waiting on you, or the whole inbox, to search and page through, with the one you pick shown in full beside the list (every finding, what's still open, the question as you asked it). It stacks on a narrow window. When a card's list has more than five, Open all in the panel asks Claude to open it, keeping the search or tag. `sua-show` takes `full: true` for the whole of an answer or thread.
- 902e482: Claude suggests tags for your answers; you apply them on the card, and Undo takes them back.
  
  Over `sua mcp stdio`, in Claude Desktop or claude.ai, ask Claude to tag your answers. `sua-suggest-tags` saves nothing: the card shows each suggested tag with its reason and whether it's new or already in use. Drop any you don't want and press Apply; only Apply saves, as one change with one undo ID, and Undo takes back exactly the tags it added. `sua-add-note` adds your note to an answer the same way, and `sua-undo` undoes either by its ID. A client that can't draw the card never sees the suggestions or Apply. See ADR-0114.
  
  Also fixed: `sua-show` said an older research answer rested on 0 sources, because it counted only evidence; it now counts each page the answer cites (the options it found, too) plus its evidence.
- c7c7d5a: Answers end in a final status, and come as a packet another tool can save.
  
  A finished meeting briefing or a decided shortlist no longer reads as "researching" forever. An answer now ends as answered, answered with gaps (each unmet done-when named, with why), or failed. While it runs, sua-show says which step it's on, how many are done, and when it last did something. Done-whens the work already meets count as met, for example "role and company identified with sources" or "a set of gifts … selected". Facts read from the page you named now show that page as their source.
  
  `sua-show` with `format: "handoff"` returns an answer as one packet to save in another tool as it is. A person briefing comes as `person-briefing/v1`: identity (confirmed, likely or unsure), role, facts each with their pages, recent news, talking points, a background that stands alone, gaps and sources. Any other answer comes as `answer/v1`. A draft says which done-whens aren't met. Only public pages are used as sources, and no email address is passed on (ADR-0116).
- 3d9540d: MCP clients can start notebooks (`notebook-create`).
  
  An agent connected to `sua mcp` used to be able only to read notebooks, so it had to send you to the dashboard to start one. New MCP tools fix that:
  
  - `notebook-templates` lists your templates.
  - `notebook-create` starts a notebook in one of two ways: from a template plus who or what it's about (e.g. a company briefing on "Acme"), or from an ask that sua drafts ("Tell me about Acme"). It can also start the notebook's first step.
  - `notebook-create-status` follows the request until the notebook is ready.
  
  The MCP server queues each request, and the dashboard makes the notebook within seconds, the same way `build-board` works. Every notebook started this way leaves a note in your inbox. Deny `notebook-create` in your tool policy to turn this off.
- 75149bc: New MCP tool: `notebook-tldr` redraws a notebook's TL;DR picture.
  
  An MCP client can now do what Redraw… does in the dashboard: show how a notebook's TL;DR picture is drawn, set its size, tone, layout, parts (drop the numbers strip, say), headline and takeaway, undo, or go back to the standard picture. Fields not given stay as they are. The picture is still drawn from the notebook's own data, and a headline or takeaway with a number the notebook doesn't have is refused. Core gains `strayTldrNumbers` for that check.
- f3ae629: Refresh an answer from Claude: `sua-refresh` updates the same answer in place and says what changed.
  
  - "Refresh my briefing on …" had no tool, so Claude started a second answer with `sua-ask`. The new `sua-refresh` takes an answer's ID and queues the same update as **Update it** on its page: the finished steps run again, what it had is kept, and sua says what's new.
  - It returns an `rq:` ID to follow with `sua-show … wait`. When it's done, `sua-show` on the answer has a "Changed in the last refresh" block.
  - Refused with a reason when the answer is archived, not written yet or being researched. Asking twice is one refresh. It can't be undone from Claude.
  - `sua-ask` offers it when an answer already covers the question. New in core: `NotebookRequestInput.refresh`, `refreshKey` (ADR-0123).
- bba9fc1: An answer's pictures in Claude.
  
  sua-show lists an answer's pictures: its TL;DR picture, posters, illustrations and agents' graphics. With `pictures: true` it returns them as images Claude can show in the chat. The card draws the lead picture, and the panel lets you step through them all. The dashboard now keeps the standard TL;DR picture each time it draws one, so it can be shown where there's no browser to draw it.
- 343e029: Start a new answer from Claude with sua-ask.
  
  Ask Claude to research something in sua and it starts a new answer: sua drafts it, makes it and researches it, through the same queue the dashboard already makes asked-for notebooks from. Claude gets an ID (`rq:…`) and an undo ID at once and can follow it with sua-show to its answer. A question one of your answers already covers starts nothing unless you say so. Asking twice makes one answer. It gets a conversation in sua's inbox, as an ask in sua's bar does, with your question and sua's updates. If sua isn't running, it's saved for when sua opens. Undo cancels it, or stops its research and removes it, unless it's answered or you've added to it. sua-find and sua-show now say whether an unwritten answer is not started, researching or failed (ADR-0115).
- b1f1f57: MCP clients are steered to the right notebook template.
  
  `notebook-templates` now shows each template's goal, its steps, the page it opens on and what it asks for, so a client can tell a Meeting briefing from a Company briefing. When an `ask` given to `notebook-create` looks like one of your templates, nothing is started: the reply names the template and how to use it. Pass `fresh: true` to draft the ask regardless.
- ce49732: A meeting notebook knows the meeting: when it is and what you want out of it.
  
  A meeting notebook keeps the meeting it prepares for (`Notebook.meeting`): when, your goal, and notes on what you already know. sua's draft picks it up from what you said ("Thursday at 2"), the header asks for it when it's missing (**Add the meeting**), sua's first message asks too, and you can tell sua in the conversation or set it under Edit → Prompt (`## The meeting`). The header shows "Meeting Thu, Oct 29, 2:00 PM · in 3 days · Your goal: …", and so does the brief. The find step looks for what bears on your goal, and the writer aims the talking points at it. When the points are 3 or more days old before the meeting, the header suggests **Write again**.
- 4f84080: Write a tool in the dashboard: Tools → + New tool, with Try it.
  
  The New tool page takes an id, a name, what it does, a command or a prompt, its inputs and its output fields (or the same tool as YAML), and **Try it** runs it once on sample inputs without saving it. Saving lists what stops it and what's worth a second look ("Save anyway"). A tool you added has Edit, Remove (which says which agents use it) and its YAML on its page; the first Tools tab is now **Your tools**. A tool with an empty command or prompt is refused. The executor takes `draftTools`, unsaved tools looked up before the store.
- 34fa59e: Add a file or a paste to any notebook.
  
  A notebook used to take a PDF or a paste only when it had asked for something. Now every notebook has **Add a file or paste** (under its header and under Edit → What you gave it): say what it is, paste it or choose a PDF or text file, and sua reads it into a short form you can check. The file itself is not kept.
  
  The profile step of a meeting brief or company briefing now works from what you gave: the researcher answers from it before searching and keeps it over a page that disagrees, and a fact taken from it shows "from their LinkedIn profile" in place of a link. Adding something never reruns anything; when steps have already run, the notebook offers **Update the profile and brief with this**.
  
  A notebook keeps up to 8 things you gave it (was 4), and a given thing can be `optional`: wanted, never waited for.
- 6db2d3e: Correct a notebook in its conversation, and sua works out what that changes.
  
  Say "she's COO now, not VP Ops", or "that talking point is wrong, she never said that", in a notebook's conversation. sua's new correction agent (`notebook-correction`) reads the notebook, with an id on every part and each part marked as evidence, a judgment, or a rule you set. It finds the smallest change you meant and what that change touches. Code checks the agent's answer against the notebook and follows what cites what, so nothing that rests on the change is missed, and evidence is never dropped for another part's change. sua shows a card: the change, what it rewrites, takes out or looks at again, and how much it keeps. Nothing changes until you press Apply. When it can't tell what you meant, sua asks one question instead.
  
  Applying it changes the fact and keeps it as yours, so a later look doesn't change it back. Questions that rest on the old value come out. Talking points that rest on it are written again in their places, and the other points stay as they are. Findings and plan items you say are wrong come out, and are remembered so they aren't written again. This first version applies corrections to facts about who a notebook is about, and to what sua wrote. Corrections to an option's facts still go through the notebook's own correction.
- b715351: Copy a notebook to sua on another machine: Download / share → Notebook file, and Import a notebook file.
  
  A notebook's Download / share menu has **To another sua → Notebook file** (`/notebooks/:id/export.suanb`); New notebook links to **Import a notebook file** (`/notebooks/import`), which shows what importing will do (agents and tools added or kept, a new id if its id is taken, secrets this machine lacks, the schedule turned off) before **Import**. The CLI has `sua notebook export <id> [file]` and `sua notebook import <file> [--yes]`.
- 2ba6075: Notebook files: copy a notebook to another sua (core).
  
  `exportNotebookBundle` / `importNotebookBundle` write and read a `.suanb` file (gzipped JSON, `suanb/1`): the notebook's setup, steps, page, options and facts, pictures, write-up and given inputs, plus the agents of yours it runs (and the ones they call), your tools they use, and the names of the secrets they need. Importing checks first, installs missing agents and tools, keeps yours where they differ, gives taken ids new ones (references follow), turns the schedule off, and adds a note on where it came from; a failed import changes nothing. The dashboard and CLI use it in a following release.
- b54bc30: Choose a PDF in place of pasting what a notebook needs from you.
  
  Each box that asks for something of yours (a LinkedIn profile, a résumé) now has "Choose a PDF or text file". The file's text lands in the box for you to look over, and is kept only when you press the box's button. A profile saved from LinkedIn as PDF carries every role with its dates, which a copy of the page usually doesn't. PDFs up to 15 MB and 60 pages; a scan with no text says so. Adds the `unpdf` dependency to the dashboard.
- b11b27c: sua reads what you paste for a notebook into a short profile, shows it, and steps work from that.
  
  A notebook that asks for your LinkedIn profile or résumé used to hand steps the first 8,000 characters of the raw paste, page clutter included, and kept at most 12,000. Now a small agent (`notebook-given-reader`) reads the whole paste (up to 40,000 characters) once into a summary and up to 30 facts, each with the words of the paste it came from; a fact whose words aren't in the paste is dropped. Steps receive that reading. The notebook's page shows it ("Your LinkedIn profile, as sua read it") with Fix this and Read it again, and Edit lets you correct it line by line. A reading that fails never blocks: the step starts on the text as pasted.
- 2ce194d: A notebook asks for what it depends on from you, and waits for it.
  
  Ask for "jobs matched to my LinkedIn profile" and the notebook now names the profile as something it needs: the draft and the notebook's page show a box to paste it into, and no step runs until you paste it or choose Go on without it. What you paste is handed to every step (find, source, check, write); going on without it is recorded, told to every step, and shown on the page. A search that turns out to need something asks the same way. The notebook also keeps your request as you typed it, links included (ADR-0077).
- d0a1c55: Ask sua for a notebook you already have and it offers to run that one again, or to set the new one up like it.
  
  When you ask for a new notebook, sua checks the ones you have (archived too) by their words, tags and who they're about. The same thing: it links the notebook and offers Run it again or Start a new one. The same kind for someone or something else (a meeting with another person, a briefing on another company): it proposes a Create notebook card that copies that notebook's steps, facts, checks and page with the name swapped, and leaves the original alone. `notebook-create` accepts `LIKE` (a notebook id) in place of `TEMPLATE`.
- 5f56bb8: How a notebook was made, where you'll see it.
  
  Under a notebook's steps, a line now says what made it ("Made by 6 agents in 39 runs · last 14m ago", who, and **See how it was made →**), and each step that has run has **How →**, opening How it was made on that step's latest pass. Passes keep the step they ran for (a new `step_id` on notebook passes) and are named for it ("Step 2 · Find 5 sources"); older ones are matched by their agent. Profile and write steps' runs, and their Look again / Write again, are recorded as passes too.
- 269f2d0: New notebook says when you may already have the notebook you're describing.
  
  Type a sentence on New notebook and, above the draft, a box links a notebook you have that it could be: open it or run it again, or (for the same kind about someone or something else) say who this one is about and set it up like that one. Drafting carries on underneath if it isn't what you meant.
- a5d6296: Ask sua for a different picture for a notebook, and it finds one, shows it, and uses it.
  
  Asking a notebook's conversation for "a different photo" used to go to the correction agent, which can't change a picture and asked you for a link. sua now finds a picture itself (openly licensed, with its page and credit), shows it, and offers a **Use this picture** card (`notebook-photo`). Approving it keeps a copy in the notebook and puts it at the top of the page, credited; ask to go back to the sources' photos any time. For the photo of who a briefing is about, sua finds one that is clearly them and offers the correction, instead of asking you for a link.
- 7f6d51e: A notebook's page can lead with a photo of what it's about.
  
  Asking for "a picture of a hot dog" on a notebook used to lead the page with its TL;DR picture, which is a summary card of the page itself, so the page opened on a copy of what sat below it, and sua sent you to redraw a card that could never be a hot dog. Pages now have `/notebook/photo`: a real photo kept from one of the notebook's sources (a source's own photo first, a briefing's own site first, else an example photo sua found), credited to the site it came from and linked to that source. The page guide sends "a picture of the thing" there and keeps the TL;DR picture for "lead with the TL;DR picture". It also now says a Panel always has a title (`""` shows none), so the first try isn't refused. A saved brief or PDF prints the photo.
- a50a29f: sua's checker gives a quote it can't find a second look, by screenshot.
  
  When a check's quote isn't in a page as downloaded (a page that only shows its text in a browser), sua's checker takes a screenshot of up to 4 such pages and has a model that can see it look. A check it sees there is ticked, with an evidence entry ("Seen on a screenshot: …") linking the screenshot as proof; a screenshot never rules an option out. Sites that refuse a browser are named in the run note.
- 912f6cf: A notebook can read a web page as a first-time visitor does: a new **read** step.
  
  A read step runs sua's site reader on a page (its own `page`, else the page the question named). What it keeps:
  
  - **The read itself** goes on the notebook as `siteRead`: who the page is for and what it must get a visitor to do (given or assumed), the five-second read on a desktop and a phone, what works, the observations, the call to action, the proof and objections, jargon, and what it couldn't see.
  - **Each note** is filed as evidence of the page, in the page's own words.
  - **What its owner told it** (who the page is for, what it must get a visitor to do, where its visitors come from) is passed to the read.
  
  **Read again**, **Update all** and adding what its owner said all read the page again, and the new read replaces the old one. This is the evidence a site review answers from.
- f52f061: A notebook's knowledge can be read from anywhere: the `notebook-read` tool.
  
  Agents (with `tools: [notebook-read]`) and MCP clients (Claude Desktop, Codex, through `sua mcp`) can read what a notebook knows, by id, link or title words, archived notebooks included. That's what it's for, the facts about who it's about with their sources, the answer, talking points or plan it wrote, its options with their facts and check results, and its notes. It only reads, and tool policy applies, with the notebook's id as the resource.
- 4e0aa2a: Notebooks can score options against weighted criteria, worked out in code.
  
  A number field with a `weight` (and what 0–4 mean, and a side of the 2x2) is a scoring criterion. Each option scores 0–4 on each; a missing score is unknown, never zero. The notebook's page data (`/notebooks/<id>/data.json`) now carries a `scorecard`: each option's lower and upper bound out of 100, how much of the weight is known, its gates (the notebook's checks: pass, fail or unknown), whether it's ranked, provisional or out, and which other plausible weights would put a different option first. Options get `suitability` and `feasibility` for a 2x2 when enough of each is known. A template can also be saved from a drafted setup, without a notebook (`saveTemplateSetup`), checked first: weights add to 100, every criterion says what its scores mean, steps' agents are installed. This is the groundwork for comparison templates drafted from a skill.
- 70e338f: Star a notebook.
  
  Each card on the Notebooks page has a star on its cover, and a notebook's page has one beside its title. Starred notebooks come first on every tab, and a Starred tab lists them. Starring doesn't change a notebook's updated time.
- 8a098c7: A notebook's steps fold to chips while nothing runs.
  
  The steps strip took about 270px of a notebook's header even with nothing running. Now, while no step runs and none is stuck, every notebook shows one chip per step (`✓ Find 4/5`, `✓ Source 18/20 · short`, `○ Pick 3 · yours`). Each chip opens a small card with the step's progress, why it moved on, and its actions. Update all follows the chips, and All steps opens the full strip. A running or stuck step shows the full strip as before. This replaces the one-line fold that only briefings, answers, plans and watches had.
- 230ebef: Change a notebook's tags on its Edit page.
  
  Edit → Tags lists a notebook's tags: remove one that's wrong, add your own (it suggests tags you already use), or put back one of sua's you removed. Each change saves straight away, and sua keeps your changes when it tags the notebook again.
- c78ae65: Notebooks get topic tags, and the Notebooks list filters by them.
  
  sua gives every notebook two to four topic tags ("used cars", "remote jobs"), archived ones included, reusing the tags you already have. Cards show them, a Tags row under the tabs filters the list by one, and search matches tags and who a notebook is about. A notebook is tagged again when its title, goal or limits change, and one you run again keeps its tags. `notebook-read` lists each notebook's tags. New `notebook-tagger` system agent; new `tags_json` column on notebooks (ADR-0071).
- 3f5db82: A template can ask for a file, and you can add one when starting a notebook.
  
  A template saved from a notebook now asks for what that notebook was given (the label, never the text): a meeting brief you added a LinkedIn profile to makes a template whose notebooks each show a box for "{subject}'s LinkedIn profile". An ask is either "if you have it" (nothing waits) or "needed before it starts". Edit the asks on the Make a template page or by telling sua (`ASKS` on its notebook-template card).
  
  The draft page of a new notebook has **Add a file or paste** above its Start button; what you add is kept when the notebook starts and read before its first step. Something you add to a notebook unasked is now marked `optional`.
- de78888: A notebook's TL;DR as one picture to share.
  
  Download / share → Open (or Download) the TL;DR picture gives a PNG made from the notebook's own data: the title, the best lead (or what you chose, or the answer), up to three numbers, and the options as ranked bars by the fact that decides between them. A briefing gets its first talking points instead of bars. The same card sits under the title of a shortlist's brief and PDF, in place of the "where it stands" paragraph. New `tldr.png` and `tldr.html` routes.
- 6ca35e6: Notebooks run straight through.
  
  A new notebook starts its first step by itself, and a step that meets its goal goes straight on to the next of sua's, with no Start or Continue card to press. sua stops and asks only when a step is stuck (Move on / Try again), when it needs something of yours, when the next step is yours (Decide, Narrow), or when the next step can't start, and then it says why. Ask once and the answer arrives.
- 25e289d: One place to ask: Home loses the extra ask bar, and an answer's follow-up and talk boxes become one card.
  
  - **Home:** shows its question box without the "sua ›" bar above it. Other pages keep the bar, and ⌘K works everywhere.
  - **Beside an answer:** one card under its sources has two tabs, **Ask a follow-up** and **Tell sua about this one**.
    - Each follow-up is listed with where it stands: Under way, or Done →.
    - Ask a follow-up opens first once the answer's steps are done.
    - Tell sua opens first while they run, or when sua has asked you something.
- 68284d0: Correcting an option's fact checks that option again.
  
  Say "the Artisan is actually $450" in a notebook's conversation, and sua's correction card now covers an option's facts too. Apply changes the fact and forgets the option's results for the checks that rest on it. The notebook's check step then checks just that option again, on just those checks. An option one of sua's checks ruled out comes back in to be checked again. A picked option that now fails a check stays picked, and sua says which check it fails. Talking points that cite the option are written again. New: `NotebookStore.clearChecks`.
  
  The correction card also reads better. It names an option by its company ("Extend, Salary: $225,000–$250,000 → $150,000–$180,000"). Option facts show as formatted values (ranges, money). Evidence the card flags but Apply doesn't change shows as "may be out of date". When an option's recheck rules it out, sua says so and why.
- bdd8e00: A person briefing's packet can be saved to a contact record without changing a word.
  
  - No sentence is cut off. A summary or fact kept at the 300-character limit is stored in whole sentences (a long first sentence is kept whole), and a packet drops any sentence an earlier version cut with "…".
  - "What's new" is only from the 12 months before the answer was completed. Older or undated items are in the new `earlier_news`; with none recent, the packet says "No recent news found."
  - Each fact is data as well as words: `key`, `value` and `about` (person or company).
  - Sources that differ only in percent-encoding or letter case appear once.
  - New in core: `clipWhole`, `wholeSentences`, `sentenceEnds`, `sameAddressKey` (ADR-0126).
- d5f145a: web-screenshot reads a page the way a visitor sees it: scrolled, on a phone too, with its outline and words, and stopping at walls.
  
  `outline: true` scrolls the page first, so what loads as you scroll is there. It returns the page's headings and calls to action, top to bottom, and all its words, which is what a quote from the page is checked against. `phone: true` also takes the first screen on a phone, 390 wide.
  
  The page is now read more reliably:
  - It waits for the page to load and settle, instead of for a quiet network, which a page that keeps polling never reaches.
  - It presents itself as an ordinary browser.
  - A cookie banner is declined when it offers that, and never accepted.
  - A sign-in, a bot check or a refused visit stops it, saying why.
  - A phrase split across styled words is found.
- f7c3952: Once an answer or plan is written, its notebook composes its page around it.
  
  A notebook used to draw its page from its setup alone, so an answer notebook kept the ready-made Answer page with every written part in one block, in the order written. Now, when a write step writes the answer or the plan (and each time it's written again), the notebook decides its page once more, seeing the shape of what was written: each part's key, kind and size, and the done-when it delivers, never its words. sua composes the page around those parts: one hero (a diagram over a table, a rubric over steps) just after the answer, each other part where it reads best, a long table low or folded, and a place for anything written later. The conversation says what leads; Undo on Edit puts the page before back. Each written part now has a key from its title, `AnswerSections` takes `only` (those parts, in order) and `rest` (the parts nothing else places), and `/notebook/section/<key>` binds one part by path. A part whose key is gone leaves its place out; a new one shows in the leftovers. The page eval scores whether a written page is composed.
- b021e46: A notebook page fills in place as it updates, and a part with nothing yet holds its place while a step runs.
  
  The page's refresh no longer replaces the whole column when the same parts are in the same places: each A2UI surface takes only its new data model, so nothing jumps and a diagram you moved keeps its what-if. A part that appeared or went, or a changed shape, still redraws the column. While something runs, the page no longer reloads itself every six seconds: the header's working panel is redrawn in place instead. While a step runs (`pending`), an empty Panel keeps its frame and title over three grey rules instead of being pruned, so the page's shape shows from the first minute; the leftovers part never holds a place, and the brief prints nothing for a pending part.
- dd13626: A notebook's page can lead with its TL;DR picture.
  
  New page part `Picture`, bound to `/notebook/picture`: the notebook's TL;DR picture as you last redrew it, full width at the top of its page, linking to where it is redrawn. On Edit → Talk, "Make the page lead with…" now offers "the TL;DR picture". A saved brief or PDF draws the picture's card in place. The picture is kept in memory once made, so a page showing it doesn't start a browser on every refresh.
- d0f7bc1: A question about what your page should say reads the page and keeps its research.
  
  Ask "what should our rebrand lead with?" or "why and why now for https://…", and sua reads the page as a first-time visitor before the research. The answer gives the line to lead with, the case for it with sources, and checked before/after changes that move the page toward it. A how-does-it-read question is still a site review. An answer written before it read its page shows **Read <host> too**. That adds the read and writes the answer again without redoing the research.
- f1fffd0: Charts print as pictures in a notebook's brief and PDF.
  
  A VegaChart on a notebook's page now shows in its brief, saved file and PDF as the chart itself, not a table of its numbers: sua draws it on the server with the same Vega the page uses, with nothing fetched and no code run, and embeds it as an image. A chart that can't be drawn still prints its data as a table.
- b4c5e6f: A person's other companies, and the company you settled stays theirs.
  
  A profile step now also learns the other companies a person leads, founded or works with (role, site and source), shown on the meeting briefing under **Also runs** and read by the writer. A company you set aside when settling a conflict ("ARV, not Arrive") still shows there. And the company you settled stays theirs on a later look: the research's different answer, or their company before, becomes another company instead of replacing it.
- 9bd7cc3: Correct the photo or logo of who a notebook is about, in its conversation.
  
  The picture a notebook shows of someone is now a part sua's correction agent can see. Say "use the portrait on my About page", with a link to the picture or to a page it's on, and Apply does three things. It fetches that picture with the usual guards; for a page, it finds their picture on it, the way research does. It keeps the picture as the one you picked, so a later Look again or Update doesn't replace it. And a picture's link that had been kept as a fact about them comes out with it. Saying "that isn't them" with no link takes the picture out, the same as Not them.
- 6424b24: A ready-made page you pick on Edit is still composed around the answer or plan once it's written.
  
  Picking Answer, Plan or another ready-made card (or the shortlist) saves the page as `picked`, not yours: once the answer or plan is written, sua composes that page around it (a hero figure, parts by key, a lead number) while keeping its kind, and Answer again composes it again; sua never swaps a picked page for another kind. "Let sua pick" is sua's own pick, as at setup. A page you asked sua to change, or undid, stays as you asked. The Answer and Plan cards say so.
- 94e7e1a: picture-from-svg notes what breaks an artboard's rules, shows a model the picture, and can draw a draft.
  
  `picture-from-svg` now returns `notes`: one sentence each for the template habits the drawing-artboards skill warns against (number badges outside a steps board, a stamped person, the same shape drawn again and again, a grid of matching cards) and text that breaks its rules (too many sizes, too small, captions too long, off the canvas). It reads the form from a new `form` input or the drawing's `FORM:` line. Called by a model, it also hands back the picture as drawn, so the model can look at its own work; `draft: true` draws it to look at without keeping a file. Notes never fail a run.
- f187878: A notebook that makes a plan gets the plan, day by day, on a page made for it.
  
  A write step can now write a plan (`"shape": "plan"`, or `(write; plan)` in the Prompt tab): the plan in a sentence, each item in order with its day or slot, a line on when, how long or what it costs, and the options it uses, then what to book or do first and what's still open. The drafter ends a plan-shaped notebook (a trip, a week, a move, a project) with it. The new ready-made **Plan** page, which sua picks for these notebooks, shows it with a new **Itinerary** widget (day by day, Copy as text) beside the steps, then what it draws on. The brief prints it. Itinerary is in the A2UI catalog for boards and agent views too, and a page part can wait for a plan with `"when": "planned"`.
- 62a65ee: A plan gets the parts it was asked for too, and "the plan written" ticks itself.
  
  A plan notebook can now carry the same parts as an answer, beside its days: a cost table, steps to get ready, a budget split when the costs add up to it. The Plan page shows them under Also for the plan, with a small drawing beside the plan. A done-when like "The 3-day Lisbon plan written" now ticks itself once the plan is written. Also: a source that every row of a table cites is said once under the table instead of on every row, and notes and productivity apps get the tech drawing.
- e0066a3: Answer posters now work when the question named no page, and you can ask for one in words.
  
  - **No page named:** the poster shows what the answer is about, with its parts ringed. That's a free photo with the photographer's credit, from the new `free-photo` tool (Wikimedia Commons; CC0, public domain, CC BY or CC BY-SA only). When no photo fits, Fable draws it instead. A screenshot is used only for a page the question named.
  - **One place to ask:** the poster is now the **Illustrated poster** pill among the TL;DR's other ways to draw it, and its hint says what it will mark up. The separate **Make a poster** section is gone.
  - **Answers without numbers** (a definition, a ruling) can show the lines the answer quotes. Each line is checked against the answer's words.
  - **Asking in words:** typing "make it a poster", "annotated" or "mark up the page" into **Redraw it** makes the poster too.
  - **Heavy pages:** pages heavy with ads no longer time out when captured. The capture waits for the page's content, then up to ten seconds for the rest.
- 698e68f: Every kind of notebook can have an illustrated poster, not only one with a written answer.
  
  **Illustrated poster** on the TL;DR page only showed when the notebook had a written answer, so a shortlist that ends in Decide, a plan, a meeting's talking points and a decision had no poster. They now get one drawn from what the notebook holds: a shortlist's options with their facts, a decision and what it was chosen from, a plan's items, the talking points, or the key facts about who it is on. The words and numbers are the notebook's own, so the poster's checks apply as before. A notebook with nothing in it yet still has none.
- 7d8b643: The ready-made notebook pages use the representation parts: lead numbers, a head-to-head, bars, a hero, rubric rows.
  
  The shortlist's rail puts done-when over the one number that matters (the best by the deciding field: the score, else the price, else the first money or number field) and how many have one; the top three are weighed head to head after the grid; bars by that field stand in for the map when there is no price and measure to map. The watch page opens with what changed beside the lowest now. The answer's details and the plan's days lead their pages full width as the hero, and a table whose first column is a condition draws as ruled rubric rows (`rubric: "auto"` on AnswerSections and Figure). New layout flags `numbers` and `bars`, values `leadField` and `leadLabel`, and data `/notebook/numbers/lead` (the deciding field's numbers at a fixed path). The stat strip no longer repeats the best when a lead shows it. How it looks draws the new parts in its thumbnails.
- 7485a8f: A person briefing looks again for what it missed about their company, and talking points are checked for voice when written.
  
  - A person's company is looked up quickly, so facts like its headquarters were often "not found" though the pages found afterward say them. When the find step ends, one research run now asks only for the company facts still missing, with those pages to open first. A fact is kept only with its page and a quote, and where the person lives is never taken for where the company is based.
  - A talking point that speaks to the person ("you urged…") is sent back to the writer once, with that said: the point and its why are notes to you, and only its question is words to say to them.
  - Found pages' key facts now open with who did or said what, so they read as a sentence when quoted elsewhere.
  - A refresh keeps the facts and other companies an answer already had.
- c143d6e: A provider that's down is skipped for a while instead of being tried on every node.
  
  When a provider fails in a way that will keep failing (out of quota or credit, its CLI missing or its endpoint unreachable, signed out, rate limited), the waterfall skips it on the following nodes until a cooldown ends. The cooldown lasts until the reset time the error states ("try again at … 12:28 PM"), or a default for the category (30 minutes for quota or credit, 5 for a missing CLI or sign-in, 1 for a rate limit). The node's trail says it was skipped and why. A success clears it, and when every provider is cooling down the chain is tried as configured. On the live install, an out-of-quota codex and a local model that wasn't running were costing every LLM node about 16 seconds, a quarter of all LLM node time.
- 62cc0a8: See how each model provider did over the last week: in Settings → LLM, in `sua doctor`, and when the dashboard starts.
  
  When a provider fails, its nodes go to the next one in the list, so one that never works stays hidden: a local model that was never started failed 707 times in two weeks without anyone seeing it. Settings → LLM now shows, under each provider, how many nodes it answered and failed over the last 7 days and the main reason it failed. It also says how many nodes went to a later provider and what they cost. `sua doctor` gets a matching check that fails for a provider that has never answered, and the dashboard logs a warning at start for a provider that never answers or mostly fails.
- cd0aa7b: Today's edition says how old each part is and why it's there.
  
  - **The header counts honestly:** "1 of 3 parts from the last day".
  - **Each part's age sits beside its title.** A part older than a day says it's kept because you always show it. A part whose last run failed says so, with a link to that run.
  - **A stopped scheduler is shown in red above the edition**, along with how many parts are older than a day and **Run the N older parts**. That button runs each again with its last inputs. Nothing runs just because you opened the page.
  - **Parts are drawn to be read.** A tool's input form (a weather location box) is gone from the edition. **Run** reuses the same inputs, and **Change inputs…** goes to the agent.
  - **The masthead is the date**, dates in tables stay on one line, and a tile's footer Run can reuse the last run's inputs (`again=1`).
- af7e312: Pulse opens on Today's edition: a generated front page of what your scheduled agents produced.
  
  Whenever a scheduled agent has finished a run in the last 24 hours, `/pulse` is now a front page made fresh each time: a masthead, the day's headline, and each agent's latest result drawn as its own view, wide results beside narrower ones. Nothing is arranged or saved. The board you arrange, with every agent and the health tiles, is the second tab, All agents (`/pulse/agents`). `/pulse#agent-<id>` opens the edition at one agent's result.
- 41e3bc2: A question costs less: the best few checked, searches sized to the need, a per-question budget, cheaper workers.
  
  - **Check and source steps** with no top of their own work on your pick plus 2 (at least 5), not every option found.
  - **A find try** makes about one search per two options still needed (2 to 5).
  - **A question has a budget** (Settings → Usage, $8 by default). Once its steps have spent it, sua starts no new try and doesn't start its next step by itself; a write-up still runs.
  - **sua's worker nodes** (searches, research, page look, page, tags, pictures) pin `model: sonnet`. A pinned Claude short name now applies only on Claude, and other providers run it on their own model (ADR-0104).
  - **Pictures** wait until a question's steps stop, and the page isn't drawn again after the first step when a write-up will draw it anyway.
  - **New in core:** `SpendLimits.perQuestionUsd`, `perQuestionBudget`, `RunStore.spendOfRuns` (each run counted once, with what it called) and `isClaudeAlias`.
- 1e76dc6: "Find me X and recommend one" finishes on its own and leads with a decision.
  
  Ask sua to choose and the answer now leads with what to buy, the runner-up and what to skip, each with a reason and what isn't confirmed, then a comparison table and sold prices (or a line saying none were found). The recommendation and the facts are rated separately, and the recommendation's rating drops when the pick's checks aren't confirmed. The search splits by variant (player, maker, era), looks once more for better ones after reaching its count, and notes facts without ranking. A step that can't start (a look-up with no agent) is skipped and stated as a gap instead of waiting at "to do", and a vague ask says what it assumed.
- df7662b: After a refresh, `sua-show` returns the facts it changed as data, with rewordings told apart from real changes.
  
  - `structuredContent.refresh` (and `changes_since_refresh` in a handoff packet) lists each fact about the person or their company that is `new`, `changed` or only `reworded`, with its old and new values and its pages, plus the other companies the refresh added.
  - A fact written again in other words, with the same numbers, dates and names, is `reworded`, so a client can update a record only for real changes.
  - New in core: `factChangesSince`, `onlyReworded` (ADR-0127).
- 8f8a9ad: Replace a talking point: strike it and sua writes a new one in its place.
  
  Each talking point on a briefing's agenda has **Replace**. It strikes that point, and sua's writer writes one new point in its place, about something the others don't already cover. Points you strike, or remove on the edit page, are remembered (`briefing.struck`), so Write again doesn't bring them back. The writer now reminds the person what they said and where, rather than assuming they remember it. It no longer makes "confirm their current role" a talking point: when sources disagree, that question goes first in the questions to ask.
- acfee9d: Reply to an inbox thread from Claude.
  
  New MCP tool `sua-reply`: tell Claude what to say to a thread and sua gets it as your reply, marked as sent from Claude, and answers in the thread. Claude reads the answer back with `sua-show` and `wait`. One undo ID, good until sua has read the reply. sua has to be running; a reply waits up to a day if it isn't.
- e6eb8dd: Notebook pages say it with a number or a drawing: a hero figure, a lead number, bars and a comparison.
  
  Four new catalog parts, all drawn by code: Figure (one written part on its own, drawn large as the page's hero: a ladder with tall bars, a split as a wide band, a rubric as ruled rows), Lead (the one number that matters, set large, from `/notebook/numbers/<field>/best`, `/high`, `/low` or `/count`, worked out from the options in the running), Bars (options by one numeric field, best first) and Compare (two or three options side by side, their facts ruled line by line). A Panel can be the page's `hero` (its title set large, full width, one per page), and `AnswerSections` and Figure draw an If / Then / Why table as ruled decision rows with `rubric`. A page composed around what was written leads with one hero and takes one of three shapes (hero + rail, story + rail, a band opener); the page check says so when it doesn't. The brief prints them all. DESIGN.md and docs/a2ui-views.md describe the parts; ADR-0065 records the choice of levers over model-written markup.
- 66a8297: Correct a notebook's limits, checks and done-whens in its conversation.
  
  Say "a 4 qt bowl is fine", "the budget is $600 now" or "we don't need it by Friday", and sua's correction card shows what that changes. Applying it changes or removes the rule where it is.
  
  - **A changed check:** its results are forgotten, and the options sua ruled out on it come back. Then every option in the running is checked on the new check. A check taken out brings back what it ruled out.
  - **A changed limit:** the options it ruled out come back and are checked again, and the next search uses the new limit.
  - **Rules that change together:** when another rule has to change with it, such as a limit and the check that applies it, the card changes both.
  - **Your own rule-outs** stay as they are.
  - **The card** lists the first few options, then how many more, and finds the rule by its words.
  
  With this, corrections cover every part of a notebook.
- e68dd12: Run a notebook again as a new notebook: the same setup, none of the content, the old one archived.
  
  Edit → Manage this notebook → Run again as a new notebook… (or tell sua "clear this and run again" and approve the card) creates a fresh notebook with the same setup (what it's for, limits, done-whens, checks, stages, fields, steps with their agents, schedule, pipeline, its page and whose it is), none of the content (no options, notes, decision, answer or plan, who it's about, photos or history), starts its first step, and archives the one you were on; each notes the other, and Restore brings the old one back. No template is made. New `notebook-rerun` conversation action; `createNotebookFrom` takes `layoutBy`.
- 805b30d: Large strings in a run's stored inputs are kept once, and a new `sua db compact` shrinks the run database.
  
  A node's recorded inputs and a run's resume context repeated the same large text run after run. inbox-triage, for example, stored its kernel, the agent catalog and the runnable specs on every turn. Each string of 4 KB or more is now stored once, in a new `run_blobs` table, and referenced from the row. Reading puts the text back, so the run page, replay and resume see exactly what was written, and the retention sweep drops strings no run refers to. `sua db compact` rewrites rows stored before this change and then VACUUMs the file. On a copy of a real install it took `runs.db` from 510 MB to 351 MB in about 4 seconds, and all 8,082 node rows read back identical.
- afab00e: Follow a runbook one step at a time.
  
  A Runbook page's steps have a Follow along button. It opens one step at a time, full screen and in large type, with Back, Next and Done & next (which ticks the step); the arrow keys and a swipe move too, and Esc closes it. Your place is kept in this browser, so reopening picks up where you were, and the screen is kept awake while it's open where the browser allows (the Wake Lock API).
- 6dd66ff: A runbook's writer gives goals, phases, what you'll need, a recap and a self-check.
  
  A runbook answer can now carry a `lesson`: what you'll be able to do, what you'll need (one item each), how you know you're done, three key points, what to try next, and a short self-check with answers. Each step can carry a `phase` ("Prep", "Make", "Finish"). The writer is asked for them; core keeps them (`cleanRunbookLesson`) and adds `runbookNeeds` (what to have ready, split from an older runbook's ready part) and `runbookPhases`. The page data carries them at `/notebook/runbook/lesson`, ready for the lesson-style Runbook page.
- 476bc1d: A notebook that asks to be taught something starts on the Runbook page.
  
  "Teach me how to make a PB&J sandwich", "walk me through filing a 1099" or "how do I set up a Raspberry Pi" now starts on the Runbook page, and its write step writes a runbook (steps with how, what you'll see and if not). A question such as "how do I choose a CRM?" still gets the Answer page. Once written, a Runbook page is kept as it is instead of being recomposed around one part, and the page agent's "Let sua pick" knows the Runbook page too. New in core: `asksForRunbook(notebook)`.
- 9cf6fbb: A runbook opens like a lesson and ends with a recap.
  
  The Runbook page now opens with what you'll make and what you'll be able to do, beside At a glance, then what you'll need as boxes to tick. After the steps and what goes wrong comes Finish: "You're done when…", the key points, what's next, and a self-check with its answers folded. How sua knows this (the answer and how sure, why it's done this way, what it rests on, its sources and the evidence) is folded at the end. The brief and PDF print the same, with the self-check's answers. A runbook written before lessons still lays out, and a notebook that picked the Runbook page gets the new layout without picking it again (ADR-0097). New A2UI component: `RunbookLesson`.
- 71225d9: The Runbook page reads like a recipe.
  
  The answer now sits beside an At a glance card: how long it takes, how many steps, who it's for, and what you'll end with. Then come:
  - Before you start;
  - the steps, as cards: how, ✓ what you'll see, an If-not aside, a Done box, and the thing to copy inside the step that uses it;
  - If something goes wrong, as symptom → fix;
  - why it's done this way.
  
  The research is folded at the end.
  
  The page places each part of a runbook by what it's for, not its title, so a rewrite keeps the layout. An answer written earlier works out each part's role. The brief and PDF print the same, each step whole on one page. The writer now gives each part a role, the glance, and real step times.
- d3ec40a: A runbook's steps show your progress.
  
  A Runbook page's steps are grouped by phase ("Prep · steps 1–2"). A bar stays at the top of the steps: how many are done, how long the rest takes, and a menu to jump to any step. A step's sources are small numbered marks, its usual mistake is folded under "Stuck?", and ticking Done moves you on to the next step. On paper the phases print as headings with a "__ of N done" line, and "Stuck?" prints small under each step.
- 473d2bd: A Runbook look for notebooks: steps with how, what you'll see and if not, and things to copy.
  
  Choose **Runbook** under Edit → How it looks for a primer, a how-to or a lesson, then Write again. The answer says what you'll have at the end and how long it takes. Each step can say how to do it, what you'll see when it worked and what to do if not, with its time. The writer's own advice is marked Advice. Up to three parts hold something to copy (a prompt for Claude, a starter file), with a Copy button on the page and printed in the brief and PDF. Save it as a template to start the next one that way.
- 7d78e86: A provider that's out of quota or unreachable is skipped by every sua process, and Settings → LLM shows it with a Try it now button.
  
  Cooldowns were kept per process, so the dashboard, the Temporal worker and the scheduler each had to fail on a provider before skipping it, and a restart forgot them all. They're now shared through `data/provider-cooldowns.json`: each process re-reads the file when it changes, a success anywhere clears it, and it survives a restart. Settings → LLM shows each provider being skipped, why and until when, with **Try it now** to clear it.
- 3b123d7: The shortlist page shows the write-up: the lay of the land leads, the write-up's parts and what it rests on follow the head-to-head.
  
  Once a shortlist is written up, its page leads with *The lay of the land* (how well checked beside it) in place of the where-it-stands callout, which moves under the stat strip as *By the numbers*; after *Head to head* come *The write-up* (the field in groups, the top three and why, what to do next) and *What it rests on* (the patterns across the field, what's still open). Before it's written the page is as it was. A page sua drew for the notebook gets the same parts added without changing its kind (the page agent's `written` says `writeup`); `notebook-read` and the brief are unchanged.
- c110f30: A shortlist can be written up: the lay of the land, its groups, the top three and why, what to do next.
  
  A write step with `"shape": "writeup"` (the drafter lays it in after check, before decide; or add `Write up the field (write; writeup)` on the Prompt tab) has sua's writer read the field ranked, with what each option passed and failed, a few ruled out with why, and the pages that explain what to weigh, and write the story of it in the answer's shape (kept as the notebook's answer, ADR-0069): the lay of the land, how well checked, patterns across the field, what's open, and three parts: *The field in groups*, *The top three and why* (*Why these*, once you've chosen) and *What to do next*. A done-when worded as a list ("A final list of 10 roles recorded") is given by the groups table. It is written again with Write up again, Update all, when you decide or change picks, and when a scheduled search finds new options. `notebook-read` prints it as Write-up.
- 1bcb983: A site read glances at up to five linked pages, so what's one click away isn't called missing.
  
  The site reader now also reads up to five pages the page links to on the same site, one level deep, as text only: pricing, customers, how it works, about, questions. Proof and answers to a buyer's questions may come from those pages, and code says which one. Pricing or social proof on a linked page shows as "one click away" in the review instead of missing. The read of the first screen and the page's lines stays on the page you named. web-screenshot gains a `linked` input for this.
- 8f67419: Site reader: reads a web page the way a first-time visitor does, and says how it reads, quoting the page's own words.
  
  A new example agent reads a page and covers:
  - who it's for and what it must get a visitor to do, marked given or assumed;
  - the five-second read on desktop and phone, including what a stranger would repeat back;
  - what works, and up to ten observations (each a quote, its section, the part's job, a verdict, and observation or opinion);
  - the call to action;
  - claims and their proof;
  - the buyer's objections;
  - jargon, pricing and social proof;
  - what it couldn't see.
  
  Every quote is checked in code against the page's words, and the read reports how many were dropped.
  
  web-screenshot with `outline` now also opens folded sections, such as an FAQ's answers, so their words are read. Links and forms are never touched.
- c6c8195: Ask "does my site read well?" with the page's address and get a site review.
  
  The answer reads the page as a first-time visitor does, then gives a verdict and up to three changes, each a before and an after. Code decides what stands:
  - **The before:** it must be the page's own words, found on the page. Any other change is dropped and counted.
  - **The after:** anything it adds that the page or you never said (a number, a name, a promise) is marked *needs proof*. Any qualifier it drops from the before is named.
  
  The review's parts follow one order: who it's for, the changes, the first five seconds on a desktop and a phone, what works, the call to action, proof, objections, jargon, and what the read couldn't see. Confidence is capped while who the page is for is assumed.
  
  You can say who the page is for, what it must get a visitor to do and where visitors come from in a few words. Nothing waits for these answers; given later, they read the page again. A notebook's given inputs can now be short answers like these, not only pastes. See ADR-0107.
- 6d9e4af: A site review's poster leads with its rewrite.
  
  The answer poster now gets a site review's checked changes. Code, not the model, sets the poster's lead: "Say instead" and a change's "after" word for word, preferring one that needs no proof, with the line it replaces under it. The lines the review changes are ringed and numbered on the screenshot of the first screen. A site review's poster needs no numbers, and when none of the changed lines shows on the first screen, there's no poster and it says why.
- aa11480: Write and edit skills in the dashboard.
  
  A new Skills page (Agents → More → Skills) lists every skill — shipped, yours, or your copy of a shipped one — with its size and the agents that use it. Write a new one or paste a whole SKILL.md; edit one (a shipped skill saves your own copy, which agents use instead); restore an old version; add a skill to an agent or take it off; delete one you wrote once nothing uses it. Nothing is saved that would leave an agent unable to run: the usual checks (6 KB, no templates) and every agent's skills kept under 16 KB together.
- 55880ca: Ask sua about your skills, and have it write, change or add one from a conversation.
  
  sua now sees your skills (what each is for, where it's from, which agents use it) and reads one in full when you name it. "Make a skill from this" or "add a rule to research-shape" hands the job to a new skill-drafter agent, which itself uses a new shipped `writing-skills` skill; drafting changes nothing and ends in a Save the skill card with the text or what changes. "Use web-search in my news agent" gives an Add the skill card. Approving saves the skill and each agent as new versions, all or nothing, and is refused if the skill changed since or an agent's skills would go over 16 KB.
- 71fb1e6: A briefing's sources show their pictures, on the page and in the PDF.
  
  A briefing on a subject keeps each source page's own lead picture and credits it to its site; no image search is run for it. Sources are drawn as cards with their pictures whenever any has one (also on the Answer and Company briefing pages), and the brief and its PDF now carry them: before, the brief drew sources as three text columns and dropped a Stories part altogether. A photo from one of the sources sits beside the briefing's lead, the subject's own site first.
- ac605da: Every notebook page shows where its sources are from.
  
  The "Where its sources are from" list (each publisher of the pages sua learned from, linked to its pages) was only on the Answer and Runbook pages. Now every page has it once the notebook has learned from a page: the shortlist, meeting and company briefings, plans, watches, and pages sua draws. "Where sua looked" is now called **Search log**, so "sources" means one thing.
- b234a23: A notebook step that comes out short says why.
  
  A stuck step now says, under it on the page and in sua's message, what its last try did: which places its search looked and that none had a match, which one blocked it, that what it found was already in the notebook or ruled out, that a check couldn't be confirmed from a source, that a page blocked the page reader, or that its run timed out, with the agent's own words when it gave any. The reason stays on a step you moved on from (new `why` on a notebook step), and sua can answer "why did that step stop?" from it. A run's note also counts the notes a search leaves ("1 new, 1 note") instead of calling them new options.
- 2511346: Following an answer from Claude: a look with nothing new says "still working", with the time so far and about how long is left.
  
  - `sua-show` with `wait` used to send the whole view again when nothing had changed, so Claude retold it. It now sends a short reply (the step it is on, how long that has run, the time so far, a range for what's left) and a small status card whose clock counts up. The first look, a look without `wait`, `full`, and any look with news still get the whole view, which carries the same times.
  - The time left is an estimate from past step runs on this machine. New in core: `NotebookStore.stepRunTimes`, `stepTimeRanges`, `answerTiming`, `spanWords`, `leftWords`. A step past its usual time gets "longer than usual" and no figure.
  - More pages found mid-step now count as news at the next look (ADR-0121).
- d572b83: A briefing on a subject is written in parts.
  
  A subject briefing's write step now writes a two-sentence lead and up to four parts, each with the sources it rests on: what it is and who is behind it, what it offers and who it is for, how it works and what it costs, and what others say. A part nothing supports is left out and noted under what isn't known. "What others say" is kept only when it rests on a source that isn't the subject's own site. Each part ticks the done-when that names it. A text part on the page and in the brief now shows its sources.
- 945c517: "Tell me about X" makes a briefing on that subject.
  
  Asking sua to learn about one named thing (an organization, a person, a product or a topic) used to be drafted as a question to answer. It is now a briefing on that subject (ADR-0080): the notebook keeps who or what it is on and its own site, an organization or a person is looked up first (facts, logo, competitors), every search names the subject and looks beyond its own site, and no general guidance pages on the wider topic are added. The site you gave is kept as an organization's website. The notebook starts on a new ready-made page, **Subject briefing**.
- 3d40428: A drawing can show a page sua screenshotted and mark exactly where a phrase is on it.
  
  `web-screenshot` takes `find`: up to 8 phrases from the page, each returned in `found` with the box it fills on the picture. `picture-from-svg` takes a picture the same run already kept by name (`<image href="run:research-1.png"/>`), so a drawing can show a screenshot and ring a sentence on it without fetching or pasting the picture. Its notes now flag text set straight on a picture with no solid shape behind it. This is the groundwork for answers that look at a page and give a result you can share as one picture.
- c3bbca8: Edit the talking points sua wrote.
  
  **Edit** on a briefing's agenda (and **Edit the points →** on a done write step) opens a page where you reword each point, why it matters and its question, move points up or down, remove some or add your own, and change the questions to ask and what to watch for. The themes a point rests on stay as they are, so its quotes are still theirs. The briefing and its brief show what you save; Write again says it replaces your edits.
- 188295b: Tap a source to check it.
  
  Wherever a notebook cites a page sua learned from, its name now opens a small card: who publishes it and what kind of source, the quote it was filed with, whether that quote was found on the page, and Open. A finding's Verified / Supported / Unverified tag opens to say what it means, so both work on a phone. The sources list gets a line on top: how many pages from how many publishers, and how many quotes were found on their page.
- 935ca2c: Templates from skills: a generic template drafter, the evaluate-software and software-rubric skills, and a software scorer.
  
  Ask sua for a template from a skill ("build a comparison template for picking a CRM") and the new template drafter follows the skills you name to draft a whole notebook template. It covers what each notebook asks for, its gates, its weighted criteria with what 0–4 mean, and its steps and page. The draft is checked in code before you see it on a **Save the template** card. Agents can now take skills chosen at run time (`skillsFromInput: <INPUT>`). Two shipped skills, `evaluate-software` and `software-rubric`, make comparison templates. The `software-scorer` agent scores each option's criteria from research, and keeps a score only when code finds its quote on the page it cites; everything else stays unknown, never 0. A notebook's FIELDS input now carries each criterion's weight, anchors and side, and an agent's `<notebook>` block that only sets facts on options it already has is filed directly.
- 6c5853c: Any conversation can use a notebook you link, archived ones too.
  
  Paste a notebook's link into any thread and sua reads what it knows, as notebook-read does, and answers from it with its sources. Before, it said the notebook's contents weren't available. Archived notebooks are no longer invisible: one you name is found among them and linked. When sua starts research from there, starter-research gets what the notebook already knows through its new optional `KNOWN` input, and goes after what's new.
- fc4a54c: Make a poster: an answer's TL;DR as one picture of its point, its numbers and the page it names.
  
  **Make a poster** appears on the TL;DR picture's page for a written answer whose question named a page. It runs the answer-poster agent in the background, within the question's budget, and the run counts toward it. The picture is filed under the answer's Pictures and, while it's the newest, is the whole TL;DR card, edge to edge.
  
  The poster is set in the answer page's look: its fonts and colours, your brand theme's when you have one. When there's no poster, the page says why. `picture-from-svg` now loads JetBrains Mono where it draws, as the TL;DR card does, so drawings set in it no longer fall back.
  
  Without a poster, an answer's card counts its sources and findings instead of "options in the running", and its lead ends at a whole sentence.
- 472cddd: The TL;DR card can be composed as an A2UI view around its photos.
  
  Redrawing a notebook's TL;DR picture can now lay the card out freely: a photo full-bleed with the headline over it (`PhotoCover`), a grid of its photos (`PhotoGrid`), and any of the standard card's parts (`TldrPart`), arranged with Column, Row, Columns and Text. Every picture, name and number is bound from the card's own data (`/tldr/…`), never written in; each photo is credited on the card; a view that can't be drawn falls back to the fixed layouts. The PNG, the page's card and the brief and PDF draw it the same way. New in core: `checkTldrView`, `tldrViewGuide`, `TLDR_COMPONENT_NAMES`, and `ViewValidationOptions.tldr` (ADR-0096).
- ce082b3: An answer's TL;DR card that only repeats it is shown small.
  
  When an answer's TL;DR card is set to Always but has no poster, photo, chart or person in it, it's only the answer and its findings again. Its page now shows it as a small thumbnail with a link, not as a second copy of the answer above the answer. Cards with a poster or photos are unchanged, and the brief and PDF still show it full size.
- cd01433: The TL;DR card shows on a notebook's page, brief and PDF only when it adds something.
  
  By default (Auto), the TL;DR card shows when it says something the page doesn't: bars comparing the options, its sources' photos, or who it's about with their photo. An answer's card, which only repeats the answer, is left out. **Download / share → TL;DR card on the page** sets it to Always or Never. The TL;DR picture itself is still there to open, download and redraw.
- 7a52372: A notebook's TL;DR picture can use its drawing, the same art as its card.
  
  A TL;DR layout that leads with a picture (cover, spotlight) used to fall back to a plain card when the notebook had no photos. It now uses the notebook's drawing: its card's colour and icon, filling the frame. **Use its drawing** on the Redraw page (or "use the illustration") makes it the picture even when there are photos, and "no picture" draws none; the choice is kept with the redraw (`picture`). A picture you chose for the notebook in its conversation now leads its TL;DR photos too.
- 3535c6c: The TL;DR picture shows an illustration drawn for the answer.
  
  The newest picture added to an answer (an artboard an agent drew for it) is now one of its TL;DR picture's photos. It leads when it's newer than the photo chosen for the notebook, so a new artboard takes over from an older photo, and choosing a photo afterwards puts the photo back in front. It's shown whole on white, never cropped, and credited "Drawn by" the agent that made it; on a cover that lays the headline over its picture, the words go under an illustration instead. Redrawing the picture tells sua which of its photos is an illustration.
- 942dcd0: A briefing's TL;DR picture uses its sources' photos.
  
  The TL;DR picture of a briefing on a subject now shows up to four of its sources' own photos in a strip, each with the site it is from. A new **gallery** layout puts the photos first (Redraw → **Use its photos**), and a cover or spotlight shows a photo large where it used to enlarge the subject's logo. The photos are the sources' own, never from an image search; "no photos" leaves them out.
- f8b4c01: Three TL;DR picture layouts that lead with the picture.
  
  Cover (the lead's photo or the person's portrait as a band across the top), Lineup (the top three or four options side by side as picture tiles with their names and values) and Spotlight (the picture down one whole side). Ask for them on the Redraw page ("lead with the photo", "show the top options side by side") or press the new Lead with the photo starter. A photo sits whole over a blur of itself, a logo whole on white; with no picture to lead with, the closest layout that works is drawn instead.
- 6b06eb7: A TL;DR redraw is always composed, shaped for its page.
  
  **Redraw** on the TL;DR picture page now always lays the card out as an A2UI view, and never picks a fixed layout. Unless you say otherwise, it follows what the notebook's page prefers: landscape, leading with the bars for a shortlist, the portrait or photo for a briefing, the sources' photos in a grid for a subject, and the headline and findings for an answer, runbook or plan. The page shows that preference, and **Fit this page** asks for it with one press.
  
  If sua can't compose the card, the picture stays as it was, and the page says why and offers **Try again**. The MCP `notebook-tldr` tool now replaces a composed card when it's given a layout.
  
  Also fixed:
  - A composed card no longer shows the same photo twice when two sources share it, even when one is a resized copy.
  - A photo set beside the words under the card's header now sits inside the card's margins. It no longer runs off the card's left edge or up against the headline.
  - Two older forms only allow going back to a page on this dashboard: installing a pack (`returnTo`) and allowing an image host (`redirect`). Before, they also followed `//other-site` or `/\other-site` off the dashboard.
- 5b2b474: Ask sua to redraw a notebook's TL;DR picture.
  
  Download / share → TL;DR picture → Redraw… opens a page where you say how you want the picture drawn ("make it suitable for sharing on LinkedIn", "more editorial", "be more creative") or press a starter. sua chooses the size, tone, layout and parts and may write a headline and a takeaway; the picture is still drawn from the notebook's data, and any number in sua's words must be in that data. The result is kept as the notebook's picture, with Undo and Back to the standard picture. New `notebook-tldr` system agent (ADR-0072).
- f0b6845: The TL;DR picture can be drawn in other sizes, tones and layouts.
  
  Groundwork for redrawing the picture from an ask. The same notebook data can now be set as a landscape (LinkedIn), square or portrait picture, in a plain, editorial or bold tone, stacked, split or with one thing very large, with an optional headline and takeaway. A notebook can keep one of these as its picture, with undo back to the standard one. By address for now (`tldr.png?size=landscape&layout=split&tone=editorial`). New `tldr_json` column and `notebook_tldr_history` table; core exports `TldrSpec`, `cleanTldrSpec` and the lists of sizes, tones and layouts.
- 4b7d798: Ideas for a tool, starting from an agent, an input, or an outcome.
  
  Tools → New tool → Describe it → **Or start from…**: pick one of your agents, paste or describe something you have, or say what you want to end up with, and sua's new `tool-suggester` agent suggests up to four tools, as cards saying how each helps; Use this fills the box. The same ask within the hour reuses its ideas. Also fixes Use this, which since the ideas cards appeared filled a hidden box, so Draft it always drafted the first idea.
- 699b587: Ideas for a tool to make, from your own agents, and Make a tool from a step.
  
  Tools → New tool → Describe it no longer starts empty: it shows up to five ideas worked out from your agents without a model — a web address two or more of them fetch, or near-identical commands in two or more — each saying which agents it came from, with Use this to fill the box. A command or prompt step has **Make a tool** (Nodes tab and the diagram's step dialog), which opens Describe it with that step. A drafted description keeps its line breaks.
- e7afe72: The model sees what web-screenshot took.
  
  A screenshot taken by a model is now handed to it as pictures (the first screen, or the top of the page in up to 3 readable views): claude and codex get them as image content in the tool result. An OpenAI-compatible provider gets them when marked `vision: true` in its settings (new knob, off by default); otherwise its result says they weren't shown. The pictures go to the model only, never into the run's outputs or trace.
- 17776db: A card that points several agents at a shared tool, all or nothing.
  
  The inbox can now carry a `tool-refactor-apply` card: a new tool (or one of yours) and an edit for each agent that then calls it. Approving checks everything first (the tool as `sua tool add` would; each agent not changed since, using only tools that exist or this one, giving back the same outputs), then saves the tool and each agent as a new version, and undoes them all if a save fails. The agent-editor card's checks moved to a shared module (no change in what it accepts). sua starts proposing this card in a following release.
- 1a2314b: Ask sua to point several agents at a shared tool, from a conversation.
  
  Say "point my job-board agents at a shared tool" and sua proposes `tool-refactor`: two new system agents draft one tool for what those agents' command steps do (or pick one of yours that already does it) and rewrite each agent to call it, each checked with one more try, all without changing anything. It ends in one card to approve (the tool, each agent's change, what was left out), which saves it all or nothing. The analyzer and builder now see your tools too, so a one-agent fix can call one.
- dae7ef5: Add your own tools: a command or a prompt, with `sua tool add <file>`.
  
  A tool you add gets its declared inputs (defaults applied, required ones checked, undeclared ones refused). A command tool gets them as environment variables (`$url`), never pasted into the command, and a prompt tool as `{{inputs.x}}`. A model can call a command tool from an `llm-prompt` or `goal` step's `tools:` list. `sua tool remove <id>` removes one, and `sua tool show` prints its command or prompt. Saving warns about unquoted inputs, `eval`, `rm -rf`/`sudo`, and curl on an input URL.
  
  The community shell gate now follows what actually runs a shell: a step whose `tool:` is `shell-exec` or a command tool, or whose `tools:` list offers one, needs the same opt-in as a shell step. Before, such a step ran without it.
- 077241b: Every kind of notebook checks its sources' quotes.
  
  Before, only a notebook that wrote an answer or a write-up had its source pages traced (each quote looked for on its page, in code), and only at its Check step. Now the pages any step files are traced on their own once that step finishes, in the background: shortlists, meeting, company and topic briefs, watches, and Search again, Look again and Update all. A Check step that comes next waits for that trace and reads only what's left. An answer's Check step, which has no checks of its own, now starts on its own when the steps run straight through.
- 5fa81e8: sua answers in fewer turns.
  
  An action that says what it did in a line (changing a notebook's page, adding to a notebook, adjusting Home or a board, a schedule, a setting, a dashboard) is now sua's reply when it finishes, instead of being followed by another model turn 15 to 30 seconds later that repeated it. A failed one still gets a turn. sua's proposed actions are also checked before its reply is posted: when every one is refused and sua will try again, the reply that described the refused action isn't posted, so the conversation no longer shows "Done: I changed…" followed by a refusal.
- 0bd5594: Update a briefing in one go, from the page or by asking sua.
  
  A briefing's folded steps line has **Update all →** first: it runs its done profile, find and write steps again in order (Look again, Search again, Write again) as one run, then sua says in the conversation what's new since the last run. Asking sua "rerun the briefing" or "check what you found since last time" gives one **Update it** card that does the same. The step links on that line now follow the steps' order instead of last step first.
- b33efc5: Update a shortlist in one go: search again, then check only the new ones.
  
  **Update all** (and sua's **Update it** card) now covers notebooks that search and check, like shopping and job shortlists: it searches again, then runs the check step on just the options that search found (in its top N, when it has one), leaving your picks, what you ruled out and the step's place as they are. sua says what was found and checked in the conversation.
- 10e04b4: Updating a shortlist now sources the new options too.
  
  **Update all** (and sua's **Update it** card) runs a done source step after Search again, for just the options that search found: an agent that reads each option's own page reads each new one (up to 8), and another agent is given only those. So new roles or listings arrive with their facts (level, pay, price) filled in before they're checked. Options it already had are left to the step's own button.
- 7b4207b: An answer waiting on a choice says so in Claude, with why and where to choose; one option can be read by ID or pasted link.
  
  - `sua-show` reported "stuck (failed)" for a step asking Try again or Move on, and "researching" for a step no agent could do. Both now read **waiting on you**, with the step, the reason, the choices and the inbox thread they are in. `wait` returns at once on a waiting answer.
  - `answerStatus` returns `waiting on you` for an unwritten answer with a stuck step or a next step that can't start. `failed` now means ended with nothing written. New `answerWaiting` and `NotebookStep.blocked` in core.
  - At a run's first step sua checks every later step for an agent and says which can't run. Pressing Next step on a look-up or check that can't start skips it with a note and goes on, where it used to answer "This step needs an agent" and stay put.
  - `sua-show` takes an option's ID (`op:<answer>/<option>`) and returns its facts with sources, its checks and its own link. It also takes a link to an answer, option or thread page in sua.
- 9d059a4: A notebook that keeps watch says what changed since last time, first.
  
  A watch notebook ("tell me when a used X100V under $1,200 shows up") searches on a schedule, every morning unless you say otherwise. The drafter sets that up with a find step and no decide step. The new ready-made **Watch** page, which sua picks for these notebooks, leads with what changed since the search before the latest: new options, price changes (marked better or worse), other facts that changed, ones whose page said they're gone, and ones the latest search didn't find again, with a line summing it up. All of it is worked out from what the notebook keeps (core `notebookChanges`), never by a model. The first search reads as a first look. The new **Changes** widget is in the A2UI catalog, and the data paths are `/notebook/changes` and `/notebook/changesIntro/*`.
- fe7d301: New `web-screenshot` tool: a picture of a page, kept with the run.
  
  An agent can take a screenshot of a web page (the first screen or the whole page) as proof of what it said, or for a page whose text can't be read. Each picture is kept with its run under `run-files/<run id>/` and shown on the run page under its node. Every request the page makes is checked against private addresses. Needs Playwright's Chromium (`npx playwright install chromium`).
- 98bf6f3: An answer's ladder or split can be moved: sliders above the drawing recompute it in the browser, and Reset puts it back.
  
  The writer may name up to two what-ifs on a ladder or a split (`params`: the amount it divides, a ladder's longest term, its number of rungs); the value is always the diagram's own, so the slider rests on what was written. The page draws a slider per what-if above the diagram, recomputes it as you move (a split re-divides in its parts' proportions; a ladder scales its rungs, or rebuilds equal rungs for another count) and keeps what you moved it to in your browser only; nothing is written to the notebook, and Reset clears it. The arithmetic is shared with the server (`assets/diagram-math.js` mirrors core's `recomputeDiagram` and the dashboard's layout; a test keeps them the same). The brief prints the diagram as written and says where it moves; the page agent sees which parts can move and prefers one as the hero.
- 80d3ba0: A briefing says what's new since the last run.
  
  When a meeting or company briefing runs again, a band at the top says what that run found that the one before didn't: new and changed facts ("Changed: Role, VP Ops → COO"), new competitors and other companies, new findings, and talking points that are new or dropped. A recheck that finds nothing says so. New and changed facts are marked in What we know, the brief starts with the same section, and the timeline notes each Look again and Write again.
- 000adfc: When what a notebook found disagrees with who it's about, it says so, and you can settle it.
  
  A new system agent, `notebook-reconciler`, compares a notebook's profile (role, company, where they're based) with what its steps found. It runs after find, source and profile steps, and before talking points are written. Disagreements about the present show at the top of the notebook: the question, and each side with its source and date. **Check it** has sua look it up as of today and keep the sourced answer, and **It's …** keeps the side you know is right. Until it's settled, the talking points state neither side and open with a question that lets them say. Core adds `NotebookAboutOne.conflicts`, `cleanConflicts`, `setAboutConflicts` and `settleConflict`. See ADR-0062.
- 36cfa31: sua shows at once that it heard you, and a ready draft puts Start where you can see it.
  
  New standard "working" component (`working()` / `window.suaWorking`, `.working` in components.css, DESIGN.md "Working"): a spinning ring, inline or as a panel with a title, what you asked in your words, what it's doing and an elapsed time. Starting a notebook now changes the button to "Drafting…" and shows the panel right under the box (above your templates) instead of a small dot below them. A ready draft opens with a ✓ "Your notebook draft is ready" and **Looks right, start it** at its top, the page scrolls to it, and the bar with Start stays in view while you check the draft. The notebook page's own working signs (setting up, steps running, talking to sua, Edit's changes and looks) use the same ring.
- 8e08981: A notebook that asks a question gets an answer, on a page made for it.
  
  A write step can now write the answer (`"shape": "answer"`, or `(write; answer)` in the Prompt tab) as well as talking points. sua's writer answers what the notebook asks from what it found. It says how sure it is (sure, fairly sure, not sure yet) and why, gives 3 to 6 findings, each linked to the sources it rests on, and lists what's still open. The drafter ends a question-shaped notebook with it instead of decide. The new ready-made **Answer** page, which sua picks for these notebooks, shows the answer (or where it stands until there is one), the findings and what's still open beside the steps, then the evidence as a table. The brief prints the same. Agenda gains `questionsLabel`, `watchLabel` and `empty`, Callout gains `nextLabel`, and a page part can wait for an answer with `"when": "answered"`.

### Patch Changes

- adedebc: Starring an agent keeps you on the Agents list.
  
  The star used to send you to that agent's page. It was meant to return you to where you clicked, but the dashboard doesn't tell the browser which page a click came from. The form now says where it was sent from: the list with your tab, search, sort and page.
- 2720e03: An answer fills the page while the sua drawer is open.
  
  - **With the drawer open:** the answer takes the full width; its Sources list follows it at the end, and the ask card stays hidden.
  - **A briefing's cover:** the name wraps inside its column instead of running past the card.
- 01b113e: An answer's find step counts the sources it found.
  
  A notebook that writes an answer gathers sources, often filed as evidence rather than options, but its find step counted only options, so one that found 12 explaining sources said "0 of 8 found" and moved on short. Each page filed as evidence now counts toward the goal, once per page.
- cab9a06: An answer explained from sources alone has Download / share.
  
  A notebook that ends in sua writing (an answer, a briefing, a plan) whose findings were all filed as evidence, with no options, had no Download / share menu, so its brief and TL;DR picture couldn't be opened or saved from the page. It now shows the menu with the brief and the picture, and leaves out the spreadsheet and the extended brief, which would be empty.
- 93a99ff: An answer stops when it has nothing, instead of running on empty.
  
  A find step that finds nothing new gets one wider try (no site or publisher limits, broader words) before it stops with Move on first. A check step with nothing to write from no longer goes on to the write-up by itself: it stops and says the find came back short, rather than ending with "nothing to answer from yet".
- fe68abe: What an answer shows can be trusted: its sources, its confidence and its poster.
  
  **Sources**
  - The source count and "where its sources are from" cover only the pages the answer cites.
  - The page the question named is filed as a source.
  - An answer's evidence is shown as sources: no "best price", Pick or Rule out.
  
  **The brief**
  - The brief's head lists only the links the answer rests on.
  - Its closing note no longer says "found 0".
  
  **How sure it is**
  - Confidence is capped at "not sure" when everything cited is from one publisher, or when the answer calls its own recommendation a hypothesis.
  
  **The writer**
  - The writer keeps a source's qualifiers on its numbers, and its recommendation must stand up to its own case against.
  
  **The poster**
  - A poster drawn before the answer was rewritten no longer leads the TL;DR.
  - A poster's lead must be the answer's own words.
  - Poster runs are no longer listed as runs not in the answer.
- 34200b1: An archived notebook stops.
  
  Archiving a notebook, or running it again as a new one, only hid it: its steps could still be started from a tab left open or a card in its conversation, so the old notebook kept searching and checking beside the new one. Now a step that is running stops when the notebook is archived, its step buttons and cards are retired, and nothing starts until it is restored.
- 1f2acd5: The dashboard tracks the work it starts without waiting for it.
  
  Triage turns, notebook steps, page decisions, webhook runs and the other launches the dashboard doesn't wait for now go through one registry instead of a bare `void promise`. A failure nobody caught is logged with what it was (`[background] runTriageAgent failed: …`) instead of an anonymous unhandled rejection, and tests wait for these launches at teardown, so they no longer write to a closed test database. This is the first step towards a dashboard shutdown that lets running work finish.
- 0ee0538: Tests check what the code does, not how its source reads.
  
  The guards that read `node-spawner.ts`, the Temporal activity files and `notebook-steps.ts` as text are replaced by tests that run the code. A behavior file's `{{inputs.X}}` is checked to stay literal in the prompt a model endpoint actually receives. The behavior block is checked to cross the Temporal activity boundary and to lead the prompt on the worker. A written Runbook page is checked not to be sent to the page agent again. A harmless refactor no longer turns main red, and a real regression still does.
- 964f59e: A board's goal area folds to one row, says what's running, and never prints "[object Object]".
  
  - The goal, sua's suggestions and the layout tools (Arrange, Suggest a layout, Undo, How it looks) are one part of the page that folds to a row; it opens by itself when something needs you and otherwise stays as you left it.
  - A "Running now" strip at the top of a board (and of Pulse's edition) says what is running, with the time: sua reviewing, drafting or redrawing, and any of the board's agents mid-run. It keeps itself current and redraws the page when sua's work ends.
  - A board page that bound a headline to a whole list item printed "[object Object]". A Callout now says an item by its title, and a page that binds words to a list, a list item or an object is refused so sua fixes it.
- 0bc2c12: The front page reads better: the lead agent's own tile goes last in the story column ("More from …") instead of repeating the lede, the figures band sits at the end of the rail when the story column is the longer one, "pct" fields read as "%", and the masthead says "Updated 12m ago".
- 215d10f: A simpler board header, and a review that always works toward the goal.
  
  A board's goal, "Improve this board" and sua's suggestions are now one card (they were a toolbar button, a goal line and a separate box). The button keeps its name on every press, where it used to turn into "Look again". The layout tools sit quietly under the card, and suggestions you've handled fold away. The reviewer is told that a gap in the goal which none of your agents fills must become a suggested new agent, not a note: each round offers at least one existing or new agent that helps meet the goal, and it says "nothing more" only when the goal is fully served.
- f25456a: The brief shows the TL;DR picture's bars, not the whole card.
  
  Inside a shortlist's brief and PDF the card repeated the best lead and the numbers that the "where it stands" paragraph and the key findings already give. The brief now carries only the ranked bars, and the paragraph above them takes the same width. The standalone picture is unchanged.
- c07c763: A notebook's brief and PDF lead with the picture you chose for it.
  
  The brief looked for a page's photo among its sources only, so a picture chosen in the notebook's conversation showed on the page but not in the brief or its PDF. It now prints there, credited, and a saved brief or PDF carries it inside the file. An untitled part (a photo leading the page) no longer prints an empty numbered heading.
- 9cfbc52: Every notebook's brief is one prepared document.
  
  A meeting briefing, a subject or company briefing, an answer, a trip, a watch, an experiment and a shortlist now share one document form in their saved page and PDF: the same head ("Prepared by sua", the kind and date, the title), numbered sections, prose that stops at about 75 characters a line, reference material a size smaller on paper, and a colophon that says where sua looked in one sentence in place of the research log (the extended brief keeps the log).
- a585abe: A shortlist's brief keeps its "where it stands" paragraph.
  
  The TL;DR card had replaced the paragraph at the top of the brief and PDF. The paragraph is back, with the card after it: the words say where things stand, the card shows it.
- 3cd3e61: A brief's first page is the one to carry in.
  
  When a notebook's page opens on who it's about, the brief's head is that person: photo, name, role and a line on them, with the title as a small line above. A meeting briefing's talking points follow two to a row, each with its question, then the questions beside what to watch for. On a real briefing the person and all four talking points now share page 1, and the PDF went from five pages to four. Section numbers are also fixed where two sections in a row of columns were both numbered 1.
- 267604e: A brief opens in your mode however you open it.
  
  A notebook's brief links now carry the mode you use the dashboard in from the moment the page loads (and again as you press one), so a middle-click, Open in new tab or a copied link opens the brief in light mode too, not only a plain click.
- 58ed372: A brief links each competitor, and the writer reads them.
  
  In a notebook's brief, a table cell that names something with its own address (a competitor and its site) is now a link, as it is on the page. A write step now reads the company's competitors too, so a briefing can say who it competes with.
- 78c38db: A meeting briefing's brief leads with what to say.
  
  The saved page and PDF of a meeting briefing now open on who it's about and go straight to What to talk about, with the questions and what to watch for; the facts, their company, competitors and quotes follow. The talking points used to start at the foot of page 2. The notebook's own page keeps its layout.
- 338a711: The brief says when sua couldn't make its PDF.
  
  When the headless browser can't start (not installed, or a Playwright update that needs a newer browser download), the PDF button used to fall back to the print view without a word, which looked like a broken button. The print view now says at the top that the PDF couldn't be made, gives the command that fixes it, and has a Print button; the note shows on screen only. The reason is also logged.
- 6c73800: A notebook brief links everything it names.
  
  A write-up row or step that names a group ("Hims & Hers, Webflow, Human Interest, JLL…") now cites each option it names by company, and the writer may cite up to 12 sources per finding, row or step (it was 4), so they all reach Source notes. The options listed under "Also in the running" and "Ruled out" link to their own pages, and a step's source numbers sit beside its words instead of dropping to a line of their own.
- 65d57b7: A brief PDF's "Own page" links open the page, not the bare site.
  
  The PDF printed the site ("jobs.ashbyhq.com") after each "Own page ↗". macOS Preview turns text that looks like an address into its own link, so clicking there opened the site's home page instead of the job. The site is no longer printed; the link goes to the option's own page.
- 2c77fc8: A notebook's PDF fills its pages and breaks cleanly.
  
  A drawn page's brief (a meeting briefing, a subject briefing, an answer) no longer leaves half a page empty beside a long sidebar of facts: on paper the facts move under the part they sat beside, three to a row. A part that can't print (a chart) prints no heading. A label stays with its list, a table is ruled and repeats its headings on the next page, and the research log at the end is its latest three lines in small type (the extended brief has all of it).
- a19a868: A brief's PDF stays small now that it carries pictures.
  
  With sources' pictures in the brief, a PDF with six photos came out at 19 MB: a PDF keeps each picture at its full size, and stores a WebP as raw pixels. Before a PDF is made, each picture is now redrawn at the size it is shown (times three, so it stays sharp) as a JPEG. The same brief is 0.6 MB.
- 3fc8ac0: A notebook's brief reads better on paper.
  
  In a drawn page's brief, a talking point's reasoning prints in the text colour instead of grey, and the question it ends with ("Ask: …") gets its own line. Each fact's source is a small line under the fact. Labels share one face, links are plain underlined text, a table has no tinted panel behind it, checks use their mark as the bullet, and a goal that only repeats the title is left out.
- 70ee08f: A meeting brief saved as PDF no longer prints one part over another.
  
  Printed, a drawn notebook's brief could put a heading on top of the part above it, squeeze a company card into a column a few words wide, and leave half a page blank. Its columns and stacks now print as flex and block (which split across pages cleanly), parts may continue on the next page while small items stay whole, and a card in a narrow column puts its picture above its words.
- 2d8aa06: A notebook's brief and PDF print what its page now shows.
  
  The brief and its PDF print a notebook's page without the A2UI renderer, so the page's newer parts printed nothing there. They now do: words worked out by functions (counts, ranges, joined lists, "3 days ago"), a search table's rows, values bound in A2UI 1.0's form, and a VegaChart, printed as a table of its data under its title.
- 3ea4732: A brief names the source under its pull quote.
  
  In the brief and the PDF the pull quote's source showed only as a small note number, easy to miss next to the page's named link. The source's name now prints under the quote, with its note number, the way the other quotes in a brief are captioned.
- a7da792: A brief's facts read as a spec sheet, and its quotes sit two to a row.
  
  In a drawn page's brief, facts are now rows with the label in a column at the left and the value beside it, in two columns read down. What they said prints two to a row with its theme above each quote.
- f73be5a: A notebook's brief leaves out searches that found nothing and lists the links you gave it.
  
  Research activity in the brief no longer fills up with "Search returned no options" lines, so the activity that matters fits. The links you gave the notebook (in what it's for, its meeting notes, or what you asked) are listed under its title.
- afac7fd: A brief cites its sources with numbered notes.
  
  In every kind of brief, where a fact, a table row, a quote, a finding or a part of a write-up comes from is now a small number after it, and the pages are listed once at the end under Source notes with their names and links. The site link under every fact, the "Said on" column and the "(From …)" brackets are gone from the body.
- a29ab5d: A notebook's brief uses the dashboard's theme.
  
  The brief (basic and extended, page and shortlist) now carries the dashboard's design tokens and your brand theme (colours and fonts from Settings → Appearance), in the mode you use the dashboard in, instead of its own fixed palette. Printed or saved as PDF it uses the theme's light colours.
- 75149bc: Briefing facts read cleanly: no mid-word cuts, compact money, sizes that say what they count.
  
  A fact about someone or a company (and its summary) was cut at exactly 300 characters, so a briefing's Recent news could end "…AI Video Call. Secu" and its summary "…showed daily a". It now keeps the whole sentences that fit, or cuts at a word and adds "…". In a money fact (revenue, funding, valuation…), a bare large number the researcher returned is written compactly, so "1040000000 (FY2025)" reads "1.04B (FY2025)". A size that is only a number or a range says what it counts ("900 employees"). Facts already kept change the next time the profile step looks again; a value that only changed in how it's written isn't flagged as new.
- 7bff42f: A briefing's Download / share menu leads with the brief.
  
  For a notebook that ends in sua writing (a meeting or company briefing, an answer, a plan), the menu asked "Which options?" with "In the running" and "Everything, with ruled out", as if it were a shopping list. Now it starts with the brief (open, download, PDF, extended) and offers its findings as a spreadsheet last ("What it found (CSV)", "With what it set aside"). Shortlists are unchanged.
- 3da9649: sua's checker names sites that refuse automated reading, and skips their screenshots.
  
  A site that answers the checker with a 401, 403 or 429, or a bot-check page, is now spotted in code: it's named in the run note ("g2.com and crunchbase.com refused automated reading…") and no screenshot is spent on it, since a browser is refused too. Before, naming it depended on the model reading the screenshot, which missed it.
- 7df6581: A check's second look at pages runs side by side.
  
  When a quote isn't in a page's downloaded text, sua's checker takes a screenshot and looks. It used to look at up to four pages one after another in one model run (40 to 90 seconds of every check try); now each page is its own small run (`notebook-look-one`) and they run at the same time. Nothing about what gets ticked changes.
- 8fcd536: A notebook's check step keeps what the web research found for every option.
  
  The check step matched each web answer back to its option by name. A name with an em dash ("Arrive Android app — …"), or one long enough for the research to cut short, didn't match, so those options' answers were thrown away and their checks stayed open however often you ran the step. Now every answer finds its option, and subjects stay within what the research keeps.
- 6fd928b: Two tests catch up with the Stories component.
  
  Tests only: the agent-builder catalog's size limit allows for the Stories entry, and the picture-fit check knows a story's small thumbnail fills its frame. No behaviour changes.
- 3ccf400: The Manage row "Run again as a new notebook…" is now "Clear and run again…" (what it does is unchanged: a fresh notebook with the same setup and none of the content).
- ea842d9: The Company briefing look has no hole, and "What's new" names what the search found.
  
  The Company briefing look puts who the company is, then the answer and what it rests on, down the left beside its facts, so a long fact sheet no longer leaves a big gap under a short profile (on the page and in the brief). "What's new since …" names the new findings ("2 new findings from the search: Collective LLC and S Corp memberships, …") instead of only counting them.
- c3c97c5: `sua-find` shows when each answer was last completed, and a thread stops saying it's your turn once its refresh has finished.
  
  - Each written answer in `sua-find` has `completed` (when its last step or write-up ended, with your computer's offset) and its line says "completed Dec 29", so a stale briefing can be told from a fresh one.
  - A thread stayed "waiting on you" after the update its card started had finished: the turn that proposed the card set it waiting, and nothing settled it again when the card ran. A finished card, and a finished update, now settle the thread: it stays your turn only if it still asks something (another card, a question). The reply's "waiting for you: …" chip goes with it.
- cd51c8e: `sua mcp connect` works when the sua extension is already installed in Claude Desktop.
  
  Claude Desktop refused the entry with "Node.js server requires a resolvable entry point" when an extension of the same name was installed, even turned off. `connect` now sees that and names its entry `some-useful-agents` instead, and says to turn the extension off.
- a33ce06: An answer in the wrong shape is asked for once more on the same provider before the next one is tried.
  
  When a node requires a format (an output contract, such as an `<answer>` block) and the provider answers without it, that provider now gets one more try, told what was missing. Before, the node went straight to the next provider, often a paid one. If the second answer misses too, the node goes on as before.
- 5249af7: A drafted agent asks for your approval where you are.
  
  After "Draft it" on a board's suggestion, nothing prompted you: the suggestion row said it was drafted, the Approve button was in a separate banner at the top of the page, and the inbox item was never marked as waiting on you. Now the board's card shows the draft being written and then the agent with Approve and Decline right there, and the approval in the inbox counts in the top bar's "need you" and on Home (this also applies to agents drafted during a board build).
- 4f4f33a: Starting a notebook from its draft keeps what each step does.
  
  **Looks right, start it** used to drop a write step's shape, so a question notebook wrote talking points instead of the answer (and a plan notebook too). It also dropped a profile step's subject and a source step's facts, because the steps were saved before the fields they name. All three now carry through. Checks on a draft can be as long as on the notebook (120 characters), and a long one, like any draft phrase, ends at a word instead of mid-word.
- ee6fc32: A tidier notebook Edit page.
  
  Tags and Manage move out from under every tab into a column at the right (below the editing on a narrow screen), so the page is shorter and uses the width it has. One intro line instead of two, padding in the text box, the starter chips beside Send, shorter words on Tags, and the summary's "Notes" row is now "Facts".
- 2f01255: The Edit page's starters say what can finish them.
  
  Pressing "Make the page lead with…" (or another starter) on a notebook's Edit page now shows the real options for that notebook: the parts its page has something to show for, the kinds of step it doesn't have yet, facts it doesn't note, done-whens it lacks. Pressing one fills in the whole sentence.
- 6f32969: Plainer words on the Edit page's starter options.
  
  The ways to finish "Make the page lead with…" now say what you'd see ("the best option and its price", "a bar chart of the options by price", "what's done and what's left"), not how the page is built ("as one large number", "the funnel").
- bfb4215: Steadier Pulse tests.
  
  The Pulse edition tests no longer start real agent runs. A test stand-in for starting a run from Pulse records the start instead. That fixes a test that failed on fast machines and a run that outlived its test. Nothing changes for users.
- 97e8a6f: An experiment's notebook has a brief to print or send.
  
  A notebook that shows an experiment had no **Download / share** menu (the menu was only offered once a notebook had options, and this kind has none). It now offers **The brief** as a page, a PDF or an HTML file. The brief ends with **How it was run**: what was run and how many times, what it was asked, each change with its versions and how results were scored, so it reads without the dashboard; its footer says the numbers are counted from the experiment's runs.
- 1578297: An experiment shows where it matters: on the notebook and the agent it was about.
  
  An experiment's finding was only on its own page (and in a notebook made to show it). The notebook whose options were held fixed now has a strip, **Experiments on its options**, with each experiment and what it found; the agent that was tested has **Experiments on this agent** on its page, with the finding and what it rests on; and when you talk to sua in a notebook, it is told the experiments made from that notebook's options. Archived experiments are not mentioned.
- a69ce9c: New experiment is one short page.
  
  The page that sets an experiment up laid out 65 fields, most of them empty: every version of every change showed boxes for instructions, preferences, provider, model and agent version. Now each change says what kind of change it is, and each of its versions is a name and one box of that kind. More versions, a third change and scoring open only when you ask for them. A line at the foot counts conditions, runs and the likely cost as you type, and says when it is too many or too few to conclude anything. The question leads the page and names the experiment when you give no name. The set to hold fixed is no longer pre-chosen for you. A link can fill the page in.
- a4e7c8d: New experiment is five short steps.
  
  Setting up an experiment asked everything on one page. It is now a wizard: the question; the set every run ranks, picked from your notebooks (each showing how many options it has and the first few) or pasted; what changes, one change at a time, choosing first what kind of change it is; whether to score which is better; and a summary of the whole setup to check, where the name and the two rarely changed settings (the agent, and runs of each combination) live. Next checks only the step you're on, Back keeps what you typed, and a refused setup comes back on the step with the problem. A link that fills the page in, as sua's does, opens on the summary. The notebook that shows the results is made with it unless you untick it.
- 1c48417: Shortlists reach their write-up sooner.
  
  Going straight through to a write-up, a source step that stopped short now goes on by itself instead of waiting for Move on, and a check step tries again only when its last try settled at least half of the checks still open. On a real shortlist those waits were about six of its twelve minutes.
  
  One search of a find step can no longer hold the rest up: each has two minutes (it was five), so the step goes on with what the others found.
- cbf6ac3: A notebook search never runs on something it wasn't given, and codex runs can't reach your own apps.
  
  A notebook asked for jobs "matched to my LinkedIn profile" had no profile in it. Its search plan carried blanks like "[profile target role]", and the searches filled them from the operator's own Notion, reached through codex's connected apps, then reported the results as profile matches. Now the finder's plan says what is missing and plans nothing, code refuses any plan with blanks before a search runs, and the step stops with what it needs ("Nothing was searched: it needs your LinkedIn profile or résumé"). The checker leaves a check it can't judge for the same reason as "not given", never ticked. Every codex run sua starts has the operator's own MCP servers, apps, plugins, browser, computer use and memories switched off.
- d371cd2: First facts reach Claude sooner, and research runs five at a time.
  
  `sua-show` with `wait` now also replies when sua learns its first facts about who or what an answer is on, about a minute before that step ends. `research-fanout` runs five small research runs at once instead of three, so checking five options takes one round, not two.
- e6f0160: A notebook conversation folds the step cards the notebook let go.
  
  A run of cards the notebook retired (its steps moved on, or a newer card asks the same) shows as one quiet line, "11 step cards the notebook moved past ▸", which opens to show them and why each went. Cards you skipped yourself, and everything else in the conversation, stay as they are.
- 371e2a6: An update (or a refresh from Claude) also looks again for what the profile missed about their company.
  
  The second look for missing company facts ran only when a first run's find step ended. A refresh searches again by another path, so it skipped that look: a refreshed briefing still listed its company's headquarters as not found without having looked. The update now runs it after its search and before the write-up, and says what it found in "what's new".
- 504116c: How it was made: clicking a box opens its run.
  
  On a notebook's How it was made, each box in the graph (a run, the notebook) now opens its page when clicked, with a pointer on hover; cmd/ctrl-click opens it in a new tab. Before, clicks did nothing.
- c4b4f40: Today's reads on Home say what each agent found, not its label.
  
  An agent's output is often a JSON object made for a tile, so its line on Home read "HN Top 5", "articles: 5 items" or "hero_name: Iron Fist". Now a short headline is followed by its summary or by the first thing it lists and how many more, and an output with no headline gives its summary, its first listed item, or what it names with its description. No agent has to change.
- 1a3348f: Home's Run row lets you set what an agent runs on.
  
  An agent about something (a topic, a place) no longer runs on its saved defaults in one click. Its pill ("Research a topic on …") fills the Ask sua box with what it's about, defaults filled in ("Run Research a topic with topic: local-first software; depth: quick"), so you can change them and send. Settings such as how many or where it writes keep their defaults. An agent that takes nothing still runs in one click (▶).
- d5d47e8: Home's Recent answers no longer shows archived answers.
  
  Archiving an answer hides it from Home, as the docs already said; the shelf (and its "All answers (N)" count) still listed archived ones, marked "archived".
- 1323350: Home's Ask sua starters are short enough to fit three to a row.
  
  The row's label already says the verb, so the starters drop it ("Research a topic on …", "Schedule Web Search Links", "Find broken agents", "Today's finds"), and long agent, template and notebook names are cut at a word. Each starter is at most 28 characters; hovering a Run pill still gives the agent's full name.
- 78e8c25: Reopen (and Star, Summarize) in a conversation's ⋯ menu now shows its result.
  
  The action went through, but the menu stayed open, and an open menu stopped the conversation from refreshing, so a reopened thread still looked closed. Choosing an action from the menu now closes it, and the conversation updates.
- 472d214: Inbox polish: no odd padding, one row per answer, a quieter answer page with the drawer open.
  
  - **The conversation:**
    - its header scrolls with the messages instead of pinning half the pane;
    - ★ and ⋯ line up with the right edge;
    - the reply box has one border.
  - **Today:** more conversations about the same answer fold under its first row ("2 more for this answer").
  - **An answer's page:** the side "Ask a follow-up / Tell sua" card steps aside while the sua drawer is open.
  - **Grid cards:** long facts wrap inside the card instead of running off its edge.
  - **The inbox styles:** the last pill shapes and the rules for removed markup are gone.
- b24cf9b: A long research result is filed into the notebook whole, and sua no longer asks you to paste it.
  
  Asking a notebook to recheck a fact across its options (warranties for eight batteries) ran the research, then filed only the options in the first 12,000 characters of the result and dropped the rest without saying so. sua then proposed a correction to "reconcile" the notebook, and the correction step, which can't see a run's results, asked for them to be pasted. Now the keeper reads a long result in parts split where its items end; sua is told what each run filed; and its instructions say a run's findings are already in the notebook and are never a correction.
- b7b437e: An LLM node no longer carries its big inputs in the child's environment as well as in the prompt.
  
  sua's triage turn in a long notebook conversation failed before it started ("Refusing spawn: argv+env total … exceeds soft cap"): every input (the triage kernel, the layout guide, the notebook, the templates, the catalog) rode in the child process's environment as well as in the prompt on stdin, and together they passed the kernel's argument limit. An input the prompt substitutes (`{{inputs.NAME}}`) now stays out of the child's env once it is over 8KB; the prompt already has it. Smaller inputs, inputs the prompt doesn't name, and shell nodes are unchanged.
- 3e50174: Edit notebook shows Manage this notebook open.
  
  Its buttons (save as a template, archive, delete…) are shown without opening the fold first; it can still be folded away.
- 62812f7: Claude asks which answer you mean, and the answer card shows its key facts.
  
  Asked about your answers in general ("tell me about my answers"), Claude now lists them once and asks which one you want, offering all of them in the panel, instead of reading out every answer. sua's MCP server says so in its instructions to the client, and sua-find and sua-show say it in their descriptions.
  
  Pressing an answer in the card (or asking Claude to show one) now shows its key facts in the card: a spec sheet of what sua found, such as what a company does, when it was founded, where it's based, its size and stage, and who it competes with. You no longer have to open sua to see them. The panel shows them all.
  
  The Claude Desktop bundle and `sua mcp stdio` accept a data folder that starts with `~`. Desktop passes a typed `~/…` through unexpanded, so the server used to refuse it and exit, and the extension never started.
- 18c2312: The meeting in a notebook's header is one quiet line, not a form.
  
  Without a meeting it reads "＋ Add the meeting · when, and what you want from it". With one, the meeting line ends with a small Edit. Either opens a compact row (date · time · your goal · Save, then optional notes) at the small control size, instead of a form that was open by default with stacked labels.
- 977c3f0: An answer's More menu no longer opens off the left edge of the window.
  
  On an answer whose header has a side part (its limits shown as pills beside the title), the buttons sit on their own row at the left, under the title. The More, Decide and Narrow menus hung from the right edge of their button, so they ran off the left of the page and their labels were cut off. On those answers they now open from the left edge of the button row.
- f6fbefa: A drafted notebook's limits are real limits, not filler.
  
  Meeting prep notebooks were drafted with limits like the person's name, "LinkedIn profile provided" and "Meeting date not specified", which tell the research and the writer nothing. The drafter now asks for only real limits (none is fine) and keeps meeting details in the meeting. Code drops filler whatever the drafter returns: a note on what was given or isn't known, and, for a notebook about someone, their name or what the title or statement already say. Saving a template uses the same check.
- 66557f9: Notebook cards count a briefing's topics, not "options in the running"; no "listing photo" caption on a portrait.
  
  The cards on Home's shelf, the Notebooks list and a notebook's conversation used one line for every notebook: "12 options, 8 in the running". That is a shortlist's line. A meeting briefing now says "8 of 12 topics kept" (or "12 topics" while none is ruled out), and a company briefing or an answer counts findings. The empty line follows too ("No topics yet").
  
  A person's kept portrait (or a company's own photo) on those cards no longer carries the "listing photo" caption, which belongs to an option's listing picture.
- 51128a5: A briefing's page and brief tidy what the research wrote.
  
  A raise written as "40000000" reads "$40M". The same line carried by two articles shows once, and a quote cut from mid-article loses its stray closing mark. A profile's stats kept as a quote no longer lead the page or take a place in the brief. What you gave is named in their capitals ("Dana Reyes's LinkedIn profile"). Under Also runs, a company set aside by a settled conflict is no longer a second, half-empty row, and a line cut off mid-sentence loses its stub.
- 43163a0: A notebook correction applied while a step runs waits for the step, then applies itself; and sua can say why an action failed.
  
  Pressing Apply on a correction card while the notebook was running a step used to fail it for good ("The notebook is running a step"), with no way to try again. Now the card says it waits for that step and applies when the step is done; **Don't apply** takes it back, and a reply in the conversation doesn't drop it. Triage also sees a failed action's reason, so "what failed?" gets a real answer instead of "no error message".
- 261ebbe: Options that share a name are told apart.
  
  A job search can find the same job title at seven companies, and the TL;DR picture's bars (and the page's charts, checklists and history) then repeated one label seven times. An option whose short name another option shares now carries whose it is in front ("Acme · Staff Software Engineer"); two of the same name from the same company also keep the next part of their title. A name nothing else shares is unchanged.
- b4cc723: What you gave a notebook sits with its other adds.
  
  A notebook's title is first again. "＋ Add the meeting", "You gave: …", "If you have …" and "＋ Add a file or paste" share one row of links under the steps. Each opens under the row, one at a time. What needs you stays above the title as a card: something sua needs before it can run, something you went on without, something it's reading, or something added after its steps ran. Something it has just read shows open under the header until a step uses it.
- 53248b0: A notebook says it is reading what you gave it, before it searches.
  
  sua already read a pasted or uploaded profile before any step ran, but the page didn't say so. Now the notebook's header shows "Reading your LinkedIn profile" as work (and offers no Start until it's done), the message after starting a notebook says the reading comes first, the card says nothing searches until it's done, the line under a chosen file says it will be read into a short form, and the notebook's history gets a note when the reading is done or couldn't be done.
- 4dc9527: A calmer notebook header.
  
  - **The buttons stay beside the title**, even when the title is long. On a narrow screen they drop under it.
  - **"Active" is no longer shown as a chip**, since active is the usual state. Decided, stopped and archived still show.
  - **What the notebook is for is left out when it only repeats the title.**
  - **"Made by N agents in M runs →"** is a link at the end of the header's meta line, in place of the dashed box under the steps.
  - **Less space between the header's rows.**
- e0796c8: A notebook page catches up when its last step finishes.
  
  The page reloads itself when its steps change, but it waited while any text box had focus, and the conversation panel's box keeps focus after you send. So a finished write-up never showed until you reloaded by hand, under a notice still saying it was being worked on. Now it waits only while you're typing (a box with something in it), and the reload drops the one-time notice.
- 4170e3e: A notebook page saved as a PDF links to sources, not to the dashboard.
  
  Printing a notebook's page from the browser (or saving it as a PDF) carried the page's links to each finding's own page in the dashboard, which nobody else can open. While the page prints, those links now go to where each finding came from; a finding with no source has no link. The page is as it was afterwards.
- db41fac: Starting a notebook's step is one press on its page.
  
  When all sua is waiting on is a notebook's own step (Start on a new notebook, Continue, or Try again / Move on), the bar on the notebook and its Talk card now carry those buttons themselves ("Start step 1") instead of "Review and approve", which opened the conversation where you had to press Start again.
- f243638: Notebook steps say how they went sooner.
  
  A source step that reads each option's own page now reads up to 3 sites at once (each site's pages still one at a time), where it read every page one after another, about 12 seconds each. Stop cancels every page being read. Photos for what a step found are now fetched after the step reports, in the background, instead of holding up its card while other sites' pages load.
- e9ace31: A meeting notebook's "In their words" shows what they said at each source, even with no quote field; a quotes panel with nothing to quote no longer stands empty while a step runs; a correction's recheck counts the checks it reopened.
  
  A meeting notebook of topics (topic, why it matters, question, source) has no quote field, so "In their words" was always empty, and it showed as a blank box while a step ran. Now a notebook about a person takes each option's source words (the quote the finder keeps), so the section and the cover's pull quote show what they wrote. A notebook with nothing to quote leaves the panel out instead of holding it open. And after a correction, "Checked what you corrected" counts the checks the correction reopened, not ones that were open before, so it no longer says "0 of 3 checked" when all of them were.
- 0cc8be2: A running notebook step shows sua's working panel and stays in view.
  
  The running line under a notebook's steps had a small ring that blended into its background and scrolled out of sight. It's now the standard working panel (a large ring, the step, what else is happening, and elapsed time), and once you scroll past it a pinned line at the bottom of the window keeps it in view.
- 35ffec6: The Notebooks page shows how to start when you have none.
  
  With no notebooks, the page was blank under its header (or said "No active notebooks"). Now it says what a notebook does and offers three ways to start (choose between options, answer a question, prepare for a meeting). Each opens New notebook with an example filled in. Your saved templates are listed too.
- 32297e9: The Notebooks page says where your notebooks are when a tab has none.
  
  With every notebook archived, the page opened on Active ("No active notebooks. See them all"), and All was blank. Now an empty tab says where yours are ("Yours are under Archived (3)") and offers the same ways to start a new one. A search with no matches offers to clear the search.
- ca08048: The TL;DR picture on a notebook's page is no taller than about half a screen.
  
  A square or tall picture was shown at the column's full width, which made it more than a screen high. It is now capped at 520px (or 60% of the window) tall and keeps its shape; a wide one still fills the width.
- 6e13667: A page keeps its own title, two posts by one author stay two, and briefings read in one voice.
  
  - A profile page was filed under the title of the first article it listed (a LinkedIn profile titled "…: Questions & Answers"). The web reader now takes a page's own title, not its JSON-LD.
  - In an answer whose options are pages, two pages from the same publisher whose titles began with the publisher's name were merged: one entry with the first's title and link and the second's details. They are now kept apart; a shortlist of companies still merges the same company keyed two ways.
  - Talking points: the point and its "why" are notes to you about the person; only the question to ask is spoken to them. Before, some briefings addressed the person as "you" throughout.
  - The researcher no longer writes a fact that only says what it wasn't given, writes money in a sentence as money ("more than $1 million"), says what a count counts, and doesn't write "I".
- 7665c24: A picture from a busy site is tried again instead of given up on.
  
  When an image host says it's busy (HTTP 429 or 503), sua waits as asked (up to 4 seconds) and tries once more. A full-size Wikimedia Commons original that is still refused falls back to its 1600px thumbnail, and requests to Wikimedia now say who they are, as Wikimedia asks of automated clients. This covers every picture sua keeps: a notebook's lead photo, source photos, and logos.
- 32dd56a: A picture's link kept as a fact no longer stalls a photo correction.
  
  When a notebook had a picture's link saved as a fact about someone ("image", "photo_url"), the correction agent couldn't tell it from the photo the page shows and asked which one you meant. That fact now says it's only a link, and a new link aimed at it changes the photo itself.
- 15985cc: Answer posters in colour, with a plain lead and big-picture notes.
  
  A poster's drawing is now in the brand theme's colours, not grey on grey, and an unsure answer's "Not sure yet" band is tinted with the main colour. The lead says it plainly: a hedge such as "is described as" becomes "is", and the band and the confidence line carry the doubt. A broad question, such as a company briefing, gets big-picture notes (what it is, who uses it, who it competes with) instead of one source's details. Caveats stay in the band and don't repeat in the callouts.
- 2aa82e3: An unsure answer gets a poster too.
  
  The answer poster used to refuse an answer that was low on confidence or had no numbers to show, such as most company briefings. Now it draws one anyway, honestly: the answer's own findings stand behind its lead, and a "Not sure yet" band says in the answer's words what isn't checked. With no page to show, the drawing has more character. It still only says what the answer says.
- 77277b4: A button press that doesn't go through says so, and the dashboard log says why.
  
  Pressing a card's button (Apply, Run it, Not now) or a list row's button used to fail silently: the button came back on and nothing changed, so the press looked like it did nothing. Now a message shows under the buttons: signed out, gone, an error number, or sua not reachable. The dashboard also logs every press it refuses or fails, with the path, the status, and whether a session cookie came with it, so a press that didn't work can be traced.
- d8c80c9: A profile step learns a company's industry, business model, competitors and revenue.
  
  When a profile step looks up a company, it now also asks for its industry, how it makes money, 3 to 5 named competitors (from a page that names them) and revenue. A company on its own gets the thorough look (up to 6 pages). A size or amount given as a range ("2–10 employees") is kept instead of dropped.
- ec40ec8: A profile step uses the links you gave and keeps the LinkedIn profile you gave.
  
  The researcher is now told the links you gave the notebook (including in the meeting's notes) first, along with the meeting's goal and notes, so it can tell which person of a shared name it is. A LinkedIn profile you gave is kept as their LinkedIn instead of being listed as not found. `notebookGivenLinks` moves to core.
- 47c14cd: Settings → LLM calls the list of providers "Provider order".
  
  The heading, the remove-provider confirmation, the Connect a model page, the run page's provider tooltip ("Providers tried: …"), the retired-model notice, an error hint and the provider-order errors no longer say "waterfall". DESIGN.md's words table now names the term.
- e6450da: Changing a briefing's pull quote changes the page.
  
  Asking sua to change the quote under a person's name ("that line is the podcast host, not him") produced a card, and applying it said the quote had changed, but the page, its brief and the PDF kept the old line. The pull quote was picked from the sources each time the page was drawn and wasn't something a correction could reach, so the new quote was stored where nothing read it. The pull quote is now a part a correction can change: the line you choose leads the page, and the line you said isn't theirs leaves the page's quotes too.
- a27faac: A briefing's pull quote says where it was said.
  
  The quote under a person's name printed with no attribution, and because it leads the page it is left out of "In their words", so its source appeared nowhere. The page now links the source's name under the quote, and the brief and PDF give it a numbered source note. Pages kept before this pick it up when they are read; nothing has to be redrawn.
- 45eb22b: All agents leads with what needs you.
  
  - **One health line, problems first.** Pulse's All agents tab opens with a stopped scheduler and "2 of 56 runs failed in the last day" (linked to the failed runs), or "56 runs in the last day, none failed".
  - **Needs attention.** A new first tab, Needs attention, holds agents whose newest run failed. The stat boxes move to a Counts tab at the end.
  - **Buttons and tiles.** Arrange and Suggest a layout are proper buttons. The tile's ⚙, which did nothing, is gone, and its ✎ and × are 28px targets.
- 519f1f6: A calmer Pulse header, and a Today tab that's always there.
  
  - **Short descriptions.** Each tab has a one-line description.
  - **A plain name.** The boards menu calls Pulse "Pulse", not "Default Dashboard (pulseVisible)".
  - **Hide all moves out of the header.** It sits at the bottom of All agents, beside Show all and "Manage agents".
  - **The Today tab is always there.** With nothing from the last day, it says so and lists your scheduled agents, each with Run.
- 93cb0cf: Remove Pulse's unused styles.
  
  About 490 lines of `pulse.css` styled things that no longer exist: the old tile header, footer, collapse, resize and palette controls, the configure modal's template picker and mapping form, a theme picker, schedule chips, and the old add-tile modal. They're gone. Nothing on any page looks different.
- 8e6ecae: An option's own page opens the page, not a text copy of it.
  
  When the research kept a site's text copy of a page as an option's link or a fact's source (an address ending ".md", or a Workable job's text address), "Own page" in a notebook and its PDF opened raw text. Those links now go to the page itself. In a brief's Source notes, a finding that rests on a page outside the notebook also has its link again.
- 509aadc: Remove dashboard code that nothing uses any more.
  
  Pulse and dashboards draw every tile on the canvas, so the old tile route (`GET /pulse/tile/:id`) and its configure, refresh, in-place run and add-tile scripts are gone, which also makes the page script smaller. Also removed: the layout planner's unused suggestion and commit routes, thread fork and retarget, the old way of setting a notebook's look by preset (pick it on the Edit page; Undo still works), and Home's old Notebooks line. Nothing you can see changes.
- 700e5a9: A picture on an answer's page can be removed there.
  
  Each picture under Pictures on an answer's page now has a Remove button beside its title. Before, the only way to take one out was Remove under the picture in the conversation that made it, though sua sometimes pointed people to the answer's page.
- 1ead963: An archived notebook can be run again as a new notebook too; it stays archived.
  
  Run again as a new notebook… shows on an archived notebook's Edit page (it was hidden, and the card refused), and running it leaves the old one archived.
- d77d974: Fix a test that started failing once its fixed date was more than 30 days old.
  
  The Temporal provider's resume test seeded a waiting run with a fixed start date. Opening the run store sweeps runs older than its 30-day retention, so after Oct 29 the run was gone and the test failed. It now seeds a run from an hour ago. No change to the published code.
- 4b33279: A Runbook page writes its runbook as the answer, never as a plan.
  
  Asking sua to turn a notebook into a runbook could set its write step to write a plan of days, so Write again wrote a plan while the Runbook page still showed the old answer. A write step on a Runbook page now writes the answer, and sua is told a runbook is an answer.
- b43232b: A shorter Download / share menu.
  
  To share is now one row a thing (the brief, the TL;DR picture, what's new, each option in full) with its forms as small buttons at the right (Open, PDF, HTML, PNG), instead of a row for every combination. It comes first; the spreadsheets follow. Nine rows became four.
- b20cf7d: Dashboard tests share one harness, and shipped code no longer checks whether it's running under a test.
  
  The six `process.env.VITEST` checks in the dashboard are replaced by `ctx.live`, which only the real dashboard sets. It starts the queue watchers and lets system agents (Home's Next up, the edition editor, the board reviewer) run a model. A new `test-harness.ts` builds a test dashboard context and tears it down in the right order: it waits for the work the test started, then closes the stores. Work still running at teardown fails the test that started it, by name, instead of breaking a later test with "database is not open".
- 6b38689: A shortlist's brief includes the TL;DR card when it's set to Always.
  
  A shortlist's brief and PDF used to draw only the card's bar chart, even when the TL;DR card was set to Always. Now the whole card, as you redrew it, leads the brief under **In short**, as it does on the notebook's page and in other briefs. The bars aren't repeated below it.
- 90a9375: The shortlist brief carries the write-up.
  
  Once a shortlist is written up, its brief (and the extended brief) leads with the lay of the land and how well checked in place of where it stands (the counts stay as a line under it), its key findings are the write-up's patterns with what's still open, and *The write-up* (the field in groups, the top three and why, what to do next) follows the shortlist. What's new briefs are unchanged. The Prompt tab's help now names `(write; writeup)`.
- bdea30f: A dashboard restart no longer leaves runs abandoned.
  
  On SIGTERM the dashboard now stops taking requests, then gives in-flight runs and background work up to 10 seconds to finish. It then stops what's still going and records those runs as cancelled ("Stopped because the dashboard shut down.") before closing its databases. Before, the databases closed under running work, and the next boot's reaper marked those runs as abandoned. `sua daemon restart` now waits up to 20 seconds for the old services to exit, instead of starting the new ones 250 ms later, so the new dashboard's reaper only finds real orphans. `sua dashboard start --replace` waits the same way, then SIGKILLs a dashboard still holding the port.
- 3e9ec47: A notebook step given sua's site reader as its agent is a read step.
  
  A step saved as a find step with the site reader as its agent ran the reader without the page's address, so it failed before starting ("Missing required input URL") on every try. Such a step is now read as a read step wherever steps are loaded or saved, so the reader gets the page from the step or the question; notebooks already saved that way are fixed when they load.
- f33ef5f: An answer's "Where its sources are from" list is titled "By publisher", not "Talking points".
  
  The list had no title of its own, so it showed the Agenda component's default, "Talking points". The Answer page preset now titles it, and pages saved before get the same title when drawn.
- 8e6dd5c: The notebooks route tests are split by theme and run on the shared test harness.
  
  The 7,000-line `notebooks.test.ts` is now six files (pages, funnel, new notebooks, steps, writing, more) sharing one setup, `notebooks.test-kit.ts`, built on the shared test harness. They run in parallel, and work a test leaves running fails that test by name. Nothing changes for users.
- 55b5f67: Folded steps no longer hide what they can do.
  
  On the reading pages (Meeting briefing, Answer, Plan, Watch), the steps fold to one line. That line now carries their actions: Write again, Edit the points, Check the top 5, Search again and Look again, the last step's first. It opens on its own when a step is stuck or waiting on you. The writer's "days away" from a meeting, and the header's countdown test, now use local dates, so an evening no longer counts as tomorrow.
- 483df6c: Stopping a node stops everything it started, and a stopped run ends cancelled.
  
  A shell node runs `sh -c '<command>'`. Cancel used to SIGTERM only the `sh`, so a long command it had started kept running and held the node open until it finished on its own. Each node process now runs in its own process group, and Cancel, a timeout, the dashboard's shutdown and the boot reaper stop the whole group. SIGKILL now follows after 5 seconds when something in the group ignored SIGTERM; before, the check looked at whether the signal was sent, so it never fired. Ctrl+C on `sua agent run` still stops the node's processes. A run stopped this way is recorded as `cancelled` with the reason ("Cancelled by user.", or "Stopped because the dashboard shut down."), not as `failed` with a timeout, so it no longer opens a failure thread in the inbox.
- fbe7597: A notebook started from a template with a website keeps the page sua decides for it.
  
  Since the subject's website began to be kept as the organization's site, a notebook from a template without a page of its own was always given the Subject briefing page. sua decides its page again, as for any template's notebook, so a company briefing gets the Company briefing page.
- 8ba2fb1: A notebook template leaves out limits that say nothing.
  
  Saving a company briefing as a template kept its limits "Arrive" (which became `{subject}`) and "company briefing", which only repeat who it's about and what it's for. Now, however a template is saved, a limit that's only the subject or that what it's for already says is dropped. The limits that are left tell the research and the writer something.
- 38b0294: A template keeps what its write step writes, and leaves web addresses whole.
  
  A template saved from a notebook whose write step writes an answer or a plan (a company briefing, a trip) dropped that, so notebooks started from it wrote meeting talking points instead. It's kept now. Making a template also no longer swaps the subject's name inside a web address or email ("https://www.{subject}.accountants/").
- 04eef00: New notebook's templates are one tidy list.
  
  Each template is a row that says what it's for (its statement, with "…" where the subject goes) instead of "8 fields · 4 steps · 5 checks", with its subject box and **Start →** in the same column on every row, and Archive and Delete under a **⋯** menu. No more five blue buttons, wrapping counts and a row of small controls per template.
- 34765e3: A template keeps who its profile step learns about, filled in each time.
  
  A template saved from a notebook with a profile step dropped the step's subject, so a notebook started from it looked up its title ("Create a briefing on Ramp") instead of who it's about. The subject is now kept as `{subject}` and filled in when the notebook starts. Writing an answer again now says the answer is replaced, not the talking points.
- 1ab6ab5: New notebook's template rows line up: each subject box sits level with its Start button, at the same height.
- e0c622b: A template's subject given with its website is split into name and site.
  
  Starting a notebook from a template with "Duolingo, duolingo.com" used the whole string as the company's name everywhere. Now the name ("Duolingo") goes into its texts and steps, and the site becomes the organization's own site, which its profile step uses. A notebook started from a template with no title of its own is named after the template and its subject ("Company briefing: Duolingo") rather than the template's name alone.
- 6018cd8: A Temporal server that's down no longer hangs sua's replies.
  
  When the dashboard hands a node to Temporal and the server refuses the connection, or doesn't accept the node within 10 seconds, the node runs in the dashboard instead (for the next 60 seconds, nodes skip Temporal). A node that starts on the server later is cancelled so it doesn't run twice. A run that hits its wall-clock timeout or is cancelled now stops 5 seconds after, instead of waiting on Temporal: sua replies with a 60s timeout had been waiting 3 to 7 minutes on an unreachable server before saying they couldn't answer.
- 86d52bd: Tests that checked a copy of the code now check the code itself.
  
  `sua agent reimport` and `sua outcome show` are tested through their own per-file and lookup code (which a reimport that can't read or parse a file, and a run-id prefix, now exercise), and the builder's "Install draft" proposal is tested by running it. No behavior changes.
- 96ccaca: Tests no longer call a real model CLI.
  
  The inbox route tests started real triage turns (the installed `claude`), which could outlive the test and write to a closed store ("database is not open"), and the LLM invoker tests ran `claude --print` and `codex exec` whenever those CLIs were installed. Both now use stand-ins; the invoker tests check each case (answered, missing, timed out) deterministically.
- a984c12: A conversation reads a notebook you name, not only one you link.
  
  "What did we learn about Dana Whitfield?" now reads the meeting notebook about her, archived or not, the same way a pasted link does: by its title, or by who or what it's about. Before, sua found the notebook, said its findings weren't in the thread, and could read it only on the next turn.
- dd73c7f: A TL;DR card set to Always shows on the page, the brief and the PDF, with the chosen photo credited.
  
  Always used to show the card only on a page sua had drawn with a place for it, so on a ready-made page (Answer, Runbook, Plan…) it showed nowhere. Now such a page gets a full-width "In short" card after its opening row, on the page, in the brief and in the PDF (core `withTldrCardSlot`). The picture chosen for the notebook leads the card's photos in the brief and PDF too, not just the PNG; it's credited as it was given (the photographer) rather than by its site; and a photo shown large on the card carries its credit on it.
- 2ab91d6: A shortlist's redrawn TL;DR card can lead with its options' photos.
  
  - **The bug.** When a shortlist leads with what it wrote, the card had no photo of its own, so "Lead with the photo" fell back to the notebook's drawing. The options' saved photos were never offered.
  - **The fix.** The top options' own photos (up to four, each credited to its site) are now the card's photos when it has none of its own. "Lead with the photo" shows the best option's photo, and "Use its photos" puts them in a grid.
  - **A layout fix.** The numbers and bars beside a photo in a composed card now fit their column instead of running off the card.
- 2b31b88: A meeting's TL;DR picture shows who you're meeting.
  
  The TL;DR picture for a notebook about someone now leads with them: a person's photo, name, role and company with your goal for the meeting; a company's logo with what it does, where and its size. Then the talking points, or the first findings until they're written.
- df3739e: A composed TL;DR card fills its box, and a card set to Always leads the page.
  
  A TL;DR card composed as a view in a fixed size (landscape, square, portrait) left an empty band above its foot when its parts were short, and a photo beside its details sat inside the margins. Now the view fills the box: a photo on top takes the room the rest leaves, and a row with a photo in it runs to the card's edges, the photo full height down its side. On a ready-made page, a TL;DR card set to Always now leads, under the title and before the answer, on the page, in the brief and in the PDF.
- 6e3bf18: Job searches and answers with options get their sources traced and their findings tagged.
  
  A notebook with options that also writes an answer or a write-up (a job search, an answer that kept a few options) now traces its source pages in its Check step, as answer notebooks do, instead of checking only its options. A write-up's findings about options are tagged Verified, Supported or Unverified by how those options did on the notebook's checks. And a done-when like "Talking points written" now ticks once a briefing has its talking points.
- 51a2e8c: sua doesn't lead with old failures, and says when an action waits for you.
  
  In a conversation, each failed or refused action sua reads now says how long ago it happened and whether it came before your latest message; so does the focus agent's last failed run. sua is told to answer what you asked now and never to open with an earlier failure. When it proposes an action that doesn't start on its own, its reply says to press Run and its chip reads "waiting for you: …" instead of sounding as if the work had begun.
- 926c669: The Two-step digest example draws its headlines.
  
  Its summarise step printed the first five lines of the raw source file, so its board tile and run page showed JSON fragments instead of stories. The step now prints the digest as JSON (headlines with title, source and category; count; the count line; last run's note), and the example has a view: a table of headlines and the count line. The outcome block is unchanged.
- 3e25e20: The briefing fixes reach the answer page's own buttons: Search again, scheduled searches, Replace on a point, and the fact sheet.
  
  - **Search again** and a scheduled search now also look again for what the profile missed about their company, as a first run and **Update it** do.
  - **Replace** on a talking point voice-checks the new point: one that speaks to the person as "you" goes back to the writer once.
  - The answer page's fact sheet leaves out a stored "fact" that only says nothing was learned, and writes a bare amount in words about money as money.
- 4e9eb58: Updating a shortlist counts and says what's new correctly.
  
  The update told the new options apart by their short name, so a new "Staff PM" role was mixed up with older roles of the same name and counted as still open after it was checked; it goes by id now. A notebook whose earlier searches ran before passes kept their step now gets "What's new" after an update, against its last search. And the update's message keeps the new options' names on the search's line.
- 8d72ea3: Update all traces the source pages it found before writing the answer again.
  
  An answer notebook's or write-up's Update all ran its Check only on new options, so the pages the update found were never traced and the answer was rewritten on unchecked sources. Its Check now traces the new pages, and any not traced yet, before Write again, and the step says how many are traced.
- 27aab4c: "Do it better" on Edit → Talk now does it better.
  
  A bare request to improve the notebook ("do it better", "improve it", "redo it", "redraw it", "clean it up") used to change nothing ("That didn't change anything"). It now enhances the whole notebook (the same brief as ✦ Enhance this prompt), and sua draws its page again to fit, as one proposal to preview. Requests that say what to change are taken as they are.
- ce5d5b0: A changed fact's old value reads cleanly.
  
  The "changed (was …)" note in a briefing, its PDF and the page showed the old value as it was stored. A fact learned before facts were written readably showed raw numbers ("was 1040000000 (FY2025…") or a cut word ("…AI Video Call. Secu"). The old value is now written the way facts are ("1.04B", "900 employees") and cut at a sentence. A change only in how a value is written isn't counted as a change.
- 239c2a7: The Watch page reads well with many changes.
  
  Each kind of change shows its first 5, then "Show N more". New options say what tells them apart: who, where and the price. "Not seen lately" replaces "not found this time". It's said once, when an option misses its second search in a row (the same rule as the "not in the last 2 searches" chip), instead of after a single miss and on every search after, which flooded job searches whose queries vary.
- a4a81ef: Agent output cards show a value's links and bold instead of raw Markdown.
  
  An `ai-template` widget's `{{…}}` placeholder in text now draws the value's inline Markdown: `[label](url)` becomes a link that opens in a new tab, and `**bold**`, `*em*` and `` `code` `` are drawn. A "Worked out" card's answer with a source link now shows the link. A placeholder in an attribute, or inside `<a>`, `<code>`, `<pre>` or `<textarea>`, is still the plain escaped value, and the result is still sanitized. This applies wherever these cards draw: conversation threads, run detail, Pulse and the A2UI path.
- 1529a12: A company briefing's answer names its competitors.
  
  sua's writer now uses what the notebook knows about the company (its facts and competitors) when it writes an answer, and a briefing on a company says who it competes with.
- Updated dependencies [c28bad3]
- Updated dependencies [cf9e9fb]
- Updated dependencies [13b5267]
- Updated dependencies [24c5a5d]
- Updated dependencies [abf6bee]
- Updated dependencies [14a5f99]
- Updated dependencies [8517ea1]
- Updated dependencies [e21daac]
- Updated dependencies [5f75250]
- Updated dependencies [356a771]
- Updated dependencies [8314b4c]
- Updated dependencies [cb67535]
- Updated dependencies [adedebc]
- Updated dependencies [538397c]
- Updated dependencies [16efd4b]
- Updated dependencies [5ade22b]
- Updated dependencies [bec9278]
- Updated dependencies [29943cc]
- Updated dependencies [2720e03]
- Updated dependencies [01b113e]
- Updated dependencies [bcea8ef]
- Updated dependencies [073f922]
- Updated dependencies [37290d4]
- Updated dependencies [e905f3d]
- Updated dependencies [318dc0f]
- Updated dependencies [08ff100]
- Updated dependencies [c879c7d]
- Updated dependencies [6baf8be]
- Updated dependencies [d2b8b4d]
- Updated dependencies [994770a]
- Updated dependencies [50a2f30]
- Updated dependencies [cab9a06]
- Updated dependencies [1eef768]
- Updated dependencies [93a99ff]
- Updated dependencies [496ee33]
- Updated dependencies [190b8bc]
- Updated dependencies [fe68abe]
- Updated dependencies [e32a270]
- Updated dependencies [0f65b40]
- Updated dependencies [138bd95]
- Updated dependencies [04460d4]
- Updated dependencies [34200b1]
- Updated dependencies [35b05bd]
- Updated dependencies [7205dc3]
- Updated dependencies [70bb032]
- Updated dependencies [98f0083]
- Updated dependencies [077a057]
- Updated dependencies [1f2acd5]
- Updated dependencies [cc66cee]
- Updated dependencies [0ee0538]
- Updated dependencies [964f59e]
- Updated dependencies [2b392a4]
- Updated dependencies [5ec26dc]
- Updated dependencies [0bc2c12]
- Updated dependencies [26da46f]
- Updated dependencies [215d10f]
- Updated dependencies [e31829e]
- Updated dependencies [e6b8327]
- Updated dependencies [5f48988]
- Updated dependencies [e352583]
- Updated dependencies [f25456a]
- Updated dependencies [c07c763]
- Updated dependencies [9cfbc52]
- Updated dependencies [a585abe]
- Updated dependencies [3cd3e61]
- Updated dependencies [267604e]
- Updated dependencies [58ed372]
- Updated dependencies [78c38db]
- Updated dependencies [338a711]
- Updated dependencies [08b32b9]
- Updated dependencies [6c73800]
- Updated dependencies [65d57b7]
- Updated dependencies [2c77fc8]
- Updated dependencies [a19a868]
- Updated dependencies [3fc8ac0]
- Updated dependencies [70ee08f]
- Updated dependencies [2d8aa06]
- Updated dependencies [3ea4732]
- Updated dependencies [a7da792]
- Updated dependencies [f73be5a]
- Updated dependencies [afac7fd]
- Updated dependencies [a29ab5d]
- Updated dependencies [cae5f3c]
- Updated dependencies [75149bc]
- Updated dependencies [7bff42f]
- Updated dependencies [73e5631]
- Updated dependencies [3da9649]
- Updated dependencies [7df6581]
- Updated dependencies [8fcd536]
- Updated dependencies [6fd928b]
- Updated dependencies [3ccf400]
- Updated dependencies [9a4f134]
- Updated dependencies [3bcd78f]
- Updated dependencies [ea842d9]
- Updated dependencies [6a726ca]
- Updated dependencies [591dbca]
- Updated dependencies [ec5005f]
- Updated dependencies [c3c97c5]
- Updated dependencies [cd51c8e]
- Updated dependencies [a33ce06]
- Updated dependencies [4dbf69c]
- Updated dependencies [c00bbd7]
- Updated dependencies [2e3bb15]
- Updated dependencies [b0adf08]
- Updated dependencies [5249af7]
- Updated dependencies [4f4f33a]
- Updated dependencies [ee6fc32]
- Updated dependencies [2f01255]
- Updated dependencies [6f32969]
- Updated dependencies [c7fd013]
- Updated dependencies [e34bfee]
- Updated dependencies [dcc8f44]
- Updated dependencies [82007a8]
- Updated dependencies [ae6e195]
- Updated dependencies [bfb4215]
- Updated dependencies [241ad08]
- Updated dependencies [97e8a6f]
- Updated dependencies [f6e10fb]
- Updated dependencies [9253bf0]
- Updated dependencies [fc9e658]
- Updated dependencies [b37144f]
- Updated dependencies [afc5161]
- Updated dependencies [1578297]
- Updated dependencies [a69ce9c]
- Updated dependencies [a4e7c8d]
- Updated dependencies [b51499b]
- Updated dependencies [b884205]
- Updated dependencies [07aeb8a]
- Updated dependencies [5661a5d]
- Updated dependencies [63e1ce8]
- Updated dependencies [3ff91d6]
- Updated dependencies [9361a55]
- Updated dependencies [1c48417]
- Updated dependencies [cbf6ac3]
- Updated dependencies [d371cd2]
- Updated dependencies [e6f0160]
- Updated dependencies [371e2a6]
- Updated dependencies [504116c]
- Updated dependencies [3991b33]
- Updated dependencies [934f63f]
- Updated dependencies [00305b7]
- Updated dependencies [463df55]
- Updated dependencies [3c0d873]
- Updated dependencies [16a5d33]
- Updated dependencies [83b0d7b]
- Updated dependencies [9d39bc9]
- Updated dependencies [ea35362]
- Updated dependencies [c4b4f40]
- Updated dependencies [1a3348f]
- Updated dependencies [d5d47e8]
- Updated dependencies [1323350]
- Updated dependencies [6172b11]
- Updated dependencies [78e8c25]
- Updated dependencies [5fa2fa3]
- Updated dependencies [472d214]
- Updated dependencies [70ce3a4]
- Updated dependencies [1621d2d]
- Updated dependencies [b24cf9b]
- Updated dependencies [b7b437e]
- Updated dependencies [5f1a7df]
- Updated dependencies [3e50174]
- Updated dependencies [26cefbf]
- Updated dependencies [5cbf3d1]
- Updated dependencies [4b97380]
- Updated dependencies [224c624]
- Updated dependencies [902e482]
- Updated dependencies [62812f7]
- Updated dependencies [c7c7d5a]
- Updated dependencies [3d9540d]
- Updated dependencies [75149bc]
- Updated dependencies [f3ae629]
- Updated dependencies [bba9fc1]
- Updated dependencies [343e029]
- Updated dependencies [b1f1f57]
- Updated dependencies [ce49732]
- Updated dependencies [18c2312]
- Updated dependencies [977c3f0]
- Updated dependencies [4f84080]
- Updated dependencies [f6fbefa]
- Updated dependencies [34fa59e]
- Updated dependencies [66557f9]
- Updated dependencies [51128a5]
- Updated dependencies [43163a0]
- Updated dependencies [6db2d3e]
- Updated dependencies [261ebbe]
- Updated dependencies [b715351]
- Updated dependencies [2ba6075]
- Updated dependencies [b4cc723]
- Updated dependencies [b54bc30]
- Updated dependencies [b11b27c]
- Updated dependencies [53248b0]
- Updated dependencies [2ce194d]
- Updated dependencies [4dc9527]
- Updated dependencies [d0a1c55]
- Updated dependencies [5f56bb8]
- Updated dependencies [269f2d0]
- Updated dependencies [e0796c8]
- Updated dependencies [a5d6296]
- Updated dependencies [7f6d51e]
- Updated dependencies [4170e3e]
- Updated dependencies [a50a29f]
- Updated dependencies [912f6cf]
- Updated dependencies [f52f061]
- Updated dependencies [4e0aa2a]
- Updated dependencies [70e338f]
- Updated dependencies [8a098c7]
- Updated dependencies [db41fac]
- Updated dependencies [f243638]
- Updated dependencies [230ebef]
- Updated dependencies [c78ae65]
- Updated dependencies [3f5db82]
- Updated dependencies [e9ace31]
- Updated dependencies [de78888]
- Updated dependencies [0cc8be2]
- Updated dependencies [35ffec6]
- Updated dependencies [32297e9]
- Updated dependencies [6ca35e6]
- Updated dependencies [25e289d]
- Updated dependencies [68284d0]
- Updated dependencies [bdd8e00]
- Updated dependencies [d5f145a]
- Updated dependencies [f7c3952]
- Updated dependencies [b021e46]
- Updated dependencies [dd13626]
- Updated dependencies [ca08048]
- Updated dependencies [d0f7bc1]
- Updated dependencies [6e13667]
- Updated dependencies [f1fffd0]
- Updated dependencies [b4c5e6f]
- Updated dependencies [9bd7cc3]
- Updated dependencies [7665c24]
- Updated dependencies [6424b24]
- Updated dependencies [32dd56a]
- Updated dependencies [94e7e1a]
- Updated dependencies [f187878]
- Updated dependencies [62a65ee]
- Updated dependencies [15985cc]
- Updated dependencies [e0066a3]
- Updated dependencies [2aa82e3]
- Updated dependencies [698e68f]
- Updated dependencies [7d8b643]
- Updated dependencies [77277b4]
- Updated dependencies [d8c80c9]
- Updated dependencies [7485a8f]
- Updated dependencies [ec40ec8]
- Updated dependencies [c143d6e]
- Updated dependencies [62cc0a8]
- Updated dependencies [47c14cd]
- Updated dependencies [e6450da]
- Updated dependencies [a27faac]
- Updated dependencies [45eb22b]
- Updated dependencies [519f1f6]
- Updated dependencies [93cb0cf]
- Updated dependencies [cd0aa7b]
- Updated dependencies [af7e312]
- Updated dependencies [41e3bc2]
- Updated dependencies [8e6ecae]
- Updated dependencies [1e76dc6]
- Updated dependencies [df7662b]
- Updated dependencies [509aadc]
- Updated dependencies [700e5a9]
- Updated dependencies [8f8a9ad]
- Updated dependencies [acfee9d]
- Updated dependencies [e6eb8dd]
- Updated dependencies [1ead963]
- Updated dependencies [d77d974]
- Updated dependencies [66a8297]
- Updated dependencies [e68dd12]
- Updated dependencies [805b30d]
- Updated dependencies [afab00e]
- Updated dependencies [4b33279]
- Updated dependencies [6dd66ff]
- Updated dependencies [476bc1d]
- Updated dependencies [9cf6fbb]
- Updated dependencies [71225d9]
- Updated dependencies [d3ec40a]
- Updated dependencies [473d2bd]
- Updated dependencies [b43232b]
- Updated dependencies [7d78e86]
- Updated dependencies [b20cf7d]
- Updated dependencies [6b38689]
- Updated dependencies [90a9375]
- Updated dependencies [3b123d7]
- Updated dependencies [c110f30]
- Updated dependencies [bdea30f]
- Updated dependencies [1bcb983]
- Updated dependencies [3e9ec47]
- Updated dependencies [8f67419]
- Updated dependencies [c6c8195]
- Updated dependencies [6d9e4af]
- Updated dependencies [aa11480]
- Updated dependencies [55880ca]
- Updated dependencies [71fb1e6]
- Updated dependencies [ac605da]
- Updated dependencies [f33ef5f]
- Updated dependencies [8e6dd5c]
- Updated dependencies [b234a23]
- Updated dependencies [55b5f67]
- Updated dependencies [2511346]
- Updated dependencies [483df6c]
- Updated dependencies [d572b83]
- Updated dependencies [945c517]
- Updated dependencies [3d40428]
- Updated dependencies [c3bbca8]
- Updated dependencies [188295b]
- Updated dependencies [fbe7597]
- Updated dependencies [935ca2c]
- Updated dependencies [8ba2fb1]
- Updated dependencies [38b0294]
- Updated dependencies [04eef00]
- Updated dependencies [34765e3]
- Updated dependencies [1ab6ab5]
- Updated dependencies [e0c622b]
- Updated dependencies [6018cd8]
- Updated dependencies [86d52bd]
- Updated dependencies [96ccaca]
- Updated dependencies [6c5853c]
- Updated dependencies [a984c12]
- Updated dependencies [fc4a54c]
- Updated dependencies [dd73c7f]
- Updated dependencies [472cddd]
- Updated dependencies [ce082b3]
- Updated dependencies [cd01433]
- Updated dependencies [7a52372]
- Updated dependencies [3535c6c]
- Updated dependencies [2ab91d6]
- Updated dependencies [2b31b88]
- Updated dependencies [942dcd0]
- Updated dependencies [f8b4c01]
- Updated dependencies [6b06eb7]
- Updated dependencies [5b2b474]
- Updated dependencies [f0b6845]
- Updated dependencies [df3739e]
- Updated dependencies [4b7d798]
- Updated dependencies [699b587]
- Updated dependencies [e7afe72]
- Updated dependencies [17776db]
- Updated dependencies [1a2314b]
- Updated dependencies [dae7ef5]
- Updated dependencies [077241b]
- Updated dependencies [6e3bf18]
- Updated dependencies [51a2e8c]
- Updated dependencies [5fa81e8]
- Updated dependencies [926c669]
- Updated dependencies [3e25e20]
- Updated dependencies [0bd5594]
- Updated dependencies [4e9eb58]
- Updated dependencies [b33efc5]
- Updated dependencies [10e04b4]
- Updated dependencies [8d72ea3]
- Updated dependencies [27aab4c]
- Updated dependencies [7b4207b]
- Updated dependencies [ce5d5b0]
- Updated dependencies [239c2a7]
- Updated dependencies [9d059a4]
- Updated dependencies [fe7d301]
- Updated dependencies [98bf6f3]
- Updated dependencies [80d3ba0]
- Updated dependencies [000adfc]
- Updated dependencies [a4a81ef]
- Updated dependencies [36cfa31]
- Updated dependencies [8e08981]
- Updated dependencies [1529a12]
  - @some-useful-agents/core@0.33.0

## 0.32.0

### Minor Changes

- aec5eaa: Skills: know-how several agents share, kept in one file.
  
  An agent lists `skills: [research-shape, web-search]` and each skill's text (`agents/examples/skills/<name>/SKILL.md`) goes into its llm prompts, beside behaviors and memory. The builder and the analyzer now share the research and web-search rules instead of each keeping its own copy, so a fix to the rule reaches both. A missing skill fails the run before it starts; the agent page shows its skills under "Uses skills", and `sua skill list|show` lists them. See docs/skills.md.
- c39093e: Settings → Appearance is visual and one click to change.
  
  The page opens with the look now, drawn as a light and a dark mini dashboard. A gallery shows your brands and the presets in their own colours; one click uses one, and Undo goes back. Make one with sua is next, and Fine-tune (folded) has colour swatches with Dark/Light tabs, a corners slider and a font list, redrawing the previews as you edit before you save.
- 4bd0941: A notebook's brief prints the page it decided on.
  
  For a notebook whose page was drawn for it (a Meeting briefing, a report), Download / share prints that page: its parts in the same order and editorial treatments, as one self-contained file (a cover with their photo and its source, ruled facts, the numbered agenda, 3 to 5 of what they said with sources, the research at the end), with pictures sitting whole in their frames. The extended brief adds every quote, every fact with its page, and each option in full. A saved brief carries the person's photo and the company's logo inside it. A drawn page, and its brief, leave out parts with nothing in them yet. Shortlist notebooks keep the shortlist brief.
- 119b969: Share what's new: a brief and a CSV of only the last run's new options.
  
  A notebook's **Download / share** menu gets **New in the last run** (a CSV, `shortlist.csv?rows=new`), **Open the brief of what's new** and **Save what's new as PDF** (`brief.html?latest=1`). That brief keeps the whole notebook's key findings, then shows only the new options, the ones from that run that were ruled out, and the notes since then.
- 2e79031: Briefing widgets: Agenda, QuoteList, ProfileCard and FactSheet, for a page that prepares you for a meeting.
  
  Four new A2UI components, usable on a notebook's page, on boards and in agent views. **Agenda** lists numbered talking points you tick off as you go, questions to ask and things to watch for, with Copy as text. **QuoteList** shows what someone said, grouped by theme, each with its source, date and a question to ask, with a search box. **ProfileCard** shows who a person or company is, and **FactSheet** what's known about them, each fact with its source. Notebook fields named like evidence or a question to ask now get the `quote` and `ask` roles, and a notebook gives `/notebook/quotes`, `/notebook/talkingPoints` and `/notebook/questions`, so a meeting notebook can be drawn as a briefing (ask sua to change its page).
- 627a8f0: Home has an Ask sua card under Today, with starters to start a notebook, run, build, fix, or look something up.
  
  The card is a roomy box that opens sua's answer in the panel, with starter pills in rows built from what you use. **Start** offers your notebook templates first (one that changes each time ends where you say who or what), then the kinds of notebook you've made ("Prepare for a meeting with …", "Help me choose …"), then a meeting and a report; a kind opens New notebook with its sentence started. **Run** one of your go-tos on something, **Build** an agent, ask why something failed today (**Fix**), or **Look up** a notebook idea. A starter fills the box for you to finish.
- e1c2cf8: Home is full width in two columns, with Try next and a quiet day that says All clear.
  
  Home uses the same header as every page (breadcrumb, status, Autonomy, Adjust Home, Full inbox) and two columns: Today on the left, your notebooks and **Try next** on the right. Try next suggests up to three agents you can run in one click (your go-tos that haven't run today, then ones used this week, then ones you haven't tried), each saying why it's there, the input values Run will use, and a prompt to try it your way. **Run** starts a conversation about the agent, opened in the panel: your ask with its inputs, the run as a card, and sua's summary of what it found. When nothing needs you, Today says **All clear**.
- 3873eb3: "Needs you" means sua asked you something, and each row says what.
  
  A thread used to wait on you whenever sua had replied, even when the reply only reported back, so "13 need your reply" opened a list that didn't say why. Now a thread waits on you only for a card to approve, buttons to pick from, a question sua asked, a note asking you to reply, or a failing agent. A report settles as answered: still in Open and Chats, but off Today and out of the count. Existing threads are re-settled on restart.
  
  Each waiting row says what it needs ("Choose: Try again · Move on", "Pick one: Rule it out · Keep it", the question itself) instead of the start of sua's message, and a thread waiting on one card gets that card's button and Not now on the row. The top bar's button now reads "N need you" and counts what Today lists, so the two agree. Home's header controls are one row of matching buttons, with Autonomy as a menu that says what each setting does.
- ff34934: A new notebook decides its own page from what it's for, and decides again once it knows more.
  
  Once a notebook is set up, a new system agent (`notebook-page`) keeps the shortlist for a choice among many options, or draws a page that fits another outcome (a briefing before a meeting, an answer to a question, a plan) from the A2UI catalog. Nothing to approve: the greeting says what was drawn. Once its first step reaches its goal (who it's about learned, its first options found), it decides again and says so in its conversation, but only while the page is still its own pick: a look you picked, one from a card you approved, or a template's stays. On the Edit page, **How it looks** has **Let sua pick** for any notebook, old ones included, and **Undo the last saved change to how it looks**.
- 440253c: Edit a notebook by saying what to change, editing it as a document, or picking how it looks, with a preview before you save.
  
  A notebook's Edit page has three tabs. **Talk** shows the notebook in a few lines; say what to change and sua changes it (and its page, when you asked about the page), listing each change. **Prompt** is the whole notebook as a markdown document to edit, with the setup form folded under it as "Edit field by field". **How it looks** shows each look as a small picture of its page, made from the page itself, with a line on what it's for: the look made for this notebook, Shortlist, Meeting briefing, and **Let sua pick**. Every change is a proposal: **Preview** opens the notebook's page as it would be, over the editor (it opens by itself once after sua makes a change), and **Save changes** or **Discard** decide. The notebook's other actions are one list under **Manage this notebook**: Stop or Reopen, Save as a template…, Archive or Restore, and Delete…, each with a sentence on what it does. Messages after notebook actions ("Saved.") now show on the page.
- 6d4ba90: Notebook pages read like a magazine, not a grid, and meeting prep has a ready-made briefing page.
  
  Panels take a treatment (lede, feature, aside, band, or plain for a frame), and the briefing parts have expressive versions: a person as a cover with a pull quote, an agenda with large numerals, ruled facts, quotes led by one set large. Drawn pages keep to a few row shapes and a rhythm (one lede, at most 3 frames, long lists out of asides); a page the notebook draws that reads like a grid gets one more try. **Meeting briefing** is a new ready-made page in this style, which notebooks that prepare you to meet someone start from. New data: `/notebook/leadQuote`, `/notebook/otherQuotes`, `/notebook/personFacts`, `/notebook/companyFacts`, and `person` / `company` flags.
- 57a5210: A notebook's header is part of its drawn page, and no part of a page runs on.
  
  A layout can begin with a `NotebookHeader` that shapes the header: a subtitle ("Meeting briefing"), no cover, what it's for shown or not, the steps folded to one line, and a small part drawn on its right. The header's buttons and steps work as before; a page without one keeps the usual header. Lists on a drawn page now show a few rows, then "Show N more" (quotes 4, agenda questions 3, timeline 6, tables 8, each with a cap), and pages are drawn to open with short parts side by side instead of long lists stacked.
- ac9e750: A notebook's header follows its steps live, and a restart no longer strands a running step.
  
  The notebook page now updates its header when a step starts, pauses or gets a new card from the conversation, so the buttons there always match the card waiting in the conversation. Before, starting a step from the conversation left the header showing Next step until you reloaded. A step that was running when sua restarted is now stopped there ("stopped by a restart"), keeping what it found, with Try again and Move on waiting, instead of reading as running forever.
- d6dadea: A notebook's shortlist filters by the last run: new, seen again, or earlier.
  
  After a re-run, the new options carry a "new" tag. The header links to "N new in the last run", which opens the shortlist showing only those. Previous / Next on an option's page follows the filter. A step or pipeline run of several agents counts as one run. Options you've ruled out count under no run, so the filter, the header link, the CSV and the What's-new brief agree.
- c8e5c11: A notebook's page layout is an A2UI document, with the shortlist as the first preset.
  
  The page every notebook had (where it stands, the map, the funnel, the shortlist, the checklist, the timeline, coverage and limits) is now the **Shortlist** layout: an A2UI document bound to the notebook's data, kept per notebook and carried by templates. A layout can use any catalog component; `when` draws a part only when the notebook has it (a map needs a price and a measure), and `/notebook/layout/…` values fill in settings from the notebook. Existing notebooks draw exactly what they did. This is the groundwork for layouts that fit other outcomes, such as a meeting briefing or a report (ADR-0056).
- 0dec92c: A notebook page says when it's waiting on you, or working, without the drawer open.
  
  A bar under the notebook's steps and the Talk to sua card turn amber when its conversation asks you something, has a card to approve, or when the next step is yours (Decide or Narrow), with the button that answers it. A toast appears if that happens while you're on the page. While sua is replying or a step is running, the same bar shows it with a moving dot and a Watch button.
- f39faa1: Ask sua to change a notebook's page: it draws it as A2UI and you approve a card.
  
  In a notebook's conversation, ask for the page you want ("show who they are at the top", "make this a briefing"). sua proposes a **Change the page** card (`notebook-layout`) with the whole page as A2UI, checked before it's offered, and the card lists what it adds, removes and changes. Approving draws it, even before the notebook has options; a stale card refuses. The last 20 changes to a page are kept, to undo from the Edit page's **How it looks**.
- 6b65b43: Example notebooks check that each kind of notebook still gets a page that fits it.
  
  Eight example notebooks (a used car, a job, accounts, a product, meeting a person, a call with a company, a question, a trip) are checked on every change. For contributors, `npm run notebook-pages:eval` scores the real page agent against a baseline, and `npm run notebook-pages:layout` opens every page in a browser and flags holes, overlong parts and sideways scrolling.
- ebc3f53: Skip runs that don't belong in a notebook; timelines fold repeats and can be searched.
  
  "Runs not in this notebook yet" gets **Skip** on each run and **Skip all**, so a run of a shared agent that was for something else stops being offered. The Timeline component (a notebook's "How we got here", an option's history, any view) folds the same event again in a row into one row with ×N and its time range, adds a search box past 8 events, and has calmer type and spacing.
- 8711b44: A notebook's step buttons and its conversation's step cards are one queue.
  
  Pressing Next step, Move on, Try again or Search again on the notebook's page now uses the card that's waiting in the notebook's conversation, so the conversation says what happened ("✓ you, from the notebook") with the same words the page shows. Cards that no longer apply are retired with why ("The notebook has moved on from this."), each pause leaves one card, and a Continue that can't start the next step leaves the step met and says why in both places. sua's own step cards are tied to the step as it is when sua proposes them, a reply no longer clears the step's card, and sua is told which step card is waiting so it describes the steps as the page shows them.
- 371949f: Notebooks learn about who they're about: a profile step, with their facts, photo and company logo.
  
  A new step kind, **profile** ("Learn about Dana Reyes"), has sua's researcher look up the person a notebook prepares you to meet, then their company (or a company alone): role, company, location, background, what they're known for, links, and the company's work, size, stage, founding and news, each fact kept with its source. sua keeps a copy of their photo and the company's logo, and the notebook's header shows the photo. Pages bind them as `/notebook/person`, `/notebook/company`, `/notebook/facts` and `/notebook/notFound` for ProfileCard and FactSheet, with a new `about` flag. When sua sets up a notebook that prepares you to meet someone, it puts a profile step first, and a notebook drawing its page leads with who they are.
- 6db563d: A meeting notebook's last step writes the talking points instead of asking you to pick articles.
  
  A new step kind, `write`: sua's writer (`notebook-writer`) reads what the notebook is for, who it's about and the themes it found, and writes 3–5 talking points, each a point to raise, why it matters to them, a question, and the themes it rests on (their quotes and sources are shown as they are, never rewritten), plus questions to ask and things to watch for. The briefing's agenda and the brief show them. When sua sets up a meeting notebook, it ends with this step instead of a decide step, and the header has no Decide… when no step has you pick.
- f397d7a: Notebooks is in the top bar.
  
  Notebooks get their own top-bar item, first after Home (Notebooks · Agents · Pulse · Settings · Help), and it's highlighted on every notebook page: the list, a notebook, an option, Edit, New and How it was made. Before, notebook pages lit up Home and the only ways in were Home's shelf and header.
- a725721: A person's photo is kept only when it's clearly them, says where it came from, and can be refused.
  
  A profile step checks a photo before keeping it: the page it's on must be about that person (named in its title, an author, speaker, guest, team or about page, or their own site), and the picture must be theirs there (captioned with their name, or the page's own picture). It tries the research's photo, then the pages the facts came from. The cover shows "Photo: <site> ↗" with why, and **Not them** removes it for good. Starting a profile step again always looks again. Drawn pages no longer put a short part (a cover) beside a long one (an agenda).
- 96d4be6: Look again on a done "Learn about" step.
  
  A profile step that's done can learn about them once more, like Search again on a find step: new facts, and a photo that's clearly them, without moving the notebook's steps. It's a button on the step's card in the header, a "Look again" card in the conversation, and what sua says afterwards lists what it learned.
- e582988: research-fanout: research a list without one long node timing out.
  
  A new shared agent, `research-fanout`, researches a list of things (companies, options, or the angles of one question) by running each as its own small `research-one` run, three at a time, with sources and quotes for every answer. One that runs long or fails is listed as unfinished and the rest still come back. sua's agent builder and the agent analyzer now reach for it instead of one big research step or copies of the same step.
- 9264634: The scheduler picks up schedule changes, and edits to scheduled agents, without a restart.
  
  `sua schedule start` reads the agents again every 30 seconds and brings its timers up to date: a new or changed schedule takes effect, an agent unscheduled, paused or removed stops, and one you edited runs as it is now (a scheduled run used the agent as it was when the scheduler started). sua no longer tells you to restart the scheduler after changing a schedule, and the dashboard's schedule messages say it takes effect within a minute.
- c77b780: Shared Python helpers for shell nodes.
  
  Every shell node finds `sua_helpers` on PYTHONPATH: `upstream()` (reads the whole result, past 32 KB from its file), `last_json()` (the last top-level JSON object in a model's reply), `tagged_json()`, `upstream_json()`, `as_obj()` and `emit()`. Agents used to keep their own copies, and a fix to one missed the rest; every shipped agent now uses the shared ones (lever-job-agent reads a long upstream result from its file instead of a cut-short copy), and the new `shell-steps` skill teaches the builder and analyzer to. See docs/templating.md.
- 1ba0f78: The behavior specs ship with sua, and the agents that report facts are held to them.
  
  `cite-evidence-before-claiming` and `declare-blind-spots` now ship inside the package (a new `bundled` behavior scope, trusted like project scope and after it in precedence), so a shipped agent can list them on any install. research-one, notebook-checker, starter-research and agent-analyzer are held to both; firmographic-research to cite-evidence-before-claiming. The same spec found in a checkout and its bundled copy counts once.
- fa7d51e: sua proposes skills when it builds or fixes an agent.
  
  When the know-how a build or fix needs would help other agents too, agent-builder and agent-analyzer propose a skill (new, or a change to one the agent lists) with it. It shows on the same card as the agent, under "New skill" or "Changes skill", and one approval saves both. Saved skills keep every version (roll back any time); changing a shipped skill saves your copy, which wins over the shipped file. A skill changed since it was proposed, or an agent listing a skill that doesn't exist, refuses the card with nothing saved. Builders and the analyzer now see every skill in their catalog, so built agents list existing skills instead of copying them. `sua skill list` shows saved skills too.
- 73f7e27: Make a template by talking to sua, with a live preview, and say what changes each time.
  
  Save as a template (under **Manage this notebook** on the Edit page) opens **Make a template from this notebook**: a preview of the template beside a conversation with sua, and the notebook's page below. Say what you want ("make it work for anyone I'm meeting") and sua offers a **Save the template** card with the whole template made to fit any time; approving saves it and the preview updates. A template can ask **what changes each time** ("Who you're meeting (a person or company)"): wherever its texts named it they say `{subject}`, and starting a notebook from the template fills it in (New notebook has a box for it, and sua asks for it otherwise). The boxes are folded under **Edit the words yourself**. Checks keep up to 120 characters, cut on a word.
- a11ac64: Close or dismiss several things on Home's Today at once, and a quieter "need you" button.
  
  Today's rows on Home now have checkboxes like the other tabs. Tick some and the bar offers **Close N** (they move to Done) and **Dismiss N** (off your list), with the count on the button. A row that isn't a conversation (a draft, an agent problem) is taken off Today the way its own Dismiss does. The top bar's "need you" is now an outlined button like Ask sua with the count in a small amber badge, instead of an amber-filled pill with a pulsing dot and an arrow.
- a5c80aa: One shared web search for agents, and job-board discovery that finds boards.
  
  A new example agent, `web-search-links`, runs a live web search and returns the result links as JSON. Agents that need search results now call it instead of scraping DuckDuckGo in a shell node. DuckDuckGo blocks those scrapers, so they often found nothing.
  
  - `ashby-discover` and `greenhouse-discover` now use it, and the new `lever-discover` does too. Each finds its job board's pages, takes the company board slugs from the links and keeps the ones the board's public API answers for. In test runs each found 14–15 boards per topic.
  - `lever-job-agent` (now an example) finds boards with `lever-discover` when `COMPANIES` is blank. `COMPANIES` also takes jobs.lever.co links. When no board turns up or none answers, the run finishes with an empty result that says why, instead of failing on the first node. A ranking answer in a code fence and results over 32 KB no longer break it.
  - On codex, whose live search returns nothing for `site:` queries, a site search that finds nothing searches again with the site's name as an ordinary term and keeps only links on that site.
  - sua's agent builder now uses `web-search-links` for nodes that need search results. When an input it could find itself is left blank, it adds a node that finds it instead of failing.

### Patch Changes

- 98f0fce: Picking another preset in Settings → Appearance now takes effect.
  
  With a brand that sets its own colours (one sua made, say), picking a different preset and saving changed nothing: the brand's colours still won. Picking a preset now clears your own values in the form and shows the preset's, so saving applies it. Saving the form also keeps the shades it has no field for (hover and soft colours) instead of dropping them.
- e64ec0c: The ask bar's text lines up with `sua ›` and Send; Home's right rail stays inside the page.
  
  The bar's prompt, its first line of text and Send now share one 28px line box, so the placeholder sits on their midline (more lines still grow downward). On Home, notebook cards with long titles no longer push the rail past the page's right edge.
- f39cc95: A notebook's card shows its best option's picture.
  
  On Home and the Notebooks list, a notebook's card now shows the picture of the option it names as best, so the picture and the name match. When the best option has no photo or logo yet (or only a drawing), the card keeps the notebook's usual picture.
- 372480c: sua's checker settles checks from an option's own facts first, researches the rest three at a time, and finishes when options you chose fail a check.
  
  A notebook's check step used one long model node to check every option, searching the web as it went, and on a long list it could time out. Now a quick node with no web settles what each option's own facts and notes show (quotes of its facts are matched however they're spaced, so checks settled from facts aren't left open). Only the checks still open go to the web, through research-fanout: one small run per option, three at a time. Every quote is still confirmed word for word before anything is ticked or ruled out. A check that fails on an option you chose doesn't rule it out: it counts as checked and shows as ✗ "fails; you kept it", so the step can finish. A check step installs research-fanout and research-one along with the checker.
- 87f3196: Buttons, pills and pickers that sit side by side are one height and one text size.
  
  Small buttons were 11px text beside 13px neighbours, and the top bar's "need you" button, Ask sua and theme toggle were three different heights. Now every button is 32px (small ones 28px) with 13px text, the top bar's controls share one height, the board picker is a small button with a single arrow, and Pulse's Arrange / Suggest a layout / New board buttons are bordered and lined up with the page edge.
- cc89e8e: A notebook's find step keeps near misses, ruled out with the limit they miss.
  
  sua's finder used to drop anything just outside a notebook's limits (a car 62 miles away when the limit is 50), so a thin market showed "0 found" with no sign of what was close. Up to 3 near misses per search are now filed ruled out, with the reason ("Just outside the limits: 62 miles away; the limit is 50"), so you can see them and reinstate one.
- d34bb38: firmographic-research researches each company on its own, three at a time.
  
  It used to research every company in one node, which timed out on ten. Now each company is its own small run through research-fanout, code builds the records from what was found (so the summing-up step can't change a fact), and companies that didn't finish are listed to run again. Ten companies that used to time out finish in under two minutes.
- 06142a5: The Help page and CLI help cover what's new.
  
  The Help page's tour covers starting from Home's Ask sua card, and notebooks that pick their page, learn about who they're about, write talking points, and change from Edit's Talk, Prompt and How it looks. Scheduler help, `sua schedule start` and `sua doctor` say the scheduler picks up changes within a minute, and the CLI examples list `sua skill list`.
- b46f5cd: A notebook's header shows its logo again.
  
  A square logo in a notebook's header was padded out of sight: its padding was a percentage, which is a share of the whole title row's width, so a 64px logo became a blank white box. It's now a fixed padding (the Decide list's thumbnails too). The header also shows the same picture as the notebook's card (the lead option's), not just the newest one.
- 60bbdb5: A company logo fills its card cover again.
  
  On the home shelf and the notebooks list, a square logo was padded by a share of the cover's width, which in a wide, short cover left it a few pixels tall. Logos are now inset by the cover's own height and width, so an app icon sits at about half the cover's height and a wordmark spans its width.
- 5f829be: Search again: re-run a notebook's find step for new options with one approval.
  
  Asking sua to "re-run the search" in a notebook used to produce a card for each job board or search agent, one after another, and none of them knew which results were new. Now sua proposes one **Search again** card that runs the notebook's find step again, even when it's done. It skips the options the notebook has, files what's new, and says how many are new. A finished find step also has a **Search again →** button on the notebook page. The other steps stay where they are.
- de61798: A list to research is one card in a conversation, not one per part.
  
  Asked to check 13 companies, sua split them across two research-fanout cards (it stops at 12 unless told more), so there were two buttons to press for one request. sua is now told to send the whole list in one run and raise `MAX_ITEMS` past the default, and cards it still proposes for parts of one list (same agent, same ask, different items) are merged into one card for up to 20 items.
- 9c7f816: Every page opens with the same header, Pulse tiles stop repeating their names, and a notebook's logo shows in its conversation.
  
  Home, Agents, Pulse, Notebooks, Settings and Help now share one header: a breadcrumb line, the title with its counts beside it and its actions at the right as small buttons, and one line saying what the page is for. Pulse's number tiles no longer show their name twice ("RUNS TODAY" above "RUNS TODAY 96"). The notebook card in a conversation padded its logo by a share of the card's width, which pushed a 56px logo out of sight; it's padded in pixels now.
- fa5eb71: A ruled-out option's page still has Previous / Next.
  
  After you rule an option out from its page, → (and Next, and "next" in its talk box) goes on to the option after where it ranked, instead of leaving you with no way forward.
- 9483251: starter-research researches its angles three at a time through research-fanout.
  
  "Research a topic" used one long node for each side (main and skeptical), and on a broad topic each would run out of turns or time and lose that side entirely. It now splits the topic into 3 to 5 angles, one of them the case against, and research-fanout researches them three at a time, each as its own small run. The brief cites findings by number, and code attaches each finding's page, so a bullet can't cite a page nobody opened. An angle that doesn't finish is named under the brief. The brief keeps the same shape.
- 3673f00: A find or check step given an agent that reads one page at a time uses sua's finder or checker instead.
  
  An agent like listing-page-facts can only fill in facts from an option's own page, so on a find or check step it had nothing to read and the step refused to start. Saving steps (Edit, sua's steps card, a draft) now takes such an agent off those steps, and an older step that has one runs with sua's finder or checker. Either way the notebook says what it did.
- a100631: Fix a notebook's conversation filling with "Start the next step" cards.
  
  When a step added in front of steps already done reached its goal, its card offered the next step by position (one already done), the notebook retired it as moved on, and posted it again each time the page checked: a long row of identical cards. A finished step now offers the next step still to do (none when that's yours, like Decide), and a step card the notebook would retire at once is never posted.
- 832f582: A notebook step's own runs no longer show under "Runs not in this notebook yet".
  
  A source step that reads each option's page (listing-page-facts) fills in facts on options the notebook already has, so its runs never add an entry. The notebook page listed them as runs to add, each with an **Add to notebook** button. A run that belongs to one of the notebook's passes now counts as in the notebook. A run's own page links those runs back to the notebook as well.
- Updated dependencies [aec5eaa]
- Updated dependencies [98f0fce]
- Updated dependencies [c39093e]
- Updated dependencies [e64ec0c]
- Updated dependencies [4bd0941]
- Updated dependencies [119b969]
- Updated dependencies [2e79031]
- Updated dependencies [f39cc95]
- Updated dependencies [372480c]
- Updated dependencies [87f3196]
- Updated dependencies [cc89e8e]
- Updated dependencies [d34bb38]
- Updated dependencies [06142a5]
- Updated dependencies [b46f5cd]
- Updated dependencies [627a8f0]
- Updated dependencies [e1c2cf8]
- Updated dependencies [60bbdb5]
- Updated dependencies [3873eb3]
- Updated dependencies [ff34934]
- Updated dependencies [440253c]
- Updated dependencies [6d4ba90]
- Updated dependencies [57a5210]
- Updated dependencies [ac9e750]
- Updated dependencies [d6dadea]
- Updated dependencies [c8e5c11]
- Updated dependencies [0dec92c]
- Updated dependencies [f39faa1]
- Updated dependencies [6b65b43]
- Updated dependencies [5f829be]
- Updated dependencies [ebc3f53]
- Updated dependencies [8711b44]
- Updated dependencies [371949f]
- Updated dependencies [6db563d]
- Updated dependencies [f397d7a]
- Updated dependencies [de61798]
- Updated dependencies [9c7f816]
- Updated dependencies [a725721]
- Updated dependencies [96d4be6]
- Updated dependencies [e582988]
- Updated dependencies [fa5eb71]
- Updated dependencies [9264634]
- Updated dependencies [c77b780]
- Updated dependencies [1ba0f78]
- Updated dependencies [fa7d51e]
- Updated dependencies [9483251]
- Updated dependencies [3673f00]
- Updated dependencies [a100631]
- Updated dependencies [832f582]
- Updated dependencies [73f7e27]
- Updated dependencies [a11ac64]
- Updated dependencies [a5c80aa]
  - @some-useful-agents/core@0.32.0

## 0.31.0

### Minor Changes

- bc663b5: The agent catalog: ask what you want to do, browse the agents you use.
  
  /agents opens with "What do you want to do?":
  - **Keyword matches** show at once.
  - **sua's agent finder** (the one it uses in a conversation) picks up to three agents, each with why it fits, a question to ask it, and Run. When nothing fits, it offers to build one.
  
  Browsing the User tab shows shelves: your go-to agents (starred and most run), the ones used lately, the ones that fill notebooks, and the ones on a schedule; then your agents grouped by what they do; then every agent as one line, with demos, tests and never-run drafts folded away.
  
  Cards are slim: what the agent is for, one question, when you last used it, and Run. Filters are folded, and the Calls-other-agents and Feeds-notebooks chips now stay on while paging.
- 6b845ba: The agents catalog groups agents by what they do, sorted by sua.
  
  sua puts each agent in a group ("Jobs & companies", "News & digests", "Fun"…) and writes one plain line on what to use it for. /agents shows a shelf per group (three cards and "All N →" for the whole group), cards and rows show the "use it for" line, and the ask box searches it. New or changed agents are sorted in the background; sorting never changes an agent itself.
- 7b94985: An agent's Overview leads with its latest result.
  
  The agent page now opens on what the agent makes: its last finished run, drawn like the run page (view, widget or text), and **Run with different inputs** right there. Beside it, **At a glance**: the last runs as dots, version, model, when it runs, how results look, spend, tools, and who it calls and is called by. **How it works** lists the steps; the diagram is behind **Show the diagram**, opens by itself while a run is going, and is on the Nodes tab too. The header is **Ask sua**, a **⋯** menu (Suggest improvements, Redesign how results look, Edit the view, Versions, YAML) and **Run now**, and a long description folds to two lines. Fixed along the way: the diagram's Save wiring and Cancel showed before you started editing, the widget card could run off the page, and a widget whose fields aren't in the output showed an empty box (it now shows what the run said, here and on the run page).
- af426e2: New agents get a view, and "make this tile better" in a conversation starts a redesign.
  
  The agents sua builds now come with an A2UI view of their results (bound to the outputs they declare), checked before you see them. In a conversation, ask for an agent to look better or different and sua proposes a redesign, with a link to compare; nothing changes until you use it.
- bb13f3d: Boards and A2UI are the only way Pulse, dashboards and widgets are drawn; plus a time limit in Settings, Clear on /scheduled, and reaper counts on /health.
  
  The two Settings → Appearance switches kept for one release (the previous widget renderer, the previous Pulse and dashboard layout) are gone, along with the old layout's pages and scripts. Widgets the A2UI converter can't draw yet (a `capture-image` control, video embeds) still draw with the previous renderer, so nothing disappears. `/boards/<id>/canvas` now leads to the board's page. In-page confirm dialogs (Hide all, Decline drafted agents) work on every page again.
  
  - **Stop a run after** (minutes) in an agent's Settings → When it runs sets its whole-run time limit (`timeoutSec`); sua can change it too (`timeoutMinutes`).
  - **Clear** on each `/scheduled` row removes the schedule after an in-page confirm; the agent stays and runs when asked.
  - `GET /health`: `runs_last_hour` counts only the last hour (it was every run), and a new `reaper` block counts the stuck or orphaned runs cleaned up since start.
- d8900b2: Any agent's chat reply can include a widget, drawn as it streams.
  
  On the Chat tab, agents may add a widget to a reply when it helps (a comparison table, key numbers, choices to click), written as an `<a2ui>` block between their words. The widget builds up while the reply streams, each component appearing once it's complete, and the saved reply draws it in place. One component that doesn't check out shows as a short note instead of losing the whole widget. Widget blocks are left out of the history the agent sees next turn. Also: widgets in chat no longer show blank bands from the message's pre-wrap text style.
- 2f6d342: Pick the Claude model from what Claude offers now, and hear from sua when one is retired.
  
  Settings → LLM's claude row gets the same Model picker as codex, filled from the model catalog the Claude CLI keeps for your account, and agent settings suggest current Claude models instead of Opus 4.6 / Sonnet 4.6 / Haiku 4.5. Claude's "There's an issue with the selected model" now counts as a retired model, so it falls through the waterfall and sua gets one System health thread naming where the model is used.
- 45c116b: Pick the Codex model from what Codex offers now, and hear from sua when a model is retired.
  
  Settings → LLM's codex row has a Model picker filled from the list the Codex CLI keeps for your account (`~/.codex/models_cache.json`), so retired models like `gpt-5.5` and the old o4-mini/GPT-4.1 suggestions drop out on their own. The pick applies to every codex attempt whose agent or step doesn't name a model. When a Codex model in use is no longer offered (or a run is refused it), the row warns and sua gets one System health thread naming where it's used and what to pick instead; it resolves itself once nothing uses it.
- 7a0e9c2: A loop can run its items at the same time.
  
  `loopConfig.concurrency: N` (1–6, default 1) runs up to N items at once. The results keep the items' order and a failed item is `null`, as before. Stopping the run starts no more items. This lets a big search become several small ones (one per site, each within its own turn limit) that take about as long as one.
- dbf537a: A find step with no agent of its own uses sua's finder.
  
  sua's finder (`notebook-finder`, built in) splits a find into 3 to 5 narrow searches, one per site or source (for jobs, one per job board plus the open web), and runs them 3 at a time. Each is its own small run with its own turn limit. Code then files what they found: one option per page, facts by the notebook's fields, nothing it already has, plus a note on where it looked and what each search found. The notebook drafter and sua leave a find step's agent empty unless one of yours is made for that kind of search, and no longer give find steps to a general research agent. On the job notebook, where one big search came back empty, it found 6 new roles in about 3 minutes.
- 8c90229: Job and company notebooks show company logos, and the brief shows each option's picture.
  
  In a notebook of jobs or companies, an option's picture is now its company's logo, taken from the company's own website (its app icon, a large icon, or a 128px favicon). The website comes from the option's facts, or the picture agent names it; job boards and recruiters never count. Logos show whole on a white tile, with no "example photo" label, and earlier example photos the agent described as logos are relabelled. The brief's table shows a small picture beside each name, the extended brief shows it at the top of each option, and a downloaded brief carries its pictures inside the file.
- 376616e: Notebook templates: save a notebook's setup and start new ones by asking sua.
  
  **Save one:** on a notebook, Edit → More → Save as a template. It keeps the setup (what it's for, limits, done-whens, fields, checks, stages, steps and their agents, schedule), never the options, so each new notebook starts empty.
  
  **Start one:** ask sua ("start a notebook from my Job search template", or Start with sua → on New notebook). sua asks what's different this time (one or two button questions at a time, at most 4), then offers a Create notebook card that shows the setup and the changes. Approving it creates the notebook.
- fbf4401: A node that runs out of turns answers from what it read, instead of coming back empty.
  
  When claude stops at a node's `maxTurns`, sua resumes it once without tools and asks for its answer from what it already searched and read. The node completes with a note saying it ran out (set `onMaxTurns: fail` to fail instead). Tool-using nodes are told their turn budget. They no longer waste turns on tools a run refuses anyway. web-fetch now returns JSON API responses (a job board's postings with pay, in one call). Warnings on completed nodes are kept and shown. A run that completed without some optional steps says so, and so does the notebook step that ran it.
- 244d9f1: Redesign this widget: sua proposes a better view for an agent, shown beside the current one.
  
  In the View editor (or from ✎ on a board tile), say what should change, or nothing, and sua's new `view-designer` agent proposes a view from the current one, a sample of the agent's real data, the component catalog and your brand. The proposal is checked, then shown next to the current view, both drawn with the same run: use it as a new version, edit it first, discard it, or ask for something different. Tables in views no longer break short headers and numbers mid-word.
- dba5316: Set "keep going if this step fails" from the dashboard.
  
  A step's Edit page now has a **Keep going if this step fails** box (the node's `optional` flag) on any step another step depends on. Ticked, a failed step no longer stops the run: the steps after it get a short note in place of its output. Before, this could only be set in the agent's YAML or by sua's builder.
- 895682a: sua's replies can include widgets, the same ones chat agents use, answer buttons included.
  
  When an answer has several numbers, compares a few things or lists items that share fields, sua can include a widget (a table, stats, facts), drawn in place as the reply streams, in Home, the sua panel and inbox threads. When it asks a question with a few likely answers, like which weekend you mean, it offers them as buttons: click one to answer. Once you've answered, the buttons are spent and your pick is ticked.
- 0adbc91: sua opens the page you ask for, and counts every option in the running.
  
  Ask sua "open my notebook" and the page behind the panel goes there, with the same conversation still open beside it. Before, sua said it couldn't switch your page.
  
  sua also sees every option still in a notebook's running, not just the newest 60 entries. In a long notebook it used to miss older cars and report fewer left than the page showed ("down to 3" when 7 were still in the running).
- 4a296f6: A View editor with a live preview, starting from what the agent actually outputs.
  
  Settings → Where it shows → **View** opens `/agents/<id>/view`: the agent's A2UI view as YAML, checked and drawn with its last run as you type, saved as a new version (or removed, back to the output widget). An agent without a view gets a starter built from its last run's outputs: metrics with a trend line, labelled facts, tables with linked addresses, chips, paragraphs. The page lists every path the view can bind to with its value, and the sua components with examples. A step that printed JSON as its `result` now exposes that JSON's fields as outputs too (`/outputs/articles`), so views bind fields instead of text.
- 4717294: Agent views can chart earlier runs, and a Run button in a view runs its agent.
  
  A view's `/history` was always empty: no page passed earlier runs in. Now the run page, board tiles, the inbox and chat all do, and every numeric output is also a ready-made series at `/series/<name>` (oldest first, ending with this run, up to 30 points), so a `Sparkline` can bind `values: { path: /series/stars }`. Earlier runs are only read when a view uses them. `/agent/id` and `/agent/name` name the view's agent. A `Button` with a `run-agent` action runs the view's own agent (in place on a tile, otherwise it opens the run); the target is always the view's agent, so a view can't start a different one.

### Patch Changes

- f14c937: "Change how this looks" on an agent's latest result, and a tighter ⋯ menu.
  
  The Overview's Latest result line links straight to Redesign, as well as the ⋯ menu, Ask sua's hint says it can change how results look as well as what the agent does, and the ⋯ menu's items are a compact list instead of widely spaced.
- 4581cf3: The agent catalog's answers can become a conversation.
  
  "Talk it through with sua →" is on every answer to "What do you want to do?". It opens a conversation that starts with your question and what sua's agent finder suggested (each pick with why). sua carries on from there, comparing the picks, changing one or building one, without searching again.
- 9cc9a0e: An agent's Latest result reads clearly when it has no widget, or its last run failed.
  
  - **A failed newest run** gets a red card with its error, Open the run, and Ask sua to fix it. The result below is titled "Last good result".
  - **Output with no widget** that is one JSON object shows as labelled facts, and a JSON list of records as a table. The raw text is under Raw output.
  - **Widgets** draw a list of records in a text or code field as a table, and leave out fields with nothing in them.
  - **Agents other agents or notebooks call** list their last few results, each as the input and the answer in a line.
- d1a20cb: Notebook templates can be archived.
  
  On New notebook, **Archive** keeps a template but stops it being offered there or by sua. Archived templates fold away under **Archived templates**, where you can restore or delete them. Saving a template under the same name restores it. The delete control no longer shows a stray "▸" in some browsers.
- 60a2a67: The brief's shortlist table links each name to its own page, in the PDF too.
  
  Names found only on a search page stay plain text. With a Checks column, the table shows one fact fewer so it fits the page. A short name no longer cuts inside brackets: it's "Director, Accounting (Remote, US)", not "Director, Accounting (Remote".
- bd3d4e0: Buttons in a reply's widget work wherever the conversation is shown.
  
  Clicking a button in an agent's reply in the sua panel or on Home now sends it as your next message, as it already did on the agent's Chat tab. Buttons look like answer chips. Once you've replied, an earlier widget's buttons are spent: the widget is drawn quieter, and the one you picked reads "✓ …". Images in those widgets follow the agent's allowed image hosts, as on its Chat tab.
- 4c2d5f3: Conversations show plainly when a reply is still being written.
  
  "Working…" and "Writing…" now pulse. An agent's conversation opened mid-reply in the sua panel or on Home shows the reply so far and keeps streaming (it used to look finished), with the reply box saying "<agent> is replying…". Conversation list rows being answered show a pulsing dot and "sua is working…" / "<agent> is replying…". The Chats tab now includes conversations with agents. Also: a Table column may have an empty heading (a comparison's row-heading column), which used to stop the table from drawing.
- 4fe0418: In a run's diagram, steps that haven't started are grey with a dashed edge.
  
  They used to take their type's colour, so a shell step waiting its turn looked the same green as a finished one. This applies on the run page and on the Overview's live diagram; an agent's own diagram (no run) keeps its type colours.
- 4180b29: A notebook draft's review page is tidier.
  
  The title, what it's for, limits and steps stay inside their column; before, they ran across into the right-hand column, and remove buttons floated over it. Done-whens and checks wrap to show their whole text instead of being cut off. Stages are chips in order, not one text box with arrows. Limit chips fit their words, and each step's agent picker takes a set share of the row.
- b7a5d96: An extended brief: the summary, then each option in full.
  
  Under **Download / share**, **Open the extended brief** and **Save extended as PDF** add **Each option in full** after the brief's summary. Each option in the running shows what its own page does: every fact with its source, quote or estimate, its notes, each check ticked or not, and what happened to it. Printed, each option starts a new page. The short brief is unchanged.
- c2992e9: A new notebook's greeting has a Start button for its first step.
  
  After sua says hello in a new notebook's conversation, it now offers a **Start** card for step 1 when it can run it: the step has its own agent, or uses sua's finder or checker, and it isn't one of yours. Before, sua waited for you to say "start". The button runs step 1, the same as the header's Next step. It does nothing once the step has started.
- 2bd7e8c: The Help page covers notebooks, the agents ask box and the model picker.
  
  The tour has a notebook step, starts from "What do you want to do?" on Agents, and points to an agent's Settings tab (not Config) for its view, webhook and output widget; the MCP token rotates under Settings → General; replay's `--input` is listed; and the guides list adds Notebooks and Boards.
- 19c6c80: Company logos are sized by their shape, so they read.
  
  A wordmark logo (wide) fills its frame's width and gets a wider tile in the notebook's header; a square app icon sits smaller, with room around it. The brief's thumbnails are wider, and a drawing's thumbnail zooms in on its initials. A notebook picture that changes at the same address now shows the new one at once.
- 4045843: The Nodes tab shows the agent's canvas above its steps.
  
  The diagram (click a node for its actions, Edit wiring to rearrange) is now on the Nodes tab, open, as well as behind Show the diagram on the Overview. Saving the wiring from the Nodes tab brings you back to it.
- 94c52e1: A notebook's brief is a summary of findings, and it prints properly as a PDF.
  
  **New in the brief:**
  - **Key findings,** worked out from the notebook itself: how many options were looked at and ruled out, the price or salary span in the running, and how many don't list it. Also the fit and measure spans, how the options split on a short fact like Remote, the most common reasons options were ruled out, what's still open, and where the last search looked.
  - **The shortlist as a table,** then each option in detail with why it's there.
  - **What was ruled out,** with reasons, and sua's notes.
  - **One decision block** instead of a run-on sentence and a repeat.
  - **Nothing folded away,** so the PDF has every option. "0/5 checks" and facts that repeat the title are gone.
  
  **When printed:** colours are kept, no row splits across pages, link addresses are printed, and there's no trailing blank page. **Save as PDF** under **Download / share** opens the print dialog.
  
  **Also fixed:** "Where it stands" shows a salary as its range ("$192,000–$300,000") rather than its midpoint, and a one-word name ("Director") keeps its next part.
- 3da6cc4: A notebook's Edit is now its own page, with the same editor as a new notebook's draft.
  
  The old Edit dropdown cut off its text, asked for lists one per line, agent ids and cron, and couldn't change fields, checks or steps. The page shows the whole setup:
  - limits and stages as chips, and done-whens and checks as rows; a met done-when stays ticked;
  - steps with their agents; a step you keep keeps how far it got;
  - the fields sua notes for each option;
  - searches by name, and the schedule in words.
  
  Stop, Save as a template, Archive and Delete are under More. Chips no longer cut their words short, and a long one fits its column on a phone.
- 2003a26: A notebook's header is compact: its steps on one row, its buttons beside the title.
  
  The steps used to wrap into a grid with one left over, cut off agent names, and split their status across lines. The header's buttons floated in a mostly empty right column. Now:
  - The steps sit in one row, in order, each with its count and a status chip (done, moved on, stuck, running, to do).
  - On a notebook drawn as widgets, the buttons sit beside the title.
  - A finished notebook's steps shrink to one line each.
  - A decided notebook lists its picks, each linking to its page, instead of one long sentence.
- e58c9ec: Notebook cards on the Notebooks page are calmer.
  
  A cover photo fills its frame (a soft blur of itself behind it, still never cropped) instead of sitting between white bands, with "example photo" in its corner. The counts are one line ("61 options · 3 in the running · at Facts sourced") instead of three chips, the done-whens are dots in the footer ("●○○ 1 of 3 met") instead of a badge on the photo, and only decided, stopped and archived notebooks carry a status chip.
- 4d4dc7e: A notebook shows plainly when it's working.
  
  The header has a pulsing "Running step 2 of 4…" line that also names background work (finding photos, labelling facts for filters, getting listing photos, adding a run), the running step's number turns and its card is highlighted, and the page keeps refreshing until everything is done. Background work used to be invisible, and a running step looked like any other.
- 437f33c: An agent's Overview shows a run in progress on its diagram.
  
  While a run is going, the Overview opens the diagram, the running step pulses (as it does on the run page), and the heading says which step is working ("Running: fetch"). It follows the run every two seconds and reloads when it ends, so Latest result shows what it made.
- 2d957d1: An agent's conversation in the sua panel goes to the agent, and streams live.
  
  Replying in an agent's conversation from the sua panel (⌘K) or Home used to start sua instead of the agent. Now the reply goes to the agent, its answer streams into the panel with any widgets building up as they're written, the box says "Reply to <agent>…", replies are labelled with the agent, and the panel no longer shows "sua is replying".
- 39ad544: An agent's chat widgets show in the sua panel and on Home too.
  
  Agent conversations open in the sua panel (⌘K) and Home's conversation view drew agent replies as text, so a reply's widget showed as its raw block. They now draw the widget, the same as the agent's Chat tab.
- 2b05801: Pick what you bought in a notebook without closing it.
  
  An option's page has **Pick this one** and each shortlist card has **Pick**. Decide… has **Save picks, keep it open**. A decide step's card has a **Pick N… →** button that opens Decide…. A decide step is done once it has its picks. The shortlist only switches to "Only chosen" once the notebook is decided.
- ae5b391: A job's salary range no longer wipes its other facts.
  
  An option's facts are checked against its own text. A salary range in the title ("$150k–$160k") was read as its first number and compared with the range's midpoint, which looked like a contradiction, so the option was cut down to `{salary: 150000}` and lost its company, location, level and posting link. That happened both when a job was filed and every time the notebook was opened. A span in the text is now read as a range, and a figure agrees with a range it falls in. Options cut down this way get their facts back from their filing the next time the notebook opens.
- 6a18398: A notebook's source step reads each option's own page when its agent reads one page a run.
  
  A source step used to run its agent once for the whole notebook. An agent that reads one page per run (like listing-page-facts) ran with no page, answered "blocked", and no option was read. Now such an agent runs once per option still missing facts (at most 8 a press), with that option's page and the facts it lacks.
  - What each page says is filed on that option, sourced to the page.
  - A gone item is ruled out.
  - A page that blocks the reader is named in the step's note.
  - An option with no page of its own is skipped, never run with an empty address.
- 8499de4: You can scroll up while a reply streams.
  
  While sua (or an agent) was writing, scrolling up to read what was already said kept pulling you back down. Now a streaming reply follows the end only until you scroll up. It stays put while you read, and picks up again once you scroll back to the bottom or send a message. The same goes for an agent's Chat tab.
- c86ed93: sua sees the notebook a conversation turns to.
  
  Ask "which notebook should I work on next?" from any page, pick one, and sua now has that notebook's options for the rest of the conversation. Before, it said it couldn't see the cars and sent you to the notebook's talk box.
- 86425b6: Table links show a name instead of the raw address.
  
  A link column in a view or widget shows the row field its `linkText` names (e.g. the agent's name), or a cell's own `{label, url}`. Without either, a dashboard path shows its last part (`ashby-jobs-multi`, `run ab12cd34`) and a web address shows without `https://` or `www.`, shortened when long, with the full address on hover. Starter views and sua's guides use `linkText`, and link text wraps like words instead of mid-word.
- 63dae0a: Replies stream on the Temporal backend too, and wide tables in a conversation scroll instead of being cut off.
  
  With the Temporal provider, sua's replies and chat agents' replies used to arrive in one piece; now their text, tool calls and widgets stream as they're written, about once a second. A table wider than the sua panel now scrolls sideways.
- Updated dependencies [bc663b5]
- Updated dependencies [6b845ba]
- Updated dependencies [f14c937]
- Updated dependencies [4581cf3]
- Updated dependencies [9cc9a0e]
- Updated dependencies [7b94985]
- Updated dependencies [d1a20cb]
- Updated dependencies [60a2a67]
- Updated dependencies [af426e2]
- Updated dependencies [bb13f3d]
- Updated dependencies [d8900b2]
- Updated dependencies [2f6d342]
- Updated dependencies [45c116b]
- Updated dependencies [bd3d4e0]
- Updated dependencies [4c2d5f3]
- Updated dependencies [4fe0418]
- Updated dependencies [4180b29]
- Updated dependencies [b7a5d96]
- Updated dependencies [c2992e9]
- Updated dependencies [2bd7e8c]
- Updated dependencies [19c6c80]
- Updated dependencies [7a0e9c2]
- Updated dependencies [4045843]
- Updated dependencies [94c52e1]
- Updated dependencies [3da6cc4]
- Updated dependencies [dbf537a]
- Updated dependencies [2003a26]
- Updated dependencies [e58c9ec]
- Updated dependencies [8c90229]
- Updated dependencies [376616e]
- Updated dependencies [4d4dc7e]
- Updated dependencies [fbf4401]
- Updated dependencies [437f33c]
- Updated dependencies [2d957d1]
- Updated dependencies [39ad544]
- Updated dependencies [2b05801]
- Updated dependencies [244d9f1]
- Updated dependencies [ae5b391]
- Updated dependencies [6a18398]
- Updated dependencies [dba5316]
- Updated dependencies [8499de4]
- Updated dependencies [c86ed93]
- Updated dependencies [895682a]
- Updated dependencies [0adbc91]
- Updated dependencies [86425b6]
- Updated dependencies [63dae0a]
- Updated dependencies [4a296f6]
- Updated dependencies [4717294]
  - @some-useful-agents/core@0.31.0

## 0.30.0

### Minor Changes

- 2b55f7b: Agents that compose: sua calls or builds a helper before it rewrites an agent.
  
  See [docs/agents-as-tools.md](https://github.com/gregmeyer/some-useful-agents/blob/main/docs/agents-as-tools.md) and ADR-0051.
  
  - A fix from sua can call one of your agents instead of rewriting the agent it fixes, or build a helper agent and wire it in, on one card.
  - An agent's page says which agents it calls and which call it, at the top.
  - Agents that call other agents stop cleanly on a loop or a too-deep chain.
  - A fix sua makes from a notebook becomes a copy, so it doesn't change an agent other notebooks use.
- 2b55f7b: Brands: keep several, let sua propose one, and change the heading font.
  
  See [docs/brand.md](https://github.com/gregmeyer/some-useful-agents/blob/main/docs/brand.md).
  
  - Keep several brands under Your brands and switch between them. A brand you use is kept there.
  - **Update my brand:** sua proposes a brand from your website or a few words, with contrast checks.
  - Headings, titles and labels follow a brand's own heading font.
- 2b55f7b: Conversations everywhere: one conversation model, and a sua panel beside every page.
  
  Agent chat and the inbox now share one store and one thread view, shown in a sua panel you can open next to any page. sua knows which page you asked from, so "this dashboard" means the one you're on. See [docs/conversations.md](https://github.com/gregmeyer/some-useful-agents/blob/main/docs/conversations.md).
  
  - **Ask sua to fix or change an agent:** sua asks what's wrong first, keeps one conversation per problem, and shows the fix on a card (with its diff) that you approve before it applies. Settings changes work the same way.
  - **An agent's Settings tab:** sections in plain words, with one Save.
  - **A calmer drawer and thread:** one field to search or ask, grouped threads, suggestion pills, a ⋯ menu with Copy link, and agent widgets inline. Filter, star and act on many threads at once.
  - **Archive agents and dashboards** you aren't using; they come back with one click.
  - **Boards:** ask sua to arrange the board you're on, a searchable agent picker, and a tunable Suggest a layout.
  - sua carries on longer between your replies (12 turns, 24 actions).
- 2b55f7b: Engine and builder fixes.
  
  - One site failing no longer sinks a whole multi-site search, and sua builds multi-source agents as one step per source, plus a merge.
  - `web-search` in a node's tools turns on the provider's own live search.
  - An llm step gets the whole of a big upstream result. A claude step that runs out of turns is no longer reported as rate limited. A codex step that finished its answer isn't failed by a late exit code.
  - Replay from a node reuses the original run's inputs.
  - Agents can't be saved with a node reference the executor won't fill in. An agent rolled back to an older version can be changed again.
  - The research starter still writes a brief when one research angle fails.
  - Pictures are scaled to fit their frames instead of being cropped. Test data no longer uses real names, places or listings.
- 2b55f7b: Home, redesigned: a page of what needs you, and a shelf of your notebooks.
  
  Home is now drawn from a goal surface (ADR-0049): an item index of everything that needs you, and a versioned surface model of your goal, rules and pins. See [docs/surfaces.md](https://github.com/gregmeyer/some-useful-agents/blob/main/docs/surfaces.md).
  
  - **Today** shows only what needs you, and says why. Pin, move or hide things, turn a change into a rule, or ask sua to change Home. What changed is listed, with Undo, and Home keeps itself current. Dismissed things stay dismissed.
  - **A notebooks shelf** on Home, with each notebook shown once.
  - A one-line header, and the dashboard fits on a phone.
- 2b55f7b: Notebook facts you can trust: sources, quotes and one option per thing.
  
  - **Facts carry their source and the quote that backs them,** and say which are estimates. A notebook only keeps numbers the search actually stated, and never copies example values from its instructions.
  - **Agents can file into a notebook directly** with a `<notebook>` block, and can rule options out. A new account-research agent fills a notebook of companies from public job posts.
  - **One option per thing:** a company found by different agents stays one option, the same address (or a car's VIN, however it's written) is the same option, and **Merge with…** merges the rest. A run that names an option the notebook already has fills in that option's facts, instead of writing a new entry or a text-only "Ruled out".
  - **Each option's own page, not a search page:** results pages (including CarGurus listings) don't count as an option's link, and a web-address fact becomes a link and a source for the option's photo.
  - A notebook's searches hear what it already has and which facts are missing. Long facts get short filter labels, and a filter that would pick out only one option isn't offered.
  - A newer price beats the price in an option's title, and a link in an option's text no longer wipes its facts.
- 2b55f7b: Notebook steps: find, source, check, decide, one at a time.
  
  A notebook can lay out its work as steps, and works through them one at a time, pausing after each. sua drafts the steps from your sentence or the conversation, and adds them to a notebook that started without any. See [docs/notebooks.md](https://github.com/gregmeyer/some-useful-agents/blob/main/docs/notebooks.md).
  
  - **A Next step button** in the header. Steps set up partway through start where the work is.
  - **A source step** names the facts it looks up and counts them one by one. **A check step** (the notebook-checker agent) ticks a check only when a quote shows it.
  - **A narrow step** cuts the list without closing the notebook. When a step can't do every option, it can check or source just the top ones. When it can't go further, it stops gracefully, with Move on.
  - Done-whens that repeat the notebook's own work tick themselves. Stages moved by hand stop showing on notebooks with steps.
  - **Decide…** picks from the options still in the running (with pictures), can tick sua's picks, and marks them "✓ chosen". A decided notebook shows its final set on its page and in its CSV, and still files what its agents find.
- 2b55f7b: Notebooks: a goal you keep over time, which sua fills in for you.
  
  A notebook holds a search you keep coming back to (a car, a job, a comp set of companies), and its options are compared side by side. See [docs/notebooks.md](https://github.com/gregmeyer/some-useful-agents/blob/main/docs/notebooks.md).
  
  - **Start one from a sentence.** sua drafts it (drafts are kept until you start or discard them), suggests notebooks from your conversations, and sets up its fields, stages and facts.
  - **Its pipeline and schedule fill it in.** Runs are grouped into passes, the timeline shows every search (filterable), and you can see how a notebook was made. Runs from elsewhere can be added to it. The catalog shows which agents fill notebooks.
  - **Talk to sua about a notebook, or about one option.** It files what it finds and applies your corrections to the option.
  - **Options as widgets:** a summary of where it stands and what's left, stats, a funnel of stages, a price map (scatter with hover notes) and a shortlist you can filter by attributes. Options get photos (or a drawing that looks like the thing), price history, a "not seen lately" state, and their own page with Previous / Next.
  - **Rank by price or by fit.** Rule options out with a reason.
  - **Share it:** download the shortlist as a CSV (with each option's own page), or a self-contained brief.
  - The Notebooks page has covers, search, filters and pages. Notebooks can be archived or deleted.

### Patch Changes

- Updated dependencies [2b55f7b]
- Updated dependencies [2b55f7b]
- Updated dependencies [2b55f7b]
- Updated dependencies [2b55f7b]
- Updated dependencies [2b55f7b]
- Updated dependencies [2b55f7b]
- Updated dependencies [2b55f7b]
- Updated dependencies [2b55f7b]
  - @some-useful-agents/core@0.30.0

## 0.29.0

### Minor Changes

- 971264c: Build a board from Ask sua or MCP, and run failed tiles again.
  
  Ask sua for a board ("build me a board for my evenings: Hacker News, tomorrow's weather and a cocktail idea") and the inbox triage agent starts the build and links it. MCP clients get `build-board` and `board-build-status`: the build is queued in the shared database and the dashboard picks it up within seconds. When tiles didn't run cleanly, the board's banner offers to run them again.
- db6ead7: Boards built from a request draft the missing agents, behind one approval.
  
  When none of your agents covers part of a board request, sua now drafts an agent for it (Build from goal's drafter and critic) and saves it as a draft that doesn't run. One inbox item, also shown on the board, asks to approve them: **Approve** makes them active, adds them to the board in a "New agents" section and runs them once; **Decline** deletes the drafts.
- 653f33d: Build a board from a request: describe it, and sua picks your agents, lays it out, runs it, and tells you when it's ready.
  
  **＋ New board** asks what the board should show. A new board-builder agent picks the agents you already have that answer it, groups and sizes them; sua lays out the canvas, runs every tile once, and posts "your board is ready" to the inbox, with any tile that failed and the parts of the request no agent covers yet. The board shows progress while it builds, so you can leave and come back. Inbox items from this use a new `board` source and aren't auto-triaged.
- 970c9cf: Agents arrange boards: `board-read` and `board-place` tools, also over MCP.
  
  `board-read` returns a board as an outline of its sections, tabs, rows, grids and tiles, each with its id, plus a short brand guide; `board-place` takes the same operations as the Arrange editor (`insert`, `move`, `remove`, `wrap`, `unwrap`, `set`, `span`), checked and saved together as an undoable version (a stale version, an unknown id or an uninstalled agent changes nothing). Claude Desktop and other MCP clients get the same two tools, and the tool policy applies with the board id as the resource, so a rule can keep agents off Pulse.
- 9ef3e3e: Brand theme: one theme for the whole dashboard, every board and every tile.
  
  Settings → Appearance → Brand sets the dashboard's theme for everyone: start from a preset (Default, Warm, Minimal, Neon, Editorial Paper), then change the colours for dark and light mode, the fonts, corner radius and the tile accent colours. It's stored in `.sua/theme.json` (versioned saves, Undo, Reset), served as `/assets/theme.css`, and reaches inside every canvas tile. Tile palettes and accents are now defined once as tokens instead of in several stylesheets. The per-browser widget themes become shared presets. Agents arranging boards get a short brand guide (style through tone, palette and accent names, never colours).
- 9bcc707: Arrange canvas boards: an outline editor for sections, tabs, rows, grids and tiles.
  
  On a board's canvas page, **✎ Arrange** opens an outline of the board beside it. Add sections, headings, notes, grids, rows, tabs, cards and tiles; wrap things in sections, cards, rows or tabs (or unwrap them); move by dragging in the outline or Alt+arrows; set titles, text, grid width, palettes and how many columns and rows a tile takes; undo step by step, then save. Every change is applied by the dashboard with one set of tree operations (`applyBoardOps` in core, the same ones agents use through `board-place`), so a canvas can't be saved broken, and a stale save is refused.
- c70b773: Pulse and dashboards are canvases: each board is one A2UI surface you arrange.
  
  Pulse (`/pulse`) and every named dashboard (`/dashboards/<id>`) are now drawn as a single A2UI canvas: titled sections, responsive grids, rows, tabs and cards, with every agent's tile drawn inside by its own view. Run (or the agent's own form) runs in place and refreshes only that tile; ⚙ configures it and × hides it from Pulse. Pulse shows what you've placed first, then everything else in tabs by recent use. **✨ Suggest a layout** asks the layout planner for an arrangement that opens as unsaved changes. Layouts are stored by the dashboard (the same in every browser), versioned, and undoable; **Save as pack** exports the canvas, each section or tab becoming a pack section. The A2UI catalog gains five board-only components (`Section`, `Grid`, `Cell`, `AgentTile`, `SystemTile`) that agent views can't use. The previous layout is one switch away for this release: Settings → Appearance → Show Pulse and dashboards as boards.

### Patch Changes

- 8945a13: Docs and help pass for 0.29: boards as canvases, building a board from a request, and the brand theme.
  
  The README, the dashboard package README, the in-app help tour, the quickstart, the dashboard tour and the Build-from-goal guide describe Pulse and dashboards as canvases (Arrange, Suggest a layout), the new ＋ New board / Ask sua / MCP ways to build a board, and Settings → Appearance → Brand.
- Updated dependencies [971264c]
- Updated dependencies [db6ead7]
- Updated dependencies [653f33d]
- Updated dependencies [970c9cf]
- Updated dependencies [9ef3e3e]
- Updated dependencies [9bcc707]
- Updated dependencies [c70b773]
- Updated dependencies [8945a13]
  - @some-useful-agents/core@0.29.0

## 0.28.0

### Minor Changes

- 0739a8e: Widgets are drawn with A2UI by default.
  
  Pulse tiles, dashboards, run results and inbox widgets now draw agents' existing widgets with the A2UI renderer (the same values; sort/filter/paging, tabs and run-in-place forms work in the browser). If a widget looks wrong, Settings → Appearance → Widget renderer switches back to the previous renderer; that fallback stays for one release and is then removed. Widgets with a capture-image control keep the previous renderer; the copy control works on A2UI widgets.
- d363302: A2UI widgets inline in agent chat; clicking one sends the next message.
  
  On the agent Chat tab, a reply from an agent with a `view:` now shows its widget (drawn by the vendored A2UI renderer in sua's styling) instead of the raw text, which stays one click away. Buttons and other actions in the widget continue the conversation over the chat WebSocket: the action's `context.message` (or "▸ name") becomes your next message. `SanitizedHtml` is resolved and sanitized on the server before a view is sent. Also fixes the chat socket's CSP entry for `[::1]`, which browsers rejected.
- 6d09dd2: Interactive widgets, charts, images, media and funnels draw with A2UI.
  
  Interactive widgets become an A2UI form (the agent's inputs as text fields and choice chips, pre-filled from the last run) with a Run button that runs the agent and refreshes the tile in place. The time-series, funnel, image, text-image and media templates convert too, using two new catalog components, Sparkline and Funnel. A Button action named `run-agent` (`{agent, in_<INPUT>}`) runs an agent from any A2UI view outside chat.
- e49644f: Existing widgets are converted to A2UI views.
  
  A converter turns agents' existing Pulse templates and output widgets into A2UI views, so they draw through the same renderer as agent `view:`s, with the same values: the old slot mapping, field extraction and ai-template substitution run on the server and the view only lays them out. Threshold and accent colours carry over to metrics, and headings use the dashboard's monospace font. See "Widgets are drawn with A2UI by default" for how it's switched on.
- 9481803: A2UI views show on the run page, Pulse tiles, dashboards and inbox threads.
  
  An agent's `view:` now draws wherever its results appear: the run page's Result area, its Pulse tile (and named dashboards), and inbox threads under an action that ran it, as well as agent chat. A view takes the place of the `signal` template and output widget; an agent with only a `view:` gets a Pulse tile. If a generated view is invalid on a run, the run page says why and falls back to the output widget. The A2UI renderer now loads only on pages that show a view.
- 733b873: Agents can declare an A2UI view (schema and validation).
  
  New agent field `view:`: an A2UI v0.9 component list bound to each run's data (`/outputs`, `/result`, `/inputs`, `/run`, `/history`), or `from: <node>` for a view a node writes at run time. Views are validated by the A2UI message processor in strict mode against the sua catalog (the A2UI basic components plus Metric, Badge, KeyValue, Table, Link, Code, SanitizedHtml), with size limits and image-host checks; an invalid declared view is refused at save. Drawing views in the dashboard comes next. Core now depends on `@a2ui/web_core` 0.12.0.
- 6810dd0: Widget controls work in the browser with A2UI; every example widget converts.
  
  Dashboard widgets' sort, filter and paginate controls work on the table in the browser (no page reload), view-switch becomes tabs, field-toggle becomes a collapsible section, and preview fields become a link to the file. The sua catalog's Table gains sortColumns/defaultSort, filterColumns/filterPlaceholder and pageSize; there's a new Disclosure component, and Link accepts dashboard paths. All 26 example Pulse templates and 22 output widgets convert. Long text in a Metric reads as text instead of a giant number.
- f7ddbce: Read Agent Behavior specs — the open standard for writing down expected agent conduct.
  
  sua now discovers, validates, and displays `.agents/behaviors/*/BEHAVIOR.md` files following the [Agent Behavior](https://www.agentbehavior.dev/) standard from Braintrust and Basis. A behavior spec records recurring conduct — how an agent gathers context, decides, acts, and recovers — as a written standard you can review traces against.
  
  New `sua behaviors list | validate | show`, and a `/behaviors` page in the dashboard grouped by scope. `validate` exits non-zero on any invalid spec, so it works as a CI gate.
  
  Specs are found in three scopes: your project, your home directory, and an optional configured org directory, resolved project-first. Two specs of our own ship under `.agents/behaviors/` as working examples.
  
  This is a reader: sua displays and validates these, and does not grade runs against them or feed them to a model on its own. Conformance is checked against the reference implementation — both validators agree on the same trees, including which ones they reject.
  
  Note the leading dot: `.agents/` is the shared standard directory and is unrelated to this project's own `agents/` folder. Putting specs in the undotted path produces a diagnostic naming both, rather than an empty list.
- f4dd68e: Talk to an agent and follow up: conversations.
  
  Any agent with a text input can hold a conversation. Each message is a run, and the agent's llm and goal nodes see the conversation so far (the most recent 8 KB). Use the new Chat tab on the agent page, `sua agent chat <agent>` (interactive, or `-m` / `--session` / `--list`), or MCP `run-agent` with `message` and `sessionId`. A new optional `chat: { input: NAME }` field picks which input the message fills. Works on every provider and on Temporal workers. See docs/conversations.md.
- 0bb22f7: Agents can remember things between runs (`memory: true`).
  
  An agent with `memory:` on starts each run with its pinned notes plus the ones most relevant to the run's inputs, and its llm and goal nodes get `memory-save`, `memory-search` and `memory-forget` tools, scoped to that agent. Declared secret values are redacted before a note is saved. See and edit what an agent remembers on its Overview page (Memory section) or with `sua memory list|search|pin|forget`. Works on Temporal workers too. See docs/memory.md.
- 441804a: `sua agent run` and `sua agent list` now reach v2 DAG agents.
  
  `sua agent run <id>` reported "not found" for any v2 agent — even one that
  `sua workflow run <id>` executed happily — because the `agent` verbs went
  through `loadAgents`, the V1 loader, which silently skips every v2 file. The
  failure then pointed at `sua agent list`, which for the same reason could never
  list the agent you were looking for.
  
  `agent run` now falls through to the v2 store and executes on the same path as
  `workflow run`, and `agent list` shows v1 and v2 together with a `Model` column.
  `sua workflow` is unchanged and keeps the verbs that have no `agent` equivalent
  (import, export, replay, logs, show). Both verbs now share one execution path
  instead of two copies of the store wiring. See ADR-0032.
  
  Also: `-i` now works as the short form of `--input` on both verbs. The docs had
  been showing `-i NAME=value` for a while, but only `--input` was ever wired up.
- 1c26892: Agents as tools: a model can call other agents. Put `agent:<id>` in a step's `tools:`.
  
  The model sees each agent as a tool, described by its description, entry conditions and sample questions, with its declared inputs as parameters. A call runs the agent as a sub-run of the calling run and returns its result. It works on every provider that can call tools (claude via sua's tool endpoint, OpenAI-compatible models) and on a Temporal worker. The same tool policies apply (rules can match `agent:*`), and each call appears in the step's tool-call list.
  
  The limits: no cycles (an agent already in the call chain can't be called again), at most 3 levels deep, only `active` agents, and only agents on the caller's `allowedSubAgents` list when it declares one. Cancelling a run cancels its sub-runs. The run page now lists a run's sub-runs, and each sub-run shows "Called by" with a link back. See docs/agents-as-tools.md.
- 95adb5e: Make it visible that agents can run other agents.
  
  sua has composed agents since `agent-invoke` shipped, and people are using it: on a 120-agent
  install, seven agents call others, one orchestrates three of them, and one picks its callee at run
  time from an input. sua's own Build-from-goal is a multi-agent system — `goal-surveyor`, then one
  `agent-drafter` per fragment in parallel each behind a critic, then `dashboard-designer`.
  
  None of that was visible. Every surface described composition as a *node type*: `agent-invoke` is
  entry four of seven in the flow-control reference, and the only agent-to-agent affordance anywhere
  in the UI was a "used by N" badge on the list. You had to already know the capability existed to
  find it.
  
  **Agent detail gains an "Agent calls" section** — what this agent invokes and what invokes it, each
  linked, with the node doing the calling. A target chosen at run time is shown as "chosen at run
  time" instead of a dead link to a template string; one pointing at an agent that no longer exists is
  badged `missing`. Agents that neither call nor are called get no section, so the page doesn't assert
  a capability it isn't using.
  
  **The agents list gains a "calls N" badge** (the outbound half of "used by N") and a **Calls other
  agents (N)** chip that narrows to exactly those agents. The count is scoped to the current tab and
  search so the number predicts what clicking it returns.
  
  **Adding a node offers "Call another agent."** The quick-start patterns are where someone is shown
  what nodes are *for*, and composition was missing from them — reachable only by scrolling the tool
  dropdown far enough to notice agents were listed in it. The pattern is hidden when there is nobody
  to call, so a fresh install is never shown a dead button.
  
  Under the hood this adds `lib/agent-graph.ts`, which builds the whole call graph in one pass. The
  list previously called `getAgentInvokers` once per agent, and each of those rescanned every agent —
  about 14,000 node visits per page load on a 120-agent store, to render some badges. The new helper
  also answers the outbound direction, which the store method could not.
- 3c62008: Agents can stop and ask you something: the `ask` node.
  
  A new `type: ask` node (`question`, optional `choices`, `timeoutHours`) pauses the run in a new `waiting` status, holding no process, and puts the question in the inbox with the choices as buttons. Answering resumes the run from that node, on its usual backend (including Temporal), with your answer as the node's result and `choice` for branching with `onlyIf`. Unanswered questions expire (default 72 hours); cancelling a waiting run withdraws its question. The run page shows a waiting banner; chat turns and MCP `run-agent` report waiting instead of failing. See docs/ask-a-person.md.
- a233aee: llm and goal nodes can ask you mid-step: the `ask-human` tool.
  
  List `ask-human` in a node's `tools:` and the model can ask a question (with optional choices) when it needs a decision or a fact only you have. The question goes to the inbox like an `ask` node's, the step stops at once without falling back to another provider, and the run waits. When you answer, the step starts again with the earlier questions and answers in front of the model. Up to 3 questions per step. Works on Temporal workers too. See docs/ask-a-person.md.
- 9192398: Make an agent's sample questions clickable.
  
  `sampleQuestions`, `entryConditions`, and `nonEntryConditions` have been in the schema and read by every router for a while, but they rendered in zero views — so the one person who most needs them, someone deciding whether this is the right agent, could never see them.
  
  An agent's detail page now shows a "What you can ask" panel: every sample question as a chip, plus a "Use when / Not for" block built from the entry conditions. Each agent card carries one chip, and a search that finds nothing offers your own query back as a chip.
  
  Clicking a chip drops the question into the `sua ›` bar, focused and editable. It never submits for you — you see exactly what you are about to send first.
- a839e37: Backfill routing metadata across the shipped example agents so search and triage find the right one.
  
  Every non-exempt agent under `agents/examples/` now declares `tags`, `entryConditions`, `nonEntryConditions`, and `sampleQuestions`. Previously 8 of 43 had any routing metadata and none had `tags` — which meant the relevance ranker (used by the `/agents` search box, inbox triage, the build-from-goal surveyor, and the MCP `list-agents` payload) had almost nothing to match a newcomer's request against.
  
  Measured against a labeled set of newcomer phrasings run over the real shipped catalog, top-1 accuracy went from 15/27 to 27/27, and the triage reuse hint now fires on 22 of 27 requests instead of 6 — with no wrong hints and no spurious hints on deliberately ambiguous queries.
  
  Two gaps that let the coverage rot are closed as well. The routing eval was entirely synthetic, so it scored perfectly on invented agents while the real catalog went unmeasured; there is now a real-catalog eval alongside it. And CI's "validate all agent YAML files" step called the v1 loader, which silently skips every v2 agent, so it had been reporting `0 agent(s) validated successfully` in green — it now parses the v2 files and fails if it ever validates nothing. A new coverage gate keeps the metadata from thinning out again, and `docs/agents.md` documents `tags` and how the fields are scored.
- 1c3e42d: Let an agent be steered by the behaviors it declares.
  
  An agent can now list `behaviors: [declare-blind-spots]` in its YAML. Each named spec's body is prepended to every `llm-prompt` node as conduct guidance, framed so the model reads it as standards for how to work rather than as the task itself.
  
  Opt-in only: discovering a behavior never steers anything, and only specs in this project's `.agents/behaviors/` can condition a run. One in your home directory or an org registry stays readable but cannot gain authority over your agents by being present.
  
  Failures are loud. A name that does not exist, resolves outside project scope, or exceeds the injection budget fails the run before any node executes rather than quietly running unconditioned — output that silently lacked its standards is not detectable afterwards.
  
  Template syntax inside a behavior body is never expanded, so a `{{inputs.API_KEY}}` written into a spec stays literal instead of interpolating a secret. Runs record which behaviors conditioned them, so a trace can be audited against the names you wrote.
- 7387577: Build from goal shows each draft's shape and why, lets you switch it, and lets you try it before keeping it.
  
  Each drafted agent on the review now leads with a diagram of its steps, a plain label (a goal node that works it out itself, or a fixed flow), the tools it uses, and one sentence from the drafter on why it chose that shape (new optional `shape_reason` on drafts). "Make it a goal agent" / "Make it a fixed flow" re-drafts that agent in the other shape. "Try it" runs the draft without saving it (asking for required inputs first) and shows the result with a link to the full trace; trial runs are recorded with `triggeredBy: trial`, never raise inbox items, and stop after 2 minutes (goal agents: their time budget). The Done summary links to each new agent's first run.
- 7b0b718: Ship the example agents in the published package.
  
  `agents/examples/` lives at the repo root and was never part of any npm tarball, but six features read it off the process cwd to auto-import the agent they need. On an npm install every one of those reads failed: Build from goal returned "Goal surveyor agent not found" for every goal, the Pulse and dashboard layout planners silently declined to run, inbox triage fell back to an empty prompt, and all three built-in packs failed to register because their agent refs pointed out of the package. `sua examples install` offered six hand-maintained fallback agents rather than the 40+ the docs promise, and none of the missing ones were among them.
  
  The examples are now copied into the core package at build time and resolved through a shared loader that prefers the repo copy and falls back to the bundled one, so a repo checkout behaves exactly as before. A fresh npm install now installs 43 example agents instead of 6, registers all three built-in packs, and can build an agent from a goal.
- 9bdd1f8: Agent chat streams live over a WebSocket.
  
  The Chat tab now sends messages over a WebSocket (`/ws`) and shows the reply as it's produced: Claude's text streams in as it's written, tool calls appear as they happen, and the finished reply then renders as stored. Reconnects pick up missed events; without a socket the old form-and-reload path still works. The socket uses the dashboard session, the Host allowlist and a required allowed Origin. Claude now runs with `--include-partial-messages` (new `output_delta` progress, delivered live but not stored).
- 0330197: Claude can now call every sua tool a node declares.
  
  A node's `tools:` used to work fully only on OpenAI-compatible providers. On claude, only `web-fetch` and `web-scrape` worked, mapped to claude's own WebFetch, and any other tool made the fallback chain skip claude. So an agent's abilities depended on which provider answered. sua now serves the node's tools to claude through a short-lived local MCP endpoint for each attempt. It is bound to 127.0.0.1 with a random bearer token, and its config lives in a temp file readable only by you. claude loads it with `--strict-mcp-config`, so your own claude MCP servers stay out of agent runs. Builtin, integration and imported MCP tools all work, through the same executor, allowlist, policy check and tool-call trace as the HTTP path. Codex and Apple Foundation Models are still skipped for nodes with tools. See ADR-0036.
  
  Also: claude's "Not logged in · Please run /login" is now classified as `auth_required` (falls back) instead of an unknown error that stopped the chain.
- d274c1a: Codex can call sua tools, so goal nodes and nodes with `tools:` run on Codex.
  
  sua serves a node's tools to codex through the same per-attempt MCP endpoint claude uses, passed as `codex exec -c` config with the token in an environment variable, the tools pre-approved, and your own codex MCP servers switched off for the run. Codex is no longer skipped for nodes that declare tools. See docs/llm-providers.md and ADR-0044.
- a1c9da0: Run a local model server as a `sua daemon` service.
  
  A new `model` service runs the command in `daemon.model` (`command`, `args`, optional `healthUrl`) as a detached daemon process, so a local provider such as llama-server behind a custom OpenAI-compatible endpoint starts, stops, restarts and logs alongside the scheduler and dashboard. Add `model` to `daemon.services` to start it with `sua daemon start`. `sua daemon status` probes `healthUrl` and reports healthy, loading model (llama-server's 503 while it loads or downloads), or not answering yet. A missing binary or missing config is reported instead of crashing the CLI.
  
  Settings → LLM gets a Local model server card showing whether the server is running and ready, with Start / Stop buttons.
- a4bb7ff: The dashboard's landing page now orients a newcomer.
  
  For any real install, `/` rendered only the inbox feed — no explanation of what
  sua is, and no route to the starter agents or the tutorial anywhere in the body.
  On a quiet day the whole page was one dim line. The zero-agent state does orient
  the reader, but it cannot render on a normal install because `sua init` installs
  around forty agents, so in practice nobody saw it: the shortest real path to
  `/start` was `/` → Help → scroll → card.
  
  `/` now opens with a dismissible line saying where agents run and what the page
  is for, a link to the fuller "What is sua?" explanation on `/help`, and buttons
  for **Start here** and the **Tutorial**. It disappears for good once dismissed.
  
  Also in this pass:
  
  - The starter page called itself four different things — "Quick start" in its
    header, "Start here" in the tab, the title and the pack. It is "Start here".
  - `/connect-model` no longer highlights Settings in the nav; it is a first-run
    setup screen that is not in the nav, so nothing lights up.
  - `/start` now distinguishes "the starter pack is not installed" from "the three
    starter agents are missing", and leads with the dashboard route to fixing
    either rather than a CLI command.
  - `pageIntro` accepts optional next-step buttons, and only opens a new tab for
    genuinely off-site links.
- 09bbee7: Build-from-goal drafts goal agents for open-ended asks, and a fourth starter shows the pattern.
  
  When a request is open-ended (find, compare, research, figure out), the drafter now writes one `goal` step with tools and a budget instead of guessing a chain of fetch-and-summarise steps. It can list existing agents as tools (`agent:<id>`). The design rules and patterns that the drafter and surveyor read explain when to use a goal step and when to use a flow. The build critic checks that every `agent:<id>` tool names a real agent (and not the agent itself). The smoke check flags a model-callable tool id that isn't in the tool catalog.
  
  New starter **Work something out** (`starter-goal`): a one-step goal agent that answers a specific question from pages it chooses to read. It's on `/start` as the fourth pattern, "Work it out". The roadmap's outcome-driven-flows planner is marked superseded by goal agents.
- 38ce913: Add and edit goal nodes in the dashboard, with a real tools picker.
  
  The Add node page has **Work toward a goal**: a goal box, a searchable checklist of the tools and agents the model may use (with tool-policy blocks shown per row), a budget, and an optional provider/model. Goal nodes open in the same form to edit instead of sending you to YAML. `llm-prompt` nodes get the same tools picker in place of the comma list. Goal nodes show as teal hexagons in the diagram, `agent:<id>` tools appear under Agent calls, and a one-node goal agent's Overview leads with its goal. Agent capabilities now count the tools a node's model may call.
- 236ee80: New `type: goal` step: give the model a goal, tools, and a budget, and it works until it can answer.
  
  A goal step (`goal`, `tools`, `budget: { maxTurns, timeoutSec }`) lets the model loop: decide, call a tool, read the result, and repeat until it finishes with its answer inside `<final>…</final>`. When the agent declares `outputs:`, the model returns those fields as JSON, so templates and widgets work. Running out of turns or time without a final answer fails the step as "Ran out of budget" (`budget_exhausted`), with the limit it hit, instead of passing a half-answer on. A goal step runs on any provider that can call tools (claude, OpenAI-compatible models), with the same tools, tool-call trace, and policy checks as any other step. It also composes with ordinary flows. See docs/goal-agents.md and ADR-0037.
  
  Also fixes agent-level `timeoutSec` and `runOn`, which validated but were dropped when an agent was loaded from YAML or saved. The wall-clock cap never applied, and `runOn: temporal` was ignored. The dashboard's step editor now sends goal steps to the YAML editor instead of rewriting them as shell steps.
- 7ce2bcd: Rewire a multi-node agent on the DAG canvas instead of through checkboxes.
  
  Changing how nodes connect meant opening each node's edit form, ticking `dependsOn` boxes, and
  holding the shape of the graph in your head — with every node you touched producing its own new
  version. The agent-detail DAG now has an **Edit wiring** mode: drag one node onto another to make
  the second depend on the first (or click source then target, which also works by keyboard and on
  touch), and click an edge to remove it. **Save wiring** commits the whole rearrangement as a
  single new version.
  
  Nothing else about the canvas changes, and run detail's DAG stays strictly read-only — it is a
  record of what happened, not something to edit.
  
  Rewiring is the one edit that can introduce a dependency cycle, so cycles are refused with the
  path that closes the loop. Cutting an edge whose downstream still reads `{{upstream.x.result}}`
  or `$UPSTREAM_X_RESULT` is refused too — both would leave the node reading something that is no
  longer connected. Cutting one that an `onlyIf` predicate still names saves with a warning
  instead: unlike the other two it does not crash, it silently changes which branch runs, and
  nothing else in the codebase checks it.
  
  Two things this turned up along the way. `createNewVersion` does not run schema validation, so
  the wiring editor validates before saving rather than assuming the store will catch a bad graph.
  And it validates the *difference*: an agent that already fails the schema for an unrelated reason
  (a stale enum input, say) can still have its wiring edited, instead of trapping the user behind an
  error they did not cause and cannot fix from that screen. Cycle detection runs independently of
  the schema for the same reason — the schema's own check lives in a `superRefine`, which is skipped
  entirely when the base parse fails, so an already-invalid agent would otherwise get no cycle check
  at all.
  
  Saving also preserves the existing order of dependencies it did not change. The canvas reports them
  sorted, so writing that straight through would reorder an untouched `dependsOn` list and show up as
  a diff in anyone's agent YAML for nothing.
- a88456b: The dashboard session no longer expires out from under you, and expiry is recoverable.
  
  The session was an absolute 8 hours from sign-in with no renewal, so anyone using
  the dashboard daily was signed out roughly once a day no matter how active they
  were. Getting back in required the one-time `/auth#token=…` URL that
  `sua dashboard start` prints only at boot — with the daemon still running, that
  line never comes again, which left non-technical operators unable to sign in
  without someone at a terminal.
  
  - The window is now **idle** time, renewed on each page load, defaulting to 30
    days. Set `SUA_DASHBOARD_SESSION_HOURS=8` for the previous posture.
  - An expired session now says it expired, instead of showing the same
    "find the URL your terminal printed" copy a first-time visitor gets.
  - An already-open tab shows a "You have been signed out" banner instead of
    silently going dead — previously every in-page fetch and the inbox SSE stream
    just failed with an unhandled 401 and nothing on screen changed.
  - New `sua dashboard signin-url` reprints a sign-in link for an already-running
    dashboard.
  
  This relaxes a control listed in `docs/SECURITY.md`; the reasoning, and the
  same-origin re-auth endpoint that was rejected, are recorded in ADR-0033.
- 35fd179: Start an agent from another service: inbound webhooks.
  
  Turn on an agent's webhook (Config tab, or `sua agent webhook <agent> --on`) and anything that can POST (GitHub, Stripe, Zapier, a script) can run it at `/hooks/<agent>` with the agent's secret. JSON fields fill inputs of the same name; a new `webhook:` block maps payload paths, headers and query params to inputs, filters deliveries with `when:`, and can verify GitHub signatures. Only this path works through a tunnel; the rest of the dashboard stays local. Runs show as triggered by `webhook`. See docs/webhooks.md.
- dc7c3d2: Inbox threads run over the chat WebSocket.
  
  Replies you post in an inbox thread now go over the dashboard's WebSocket, and the triage agent's answer, action cards and status changes arrive on it, the same connection agent chat uses. The thread's server-sent-events stream and plain posts remain as the fallback when there's no socket.
- d247858: Say it in plain words: a language sweep across the dashboard, plus written voice guidance.
  
  The dashboard described itself to newcomers in terms borrowed from its own source. The New agent
  form opened with "Create a single-node v2 DAG agent"; Pulse called itself an "information
  radiator"; Build from goal offered "Use system default (waterfall from /settings/llm)"; the Nodes
  page led with "Every first-class node type sua's executor knows". The inbox referred to "the
  triage agent" without ever saying what that was, and agents in the older file format were labelled
  "legacy v1" with a CLI command as their only remedy. All of it now says what the thing does.
  
  In-product help had also drifted away from what shipped. Four notes promised features "in v0.15"
  at version 0.27 — two of those features had since shipped (replay from a node, secrets management in
  Settings), so help was pointing away from working UI; the other two had not, and now say so
  instead of naming a version. Help taught `sua workflow run` throughout and never mentioned
  `sua agent run`, contradicting ADR-0032. The tutorial numbered two different steps "Step 5" and
  had no Step 7, and its secrets step taught a terminal command on a page that promises no terminal
  is required.
  
  Agents, Pulse, Runs and Settings now introduce themselves. Each rendered a bare title, while Nodes,
  Packs, Behaviors, Scheduled and Help all carried a one-line description — so the four most-visited
  pages were the four that said least about what they were for. Pulse is the notable one: it had been
  using a *dismissible* tip to explain what Pulse is, so the explanation vanished permanently the
  first time anyone closed it. That line is now a permanent part of the header, and the dismissible
  tip keeps only the how-to-arrange-it advice worth dismissing once learned.
  
  DESIGN.md gains a **Voice and Vocabulary** section — a table of the word to use for each concept,
  a list of terms that must never reach a user, and the rule that copy never promises a version
  number. Colour, type and spacing were already governed; words were not, which is why jargon grew
  back after previous sweeps.
- b365523: See what every run costs.
  
  Each LLM call now records its tokens and cost in USD at list price, across every provider attempt: claude's reported cost, codex and OpenAI-compatible endpoints estimated from prices you set in Settings → LLM → Pricing (local endpoints are free). Run pages show the run's cost (including agents it called) and a cost per node; runs lists get a Cost column; the agent overview shows 7-day spend; the new Settings → Usage tab and `sua usage` break spend down by agent and by provider. See docs/cost.md.
- cd18a86: Stop three silent failures: tool-less "successes", unnamed providers, and a dead scheduler nobody hears about.
  
  A node's declared `tools:` are now honoured on every provider or the provider is skipped. Claude gets `web-fetch` / `web-scrape` as its own `WebFetch` (previously it was granted nothing, so the `starter-watch`, `starter-research` and `starter-draft` fetch steps "completed" with "permission has not been granted"); codex and Apple Foundation Models are skipped with a new fallback-worthy `tool_unavailable` category, and a node whose whole chain is skipped fails saying what to enable. A tool call claude refuses mid-run now shows as a warning on the node. Apple Foundation Models' inline "unavailable" status now actually falls through the waterfall (it was checked against the extracted text, not the raw JSON, so it returned an empty success).
  
  The run page names the provider on every llm node, not only when a fallback fired.
  
  A new `system-health` inbox source gets its first producer: when the scheduler crashes (stale heartbeat, dead pid, agents scheduled) the inbox opens one high-priority thread naming the agents that aren't firing and how to restart it, and resolves it once the scheduler is back.
- a60c691: Check generated agents against the live tool catalog again.
  
  Build-from-goal drafts an agent and hands it to you. Since #326 moved `/build` onto the orchestrator, the only thing standing between a drafted agent and your catalog was the structural critic, which works off the plan's own fields. An agent whose shell node calls a tool that does not exist, or whose signal mapping names an output the agent never declares, critiques perfectly clean and then fails the first time it runs. The smoke pass that caught exactly those cases was left behind on the old planner path.
  
  It runs again, per fragment, on the same retry budget as a critic failure — so one bad draft retries itself instead of reaching you or taking the whole build down with it.
  
  The result is also visible now. `recordSmoke` had been writing two columns that nothing mapped onto the telemetry row and no page read, so `/metrics/planner` gained "Agents checked" and "Rejected by the check". The first counts builds whose agents were never checked at all; if it stops falling, the gate has stopped running again.
- 2f38e93: Edit the tool policy in Settings → Policies.
  
  Add, edit, reorder and delete rules, set the default action, or edit the whole file as JSON, with one-step Undo. Saves are validated first (the editor never writes a file that would block every tool call), refused if the file changed since you opened the page, and apply on the next tool call. An invalid file can now be fixed from the dashboard. Core gains `savePolicyDocument`, `savePolicyText`, `restorePolicyBackup` and `policyFileVersion`.
- 0b31a2f: The Pulse board is grouped and ordered by how recently you used each agent.
  
  The board rendered every tile into one flat grid in `listAgents()` order, which
  is effectively arbitrary. On a real install that meant 31 tiles where an agent
  you had never run sat at identical visual weight, in no particular place, next
  to one you ran sixteen minutes ago — the ordering carried no information at all.
  
  Tiles are now grouped into **Health** (system metrics), **Recent** (ran within
  seven days, newest first), **Idle** (ran longer ago), and **Never run**. Empty
  groups are omitted. Since Pulse is a run console, the useful sort is what you
  used last; never-run tiles are collected rather than scattered, because on a
  board where every tile is runnable they are one click from being useful.
  
  The board also explains itself when it has no tiles. Previously it rendered an
  empty grid with no indication of why the page was blank or what would populate
  it; there is now a real empty state, with a distinct message for the case where
  every tile is merely hidden.
  
  **One-time layout reset.** The client re-renders the grid from `localStorage`, so
  a stored layout would silently defeat the new grouping for anyone who had loaded
  Pulse before. The board now publishes a layout version and the client reseeds
  once when it changes. Tile palettes, sizes and collapsed state are stored under
  separate keys and are unaffected; only manual tile *arrangement* resets.
- 56a5ff1: Every Pulse tile can now be run from the board.
  
  Pulse is used as a run console — on a real install 83% of all runs came from a
  dashboard click, against 15% from the scheduler — but only tiles backed by an
  `outputWidget` had a run control, because only those embed the widget's replay
  button. Every `metric` / `status` / `text-headline` / `table` tile was a
  read-only rectangle, and a tile whose agent had never run was a dead one showing
  "No data yet" with nothing to do about it. On a 31-tile board, 8 were runnable.
  
  Each tile now carries a **Run** button in its footer that re-runs the agent and
  refreshes the tile in place. Tiles whose body already offers a run control keep
  theirs, so nothing is doubled up; system metric tiles get none. An agent with a
  required input and no default shows **Run…** linking to the agent page, rather
  than a one-click button guaranteed to fail.
  
  This reuses the existing in-place run path end to end — same
  `form.wc-group--replay` markup, same `widget-replay.js.ts` handler, same
  `/agents/:id/widget-run` → poll → `/pulse/tile/:id` swap — so it adds no client
  JavaScript, and keeps working without JS by POSTing to `/agents/:id/run`.
- be0172f: `/agents` search now ranks by relevance instead of substring matching.
  
  Searching "watch a website for changes" used to return nothing, because the box
  only matched substrings of id, name and description. Inbox triage has always
  ranked agents properly — scoring `tags`, `entryConditions` and `sampleQuestions`
  alongside id/name — so the search box now uses that same ranker, lifted into
  `@some-useful-agents/core` as `agent-relevance.ts`.
  
  Relevance widens and reorders; it never removes. Everything the substring match
  found still matches. Best-match ordering is implicit while searching and any
  explicit sort overrides it.
  
  Also in this change:
  
  - A search that matches nothing no longer hides the search box, so the query
    stays editable. It says which tab the matches are in instead ("2 in Examples")
    and points at the `sua ›` bar.
  - The query echoes back as typed rather than lowercased.
  - `Sort: name` sorts by name; it sorted by id.
  - Legacy v1 agents now respect the search box instead of always listing.
- dadcc8f: See a goal node's budget on the run page, and nested sub-runs as a tree.
  
  Goal and llm nodes show turns, tool calls and time used against their budget (e.g. "turn 6 of 15 · 4 tool calls · 2:10 of 10:00"). A node that runs out of budget says which limit it hit and links to the fix: Raise the budget (the goal form), Edit the goal, or the spend limits. Sub-runs from agents called as tools are indented as a tree. Providers now report turns as they go (OpenAI-compatible loops number them; claude events carry the message id), and codex's MCP tool calls show as progress.
- 5c5d82f: The scheduler now tells you when it is dead.
  
  On the install this was found on, the schedule daemon had been stopped for nine days behind a stale
  pidfile. Eighteen agents had cron expressions and none of them fired. Nothing a person would
  normally look at said so: `/health` knew, and `/scheduled` mentioned it in its page header, but that
  is the page you only open once you already suspect something. Home and the board said nothing, and
  `sua doctor` printed **"All checks passed"** the entire time.
  
  **Pulse gains a scheduler tile.** Red when agents are scheduled and nothing will fire them — the
  case that actually costs you runs. Amber for the merely odd: the daemon off with nothing scheduled,
  or alive but registered zero agents, which is worse than being visibly off because it reads as fine
  and never fires. It uses the existing `status` template, so there is no new tile machinery.
  
  **`sua doctor` stops certifying a broken install.** Three checks were lying:
  
  - **Scheduler** only checked that `node-cron` could be imported — true throughout the outage. It now
    reports whether the daemon is running, and fails with the command to start it when agents are
    scheduled and it is not.
  - **Scheduled agents** reported `none` while seven v2 agents were scheduled, because it used
    `loadAgents`, the v1 loader that silently skips every v2 agent (ADR-0032). It now counts both.
  - **Agent secrets** said "no agents declare secrets" for the same reason; v2 agents declare secrets
    per node. It now counts those too.
  
  That is the fifth and sixth consumer bitten by the v1-loader trap ADR-0032 documented.
  
  Also removes `views/home-widgets.ts` — 414 lines with **zero importers**, orphaned when the home
  became the cadence inbox feed. It contained a scheduler status widget with heartbeat staleness
  detection that nobody could see, which is a large part of why the outage went unnoticed. The Pulse
  tile replaces it on a surface that is actually rendered.
- 8006bea: Settings → Policies: see the tool policy in force and test whether a call would be allowed.
  
  The new tab shows the policy file, its default action and its rules in order, and warns in red when the file is invalid (which blocks every tool call). "Would this be allowed?" takes a tool, a resource and the agent's source and answers Allowed or Blocked, highlighting the rule that decided, the same answer as `sua policy check`. "Blocked by policy rule #N" in the goal node's tools picker links to it.
- 80cabaf: Spend limits: stop a run, or an agent's day, at a dollar amount.
  
  New `spendLimit: { perRunUsd, perDayUsd }` on an agent, and defaults for every agent in Settings → Usage (USD at list price). A run stops once it reaches its per-run limit — claude via `--max-budget-usd`, OpenAI-compatible models between tool-loop turns, and before each node — and an agent that has reached its daily limit has new runs refused until midnight, with one inbox item. A limit stop (`budget_exhausted`) never falls back to another provider and is never retried. The agent Overview shows the limits in force and today's spend; providers with no price are named, since their runs can't count. See docs/cost.md.
- 4bdffc8: Record every tool call a model makes, and show it on the run page.
  
  A new `tool_calls` table records every tool call a model makes during an llm-prompt node: tool, arguments, result preview, error, timing, and the provider that made it. That covers sua tools called through the OpenAI-compatible tool loop and claude's own tools (WebFetch, Bash, …), which are read back from its event stream. Before this, claude runs showed only "Using a tool...", and nothing was stored beyond 200-character previews. Records ride on the node's result, so Temporal runs are recorded the same way as local ones. Retention removes them along with their runs.
  
  The run page lists each node's calls with a `native` marker for a provider's own tools, and each call expands to its full arguments and result. This is the trace that behavior grading and outcome evidence need.
- ae5352f: Tool policies are enforced: allow/deny rules for every tool your agents call.
  
  Rules in `data/.sua/policies.json` can allow or deny a tool by id (globs work), by what it touches (URL, absolute file path, or command, glob-matched), and by the agent's source tier (`examples`, `local`, `community`). The last matching rule wins, and `defaultAction` covers everything else. sua checks the rules before every sua tool call: tool nodes, plus every tool a model calls on any provider, including the Temporal worker. A blocked tool node fails as "Blocked by tool policy" and isn't retried. A blocked model tool call returns the reason to the model and shows as an error in the run's tool-call list.
  
  A policy file that exists but is invalid now fails closed: every tool call is denied until it's fixed. Before this release nothing was enforced; the check always allowed.
  
  New `sua policy show | check <tool> [resource] | validate` lets you inspect and test rules before a run hits them. `check` exits 0 for allow and 1 for deny.
  
  Two fixes to the tool-node check. It now judges resolved inputs, so a templated `{{inputs.URL}}` can no longer slip past a URL rule. And a denial is handled as a node failure instead of escaping it. See docs/tool-policies.md.
  
  Also fixes `AgentStore.fromHandle` never setting `dataRoot`. The CLI (`sua agent run`, `workflow run`, replay) and the scheduler open their stores that way, so their runs had no data root: no per-agent state directory (`{{state}}` resolved empty), and they would have skipped the tool policy. `dataRoot` is now derived from the shared connection's database file.
- 6d80ee9: Tools is now the one home for everything an agent can call.
  
  Five nouns meant roughly "a thing an agent can call", split across two navigations: Tools and Nodes
  under Agents, and Integrations, MCP and MCP Servers as three separate Settings tabs. Two of those
  sat next to each other named "MCP" and "MCP Servers" while being opposite directions of the
  protocol — one is sua exposed *as* a tool for Claude Desktop to call, the other is servers sua
  imported tools *from*.
  
  `/tools` now has four tabs: **Built-in**, **Imported** (was "User tools"), **Servers** (moved from
  Settings → MCP Servers) and **Integrations** (moved from Settings). The old URLs
  302-redirect and preserve their query strings, so bookmarks and deep links to a specific
  integration kind keep working. `/settings/mcp` is renamed **Claude Desktop**, named for what it
  does now that its confusable neighbour has moved out.
  
  This also fixes a link that sent people in a circle. The Integrations page said "No MCP servers
  connected. Add one at Settings → MCP Servers first" — but that page cannot add a server; it tells
  you to use Tools → Import. The empty state now points at the import page directly.
  
  **Nodes becomes "Node reference" under Help**, at the same URL. It is hand-authored documentation
  about how agents are built, with nothing to create or delete, and nothing in the product linked to
  it — it was reachable only by clicking its own nav tab. Help now links to it.
  
  The runtime error for a disabled MCP server names the new location too.
  
  Recorded as ADR-0034, which sets three navigation rules the next surface can be placed by:
  direction decides the section (what sua can call vs. what can call sua), reference documentation
  does not get a nav slot, and a resource is managed beside the thing it produces. The nav had
  flip-flopped four times with no ADR at any point.

### Patch Changes

- 9e158cc: The new-agent form tidies the Id instead of rejecting it.
  
  Typing `what-do-I-wear` used to fail with "Id must be lowercase letters,
  digits, or hyphens" and make you retype it — a wall on the first field of the
  first thing a newcomer creates. Capitals, spaces and punctuation are all
  fixable, so the server now slugifies (`What Do I Wear?` -> `what-do-i-wear`)
  and only errors when there's nothing left to build an id from.
  
  When the id changes, the arrival flash says so: *Created as "what-do-i-wear".
  Run it to see what it does.*
  
  The form also fills the Id in from the Name as you type, stopping the moment
  you edit the Id yourself. The `pattern` attribute is gone from the input — it
  blocked submit client-side, so a capital letter never reached the server to be
  normalized in the first place.
- f9a083e: /agents no longer claims you have no agents while you have plenty.
  
  The page computed "empty" from the active tab's results, then treated that as
  an empty install: it showed the "No agents yet — create one" card and, worse,
  suppressed the tab strip. An operator whose agents are all `source: examples`
  landed on the default User tab, was told they had none, and lost the only route
  to the ones they had.
  
  An empty tab now says which tab the agents are actually in, with a link, and
  keeps the tab strip and filter bar on screen. The genuine "no agents anywhere"
  state is unchanged, as is the separate empty-search state.
- bd5dcac: Show behavior conditioning in the dashboard.
  
  Agent detail now has a **Held to** row listing the behaviors an agent declares, each linking to its spec. A declared behavior that cannot condition a run — missing, or found only in your home directory or an org registry — is marked **unusable**, with a note that the agent will fail to run until it resolves. Previously that only surfaced as a failed run.
  
  Run detail now has a **Conditioned by** row naming the behaviors that were in force. Runs have recorded this since conditioning shipped; nothing displayed it, so a trace could not be audited against the standards that supposedly applied.
  
  The inbox thread shows a compact `2 behaviors` chip next to a conditioned run's link, with the names on hover — so "why did it answer that way" is answerable without leaving the conversation.
  
  Also closes a silent gap in the agent-editor safety guard: it already carried `outcome:` and `successCriteria:` across a rewrite that omitted them, but not `behaviors:`. An analyzer tidying that block away would have silently un-conditioned the agent, and every later run would look completely normal.
- fdc5121: Report codex failures by their real cause, and fall back when a provider rejects its model.
  
  codex reports a failed turn as a JSON `turn.failed` event, but sua classified failures from stderr, where codex also logs unrelated noise such as an MCP server's expired token. A codex pinned to a model the account no longer supports ("The 'gpt-5.4' model is not supported when using Codex with a ChatGPT account") showed up as `auth_required`, and without the noise it would have been `other`, which stops the waterfall and fails the node. sua now reads codex's own error message, and a rejected model is a new fallback-worthy `model_unavailable` category, so the next provider answers and the node card says why codex was skipped.
- c5c39b2: Codex now works in a project folder that isn't a git repo.
  
  `codex exec` refuses to run outside a trusted git repo ("Not inside a trusted directory and --skip-git-repo-check was not specified"), so every codex attempt failed and fell back for a sua project in a plain folder. sua runs codex read-only, so it now passes `--skip-git-repo-check`.
- 9e158cc: Creating an agent now lands you on the agent, not on "add another node".
  
  `POST /agents/new` redirected to `/agents/:id/add-node?fromCreate=1` — a screen
  about chaining a *second* node, shown before you had ever run the first one.
  That put DAG composition in front of "does this thing work?", which is
  backwards for anyone new: the payoff for creating an agent is running it.
  
  It now redirects to the agent's own page, where **Run now** is, with a flash
  reading "Created. Run it to see what it does." Adding nodes stays one click
  away on the Nodes tab.
- 6b75d8c: Help catches up with what sua does now.
  
  The dashboard's Help page has a new tour (goal nodes, chat, memory, policies, spend limits, webhooks, A2UI views), CLI groups for chat, webhooks, memory, usage, policy and behaviors, and links to every user guide; Start here says four agents. `sua --help` shows the new commands and the current template syntax, `sua dashboard` is no longer described as read-only, `sua agent run` and `sua workflow` drop old jargon, and `sua agent webhook` / `sua daemon start` explain themselves. Settings and Start here copy say "node", not "step".
- fba2c2b: `npm run lint` now actually type-checks.
  
  It was `tsc --noEmit`, which checked **nothing**. This is an npm-workspaces monorepo wired with
  TypeScript project references, so the root `tsconfig.json` is `{ "files": [], "references": [...] }`
  — and a non-build `tsc` run against that visits zero files. It exited 0 on a file containing both a
  type error and an undefined identifier, in CI as well as locally, and had been doing so for as long
  as the script existed.
  
  Nothing actually slipped through, because CI runs `npm run build` first and `tsc --build` is a real
  type-check. But `lint` was a green check that meant nothing, which is worse than not having one.
  
  The fix is `tsc --build`. Checking without emitting is not available here: `tsc --build --noEmit` is
  refused outright (`TS6310: Referenced project may not disable emit`), because composite references
  have to emit declarations for downstream projects to check against. Per-package `--noEmit` runs
  produce hundreds of phantom "cannot find module" errors on a tree that has not been built.
  
  Since `lint` and `build` are now the same command, CI no longer runs both — a second invocation
  could never fail on its own, which is the same "looks like a gate, isn't one" shape being removed.
  CONTRIBUTING.md now states that `npm run build` is the type-check, and a test guards the reasoning
  so the `--noEmit` form cannot quietly come back.
- e2c010d: Fix services crashing on start after an upgrade: "duplicate column name".
  
  When `sua daemon` started several services at once on a database that needed new columns, two could race to add the same one, and the loser (seen: the dashboard) exited with "duplicate column name: recalled_memories_json". Adding a column that already exists is now treated as done.
- 6606c65: Reconnect Build-from-goal telemetry — `/metrics/planner` has been reporting on a dead dataset.
  
  Every planner row recorded since **2026-05-20** is empty: `plan_extract_status` stuck at the
  `pending` schema default, no plan time, no outcome, no commit. Not one row in 3.5 months.
  
  `/build` moved onto the orchestrator (`startBuildSession`) in #326, on exactly that date.
  `recordStart` still fires from the route, so rows kept being created — but every *later* write
  (`recordExtract`, `recordSmoke`, `incrementAttempts`) lives on the `PlannerLoopRunner` path, and the
  poll handler returns as soon as `getSession()` matches an orchestrator session, so that code is
  never reached. `recordCommit` failed differently: it is gated on
  `runStore.getRun(plannerRunId)?.startedAt`, and `plannerRunId` is now an in-memory session id
  (`build-<ts>-<rand>`) that never reaches the run store — 0 of the 12 ids recorded since May exist in
  `runs`. So commits could not be recorded either, which is why the commit rate reads as zero rather
  than low.
  
  The page looked plausible the whole time, which is why nobody noticed.
  
  Now the orchestrator stamps its own outcome as a session reaches a terminal phase — recorded once,
  in one place, guarded by the same early-return that makes the poll idempotent. `recordCommit` falls
  back to the telemetry row's own `createdAt` when there is no run record.
  
  `plan_extract_status` gains two values: **`failed`** (the build never reached a plan) and
  **`nothing-to-build`** (the goal was already covered). Neither is an extraction problem, but both are
  terminal outcomes worth measuring; the column is overloaded rather than renamed to avoid a
  migration, and the histogram picks them up without a schema change.
  
  **Historical rows are not backfilled** — the data was never captured and cannot be reconstructed.
  Anything before 2026-05-20 remains valid; the 12 rows between then and now stay `pending`, which is
  the honest record of the gap.
- b46177a: Pulse tiles honour their template's default size.
  
  `TEMPLATE_REGISTRY` declares a `defaultSize` for each of the 13 signal
  templates, and `discovery-catalog.ts` reports those sizes to the build planner
  so generated agents pick sensible tiles. The renderer never applied them: it
  read `signal.size ?? '1x1'`, so the registry's sizes were dead config and any
  `widget`, `table`, `story`, `key-value`, `comparison`, `media`, `text-image`,
  `image` or `funnel` tile whose author didn't spell out a size was squeezed into
  a 1x1 box the registry explicitly says should be larger.
  
  An explicit `signal.size` and an Improve-layout hint both still win, so this
  only affects tiles that had no size of their own.
  
  The configure modal now reports the size a tile is actually rendering at rather
  than a stale `1x1`, which previously meant opening and saving the modal on such
  a tile silently shrank it.
- 8dfa130: Stop the watchdog reaping runs that are still working.
  
  A node records the process id of the child it spawns, so a restarted dashboard can kill an orphan instead of letting it burn tokens. Nothing ever cleared that id, and a node can outlive its child — most sharply in the LLM provider waterfall, where a CLI provider spawns a child while an OpenAI-compatible provider is a plain HTTP call that spawns nothing. When the chain fell from one to the other, the row went on naming a process that had already exited.
  
  The stuck-run watchdog probes exactly that field to decide whether a run is making progress. A dead id it could not distinguish from a dead run, so it reaped nodes that were mid-request. The run would then finish moments later and write its own success over the top, leaving a completed run permanently labelled with a watchdog error — and an inbox alert saying the agent had failed when it had not.
  
  The id is now cleared the moment the child exits, so a run that has moved on to an HTTP provider is judged by the age ceiling like any other work with no child to probe.
- e145aab: `/start` copy says "node", not "step", in line with the dashboard's vocabulary.
- 1f37ca2: Temporal and scheduled runs now use the same providers and tools as a run from the dashboard.
  
  Under `provider: temporal`, the worker received only provider names. A custom provider such as a local model wasn't known on the worker, so the name fell through to claude and claude answered under the local model's name. Only builtin tools resolved, because the worker had no tool, integration or variables stores. The worker now reads custom providers and the disabled list from its own `llm-settings.json` (API keys never enter workflow history) and opens those stores from same-host paths. Both the per-node and durable whole-agent paths are covered.
  
  Scheduled runs passed no LLM settings at all, so they ignored the provider chain and used claude alone. They also had no tool store, so MCP and user tools didn't resolve. The scheduler now reads the chain at each fire, so edits in Settings → LLM apply without a restart, and it has a tool store.
  
  Any provider name that isn't a known CLI or configured custom provider now fails that provider, and the chain moves on, instead of silently running claude.
- 200ea0b: Test reliability: secrets stores accept an explicit scrypt cost for new stores.
  
  `EncryptedFileStore` takes an optional `kdfParams` (held to the same bounds as a stored payload) that applies only when it creates a store; the default stays N=2^17. Tests use the minimum, which stops the secrets suites timing out under a parallel test run. No change for real stores.
- a7259de: Inbox triage no longer replays an entire long thread into every turn.
  
  Triage and the learning extractor now see the most recent 16 KB of a thread, with a note saying how many earlier entries were left out (the original ask and the latest one are always in the prompt). Approved learnings are budgeted in bytes rather than characters. Agent conversations, memory recall and the inbox now share one budget helper (`budgetTranscript` / `takeWithinBudget` in core).
- af77268: `{{upstream.<node>.<field>}}` now reads a JSON object on the upstream node's last line, not only an all-JSON output.
  
  An llm node that reasons in a sentence and then ends with a JSON object (what the starter agents ask for) had its fields resolve to empty strings in downstream prompts, while `onlyIf` read the same fields fine. `starter-watch`'s alert was handed a blank evidence and why, so every fired watch said it "didn't capture any quoted text". Field templates now use the same last-line rule the executor uses for a node's structured outputs.
- Updated dependencies [0739a8e]
- Updated dependencies [d363302]
- Updated dependencies [6d09dd2]
- Updated dependencies [e49644f]
- Updated dependencies [9481803]
- Updated dependencies [733b873]
- Updated dependencies [6810dd0]
- Updated dependencies [f7ddbce]
- Updated dependencies [f4dd68e]
- Updated dependencies [9e158cc]
- Updated dependencies [0bb22f7]
- Updated dependencies [441804a]
- Updated dependencies [1c26892]
- Updated dependencies [f9a083e]
- Updated dependencies [95adb5e]
- Updated dependencies [3c62008]
- Updated dependencies [a233aee]
- Updated dependencies [9192398]
- Updated dependencies [a839e37]
- Updated dependencies [1c3e42d]
- Updated dependencies [bd5dcac]
- Updated dependencies [7387577]
- Updated dependencies [7b0b718]
- Updated dependencies [9bdd1f8]
- Updated dependencies [0330197]
- Updated dependencies [fdc5121]
- Updated dependencies [d274c1a]
- Updated dependencies [c5c39b2]
- Updated dependencies [9e158cc]
- Updated dependencies [a1c9da0]
- Updated dependencies [a4bb7ff]
- Updated dependencies [09bbee7]
- Updated dependencies [38ce913]
- Updated dependencies [236ee80]
- Updated dependencies [7ce2bcd]
- Updated dependencies [6b75d8c]
- Updated dependencies [a88456b]
- Updated dependencies [35fd179]
- Updated dependencies [dc7c3d2]
- Updated dependencies [d247858]
- Updated dependencies [fba2c2b]
- Updated dependencies [b365523]
- Updated dependencies [e2c010d]
- Updated dependencies [cd18a86]
- Updated dependencies [a60c691]
- Updated dependencies [6606c65]
- Updated dependencies [2f38e93]
- Updated dependencies [0b31a2f]
- Updated dependencies [56a5ff1]
- Updated dependencies [b46177a]
- Updated dependencies [be0172f]
- Updated dependencies [dadcc8f]
- Updated dependencies [5c5d82f]
- Updated dependencies [8006bea]
- Updated dependencies [80cabaf]
- Updated dependencies [8dfa130]
- Updated dependencies [e145aab]
- Updated dependencies [1f37ca2]
- Updated dependencies [200ea0b]
- Updated dependencies [4bdffc8]
- Updated dependencies [ae5352f]
- Updated dependencies [6d80ee9]
- Updated dependencies [a7259de]
- Updated dependencies [af77268]
  - @some-useful-agents/core@0.28.0

## 0.27.0

### Minor Changes

- a7b2084: Agents can declare routing metadata: entry conditions, non-entry conditions, and sample questions.
  
  New optional agent fields — `entryConditions`, `nonEntryConditions`, and
  `sampleQuestions` (each a list of strings) — let an agent describe when it should
  and shouldn't handle a request and what questions it answers. They round-trip
  through YAML and the versioned agent store like `tags`. Subsequent changes wire
  these into the routers (inbox triage, the build surveyor, and MCP `list-agents`)
  so requests reach the right agent more reliably.
- 3e8f1a0: Add a first-run "Connect a model" screen.
  
  A fresh install had no in-product way to connect an LLM. Worse, it looked
  configured when it wasn't: the settings store reports `providers: ['claude']`
  even with no settings file, and the runtime falls back to the literal `claude`
  when the chain is empty, so a machine without the CLI failed only at spawn time
  with `binary_missing`.
  
  The dashboard now probes real provider readiness (`detectLlms()` plus any
  configured custom endpoints, cached off the request path). When nothing
  resolves, `GET /` redirects to `/connect-model`, which offers a hosted API key
  and a local endpoint side by side, probes the endpoint before saving, and
  promotes the result to the front of the waterfall so the next run actually uses
  it. "Skip for now" dismisses the gate.
  
  Also fixes a provider-probe bug: `apple-foundation-models` was probed by
  spawning `claude`, so an Apple-FM-only host got the wrong answer. Probes now use
  each provider's own binary and version argv.
- 1b2487a: Daily run digest in the inbox — know at a glance whether your agents ran.
  
  Failures already open an inbox thread, but successful runs had no inbox surface,
  so a day of green runs was invisible in the review queue. SUA now posts one
  low-priority `cadence` thread each morning summarizing the previous day's runs:
  a counts header (`12 runs · 10 ok · 2 failed · 5 agents`) plus one line per
  agent — a clean one-line summary for successes, and a link to the existing
  run-failure thread for failures (never restating the error). The summary parses
  structured output (a final JSON object's `headline` / `summary` / `label:value`)
  instead of dumping raw JSON, and internal system agents (inbox-triage, …) are
  excluded so it's about your own agents. Empty days are skipped; exactly one
  thread per day (restart-safe, catches up the previous day after downtime). It's the first real `cadence` producer, runs in-process in the
  dashboard, and is default-on (`SUA_DAILY_DIGEST=0` to opt out).
  
  Also adds optional `since` / `until` (ISO `startedAt` bounds) to
  `RunStore.queryRuns` for correct time-window queries.
- f06f423: Error-reference catalog + auto-attached troubleshooting + `error-troubleshooter` agent.
  
  Every run failure now comes with actionable help. A new error-reference catalog
  in core (`ERROR_CATALOG`) maps every failure category and common shell exit code
  to what it means, its likely causes, and concrete troubleshooting steps — the
  single source of truth for two surfaces:
  
  - **Auto-attach**: when a run fails, its inbox thread now includes a
    "What this means / Likely causes / Try:" section, looked up by the failed
    node's category + exit code (the exit code wins when catalogued). Deterministic,
    no LLM, no setup.
  - **`error-troubleshooter` agent**: a new bundled example agent (inbox-runnable)
    that answers "what does exit 127 mean?" on demand, reading the catalog via a
    read-only SQLite tool. Its `error-reference` SQLite integration is
    auto-provisioned on dashboard boot and `sua examples install` / `sua init`
    (generated from the catalog), so the agent works out of the box.
- f06f423: Humanize node-run failures — no more bare `exit_nonzero`.
  
  When a node in an agent run exited non-zero, the failure surfaced as jargon: a
  run-level `Failed at node "X" (exit_nonzero)` string echoed verbatim in the
  dashboard error banner, the inbox run-failure thread, and the CLI (`sua run`,
  `sua status`). The exit code, its meaning, and the stderr all existed but were
  never combined into one readable sentence.
  
  A new shared explainer in core (`explainNodeFailure`) now turns a node failure
  into one plain line — e.g. `Node "fetch" exited with code 127 (command not
  found): curl: command not found` — combining the failing node, the exit code and
  its common meaning, and the last line of stderr. The run-level error is built
  from it at the source, so every surface (dashboard banner, inbox thread, and
  CLI) reads the same clear explanation. The machine-readable `errorCategory` field
  is unchanged, so retry policies and dashboard badges behave exactly as before.
  The failure-category label map also gains the previously-missing `abandoned` and
  `policy_denied` entries.
- 3a734d7: Inbox triage prefers reusing an existing agent over recommending a new one.
  
  Triage no longer jumps to "build a new agent" when one already fits. A new
  deterministic `STRONG_CANDIDATE` hint — the single installed agent that clearly
  matches the request, computed from the same relevance ranker as the catalog — is
  injected into the triage turn, and the kernel now enforces a REUSE-BEFORE-BUILD
  gate: reuse the strong candidate when present, run `agent-catalog-search` before
  ever proposing a build, and name why the closest existing agents don't fit before
  recommending a new one. Applies to any task request, not just "build me an agent"
  phrasings.
- 486d215: LLM tool-calling: local models can now call builtin tools mid-generation.
  
  Under a custom OpenAI-compatible provider (a local model like Qwen), an
  llm-prompt / claude-code node can let the model actually invoke builtin tools
  (`web-scrape`, `web-fetch`, `http-get`, …) during generation — so agents authored
  "tell the model to search the web" work instead of the model pretending. The
  OpenAI invoker now runs a function-calling loop: it sends the exposed tools as
  function schemas, executes each requested call (SSRF/size-capped by the tools,
  and routed through the tool-policy seam), feeds results back, and loops until a
  final answer or `maxTurns` (default 5).
  
  Expose tools via a new node `tools: [...]` field (builtin ids); builtin-id
  entries in `allowedTools` are also honored for back-compat. No tools listed →
  plain completion (unchanged). Works on the OpenAI-compatible path only; the
  claude/codex CLIs use their own tools (an MCP bridge for our builtins is a
  follow-up).
- 788c875: Local/OpenAI-compatible models can now call MCP + integration tools, not just builtins.
  
  The model-driven tool loop (behind a `kind:'openai'` custom provider) previously
  exposed only builtin tools, because generated integration ids (`csv.read.…`) and MCP
  tool ids contain dots — invalid as OpenAI function names. The loop now exposes builtin,
  generated integration (csv/postgres/sqlite), and MCP tools: dotted ids are given safe
  function names and mapped back on the way in, and dispatch is unified through a new
  `llm-tool-dispatch` module that resolves builtin → generated → MCP the same way the DAG
  executor does (including the MCP server-enable gate and pooled client). Tool output fed
  back to the model is size-capped to protect the context window.
  
  Authoring: the dashboard node editor gains a "Tools the model may call" field
  (registry ids), distinct from "Allowed tools" (Claude/Codex CLI names). Works on the
  OpenAI-compatible HTTP path only; claude/codex run their own tool loops. Shell/claude-code
  user tools and per-action schemas for multi-action tools remain out of scope.
- a36f4b3: MCP outbound client: migrate to SDK v2 with automatic era negotiation.
  
  The client sua uses to consume external MCP servers (as agent tools and as
  `mcp-tool` notify destinations) now runs on `@modelcontextprotocol/client` v2
  with `versionNegotiation:'auto'`, so a single connection transparently talks to
  both 2025-era and 2026-07-28 external servers. Connection pooling, stdio +
  streamable-HTTP transports, and the `callMcpTool`/`listMcpTools` surface are
  unchanged for callers.
  
  Because agent tool calls are non-interactive, the client keeps the SDK's
  non-fulfilling `inputRequired` default: a remote server that demands mid-call
  input surfaces as an error instead of hanging the DAG node.
- 0443033: MCP inbound server: migrate to the 2026-07-28 spec (SDK v2, stateless transport).
  
  The inbound MCP server (which exposes your agents to Claude Desktop / Cursor) now
  runs on the stateless MCP 2026-07-28 protocol via `@modelcontextprotocol/server`
  v2's `createMcpHandler`. There is no longer an `Mcp-Session-Id` or in-memory
  session map — each request is self-contained and re-authenticates against the
  bearer token, so the server can sit behind ordinary load balancers. Existing
  2025-era clients (including current Claude Desktop installs) keep working
  unchanged via the `legacy: 'stateless'` compatibility mode; no config change is
  required.
  
  Security note: the previous session-to-token binding (which stopped a rotated
  token from hijacking a live session) is removed because the stateless protocol
  has no sessions to hijack — every request runs the full Host/Origin + bearer
  check fresh. The loopback Host/Origin defenses and single shared bearer-token
  model are otherwise unchanged.
- 3a92914: Outcome records now drive verification, the inbox, and the next run.
  
  Outcome detection shipped able to produce evidence-backed records, but nothing
  read them. This wires them in.
  
  **Inbox threads no longer auto-resolve just because an agent exited 0.** The
  verify-on-resolve gate decided whether a triage fix worked by checking that the
  agent's latest run reached `completed` — so a thread closed as "fixed" for an
  agent that ran perfectly and produced nothing. It now checks whether the run
  achieved its declared outcome, quotes the failing check as evidence, and holds
  the thread open when the outcome is undetermined rather than closing it.
  
  **A run that completes but misses its outcome now raises an inbox thread.** This
  is the silent-failure class: `run-failure` never fires for it, so a digest that
  quietly produces zero headlines every morning previously generated no signal
  anywhere. New `outcome` inbox source, `medium` priority, coalesced per agent so a
  nightly miss yields one thread with a visible frequency. Never raised for failed
  runs (`run-failure` owns those) or for undetermined outcomes. Disable with
  `SUA_INBOX_OUTCOME_MISSES=0`.
  
  **Records are visible where the run already lives.** `/runs/:id` shows the
  outcome above the raw result — verdict, checks, evidence, and what could not be
  determined — and inbox threads show a compact form of the same view. Triage gets
  a new `FOCUS_AGENT_OUTCOME` input so it can tell "produced plausible output" from
  "produced what it was supposed to".
  
  **`OUTCOME_FEEDBACK` carries a miss into the next run** — the cross-run analogue
  of `LOOP_FEEDBACK`. Declare the input to opt in; agents that don't are
  unaffected. Only the immediately-previous run is read, and an undetermined
  outcome produces no feedback. Nothing modifies an agent, prompt, or config.
  
  See docs/outcome-detection.md and docs/adr/0030-outcome-detection.md.
  
  Also closes a self-grading loop this created. The inbox can already replace an
  agent's whole definition via `agent-editor`, and `outcome:` is an ordinary
  optional field — so a rewrite that omitted it dropped it silently, letting a
  failing agent be "fixed" by deleting the criteria that proved it failed.
  `agent-editor` now carries `outcome` and `successCriteria` forward when the
  replacement YAML omits them (and says so), verification requires a run that
  post-dates the fix rather than accepting a pre-edit run as evidence, and the
  auto-proposed editor card sets `effect: 'write'` — it never did, which meant the
  verify-on-resolve gate never fired on the primary analyzer→editor path and
  threads resolved without checking anything.
- 3a92914: Outcome detection: evidence-backed records of what resulted from a run.
  
  sua could tell you an agent finished. It could not tell you what happened because the
  agent ran. Add an `outcome:` block to any agent — what you expect, what counts as
  evidence, and optionally what success means — and after each run sua produces a
  structured `OutcomeRecord`: expected vs. observed, the evidence behind it with resolvable
  provenance pointers, a confidence level, and an explicit list of what could not be
  determined.
  
  Detection is a post-run observer, wired with one dep (`onRunComplete:
  outcomeDetectionHook({ outcomeStore })`) and opt-in per agent, so registering it globally
  costs nothing for agents that declare no expectation. `outcome.success` reuses the
  existing `successCriteria` grammar and evaluator.
  
  An optional LLM judge fills in "what happened, in words". It sees only the evidence
  bundle, must cite evidence ids, and any claim citing evidence that does not exist is
  dropped rather than accepted — grounding is enforced by the code, not requested in the
  prompt. Deterministic criteria always beat the judge, and disagreements are recorded.
  The judge is off by default.
  
  Inspect records with `sua outcome list --unsatisfied` and `sua outcome show <runId>`.
  
  Also fixes a pre-existing bug this uncovered: `successCriteria` and `maxLoopIterations`
  were dropped by `parsedToAgent` / `extractDag` / `mergeRowWithVersion`, so they validated
  in YAML and then vanished before reaching the store — the agent eval loop had never
  actually engaged in production. Criterion and evidence-selector node ids are now
  validated at import instead of failing silently at eval time.
  
  See docs/outcome-detection.md and docs/adr/0030-outcome-detection.md.
- 94819e6: Surface the local-model tool loop's tool calls in the run record + run detail.
  
  The OpenAI-compatible tool loop now emits a progress event per model tool call
  (`tool_use`, `toolStatus:'call'`) and per tool result (`toolStatus:'result'`,
  with `isError`), carrying the tool name and a short args/result preview. These
  persist to the node's progress record and render as a compact call → result
  timeline on the run-detail node card.
  
  Why it matters: previously a run only showed the final text, so you couldn't
  tell a real tool round-trip from a plain completion where the model ignored the
  exposed tools (or hallucinated using one). Now the tool calls are visible — and
  their absence on a node that exposed tools is an at-a-glance signal that the model
  didn't actually call anything.
- 07fa1d9: Persistent `sua ›` ask band on every page; Signals move to a first-class `/pulse` page; snappier navigation.
  
  The `sua ›` prompt is now global chrome — a band under the top bar on every page (prominent on the home front door, quiet on inner pages so it doesn't compete with page headings). Focus it from anywhere with `Cmd/Ctrl+K` (or `/`), and an in-progress draft survives navigation. Signals (the Pulse board) moved off the crowded home into a dedicated **Pulse** page with its own nav item; home now leads cleanly with the cadence inbox feed (recent activity lives at `/runs`). The client JS bundle is served as one cached external file (`/assets/dashboard.js`) instead of being inlined into every page, so the browser parses it once and navigation no longer re-parses ~370KB on every page load.
- 1bf718d: Add a curated "Start here" surface with three starter agents.
  
  `sua init` installs every bundled example (40+), which is a wall for someone
  four minutes into the product — and it made the zero-agent onboarding in the
  dashboard dead code, since the agent count is never zero.
  
  Rather than install fewer agents, this curates the view. A new
  `playground-starters` pack names three agents, one per pattern: **Research a
  topic** (you give it a goal, it decides what to open), **Watch a page** (the
  same agent on a cron), and **Draft something** (the output is the deliverable).
  They render at `/start`, with their tools and inputs visible before you run
  anything, and everything else stays one click away under Agents → Examples.
  
  These three are also the first bundled agents to use the `tools:` field, so
  they double as the reference implementation for an LLM node that calls builtin
  tools mid-answer.
  
  Connecting a model now lands on `/start` instead of the home feed, so the
  first-run loop ends with something to run rather than an empty inbox.
  
  Also adds a test over the packs actually shipped in `packages/core/packs/` —
  `loadBuiltinPacks` swallows per-file failures into `skipped` and the dashboard
  swallows the whole call, so a malformed manifest or dangling `yamlPath` would
  previously have shipped silently. And corrects the README/quickstart claim of
  "15 bundled examples".
- 45c383b: Inbox triage routes on agent entry conditions and sample questions.
  
  The inbox triage router now uses the new agent routing metadata. An agent's
  `entryConditions` and `sampleQuestions` count as strong relevance signals when
  ranking which agents triage sees, and all three fields (including
  `nonEntryConditions`) are handed to the triage LLM so it prefers agents whose
  entry conditions / sample questions match the request and avoids agents whose
  non-entry conditions match. `nonEntryConditions` is a veto the LLM applies, not
  a deterministic filter, so a valid agent is never dropped from the catalog
  before the LLM sees it.
- c2140b8: Routing metadata reaches the build surveyor and MCP list-agents.
  
  The build-from-goal discovery catalog now renders each agent's `entryConditions`
  ("use when"), `nonEntryConditions` ("not for"), and `sampleQuestions` so the
  surveyor reuses an existing agent instead of drafting a near-duplicate. The MCP
  `list-agents` tool also returns these fields for v2 agents, so an external client
  (e.g. Claude Desktop) can route on entry conditions and sample questions rather
  than the description alone.
- 74b4620: Inbox triage can change an agent's schedule.
  
  Ask triage in plain English — "run the news digest hourly instead of daily",
  "this is too noisy, make it weekly", "stop scheduling X" — and it proposes a new
  `agent-schedule` action that sets (or clears) the agent's cron cadence. It
  validates the cron (rejecting invalid or sub-minute expressions), applies it via
  a targeted metadata update (no version bump), and reports the new cadence in plain
  English. Route-handled and auto-approvable like the other editor actions.
  
  Note: like the dashboard's existing schedule editor, a change takes effect on the
  new cadence only after the scheduler daemon (`sua schedule start`) is restarted —
  the action summary says so.
- 1a0e61b: New `web-fetch` builtin tool — free, local web-page retrieval for agents.
  
  Give it a URL; it returns clean, readable Markdown optimized for an LLM (not raw
  HTML). The harness owns the complexity: HTTP via native fetch with a browser-like
  User-Agent and per-redirect SSRF re-validation, main-content extraction via
  Readability + Turndown (dropping nav/scripts/boilerplate), and an optional
  headless-browser fallback (Playwright, only when HTTP yields too little). It never
  throws — every failure is a predictable structured result with a plain-English
  `error` a small model can reason about.
  
  Safety: http/https only, private/loopback/metadata IP blocking on every hop, and
  caps on redirects, downloaded bytes, and extracted characters. Playwright is an
  optional dependency (`npx playwright install chromium` to enable the browser
  fallback); without it the tool stays HTTP-only and reports so. Appears on the
  dashboard `/tools` page and is usable from any agent node via `tool: web-fetch`.
- 394632a: New `web-scrape` builtin tool — structured data + raw HTML extraction.
  
  The complement to `web-fetch`: where web-fetch returns readable prose, web-scrape
  returns the machine layer — JSON-LD (schema.org products/offers/prices/articles),
  page metadata (title, og/meta tags), and optionally the raw or browser-rendered
  HTML. Use it when an agent needs data fields, not article text.
  
  It reuses the entire web-fetch HTTP + SSRF + optional-browser stack, so it inherits
  the same safety (http/https only, per-hop private-IP blocking, redirect/byte caps,
  timeouts) and never throws — failures return a structured result with a
  plain-English error. Under `render: auto` it renders the page in a headless browser
  only when HTTP returns no JSON-LD (SPAs inject it via JS); no new dependencies.
  Appears on the dashboard `/tools` page and is usable from any node via
  `tool: web-scrape`.

### Patch Changes

- ffe1a49: Fix: the Agents overview stat tile no longer contradicts the list filter.
  
  The `AGENTS` / `N active` tile on `/agents` was computed from the status- and
  search-filtered agent list, and it added every legacy v1 agent to the active
  count unconditionally (v1 agents have no status). Filtering the list to a
  non-active status therefore produced a nonsensical strip — e.g. filtering to
  "paused" showed `AGENTS 5 / 1 active`, while `Total Runs` / `In Flight` in the
  same strip stayed global. The overview strip now counts the whole tab
  regardless of the list's status/search filters, so it stays a stable header.
- 826bdd9: Fix: `sua workflow run` / `replay` now respect custom LLM providers.
  
  The CLI executor never loaded the operator's LLM settings, so `llmSettings`
  (the provider waterfall + `kind:'openai'` custom providers) never reached the
  DAG executor. A node pinned to a custom provider (e.g. a local model on a
  `/v1/chat/completions` endpoint) couldn't be resolved and silently fell through
  to the default `claude` spawner — so CLI runs answered from Claude instead of the
  local model, and any exposed tools were the wrong set. The `run` and `replay`
  commands now build an `LlmSettingsSnapshot` from the settings file (same shape the
  dashboard uses) and pass it through, so custom providers work identically from the
  CLI. The dashboard was already correct.
- b4cb54a: Fix: dashboard no longer slows down when clicking through nav links in quick succession.
  
  The global inbox live-update stream opened a persistent `EventSource('/inbox/events')` on every page but never closed it, relying on the browser to reap the socket lazily on navigation. Under HTTP/1.1's ~6-connections-per-origin cap (in play on the local dashboard), rapid page-to-page navigation stacked not-yet-closed SSE connections, and subsequent requests — page HTML, assets — queued behind them, producing a progressive stall. The stream now closes on `pagehide`, releasing the connection slot the instant you navigate.
- 3035179: Fix: `loop` nodes now iterate over a shell node's unframed (pretty-printed) JSON.
  
  A `loop` whose upstream was a shell node emitting multi-line JSON — e.g. the
  default output of `jq -n '{queries: [...]}'` — failed setup with
  `Loop field "<over>" on upstream "<id>" is not an array`, even though the
  stdout plainly contained the array. The output-framing protocol only parses
  the *last* stdout line as structured output, so multi-line JSON left the array
  buried inside `outputs.result` as a string and unreachable by the loop's
  `over` path. `resolveLoop` now falls back to parsing the upstream's raw stdout
  as JSON when the structured-outputs lookup doesn't yield an array, so loops
  work regardless of whether the upstream shell node compact-prints its JSON.
- 21fc78e: Fix: the llm-prompt `tools` field was silently dropped when an agent was saved.
  
  The node `tools` field (registry tool ids an OpenAI-compatible model may call
  mid-generation) was declared in the schema, types, and runtime, but the YAML/DB
  (de)serializer in `agent-yaml.ts` enumerates node fields explicitly and was
  missing `tools` — so it survived in-memory but was stripped on every parse /
  export / reimport / dashboard save. The result: an agent authored with
  `tools: [...]` ran as a plain completion (no tool loop), and the model answered
  from memory instead of calling the tool. Added `tools` to both the node
  reconstruction map and the export key order, with a round-trip regression test.
- 9273a1c: Add a deterministic ablation eval for the agent routing metadata.
  
  A new test measures whether `entryConditions` / `sampleQuestions` actually improve
  triage routing: it runs a labeled set of request→agent pairs through the pure
  `selectTriageCatalog` ranker with and without the routing fields, and asserts
  recall@cap strictly improves with them. Locks the benefit in as a regression guard
  (no LLM cost). Measured on the fixture: recall@10 rises from 0.08 to 1.00.
- bb3cd5b: Tighten the inbox reuse-hint threshold to avoid false reuse spotlights.
  
  Dogfooding surfaced a two-keyword collision where the `STRONG_CANDIDATE` reuse
  hint matched an unrelated agent ("track my crypto portfolio daily" spotlighted a
  Claude-Code-usage tracker on "track" + "daily"). The strong-match bar rises from
  6 to 9 (three distinct strong signals) and now also requires the leader to beat
  the runner-up by a full signal (+3), so a single coincidental keyword can't push
  triage toward the wrong agent. Genuine matches score well above this (12–15
  observed), so real reuse suggestions are unaffected.
- Updated dependencies [a7b2084]
- Updated dependencies [ffe1a49]
- Updated dependencies [826bdd9]
- Updated dependencies [3e8f1a0]
- Updated dependencies [1b2487a]
- Updated dependencies [f06f423]
- Updated dependencies [f06f423]
- Updated dependencies [3a734d7]
- Updated dependencies [b4cb54a]
- Updated dependencies [486d215]
- Updated dependencies [788c875]
- Updated dependencies [3035179]
- Updated dependencies [a36f4b3]
- Updated dependencies [0443033]
- Updated dependencies [3a92914]
- Updated dependencies [3a92914]
- Updated dependencies [94819e6]
- Updated dependencies [21fc78e]
- Updated dependencies [07fa1d9]
- Updated dependencies [1bf718d]
- Updated dependencies [9273a1c]
- Updated dependencies [45c383b]
- Updated dependencies [c2140b8]
- Updated dependencies [bb3cd5b]
- Updated dependencies [74b4620]
- Updated dependencies [1a0e61b]
- Updated dependencies [394632a]
  - @some-useful-agents/core@0.27.0

## 0.26.0

### Minor Changes

- 0396733: A healthy run no longer reads as a failure, and the analyzer can see what each node produced.

  **End-node default.** An `end` node reached in the normal course wrote "Flow
  ended early." as the run's terminal result — which reads as a premature failure
  and repeatedly convinced operators, inbox triage, and agent-analyzer that a
  `completed` run had failed. The default is now the neutral "Flow complete."
  (authors who want custom wording still set `endMessage`).

  **Analyzer sees node-level output.** agent-analyzer was fed only a run's terminal
  result, so for any agent ending on an `end` node the substantive work (e.g. a
  query node returning `match_count: 0`) was invisible — and it looped on "run it
  again". The analyzer's LAST_RUN_OUTPUT now appends a per-node output digest of
  the latest completed run, and its prompt is updated to treat a completed run as
  success, read the per-node output to distinguish an empty-data/misconfig issue
  from a code bug, and never recommend re-running a run whose outcome it already
  has.

- 4a2984a: Autonomous first-touch triage (opt-in): new inbox items get analyzed without a human poke.

  Until now a run-failure inbox item sat `open` and inert until the operator opened the thread and clicked "Ask triage." With `SUA_INBOX_AUTO_TRIAGE=1` (or `experimental.inboxAutoTriage: true` in `sua.config.json`), the inbox closes that gap on its own: producers kick a triage turn the moment they raise an item, and a 30s background sweeper (the durable path) picks up anything the kick missed — items created while the dashboard was down, or stranded by a crash between insert and kick. Manual threads are never auto-touched; the operator still owns that kickoff.

  Autonomy stays bounded: at most 3 first-touches per sweep, a global ceiling of 3 concurrent triage runs for the autonomous paths, and all existing engine guards (per-thread turn cap, action cap, one-write-per-turn, operator Stop) apply unchanged. Default off in this release; the default is planned to flip once durable recovery and the local-failure producer land.

- d3cc39e: Autonomous inbox triage is now the default, and Stop actually stops things.

  `SUA_INBOX_AUTO_TRIAGE` flips from opt-in to opt-out: new inbox items get analyzed — and trusted actions run — without a human poke, out of the box. Opt out with `SUA_INBOX_AUTO_TRIAGE=0` or `experimental.inboxAutoTriage: false`. The staged rollout is complete: durable restart recovery and the coalesced local-failure producer landed first, and all per-thread guards (5-turn cap, action cap, one-write-per-turn) are unchanged.

  The operator Stop button now cancels in-flight sub-agent action runs — local dispatches register an AbortController so the executor is actually interrupted; Temporal runs get a best-effort provider cancel plus a local force-finalize (the worker may still finish server-side). Previously Stop only suppressed the _next_ turn while the current action ran to completion.

- a8eeb36: feat(home): inbox-as-front-door — a cadence-organized feed leads Mission Control

  The home page (`/`) now opens with the inbox instead of a status board. A
  cadence feed organizes your threads by time — Needs you / Today / This week /
  Earlier — plus a "sua closed these" ticker, so the front door answers "what's
  happening now" at a glance. Each row carries a task-2×2 nature tag
  (scheduled ⏰ / ad-hoc ⚡ · deterministic ⚙ / non-deterministic 🧠) derived from
  the thread's agent, so you can tell "must I act" from "can I just read" without
  opening anything. The Pulse board and recent-activity feed are demoted to
  collapsed "Signals" / "Recent activity" zones below the feed — nothing removed,
  just reordered so the conversation leads. The feed stays live via the existing
  global inbox SSE stream, and rows open the thread in place.

- f02628e: Inbox triage now knows your dashboards.

  The triage turn is handed a `DASHBOARDS` catalog — your existing dashboards as
  `[{id,name,tiles,agents}]` — so it can answer "which dashboards do I have / where
  can I add agents", target an existing dashboard by its exact id when pinning an
  agent's tile (`dashboard-editor` add-tile) instead of guessing a name and minting
  a near-duplicate, and skip re-adding an agent that's already pinned.

- 81e9df6: Durable inbox follow-through: restarts no longer strand triage chains, and Stop survives reboots.

  All triage follow-through state used to live in-memory, so a dashboard restart mid-chain left action cards stuck `running` forever and killed in-flight conversations silently. A new boot reconciler settles every stranded action against run-store truth (completed while down → finalized with its result; run gone → failed with a restart-explaining reason), re-attaches waiters to genuinely in-flight Temporal runs, and — when auto-triage is enabled — re-fires triage once per thread whose turn died with the old process. With auto-triage off, interrupted threads surface as "Your turn" instead of sitting silently.

  The operator Stop button is now persisted (`paused` column on inbox messages): a silenced thread stays silenced across restarts, and the auto-triage sweeper will never re-engage it. Replying still lifts the pause.

- 01778e8: feat(inbox): global SSE stream — live badge + live list without reload

  The inbox now pushes changes to every open page instead of waiting on a 30s
  poll. A new global `'*'` channel on the inbox event bus carries coarse
  `inbox:changed` events, published at every state-change site (thread created,
  triaged, verifying, resolved, dismissed, reopened, run-failure raised). A new
  `GET /inbox/events` SSE endpoint streams them; a single `EventSource` per tab
  re-broadcasts them so the top-bar "needs you" badge updates within ~half a
  second and the `/inbox` list live-refreshes its rows (via a new
  `GET /inbox/rows` fragment) with the operator's current filters preserved. The
  30s poll remains as a fallback. Live refresh yields to an open thread modal or
  an in-progress bulk selection so it never yanks work out from under you.

- 164bbdc: feat(inbox): Home leads with the inbox — needs-you strip + auto-resolved loop ticker

  The Mission Control home now opens with the inbox instead of keeping it in the
  top-bar toast only. An amber "Needs you" strip surfaces the threads awaiting a
  reply, and a teal "loop ticker" shows the threads sua resolved on its own
  ("sua closed these") — the trust-building counterpart that shows the system
  closing loops, not just asking. Both strips stay live via the global inbox SSE
  stream and open the thread modal in place (falling back to the thread page
  without JS).

  A new `auto_resolved` column records whether a thread was resolved
  autonomously (verify-on-resolve / triage) vs by the operator, so the ticker
  only ever shows sua's own wins; a reopen + operator-resolve correctly clears
  the flag. New store query `listRecentlyResolved`.

- d94a8a8: feat(inbox): list pagination, source/agent filters, source sort, bulk resolve

  The inbox list no longer silently caps at 200 rows. A "Load more" control
  pages through the rest (append-only, preserving the current filters), backed
  by a new `listPage()` store method that reports `hasMore` via a limit+1 probe.
  The filter bar gains Source and Agent dropdowns, and the previously-dead
  `?sort=source` key now really sorts by source. A "Resolve selected" bulk action
  sits alongside the existing bulk dismiss. Operator bulk resolve stays out of
  the Home loop ticker (it isn't an autonomous close).

- 1bec98e: Local run failures now reach the inbox — with per-agent coalescing so a crash loop is one thread, not fifty.

  The run-failure producer was Temporal-only: a scheduled agent failing locally at 3am never raised an inbox item. Local failures now raise too (opt out with `SUA_INBOX_LOCAL_RUN_FAILURES=0`), and the stuck-run watchdog raises items for runs it reaps mid-uptime.

  Noise control: a repeat failure of an agent that already has an active run-failure thread is appended to that thread as a system note (with run link, failed node, and error) instead of opening a new one — bounding thread count and giving triage failure-frequency context for free. Per-run dedupe stays as the second layer. Inbox-dispatched sub-agent runs and the triage run itself deliberately never raise items (their failures already land on the action card / crash-retry path), preventing the loop from feeding itself.

- 5635edc: Inbox thread: modern chat surface — chat-bar composer + collapsible tool-call actions.

  The thread modal now reads as a terminal-native conversation. The reply box is a single mono-prompted chat bar (`you ›` + auto-growing input + inline Send) where Enter sends and Shift+Enter is a newline; Mark resolved / Dismiss moved into the `⋯` overflow, and Ask triage sits beside a `↵ send · ⇧↵ newline` hint. Finished agent actions collapse to a one-line summary (`✓ Run agent X · completed · 1.5s`) that expands on demand, keeping long threads scannable. Also fixes the thread title rendering error-red (a `.modal h3` cascade collision).

- b40b7be: See what the inbox did on its own: provenance and verification, made legible.

  Now that triage runs actions autonomously, the UI shows the autonomy trail instead of leaving you to infer it:

  - **Action provenance** — each action card that ran shows how it was approved: **⚡ auto-ran** (by your trust policy, no click) vs **✓ you approved** (you clicked Run). Recorded as `approvedBy` on the action at claim time.
  - **Source chips on the queue** — a run-failure (or cadence/permission) row is tagged right on the collapsed list row, so "why is this here" reads at a glance instead of only in the expanded preview.
  - **Verification verdicts stand out** — the verify-on-resolve outcome from B1 renders as a verdict, not just another system line: a **✓ Verified** or **⚠ Not verified** badge with a matching accent, so you can tell "resolved because the fix was confirmed" from "resolved, nothing to check."

- 58cb2c4: Operator-tunable trust: decide what the inbox may run on its own.

  Autonomous triage was governed by a hardcoded set of auto-approved agents. B2 makes it operator-controllable, two levels deep:

  - **Global autonomy mode** (a control in the inbox header): **Full** (trusted agents auto-run), **Approve first** (triage still analyzes, but every action waits for your click), or **Off** (the whole loop pauses — a real kill switch that also stops auto-first-touch).
  - **Per-agent trust** (a toggle on each action card): flip a specific agent between auto-run and require-approval — the fine-grained answer to "agent-builder is committing things I'd rather approve" — with a reset to the built-in default.

  Backed by an additive `inbox_trust` table; an untouched install behaves exactly as before (the engine falls back to its compiled default set), so the policy layer is inert until you edit it. Resolution order: global mode → explicit per-agent override → default set.

- 12c6d43: Triage stops chasing fixes that don't work, and verifies before it resolves.

  Two ways the autonomous loop could fool itself are now closed:

  - **Convergence guard.** When triage keeps applying `agent-editor` fixes to the same agent that never actually starts working, it used to loop forever — analyze → fix → still broken → analyze → fix — and every operator "please fix it" reset the turn cap straight back into it. Triage now counts the fixes applied to each target across the whole thread; after 3 that didn't stick, it stops proposing more and escalates to the operator with what it tried, instead of looping.

  - **Verify-on-resolve.** When triage tries to resolve a thread that actually mutated something (a `write` action completed) and flagged what to check, the thread now moves through the previously-dead `verifying` status and confirms the fix against real evidence — the focus agent's latest run — before resolving. A run that still failed bounces the thread back to "your turn" rather than being declared done while broken.

  Also fixes the commitment chip: a triage turn that promised pending work but landed no runnable action no longer records a false commitment (the enforcement the code always claimed but never had).

- 1d5428a: Add the `oauth-loopback` built-in tool for one-time OAuth2 authorization.

  A new built-in tool runs the OAuth2 authorization-code flow over a local
  `127.0.0.1` redirect: it opens the provider consent screen, captures the
  redirect on a throwaway loopback server, exchanges the code for tokens, and
  writes the refresh (and/or access) token straight into the encrypted secrets
  vault. It reads the client id/secret from the node's declared `secrets:` via the
  `client_id_env` / `client_secret_env` inputs, supports PKCE, and never returns
  raw tokens in its output (so nothing lands in the runs database).

  This unblocks agents that need a user-consented refresh token — e.g. the Spotify
  playlist builder can now be provisioned by a one-time `oauth-loopback` node.
  Built-in tools can now optionally receive the secrets store via
  `BuiltinToolContext.secretsStore`. See `docs/tools/oauth-loopback.md` and
  ADR-0027.

- 667a416: Reject `$NAME` input defaults; make secret referencing discoverable.

  An input `default: $API_KEY` is a literal string that never resolves — it gets injected verbatim (a bogus credential) and out-ranks a real secret/variable of the same name, silently breaking agents. Schema validation now rejects any input default matching `^$NAME$` (and `${NAME}`) with a message spelling out the fix: declare `secrets: [NAME]` and reference `$NAME` / `{{secrets.NAME}}`, or use a global variable. The `/settings/secrets` page gains a "Referencing a secret in an agent" helper card that shows the two-step pattern anchored on a real stored secret.

- 43793c7: Runs that are slow no longer look stuck, and genuinely-hung runs get reaped.

  **Live progress.** A running run/node now shows a ticking `m:ss` elapsed timer
  (was a static `—` for the whole node) plus a "working…" label, so a slow LLM
  node — `agent-analyzer` and friends run 45–200s on a single call and stream
  nothing until the first token — visibly counts up instead of reading as frozen.

  **Stuck-run watchdog.** Orphan reaping was boot-only, so a run that wedged
  while the dashboard stayed up (executor child died but the row never finalized,
  or a node hung past its timeout on a machine that slept) sat in `running`
  until the next restart. A periodic watchdog now reaps such runs within ~30s —
  but only LOCAL runs that are provably not progressing (dead child process,
  PID-liveness checked; or past a 30-minute max runtime), never a live one, and
  never a Temporal run (Temporal recovers its own).

### Patch Changes

- bffa331: Autonomous agent-editor can no longer corrupt a working agent.

  Two gaps let a triage "apply YAML fix" persist a broken agent (observed live: a working `make-a-reminder` was overwritten with a run-time-broken one):

  - **Schema was too loose** — an `agent-invoke` node with no `agentInvokeConfig` passed `parseAgent` and only failed at run time ("agent-invoke node missing agentInvokeConfig"). It's now rejected at parse, so `executeAgentEditor` refuses the edit and posts the reason to the thread instead of overwriting the good agent.
  - **Template escapes leaked** — `executeAgentEditor` committed `NEW_YAML` raw, so the templating pipeline's `{{` → `{ {` safe-escape was persisted as a literal `{ {inputs.X}}` that never resolves. The editor now un-escapes before committing (previously only shell `command`s were repaired, so `toolInputs`/prompts corrupted silently).

  Net: a structurally-invalid autonomous edit bounces off validation, template edits stay intact, and agents remain versioned on upsert so any edit is rollback-able.

- ec6947f: refactor(dashboard): split the 4.2k-line screens.css into per-surface sheets

  screens.css was a 4,180-line monolith. It's now six contiguous per-surface
  sheets — shell, agent-detail, runs, settings, pulse, inbox — concatenated by
  the assets router in the same source order. Pure mechanical move: no rule was
  reordered, so the served /assets/dashboard.css is byte-identical to before
  (zero visual change). Makes the CSS navigable and gives inbox.css a clean home
  for the ongoing thread-modal work.

- fe3af9e: Inbox threads show a chip for every agent they reference.

  The thread header now renders one navigable chip per agent the conversation
  touches — the target agent plus every proposed/executed action's target —
  instead of just the single target-agent link. Duplicates collapse and triage
  scaffolding (agent-editor, dashboard-editor, the resolve sentinel, …) is
  excluded, so a multi-agent thread surfaces the real agents at a glance, each
  linking to `/agents/<id>`.

- 3c8de25: feat(home): hero chat composer — type on the front door, sua answers live

  The "Ask sua" button on the home front door is now a real inline chat input: a
  mono `sua ›` prompt with an auto-growing textarea (Enter sends, Shift+Enter
  newlines, teal focus ring). Typing a message opens the thread in place with the
  triage agent already streaming its answer — the front door is the conversation.

  `POST /inbox/new` now accepts an optional first message: when present it seeds
  the thread's first user message, derives the title from it, and fires triage
  immediately (instead of creating an empty "New conversation" stub). Without a
  body the old behavior is unchanged. Degrades to a normal POST→redirect without
  JS. This also stops the front door from ever manufacturing empty stubs.

- 1c8c67a: feat(home): craft pass on the cadence feed — dense, typographic, alive

  The home feed traded three outlined boxes for one dense, borderless list per
  DESIGN.md ("typography and whitespace do the work"). Mono-caps hairline labels
  are the only dividers; every row is the same grid so title / preview / meta /
  age align into a right-hand ledger. Each row now shows a one-line preview of
  its latest reply (or a "▸ N proposed actions" hint), so the feed reads as a
  living conversation instead of dead titles. The toy emoji nature chips are
  replaced by a quiet mono micro-label (`sched·llm`), needs-you is an amber
  left-accent row instead of a filled box, empty "New conversation" stubs are
  suppressed, the redundant top-bar pill is hidden on home, and new rows fade in
  when the live feed updates.

- 04be473: Inbox thread modal: tidy the header corner + make the collapsed-action toggle findable.

  The top-right cluster was three mismatched controls (a heavy "Open full page" pill, a bare star, and an overflow menu with a stray `▸` leaking from the global `details>summary::before` caret). They're now one consistent 28×28 icon row — `⤢` (open full page) · `★` · `⋯` — matching the modal's `×`. The collapsed tool-call action row, previously near-invisible bare text with a faint caret, now reads as a subtle clickable chip (raised fill + hairline border + a clear caret that turns teal on hover), so it's obvious it expands.

- 6480c5f: feat(inbox): de-box the thread modal — flatten the nested action-card frames

  The thread interior stopped reading as boxes-in-boxes. The action card is no
  longer a bordered/rounded box inside the message inside the modal — it's a
  single 2px status-colored left rule in the conversation flow (same language as
  the home feed rows). The inline widget's own border/radius/shadow are stripped
  inside a thread (the "Assessment" key-value block was quadruple-framed), the
  YAML diff loses its box while keeping the green/red line tints, the thread
  summary becomes a quiet hairline collapsible instead of a filled card, and the
  action status is a mono-caps label instead of a pill. Pure CSS — every SSE,
  form, and action hook is unchanged.

- 0c19ba5: Inbox triage can run (and broker "Enable & run" for) first-party example agents.

  The inbox runnable allowlist and enable-and-run candidate list gated on
  `source ∈ {local, community}`, which silently excluded every `examples`-source
  agent — so a bundled agent that opted into `inboxRunnable` (e.g. adr-logger) was
  neither runnable nor an approve/deny candidate, and triage dead-ended with
  "enable inbox-run yourself" (advice that wouldn't even help). Examples agents
  are now included; the triage scaffolding stays excluded via SYSTEM_AGENT_IDS,
  not source.

- 599d4ab: fix(inbox): Stop now cancels an in-flight action that hasn't registered a runId

  Stop could silently no-op on a running sub-agent action ("Stop didn't
  respond"). The dispatch only wrote its runId onto the action card at
  finalize, so for the whole time an action was `running` its meta carried no
  runId — and the Stop route's `!m.runId` guard skipped it, never aborting the
  run and leaving the modal's pending spinner stuck.

  The dispatch now persists the runId onto the action card the instant the run
  starts (both local and Temporal backends), so Stop can reach the live run and
  abort it. As a belt-and-suspenders, Stop also finalizes any running action
  that still has no runId directly to a terminal state, so the card can never
  hang in `running`.

- c7dd8f0: Output-widget editor: selecting "AI template" no longer snaps back to key-value.

  An `ai-template` widget can't be saved without a template (schema requirement),
  so saving right after picking it was rejected — and the reload reverted the
  editor to the agent's saved type, so it looked like the picker "defaulted to
  key-value". The validation bounce now carries the picked type (`?widgetType=`)
  and the editor honours it, keeping "AI template" selected with the template
  block open and a "Generate or paste a template before saving" prompt.

- 2180888: Stop internal `_`-prefixed helper agents from raising run-failure inbox threads.

  The dashboard spins up ephemeral synthetic agents to do its own work — `_yaml-fixer` (auto-repair a broken agent's YAML) and the build planner/surveyor/drafter. When one failed (e.g. its `claude-code` node hit `binary_missing` at setup), it raised a "Run failed: _yaml-fixer" inbox thread, which triage then reasoned about as a broken user agent ("import/install \_yaml-fixer and inspect the run") — advice impossible to follow, since these aren't installable agents. `raiseRunFailureInbox` now skips any run whose agent id starts with `_`, so internal-helper failures surface inline in the build/fix UI instead of as un-actionable inbox noise.

- Updated dependencies [bffa331]
- Updated dependencies [0396733]
- Updated dependencies [ec6947f]
- Updated dependencies [fe3af9e]
- Updated dependencies [4a2984a]
- Updated dependencies [d3cc39e]
- Updated dependencies [a8eeb36]
- Updated dependencies [f02628e]
- Updated dependencies [81e9df6]
- Updated dependencies [01778e8]
- Updated dependencies [3c8de25]
- Updated dependencies [1c8c67a]
- Updated dependencies [164bbdc]
- Updated dependencies [d94a8a8]
- Updated dependencies [1bec98e]
- Updated dependencies [04be473]
- Updated dependencies [6480c5f]
- Updated dependencies [5635edc]
- Updated dependencies [b40b7be]
- Updated dependencies [0c19ba5]
- Updated dependencies [599d4ab]
- Updated dependencies [58cb2c4]
- Updated dependencies [12c6d43]
- Updated dependencies [1d5428a]
- Updated dependencies [c7dd8f0]
- Updated dependencies [667a416]
- Updated dependencies [43793c7]
- Updated dependencies [2180888]
  - @some-useful-agents/core@0.26.0

## 0.25.0

### Minor Changes

- 5b2d822: Apple integration: dashboard "macOS access" panel — check status + authorize from a Terminal.

  The Apple tab now shows a macOS-access card with per-bucket status (Reminders /
  Notes), a **Check access** button that probes both TCC buckets with zero-content
  reads, and an **Open Terminal & authorize** button that launches a Terminal
  running `sua apple authorize` (so the permission prompts appear in a foreground
  GUI session). The panel and docs explain the TCC + daemon gotcha: macOS ties the
  Reminders grant to the granting process tree, so a detached daemon (and the
  temporal worker that runs agent nodes) can show denied even after you authorized
  in a Terminal — run agents from a Terminal with `SUA_PROVIDER=local`, or start the
  worker in a foreground Terminal.

- 4f69867: Add `sua apple connect` to register the Apple integration from a granted Terminal.

  The dashboard "Add Apple integration" flow introspects via the background daemon,
  which usually lacks Reminders access (macOS ties the grant to the granting process
  tree). `sua apple connect` runs the `lists` introspection in the user's own
  Terminal — where `sua apple authorize` granted access — then upserts the `apple`
  integration (default id `apple`) with the discovered lists/folders, so the
  generated tools become available. Pairs with running agents via
  `SUA_PROVIDER=local` from the same Terminal.

- 64a42dd: Fix intermittent "tool did not resolve" for integration agents run from the inbox.

  Two related fixes for running integration-backed agents (Apple Reminders/Notes,
  and any csv/sqlite/postgres agent) from inbox action cards:

  1. **Run-scoped experimental gate.** Apple-tool availability was gated on the
     worker process's `SUA_EXPERIMENTAL_APPLE` env, which varied by launch path —
     so a worker that didn't inherit it would fail with "tool did not resolve."
     The flag is now read once in the (reliable) dashboard process and threaded
     through the run (`SubmitDagRunOptions` → the Temporal activity → the executor
     gate), so resolution is identical wherever the run lands. The env remains a
     fallback for local/CLI runs.

  2. **Inbox cards run integration agents on the worker.** Inbox action dispatch
     orchestrated in-dashboard without an integrations store, so integration tools
     never resolved there (and the Apple runner needs the worker's macOS grants).
     Inbox-card runs of DAG agents now go through `submitDagRun` — the whole DAG
     executes on the Temporal worker, exactly like the dashboard's "Run now" — and
     the card status + triage follow-up are driven off the run's terminal state.
     Local-backend runs execute in-process with the integration/tool/agent stores.

- 71b5c69: Apple Notes: add a note-update tool to edit an existing note.

  The Apple integration now exposes `apple.apple.note-update` (a sixth generated
  verb): find a note by its current title and replace its body, optionally
  retitling it. Backed by a new `cmdNoteUpdate` in the embedded Swift runner
  (AppleScript; matches by name, signals not-found cleanly). Notes have no stable
  id, so editing targets the title. Pairs with local edit-a-note / list-notes
  agents (read the body, merge, update) for inbox-driven note editing.

- d35a509: Add an owner-authorized Apple Reminders & Notes integration (experimental, macOS-only, default off).

  A new `apple` integration kind lets agents create/read reminders and create/read
  notes on the owner's Mac. It compiles a tiny Swift runner on demand (EventKit for
  Reminders, AppleScript for Notes) — the same compile-on-demand pattern as the
  Apple Foundation Models provider. Saving the integration in the dashboard
  generates `apple.<slug>.reminder-create` / `reminder-read` / `reminder-update` /
  `note-create` / `note-read` tools.

  The engine ships dormant: the `apple` kind, its tools, and the dashboard tab stay
  hidden until the owner enables `experimental.apple` in `sua.config.json` (or sets
  `SUA_EXPERIMENTAL_APPLE=1`). A new `sua apple authorize` command triggers the macOS
  permission prompts from a foreground Terminal so the first grant isn't swallowed by
  a headless daemon. Notes is best-effort (no first-party API). Off macOS the tools
  fail with a clear macOS-only error.

- cbbb346: Inbox triage can now WRITE to dashboards.

  A new `dashboard-editor` action lets the triage agent pin an agent's signal tile
  onto a user dashboard (creating the dashboard if it doesn't exist) or create an
  empty dashboard — e.g. "add the weather agent to my dashboard", "make a dashboard
  called Markets". It's route-handled and auto-approved like `agent-editor`, writes
  synchronously, and is sequenced as one write per turn. Agents without a Pulse
  signal are refused with a clear message (dashboards render signal tiles only).
  Shared slug + section-layout helpers moved into core.

- b2abd8d: Dashboard start: clearer "already running" message + reclaim a stale instance.

  When a dashboard is already bound to the port, `sua dashboard start` now probes
  its `/health` build stamp and tells you the pid, commit, and build time — and
  flags when the running instance is an OLDER build than the one you're starting
  (the "I deployed but still see old code" trap). On a TTY it offers to stop that
  process and take over; a new `--replace` flag does the same non-interactively.
  A foreign (non-dashboard) process on the port is never killed.

  The daemon now starts the dashboard with `--replace`, so a leftover hand-started
  dashboard is reclaimed on restart instead of silently leaving stale code serving.

- 5d7343b: Add "Editorial Paper" dashboard theme.

  A new widget theme in Settings → Appearance: warm cream paper, an editorial
  serif typeface, and a muted, earthy accent palette (terracotta / pine / ochre /
  forest). Unlike the other dark widget themes, Editorial is light-based — the
  picker applies it on the light base so the whole surface reads like paper.

- 0fc9193: Tighten the inbox detail modal header.

  The thread-action row (Summarize / Move to / Fork / Retarget) is gone. Rare verbs now
  live behind a single overflow (⋯) menu in the title row: Summarize and Reopen (terminal
  threads only). The two confusing cross-agent controls are removed from the human UI —
  "Fork" handed the thread off to another agent as a new thread, and "Retarget" re-pointed
  this thread's agent; both routes remain for the build/diagnose loop, but neither is
  surfaced. Tags now share the meta band instead of taking their own row, and "Open page"
  is clarified to "Open full page". The header collapses from four stacked bands to two.

- 4975d63: Inbox: summon an agent's latest output widget into a thread (mechanism).

  First slice of "widgets in threads". Adds a `show-widget` action mode: instead of running an
  agent, it renders that agent's LATEST COMPLETED run's output widget inline in the conversation
  (read-only, no dispatch). New `InboxActionMeta.mode` field; `parseProposedActions` accepts
  `type: 'show-widget'`; a `resolveShowWidgetAction` resolver points the action at the latest
  completed run and auto-resolves `proposed → completed` (the existing inline-widget render path
  then displays it), or fails clearly ("no completed run yet — run it first"). The card drops the
  run chrome (duration, badge, raw preview) and reads "Latest <agent> output". Guarded against the
  dedup-block and refire-loop edge cases. Dormant until the triage kernel teaches it (next slice).

- 4c5c55e: Unify the dashboard front door: one Mission Control home.

  The root `/` was a stripped-down Pulse (system stat tiles only) duplicating
  `/pulse`, while the inbox — the most powerful surface — was a quiet nav link with
  no presence. There's now ONE dashboard surface at `/`: a "Needs you" strip of
  inbox threads awaiting your reply on top, the live, fully-editable Pulse board
  (system + agent signal tiles, with the dashboards dropdown to switch to named
  dashboards) in the middle, and a collapsed recent-activity feed at the bottom.
  `/pulse` 302-redirects to `/` (its sub-routes — tile fragments, hide/show-all,
  layout planner — are unchanged); the nav renames **Pulse → Home**. A global
  Inbox badge (count from the new `/inbox/needs-you-count`) shows on every page.
  New core inbox queries `countNeedsYou` / `listNeedsYou` back the badge and
  preview.

- 4f63234: Custom OpenAI-compatible LLM providers (local / self-hosted models over HTTP).

  Until now every LLM provider was a CLI transport (claude, codex, apple). This
  adds the first HTTP provider path: an operator can define a custom
  OpenAI-compatible provider — a name, an `apiBase` (e.g. a local
  `http://127.0.0.1:8181/v1`), an optional `apiKey`, and a `model` — and reference
  it in the provider waterfall or pin a node to it. Requests POST to
  `/v1/chat/completions`; the result flows through the exact same fallback
  machinery as a CLI provider (a down endpoint classifies as unreachable and falls
  through to the next provider; 401 → auth, 429 → rate-limited, timeout → timeout).

  Add one from **Settings → LLM**: a "Custom OpenAI-compatible endpoints" form
  (name, API base, model, optional key) saves the provider, a Probe button checks
  it's reachable, and it then appears in the provider-waterfall dropdown. The
  stored `CustomLlmProvider` (waterfall entries widened to plain names, v2→v3
  settings migration) is resolved on every run path, and node `provider` pins now
  accept a custom provider name. The API key is masked in the UI and never echoed
  back into the form.

  Each provider in the waterfall also gets a **Disable** switch: it keeps its slot
  and config but is skipped at runtime — flip claude/codex off to run local-only,
  then flip them back on any time (the store keeps at least one enabled).

- b3700cd: Inbox: editing a failed agent unblocks retrying it from the thread.

  The thread-level "same action already failed here" guard (hasMatchingFailedAction)
  keyed only on agent id + inputs, so once an action failed it was blocked forever —
  and for an agent that takes no inputs, every re-proposal looked identical, leaving
  "revise the inputs or choose a different next step" impossible to follow even after
  the operator fixed the agent.

  The guard now clears once the target agent was edited after the failure: it
  compares the agent's `updatedAt` against the failed action's end time, so fixing
  the agent (a new version or a metadata edit, both bump `updatedAt`) makes the retry
  a legitimately new action. Exposes `Agent.updatedAt` from the store, and the triage
  kernel now tells triage to re-propose a run when the operator says they fixed the
  agent.

- c37dfd4: Inbox triage: reach the agent you mean, even with many installed.

  The triage AGENT_CATALOG used to be just the 40 newest agents by creation date, so an agent the
  operator named — but which was old and beyond the cap — was invisible to triage (it couldn't be
  targeted or summoned). The catalog is now selected by blending relevance to the operator's current
  request (keyword match on id/name/tags/description) + recency-of-use (a new
  `RunStore.latestRunAtByAgent()` aggregate) + a reserve of newest-created agents, capped at 40.
  Named/used agents reliably surface; the kernel now compares createdAt across entries for "newest"
  (not list position) and falls back to agent-catalog-search (full catalog) when an agent is elided.

- ebedefd: Triage can now resolve relative times into concrete due dates.

  The inbox triage agent gets the operator's current wall-clock time as a new
  `NOW` input (ISO 8601 with the local UTC offset). The prompt instructs it to
  turn relative phrasing — "before 4:30pm today", "tomorrow 9am", "in 2 hours" —
  into an absolute ISO 8601 timestamp it can hand to an agent that takes a due
  date (e.g. a reminder's `DUE_DATE`), instead of passing a vague phrase or
  guessing the date. Pairs with reminder agents that expose a due-date input.

- 385a892: Inbox triage failure-path hardening.

  Two fixes so a failure no longer leaves the operator stuck or chasing dead links:

  - **Transient triage crashes auto-retry instead of stranding the thread.** A
    crashed triage run (provider hiccup, worker dispatch race, network) now
    retries once with a short backoff before posting a terminal note, and the
    thread is always left `awaiting_user` so it stays actionable. A fresh reply
    or "ask triage" refreshes the retry budget.
  - **Run-failure inbox alerts only mention Temporal when there's a real workflow.**
    The note always links the `/runs/<id>` page; it now offers a Temporal UI deep
    link (and the "ran on Temporal" wording) only when the run reached a durable
    workflow (`temporalRunId` set). Setup failures that never dispatched a
    workflow no longer send the operator hunting for a `sua-node-…` execution
    that was never created.

- 830744d: De-monolith the inbox triage prompt: shared kernel + per-source playbooks.

  The triage agent's prompt had grown to one ~550-line block mixing shared
  mechanics (voice, action-proposal rules, the `<plan>` output schema) with
  source-specific "what to recommend" guidance, so unrelated concerns shared one
  prompt and interfered. The prompt is now composed at run time from fragments on
  disk: a single `kernel.md` (the shared mechanics, one source of truth coupled to
  the route's `<plan>` parser) plus the one `playbooks/<source>.md` that matches
  the thread's source (run-failure / permission-request / cadence / manual),
  selected deterministically from the known `source` field — no classifier LLM and
  still one model call per turn. A thread now only sees its own source's guidance.
  Behavior is preserved; this makes triage far easier to maintain and extend (add
  or refine a source = edit one small file).

- 23ec105: Triage learnings: extractor + resolve trigger + approval UX (flag-gated).

  Second slice of cross-thread triage learnings (experimental). Adds the
  `inbox-learning-extractor` system agent and wires the loop end-to-end:

  - A new **Mark resolved** affordance + `POST /inbox/:id/resolve` route (finally
    wiring up the long-dormant `resolved` status). On resolve, `maybeExtractLearning`
    runs the extractor (gated cheapest-first: flag off → no-op; only run-failure /
    permission-request threads with real triage activity reach the one LLM call) to
    distill at most one durable lesson, stored as a `pending` learning.
  - The thread modal renders a **"Triage learned something"** card with Approve /
    Discard; `POST /inbox/:id/learnings/:lid/(approve|reject)` routes decide it.
    Approved lessons become retrievable; rejected ones are dead.

  Still dormant unless `SUA_EXPERIMENTAL_TRIAGE_LEARNINGS` is set, and learnings are
  not yet injected into the triage prompt (that lands in the final slice).

- 5164ba4: Triage learnings: consult approved lessons in the triage prompt (final slice).

  Flips cross-thread triage learnings from "stored" to "consulted". When a thread
  is triaged, approved lessons relevant to it (matched by agentId + source) are
  retrieved and injected as a numbered `RELEVANT_LEARNINGS` block in the triage
  prompt, with a new kernel section that frames them as advisory priors — they
  inform the recommendation but never authorize an action, and the live
  conversation is ground truth on conflict. Top-K capped with a byte budget.

  Still gated by `SUA_EXPERIMENTAL_TRIAGE_LEARNINGS`; with the flag off the input
  is empty and the kernel section no-ops. Completes the learnings loop
  (extract on resolve → approve → consult).

- 012eec4: Triage learnings: store + retrieval + flag (dormant plumbing).

  First slice of cross-thread triage learnings (experimental, off by default). Adds a
  `triage_learnings` table to InboxStore with `addLearning`/`getLearning`/`listLearnings`/
  `updateLearningStatus`/`deleteLearning` and a structured-retrieval query
  `listApprovedLearningsForTriage` (keys on agentId + source + scope, newest-approved first,
  capped). Lessons are deduped on a normalized form. Adds a generic `extractTaggedJson(raw, tag)`
  core helper (generalizes `extractPlanJson`) and the `isTriageLearningsEnabled()`
  (`SUA_EXPERIMENTAL_TRIAGE_LEARNINGS`) flag with the CLI config bridge. Nothing is wired into
  the inbox UI or triage prompt yet — that lands in follow-ups.

- d9e482e: Triage can now resolve a thread it has fully handled.

  When a thread is done — the operator says "thanks, that's all", or the request is
  fully answered with nothing left to run or diagnose — triage can close it itself
  with a new `resolve-thread` action instead of telling the operator to click
  Resolve. It sets the thread status to `resolved` synchronously (no agent runs),
  posts a short acknowledgment, and is excluded from the auto-follow-up trigger so
  closing a thread never spawns another triage turn. The kernel teaches strict
  guardrails: never resolve while a question is pending, an action is still
  running, or a reported problem hasn't actually been addressed.

- 0f62759: Inbox triage can now SEE an agent's latest run, and reports failures directly.

  Triage was blind to agent run outcomes, so when an agent in a thread failed it
  could only say "run it and see what happened" — the operator had to run the agent
  and paste the error back. Triage now receives `FOCUS_AGENT_RUN`: the latest run
  output of the agent the thread is about (the message target, or the most recent
  agent a thread action touched), including a "MOST RECENT RUN FAILED" block with
  the failing node and error. The kernel teaches triage to report the failure
  directly (node + error) and propose the fix, instead of asking the operator to
  re-run and report.

- e1d1a50: Inbox triage: confirm one side-effecting action before firing the next.

  When triage would propose several mutations in a single turn (e.g. "make a note
  AND set a reminder"), it now proposes only the first. Each proposed action
  declares an `effect` (`read` or `write`); the route keeps at most one `write`
  card per turn and holds the rest, surfacing a neutral "holding N more…" note.
  Once the operator runs the first write and it completes, the follow-up triage
  turn re-plans and proposes the next from the updated state. Read-only actions
  (catalog search, run analysis, list probes) still batch freely.

- 89294b9: Add `sua worker install-launchagent` for a durable, GUI-session worker (macOS).

  A detached daemon worker can't get the macOS Reminders TCC grant, so background
  agents using the Apple integration's reminder tools were denied. The new
  `sua worker install-launchagent` writes a user LaunchAgent that runs the worker
  in your GUI login session (via `launchctl bootstrap gui/$UID`), where macOS can
  surface the permission prompt and persist the grant across reboots — so
  scheduled/temporal reminder agents work. Paired with `uninstall-launchagent` and
  `launchagent-status`. The fully distributable fix (code-signing the runner) is
  captured in ADR-0026.

### Patch Changes

- fc97965: Inbox: the per-thread action cap now resets on each operator reply.

  The runaway-fan-out guard counted actions over the thread's whole lifetime, so a
  long, actively-driven debugging thread (build → run → analyze → fix → run → …)
  would eventually hit the 10-action cap and refuse to propose further steps even
  though the operator was actively engaging. It now counts actions since the
  operator's last message, so a fresh reply resets the budget — while an autonomous
  refire chain still can't fan out unbounded between replies. The skip note now
  explains that replying continues the thread.

- 47288d0: Inbox: the "approve YAML fix" card now appears when analyzing any agent.

  After agent-analyzer produced a corrected YAML, the auto-proposed `agent-editor`
  approve card was gated on `parsed.id === message.agentId`, so on a manual thread
  (no message agent) or when analyzing an agent other than the thread's, no card was
  created — triage kept saying "approve the queued fix" with nothing to approve.
  It now targets the corrected YAML's own agent id (resolving the fix target from
  the analysis, the same way #524 fixed analyzer dispatch), and only requires that
  agent to be installed.

- e5b3adb: Apple Notes: fail fast instead of hanging 30s when the worker lacks a GUI session.

  `note-create`/`note-read`/`lists` drive Notes.app via AppleScript. From a process
  without a GUI session or Automation grant (e.g. the background temporal worker),
  the Apple event blocks until the 30s spawn timeout ("produced no output"). The
  runner now wraps every AppleScript in `with timeout of 10 seconds` and maps the
  timeout (-1712) and not-permitted (-1743) errors to clear, actionable messages
  ("run it via sua worker install-launchagent", or "grant Automation access").

- df7b0c4: Clearer error when a tool node fails to resolve + multi-worker warning.

  When a node references a `tool:` that doesn't resolve (integration disabled via the
  experimental flag, not installed, or the worker running stale code), the executor
  reported the misleading "Shell node X has no command" / "not found in registry or
  store". It now says: tool "<id>" did not resolve — integration may be disabled, not
  installed, or this worker may be stale (restart it). `sua daemon status` also warns
  when more than one worker is polling the Temporal queue, since competing workers are
  a common cause of these flaky failures (a run lands on an ungranted/stale worker).

- dac2da8: Inbox dashboard-editor: resolve dashboards by name, and auto-link `/dashboards/` refs.

  Two fixes found dogfooding the new `dashboard-editor` action:

  - **No more duplicate dashboards.** add-tile/create now resolve a `DASHBOARD`
    given as a display name ("Morning Brief") to an existing dashboard
    (`user:morning-brief`) by id, slug, or case-insensitive name — instead of
    minting a near-duplicate `user:morning-brief-<ts>`. create is idempotent by
    name.
  - **Dashboard links are clickable.** `linkifyRefs` now auto-links bare
    `/dashboards/<id>` references in triage recommendations (it only handled
    `/runs` and `/agents`), and drops the `user:`/pack namespace from the link
    label so `/dashboards/user:morning-brief` reads as `morning-brief`.

- 8eb9563: Disabling a provider in Settings → LLM now also overrides node `provider:` pins.

  Previously the per-provider off switch only removed a provider from the default
  waterfall — an agent/node that explicitly pinned that provider (e.g.
  `provider: claude`) still ran it. Now a globally-disabled provider is off
  everywhere: `buildProviderChain` neutralizes a pin that names a disabled
  provider, so the node falls through to the first enabled provider instead. This
  makes "turn Claude and Codex off and run local-only" actually apply to every
  agent, including pinned ones. A pin to a provider that's simply not in the
  waterfall (but not disabled) still seeds the chain as before.

- 5828e49: Fix: inbox triage can analyze any agent, not just the thread's target.

  agent-analyzer's preflight node hard-requires AGENT_YAML, which the inbox route injected only from
  the thread MESSAGE's agentId. So on a manual thread (no agentId) — or when triage wanted to analyze
  a different agent than the thread's target, e.g. one it just built — the YAML was never injected
  and every analyzer run failed at preflight ("Process exited with code 1"). The route now resolves
  the target from an explicit `AGENT_ID` in the action inputs (falling back to the thread's agentId),
  injects that agent's YAML, and refuses up front with a clear message when no agent can be resolved
  instead of dispatching a doomed run. The triage kernel teaches setting `AGENT_ID` to the agent to
  analyze.

- 66322b9: Fix column sorting on the inbox archive view (`?status=dismissed` / `resolved`).

  The sort-header links on the dismissed/resolved archive dropped the `status`
  param, so clicking a column header bounced the operator back to the active
  inbox instead of re-sorting the archive in place. The header builder now
  preserves `status`, matching the store (which already sorted correctly).

- 4ee5f72: Home: inbox-first "Ask sua" CTA + a global top-bar "needs you" toast.

  The unified home had three competing action clusters in the upper-right — the old
  "Build from goal" / "Browse packs" header buttons, the Needs-you strip's "Open
  inbox", and the board's own controls. Now:

  - The header buttons are replaced by a single primary **Ask sua →** that opens a
    fresh inbox thread (`POST /inbox/new`). Build-from-goal still lives on /agents
    and the no-agents empty state.
  - The "needs you" signal moves off the home body into a global **top-bar toast**
    ("N need your reply →") shown in the top-bar empty space on every page whenever
    inbox threads await a reply (count from `/inbox/needs-you-count`). This removes
    the redundant "Open inbox" callout and tightens the home's vertical — the page
    now leads straight into the board.

- d28e40f: Inbox modal: don't yank the operator to the bottom when reading a tall widget.

  When an inline output widget (e.g. a cocktail card) is taller than the thread
  viewport, scrolling up to read its top was repeatedly fought by the poll-driven
  refresh, which swapped the DOM and forced a scroll-to-bottom every tick. The
  refresh now preserves scroll position and only follows the latest content when
  the operator is already near the bottom; the streaming-reply bubble does the
  same; and the post-refresh focus no longer scrolls the composer into view
  (`focus({ preventScroll: true })`).

- 9e274dc: Inbox search now finds resolved and dismissed threads.

  Searching the inbox only matched active threads — the default `list()` query
  excludes terminal (dismissed/resolved) statuses, and that exclusion applied even
  when a search query was present, so a thread you'd already resolved was
  unfindable. Search now spans every status when a query is given (the default,
  query-less view still hides terminal threads). An explicit `status=` filter
  still scopes results to that status.

- c253b1e: Inbox: triage can now summon an agent's widget into a thread.

  Activates the show-widget mechanism. The triage AGENT_CATALOG now carries a `hasWidget` flag
  (true when an agent has an inline output widget), and the triage kernel teaches when to propose
  `show-widget` ("show me X's output" → display the latest run read-only) vs `run-agent` ("run/refresh
  X" → execute). Dogfooded live: asking "show me the <agent> output" surfaces that agent's latest
  output widget inline as a card, with no re-run and no extra triage turn.

- 72f9cff: Inbox: stop triage from rendering an output widget twice in a thread.

  After triage ran an agent in a thread, the follow-up triage turn would
  often propose a `show-widget` action pointing at that same just-completed
  run — but the run-agent card already renders that run's widget inline, so
  the widget appeared twice. The engine now declines a `show-widget` whose
  latest completed run is already shown inline on the thread
  (`showWidgetWouldDuplicate`), and the triage kernel teaches not to
  show-widget an agent it just ran in the same thread.

- 12dd613: Inbox: Stop now halts the autonomous triage chain, not just one turn.

  The triage Stop/Cancel button only aborted the in-flight triage LLM run, but the
  runaway loop is driven by auto-approved actions (agent-analyzer → agent-editor)
  completing and refiring triage — so a fresh turn respawned right after Stop and
  the thread ran until the consecutive-turn cap. Cancel now sets a per-message stop
  flag that `maybeRefireTriage` and the auto-approve dispatch both honor, so the
  chain halts after the in-flight action; the flag is cleared when the operator
  replies. Stop also takes effect when the thing running is a sub-agent action
  (no triage run to abort), posting an acknowledgement note.

- 8f39b45: Clean up the inbox thread-actions UI (fork / retarget).

  Replaced the two free-text "agent id" boxes with a single labeled "Move to"
  dropdown listing installed agents by name, shared by the Fork and Retarget
  buttons (Retarget uses the submit button's formaction so one select drives both
  routes). The inbox AJAX form handler now honors a submitter's formaction. Clearer,
  no more typing exact agent ids.

- 34854da: Fix node-cron type import so the build survives the 4.5.0 bump.

  node-cron 4.5.0 ships a bundled type declaration whose default export no
  longer doubles as a type namespace, so `cron.ScheduledTask` stopped
  resolving (`TS2503: Cannot find namespace 'cron'`). Import `ScheduledTask`
  as a named type instead. Backward compatible with 4.2.1; unblocks the
  Dependabot prod-minor-patch bump.

- 86a2a0b: Refactor: extract the inbox triage/actions engine into its own module.

  Second of three behavior-preserving slices of the oversized inbox route file. The
  triage + action-execution + learning-extraction engine (runTriageAgent,
  runProposedAction, maybeExtractLearning, and the run/refire/auto-propose helpers) moves
  into `inbox-engine.ts`, with the runTriageAgent↔runProposedAction cycle kept internal to
  that one module. `inbox.ts` is now just the 20 route handlers + router wiring (925 lines,
  down from 2249; the engine file is 1355). `TRIAGE_AGENT_ID` moved to the shared leaf so no
  sibling module imports the router file (clean acyclic module graph). No logic changes;
  full suite unchanged at 2018 pass / 3 skip, and the live routes (list, respond→triage,
  fragment, action proposal) were smoke-tested.

- 69da6f8: Refactor: finish the inbox route-file split (drop shims, repoint tests, shape seams).

  Final slice of the inbox.ts refactor. Drops the temporary re-export shims and repoints the
  9 sibling test files to import directly from the new modules (inbox-shared / inbox-catalog /
  inbox-plan / inbox-widgets / inbox-engine), so inbox.ts now exports only `inboxRouter`.

  Also shapes the seams for the planned "inbox span of control" work: a module-map header on
  inbox.ts (route layer only — compose the siblings, don't regrow the god file), labelled route
  bands (read · lifecycle · conversation+triage · metadata · actions · learnings), and a
  doc-comment marking inbox-widgets.ts as the single in-thread output-widget boundary.

  No behavior change. inbox.ts: 3217 (pre-refactor) -> 938. Full suite unchanged at 2018 pass /
  3 skip.

- 6cf1ae2: Refactor: split the leaf helpers out of the oversized inbox route file.

  `packages/dashboard/src/routes/inbox.ts` had grown to 3217 lines. This is the first
  of three behavior-preserving slices: the pure/leaf helpers move into four cohesive
  sibling modules — `inbox-shared.ts` (http/util + shared constants + pure formatters),
  `inbox-catalog.ts` (sub-agent allowlist/catalog/input-enrichment), `inbox-plan.ts`
  (plan/action/link parsing + crash-recovery), and `inbox-widgets.ts` (thread view-data +
  in-thread widget assembly). `inbox.ts` re-exports the moved symbols so nothing else
  changes. No logic changes; full suite unchanged at 2018 pass / 3 skip. inbox.ts is now
  2249 lines; the engine extraction + shim cleanup follow.

- 5b9ddf1: Apple reminder-update: empty optional fields mean "leave unchanged".

  The `apple.apple.reminder-update` tool now omits `title`/`notes`/`dueDate` from
  the payload when they arrive empty, instead of forwarding `""` and blanking the
  field. Tool inputs come through as templated strings with no type coercion, so
  an "edit a reminder" agent that maps every field would otherwise erase the ones
  the operator didn't set. Now only the fields you actually provide are changed —
  which is what makes a single edit-reminder agent (reschedule / retitle / re-note)
  safe.

- e6c5ee7: Stop hostname changes from locking you out of your own secrets.

  The encrypted secrets store's fallback ("obfuscated") mode keyed off
  `hostname:username`. On macOS `os.hostname()` flips between e.g. `Mac-mini` and
  `Mac-mini.local` on network changes, which silently changed the key and made
  agent runs fail with a raw `unable to authenticate data` crypto error.

  The fallback now derives from a stable per-vault machine key (a random value
  stored 0600 next to the vault), so it no longer depends on the volatile
  hostname. Existing hostname-keyed vaults are read via the old seed and
  transparently re-keyed to the stable key on first read (self-heal) — no manual
  migration. When a vault genuinely can't be decrypted, the error is now
  actionable ("the machine identity that wrote it is no longer available… restore
  a backup, or `sua secrets migrate`") instead of a raw crypto failure. For real
  encryption (vs obfuscation), a passphrase is still the recommended path.

- edfc556: Clearer node-timeout errors when the machine slept.

  A node's wall-clock timer is suspended while the machine sleeps, so a 300s
  timeout could "fire" hours later and report a misleading "Timed out after 300s"
  on a run that never actually ran that long. The timeout message now detects when
  the elapsed wall-clock vastly exceeds the configured limit and annotates it
  ("limit 300s, but 3.7h elapsed; the machine likely slept...") so run detail
  explains the gap instead of implying a true hang. Operator Stop (cancellation)
  keeps the bare message.

- b8d2ecd: Fix: apply agent input defaults to `{{inputs.X}}` in builtin/generated tool nodes.

  The builtin-tool execution path resolved `{{inputs.X}}` templates against the
  caller's `--input` pairs only, ignoring declared input defaults — so a tool node
  templating a defaulted input received an empty string (e.g. a required field
  failing with "title is required"). Shell/LLM nodes already applied defaults via
  node-env; the tool path now uses the same `mergedInputs` merge, so defaults and
  required-input validation are consistent across node types.

- 98c9ce6: Fix triage reverting to an earlier goal when the operator pivots mid-thread.

  Inbox triage was anchored to the original message body (`MESSAGE_BODY`), which
  is frozen at thread creation. When the operator changed their mind partway
  through a thread, triage kept pursuing the first request and, on auto-follow-up
  turns, re-proposed stale actions (including ones that had already failed),
  ignoring the newer ask. Triage now receives the operator's latest message as a
  first-class `CURRENT_REQUEST` input that takes precedence over the frozen
  original, and the inbox-triage prompt no longer re-proposes failed actions the
  current request has moved past.

- 830744d: Slim and reorder the triage prompt to cut per-turn tokens.

  A measured triage turn was ~15.5K tokens, of which the runnable-agent specs
  (full input schemas, sent every turn) were ~47%. The specs are now compacted to
  the structural minimum triage actually needs — input names, types, required, a
  short truncated description — dropping the redundant agent-level prose (the
  catalog already carries it). That roughly halves the specs block (a measured
  turn dropped to ~12K tokens, -23%), with no loss of the input names triage uses
  to propose actions correctly. The prompt is also reordered so the static prefix
  (rules + catalog) leads and the live message + conversation trail, with a terse
  output reminder last — a cache-friendly layout that preserves instruction
  following.

- a1a3875: Triage can now see a whole run's output, not just the first ~2KB.

  `FOCUS_AGENT_RUN` (the latest run output triage answers from) was capped at 2000
  chars. A verbose data agent — an MLB scoreboard is ~8KB, a full slate of 15
  games — got sliced off after ~4 entries, so triage genuinely couldn't see the
  row the operator asked about ("did the Mariners win?" with the Mariners game
  deep in the payload). The cap is now generous enough (12KB, 14KB total) that a
  full data payload reaches triage intact, still bounded so a pathological dump
  can't blow the prompt (it truncates with an "open the run" pointer). The triage
  kernel also tells it to read the whole payload before answering a data question,
  and to link the run rather than guess when the output is genuinely truncated.

- 98c9ce6: Inbox: a reply over a pending proposed action now retires the card and re-plans.

  Previously, replying while a triage-proposed Run/Skip card was still pending did
  nothing — triage was suppressed until you manually skipped the card. Now a reply
  auto-retires any pending _proposed_ card (shown as "Superseded by your reply",
  attributed to triage rather than the operator) and immediately fires a fresh
  triage turn that plans against your latest message. Running actions are left
  untouched — they can't be safely cancelled mid-flight. Manual skips are now
  explicitly attributed to the operator.

- 370b6af: Refine the top-bar "needs you" badge + a readability/sizing pass on Home & Pulse.

  The global "needs you" toast is now a crafted, right-anchored pill: a soft-amber
  fill with a 1px amber border, a mono count, and a gently pulsing dot
  (reduced-motion-safe), grouped with the theme toggle in a `.topbar__right`
  cluster so it hugs the right edge instead of floating mid-bar. The label now
  pluralizes ("1 needs your reply" / "3 need your reply") and the toast announces
  via `aria-live`.

  Alongside it, a full readability/sizing pass across the dashboard: a new
  `--font-size-2xl` (28px) token plus reusable `.section-label` and `.stat-value`
  utilities, then every hardcoded `font-size` (the 7-12px label soup, the off-scale
  32px stats) and off-grid padding/margin in the stylesheets and view templates
  remapped onto the design tokens — Home, Pulse, Inbox (list/detail/modal), agent
  detail, nodes, and the output widgets. Only intentional values are left raw (the
  16px rem anchor, optical 1px nudges, relative `em` units).

- Updated dependencies [fc97965]
- Updated dependencies [47288d0]
- Updated dependencies [5b2d822]
- Updated dependencies [4f69867]
- Updated dependencies [64a42dd]
- Updated dependencies [71b5c69]
- Updated dependencies [e5b3adb]
- Updated dependencies [d35a509]
- Updated dependencies [df7b0c4]
- Updated dependencies [dac2da8]
- Updated dependencies [cbbb346]
- Updated dependencies [b2abd8d]
- Updated dependencies [8eb9563]
- Updated dependencies [5d7343b]
- Updated dependencies [5828e49]
- Updated dependencies [66322b9]
- Updated dependencies [4ee5f72]
- Updated dependencies [0fc9193]
- Updated dependencies [d28e40f]
- Updated dependencies [9e274dc]
- Updated dependencies [c253b1e]
- Updated dependencies [72f9cff]
- Updated dependencies [4975d63]
- Updated dependencies [12dd613]
- Updated dependencies [8f39b45]
- Updated dependencies [4c5c55e]
- Updated dependencies [34854da]
- Updated dependencies [4f63234]
- Updated dependencies [86a2a0b]
- Updated dependencies [69da6f8]
- Updated dependencies [6cf1ae2]
- Updated dependencies [5b9ddf1]
- Updated dependencies [e6c5ee7]
- Updated dependencies [b3700cd]
- Updated dependencies [edfc556]
- Updated dependencies [b8d2ecd]
- Updated dependencies [c37dfd4]
- Updated dependencies [ebedefd]
- Updated dependencies [385a892]
- Updated dependencies [830744d]
- Updated dependencies [98c9ce6]
- Updated dependencies [23ec105]
- Updated dependencies [5164ba4]
- Updated dependencies [012eec4]
- Updated dependencies [830744d]
- Updated dependencies [d9e482e]
- Updated dependencies [0f62759]
- Updated dependencies [a1a3875]
- Updated dependencies [e1d1a50]
- Updated dependencies [98c9ce6]
- Updated dependencies [370b6af]
- Updated dependencies [89294b9]
  - @some-useful-agents/core@0.25.0

## 0.24.0

### Minor Changes

- 96a11bb: Inbox thread usability (control-plane Phase 2): summary, reopen, fork, retarget.

  A thread is now a stable working surface, not just a transcript:

  - A derived **thread summary** block (goal / status / latest result / next step),
    computed from the thread's responses — no LLM call.
  - **Summarize** pins that summary into the transcript as a system note.
  - **Reopen** flips a resolved/dismissed thread back to open.
  - **Fork to agent** opens a new thread targeting a chosen agent, carrying the
    summary + `forkedFrom` provenance (original thread is untouched).
  - **Retarget** points the current thread at a different agent in place.

  Fork/retarget targets are installed non-system agents. New
  `InboxStore.updateMessage` patches a thread's agent link / context.

### Patch Changes

- 842dea8: Migrate core schemas to zod 4.

  `@some-useful-agents/core` now depends on zod 4 (4.4.3). The only breaking change
  that touched our code was `z.record(valueSchema)` → `z.record(z.string(), valueSchema)`;
  applied across the agent / tool / config schemas. Validation behavior is unchanged
  (full schema test suite green). The MCP server stays on zod 3 to match the
  `@modelcontextprotocol/sdk` types (its bundled `zod-to-json-schema` pins zod 3);
  the two never exchange zod schema instances, so the split is safe.

- Updated dependencies [96a11bb]
- Updated dependencies [842dea8]
  - @some-useful-agents/core@0.24.0

## 0.23.0

### Minor Changes

- 6d0e45a: feat: per-agent allowedSubAgents allowlist + picklist UI on /agents/:id/config

  Previously the only "sub-agents this agent may propose" allowlist was a
  hardcoded const in `routes/inbox.ts` (`TRIAGE_SUB_AGENT_ALLOWLIST` —
  `agent-analyzer`, `agent-editor`, `agent-catalog-search`) feeding the
  inbox-triage agent's `ALLOWED_SUB_AGENTS` input. Operators couldn't
  customize it without editing code.

  This PR adds a first-class `allowedSubAgents?: string[]` field on the
  Agent schema:

  - **Type + schema + YAML round-trip.** Added to `Agent`,
    `AgentVersionDag`, the Zod schema (with kebab-case validation), the
    YAML import/export, and the agent-store DAG serialisation.
  - **Runtime wiring.** `getSubAgentAllowlist` in `routes/inbox.ts`
    reads `triage.allowedSubAgents` first when set; falls back to the
    hardcoded system-agent list when undefined. Empty array = "text-
    only, no sub-agents allowed."
  - **New route.** `POST /agents/:id/allowed-sub-agents` saves a comma-
    separated `agentIds` list (validates kebab-case, drops self-
    references and duplicates) or accepts `clear=1` to revert to the
    platform default.
  - **Config UI.** New "Allowed sub-agents" card on
    `/agents/:id/config`: shows the current list as removable pills,
    warns when entries aren't installed, exposes "Pick agents…" /
    "Revert to default" buttons. A picklist modal (search + agent
    cards, mirrors the Add Tile pattern) lets the operator stage
    multiple additions before saving.
  - **Tests.** 6 new route tests cover save / dedupe / self-reference /
    empty list / clear / not-installed-warning paths. Full suite 1791
    passing.

- ddade0e: agent-analyzer: friendlier missing-AGENT_YAML error + outputWidget + signal.

  The analyzer used to fail at setup time with an opaque generic
  "missing required input" error whenever it was invoked without the
  dashboard's automatic YAML injection (manual run, scheduled trigger,
  programmatic call). The input is now `required: false` with an empty
  default, and a new `preflight` shell node runs first to validate it.
  On empty input the operator sees a one-shot human-readable message
  naming the three ways to supply the YAML — not a stack trace.

  Also adds the missing `outputWidget` (key-value with classification,
  summary, has_suggested_yaml, source_node) and `signal` (text-headline
  for Pulse), driven by a new trailing `summarize` shell node that
  emits a JSON envelope extracted from the analyze (or fix) output.

  Regression test in `agent-yaml.test.ts` locks in the preflight-first
  ordering + widget+signal declaration.

- 45b220b: New system agent: agent-catalog-search.

  The inbox triage agent can now answer "find me an agent that does X"
  by proposing a `run-agent` action targeting `agent-catalog-search`.
  The dashboard auto-injects a JSON snapshot of every installed
  non-system agent as `AGENT_CATALOG`, so the LLM has the full picture
  without needing any file or grep tool. The search agent returns up to
  5 ranked matches with a one-line `why` for each.

  This unblocks discovery-style triage flows that previously dead-ended
  ("No suitable agent is available in the current allowlist") because
  triage's allowlist only knew about analyzer + editor. Triage's prompt
  now includes a short agent guide describing when to propose each
  allowlisted sub-agent.

- b9c3c1b: Agents expose a created-at timestamp; the catalog can answer "what's the newest agent?".

  `Agent.createdAt` is now populated from the `agents` table on read. The inbox
  agent-catalog snapshot includes `createdAt`, sorted newest-first, so
  `agent-catalog-search` can answer recency questions ("newest / most recently
  added agent") definitively instead of guessing at list order. Inbox triage now
  routes those questions to the catalog search.

- 4720543: fix(core,dashboard): apple-foundation-models reaches the schema + every UI dropdown

  Follow-up to #416. The provider was added to the LlmProvider union and
  spawner registry, but five other sites still hardcoded only
  `['claude', 'codex']`:

  - **agent-v2-schema.ts** — Zod `z.enum(['claude', 'codex'])` on the
    agent-level and node-level `provider` fields. Any agent YAML with
    `provider: apple-foundation-models` would fail schema validation
    before reaching the executor. Now driven by `PROVIDER_IDS` so new
    providers register through one place.
  - **dashboard/routes/versions.ts** — `VALID_PROVIDERS` set + the
    agent-llm save handler's `'claude' | 'codex'` cast both refused the
    new provider. Now sourced from `LLM_PROVIDERS`; error message
    enumerates the full set.
  - **dashboard/views/agent-detail/config.ts** — the per-agent LLM
    defaults card's provider select listed only claude + codex. Apple
    FM was reachable via per-node pin (llm-options.ts) but the
    agent-default UI couldn't pick it.
  - **core/node-catalog.ts** — `llm-prompt` / `claude-code` node docs
    said `'claude' | 'codex'` in the type string and "Run an LLM
    (Claude or Codex)" in the description.
  - **dashboard/views/settings-llm.ts** — intro paragraph still claimed
    "Rate limits, auth failures, and other errors stay on the same
    provider" after PR #415 expanded `shouldFallback` to include both.
    Now reflects the post-#415 policy.

  No new tests — existing 1785-test suite covers the schema + route
  paths via the bundled apple-foundationmodels-prompt agent and the
  node-spawner tests added in #416.

- 22e4023: feat(core): apple-foundation-models LLM provider (on-device, system option)

  Adds `apple-foundation-models` as a third LLM provider alongside
  `claude` and `codex`. Runs entirely on-device via Apple's
  `SystemLanguageModel` / `FoundationModels` framework — no API key, no
  network. macOS 26+ with Xcode CLT (`xcrun`) required.

  **How it works:** A tiny Swift runner ships embedded in
  `packages/core/src/apple-foundationmodels-runner.ts`. On first use
  (`ensureAppleRunner`) we write the source to `~/.sua/runners/`,
  compile with `xcrun swiftc -parse-as-library`, and cache the binary +
  a source-hash sidecar. Subsequent invocations hit the cache. On non-
  macOS hosts or hosts without `xcrun`, the bootstrap returns
  `unsupported` without raising and the LLM waterfall falls through to
  the next provider.

  **Spawner shape:** The runner reads `PROMPT` + `SYSTEM_PROMPT` from
  its environment (not stdin or argv) and prints a single JSON line
  `{ status, response_text, model_name, error_message }`. The new
  `LlmSpawner` fields `resolveBinary`, `buildEnv`, `promptEnvVar`,
  `classifyResult`, and `simulateStream` are all opt-in extensions that
  keep the claude / codex spawners unchanged. `status: "unavailable" |
"unsupported"` map to `binary_missing` so the waterfall falls through
  to the next provider when the host can't actually run the model.

  **Simulated streaming.** Apple FM has no native token-delta stream,
  but the dashboard's typewriter UX expects `output_chunk` events.
  After a successful run the spawner chunks the response text into
  ~30-char pieces and emits synthetic `output_chunk` events at ~8 ms
  intervals (capped at ~1.5 s total). Same code path as real streaming
  on the client.

  **System agent.** The existing `apple-foundationmodels-prompt` user
  agent (which compiles Swift + runs the binary directly via shell
  nodes) is now bundled in `agents/examples/` as a system agent so it
  ships with sua. It demos the underlying mechanics; new agents can
  just set `provider: apple-foundation-models` on any `llm-prompt`
  node and skip the boilerplate.

  **Dashboard:** Per-node provider select (`llm-options.ts`) and the
  `/settings/llm` chain editor (`settings-llm.ts`) now list the new
  provider. Probe results show "reachable" on macOS hosts that compile
  the runner, "unavailable" elsewhere.

- c4f57a1: Auto-detect CSP-blocked image hosts and offer one-click "Allow" on the
  agent config page.

  The dashboard's per-agent CSP `img-src` allowlist is empty by default,
  so a freshly-installed widget that loads an external image (e.g.
  `apod.nasa.gov`) renders broken until the user copies the offending
  hostname from the console into the agent config form. This PR closes
  that loop: a small client listener (`csp-img-report.js.ts`) catches
  `securitypolicyviolation` events filtered to the `img-src` directive,
  finds the owning `.pulse-tile[data-agent-id]`, and POSTs `{agentId,
host}` to `/api/img-block-report`. The new `BlockedImgHostsStore`
  records the pair (with a count + last-seen timestamp). The agent's
  **Config → Permissions** card now shows a **Recently blocked** panel
  above the textarea with one-click pills — clicking `+ apod.nasa.gov`
  hits the existing `/permissions/allow-host` endpoint and clears the
  suggestion.

  Best-effort throughout: missing store, malformed hosts, IP literals,
  and offline POSTs are all silently dropped — the page-render path
  never fails because telemetry is unavailable.

- 63aa99c: feat(dashboard): "Build from goal" honors an optional LLM provider pin

  The Build-from-goal modal now exposes an "LLM provider" select that
  defaults to "Use system default (waterfall from /settings/llm)" and
  offers every registered provider (claude, codex, apple-foundation-
  models). When the operator picks a provider, the chosen id pins the
  head of the waterfall for every llm-prompt node in the surveyor /
  drafter / designer chain. The global fallback chain still applies on
  classified failures (binary missing, timeout, quota, auth, rate-
  limit) — the pin says "try this first," not "use only this."

  Threaded through:

  - `build-from-goal-modal.ts` — new `<select id="build-provider">` with
    every `LLM_PROVIDERS` entry.
  - `build-from-goal.js.ts` — appends `provider=…` to the POST body.
  - `POST /agents/build` + `POST /agents/draft-one` — validate against
    `LLM_PROVIDERS`, pass through.
  - `startBuildSession` + `startDraftOneSession` accept `provider`,
    persist as `session.providerPin`.
  - `kickoffAgentRun` gains a `providerPin` arg; when set, clones the
    agent and stamps every `llm-prompt` (or legacy `claude-code`) node
    with the pin via a new `applyProviderPin` helper. Non-LLM nodes
    (shell, file-write, control flow) are unchanged.
  - Drafter retries + designer kickoff read `session.providerPin` so
    the pin survives the full build flow.

  Unset → existing behavior (each node inherits its declared provider,
  the agent's default, or the global primary).

- ceadf1e: Codex spawner: per-event streaming parallel to Claude (PR 4.5).

  Parallel to PR #404 — extends `codexSpawner` to opt into
  `codex exec --json` and forward the structured event stream into
  the inbox SSE pipeline. Triage replies running on codex now stream
  into the typewriter bubble shipped in PR #405 instead of arriving
  all at once after `addResponse`.

  **Changes** in `packages/core/src/node-spawner.ts`:

  - `buildArgs` adds `--json` so codex emits a JSONL event stream
    instead of raw prose.
  - `parseProgress` handles the codex shape (sampled live):
    - `turn.started` → `turn_start`
    - `item.completed` with `item.type=agent_message` → `output_chunk`
      carrying the full `item.text`
    - `turn.completed` → `turn_complete` with `usage.output_tokens`
      as the turn-count proxy
    - Other event types (thread.started, future tool_use, reasoning,
      etc.) are silently skipped.
  - `extractResult` walks back to the last `agent_message` item and
    returns its text — `--json` makes stdout JSONL, so the previous
    identity passthrough would have stored the raw event stream as
    the run's `result`. Falls back to raw stdout if no
    agent_message line is found (defensive for future event shapes).

  **Caveat (same as PR #404 plan).** Codex emits the full assistant
  text in a single `agent_message` item, not token-by-token deltas
  like claude's `--output-format stream-json`. So the typewriter
  reveal with codex feels like "whole reply arrives ~RTT before
  turn.completed" rather than ChatGPT-style streaming — still a
  visible win over the prior "reply lands at addResponse time"
  behavior, just less dramatic.

  **Live-verified end-to-end** with codex as waterfall primary:
  posted a reply, observed `triage:token` event over the SSE stream
  carrying the full plan JSON before `triage:complete`. The dashboard
  typewriter bubble renders the chunk live.

  13 new codex unit tests covering buildArgs flags, all parseProgress
  branches, agent_message preference in extractResult, raw-stdout
  fallback. 1863 tests pass (+13).

- a1fa57e: Resume an interrupted DAG run in place.

  `executeAgentDag` accepts `options.resume`: given an existing run id, it reuses
  that run's completed node executions (reloading their outputs), clears any
  incomplete node rows, and continues from the first unfinished node instead of
  starting over. This is the foundation for durable Temporal runs (B2) — on a
  worker/activity retry the run picks up where it crashed. No behavior change for
  normal runs. New `RunStore.clearIncompleteNodeExecutions`.

- 2425945: Dashboard crash logging: stack traces + signal names in `dashboard.log`.

  Before this PR, `dashboard.log` only contained the startup banner. If
  the dashboard hit an uncaught exception, an unhandled promise rejection,
  or any route threw, the process died with no trace — operators saw
  "daemon status: stopped" and an empty log.

  Now:

  - A 4-arg Express error middleware (`error-middleware.ts`) catches any
    route that throws synchronously or via `next(err)`, writes a
    timestamped line to stderr (`[ts] ERROR METHOD PATH → STATUS: msg`
    - full stack), and responds with a 500 that points at the log
  - The CLI `dashboard start` command registers
    `process.on('uncaughtException')` and `process.on('unhandledRejection')`
    handlers that write `FATAL ...` lines before exiting 1
  - Shutdown signals name themselves: `dashboard shutting down (SIGTERM)` /
    `(SIGINT)` so the log distinguishes graceful stops from crashes

  The daemon supervisor already pipes stderr to `dashboard.log`, so
  nothing changes operationally — the contents just become useful.

- cb9553d: Auto-backfill `permissions.imgSrc` from outputWidget template at agent
  create/upsert time.

  The drafter prompt teaches the LLM to declare `permissions.imgSrc` for
  external image hosts, but the field is optional and the LLM
  occasionally forgets — leaving the user with a broken-image tile on
  Pulse + a CSP error in the console.

  `AgentStore.createAgent` / `upsertAgent` now run a defense-in-depth
  static-analysis pass: any `<img src="https://HOST/…">` in
  `outputWidget.template` has its hostname extracted, baseline CSP
  hosts filtered out (img.youtube.com, i.vimeocdn.com), and the union
  merged into `permissions.imgSrc` before persistence. Wildcard entries
  the drafter declared (e.g. `*.unsplash.com`) are preserved — the
  analyser can't infer those. Idempotent — re-saving an agent whose
  hosts are already declared doesn't bump the version.

  Belt-and-suspenders with the runtime inline-allow card (#377): every
  new draft now ships with correct permissions; existing agents pick up
  the backfill on their next save. The card stays as the catch-all for
  late-binding images and edge cases.

- 2f5741a: Improve-layout: wireframe preview + layout-quality pills.

  The plan view now renders a 4-column wireframe mockup above the Top
  agents list. Each cell shows the agent title, the planner's chosen
  size, tileFit indicator (↕ grow / ⇵ scroll), and pinned height when
  set. System tiles get a dashed border to distinguish them. The
  preview is a `<details open>` so users can collapse it.

  Suggestion pills gain three layout-quality intents — **Remove gaps**,
  **Make tables scrollable**, **Compact everything** — that drive the
  planner to use `suggestedSize` / `suggestedTileFit` /
  `suggestedHeight` aggressively. They appear ahead of the existing
  agent-curation pills (Group by topic, Rank by reliability, etc.).
  Max suggestions bumped from 5 to 6 so the new pills don't crowd out
  the popular ones.

- 462e223: Inbox triage can now propose running `agent-analyzer` (the agent
  behind the "Suggest improvements" button) as a sub-agent action.

  When triage proposes `{type:'run-agent', agentId:'agent-analyzer',
inputs:{FOCUS:'…'}}` in its `<plan>`, the route auto-injects the
  failing agent's full YAML as `AGENT_YAML` and the most recent run
  output as `LAST_RUN_OUTPUT` — same enrichment the analyze route on
  the agent detail page uses. Triage only has to provide a one-sentence
  `FOCUS`; it doesn't have to thread the YAML through its prompt
  context. The agent is lazy-imported from `agents/examples/` on first
  call, so no manual install step is required.

  Hooks the inbox's action loop into a real, useful agent instead of a
  stub. Future allowlist entries can add their own per-agent input
  enrichment using the same pattern.

- 1bacb32: Inbox triage can now apply YAML fixes to agents, not just suggest them.

  After `agent-analyzer` completes inside an inbox triage action, the
  route extracts the `<yaml>...</yaml>` block from the analyzer's
  `analyze` (or `fix`) node output and auto-proposes an `agent-editor`
  action card with a unified diff against the agent's current YAML.
  The operator reviews the diff in-place, clicks Run, and the route
  commits a new version via `agentStore.upsertAgent` (undo via the
  agent detail page's version history).

  - New `agents/examples/agent-editor.yaml` — minimal stub documenting
    the contract. The actual write is performed synchronously inside
    `runProposedAction` (special-cased via `ROUTE_HANDLED_AGENTS`),
    not by dispatching the DAG.
  - New `transitionActionStatus` already in place from PR #388 gives
    the editor the same race-safe idempotent treatment as analyzer.
  - Validation: refuses NEW_YAML that fails `parseAgent`, refuses when
    parsed id doesn't match `AGENT_ID` (prevents accidental cross-agent
    edits).
  - Triage prompt updated to clarify: do NOT propose `agent-editor`
    directly — propose `agent-analyzer` and the route's auto-propose
    handles the rest.
  - Unified-diff renderer in the action card (hand-rolled LCS, ~50
    LOC, no new deps) with `+`/`-`/` ` line styling.

  Verified end-to-end in browser: demo-failing-agent → reply →
  analyzer proposed → run → editor auto-proposed with diff →
  run → demo-failing-agent committed at v2.

- 6569863: feat(dashboard): auto-approve trusted sub-agent chain from triage

  When triage proposes an action against a known-safe system agent
  (`agent-analyzer`, `agent-editor`, `agent-catalog-search`), the action
  card now transitions straight from `proposed` to `running` without
  waiting for an operator click. Anything outside this set still requires
  manual Run.

  The transition uses the same atomic `transitionActionStatus` pattern as
  the manual /run route, so a concurrent operator click no-ops idempotently.
  The Layer 1 commitment chip stays pulsing through the run; on completion,
  the existing `runProposedAction` path publishes the terminal
  `action:status` event exactly as it would after a manual click.

  Layer 2 of the triage follow-through plan
  (`~/.claude/plans/triage-follow-through.md`). Layer 3 (sub-agent
  completion re-invokes triage for a wrap-up turn) ships next.

- dba970d: Inbox: agents built from a thread are now real, runnable, and honestly reported.

  When triage built a new agent (e.g. "make me a random XKCD viewer"), the build
  ran but nothing committed it — `agent-builder` only designs and validates YAML,
  and the inbox action path skipped the commit the dashboard wizard does. The
  agent existed only as text in the run output, so `/agents/<id>` 404'd and triage
  would still claim it was "drafted" and link a dead URL.

  Three fixes:

  - **Auto-commit built agents (as drafts).** When an `agent-builder` action
    completes, the validated YAML is parsed and committed to the catalog as a
    draft (visible + runnable on demand, not live/scheduled until reviewed). A real
    `/agents/<id>` link is posted once it lands. An existing non-draft agent of the
    same id is never overwritten.
  - **No more fabricated links.** Triage `/agents/<id>` links are dropped unless the
    agent actually exists in the store, and the triage prompt no longer claims an
    agent exists before the system confirms the commit.
  - **Run what you just built, inline.** Agents built earlier in a thread become
    proposable, so triage can run them and stream output inline — gated on operator
    approval (they are not auto-approved).

- 5755df3: Inbox: bulk dismiss + better search, and live-updating direct threads.

  - Select multiple inbox messages and dismiss them in one action, with improved
    search over the message list.
  - Direct inbox threads now live-update as responses arrive, instead of needing a
    manual refresh.

  (Restores work that lived only on an unmerged branch; landed onto main as part of
  the inbox-branch consolidation.)

- bede673: Add CTA affordances to inbox triage replies.

  Triage can now attach an optional `ctaLabel` to a proposed action (so the
  dispatch button reads "Describe this agent" instead of the generic "Run") and
  an optional `links` array to its plan, rendered as link-CTA buttons under the
  reply. Link hrefs are validated against the sanitizer's URL allowlist (relative
  or http(s)/mailto only). Dispatch CTAs reuse the existing action pipeline, so
  they still run and update the conversation inline without a refresh.

- 4170a87: Inbox MVP — dashboard surface (PR 2/2 of the Inbox MVP).

  Wires the `InboxStore` from PR 1 into the dashboard:

  - Top nav gains an **Inbox** entry between Scheduled and Agents
    (`activeNav: 'inbox'`)
  - `GET /inbox` renders a priority-grouped list (High / Medium / Low
    sections) with row columns: agent, title, source, age, status.
    Mirrors the runs-list table pattern.
  - `GET /inbox/:id` renders a detail page with priority/source/age/status
    badges, the message body, a collapsible Context payload, and a
    placeholder for the conversation thread + recommendation that
    arrive in PR 4
  - `inboxStore` wired into `DashboardContext` (optional — booting
    without it renders the empty state)
  - New `SUA_INBOX_DEMO=1` env flag seeds one message per priority on
    boot so the UI is visible before producers are wired in PR 3.
    Disappears when PR 3 lands.

  The MVP is read-only. Producer hooks (failed runs, CSP-block
  escalation, cadence agent), mutation routes (dismiss / respond /
  triage), CLI verbs, and verification all ship in follow-up PRs.

- b42da56: Humanize timestamps and auto-link run/agent references in inbox messages.

  Bare ISO timestamps in message prose (e.g. `2026-05-30T04:15:41.198Z`) now
  render as `May 30, 2026 (3d ago)`, and bare `/runs/<id>` / `/agents/<id>`
  references become clickable links. Both run as pre-passes before Markdown
  rendering, so existing Markdown links and inline code are left intact.

- 10830bb: Render inbox message bodies as Markdown.

  Triage, user, and system messages, the producer summary, and action rationale
  now render through the Markdown pipeline (`renderMarkdownSafe`, wrapped in a
  scoped `.inbox-md` container) instead of plain escaped text — bold, code,
  lists, links, and headings display properly in conversations. Output is still
  sanitized, so raw HTML stays inert.

- d2f44ae: Add a zero-dependency Markdown renderer for chat/message bodies.

  New `renderMarkdown` / `renderMarkdownSafe` helpers in core render the small
  Markdown subset used in conversations (bold, italic, inline + fenced code,
  links, lists, blockquotes, headings, soft line breaks). `renderMarkdownSafe`
  composes the renderer with the existing HTML sanitizer as the trust boundary,
  so output is safe to inline. This is the foundation for rendering inbox triage
  messages as formatted text instead of plain escaped strings.

- 57853de: Add markdownToText for clean one-line previews.

  New `markdownToText` helper in core reduces Markdown to single-line plain text —
  unwrapping links to their label, dropping emphasis/code/heading/list/quote
  markers, and collapsing whitespace. Foundation for de-noising the `/inbox`
  list-row previews (which currently show raw Markdown syntax).

- 49b4d7c: Inbox modal: preserve selections + triage now dispatches CSP permission edits.

  Two fixes bundled:

  1. **Selection-preserving polls.** The modal polls every 1.5s and used
     to replace `content.innerHTML` unconditionally, destroying any
     text the operator had highlighted in the conversation (e.g.
     copying triage's reply) and pulling focus out of the composer.
     The poll now skips the DOM swap entirely when the operator is
     actively interacting — focus inside the modal or a text selection
     anchored inside it — and just reschedules the next tick.

  2. **Triage dispatches CSP-block permission requests.** Previously the
     triage prompt told operators to open Config → Permissions and
     edit the agent by hand. Now it routes csp-block messages through
     the existing analyzer → editor pipeline: it proposes
     `agent-analyzer` with a surgical FOCUS that names the exact host
     to add to `permissions.imgSrc`, which emits a minimal YAML diff
     and auto-proposes an `agent-editor` action card for one-click
     approval. New OUTPUT FORMAT example covers the
     apod.nasa.gov / demo-astro-tile case verbatim.

- 4d80c00: Inbox modal: thinking indicator now shows after Post reply, timeline
  no longer scrolls behind the composer, witty waiting labels rotate.

  Three fixes bundled — both bugs surfaced live while building the
  streaming UX (plan path B, PR 1 of 4):

  1. **Thinking indicator never appeared after Post reply.** PR #397's
     `userIsInteracting()` skipped the DOM refresh whenever focus was
     inside the modal. Post-reply the textarea clears but focus stays
     in it, so the refresh would silently skip forever — the operator
     saw nothing happen and couldn't tell whether triage was running
     or had crashed. Refresh only worked on full page reload.
     `userIsInteracting()` now treats an empty focused textarea/input
     as NOT interacting (no caret position to wipe, no in-progress
     text). Selections and non-empty inputs still suppress refresh,
     so the original "don't wipe text selections" guarantee from
     PR #397 holds.

  2. **Timeline avatars scrolled behind the composer.** The composer
     uses `position: sticky` but the timeline avatars carry
     `z-index: 1` so they punch through the rail line. Without an
     explicit stacking context, the avatars from the last messages
     bled through the sticky composer on long conversations.
     Composer now gets `z-index: 2` on top of its solid background.

  3. **Witty waiting labels.** The thinking indicator now rotates
     through a curated phase-aware label set: triage thinking gets
     "Pondering…", "Distilling tokens…", "Marinating thoughts…",
     "Cogitating…", etc; action-running gets "Dispatching…",
     "Crunching…", "Tracing call graph…"; verifying gets
     "Double-checking…", "Sanity-checking…". 2s cadence with a 220ms
     cross-fade. `renderThinkingIndicator` gains a
     `data-thinking-phase` attribute so the right label set is used.
     The action-card running state picks up the same affordance.

- 64efb83: Pin a "Needs you" section at the top of the inbox.

  Threads awaiting your reply (status "Your turn") now float into a dedicated
  "Needs you" section at the top of `/inbox`, ordered longest-waiting-first, so
  what needs an operator reply is always first. They're removed from the main
  list (no double-listing), and the now-redundant "Reply to triage" banner
  suggestion is dropped; the suggested-actions banner points at the section
  instead of showing misleading "all resolved" copy.

- a8d6750: Inbox is now the primary productivity surface: tighter nav, gridded
  list with inline preview, suggested-next-actions banner, favorited
  threads rail, + New conversation button, and a vertical timeline
  modal with a pinned composer.

  - **Top nav reorder**: Inbox moves to the leftmost position. Scheduled
    moves into the Agents sub-nav (joins Tools / Nodes / Runs / Packs).
    No URL changes — `/scheduled` still works.
  - **/inbox shell**: two-column grid with a collapsible "★ Favorited"
    left rail (state persisted in `localStorage`), a `⚡ Suggested next
actions` banner above the list (deterministic counts of
    high-priority / untriaged / awaiting items; collapsible), and a
    priority-grouped main list of gridded rows.
  - **Inline preview**: every row gains a chevron that toggles a body +
    context-payload preview in place with an "Open thread" button. No
    modal needed for a quick triage glance.
  - **+ New conversation**: button in the page header. `POST /inbox/new`
    creates a `source: manual` row, returns `X-Inbox-Id` for AJAX, opens
    the modal on the new empty thread; first reply auto-fires triage.
  - **Modal timeline**: conversation rendered as a `<ul.inbox-timeline>`
    with a vertical rail line and avatar dots at each entry. The
    existing `.inbox-msg` / `.inbox-action` / `.inbox-action__diff`
    cards become typed objects on the timeline — no data-shape changes.
  - **Pinned composer**: textarea + actions row stick to the bottom of
    the modal so the reply box never disappears while scrolling long
    threads.

  Tests updated for the new shell; new tests cover `POST /inbox/new`
  (AJAX 204 with `X-Inbox-Id`, plain-form 303, empty-title fallback)
  and the favorited rail. 1789 tests pass.

- 7b02df8: Inbox modal: optimistic reply UI + double-submit guard.

  Operators were double-clicking Post reply during the network +
  LLM-kickoff window and getting duplicate "You" messages in the
  conversation. The disable-on-submit only fired in the current event
  loop and didn't survive `refresh()` re-rendering the form, so the
  second submit slipped through to the route.

  Two fixes:

  1. **In-flight guard.** `data-inflight="1"` on the form is checked at
     the very top of the submit handler — a duplicate submit (rapid
     double-click, Enter-then-click) is dropped before fetch fires.
     The flag clears on success and failure so legitimate retries
     after a failed POST still work.

  2. **Optimistic reply.** For the Post-reply path, the modal JS
     echoes the operator's message into the timeline immediately:
     a `<li>` matching renderConversationEntry's structure with a
     `data-pending="1"` marker, italic + 0.55 opacity styling, "You ·
     Sending…" meta. The textarea clears, the viewport scrolls to
     the new entry. On success, refresh() replaces the placeholder
     with the canonical server-rendered entry; on failure, the
     placeholder is removed and the textarea text restored so the
     operator can edit and retry without losing their input.

- 784becb: Inbox: triage can request permission to run an agent instead of dead-ending.

  Previously, when an installed agent hadn't been granted `inboxRunnable`, triage
  would refuse ("I can't run X from this thread") and the operator had to go find
  the agent's Config toggle. Now triage may propose running such a "candidate"
  agent, and the dashboard renders it as a one-click **"Enable & run"** card:
  approving it grants `permissions.inboxRunnable` to the agent (revocable from its
  Config) and runs it in the same step, with output rendered inline.

  The grant only happens on explicit operator approval — candidates are never
  auto-run — and is scoped to installed local/community agents (never system
  agents).

- 0099381: Inbox UX polish pack: row signal column, resizable modal, copy
  button on conversation turns, dismiss-aware empty state, and
  read-only archive view.

  **Right-side row signal.** Raw snake_case status badges
  (`awaiting_user`, `open`, `triaged`) replaced with human labels
  ("Your turn", "Open", "Triaged", etc.). "Your turn" gets the warn
  (amber) badge variant plus a subtle left-edge accent on the row —
  the only state that demands a click stays loud, the rest fade. Age
  and status now live in one signal cell on the right so the eye
  scans them together. Modal status badge picks up the same
  vocabulary.

  **Resizable modal.** Drag the bottom-right gripper to grow the whole
  modal. The composer stays pinned at the bottom; the conversation
  timeline gets the extra room. Replaces the prior `resize: vertical`
  on the textarea (which expanded just that one cell — not what
  operators reached for).

  **Copy button on conversation turns.** Each user/triage/system entry
  gets a "Copy" affordance in its meta row, invisible until the row
  is hovered. Clicking copies the message body via
  `navigator.clipboard.writeText` (with a textarea-select fallback for
  older browsers). The label briefly switches to "Copied" / "Copy
  failed" and the button picks up an ok/err color for 1.5s.

  **Dismiss audit trail + dismiss-aware empty state.** Dismissing via
  the modal now hard-reloads the inbox page so the suggestion banner
  counts, priority group headers, and favorited rail all stay in
  sync. An "Inbox cleared" empty-state copy replaces the generic
  "Nothing in your inbox" when there's terminal-state history,
  acknowledging the cleanup work and offering the archive link. A
  quiet "View N dismissed / resolved →" footer link sits below the
  active list whenever the archive isn't empty.

  **Read-only archive view.** `?status=dismissed` and `?status=resolved`
  on `/inbox` show the terminal-state rows under a muted header with
  a "← Active inbox" back link, so operators can review or confirm
  what they just cleared.

- bb521bd: Show an always-visible one-line preview on every inbox row.

  Each `/inbox` row now renders a clean one-line preview of the latest activity
  (avatar + role + de-markdowned snippet via `markdownToText` + humanized dates)
  directly under the title, so the inbox is skimmable without expanding each row.
  The chevron still expands the full detail panel (proposed actions, context,
  tags, Open-thread). Fixes raw Markdown (`**bold**`, `[x](/agents/y)`, ISO
  timestamps) leaking into list previews.

- a2abb92: Inbox: run agents in a thread and see their output rendered inline.

  - New per-agent `permissions.inboxRunnable` opt-in. Triage can propose running
    any installed local/community agent that declares it, approval-gated.
  - Completed inbox action results now render the agent's output widget **inline**
    in the thread (with a "Raw result" fallback), instead of just a text preview.
    Inline widget images are gated by the agent's CSP image-host allowlist, with a
    one-click "Allow host" affordance when a host is blocked.
  - Agents auto-committed from an inbox build are now stamped `inboxRunnable: true`,
    so "build me an agent, then run it" works inline in a single thread without an
    extra install step.

  (Consolidation: supersedes the thread-scoped inline-run heuristic shipped in #464
  with the first-class `inboxRunnable` capability model.)

- 23dcf9d: Inbox: in-place modal + Slack-style triage conversation.

  Dogfood feedback: "doesn't feel fluid to have to go to a new page load
  to have a conversation about the current row, and I'd like the triage
  agent to join the thread." A previous take stalled because the modal
  polled on a `triageRunId` marker that races the dag-executor — when
  the executor's run-store row landed after the modal's first refresh,
  polling stopped and the agent's reply never appeared.

  This PR:

  - **Single sortable grid** (Priority / Source / Agent / Title / Age /
    Status) replacing the three priority-grouped tables. Click any
    column header to sort; the active column shows ↑/↓. Priority and
    Source render as colored badges (warn/info/muted) so high-pri and
    run-failure rows pop visually.
  - **In-place modal** opens on row click — no page navigation. The
    `<a href="/inbox/:id">` link still works as a fallback for
    right-click "open in new tab" and no-JS users. Esc / backdrop /
    Close all dismiss.
  - **Slack-style conversation thread**: avatar + name + timestamp +
    body per entry, colour-coded by role (YOU teal, TRI info-blue,
    SYS muted). New entries on each fragment refresh get a one-shot
    `inbox-msg--new` slide-in animation. The conversation pane
    auto-scrolls to the bottom when new content lands.
  - **Animated "thinking..." indicator** with three pulsing dots
    (Slack-style typing). Replaces the previous static text.
  - **Reliable polling**: the modal force-polls for 30s after every
    Reply / Ask-triage submit, in addition to honouring the
    `data-triage-pending="1"` marker. The server-side fragment also
    reports pending when the latest response is a user reply <30s old
    with no later triage/system reply — covers the unavoidable race
    between POST returning 204 and the dag-executor's run-store row
    appearing.
  - **`agents/examples/inbox-triage.yaml`** — `source: examples`
    system agent. Single llm-prompt node; takes message + context +
    conversation as inputs; emits `<plan>{messageId, recommendation,
verifyHint}</plan>` parsed by the route (mirrors layout-planner
    pattern; no new built-in tool, no SSRF whitelist).
  - **`POST /inbox/:id/triage`** inserts a synthetic "Asked triage to
    take another look" user marker before kicking off the agent, so
    the operator's action is visible in the thread.
  - **Dual-mode mutation routes**: 204 with no body for AJAX (modal
    fetch), 303 redirect for plain form posts (fallback page).
  - 16 route tests cover sort, fragment rendering with avatars,
    pending-indicator derivation, all three mutation routes in both
    modes, and synthetic-marker insertion on /triage.

- 1ccb34d: Inbox conversation SSE: structured event bus + EventSource client.

  Plan path B, PR 2 of 4. Replaces the 1.5s fragment poll for active
  conversations with a server-sent-events stream so action card
  transitions and triage replies land at network RTT instead of poll
  cadence. The fragment poll stays as a fallback when SSE is
  unavailable or disconnects.

  **Event bus.** `packages/dashboard/src/lib/inbox-event-bus.ts` —
  in-memory pub/sub keyed by `messageId`. Each channel keeps a
  50-event ring buffer for `Last-Event-ID` replay; a 5-minute idle GC
  drops abandoned channels. Listener errors are swallowed so one bad
  subscriber can't starve the rest.

  **SSE endpoint.** `GET /inbox/:id/events` in
  `packages/dashboard/src/routes/inbox-events.ts`. Standard SSE
  headers (`text/event-stream`, `Cache-Control: no-cache, no-transform`,
  `X-Accel-Buffering: no`), 2KB initial padding to defeat proxy
  buffering, 15s heartbeat. Honors `Last-Event-ID` for reconnect
  catch-up. Cookie auth (EventSource sends same-origin cookies
  automatically).

  **Publish hooks** in `routes/inbox.ts` at every lifecycle sync point:
  user reply persisted → `message:created`; `runTriageAgent` start →
  `triage:started` + `state(thinking)`; triage reply persisted →
  `triage:complete` + `state(done)`; each proposed action card →
  `action:created`; every action status transition (running, skipped,
  completed, failed, refused) → `action:status`.

  **Client.** `inbox-modal.js.ts` opens an `EventSource` per modal,
  listens to all event types, and schedules a single `refresh()` per
  animation frame on any event (the SSE notification is the wake-up
  signal; canonical state still comes from `/fragment`). A 20s
  watchdog forces a fragment refresh if no events or heartbeats
  arrive, keeping the UI consistent even when SSE proxies misbehave.

  PR 3 will start emitting per-token `triage:token` events from the
  claude CLI; PR 4 will start patching DOM incrementally for those.

  Tests: 14 new bus tests covering publish/subscribe semantics, ring
  buffer overflow, Last-Event-ID replay, idle GC, throwing-listener
  isolation. 4 new SSE route tests covering wire format, auth, 404,
  and Last-Event-ID replay. Total 1841 pass (+18).

- e83b3ea: Inbox: star + tags + search/filter + sticky modal header.

  Dogfood feedback: the modal title + body scrolled off-screen while the
  conversation grew, and there was no way to find a specific thread
  without scrolling the list.

  - **`InboxStore` schema**: adds `starred` (boolean) and `tags_json`
    (JSON array) columns to `inbox_messages`. ALTER TABLE migrations
    are idempotent so existing installs pick them up. New helper
    `normalizeTags` lowercases / dedupes / sorts / drops invalid
    entries (must match `^[a-z0-9][a-z0-9_-]{0,31}$`).
  - **`InboxStore.list`** gains `q` (full-text across title, body,
    agent_id, AND any conversation response body), `starred`, and
    `tag` (exact lowercase match, not substring) filters. Starred
    messages always sort above non-starred at the same priority.
  - **`InboxStore.setStarred` / `setTags` / `listAllTags`** new
    methods.
  - **Routes**: `POST /inbox/:id/star` (toggle / explicit value),
    `POST /inbox/:id/tags` (comma-separated input, normalized
    server-side). `GET /inbox` reads `?q` `?starred` `?tag` query
    params; all live in the URL so filtered views are bookmarkable.
  - **List view** gains a filter bar (search input + Starred-only
    checkbox + All-tags dropdown), a star column, and tag chips on
    each row's title cell. Chips link to `/inbox?tag=…` for one-click
    filtering.
  - **Modal**: the title + meta + tags + details + context wrap in
    `.inbox-detail__header` which uses `position: sticky` so the
    conversation thread scrolls below an always-visible header. Star
    toggle lives in the meta row; tag editor sits beneath the meta.
    Both forms POST via the existing modal `fetch` interceptor —
    in-place updates, no page reload.
  - 36 new tests across the store (10 for star/tags/list-filters) and
    routes (~10 for filter rendering + the two new mutation routes +
    list-row + fragment rendering).

- 762574f: Inbox store foundation — SQLite-backed queue for "needs your attention".

  First of a 5-PR sequence (this is the MVP base; the dashboard UI lands
  in PR 2). Adds `InboxStore` in core with:

  - `inbox_messages` table keyed by id, with priority (high/medium/low),
    source (run-failure / permission-request / cadence / manual),
    status (open → triaged → awaiting_user → verifying → resolved, plus
    `dismissed` as terminal), and a `dedupe_key` UNIQUE column so
    producers can fire-and-forget without state
  - `inbox_responses` table for per-message conversation threads
    (role: user / triage / system), used by later PRs
  - Public API: `add`, `list`, `get`, `findByDedupeKey`, `updateStatus`,
    `dismiss`, `addResponse`, `listResponses`, `clear` — mirrors the
    canonical pattern from `BlockedImgHostsStore` / `LayoutHintsStore`

  `list()` default-orders by priority (high first via CASE expression,
  since alphabetical sort would put low before medium) then created_at
  DESC, and default-excludes `dismissed` and `resolved` so the queue
  shows only active work.

  Producers, dashboard UI, top-nav entry, triage system agent, CLI verbs,
  and verification loop all ship in follow-up PRs. The schema is locked
  now (including unused-in-MVP columns like `triage_run_id` and
  `recommendation`) to avoid migrations.

- adf70b5: InboxStore: sortable list + derived last-activity timestamp.

  Foundation for the inbox queue UX pass (PR 1 of 2). Adds:

  **`ListMessagesOpts.sort` + `dir`.** New `InboxSortKey` union
  (`priority` | `status` | `age` | `title` | `agent`) and
  `InboxSortDir` (`asc` | `desc`). Default sort stays
  priority-then-last-activity-desc so existing callers see no
  behavior change.

  **`InboxMessage.lastActivityAt?: number`.** Derived at `list()`
  time via a correlated `MAX(inbox_responses.created_at)` subquery,
  falling back to the message's `created_at` when no replies
  exist. Drives the queue's "Age" column under default sort and
  the explicit `?sort=age` case. `get()` and other single-row
  reads leave it undefined (no join cost on the hot path).

  **ORDER BY composition** via `buildOrderBy(sort, dir)`. All sorts
  tie-break by last-activity desc so results are stable when the
  primary key has duplicates. Starred messages float to the top
  regardless of sort. `agent` sort puts unagented rows last
  regardless of direction so they don't crowd the head of the
  list. Unknown keys fall back to priority semantics.

  Adds 9 new store tests covering: lastActivityAt derivation +
  fallback, default sort (priority desc + activity bump), `age`
  sort both directions, `status` sort with "Your turn" first,
  `title` sort case-insensitive, `agent` sort with nulls-last,
  starred-pinning, unknown-key fallback. 1873 total tests pass
  (+10 — 9 new + 1 from the existing dashboard tests picking up
  the lastActivityAt field).

  PR 2 wires the route + view to honor the new sort knobs, drops
  the priority-group cards, adds the sticky sortable header, and
  rebuilds the expanded preview as an activity strip.

- bc062ce: feat(inbox): auto-rename "New conversation" threads from first reply

  When the operator posts the first reply on a manual-source thread that
  still carries the default `"New conversation"` title, the route now
  replaces the title with a single-line, ellipsized version of the body
  (up to 60 chars). Threads created with an explicit title are
  preserved; subsequent replies never re-rename; non-manual sources are
  untouched.

  fix(dashboard): Add tile click no longer triggers Chrome "Leave site?"
  guard. The agent-card click handler in `add-tile-modal.js.ts` called
  `form.submit()` directly, which bypasses the form's `submit` event —
  so `widget-layout.js`'s edit-mode beforeunload guard never got a
  chance to clear `intentionalNav` and Chrome's generic dialog stacked
  on top of the legit POST. Switched to `form.requestSubmit()` (same
  fix pattern as the inbox Cmd/Ctrl+Enter handler).

- 5448687: Inbox streaming: per-token capture from Claude CLI to SSE bus.

  Plan path B, PR 3 of 4. Extends the SSE pipeline so triage replies
  stream text chunks live instead of materializing all at once when
  the DAG completes. PR 4 will hang the typewriter reveal off these
  events.

  **Core change.** `claudeSpawner.parseProgress`
  (`packages/core/src/node-spawner.ts`) now inspects the `content`
  array of every `assistant` event from the `--output-format stream-json`
  output. Each text chunk emits an `output_chunk` SpawnProgress with
  the actual text in `message`. Tool-use content still produces
  `tool_use` events. Empty assistant events fall back to `turn_start`
  ("Claude is responding…") so the UI keeps an alive signal.

  **Decoupling hook.** New optional `DagExecutorDeps.inboxOnProgress`
  forwarder. The dag-executor's existing progress collector
  synchronously calls it (alongside the DB `progressJson` write)
  with `{nodeId, progress}`. Errors swallowed so a misbehaving
  adapter can't break a run. Core knows nothing about the bus.

  **Dashboard adapter.** `runTriageAgent` passes an `inboxOnProgress`
  that filters `output_chunk` and republishes as `triage:token`
  SSE events with `{nodeId, chunk, at}` payload.

  Live-verified: with claude as the waterfall primary, posting to
  /inbox/:id/triage produced a `triage:token` event over the SSE
  stream with the assistant's full plan JSON chunk before the
  `triage:complete` event fired. Codex still doesn't stream per-token
  (parseProgress returns null) — out of scope for this PR; future
  work can wire it in the same shape.

  8 new parseProgress unit tests covering text deltas, tool-use,
  text+tool-use priority, empty assistant events, empty text deltas,
  result events, top-level tool_use, unknown event types. 1850 tests
  pass (+9).

- 5e9689a: Inbox toolbar + modal polish — tighter, denser, fewer competing
  visual elements.

  **Toolbar** (`/inbox` upper-right):

  - Drops the bordered card around the filter group; controls sit on
    the page background.
  - Search input becomes a single 32px-tall pill with inline `⌕` icon
    and `×` clear button; submits on Enter and 350ms debounced input.
  - "Starred" checkbox → chip toggle (active state filled, inactive
    outlined). Auto-submits on change.
  - "All tags" → unstyled select inside a `# tags` chip. Auto-submits.
  - Apply button removed entirely.
  - `Clear` link renamed to `Reset` for consistency with other
    toolbars.

  **Modal** (per-thread):

  - `×` close button in the top-right corner; the separate "Close"
    link at the bottom-right is gone.
  - Title row tightened: title + star only. Source label removed
    (it's implicit in the agent/run links and surfaced on the list).
  - Meta row consolidated: priority dot + status badge + agent link +
    run link + age (right-aligned). Replaces the old loose flex of
    pills and timestamps.
  - Tags now render as pills with inline `×` to remove; an
    always-present "Add tag…" input appends on Enter. Replaces the
    textarea + Save tags button.
  - "DETAILS" and "CONTEXT PAYLOAD" headings removed — body lands
    directly; context becomes a small `▸` disclosure.
  - "Reply" label dropped (placeholder is enough).
  - Footer consolidated to ONE right-aligned row: `Ask triage`,
    `Dismiss`, and `Post reply` cluster together so the eye finds the
    primary action in a predictable spot. The primary button reaches
    the textarea form via `form="..."` so the composer + actions can
    occupy distinct visual zones without nesting.
  - Grid-row unification: list-view rows and the modal share the same
    priority-dot + agent/run-link vocabulary, and the group headings on
    the list lighten (no uppercase, no raised background, no hard
    bottom border) so they read as section labels rather than
    competing chrome.
  - Empty-body conversations (manual `+ New conversation` threads with
    no seeded body) hide the `(empty)` placeholder so the modal opens
    clean until the operator's first reply lands.
  - Add-tag input renders as a dashed pill so it visually matches the
    existing tag pills instead of showing a bare borderless field with
    a heavy browser focus outline.

  All CSS uses existing design tokens. No schema or route changes.
  1808 tests pass.

- d938114: Inbox triage can now propose running sub-agents on your behalf.

  The `inbox-triage` agent learns about an `ALLOWED_SUB_AGENTS` allowlist
  and may include an `actions[]` array in its `<plan>` block. The
  dashboard renders each proposed action as a card in the conversation
  thread with Run / Skip controls — nothing executes until the operator
  clicks Run. Running an action invokes the target agent via
  `executeAgentDag`, streams the row through `proposed → running →
completed | failed`, and surfaces a result preview + run link. After
  the last proposed action resolves and at least one ran, triage gets a
  follow-up turn to summarize what came back.

  New: `action` response role, `InboxActionMeta` payload (stored in
  `inbox_responses.meta_json`), and routes `POST /inbox/:id/actions/:rid/run`
  and `/skip`. Modal polling extends to keep refreshing while any action
  is in `running` state. Hard cap of 10 actions per message guards
  against runaway proposal loops; out-of-allowlist or malformed actions
  land as `system` refusal notes.

  The v1 allowlist is hardcoded to `suggest-improvements` (intersected
  with installed agents at runtime).

- cd970d2: inbox-triage: auto-refresh the triage agent itself from bundled YAML.

  PR #398 added auto-refresh for the SUB-agent allowlist (analyzer,
  editor, catalog-search) but `inbox-triage` itself was left out. So
  operators who installed inbox-triage before PR #395 — which added
  the VOICE section telling the model to write the recommendation AS
  the assistant reply, not as stage directions — kept seeing
  "Reply directly with X: ..." prefixes on every triage turn, even
  after running the latest dashboard build.

  Extracts the diff-and-refresh logic into `ensureSystemAgentCurrent`
  and calls it for the triage agent at the start of `runTriageAgent`.
  Same diff trigger: refresh fires when the installed exported YAML
  differs from `agents/examples/inbox-triage.yaml` on disk.

- 52043c5: Let inbox triage answer catalog questions directly.

  The triage agent now receives a trimmed installed-agent catalog (newest first,
  with descriptions and install dates) on its own turn, so questions like "what's
  the newest agent and what does it do?" are answered immediately — named,
  described, dated in human form, and linked to `/agents/<id>` — instead of
  dispatching a catalog-search round-trip and hedging. The prompt also instructs
  triage to write Markdown, link runs/agents, humanize dates, and offer link CTAs.
  Genuine capability/topic search still dispatches agent-catalog-search (with the
  full catalog).

- f73a8fc: feat(dashboard): triage commitment chip + Cmd/Ctrl+Enter to send

  **Triage no longer promises prose-only work.** The `inbox-triage` prompt now
  forbids commitments like "I'll draft that for you in a few minutes" — every
  promise must either propose an `<actions>` entry that does the work, or
  honestly route the operator to the right tool when no agent can. When triage
  DOES propose an action, it also emits a short `commitmentSummary` string
  (e.g. "searching catalog for trivia agents") that the modal renders as a
  pulsing pill next to the status badge. The chip stays alive while any of
  the proposed actions are still in proposed/running state and clears once
  they all terminate. Plan-envelope schema, route parsing, and SSE
  `triage:complete` payload all carry the new field; existing replies without
  a `commitmentSummary` render exactly as before.

  **Cmd+Enter (Mac) / Ctrl+Enter (other) sends the reply.** A keydown delegate
  on the modal catches the shortcut inside any `textarea[name="body"]` and
  calls `form.requestSubmit()` on its enclosing `data-inbox-modal-form`. The
  Post reply button gains a `title="Cmd/Ctrl + Enter"` tooltip for
  discoverability. Plain Enter still inserts a newline.

  First layer of the triage follow-through plan
  (`~/.claude/plans/triage-follow-through.md`). Layers 2 (auto-approve trusted
  chain) and 3 (sub-agent completion re-invokes triage) close the rest of
  the "did you finish?" loop and ship as separate PRs.

- 945b236: feat(dashboard): cap consecutive auto-triage turns at 5

  Closes the runaway-loop risk Layer 2 introduced. The existing
  `maybeRefireTriage` (which already re-invokes triage after each
  sub-agent action resolves) now counts consecutive `triage` responses
  since the most recent `user` reply. When that count hits 5, instead of
  firing another triage turn we post a system note ("Auto-follow-up
  paused after 5 consecutive triage turns. Reply or dismiss to continue."),
  flip the thread to `awaiting_user`, and stop. The operator's next
  reply resets the counter so fresh user input always gets a fresh
  budget.

  Layer 3 of the triage follow-through plan
  (`~/.claude/plans/triage-follow-through.md`). The other half of Layer 3
  — passing sub-agent results to the follow-up triage turn — was already
  in place: `runTriageAgent`'s CONVERSATION snapshot includes each action's
  status and `resultSummary` (lines 1319-1328), so triage already sees
  what came back without any new input plumbing.

  Closes the "did you finish?" pain end-to-end:

  - Layer 1 (#411) — triage emits structured commitments; chip surfaces
    pending work in the modal header.
  - Layer 2 (#412) — trusted sub-agent proposals auto-approve to running.
  - Layer 3 (this) — sub-agent completion re-invokes triage to summarize,
    capped at 5 turns to prevent runaways.

- a387270: Inbox streaming: typewriter UI for triage replies.

  Plan path B, PR 4 of 4 — completes the streaming work. Triage's
  reply now paints into a live bubble as the LLM streams text,
  replacing the prior "wall of text materializes at LLM finish"
  moment with a ChatGPT-style incremental reveal.

  **Modal JS** (`packages/dashboard/src/views/inbox-modal.js.ts`)
  listens for three new SSE event types:

  - `triage:started` — creates a streaming bubble with the Tri avatar
    and a "Writing…" meta label. The server-rendered thinking
    indicator is removed so the operator doesn't see "Triage agent
    is thinking…" sitting above the live reply.
  - `triage:token` — appends `chunk` to the bubble's text. Chunks
    accumulate into a string queue and flush once per animation
    frame via `requestAnimationFrame` so a burst of tokens doesn't
    thrash layout. Uses `appendChild(createTextNode(...))` — never
    innerHTML — so any "<" or "&" in the model output renders as
    text, not markup. Auto-scrolls only when the operator was
    already near the bottom (preserves their reading position).
  - `triage:complete` — clears `data-streaming`, sets
    `data-settled="1"`. The blinking caret hides; the canonical
    fragment refresh that follows (via the existing onAnyEvent
    scheduler) replaces the bubble with the persisted entry,
    no flicker.

  **CSS** (`packages/dashboard/src/assets/screens.css`) adds the
  streaming caret — a black-vertical-rectangle pseudo-element after
  `.inbox-msg__text`, blinking at 900ms via `inbox-stream-caret`
  keyframes. Settled state hides it.

  Live-verified end-to-end: posted a reply, watched
  `bubble-text-len=582 streaming=true` at t=9s and
  `settled=true` at t=10s with the screenshot showing the bubble
  mid-write (avatar + "Writing…" meta + visible streamed text
  ending in `<plan>` `{`).

  1850 tests pass (no test changes — pure runtime behavior).

- fc32f65: Inbox queue: flat sortable list + right-side actions + activity-strip
  preview.

  PR 2 of 2 in the queue UX pass (PR 1 was #407: store-layer sort +
  last-activity). Replaces the priority-segmented layout with one
  flat list under a sticky sortable column header, reorders the row
  so star + chevron sit on the right next to the metadata they
  modify, and rebuilds the expanded preview as an activity strip
  showing the actual conversation signal.

  **Flat list.** Drops `renderGroup` and the priority-group cards.
  The priority dot stays on each row — that's the urgency cue at a
  glance. The (sorted) row order carries the rest.

  **Sticky sortable header.** Five column links — Priority · Title ·
  Agent · Status · Age — each render as a sort link that flips
  direction on click. The active column shows a `↑` / `↓` arrow;
  inactive columns are clickable but show no arrow. URL drives the
  sort state (`?sort=X&dir=Y`); active filters (`q` / `starred` /
  `tag`) are preserved through clicks. The chevron + star columns
  get no label.

  **Row layout reorder.** Operator feedback: "the grid row left side
  doesn't make sense - think it should be right side." Star and
  chevron move to the right. New grid template
  (`12px 1fr auto auto auto 24px 24px`): priority dot + title (+
  inline tags) on the left, agent · status · age · star · chevron
  on the right. Drops the `—` placeholder for missing agents —
  empty space reads as "no agent" without adding ink. The
  left-edge amber accent for `awaiting_user` stays.

  **Activity-strip preview** replaces the body-only excerpt:

  1. Latest non-action response (triage / user / system) with
     avatar + role + first ~160 chars (word-boundary truncation).
  2. Pending-actions summary chip when triage proposed actions:
     `▸ 1 proposed action: agent-catalog-search`.
  3. Context payload disclosure (only when present).
  4. Tag chips move from the title cell into the preview.
  5. Right-aligned footer: Open thread → · Source label.

  Empty cases: manual conversation with no replies shows an italic
  "No replies yet. Open the thread to start the conversation." with
  the Open thread CTA. The `(empty)` body sentinel from the store's
  NOT NULL workaround is suppressed (mirrors the modal's filter at
  inbox-detail.ts:135). Rows with no responses but a real body fall
  back to a body excerpt (~320 chars).

  **Route preview payload.** `GET /inbox` computes per-row
  `{latestResponse, proposedActions}` in one pass per row via
  `listResponses(m.id)` — cheap at the default ≤200 row page size.
  Walks responses from newest to oldest with an early exit once both
  signals are captured. If pagination grows the row count
  materially, fold into a bulk store helper that joins
  `inbox_responses` once.

  **Mobile fallback.** At <720px the priority + agent columns
  collapse on both the row and the sticky header. The chevron and
  star stay on the right so operators can still triage on phones.

  1873 tests pass (no behavior tests added — pure markup +
  ordering). Dogfooded live with `SUA_INBOX_DEMO=1`: flat list
  rendered, sort links navigated to the right URL with the right
  arrow indicator, activity-strip preview showed the system reply

  - proposed-action chip + Open thread footer.

- f403090: CSP-blocked images now show an inline "Allow this host" card on the tile.

  Building on #376 (which surfaces blocked hosts as pills on the agent
  config page), this PR closes the friction loop without forcing the user
  to navigate at all: when an `<img>` is blocked by the page CSP, a small
  themed card appears in place of the broken image with a `+ Allow <host>`
  button. Clicking it POSTs to `/agents/:id/permissions/allow-host`, adds
  the host to the agent's allowlist, and shows a Refresh button (the
  current page's CSP header is frozen for its lifetime, so a fresh
  document render is needed to pick up the new policy).

  Also fixes a latent bug in the existing CSP-violation listener
  (introduced in #376): for `img-src` violations Chrome sets `e.target`
  to `HTMLDocument`, not the offending `<img>` element, so
  `findOwningAgentId` never found the owning tile and nothing was ever
  reported in the wild. Now uses `e.blockedURI` to match against
  `<img>` `src` / `currentSrc` / `data-failed-src` to locate the
  element. Tests passed because they POST directly to the endpoint;
  the client capture wasn't actually firing until this fix.

  A tiny `securitypolicyviolation` buffer in `<head>` catches violations
  that fire during body parse, before the main script bundle at the end
  of `<body>` has registered its listener. The main listener drains the
  buffer on load.

- 57e08c4: Named dashboards: per-placement layout overrides.

  `DashboardSection` gains an optional `placements` map keyed by agent id —
  `{ size?, tileFit?, height? }`. The dashboard Improve-layout commit
  endpoint reads the planner's `topAgents` entries and writes per-section
  placements on the new layout, so two dashboards can size the same agent
  differently. The renderer applies placement on top of the agent-global
  `LayoutHintsStore` entry; any undefined placement field falls through to
  the hint, then to the agent's `signal.size` / `outputWidget.tileFit`,
  then to the renderer defaults.

  Backwards-compatible: existing dashboards without `placements` render
  exactly as before. Round-trips through the dashboard store.

- b924ade: Foundation for per-agent layout hints (size, tileFit, height).

  Adds a new `LayoutHintsStore` (SQLite-backed, decoupled from the
  versioned agent schema) and threads `suggestedTileFit` / `suggestedHeight`
  into the layout-plan schema. The Pulse renderer now reads hints through
  a fallback chain (`hint → signal/outputWidget → default`); no commit
  path writes hints yet, so this ships zero visible behaviour change.
  Later PRs teach the layout-planner agent to suggest tileFit/height and
  wire the Improve-layout wizard's commit endpoint to persist them.

- 1e8c77c: Improve-layout now persists per-tile size, tileFit, and height.

  The layout-planner agent is taught to emit `suggestedTileFit`
  (`grow` / `scroll`) and `suggestedHeight` (CSS pixels) alongside the
  existing `suggestedSize`. The Pulse "Apply" button forwards the
  planner's `topAgents` entries to the commit endpoint, which writes
  them into `LayoutHintsStore`. Pulse and named-dashboard renderers
  load hints in one batched lookup per page and let them override the
  agent's declared `signal.size` / `outputWidget.tileFit` defaults.
  Re-running Improve layout only overwrites fields the planner actually
  emitted — other hints are preserved.

  Named-dashboard per-placement overrides (so two dashboards can size the
  same agent differently) ship in a follow-up.

- 7661d89: fix(core): LLM waterfall now falls back on auth_required and rate_limited

  Pre-fix, the waterfall in `node-spawner.ts` only swapped providers on
  `binary_missing`, `timeout`, `quota_exceeded`, and `credit_exhausted`.
  A node pinned to claude with an expired session (`auth_required`) or a
  429 (`rate_limited`) returned a hard failure even when the operator
  had wired a multi-provider chain in `/settings/llm` — defeating the
  whole point of the waterfall.

  `shouldFallback` is now exported and returns true for those two
  additional categories. `other` stays excluded so unclassified errors
  still surface as real bugs instead of being silently masked by a
  provider swap. Five new unit tests cover the expanded policy.

- 11f7834: LLM fallback policy: when the primary provider fails with a
  recognized credit/quota/binary-missing/timeout error, node-spawner
  automatically retries the same prompt under a configured fallback
  provider. Operators configure both providers from a new
  `/settings/llm` page that also includes a Probe button for liveness
  checks and a "last fallback fired" status line.

  - New `LlmSettingsStore` (file-backed JSON at
    `data/.sua/llm-settings.json`) — `{ primary, fallback?, lastFallback? }`
  - New `classifyLlmFailure(SpawnResult)` buckets failures into
    `credit_exhausted | quota_exceeded | binary_missing | timeout |
rate_limited | auth_required | other`. Only the first four trigger
    a fallback; rate limits stay on the primary (transient), auth
    failures bubble up (operator action required), `other` is treated
    as a real bug we don't want to mask.
  - `spawnNodeReal` accepts an `llmSettings` snapshot in opts and
    retries with the fallback provider when applicable. The snapshot
    carries an `onFallback` callback that records telemetry back to
    the store so the settings page can show "fallback fired 3m ago on
    agent X because credit_exhausted."
  - `DagExecutorDeps.llmSettings` threads the snapshot through; every
    dashboard `executeAgentDag` call site (inbox, run-now, build,
    layout planners, widget-run, run-mutations) is wired up.
  - New `/settings/llm` route + view with primary/fallback dropdowns,
    Save button, Probe button (spawns each CLI with `--version`,
    reports reachable/failed inline), and a status panel for last
    fallback telemetry. New "LLM" tab in the settings shell nav.

  19 new tests covering store CRUD + the failure classifier.

- 7d308ec: Treat contract-violating LLM output as a fallback-worthy failure.

  A node can now declare an `outputContract` (`mustMatch` regex / `minChars`). When
  a 0-exit LLM result fails it — e.g. a weak fallback model returns no `<plan>`
  block — the provider waterfall now classifies it as a new fallback-worthy
  category `invalid_output` and escalates to the next (stronger) provider instead
  of accepting useless output. If every provider fails the contract, the run fails
  honestly instead of being a silent success. Opt-in: nodes without a contract are
  unaffected.

- 870aae9: Record and surface WHY each LLM provider was skipped in the fallback waterfall.

  When the LLM provider waterfall falls back (e.g. codex → apple-foundation-models),
  the per-attempt failure reason used to be discarded once a later provider
  succeeded. Each failed attempt is now captured (`{provider, category, error}`),
  persisted on the node execution (`provider_failures_json`), and logged to stderr
  (`[llm-fallback] agent/node: codex failed (timeout): …`). The run-detail node
  card now reads "ran on apple-foundation-models · codex (timeout) failed" with the
  full error in the hover, instead of a bare "codex failed".

- 71510dd: LLM provider waterfall + pinned-provider fallback fix.

  The previous one-primary + one-fallback model bricked runs in two
  common scenarios: (a) an agent or node pinned to a single provider
  (e.g. `provider: claude`) silently disabled fallback so any CLI
  outage took the run down with it; (b) the chain stopped after one
  hop even when more providers were available.

  Replaces both with an ordered waterfall.

  **Schema.** `LlmSettings.providers: LlmProvider[]` (ordered;
  `providers[0]` is the primary). The old `{ primary, fallback? }`
  shape is auto-migrated on first read. Empty chains are rejected — at
  least one provider must remain so every llm-prompt node has
  something to dispatch to.

  **Waterfall.** `spawnNodeReal` now builds a chain via the new
  `buildProviderChain(pinnedProvider, configuredOrder)` helper: the
  node's pinned provider (if any) goes first, then the configured
  global order follows, deduplicated. The loop walks the chain in
  order; on classified failures (credit / quota / binary-missing /
  hard-timeout) it advances to the next provider, fires per-hop
  telemetry, and continues. Rate-limit / auth / other errors still
  short-circuit the chain.

  **Telemetry.** `NodeExecutionRecord` gains `usedProvider` (the
  provider that actually produced the result) and `attemptedProviders`
  (CSV trail in order). The run detail page surfaces a "ran on codex ·
  claude failed" chip on node rows whenever the trail has more than
  one entry. `LlmSettingsSnapshot.onFallback` now fires once per hop
  with `from`/`to` instead of a single primary/fallback callback.

  **Dashboard `/settings/llm`.** Replaces the primary + fallback
  dropdowns with an ordered chain UI: rank, provider id + label,
  Primary/Fallback chip, Up/Down/Remove per row, plus an "Add
  provider" dropdown when not all known providers are in the chain.
  Routes split into `POST /settings/llm/add`, `/remove`, `/move`.

  **Tests.** New unit tests for `buildProviderChain` (5 cases
  covering: configured order with no pin, pin biases head, dedup, no
  config defaults to claude, pin survives empty config, three-provider
  order). Store tests rewritten for the new API plus three migration
  cases (v1 → v2, v1-without-fallback, v1 lastFallback preservation)
  and two defensive-parse cases for hand-edited v2 files.

- d8176e6: fix(mcp): expose dashboard-managed (v2) agents alongside filesystem (v1) agents

  `list-agents` only ever returned a single agent because the MCP server
  reads agents from filesystem YAML directories (`loadAgents`). Every
  dashboard-managed agent lives in the SQLite agent store (DB), not on
  disk, so they were all invisible to MCP regardless of their `mcp:
true` flag.

  This PR makes the MCP server consult both sources:

  - **AgentStore (v2, DB)** is the canonical source for dashboard-managed
    agents. Filter: `mcp = true` AND `status = active`.
  - **Filesystem (v1, legacy)** still works for pre-DB YAML files. DB
    entries win on id collision.
  - `loadMcpExposedAgents` now takes an options bag (`{ agentStore,
agentDirs }`) and returns a discriminated `McpAgentEntry` so the
    `run-agent` tool can dispatch v2 agents through `executeAgentDag`
    and v1 agents through the existing `provider.submitRun` path.
  - `startMcpServer` opens dedicated `AgentStore` + `RunStore` +
    `VariablesStore` handles against the same SQLite DB (safe under
    WAL, same pattern the dashboard + scheduler already use).
  - `list-agents` JSON output gains a `source: "v2" | "v1"` field so
    callers can distinguish dashboard-managed from filesystem-loaded.

  The `run-agent` tool now successfully starts v2 agents from MCP. Run
  results come back synchronously (v1 path) or wait for the DAG
  executor to complete and return the run summary (v2 path).

- e127cb9: feat(dashboard): node-discovery picklist on the add-node form

  Closes the "node discovery for flow building" item from
  `memory/project_next_features.md`: previously the add-node form
  showed 5 hardcoded quick-start patterns and a flat dropdown of
  every built-in tool, user tool, and invocable agent mixed together.
  Operators had to know what each entry did before they could pick.

  A new "Discover nodes…" button next to the Quick start patterns
  opens a search-driven picklist modal grouped by source:

  - **Quick patterns** — the existing `NODE_PATTERNS` set with
    pre-filled defaults
  - **Built-in tools** — `shell-exec`, `http-get`, `http-post`,
    `file-read`, `file-write`, `json-parse`, `json-path`,
    `template`, `csv-to-chart-json`, `llm-prompt`
  - **User tools** — agent-defined tools from the `toolStore`
  - **Invocable agents** — other installed agents (current agent
    excluded; active only)

  Each card shows name + description + the source-group chip + the
  toolId in mono. Search filters by name / description / id; group
  headers hide when all their cards are filtered out. Click a card →
  sets the existing `#node-tool-select` dropdown, dispatches change
  so the dynamic toolInput section re-renders, and pre-fills any
  declared defaults (for pattern cards). Click outside / press Esc /
  hit the × closes.

  Wiring:

  - New `views/node-discovery-modal.ts` builds the entries +
    renders the modal scaffold + cards.
  - New `views/node-discovery.js.ts` carries the open/filter/select
    client JS, added to the layout's bundled-scripts string.
  - `views/agent-add-node.ts` mounts the button next to the existing
    pattern strip and the modal at the end of the page body.
  - New CSS for the modal in `components.css` keyed off
    `.node-discovery__*`.

- 9e6a669: Pulse + dashboards: masonry-style packing eliminates grid voids.

  The 4-column Pulse grid used to lock every row's height to its tallest
  tile (with `align-items: start`), turning the space below shorter tiles
  into voids that belonged to the short tile's own grid cell —
  undrop-targetable, unfillable, visually ugly. Dragging a tile into a
  visual gap would either rearrange the layout or reject the drop.

  The grid now declares `grid-auto-rows: 8px` + `grid-auto-flow: dense`,
  and a small JS module (`pulse-masonry.js.ts`) computes `grid-row: span N`
  per tile from its rendered height. A 200px tile takes ~9 row-units, an
  1115px tile takes ~48. Columns pack independently (Pinterest-style),
  no voids. ResizeObserver re-packs on content height changes (image
  load, widget body swap, manual resize). MutationObserver re-packs when
  tiles are added/removed via drag-drop or planner Apply. Window resize
  also triggers a re-pack.

  `.pulse-tile--1x2` and `.pulse-tile--2x2` no longer declare
  `grid-row: span 2` — the row-span is computed. Their `max-height: 600px`
  cap is preserved so the planner's wide-and-tall intent still means a
  ceiling on height. Applies to named-dashboard `.pulse-grid` instances
  too — same packer, same triggers.

- 3e12b1d: Promote Scheduled to a top-level nav entry.

  The header now reads sua | Pulse | **Scheduled** | Agents | Settings |
  Help. `/scheduled` previously lived as a sub-tab under Agents, which
  made it hard to find — it carries cross-agent state (paused agents,
  next-run timing) that doesn't fit the per-building-block grouping.
  Dropping it from the Agents tab strip; promoting to global nav.

- d7914e8: Make the DAG node-spawn seam pluggable for alternate execution backends.

  `SpawnNodeFn` now receives the same `onProgress` / `signal` / `onSpawn`
  callbacks the in-process spawner gets, and `SpawnResult` carries an optional
  `usedWorkflowProvider` a backend self-reports. The executor copies that onto the
  node execution row and rolls it up to the run. This is the seam a Temporal-
  backed node executor plugs into; behavior is unchanged for the default
  in-process path.

- 810141a: Fix the "View in Temporal" deep link (no more 404).

  Durable per-run executions now persist their Temporal execution runId
  (`temporal_run_id`), so the run-detail "View in Temporal" link points at the
  real history page (`/workflows/sua-run-<id>/<runId>/history`) instead of a bare
  workflow id that 404s. Per-node Temporal runs (e.g. inbox-dispatched agents,
  which have no single run-level workflow) now land on the namespace's workflows
  list rather than a guessed `sua-run-<id>` that doesn't exist.

- 0059585: Durable v2 DAG runs on Temporal (provider layer).

  The Temporal provider gains `submitDagRun`, which runs a whole v2 DAG as one
  durable `sua-run-<id>` workflow: a long worker activity (`runDagActivity`) runs
  the existing executor against the shared store. If the worker crashes, Temporal
  re-dispatches the activity and it resumes the run from the last completed node
  (via `resume`). A failed agent returns normally and does NOT retry — only an
  infra crash re-dispatches. Not yet wired into the dashboard run paths (next PR).

- f3c4dd1: Failed Temporal runs raise an inbox conversation.

  A run that fails on a Temporal worker — or one orphaned because the dashboard
  died mid-run — now opens a `run-failure` thread in the dashboard inbox (one per
  run, deduped) so the triage agent notices instead of the failure dying silently.
  Local in-process failures don't raise one (they're visible to whoever triggered
  them) and operator-cancelled runs never do. The executor exposes a decoupled
  `onRunFailure` hook; the dashboard wires it (and covers boot-time orphan-reaped
  runs).

- df79938: Live progress for v2 DAG nodes running on Temporal.

  The node activity now heartbeats its full progress trail, and the dashboard-side
  spawnNode polls the workflow and re-broadcasts new progress events through the
  normal `onProgress` path — so `node_executions.progressJson` and the inbox
  "thinking…" token stream update for Temporal runs, at ~1s granularity. Final
  sub-second progress may be dropped; the run result is always captured.

- dd0e5cb: Run v2 DAG nodes on Temporal workers.

  When the dashboard is started with `--provider temporal`, multi-node (v2 DAG)
  agents now execute each node as a Temporal worker activity (one
  `sua-node-<runId>-<nodeId>` workflow per node) instead of in-process. The
  dashboard still orchestrates the DAG; node shell/LLM work is offloaded to the
  worker, made cancellable (the activity heartbeats), and shown in the Temporal
  UI. Runs and node executions are stamped `usedWorkflowProvider`.

  Declared secrets are read on the worker from the secrets file and never travel
  in the Temporal activity payload; non-declared sensitive env values are dropped
  before crossing to the worker (a payload-encryption codec to lift that is a
  planned follow-up). Durable whole-DAG-as-workflow orchestration is the next step.

- be68e97: Dashboard and MCP server honor the configured run provider.

  `sua dashboard start` and `sua mcp start` now accept `--provider <local|temporal>`
  (also respecting `SUA_PROVIDER` and `sua.config.json`) and route "Run now" /
  run-submission through that provider instead of always using the local one. The
  selected provider is shown in the startup banner, and an unreachable Temporal
  server fails fast with a clear hint instead of hanging. New operator guide at
  `docs/temporal.md` covers running Temporal in Docker and monitoring it via the
  Temporal Web UI.

  Note: this routes v1 single-node agents through Temporal; multi-node (v2 DAG)
  agents still run in-process. Executing v2 DAGs on Temporal is planned next.

- 10dad23: Route run-now through durable Temporal runs, with a per-agent backend control.

  Under `--provider temporal`, a v2 agent's run-now now submits a durable
  `sua-run-<id>` workflow (crash-survivable, resumes from the last completed node)
  instead of running in-process. A new per-agent `runOn` field (Agent config →
  "Execution backend": local / temporal / default) decides: `local` opts out,
  `temporal` or unset runs durably under a Temporal provider. Non-temporal
  providers always run local. Inline sub-flows stay in-process.

  This completes the B2 line: v2 DAG runs are durable end to end.

- 0589dfc: Manage the Temporal worker as a first-class service.

  The Temporal worker is now a managed `sua daemon` service: add `worker` to
  `daemon.services` or run `sua daemon start --service worker`. When
  `provider: temporal` is configured, `sua daemon start` also passes
  `--provider temporal` to the dashboard + MCP server so the whole stack agrees.
  New `scripts/temporal-up.sh` / `temporal-down.sh` bring the entire stack
  (Temporal server + dashboard + MCP + worker) up and down in one command.

  A new **Settings → Temporal** page shows the active run provider, the Temporal
  connection (address / namespace / task queue), and the worker's status with
  Start / Stop controls (managing the same daemon-tracked worker — the worker
  still runs on the host, never inside the web process).

- c16e607: feat(dashboard,examples): triage dispatches agent-builder with auto-injected catalogs

  Closes the gap flagged in PR #411: when the operator asks triage to
  "build me an X agent" and no installed agent matches a prior catalog-
  search, triage now proposes an `agent-builder` action instead of
  telling the operator to run `/build` themselves.

  ### What landed

  - `agent-builder` is now in `TRIAGE_SUB_AGENT_ALLOWLIST`,
    `TRIAGE_AUTO_APPROVE_AGENTS`, and `SYSTEM_AGENT_IDS`. The proposal
    auto-runs on emit (no operator click), the commitment chip pulses
    through the run, and catalog-search hides it from results so it
    isn't recommended as a generic match.
  - New `enrichAgentBuilderInputs` helper in `routes/inbox.ts` injects
    `AVAILABLE_TOOLS` (formatted tool catalog) + `DISCOVERY_CATALOG`
    (built via `buildDiscoveryCatalog` from agent + tool + template +
    dashboard + pack stores). Mirrors the `/agents/new` "Build from
    goal" flow's input shape so triage-dispatched builds see the same
    context as the dashboard button path.
  - `inbox-triage.yaml` prompt now documents `agent-builder` under the
    Agent guide:
    - Pass `GOAL` verbatim from the operator's request.
    - `FOCUS` is opt-in for genuine constraints only.
    - Auto-injection is called out so triage doesn't try to thread the
      catalogs through `inputs`.
    - Order-of-operations rule: propose `agent-catalog-search` FIRST
      when the operator names a topic, then propose `agent-builder`
      only after a confirmed miss (or when the operator explicitly
      asked for a fresh build).
  - Added an `agent-builder` example to the OUTPUT FORMAT block with
    the right `commitmentSummary` shape ("drafting trivia-night
    agent").

  After restart, triage stops bouncing operators to `/build` for
  "build me an agent" requests — Layer 2 auto-approves the proposal,
  the chip pulses while it runs, and Layer 3 wraps with a summary the
  operator can act on.

- 01731d6: feat(dashboard,examples): inbox triage honors a provider hint when dispatching agent-builder

  When the operator says "build it on apple" (or names any provider in
  the conversation), the inbox-triage prompt now emits an optional
  `PROVIDER` field in the action's `inputs` map. The route extracts it
  as a provider pin, strips it from the agent inputs (so input-
  resolution doesn't reject an undeclared key), and applies the pin to
  every llm-prompt node in the agent-builder agent via the
  `applyProviderPin` helper exported from build-orchestrator.

  Mirrors PR #422's "Build from goal" provider picker but driven from
  the conversation instead of a UI control. The global fallback chain
  in `/settings/llm` still applies on classified failures — the pin
  says "try this first," not "use only this."

  Triage prompt updates:

  - Maps loose phrasings: "apple" / "on-device" / "foundation models"
    → `apple-foundation-models`; "claude" → `claude`; "codex" /
    "openai" → `codex`.
  - Hard rule: omit `PROVIDER` entirely when the operator didn't name
    a provider. Never invent the hint.
  - New OUTPUT FORMAT example shows the shape.

  The validator drops PROVIDER if the operator didn't supply one or if
  the value isn't in `LLM_PROVIDERS`, so a malformed hint silently
  falls back to the system default chain.

- f927ac5: feat(dashboard): concurrent-triage guard — one in-flight turn per thread + don't auto-fire on pending actions

  Plan item #4 from
  `~/.claude/plans/triage-followups-2026-05-30.md`. Two races closed:

  **(a) Two triage runs racing on the same thread.** When triage was
  already running and an operator reply arrived (or a sibling tab hit
  `/triage`), `runTriageAgent` happily started a second run. Two replies
  would land out-of-order; message-status updates raced.

  `runTriageAgent` now checks `ctx.inboxTriageAbortControllers.has(messageId)`
  at the top and defers re-entry by adding the message to a new
  `ctx.inboxTriagePendingRefires` Set. The in-flight run's `finally`
  block drains the pending refire via `setImmediate` after clearing
  its own controller — so the operator's reply still gets a triage
  turn, just sequential instead of concurrent. The drain is gated on
  `!signal.aborted` so operator-cancelled runs don't auto-restart.

  **(b) Triage auto-firing while a proposed action is pending.** When
  triage proposed an action and the operator replied before the action
  ran, `POST /inbox/:id/respond` would auto-fire triage anyway —
  triage would then propose ANOTHER action or comment on the pending
  one. The action also might auto-approve and run concurrently with
  the fresh triage turn.

  `POST /respond` now skips the auto-fire when any action on the
  thread is in `proposed` or `running` state. The user reply is still
  recorded; the post-action `maybeRefireTriage` (which fires when all
  actions resolve) gives triage the full picture in one turn instead
  of two. Operator can still hit "Ask triage" explicitly to force a
  turn.

  **Set membership is idempotent** — N stacked re-entries collapse to
  one queued refire. The in-flight run only sees CONVERSATION as of
  its start time, so the queued refire ensures every reply gets a
  response.

  Tests: 4 new route tests cover (a)+(b). Full suite: 1839 passing.

- 2263802: inbox-triage: direct-voice prompt + stronger catalog-search trigger.

  The triage `recommendation` is rendered verbatim in the conversation
  thread, but the model sometimes emitted stage directions instead of
  the actual message — e.g. "Reply with a clarifying question before
  routing: ask whether they want…" or "shortlist request: ask what
  platform or directory they want the existing trivia agent from"
  instead of just asking the question or proposing the catalog search.

  Adds a VOICE section near the top of the prompt with bad-vs-good
  examples (first-person direct reply, no meta-narration about
  routing/shortlisting) and two new OUTPUT FORMAT examples: a
  clarifying question done right, and a catalog-search proposal for a
  concrete topic.

  Also strengthens the agent guide for `agent-catalog-search` (shipped
  in #393) so the model proposes it DIRECTLY when the operator names a
  topic ("trivia", "cocktail", "weather"), without first asking which
  platform or directory — the installed catalog IS the directory.

- 05d5549: Inbox triage: auto-refresh stale allowlist agents + clear error when dispatch target is missing.

  Two compounding bugs that broke the analyzer dispatch path shipped
  in #397:

  1. **Stale system allowlist agents.** The auto-import in
     `getSubAgentAllowlist` only fired when an allowlist agent
     (analyzer / editor / catalog-search) wasn't installed at all —
     never when the bundled YAML on disk had changed since install.
     Operators who installed `agent-analyzer` before PR #394 still had
     the pre-preflight version (`AGENT_YAML: required: true`, no
     preflight node) and any dispatch died at input resolution with a
     generic "Missing required input AGENT_YAML" — looking like an
     analyzer bug rather than a stale-install issue. Now compares the
     installed exported YAML against the bundled file and re-imports
     when they differ. Scoped to allowlist entries only; user agents
     are never touched.

  2. **Silent enrichment when target agent is missing.** When the
     inbox message referenced an agent that wasn't installed (e.g. a
     permission-request for `demo-astro-tile` on a fresh catalog),
     `enrichAgentAnalyzerInputs` silently left `AGENT_YAML` empty and
     the analyzer dispatch went through anyway — surfacing the same
     confusing "missing required input" rather than the real cause.
     Now the route refuses the dispatch upfront, sets the action card
     to failed with a clear refusalReason, and posts a system response
     to the conversation: "Can't dispatch agent-analyzer — the target
     agent <id> is not installed in this catalog."

- aded19a: feat(dashboard): stop button on the triage thinking indicator

  While triage is in flight, the modal's "Triage agent is thinking…"
  indicator now ships with a square stop button on the right edge.
  Clicking it aborts the underlying DAG run, kills any spawned LLM
  processes, marks the run cancelled, posts a system note ("Triage
  stopped by operator."), and re-enables the composer so the operator
  can send a new message immediately.

  Implementation:

  - New `inboxTriageAbortControllers: Map<messageId, { runId, controller }>`
    on `DashboardContext`. `runTriageAgent` now pre-generates the runId
    (via `randomUUID`), creates an `AbortController`, registers in both
    `activeRuns` (by runId) and `inboxTriageAbortControllers` (by
    messageId), and passes the abort signal into `executeAgentDag`.
    Cleared on completion in a `finally` block so even crashes don't
    leave stale entries.
  - New `POST /inbox/:id/triage/cancel` route: looks up the controller
    by message id, aborts it, calls `provider.cancelRun` as belt-and-
    suspenders, and force-finalizes the run + node executions if the
    executor didn't get to its own teardown before the response. Idempotent
    — missing entries (run already finished, dashboard restarted)
    return 204 with "Nothing to cancel."
  - View update in `inbox-detail.ts`: the thinking indicator now
    contains a `<form data-inbox-modal-form>` posting to the cancel
    route. Reuses the modal's existing submit interceptor so the
    fragment refresh after cancel is the same path tags / star / reply
    already use.
  - New `.inbox-thinking__stop` CSS: 28×28 square with a small filled
    square icon, hover state, sits at the end of the thinking row.
  - 3 new route tests: abort + cleanup (entries removed, run flipped to
    cancelled, system note inserted), idempotent no-op on a thread
    with no in-flight triage, 404 on unknown id.

- 82f8f30: Inbox typewriter: strip the `<plan>` envelope from the streamed
  bubble so the operator sees only the recommendation text.

  The triage agent's stream is the raw plan envelope
  (`<plan>{"messageId":"…","recommendation":"…","actions":…}</plan>`).
  The canonical persisted entry (post-`extractPlanJson`) shows only
  the `recommendation` value, but the streaming bubble was showing
  the raw envelope for the few seconds between `triage:token` arriving
  and the canonical fragment refresh swapping in.

  Fix: accumulate the full token buffer per turn, then on each
  animation-frame tick try to extract just the `recommendation`
  value (handles escaped chars including `\"`, `\\`, `\n`, `\t`,
  `\uXXXX`). Returns whatever partial value has been streamed up to
  the cursor, so the typewriter still paints incrementally. Falls
  back to the raw streamed text when the recommendation key hasn't
  arrived yet (envelope preamble) so non-plan responses still show
  something useful. Buffer resets on each new `triage:started`.

  Verified the parser correctness via five-case inline trace:

  - Full plan → recommendation text only
  - Mid-stream (no closing quote yet) → partial value as buffered
  - Early stream (no recommendation key yet) → null → caller falls
    back to raw streamed text
  - Escaped quote / newline → render as literal characters

- bf2c73a: Record which execution backend ran each run.

  Runs and node executions now carry a `usedWorkflowProvider` field
  (`local` | `temporal`) so you can tell where work actually ran. This is a
  distinct axis from the LLM provider (`usedProvider`, claude/codex/apple). The
  local and Temporal providers stamp it at submit time; v2 DAG runs record
  `local`. The runs list shows a `temporal` chip for Temporal runs and the run
  detail page shows a Backend row. Legacy rows read back as local.

- 0e378e3: Validate that shell `$UPSTREAM_<NODE>_RESULT` references point at a declared dependency.

  The executor only injects an upstream node's output as `$UPSTREAM_<NODE>_RESULT`
  for DIRECT `dependsOn` edges. A shell command that reads a transitive ancestor's
  output gets an unbound variable — which crashes the node under `set -u` (and
  silently yields empty output without it). This was a recurring LLM-codegen bug:
  agent-builder would wire a command to an ancestor it forgot to depend on, and the
  schema check only caught the `{{upstream.X}}` template form, not the shell env-var
  form.

  Agent schema validation now flags a `$UPSTREAM_<NODE>_RESULT` (or
  `${UPSTREAM_<NODE>_RESULT}`) reference whose node isn't a declared dependency (or
  doesn't exist), while leaving safe defaulted forms `${UPSTREAM_X_RESULT:-…}` alone.
  Because agent-builder's `validate` node runs this check, the builder's `fix` step
  now self-corrects this class of bug. Also fixes the bundled `conditional-router`
  example, which had exactly this latent bug (an empty "TECH ALERT:" output).

- b235bec: Output widgets: copy-to-clipboard and save-as-PNG controls.

  Two new opt-in widget control types an agent can declare on its `outputWidget`:

  - `copy` — a copy button (Material content_copy glyph + tooltip) that copies the
    rendered widget text to the clipboard.
  - `capture-image` — a button that rasterizes the widget to a PNG and downloads it
    (html2canvas, vendored locally and lazy-loaded; CSP blocks CDN scripts). Optional
    `filename`. Note: external images that don't send CORS headers may capture blank —
    a browser security limit, surfaced as a clear message rather than a blank PNG.

  Both are stateless, so they render in static contexts too (inbox inline widgets,
  pulse/home tiles) — not just the run/agent detail pages. Configurable from the
  output-widget editor's Controls section.

### Patch Changes

- e86bcd3: fix(core): apple-foundation-models spawner uses ESM import, not CJS require

  `appleFoundationModelsSpawner.resolveBinary` called `require()` to
  lazily load the runner module. The core package is ESM — `require`
  isn't defined at runtime — so every invocation of the Apple FM
  provider threw `ReferenceError: require is not defined` before
  reaching the runner. Replaced with a static top-of-file
  `import { ensureAppleRunner } from './apple-foundationmodels-runner.js'`.

  The "lazy load to keep the cold-path light on non-macOS hosts"
  justification didn't hold up — the runner module imports only
  Node built-ins (child_process, crypto, fs, os, path) that core
  already loads transitively. Eager-loading costs nothing.

- d81715d: Fix dashboard hanging on SIGTERM/SIGINT.

  The dashboard's graceful shutdown called `server.close()`, which only stops
  accepting new connections and waits for existing ones to drain. The inbox SSE
  stream and the 2s poll keep-alives never close on their own, so shutdown hung
  forever and the process became a zombie squatting on the port — surfacing as
  recurring "dashboard crashed on startup" (EADDRINUSE) errors. Shutdown now
  pairs `server.close()` with `server.closeAllConnections()` (Node 18.2+) to
  force-terminate the lingering sockets, so the dashboard stops promptly.

- 535314d: Require a structured output block from triage + catalog-search.

  The `inbox-triage` and `agent-catalog-search` system agents now declare an
  `outputContract` (`<plan>` / `<matches>`). If a provider returns 0-exit output
  without the required block — e.g. a weak fallback model that ignores the
  format — the waterfall escalates to a stronger provider instead of accepting it,
  and only fails the run if every provider whiffs.

- bf40edf: Fix inbox-built agents rendering literal `{ {outputs.X}}` in their widget.

  The template pipeline escapes `{{` → `{ {` to prevent re-expansion. The dashboard
  build wizard repairs this before committing (via `autoFixYaml`), but the inbox
  auto-commit path (agent built from a thread) skipped that repair, so the escaped
  form was persisted and the output widget rendered a literal `{ {outputs.X}}`. The
  inbox commit path now runs the same `autoFixYaml` repair the wizard does.

- 1cfa4ee: Inbox: fix the "Enable & run" grant note reading as if the run is still pending.

  The approve-to-run grant note said "Granted X… Running it now…", but it's posted
  after the action card (proposed earlier), so it renders below the already-finished
  run result. "Running it now…" then misled both the operator and the follow-up
  triage turn ("the run was just started, wait for the result") even when the run
  had already completed or failed. The note now states only the durable fact —
  "Enabled X to run from inbox threads — revoke in its Config tab" — and the action
  card remains the source of truth for the run's outcome.

- 1ab7d5f: Polish inbox links and modal scrollbar.

  Auto-linked `/agents/<id>` and `/runs/<id>` references now show the id as the
  link label (not the raw path), and all links in inbox messages and triage CTAs
  open in a new tab so following one keeps the inbox open. The modal's scroll
  container gets a thin, muted scrollbar instead of the heavy default slab.

- 9d728dc: fix(dashboard): escape backslashes inside INBOX_MODAL_JS template literal

  PR #409's `extractRecommendationFromStream` used un-doubled backslash escapes
  (`'\\'`, `'\n'`, `\s`) inside the `INBOX_MODAL_JS` backtick template literal.
  Template processing collapsed each `\\` → `\` at module-load time, producing
  invalid served JavaScript: `'\'` was an unterminated string and `'\n'`/`'\t'`/
  `'\r'` placed literal control characters inside single-quoted strings. The
  browser threw a parse error during the inline IIFE, so every click delegate
  in the inbox modal layer silently failed to attach — chevron toggle, row →
  modal click, rail collapse, suggest banner, copy button, new conversation,
  modal close.

  Doubled the backslashes in source so they survive template processing and
  produce valid JS in the served output. No behavior change to the parser
  itself.

- ced1c4f: fix(dashboard): give inbox threads a durable permalink from the modal

  Opening a thread from `/inbox` now updates the browser URL to
  `/inbox/:id` instead of leaving the address bar on the list view.
  That makes a modal-opened thread linkable with normal browser copy,
  and browser back/forward now closes and reopens the same thread
  instead of dropping that state on the floor.

  The thread header also exposes an `Open page` action so the full-page
  detail route is visible from the normal inbox flow.

- 139efbb: Fix inbox thread not updating when triage finishes with an error.

  Several triage completion branches ("did not complete", "no <plan>", "malformed
  JSON") added a system message to the conversation without emitting the
  `message:created` SSE event, so an open thread didn't refresh and the operator
  had to reload the page to see it. All triage system messages now route through a
  helper that always publishes the event, so the thread updates live.

- bfd555e: fix(dashboard): stop inbox triage from repeating identical failed actions

  When inbox triage proposes a sub-agent action that already failed on
  the same thread with the same inputs, the dashboard now refuses the
  repeat instead of auto-running the same broken step again.

  This prevents loops where triage keeps retrying an unchanged action
  until the per-thread auto-follow-up cap is hit, and forces the next
  turn to revise the inputs or choose a different next step.

- ebff232: Fix two issues found dogfooding the inbox-triage action loop in-browser.

  - **Triage hit max-turns**: with `maxTurns: 1` and no tool-use policy
    in the prompt, the LLM probed the filesystem (Bash + Read + Glob)
    before responding and timed out. Tightened the prompt with an
    explicit "do not use Bash/Read/Grep/Glob; the inputs are
    authoritative" instruction and bumped `maxTurns` to 2 as a safety
    buffer.

  - **AGENT_YAML enrichment silently no-op'd in the demo**: the inbox
    demo seed referenced `agentId: demo-failing-agent` but no such
    agent was installed. The route's enrichment skipped (correctly),
    leaving `agent-analyzer` to fail with "Missing required input
    AGENT_YAML". The demo seed now installs a stub `demo-failing-agent`
    YAML that intentionally references `shell-exec` (matches the demo
    message body "shell-exec: command not found") so the analyzer has
    a real failure to diagnose.

  Verified end-to-end: triage proposes the action card, operator clicks
  Run, agent-analyzer runs with auto-injected AGENT_YAML + LAST_RUN_OUTPUT,
  result lands in the thread, triage re-fires for a summary turn.

- 6145ffe: Pin all dependencies to exact versions.

  Every external dependency across the workspace is now pinned to an exact version
  (no `^`/`~` ranges), matching what was already installed in the lockfile. This
  makes installs fully reproducible and removes silent range-drift. Dependabot is
  configured to open weekly review-able PRs (grouped minor/patch, individual
  majors) so new releases are a deliberate decision rather than an automatic pull.

- c23e826: Link a run to its Temporal workflow.

  The run detail page's Backend row now shows a "View in Temporal ↗" deep link for
  runs that executed on Temporal, opening the run's `sua-run-<id>` workflow in the
  Temporal Web UI (honoring the configured namespace). Local runs are unaffected.

- d2660ca: Guard SQLite stores against startup lock contention.

  Stores set `PRAGMA journal_mode = WAL` but never a busy timeout, so `node:sqlite`
  raised `database is locked` the instant it couldn't grab a lock. When the daemon
  restarts the schedule, worker, and dashboard services at once they race to open
  the same DB file, and one would crash on startup ("Could not start the temporal
  provider: database is locked"). Stores now open through a shared `openStoreDb`
  helper that applies `PRAGMA busy_timeout` (5s), so SQLite waits and retries
  instead of failing. Behavior-preserving in the uncontended case.

- 28cc824: Fix Temporal node runs dying on a false heartbeat timeout.

  `runNodeActivity` only heartbeated when a node emitted a progress event, with a
  30s heartbeat timeout and no keepalive. An LLM node that thinks for longer than
  30s before its first streamed token (e.g. agent-builder's `design` step,
  inbox-triage's `triage` step) went silent, so Temporal killed the activity with
  "activity Heartbeat timeout" even though the child process was working fine — the
  run was recorded as a generic "Temporal node workflow failed: Workflow execution
  failed". A keepalive heartbeat now fires every 10s while the node runs, matching
  the whole-DAG activity.

  Also unwrap the underlying cause when a node workflow fails: the dashboard now
  surfaces the real reason (the activity error or heartbeat timeout) instead of
  Temporal's boilerplate "Workflow execution failed".

- d1433bc: fix(dashboard): triage stop button no longer double-posts an unfriendly "did not complete" note

  Race after PR #425: the cancel route posted "Triage stopped by
  operator." and force-finalized the run, but `runTriageAgent`'s
  continuation kept running and saw the executor's terminal status
  (either `'failed'` or `'cancelled'` depending on who won the race to
  update the row). It then added a second, scary system message like
  `Triage agent did not complete (failed). Failed at node "triage"
(timeout)`. Operator saw two messages back-to-back, the second
  implying something broke when nothing did.

  `runTriageAgent` now short-circuits both the continuation AND the
  catch-block whenever `abortController.signal.aborted` is set — that
  bit is the load-bearing operator-intent signal regardless of which
  status the run row ended up at. Also added a defensive
  `run?.status === 'cancelled'` check for the rare case where a
  sibling tab hit `POST /runs/:id/cancel` while triage was waiting.

  The cancel-route system message was also reworded from "Triage
  stopped by operator." to "Triage agent cancelled." per the
  operator's preference.

- aef466f: Rename the LLM-provider field to usedLLMProvider for clarity.

  `SpawnResult.usedProvider` and `NodeExecutionRecord.usedProvider` are renamed to
  `usedLLMProvider`, so the LLM-provider axis (claude/codex/apple) reads clearly
  next to the execution-backend axis (`usedWorkflowProvider`, local/temporal). The
  SQLite column stays named `usedProvider` (mapped in the run store), so there's no
  migration and existing data is untouched.

- Updated dependencies [6d0e45a]
- Updated dependencies [ddade0e]
- Updated dependencies [45b220b]
- Updated dependencies [b9c3c1b]
- Updated dependencies [4720543]
- Updated dependencies [e86bcd3]
- Updated dependencies [22e4023]
- Updated dependencies [c4f57a1]
- Updated dependencies [63aa99c]
- Updated dependencies [ceadf1e]
- Updated dependencies [a1fa57e]
- Updated dependencies [2425945]
- Updated dependencies [d81715d]
- Updated dependencies [cb9553d]
- Updated dependencies [2f5741a]
- Updated dependencies [462e223]
- Updated dependencies [535314d]
- Updated dependencies [1bacb32]
- Updated dependencies [6569863]
- Updated dependencies [dba970d]
- Updated dependencies [5755df3]
- Updated dependencies [bf40edf]
- Updated dependencies [bede673]
- Updated dependencies [4170a87]
- Updated dependencies [b42da56]
- Updated dependencies [1cfa4ee]
- Updated dependencies [1ab7d5f]
- Updated dependencies [10830bb]
- Updated dependencies [d2f44ae]
- Updated dependencies [57853de]
- Updated dependencies [49b4d7c]
- Updated dependencies [4d80c00]
- Updated dependencies [9d728dc]
- Updated dependencies [64efb83]
- Updated dependencies [a8d6750]
- Updated dependencies [7b02df8]
- Updated dependencies [784becb]
- Updated dependencies [0099381]
- Updated dependencies [bb521bd]
- Updated dependencies [a2abb92]
- Updated dependencies [23dcf9d]
- Updated dependencies [1ccb34d]
- Updated dependencies [e83b3ea]
- Updated dependencies [762574f]
- Updated dependencies [adf70b5]
- Updated dependencies [bc062ce]
- Updated dependencies [5448687]
- Updated dependencies [5e9689a]
- Updated dependencies [d938114]
- Updated dependencies [cd970d2]
- Updated dependencies [52043c5]
- Updated dependencies [f73a8fc]
- Updated dependencies [139efbb]
- Updated dependencies [ebff232]
- Updated dependencies [945b236]
- Updated dependencies [a387270]
- Updated dependencies [fc32f65]
- Updated dependencies [f403090]
- Updated dependencies [57e08c4]
- Updated dependencies [b924ade]
- Updated dependencies [1e8c77c]
- Updated dependencies [7661d89]
- Updated dependencies [11f7834]
- Updated dependencies [7d308ec]
- Updated dependencies [870aae9]
- Updated dependencies [71510dd]
- Updated dependencies [d8176e6]
- Updated dependencies [e127cb9]
- Updated dependencies [6145ffe]
- Updated dependencies [9e6a669]
- Updated dependencies [c23e826]
- Updated dependencies [3e12b1d]
- Updated dependencies [d7914e8]
- Updated dependencies [d2660ca]
- Updated dependencies [810141a]
- Updated dependencies [0059585]
- Updated dependencies [f3c4dd1]
- Updated dependencies [df79938]
- Updated dependencies [dd0e5cb]
- Updated dependencies [28cc824]
- Updated dependencies [be68e97]
- Updated dependencies [10dad23]
- Updated dependencies [0589dfc]
- Updated dependencies [c16e607]
- Updated dependencies [01731d6]
- Updated dependencies [d1433bc]
- Updated dependencies [f927ac5]
- Updated dependencies [2263802]
- Updated dependencies [05d5549]
- Updated dependencies [aded19a]
- Updated dependencies [82f8f30]
- Updated dependencies [aef466f]
- Updated dependencies [bf2c73a]
- Updated dependencies [0e378e3]
- Updated dependencies [b235bec]
  - @some-useful-agents/core@0.23.0

## 0.22.0

### Minor Changes

- 885f237: Belt-and-suspenders timeout enforcement: kill orphaned LLM processes on reboot + agent-level wall-clock ceiling.

  Follow-up to the orphan reaper (last release). The reaper closed the state-machine bleed but didn't stop the orphaned `claude`/`codex` CLI from continuing its current API call. This release adds the two pieces needed to make timeout enforcement actually stop the token burn:

  **Agent.timeoutSec — wall-clock ceiling for the whole run.** Per-node `timeout` protects against one node hanging; agent-level `timeoutSec` is the umbrella that catches "10 nodes at 60s each legitimately runs 10 minutes." When the run exceeds the ceiling, the executor aborts the in-flight node (SIGTERM, then SIGKILL after 5s via the cancel-path escalation shipped last release) and marks remaining nodes as cancelled. The run's `error` names the cap directly: `Agent wall-clock timeout (60s) exceeded.`

  `layout-planner.yaml` (the agent that revealed the orphan bug) now declares `timeoutSec: 60` — normal runtime is ~20s, the cap catches the dashboard-restart-orphan case without flagging legitimately-slow runs.

  **Persist child PID + start time on `node_executions`.** Two new nullable columns: `childPid` (the spawned process's OS pid) and `childStartedAtMs` (wall-clock ms at spawn time). The executor wires `spawnProcess`'s new `onSpawn(pid, startedAtMs)` callback to write both onto the in-flight node row the moment `spawn()` returns.

  **Reaper now kills the orphan.** When a `node_executions` row carries `childPid` + `childStartedAtMs`, the orphan reaper SIGKILLs the process before transitioning the row. To defend against PID reuse on long-uptime machines, it first parses `ps -p <pid> -o etime=` and compares the actual elapsed time against the stored start time; if they've drifted apart (PID reuse), the kill is skipped. Production callers get this automatically; tests inject a `killProcess` hook.

  `reapOrphanedRuns` now returns `pidsKilled` alongside `runsReaped` / `nodesReaped`. The dashboard boot log surfaces all three.

  Tests: +13 (4 for agent timeout, 1 round-trip, 3 for kill behavior, 5 for etime parsing). 1603 pass / 3 skipped.

- e56f176: Build eval now catches dead image links the drafter LLM hand-writes into agents.

  Drafter LLMs frequently bake literal asset URLs into generated agents (e.g. a
  shell node with an array of Wikimedia portrait URLs) and hallucinate the path.
  These pass the structural critic — the host _is_ declared in
  `permissions.imgSrc`, so the page CSP allows it — but the URL 404s and the
  widget renders a broken image. Observed in the wild: ~1/3 of the Wikimedia URLs
  in a drafted "Marvel hero of the day" agent were dead links.

  The build evaluation now extracts every hardcoded `http(s)` image URL from each
  generated agent and HEAD-checks it. Definitively-gone links (HTTP 404/410) are
  fed back to the planner/drafter as critic-style feedback so the next attempt
  fixes the source (or drops the image) instead of committing an agent that
  renders broken. Inconclusive results — network errors, timeouts, 401/403
  (hotlink), 429 (rate-limit), 5xx — are never flagged, so an offline or
  rate-limited build host can't produce false failures. Template placeholders
  (`{{outputs.image_url}}`) and data URIs are skipped (not statically verifiable
  / can't 404). The check runs in both the multi-agent `PlannerLoopRunner` eval
  phase and the single-agent drafter critic-retry loop.

  New `@some-useful-agents/core` exports: `extractImageUrls`, `findDeadImageUrls`,
  `checkPlanImageUrls`, `defaultCheckImageUrl`, `formatDeadImageFeedback`,
  `formatImageCheckFeedback`. `PlannerLoopRunnerDeps` gains an optional
  `checkImageUrl` dependency; omitting it skips the check (keeps tests/offline
  builds network-free).

- e56f176: Fail runs whose widget output references CSP-blocked image hosts (root-cause fix).

  When an ai-template widget rendered an `<img>` from a host not in the agent's
  `permissions.imgSrc`, the browser silently blocked it and the run-detail auto-poll
  re-fired the CSP violation on every 2s refresh — filling the console with repeating
  "Loading the image '…' violates the following Content Security Policy directive"
  errors.

  Fixed at the source: the executor now checks a finished run's widget output against
  the agent's `permissions.imgSrc` and, if it references an un-allowlisted image host,
  marks the run **failed** with an actionable error naming the host(s)
  (`unallowedWidgetImageHosts` / `formatBlockedImageError`, new in
  `@some-useful-agents/core`). The run-detail view hides the broken widget for such a
  run (so the blocked image never renders or re-fires the violation) and renders a
  **server-side** one-click "Allow host" form per blocked host — robust because the
  hidden widget fires no CSP violation, so a client-JS banner would have nothing to
  react to. The `allow-host` endpoint accepts that form POST and redirects back to the
  run (same-origin redirects only); allow the host, then Retry run. As a safety net,
  the live poll also pauses when any CSP img-src violation is detected
  (`window.__suaCspPaused`), so residual cases on rendered widgets can't spam the
  console either.

  Separately, widget images that load from an _allowlisted_ host but still 404 (an
  LLM hand-wrote a Wikimedia path with the wrong hash, so the run completes but the
  image is dead) no longer show a broken-image glyph. A capture-phase image-error
  listener swaps any failed widget `<img>` for an inline SVG "Image unavailable"
  placeholder (`data:` URI, permitted by the CSP `img-src` allowlist), preserving
  the failed URL in a tooltip. This is the graceful fallback for hallucinated image
  URLs that slip past the host-level checks.

- c7bae0f: Rename a dashboard from the editor.

  The dashboard editor (`/dashboards/:id/edit`) now has a name field + Rename
  button, posting to a new `POST /dashboards/:id/rename` route. Renaming
  re-upserts with the existing id, packId, and layout — so the stable id never
  changes and the dashboard stays findable for delete (and pack uninstall, for
  pack-owned dashboards) after the display name changes. The editor header now
  shows that stable id. The built-in "Default Dashboard" (the Pulse view) has no
  stored row and is not renameable by design.

  Pack-owned dashboards can't be deleted directly (deleting would just reappear on
  pack reload). Their editor now explains this and links to the owning pack's page,
  where uninstall removes the pack's dashboards while keeping contributed agents.

- c7bae0f: Install packs from Pulse without leaving the page.

  The dashboards dropdown's "+ Install from Packs" now opens an in-place modal
  listing every registered-but-uninstalled pack, each with an Install button, plus
  a single "Browse all packs →" link to the full packs page. Installing posts to
  `/packs/:id/install` with `returnTo=/pulse`, so you land back on Pulse with a
  success flash instead of being bounced to the pack detail page. The install
  route now honors a loopback-only `returnTo`. Without JS the link still navigates
  to `/packs`.

- c7bae0f: Dashboard nav: Pulse-first top bar with in-page Agents section tabs.

  The top navigation is now `sua · Pulse · Agents · Settings · Help`, with Pulse
  promoted to the first nav item. The building blocks and executions —
  Agents, Tools, Nodes, Runs, Packs — are grouped under **Agents** and surfaced as
  an in-page tab strip on each of those landing pages, mirroring the Settings
  shell (no separate global subnav bar). The top-level "Agents" item links to the
  agents list and stays active across the whole section. URLs are unchanged; this
  is purely an information-architecture grouping so the daily-driver surfaces
  (Pulse, then your agents) lead, and the supporting pages stay one click away
  without crowding the top bar.

  On Pulse, the dashboard selector dropdown moves from above the page title to the
  right side of the header row, so it no longer sits on top of the "Pulse" heading.

- 7ae30a4: Fix: orphaned runs after dashboard restart no longer burn tokens silently.

  When the dashboard process died mid-run (a `daemon restart`, a crash, an OOM), any in-flight LLM child process was reparented to launchd/init and kept running. The 180-second per-node timeout was an in-memory `setTimeout` inside the dashboard process — it died with the parent. The new dashboard had no `activeRuns` entry for the run and couldn't abort it, and the `runs` row sat at `status='running'` indefinitely. The user-cancel route's fallback path force-updated the `runs` row but left every `node_executions` row stuck on a spinner forever.

  This release ships three fixes that close the bleed:

  - **Orphan reaper on boot.** Any run still flagged `running` or `pending` when the dashboard starts is, by definition, an orphan — the only process that could be executing it is the dashboard, and it just started. The reaper transitions the run to `failed` and every still-`running`/`pending` node execution to `failed` with new `errorCategory='abandoned'` so dashboards stop polling, notify logic doesn't fire forever, and the audit trail explains the gap. Idempotent; safe to call repeatedly.

  - **SIGKILL escalation on the cancel path.** When the abort signal fires, the spawner now SIGTERMs the child and escalates to SIGKILL after 5 seconds — matching the timeout path. A claude/codex CLI stuck in a slow HTTP read can no longer ignore SIGTERM indefinitely.

  - **Cancel route finalizes node rows.** `POST /runs/:id/cancel`'s fallback (used when activeRuns is empty because the dashboard restarted between kickoff and cancel) now walks every `running`/`pending` node execution for the run and transitions it to `cancelled` alongside the run-level update.

  Note: this release does NOT yet kill the orphaned child process itself — that requires persisting the child PID on the `node_executions` row (followup). What this stops is the state-machine bleed: rows stop sitting at `running` forever, and the run row gets a coherent terminal status.

- 38691bf: dashboard: new /scheduled page + Pause/Resume per row + widget surfaces paused agents.

  The home "Scheduled" widget filtered out paused agents — an agent with `schedule: "0 * * * *"` and `status: paused` was invisible even though the schedule is still on record and one click away from firing again. That hid scheduled-but-quiet agents from the user and made it hard to find what to stop.

  This release adds a dedicated `/scheduled` page under the Agents tab strip listing every agent with a schedule, regardless of status. Each row carries a one-click **Pause** (active rows) or **Resume** (paused rows) form; both POST to dedicated `/scheduled/:id/pause` and `/scheduled/:id/resume` routes that flip status and redirect back to the list. Schedule cron stays declared either way — pause is reversible. Permanent removal (clearing the cron) still lives on `/agents/:id/config`.

  The home widget is updated alongside: it now includes paused agents (badged), shows the same inline Pause/Resume button per row, and links "View all →" to the new page.

  Note: this PR does not yet wire pause/resume on the agent loop runner or planner-loop runs — only the per-agent `agents.status` field. The scheduler already honors that field (only `status='active'` agents fire), so the user-visible behavior is correct.

- e56f176: Widget tiles grow to fit their content, with a resize handle to pin height + scroll.

  Tall output widgets used to get an internal scrollbar inside a capped tile. Now:

  - **Tiles grow vertically by default.** A widget tile is as tall as its content
    (readable, no scrollbar); width stays the dashboard-defined grid column. New
    `outputWidget.tileFit` controls this per widget: `grow` (default) or `scroll`
    (cap height + scroll). The output-widget editor exposes the choice. The full
    run/agent detail view always renders at natural height regardless.
  - **Resize handle pins a height.** Dragging a tile's resize handle in layout-edit
    mode now sets an explicit height, snapped to a short grid unit, and the tile
    body scrolls anything taller — so you can shorten a tall tile and it scrolls
    instead of growing. Width still snaps to dashboard columns. Persisted per tile
    in the existing layout localStorage.

  Also: the dashboard CSS is served `no-cache` (was `max-age=300`) so style/layout
  fixes land on refresh instead of being masked by a 5-minute stale cache — the
  same trap that made an earlier tile change look broken until a hard reload.

### Patch Changes

- e56f176: Fix: run-detail live updates no longer wipe the DAG graph or the CSP "Allow" banner.

  The run page auto-polls every 2s and swaps in a fresh `[data-run-container]`
  fragment via `innerHTML` + `replaceWith`. Two pieces of client UI didn't survive
  the swap:

  - **DAG graph went blank.** Scripts inserted via `innerHTML` never execute
    (HTML5), so the cytoscape bootstrap stopped running after the first poll and the
    new `#dag-canvas` rendered blank for the rest of the run. The bootstrap is now a
    re-callable, per-canvas-idempotent global (`window.renderDagViz`) that the poll
    re-invokes after each swap, so the graph stays visible and node colors update
    live as the run progresses.
  - **CSP "Allow host" banner disappeared mid-run.** The banner for CSP-blocked
    widget images was mounted _inside_ `[data-run-container]`, so the poll destroyed
    it; the violation listener's host-dedupe then suppressed re-rendering, so the
    "Allow" button vanished on the first poll and never came back. It's now mounted
    as a sibling in the container's stable parent, surviving every swap.

  The root cause behind both was that the poll replaced the entire
  `[data-run-container]` every 2s. The poll now **reconciles only the regions that
  changed** (`data-poll-region` markers: status, meta, error, result, nodes) instead
  of nuking the container — so the DAG canvas (kept via a `data-poll-preserve`
  region), focused inputs, the node search/filter, and scroll position all survive a
  live update. The DAG bootstrap re-renders only when its data actually changed
  (signature check), reusing the same `#dag-canvas` element. Finally, the
  currently-running DAG node now **pulses** (glowing halo + breathing border) so
  it's obvious at a glance which step is live.

  Also fixed: the DAG sometimes rendered only the middle node. Cytoscape doesn't
  auto-resize, so if the initial `fit()` ran before the canvas reached its final
  size (sticky grid settling, fonts loading), the viewport stayed zoomed to a
  stale box and the outer nodes were clipped. The bootstrap now attaches a
  `ResizeObserver` that re-fits on any canvas resize. And `graph-render.js` is now
  served `no-cache` (it was `max-age=300`), so DAG fixes land on refresh instead of
  being masked by a 5-minute stale cache.

- c154655: dashboard: DAG canvas zoom + sticky Node execution header.

  The DAG viewer on run detail now supports interactive zoom (wheel + drag-pan, plus a floating +/⧇/− toolbar in the bottom-right of the canvas) and renders the canvas a notch taller by default (380px standard, 240px for 1–2 node graphs) so labels and arrows read clearly without zooming.

  The Node execution panel below the DAG now has a sticky header — title, search, and status filter stay pinned at the top of the viewport while the user scrolls through long node-card lists. The sticky DAG/Result bar above is released automatically (via a small scroll observer) the moment the Node execution section reaches the release line, so the two sticky surfaces don't fight for the top of the screen.

- 33cfbd4: Widen dashboard content cap so wide screens stop showing a large dead gutter.

  The global content max-width was hard-capped at 1200px (1400px for wide pages), so on large monitors the centered layout left big non-flexing gutters on either side and clipped wide content rows. Raised `--content-max` to 1600px and `--content-max-wide` to 1760px so pages use more horizontal space while keeping a readable cap.

- 3901b1f: Dashboard run-display and Pulse-layout polish.

  - Run detail no longer shows the literal "exit null" for DAG/multi-node runs
    (the run-level exit code is null by design); it shows a muted "—" instead.
  - Node stdout strips a single enclosing Markdown code fence, so llm-prompt
    output wrapped in `json … ` renders clean instead of showing the backticks.
  - Trivial graphs (1–2 nodes) use a compact DAG canvas instead of the full-height
    one, so single-node agents don't render a giant lone node in empty space.
  - The Pulse grid sizes each tile to its own content instead of stretching every
    tile in a row to the tallest one, so short metric/status tiles no longer
    render as near-empty cards.
  - Broken widget images cap their placeholder height so a failed hero image
    doesn't leave an oversized box.
  - The named-dashboard header (`/dashboards/:id`) now mirrors Pulse: the dashboard
    name is the prominent heading with tile-count/source meta beside it, and the
    dashboards dropdown plus actions move into the right-aligned group.

- 160169f: Fix `sua dashboard start` crashing / mis-starting when the port is in use.

  Express's `app.listen(port, host, cb)` invokes its callback even when the bind
  fails, so a busy port (EADDRINUSE) could resolve an unbound server — printing a
  bogus "running" banner — or leak as an uncaught error and crash on startup.
  Binding now keys off the `listening` event so a port conflict reliably rejects.
  The CLI then reports it clearly: if a dashboard is already running it prints the
  sign-in URL and exits 0; otherwise it explains the port is taken and suggests
  `--port <port>`.

- 55c0c8a: Show interactive output widgets on Pulse/dashboard tiles even when `signal.template` isn't `widget`.

  Pulse dispatches tile rendering on `signal.template`, so an agent that declared
  an interactive `outputWidget` but left `signal.template` as e.g. `text-headline`
  (several shipped examples do) rendered an empty slot template instead of the
  widget on first view. Interactive widgets are tile-level mini-apps that render
  without a prior run, so they now always own the tile. Non-interactive widgets
  paired with a compact `signal.template` (e.g. a metric tile) are unchanged.

- 13f31f6: dashboard/scheduled: Activate one-click on draft rows + explanatory hint for non-firing statuses.

  Follow-up to the new /scheduled page. The page listed drafts with a `schedule:` declared but offered no row action — leaving the user with `Every day at 7:00 AM` next to `—` in Next fire and a "why didn't this run?" question. The answer is that the scheduler only fires `status='active'` agents.

  Now:

  - **Draft rows get an `Activate` button.** Posts to a new `POST /scheduled/:id/activate` route that flips status `draft → active`. Same shape as Pause/Resume; 303 redirect with a flash; idempotent guards.

  - **Non-active rows get an explanatory Next-fire hint.** Drafts render `won't fire — status is draft` (with a tooltip explaining the scheduler-only-fires-active rule). Archived render `won't fire — archived`. Paused continues to show `—` (the cron is paused-by-intent and one click away from firing on Resume).

  - **`never` in Last fire gets a tooltip.** Clarifies that the column counts only scheduler-triggered runs — manual runs via dashboard / CLI / MCP don't count, so an agent that's been run manually but never by the scheduler shows `never` here by design.

  Tests: 1614 pass / 3 skipped (+4 new: draft renders Activate + hint, activate flips status, idempotent on already-active, archived hint with no row action).

- Updated dependencies [885f237]
- Updated dependencies [e56f176]
- Updated dependencies [e56f176]
- Updated dependencies [e56f176]
- Updated dependencies [c154655]
- Updated dependencies [33cfbd4]
- Updated dependencies [3901b1f]
- Updated dependencies [160169f]
- Updated dependencies [c7bae0f]
- Updated dependencies [c7bae0f]
- Updated dependencies [c7bae0f]
- Updated dependencies [7ae30a4]
- Updated dependencies [55c0c8a]
- Updated dependencies [13f31f6]
- Updated dependencies [38691bf]
- Updated dependencies [e56f176]
  - @some-useful-agents/core@0.22.0

## 0.21.0

### Minor Changes

- c1f605a: dashboard: add-tile modal offers two paths to create a new agent

  The add-tile modal on /dashboards/:id now ends with a footer that
  exposes both paths: **+ Blank agent** (links to /agents/new) and
  **Build from goal** (opens the existing AI wizard). Picking
  "Build from goal" closes the add-tile modal and opens the goal
  wizard on top — the dashboard view now renders the wizard's modal
  (it was previously only on /agents and /).

- 6459542: Planner refactor PR 4 — generated agents can declare `successCriteria` and run inside an eval loop.

  Closes the 4-PR planner refactor. After PRs 1-3 brought the loop/eval/memory model to the planner itself, this PR extends the same shape to every agent: when an agent declares `successCriteria`, its execution is wrapped in `AgentLoopRunner`, which re-runs the DAG (up to `maxLoopIterations`) with prior-iteration eval feedback in `LOOP_FEEDBACK` until either eval passes or the budget is exhausted.

  **Schema additions** (both optional; absence = single-shot pass-through, no behaviour change for existing agents):

  - `successCriteria: [Criterion]` — discriminated union of `shellExitZero` / `fileExists` / `jsonPathEquals` / `regexMatch`.
  - `maxLoopIterations: 1..5` — defaults to 1 (criteria evaluated but no retry on failure). Explicit opt-in (≥2) required for retry behaviour.

  **Wiring**:

  - `LocalScheduler.v2Deps` accepts `agentMemoryStore`; scheduled fires go through `executeAgentLoop`.
  - Dashboard `run-mutations` route (manual retry) routes through `executeAgentLoop`.
  - CLI `sua schedule start` instantiates `AgentMemoryStore` and threads it in.

  **Each iteration writes one row to `agent_memory`** (root_run_id + iteration as the grouping key), capturing inputs / observations / eval status / failure list.

  **`LOOP_FEEDBACK`** input is automatically populated on iteration 2+; iteration 1 sees an empty string. Agents opt in by referencing `{{inputs.LOOP_FEEDBACK}}` (claude-code) or `$LOOP_FEEDBACK` (shell).

  30 new tests (20 eval-criteria + 3 memory-store + 7 runner). Docs added at `docs/success-criteria.md`. Total of 1420 passing across the 4-PR refactor.

- d72d4e6: agents: declare CSP image-host allowlists via `permissions.imgSrc`

  Agents can now opt their tile widgets into rendering images from external
  hosts by declaring them in YAML:

  ```yaml
  permissions:
    imgSrc:
      - images.unsplash.com
      - "*.unsplash.com"
  ```

  The dashboard middleware merges every active agent's `imgSrc` hosts
  (prefixed with `https://`) into the page-wide CSP `img-src` directive
  on each request, with a 5s in-memory cache so the recompute is cheap.
  Wildcards (`*.example.com`) pass through unchanged — CSP supports them
  natively. Uninstalling an agent automatically tightens the CSP. Hosts
  are validated as lowercase host names; schemes/ports aren't accepted.

  Also fixes a Cytoscape deprecation warning on the run-detail DAG view:
  `width: label` was replaced with a function that sizes nodes from the
  label length, dropping the console noise.

- 1da69c4: Surface Advanced LLM options on `/agents/new` and tighten the radio copy.

  PR #300 added per-node LLM options (`provider`, `model`, `maxTurns`, `allowedTools`) to the add-node and edit-node forms but missed the initial-create page. This release fills the gap. The four fields sit under a collapsed `<details>` block ("Advanced LLM options") so the common case — a quick prompt, no extras — stays terse, but power users can set allowedTools / model / maxTurns at create time without round-tripping through an edit page.

  Radio copy on `/agents/new` tightened from _"runs an LLM prompt — you have Claude Code and Codex installed"_ to _"runs an LLM prompt (Claude Code, Codex installed)"_. The em-dash sandwich was redundant.

- 6fa5149: dashboard: Build-from-goal wizard asks where to land the result

  The wizard now opens with a target picker:

  1. Just create the agent(s) (default — backwards-compatible)
  2. Create agent(s) + a new dashboard
  3. Add to an existing dashboard (with a dropdown of user dashboards)

  The commit endpoint honors the choice: agents-only drops any planner-proposed dashboard, new-dashboard synthesizes one with the created agents if needed, and existing-dashboard appends the new agents to section 0 of the chosen user dashboard (pack-owned dashboards aren't selectable). On `/dashboards/:id`, the current dashboard is pre-selected as the target so you can iterate on it without picking again. Available on every surface that runs the wizard (/, /agents, /dashboards/:id).

- 84ecaa8: Split the monolithic build-planner into three focused agents orchestrated at the route layer. Per-agent drafting now runs as its own LLM call, so each draft has its own timeout and the Improve-layout Path B hand-off can run 3 drafters in parallel instead of one timeout-prone megacall.

  **New agents:**

  - `goal-surveyor` — classifies intent, decomposes goal into fragments, matches against installed agents.
  - `agent-drafter` — drafts ONE agent from ONE fragment.
  - `dashboard-designer` — designs the dashboard section layout from a finalized agent-id list.

  **New endpoint:** `POST /agents/draft-one { purpose, suggestedName?, focus? }` — fast path used by the Improve-layout wizard. Skips the surveyor and designer, runs one drafter, returns a single-agent BuildPlan when complete. Polling reuses `GET /agents/build/:runId`.

  **`POST /agents/build` rewrite:** now kicks off a session-based orchestrator that runs surveyor → fans out drafters in parallel → optionally runs designer → assembles the BuildPlan. External contract unchanged; the wizard still polls one runId and gets the same BuildPlan shape back, with per-drafter progress surfaced during the running phase.

  **Improve-layout wizard:** the "Draft N agents + apply" button no longer hands off to Build-from-goal. It drives N parallel `/agents/draft-one` calls inline, shows a card per draft with independent progress, then commits the drafted agents + the layout in one flow. The sessionStorage hand-off (`sua-layout-handoff-v1`) is removed. The Build-from-goal modal is no longer rendered on `/pulse`.

  **Build-from-goal wizard:** unchanged externally except the spinner stage now renders per-drafter progress pills when the orchestrator is in its drafting phase.

  `build-planner.yaml` remains in `agents/examples/` for now but the orchestrator never invokes it.

- 417bae9: Build-from-goal no longer crashes when the goal is already covered by an existing agent. The goal-surveyor can legitimately return `intent="agent"` with a matched existing agent and zero fragments to draft ("you already have this") — the old strict survey validation rejected that with `Survey failed validation: fragments: intent="agent" requires exactly one fragment, got 0`. Intent is now treated as a hint rather than a contract: the survey-schema drops the intent-vs-content cross-validation, and the orchestrator decides from the actual fragments + matched agents. When there's nothing new to draft but the goal matches installed agents, the wizard shows a friendly "Nothing to build — already covered by these agents" screen (with links) instead of an error.
- 63db5d1: `sua agent audit` now falls back to the project DB when no on-disk YAML matches.

  Agents created via the dashboard's Build-from-Goal flow live in the project SQLite store, not in `agents/local/*.yaml`. Previously running `sua agent audit <id>` against them printed "not found". This release adds a DB lookup as the second-pass resolver: if `loadAgents()` doesn't find the id on disk, the CLI opens the project DB read-only, fetches the agent, and prints its canonical YAML via `exportAgent()` with a banner noting the storage location.

  Side effect: v2-only on-disk YAMLs (which `loadAgents` didn't surface because that loader is v1-shaped) now audit successfully too via the same path. The on-disk v1 audit path is unchanged for v1 agents.

- f1c4228: One-click "Allow" for CSP-blocked widget images on the run-detail page. When a widget renders an `<img>` from a host that isn't in the page `img-src` allowlist, the browser blocks it silently. The run-detail page now listens for the CSP violation, attributes it to the run's agent, and shows a banner with the blocked host(s) and an Allow button. Allowing merges each host into the agent's `permissions.imgSrc` (new version) via the new `POST /agents/:id/permissions/allow-host` endpoint, then reloads so the images render. Full URLs are normalized to bare hosts, so pasting an image URL works too. The replace-everything `/permissions` form on the agent Config tab still exists for manual edits.
- 16b0422: Add a build stamp so you can tell which code a running daemon is serving. `npm run build` now writes `dist/build-info.json` with the git short SHA (suffixed `-dirty` for an unclean tree) and an ISO build timestamp. The dashboard footer shows the commit next to the version (`sua v0.x · 260589e`, build time on hover), and `/health` returns `commit` + `builtAt`. Verify with `curl -s localhost:3000/health | jq '{commit, builtAt}'` against `git rev-parse --short HEAD`. Falls back to `dev` when the stamp is absent (running straight from tsc without the post-build step, or in tests).
- 260589e: Removing the last tile from a user-owned dashboard now offers to delete the empty dashboard. The tile-delete route flags the redirect with `emptyDashboard=1` when no tiles remain; the dashboard view then shows an in-app modal ("Delete empty dashboard, or keep it to add tiles later?") with Delete dashboard / Cancel. Pack-owned dashboards are excluded (they can't be deleted directly). The confirm modal was refactored to support programmatic invocation (`showConfirm({ message, title, label, onConfirm })`) in addition to the existing `data-confirm-modal` form interception.
- 7686abb: Remove the relic `claude-code` built-in tool. Use `type: llm-prompt` (or legacy `type: claude-code`) instead.

  The `claude-code` built-in tool was marked in-source as "Backcompat tool for v0.15 type:claude-code nodes" and had zero callers in any in-tree agent. It only existed as a UX device — the dashboard tool picker used `'claude-code'` as a sentinel string to drive a hidden `type` field on the form. This release deletes the built-in tool registration and replaces the picker entry with a synthetic `llm-prompt` option that submits `type: llm-prompt` directly. The "Analyze with LLM" Quick Start pattern follows.

  CLI `sua agent new` and `sua agent audit` now use the canonical `llm-prompt` spelling in prompts and output. The v1 agent schema accepts `'llm-prompt'` alongside the existing `'claude-code'` and `'shell'`. `docs/tools/claude-code.md` was removed (it's a node type, not a tool); `docs/tools.md` points readers at `type: llm-prompt` on the node.

  Authors who wrote `tool: 'claude-code'` in YAML by hand will now see a "Tool not found in registry" error at run time. Mitigation: replace with `type: llm-prompt` (or `type: claude-code` legacy alias) and an inline `prompt:`.

  Closes the LLM-prompt unification plan (PR 3 of 5). PR 5 will surface installed providers in the tool catalog.

- 8892cfa: Three improvements to the Improve-layout drafting flow:

  - **YAML-parse retry**: the orchestrator's drafting phase now retries on a YAML parse failure (e.g. inline `python3 -c "…"` shell command without a `command: |` block scalar) the same way it retries on critic failures. The parse error is appended to FOCUS as critic-style feedback. Up to 3 attempts per drafter. Same retry path also covers the id-mismatch case (drafter drifts off SUGGESTED_NAME).
  - **Wider wizard modal**: the Improve-layout modal grows from 640px to ~960px (capped at 95vw). The Cancel / Apply layout / Draft+apply action row had buttons too close together in the narrow modal; the wider modal makes mis-clicks between "Update plan" (refine block) and "Apply layout" (action row) far less likely.
  - **Auto-run on landing**: `/agents/build/commit` now fires a single fire-and-forget run for each newly created agent immediately after `createAgent` succeeds. The user's first view of the dashboard shows real output instead of empty placeholders. Failed auto-runs surface as a normal failed-run row that the user can re-trigger with inputs.

- 62ffca4: Wire the build-orchestrator drafters into the critic-retry loop so the structural critic gets a second pass instead of leaking broken drafts to the user.

  - **New critic check**: `critiquePlan` now flags `ai-template` widgets that use nested placeholder paths (`{{outputs.X.Y}}` or `{{item.X.Y}}` inside `#each`). The placeholder substituter only supports single-level paths; nested paths leak the literal `{{…}}` into the rendered tile. Each offending placeholder produces a concrete error with guidance to flatten the value into a scalar top-level output.
  - **Per-drafter retry**: after a drafter completes successfully (autoFix + parseAgent), the orchestrator wraps the draft in a synthetic single-agent BuildPlan and runs `critiquePlan` on it. If errors are found and the drafter still has retry budget (up to 3 attempts), the orchestrator kicks off a fresh drafter run with the critic feedback appended to FOCUS. After exhausting retries, the critic errors surface as the failure reason instead of accepting a broken draft.
  - Same logic applies to single-spec drafters (the Improve-layout `/agents/draft-one` path).

- 7d21677: Add a critic check + drafter prompt guidance so external `<img>` URLs in ai-template widgets don't get blocked by the page CSP.

  - **Critic**: `critiquePlan` now scans each ai-template for `<img src="https://HOST/...">` references. Hosts not declared in the agent's `permissions.imgSrc` (or matched by a wildcard like `*.example.com`) become critic errors. The per-drafter retry loop feeds them back so the drafter adds the missing host on the next attempt.
  - **Drafter prompt**: explicit STRICT rule with examples — when a template references external image URLs, declare each host in `permissions.imgSrc`. Wildcards supported.

  Closes the symptom where a drafted agent rendered with broken images and the browser console showed "violates the following Content Security Policy directive: img-src ..." (`www.thecocktaildb.com` reported).

- d6f9872: Output Widget editor: edit `table` field columns inline (no more YAML-only round-trip).

  Each `type: table` field now expands a sub-table with one row per column (Column key / Label / Format / Href key / Text key-or-literal / delete). The Format dropdown toggles between `text` and `link`; switching a field's type to `table` seeds an empty column row so the schema validator doesn't immediately reject. Removing a column doesn't reshuffle indices — the parser skips gaps. `href`/`text` are only saved when format=link (schema would reject them on text columns).

  The previous-version preservation from #287 still kicks in when the form posts no columns for an existing table field (so non-dashboard callers — CLI/MCP/custom integrations — don't get destroyed), but form-posted columns now win whenever they're present, which is what makes the editor actually editable.

  Controls (`sort` / `filter` / `paginate` / `replay`) and `actions` are still YAML-only to edit; those get their own follow-up. They're still preserved across saves per #287.

- be43277: Output Widget editor: edit all 6 `controls` types inline (sort / filter / paginate / replay / field-toggle / view-switch) plus the `actions` array.

  Phase 2 of the editor-UI-for-table-things work after #288 (columns editor). A new collapsible Controls section between Fields and Interactive renders one bordered row per control with the type-select up top and per-type inputs below. The active type's inputs show; the rest are hidden but still SSR'd so toggling the type select via JS just swaps visibility (no rebuilds).

  - **sort** / **filter** / **paginate**: array name + columns (csv) + per-type knobs (default `col asc`, placeholder, pageSize). Pair with `type: table` fields by sharing the array name.
  - **replay**: optional label + optional inputs subset (csv). Re-runs the agent inline. The auto-synthesised replay from interactive mode still applies when none is declared.
  - **field-toggle**: label + toggleable fields (csv) + default (shown / hidden).
  - **view-switch**: label + views JSON (rarest type — nested `[{id, fields[]}]` edited as JSON in a textarea for now) + default view id.

  Also adds an Actions editor (POST buttons used by `diff-apply` widgets) with `id` / `label` / `endpoint` / optional `payloadField` inputs per row. Method is locked to POST per the schema.

  The editor now posts hidden `widget_controls_edited=1` and `widget_actions_edited=1` sentinels so the server can distinguish "user deleted all controls/actions" (honour deletion) from "non-editor caller silent" (keep #287's prev-version preservation). Empty / half-built control or action rows skip silently instead of failing schema validation. Malformed view-switch JSON drops just that row.

  After this PR the editor handles fields + columns + controls + actions end-to-end — no remaining YAML-only widget shapes.

  Tests cover all 6 control types parsing, the empty-edit sentinel path, the non-editor preservation path, malformed-JSON skip, plus action create / skip-on-missing-required / empty-edit / non-editor preservation.

- 9aec459: Home-page tiles get palette + collapse parity with pulse + dashboard tiles.

  The root home page (`/`) renders system widgets via a separate code path (`renderHomeWidget`) that stripped the tile chrome — no palette button, no collapse chevron — so users in edit mode couldn't change tile appearance the way they can on `/pulse` or `/dashboards/<id>`. Now both are rendered on home tiles too. The configure (⚙) and × delete buttons remain omitted: system widgets are hardcoded renderers (Scheduled, Recent Activity, etc.), not template-driven — the template picker / slot mapping in the configure modal don't apply, and these tiles are persistent by design.

  The collapse click handler moved from `pulse-layout.js.ts` (which used a hardcoded `sua-pulse-collapsed` storage key) into `widget-layout.js.ts` so each surface scopes its persistence correctly. The duplicate handler in `dashboards-layout.js.ts` was also removed to avoid double-toggle. Net result: pulse, home, and per-dashboard collapse state all persist under their own keys.

- 60aa32f: Extend the "Improve layout" wizard to named user-dashboards (`/dashboards/<id>`).

  The wizard now appears on every named dashboard page alongside the existing Pulse surface. Same flow (suggestion pills → focus textarea → planner → clarifying questions → Apply), scoped to that dashboard's agent pool.

  Differences from Pulse:

  - **Curation rewrites dashboard config**, not `pulseVisible` flags. Named dashboards have no per-tile hide switch — agent membership is declared in `dashboard.layout.sections[].agentIds[]`. Apply replaces the section list with one derived from the plan's containers. Agents the planner didn't choose are REMOVED from the dashboard config. They stay in `/agents`; the **Add tile** button can re-add them.
  - **Agent metadata is filtered to the dashboard's pool.** The planner only sees agents currently in `sections[].agentIds`, not the whole catalog. Ranking and grouping happen within the dashboard's scope.
  - **localStorage key is per-dashboard.** Each dashboard's container arrangement persists under `sua-dashboard-layout-<id>`, isolated from Pulse and other dashboards.
  - **Copy adjusted.** "Will hide N agents" reads "Will remove N agents" with the recovery hint ("restore via Add tile"). The pre-plan blurb explains that agents not chosen will be removed from this dashboard.

  New routes (`packages/dashboard/src/routes/dashboard-layout-plan.ts`):

  - `POST /dashboards/:id/layout-plan/suggestions` — pills + dashboard-scoped agent metadata
  - `POST /dashboards/:id/layout-plan` — kicks off the layout-planner
  - `GET /dashboards/:id/layout-plan/:runId` — poll
  - `POST /dashboards/:id/layout-plan/commit` — rewrite `sections[].agentIds`; returns `{ removed, retained }`

  The shared `improve-layout-modal.ts` + `improve-layout.js.ts` now take a config (`endpointBase`, `storageKey`, `curateVerb`) so one modal serves both surfaces.

- d7af1b0: Improve-layout drafting now handles partial failures with a partial-success screen instead of treating any failure as all-or-nothing.

  Before: if 1 of 2 drafts failed, the wizard surfaced an error screen with only **Close** (lose the successful draft) or **Retry with feedback** (re-run everything including the one that already worked). Confusing.

  Now: when SOME drafts succeed and SOME fail, the wizard shows a partial-success screen listing each draft with its status (✓ / ✗), inline error for failed ones, plus three actions:

  - **Apply N drafts + layout** (primary) — commit just the successful ones and apply the layout.
  - **Retry all failed** — re-fire `/agents/draft-one` for every failed entry, leaving successes intact.
  - **Retry** (per-row) — re-fire one failed entry individually.

  All-failed (existing error screen) and all-succeeded (straight-through to commit) paths are unchanged.

- 5aa3853: Add "Retry with feedback" on the Improve-layout error screen.

  When the layout-planner emits an invalid plan (or the run fails for any other reason), the modal's error screen now offers:

  - The error message (plus a `<details>` block exposing the raw planner output, if any)
  - A bulleted list of schema-validation issues when applicable
  - A **Feedback for the planner** textarea, pre-filled with the validation issues as a hint
  - A **Retry with feedback** button

  Clicking retry re-runs the planner with the combined focus:

  ```
  <original focus>

  Previous attempt failed validation. Issues:
    - <issue>
    - <issue>

  User feedback:
    <textarea value>
  ```

  So the LLM sees exactly what schema rules it broke + the user's correction. Same mechanism the post-plan questions UI uses for clarifying answers.

- c7221dd: Wire the "Improve layout" wizard on `/pulse` — routes + modal UI + button.

  A new ✨ Improve layout button sits next to Edit layout on the Pulse page. Clicking it opens a modal that:

  1. Fetches state-derived suggestion pills (from PR #307's `computeLayoutSuggestions`) plus pre-computed agent metadata.
  2. Renders pills above a free-form FOCUS textarea — clicking a pill prefills the textarea so the user can edit before submitting.
  3. Submits to the new `layout-planner` agent (from PR #306), polls the run, then renders the structured `LayoutPlan` (from PR #305) inline: top agents with rationales, proposed containers, and optional clarifying questions.
  4. Lets the user answer questions to refine the plan ("Update plan" re-runs with appended context), or click **Apply layout** to write the proposed containers to `localStorage` and reload `/pulse`.

  Four new endpoints under `/pulse/layout-plan/`:

  - `POST /suggestions` — pills + agent metadata for the modal.
  - `POST /` — kicks off the layout-planner agent with `focus`, `currentLayout`, optional `agentMetadata`. Returns `{ runId }`.
  - `GET /:runId` — polls the run; extracts `<plan>{...}</plan>`, validates against `layoutPlanSchema`, returns the typed plan or validation errors.
  - `POST /commit` — telemetry no-op for parity with `/agents/build/commit`. Reserved for future server-side layout persistence.

  No critic-retry loop in v1 (PlannerLoopRunner is build-plan-shaped); if the planner emits invalid YAML the modal shows validation issues and the user re-submits.

  Closes the dashboard-layout-improvement plan at `~/.claude/plans/how-would-you-improve-joyful-wadler.md` (PR 4 of 4).

- ab118ec: dashboard: in-place "+ Add tile" modal on /dashboards/:id

  When a user dashboard is in Edit Layout mode, each section grows a "+ Add tile" button next to its title. Clicking it opens a searchable picker: a "Suggested" row ranked by last-fired recency, then the full grid of signal-bearing agents. Picking one POSTs to the existing tile-append route with returnTo=live and lands back on the live dashboard. Empty sections now render in edit mode so users can fill them in place without bouncing to /edit.

- 94e607b: CSV integration kind with auto-generated read + count tools (PR 4.A)

  First slice of PR 4 of the Settings → Integrations workstream. Replaces
  the connectors-v0.17 plan's "CSV connector" with a `kind: csv`
  integration backed by sua's existing tool dispatch.

  How it works:

  1. Add a CSV integration at `/settings/integrations?tab=csv` pointing
     at a file. On save, sua reads the header + first 200 rows, infers
     per-column types (number / boolean / date / timestamp / string),
     and stores the snapshot on the integration row.

  2. Two tools are auto-generated per CSV integration:

     - `csv.<id>.read` — fetch matching rows (optional `where` filter,
       `limit` cap), returns coerced values + row count.
     - `csv.<id>.count` — count matching rows without fetching.

  3. Agents reference them via the standard `tool:` field on a node.
     The executor finds them through the same lookup chain as built-in
     tools (built-in → connector-generated → user/MCP), so no new
     dispatch branch.

  Constraints in this slice:

  - File size capped at 16 MiB; bigger CSVs should land as `kind: postgres`
    in PR 4.B.
  - No streaming yet — full file read per tool call.
  - Output schemas declare `array` / `object` types but don't carry
    per-column item schemas; rich schema-aware template validation lands
    in PR 4.C.

  Tests: +22 across 3 new files (parser, driver, generated tools, route).
  Total 1228 → 1230 passing.

- c05f260: Postgres integration kind with auto-generated find/find-one/count tools (PR 4.B)

  Second slice of PR 4 of the Settings → Integrations workstream.
  Adds a `kind: postgres` integration that introspects
  `information_schema` once at add-time and synthesises three read-only
  tools per table:

  - `postgres.<id>.<table>.find` — typed `where` / `order_by` / `limit`
  - `postgres.<id>.<table>.find-one` — single row
  - `postgres.<id>.<table>.count` — `COUNT(*)` with optional `where`

  How it works:

  1. Paste the DSN into Settings → Secrets (e.g. `DATABASE_URL`).
  2. Add a Postgres integration at `/settings/integrations?tab=postgres`
     referencing that secret name + the schemas to introspect (default
     `public`).
  3. On save, sua opens a connection, walks `information_schema.columns`
     - the primary-key view, builds a typed snapshot, stores it on the
       integration row, and closes the probe pool.
  4. At run time, agents reference any synthesised tool via the standard
     `tool:` field. The DSN is re-read from the encrypted secrets store
     per execute call; a pooled `pg.Pool` (1 per integration, 2 conns
     max, 30s idle) handles the actual queries.

  Trust posture:

  - Identifiers (schema, table, column, order_by direction) are
    validated against the snapshot before splicing into SQL — no quoted
    or mixed-case identifiers in this slice.
  - `where` keys are checked against the table's column list before any
    query runs; values are bound, never interpolated.
  - DSN never leaves the encrypted secrets store + the per-integration
    pool's memory.
  - Read-only: no insert / update / delete tools. Writes deferred to
    PR 4.D.

  Adds `pg ^8.20.0` as a runtime dependency. ~200 KB, well-maintained,
  zero new transitive secret-shaped strings.

  Tests: +18 (mapColumnType unit cases, generated-tool synthesis +
  resolution + execute error path, dashboard tab render + missing-DSN
  error). Plus 3 live tests that exercise introspection +
  parameterised reads against a real Postgres — gated by `PG_TEST_URL`,
  skipped without it.

  Total 1230 → 1242 passing (12 net new actually run; 3 skipped pending
  CI Postgres service).

- 021f499: Schema-aware save-time template validation (PR 4.C of Integrations).

  Catches typos in `{{upstream.<node>.<path>}}` references at agent save
  time instead of resolving silently to "" at run time. `ToolOutputField`
  now carries optional `items` / `properties`, and the CSV / Postgres
  generated tools populate per-row column schemas from their snapshots —
  so `{{upstream.fetch.rows.0.emial}}` fails save in the dashboard YAML
  editor with "Property 'emial' not found … Did you mean 'email'?".

  The validator is lenient: when a tool's output schema doesn't declare
  `items` / `properties` (legacy user tools, untyped built-ins), the
  walker stops without reporting. Field paths are only flagged when the
  schema is rich enough to disprove them.

  `parseAgent()` keeps its single-argument signature — the new
  `validateAgentTemplatePaths(agent, { resolveTool })` is opt-in and
  runs from the dashboard's YAML save handler, which already has the
  integrations + tool registries in scope.

- 1295333: `kind: sqlite` integration with auto-generated find / find-one / count tools (PR 4.E of Integrations).

  Point at a local SQLite file from Settings → Integrations → SQLite. sua
  introspects every base table via `sqlite_master` + `PRAGMA table_info`
  and synthesises three read-only tools per table:

  - `sqlite.<id>.<table>.find` — typed `where` / `order_by` / `limit`
  - `sqlite.<id>.<table>.find-one` — single row (or null)
  - `sqlite.<id>.<table>.count` — COUNT(\*) with optional `where`

  Mirrors PR 4.B's Postgres connector but with no DSN, secret, or pool —
  the file path is the whole config and `node:sqlite` (Node 22+ built-in,
  already used throughout) is the driver. Per-row schemas populate
  `rows.items.properties` so PR 4.C's save-time template validation
  catches column typos on SQLite-backed agents the same way it does on
  Postgres-backed ones.

  Read-only by default. Tables whose names don't match the safe
  identifier rule (lowercase letters/digits/underscores) are skipped at
  introspection time so no SQL injection vector reaches the generated
  tools.

- 16e9a9a: Settings → Integrations (PR 1 of 4): storage + UI for slack/webhook/file

  Adds the `integrations` SQLite table + `IntegrationsStore` (core),
  context wiring (dashboard), and a real `/settings/integrations` page
  that replaces the "coming in a later release" placeholder. Today
  covers three kinds — `slack`, `webhook`, `file` — lifted from the
  per-agent notify handlers so the model carries over unchanged.

  Each integration row stores names only: kind-specific config (URL,
  path, channel, mention, method) and `secretRefs` pointing at the
  encrypted secrets store. Actual secret values never touch the
  integrations table.

  Per-agent notify still reads its existing inline handlers; PR 2 of
  this series adds the `handlers[].integration: <id>` form so agents
  can reference these by id. PR 3 adds OAuth (loopback callback + Gmail
  kind). PR 4 folds the connectors-v0.17 plan in as `kind: csv` /
  `kind: postgres`.

  Includes 8 store tests (round-trip, slug validation, list-by-kind /
  by-user / pack ownership, cascade-delete, JSON corruption fallback)
  and 5 dashboard route tests (render, add, slug rejection, duplicate
  guard, delete). Pack-owned integrations show but their Delete button
  is disabled — pack uninstall remains the path to remove them.

- 75763e6: Layout curation now correctly handles draft/archived agents and stops loading hidden signals on Pulse.

  Three connected fixes after live-testing the curation flow:

  - **Curation reaches draft/archived agents.** The commit endpoint previously skipped agents whose status was `draft` or `archived`, so any draft agent with `pulseVisible !== false` slipped through curation and re-appeared on Pulse via the auto-"Other" container in `widget-layout.js.ts`. The Pulse view itself doesn't filter by status — only by signal + pulseVisible — so curation now matches that exactly.
  - **Planner sees the same set Pulse renders.** `gatherAgentMetadata` lost its archived/draft filter for the same reason; it now agrees with the Pulse route's actual visibility rule. The planner no longer wastes `topAgents` slots on agents that can never render (those without a `signal:` block — `build-planner`, `agent-analyzer`, `agent-builder`, etc. — already got excluded via the `!signal` skip; this PR just keeps that invariant clean).
  - **Hidden-signals section is compact.** Previously every hidden agent rendered as a full tile inside a `<details>` block. Now the section is a one-line summary (`N signals hidden from Pulse`) with **Show all** + **Manage in /agents** buttons. The route also skips the expensive `buildTile()` call for hidden agents — they only contribute to a count.

- f60a468: Layout planner becomes curation, not just rearrangement.

  Previously the planner bucketed every visible agent — typically dumping the long tail into an "Other" container. That's not what users actually want when they invoke "Improve layout": they want the top ~12 agents surfaced and the rest hidden. This release makes that the default behaviour.

  Changes:

  - **Prompt** (`agents/examples/layout-planner.yaml`): capped \`topAgents\` at 12, explicitly told the LLM that anything not in a container will have its \`pulseVisible\` set to false, and forbade catch-all "Other" / "Misc" containers.
  - **Commit endpoint** (`POST /pulse/layout-plan/commit`): no longer a no-op. Walks the agent store, sets \`pulseVisible=false\` on any visible agent absent from the plan's containers, and \`pulseVisible=true\` on any container-mentioned agent that was previously hidden. System tiles (`_system-*`) are skipped. Returns \`{ hidden: string[], unhidden: string[] }\`.
  - **Modal UI**: the proposed-layout screen now shows a "Will hide N agents" `<details>` block listing the agent ids that will be hidden, between the containers and the Apply button. Apply waits for the server commit before reloading.

  Hidden agents remain restorable from the "hidden signals" details section below the Pulse grid — single click brings them back.

- 9d99976: Three layout-planner fixes after live testing.

  1. **Empty containers no longer render.** `widget-layout.js.ts` skips a container at render time if none of its tile ids resolve to a rendered tile in the DOM (e.g. the planner included no-signal agents, or a tile was hidden between sessions and its id lingers in the saved layout). Edit mode still shows empty containers so the user can drag.
  2. **Planner orders containers by glance-value.** Prompt updated: high-frequency / daily containers go near the top of the array (containers render top-to-bottom); engineering/admin/infra containers go lower; system tiles anchor either the very top or the very bottom, not the middle.
  3. **Planner explicitly told not to include no-signal agents in containers.** Belt-and-suspenders: even though `gatherAgentMetadata` already filters them, the prompt now spells out that an AGENT_METADATA entry without a `title` means the agent has no Pulse signal and placing it in a container leaves the container empty.

- ed71f4c: Add the `LayoutPlan` zod schema for the upcoming layout-planner agent.

  Parallel to `BuildPlan` from `build-plan-schema.ts`. Defines the structured output the layout-planner emits in a `<plan>…</plan>` wrapper: a `summary`, a ranked `topAgents[]` with one-line rationales and optional `suggestedSize`, proposed `containers[]` (label + tiles) that mirror the `sua-pulse-layout` localStorage shape, and post-plan clarifying `questions[]`.

  Strict-mode validation catches the common LLM mistakes: duplicate tiles across containers, duplicate container labels (case-insensitive), duplicate topAgent ids. Loose enough that container tiles can reference any agent (not just topAgents) so lower-ranked agents can be placed without promotion.

  This PR is schema-only — no agent or UI yet. Part 1 of 4 in the dashboard-layout-improvement plan at `~/.claude/plans/how-would-you-improve-joyful-wadler.md`.

- 8a09dab: Allow system tiles (Pulse-synthetic widgets) in `LayoutPlan.containers.tiles`.

  The schema's tile regex was `/^[a-z0-9][a-z0-9_-]*$/` — letter/digit first. But Pulse's system tiles (Runs Today, Failure Rate, Avg Duration, Agent Count) use a leading underscore by convention (`_system-runs-today`, etc.) to mark them as synthetic. When the layout-planner saw them in `CURRENT_LAYOUT` it correctly placed them in containers, but validation rejected the plan.

  Tiles now match `/^_?[a-z0-9][a-z0-9_-]*$/` — the leading underscore is optional. The `topAgents.id` regex stays unchanged: that field is real agents only.

  The layout-planner prompt was also updated to teach the LLM the new rule explicitly (and to include a system-tile container in its in-prompt example).

- 621939d: Layout planner can now surface installed agents that aren't on the current dashboard.

  The Improve-layout wizard previously only rearranged agents already on the surface (curation-only). It now also sees the rest of your installed catalog as `available` agents and can bring them onto Pulse or a named dashboard. The `LayoutPlan` schema gains an optional `toAdd[]` field; the wizard shows a "Will add N agents" details panel alongside the existing "Will hide/remove N agents" panel. Drafting brand-new agents that don't exist yet is still the job of build-planner / "Build from goal".

- 3a0f43d: Add the `layout-planner` agent.

  Single-node `type: llm-prompt` agent at `agents/examples/layout-planner.yaml` that reads `CURRENT_LAYOUT` + `AGENT_METADATA` + an optional `FOCUS` statement and emits a structured `LayoutPlan` JSON (introduced in the previous PR) wrapped in `<plan>...</plan>` tags. The prompt teaches the LLM the ranking rules (FOCUS-first, then a recency × reliability × frequency combination), the container grouping rules (1–6 containers, unique labels, each tile in exactly one container), and when to emit clarifying questions (FOCUS empty → ask about ranking heuristic).

  The route handler + UI come in a later PR; this commit is the agent and a regression test that locks the prompt's embedded `<plan>` example to the schema. Editing the prompt's example out of sync with the schema fails the test.

- 07f661d: Layout planner can now suggest brand-new agents to draft (Path B-lite), and the wizard stops calling installed agents "new".

  Two changes:

  - **Prompt vocabulary** — the planner used to call already-installed agents "new" when surfacing them via `toAdd`, which implied fresh code. It now says "from your catalog" / "already installed" and reserves "new" for agents that don't exist yet.
  - **`needsNew[]`** — a new optional field on `LayoutPlan` for brand-new agent specs (`purpose` + optional `suggestedName`). When FOCUS asks for an agent that doesn't exist anywhere, the planner emits the spec here instead of inventing an id. The wizard renders a "Draft N new agents" section with a link to Build from goal; drafting happens out-of-band, and the user re-runs Improve layout afterward to surface the new agent. Schema validates that needsNew names don't collide with container tiles or `toAdd[]`.

  Full inline build-planner orchestration (Path B proper) is still deferred.

- abed134: Layout planner can now draft brand-new agents inline via build-from-goal hand-off (Path B), and stops speculatively adding agents you didn't ask for.

  Two changes:

  - **Inline drafting** — clicking "Draft these agents" in the Improve-layout wizard no longer dumps you on /agents. It opens the Build-from-goal modal pre-filled with the synthesized goal, you go through the full critic-loop / questions / YAML-edit / commit flow there, and when you commit, you're returned to the layout wizard with the freshly drafted agents merged into the plan in a "Newly drafted" container. One click to Apply layout finishes the job. State is persisted in `sessionStorage` (1h TTL) so the original plan survives the round-trip.
  - **Conservative `toAdd`** — the planner used to surface available agents whenever they "fit the layout" or "filled an obvious gap", which caused unwanted additions like `system-health` showing up on dashboards where the user only asked for a couple of new agents. The prompt now requires FOCUS to explicitly name a topic or agent before anything in `toAdd` is allowed. Empty `toAdd` is the default.

  The build-from-goal modal is now also rendered (hidden) on `/pulse` so the hand-off works there too.

- 0a88b2e: Constrain the layout-planner to curation-only and require plain-text question fields.

  Two prompt fixes after live testing:

  1. **Scope.** The planner was hallucinating a "suggest new agents" capability. It would list agents from training data (or from the prompt's own example agent ids) and claim to be adding them to the dashboard — but the commit endpoint can only curate within the agents already on the surface (`AGENT_METADATA`). The prompt now explicitly says: _you cannot suggest agents that aren't in `AGENT_METADATA`_. If the user's FOCUS asks for new agents, the planner emits a question redirecting them to Add tile / Build from goal. The `summary` field is also constrained — never claim to "suggest N new agents".
  2. **Question format.** Clarifying questions were rendering as raw `**markdown**` and unbroken text because the LLM was stuffing multi-line bulleted catalogs into a single question's `text` field. The renderer (correctly) escapes HTML. Prompt now requires: one short plain-text question per entry, no markdown, no line breaks, alternatives live in `options[]` for select-style rendering — not enumerated inside `text`.

- ec676a1: Add `computeLayoutSuggestions()` helper for the Pulse "Improve layout" wizard.

  Pure heuristic — no LLM. Takes agent metadata + the current layout JSON and returns up to 5 suggestion pills for the modal's pill row. Three dynamic (state-derived) pills come first when triggered:

  - **Surface failing agents** — when one or more agents have `successRate < 0.5` and have run in the last 30 days.
  - **Group ungrouped agents** — when two or more agents aren't in any container.
  - **Hide stale agents** — when one or more agents haven't run in 30+ days.
  - **Combine monitoring agents** — when two or more agents match `monitor|health|uptime|watch|alert|status|ping|check` in their id or title.

  Dynamic pills are capped at 3 (ordered by signal strength); static fillers (Group by topic, Rank by reliability, Surface daily-run, Pin top 5 reliable) fill the remaining slots up to a 5-pill cap. Each pill has a short `label` for the chip and a longer `prompt` that fills the FOCUS textarea on click — dynamic pills include the affected agent ids inline so the downstream layout-planner can act directly.

  Routes and modal UI come in the next PR; this commit is unit-test-only.

- 5d10f71: Expose per-node LLM options (provider, model, maxTurns, allowedTools) on the add-node and edit-node forms.

  The schema has always honored these fields, but the dashboard only exposed `provider` (and only on the edit-node page). Authors who wanted to allowlist tools the LLM could invoke (Read, Write, Edit, web-search, MCP tools) or override the model had to drop to YAML. The deleted `claude-code` built-in tool used to surface them via its `toolInputs` schema; PR #297 inadvertently took that affordance with it.

  A new `renderLlmOptions()` helper sits alongside the Prompt textarea on both forms, inside the same `data-node-field="llm-prompt"` container so the existing tool-picker show/hide logic catches it. A matching `parseLlmOptions()` reads the form body and persists fields on the node. Empty fields are omitted (no spurious `model: ''` in YAML).

- af5edb9: Add `llm-prompt` as the canonical node type for LLM-prompt steps; keep `claude-code` as a legacy alias.

  The `claude-code` spelling was load-bearing in agent YAML even though the field has always been provider-agnostic (the actual CLI is chosen by `provider:`). This release teaches the schema, dispatcher, and UI to accept both spellings interchangeably. A new `isLlmPromptType()` helper consolidates the recognition logic. Every existing agent loads byte-identically — no migration required.

  Authors writing new agents can use either spelling. Future releases will migrate the example agents and docs to `llm-prompt`.

- 81dd182: Single source of truth for LLM provider metadata.

  Adds `PROVIDERS` registry + `ProviderDef` type in `@some-useful-agents/core`, with one entry per supported CLI (display name, binary, version argv, prompt argv). `detectLlms()` and `invokeLlm()` now iterate the registry instead of hard-coding two branches. The dashboard's "New Agent" form reads provider display names from the same registry, and its TYPE radio is relabeled "LLM Prompt — runs an LLM prompt — you have {list} installed" so users see which CLIs are actually on PATH. Public API of `detectLlms` / `invokeLlm` is unchanged; this PR is preparation for adding more providers without a parallel call path.

- 262ffa9: Replace Gmail OAuth with a generic `mcp-tool` integration kind

  Reverses #264 (OAuth + Gmail) in favour of delegating OAuth-backed
  services to already-connected MCP servers. Claude (and Claude Desktop)
  already handles the OAuth handshake for Gmail, Calendar, Drive, Notion,
  Linear, etc.; sua doesn't need to re-broker.

  **Removed:** every Gmail / OAuth code path — `packages/core/src/oauth/`
  (PKCE + state store + Google driver), the `/oauth/callback` +
  connect/disconnect routes, the `gmail` notify handler, the Gmail setup
  guide in the integrations UI, and all the supporting tests. No
  external API surface left.

  **Added:** an `mcp-tool` integration kind that pairs an MCP server
  (from `/settings/mcp-servers`) with a specific tool name + optional
  default inputs. Notify handlers reference it via:

  ```yaml
  notify:
    on: [failure]
    handlers:
      - type: mcp-tool
        integration: user:gmail-via-mcp
        inputs:
          body: "Run {{run.id}} failed: {{run.error}}"
  ```

  The dispatcher merges `default_inputs` from the integration row with
  the handler's `inputs` (inline wins), runs template substitution for
  `{{vars.X}}`, `{{agent.id}}`, `{{run.id}}` etc., and calls
  `callMcpTool()` against sua's existing pooled MCP client — the same
  primitive in-DAG MCP tool nodes use, so notify dispatch reuses the
  connection pool.

  **Trust model:** zero new secret surface. The MCP server's auth lives
  in `mcp_servers.env_json` / `url` already; sua never touches the
  underlying credentials.

- 7f41ba0: Migrate example agents, docs, and the `/agents/new` form to the canonical `type: llm-prompt` spelling.

  All eleven `agents/examples/*.yaml` (and `agents/local/claude-hello.yaml`) now use `type: llm-prompt` instead of the legacy `type: claude-code`. The dashboard "New Agent" form, its POST handler, and the related copy emit `llm-prompt` for newly-created agents. `build-planner.yaml`'s prompt template and `agent-builder.yaml` / `agent-analyzer.yaml`'s in-prompt guidance text were updated so generated/reviewed agents also use the new spelling.

  Existing agents on disk that say `type: claude-code` continue to load byte-identically (alias preserved from PR 2). ADR-0023 records the decision and consequences. `docs/agents.md` carries the one-paragraph alias note.

  No runtime behavior changes.

- ee8cd9c: notify: handlers can reference a saved integration by id

  PR 2 of 4 of the Settings → Integrations workstream. Notify handlers
  gain an optional `integration: <id>` field. When set, the dispatcher
  resolves the named integration from #262's store at fire time, merges
  its config (webhook URL secret, channel, path, etc.) into the handler,
  and unions the integration's `secretRefs` into the resolution bag so
  agents no longer need to repeat them in `notify.secrets`.

  Inline fields on the handler still override the integration's config
  — useful when one agent wants a different channel than the saved
  default. Missing or wrong-kind integration logs and skips the
  handler, never failing the run (matches the existing reliability
  contract).

  YAML schema gates: each handler must EITHER reference an integration
  OR carry its kind-specific required inline fields (webhook_secret /
  url / path). Existing YAML keeps working unchanged.

  Dashboard: the per-agent Notify card now shows a per-handler
  "Integration" dropdown listing matching kinds (with a link to manage),
  plus a fall-through "Inline config (legacy)" option.

  Tests: +5 dispatcher tests covering successful resolution, inline
  overrides, missing-integration skip, kind-mismatch skip, and the
  integration-driven secret union.

- 68174cc: OAuth infrastructure + Gmail integration kind (PR 3 of 4)

  Third PR of the Settings → Integrations workstream. Adds a generic
  OAuth flow (PKCE + S256 challenge, in-memory state map, single-use
  state consumption, stable `/oauth/callback` redirect_uri on the
  dashboard's existing port) and uses it to land the first OAuth-backed
  integration kind: `gmail`.

  How it works:

  - User creates a Google Cloud OAuth client (type "Desktop app"),
    registers `http://127.0.0.1:3000/oauth/callback` as a redirect URI.
  - User adds the client_id + client_secret in `/settings/secrets`.
  - User creates a Gmail integration in `/settings/integrations` and
    clicks **Connect Google**. The dashboard generates state + PKCE
    verifier, redirects to Google consent, and on callback exchanges
    the code for tokens.
  - Refresh token is stored in the encrypted secrets store as
    `<INTEGRATION_ID>__REFRESH_TOKEN`. The integration row gains
    `connected_account` (the user's email), `connected_at`, and
    `refresh_token_secret` so handlers know what to read.
  - Notify handlers of type `gmail` reference the integration by id +
    the inline per-message fields (`to`, `subject`, `body`). The
    dispatcher refreshes the access token per send and calls Gmail's
    messages.send API. Disconnect deletes the refresh token + clears
    the connected state.

  Tests: +18 (PKCE, state store, OAuth route flow, dispatcher Gmail
  handler success + missing-connection failure). Total 1218 passing.

- 2c82a16: dashboard: Permissions card on agent Config tab

  Surfaces the `permissions.imgSrc` allowlist (added in #256) on the
  agent detail Config tab. New POST /agents/:id/permissions route accepts
  a newline / comma / space-separated host list, normalises (lowercases,
  strips https:// + paths + ports so users can paste full URLs), dedupes,
  validates each entry against the host regex, and creates a new agent
  version. Empty input clears the allowlist. Pack-installed agents pick
  up the same UI — edits become a local user-version on top of the pack.

- d83b9ce: Planner refactor PR 3 — cross-run memory.

  The planner now reads prior committed plans for similar goals before composing a new one. Implements the `understand` phase of the loop principles: before reaching for the LLM, retrieve what worked last time and pass it as context.

  - **`PlannerMemoryStore`** — new SQLite table `planner_memory` (one row per committed plan with goal + tokens + intent + plan_json + attempts).
  - **`findSimilarCommittedPlans`** — bag-of-words Jaccard retrieval; intent equality as a hard filter when known. Ranked by similarity DESC then attempts ASC (prefer plans that took fewer planner tries — cheap quality signal). MVP-level; embeddings replace this when N grows.
  - **`formatPriorPlansBlock`** — renders top-K candidates as a `<priorPlans>` block (score / attempts / intent / goal / newAgent ids). Compact summary, not full plan JSON.
  - **Initial kickoff retrieves by goal only** (intent not yet known); **retries retrieve by goal AND intent** (sharpest signal once classified).
  - **Commit hook writes** to memory when the user clicks Commit on the wizard. Only when something actually landed AND telemetry has goal+intent.
  - **Build-planner prompt** acknowledges `<priorPlans>` — prefer reuse when patterns match, ignore when they don't.
  - **Escape hatch**: `SUA_PLANNER_MEMORY_DISABLED=1` env var skips memory injection without a redeploy.

  15 new tests across memory-store, retrieval, and runner. Third of a planned 4-PR refactor.

- a1f854f: Planner refactor PR 1 — extract the inline critic-retry from run-now-build into a `PlannerLoopRunner` class with named phases (observe / evaluate / reflect / compose / done / failed). Behaviour-equivalent.

  The extract → parse → schema-validate → autofix → critic → maybe-retry sequence used to live inline at run-now-build.ts:820-950. It's now in `packages/core/src/planner-loop/{types,primitives,runner}.ts`. Each primitive is a small TS function; the runner orchestrates them and emits a uniform `LoopStepRecord` per phase so PR 2 can drop a smoke-run eval next to the critic and PR 3 can add cross-run memory without churning the dashboard route.

  No user-visible change. Tests cover the 9 distinct paths through the runner (no plan, JSON parse fail, schema invalid, fallback to nodeExecResult, critic pass, critic fail with retry, critic fail with budget exhausted, retry-spawn-fails, autofix invocation). First of a planned 4-PR sequence (see plan).

- bd29502: Planner refactor PR 2 — smoke-run eval + structured step log.

  After PR 1 named the planner's loop phases, this PR makes "validated, not just produced" real:

  - **`smokeRunNewAgents(plan, ctx)`** — runs `parseAgent` on each newAgent then a per-agent `validateOnly()` that catches runtime gotchas the structural critic and zod schema can't see: shell `tool:` refs that aren't in the known-tools catalog, `signal.mapping` fields naming an output key the agent doesn't declare, typed-widget field names not matching declared outputs.
  - **`PlannerLoopStepLogStore`** — append-only SQLite table `planner_loop_steps` (one row per primitive invocation per attempt). Persisted from the dashboard route after each `loopRunner.advance()` so per-run "what did the planner actually do" can be reconstructed from a single SELECT.
  - **Telemetry columns** — `smoke_run_status` and `smoke_run_errors` added to `planner_telemetry` (PRAGMA-guarded ALTER, safe on existing DBs).
  - **Combined feedback** — when both critic and smoke flag issues, both blocks are appended to the GOAL on retry so the planner sees the full picture.

  The dashboard route now threads `loadKnownToolIds` (builtins + user tools) into the runner. Smoke-flagged retries surface as `smokeErrors: [{ agentId, errors[] }]` alongside `criticErrors` in the wizard's polling response.

  19 new tests across smoke-eval, step-log-store, and runner. Second of a planned 4-PR refactor (see [plan](/.claude/plans/i-need-to-refactor-peaceful-salamander.md)).

- 5787f35: v0.21.0 — integrations, the Improve-layout wizard, the build-from-goal orchestrator, and widget controls everywhere.

  This release rolls up the work since v0.20.0. Headline additions: a Settings → Integrations
  surface with CSV / Postgres / SQLite / Gmail (OAuth) kinds and auto-generated tools; the
  Improve-layout wizard on Pulse and any named dashboard (Path A adds installed agents, Path B
  drafts new ones inline); the build-from-goal planner split into a `goal-surveyor` +
  per-fragment `agent-drafter` (each behind its own critic) + `dashboard-designer` orchestrator;
  output-widget controls (`sort` / `filter` / `paginate` / `field-toggle` / `view-switch` / `replay`)
  that render everywhere and are restylable by the widget author; per-node Advanced LLM options
  (provider, model, maxTurns, allowedTools); and the `llm-prompt` node type (canonical rename of
  `claude-code`, with the old name preserved as an alias). Plus dashboard polish — tile first-run
  auto-execution, in-place "Run again", a one-click CSP image-allow modal, and a build stamp.

- 05b87a6: dashboard: schedule preset chips on agent → Config → Schedule

  The cron input stays as the source of truth, but a row of preset chips
  (Every 5m, Every 15m, Hourly, Daily 8am, Weekdays 9am, Mon 9am, Disable)
  sits above it. Click a chip to fill the input. The chip matching the
  current value highlights so it's obvious which preset is active. Typing
  a custom expression still works and the existing English preview
  ("Currently: Every day at 8:00 AM") validates the result.

- d2e3771: Layout planner: system tiles first, daily second. Pulse count differentiates agents from system widgets.

  Two clarifications after live testing:

  - **Canonical container order.** The prompt previously offered the LLM a choice between system-tiles-top and system-tiles-bottom. Made it prescriptive: system tiles always anchor the first container ("Health" / "Overview"), daily-glance content second, lower-frequency containers below. FOCUS can still override ("hide system stats"), but the default is now opinionated.
  - **Page count differentiates tile kinds.** The Pulse header previously read "16 signals, 28 hidden" which conflated 12 agent tiles with 4 synthetic system widgets. Now reads "12 agents + 4 system · 28 hidden" so the cap that matters to the user (agent count) is visible directly.

- 97a8c7a: First-class `table` field type for `dashboard` widgets — declare columns inline instead of writing `<table>` markup in an ai-template.

  A `table` field reads a top-level JSON array from the run output and renders a row-per-item HTML table over it. Columns are declared as `[{ name, label?, format?, href?, text? }]`; `format: link` columns wrap the cell in `<a href>` driven by `href` (per-row JSON key holding the URL) and `text` (per-row key OR literal label fallback like `"Apply →"`). Empty / missing arrays still render the header row plus a "No rows" caption so the column structure stays visible.

  Sort / filter / paginate `WidgetControl`s attach by sharing the field's `name` — same grammar and per-field URL state (`?ws_<field>=`, `?wf_<field>=`, `?wp_<field>=`) as ai-template widgets. Discovery catalog updated with the new field type, schema, and a complete example. Editor preview synthesises three sample rows so authors can see the column layout immediately.

- 8259154: ai-template `{{#each}}` blocks now support item-scoped `{{#if item.field}}` and `{{#unless item.field}}` conditionals.

  LLMs reach for the per-row form constantly when describing "show a link if the row has a url, else show a dash." Previously only `{{#if outputs.NAME}}` was supported, so authors who wrote `{{#if item.url}}` inside an `{{#each}}` got both branches rendered with raw `{{#if …}}` / `{{/if}}` tokens leaking to the page. The `#each` body rewriter now evaluates item-scoped conditionals per-iteration. Bare `{{#if item}}` (testing the whole item) also works, useful for primitive arrays. Single-level only, matching the `#each` body's non-greedy match. Discovery catalog updated to advertise the syntax.

- 9664423: Tool-usage visibility on `/tools/:id` and the agent overview.

  The `/tools/:id` detail page now has a "Used by" section listing every agent in the catalog that statically references this tool — sourced from the parse-time `agent.capabilities.tools_used` (covers explicit `tool:`, type-based desugaring, and node-level `allowedTools`). Empty state renders an explicit "no agents reference this tool yet" line.

  Agent overview's tool badges now use the same canonical source, so badges include `allowedTools` entries that the previous inline derivation missed. Claude-code-native tools (`Bash`, `Edit`, `NotebookEdit`) render as plain badges instead of dead links to `/tools`.

  This is the first slice of the tool-policies feature (PR A: visibility surface). The policy file shape, enforcement engine, and CLI/dashboard rule editor land in PRs B–D.

- 99c9f5a: Surface installed LLM providers on the `/tools` catalog page.

  A new "LLM providers" section above the user / built-in tabs lists every entry in the provider registry with its installed status (resolved from `$PATH` at request time), version string, and "used by N agents" count. Counts walk every active agent's nodes, resolve each LLM-prompt node's effective provider (`node.provider ?? agent.provider ?? 'claude'`), and tally agents (not nodes) per provider — an agent with five Claude nodes counts once.

  Cards are read-only — no invoke button. The intent is _discoverability_: it gives back what the deleted `claude-code` built-in tool used to provide (a visible entry on the tools page) without re-introducing a parallel call path. Providers that aren't on PATH render with a "not on PATH" badge and the install hint instead of a version.

  Closes the LLM-prompt unification plan (PR 5 of 5). Adding a third provider in the future remains one entry in `PROVIDERS` from PR 1 — the catalog row appears automatically.

- 43f84c8: Widget controls (`sort` / `filter` / `paginate` / `view-switch` / `field-toggle` / `replay`) now render everywhere a widget appears — Pulse, home dashboard, interactive tiles, run detail, agent detail — and look-and-feel is owned by the widget author's `<style>` block instead of hardcoded inline styles.

  **Previously**: Pulse / home / interactive callers passed `controlState=undefined`, which short-circuited both the data-transform step (schema defaults like `sort.default: date desc` and `pageSize: 5` never applied) and the controls-row rendering. Tables looked unsorted/unpaged on every surface except the agent detail page.

  **Now**: those callers pass an empty `controlState ({})`. Schema defaults take effect on every surface; the interactive controls (chips, filter input, page nav) appear on every surface and respond to URL state the same way everywhere.

  **Styling contract**: control renderers emit semantic CSS classes (`.wc-row`, `.wc-group`, `.wc-chip`, `.wc-chip--active`, `.wc-clear`, `.wc-input`, `.wc-button`, `.wc-page-info`, etc.) with no inline `style="…"` attributes. The dashboard ships sensible defaults in `components.css`. Agent `<style>` blocks can override appearance — e.g. `<style>.wc-chip { background: var(--my-brand); }</style>` inside an `ai-template` template restyles the chips on that widget specifically.

  Two PRs ago (#278) we made the sanitizer preserve `<style>` blocks specifically so this pattern would work; this PR completes the loop.

- e1d0cf9: Per-field state for the `sort` / `filter` / `paginate` widget controls (PR #279 follow-up).

  **URL grammar changed**:

  - `?ws=<col>-<dir>` → `?ws_<field>=<col>-<dir>`
  - `?wf=<query>` → `?wf_<field>=<query>`
  - `?wp=<n>` → `?wp_<field>=<n>`

  Previously the global params applied to every control whose column list matched the named column. A widget with two `sort` controls on different arrays (e.g. `daily` + `models`, both with a `tokens` column) couldn't be sorted independently — `?ws=tokens-asc` re-shaped both. URL params now scope to the control's `field`, so each table keeps its own state.

  Also tightens the numeric-sort detector to handle common display formatting:

  - Currency prefixes (`$`, `€`, `£`, `¥`) — `"$711.63"` now sorts as `711.63`
  - Percent suffix (`%`) — `"95%"` sorts as `95`
  - Thousands commas (`"$1,234.56"`) — sorts as `1234.56`

  SI suffixes (`K`/`M`/`B`) are still treated as strings — those need magnitude logic that's a separate design call. Agents that want SI-formatted display + numeric sort should surface a parallel `<col>_raw` numeric column.

  **Breaking**: callers that hand-built `WidgetControlState` with scalar `sort` / `filter` / `page` fields must switch to `ReadonlyMap<field, …>`. Only the two dashboard route handlers and the test suite have this shape internally; agent YAML / outputWidget schemas are unaffected.

- 670a46e: Three new output-widget controls: `sort`, `filter`, `paginate`. They operate on top-level arrays in the agent's JSON output (e.g. `outputs.rows`, `outputs.daily`) and slot into the existing URL-driven control system — no client JS, full SSR.

  ```yaml
  outputWidget:
    type: ai-template
    template: <table>{{#each outputs.daily as d}}<tr>…</tr>{{/each}}</table>
    controls:
      - type: filter
        field: daily
        columns: [date, top_model]
      - type: sort
        field: daily
        columns: [date, cost, tokens]
        default: date desc
      - type: paginate
        field: daily
        pageSize: 10
  ```

  URL grammar:

  - `?ws=<column>-<asc|desc>` — sort
  - `?wf=<query>` — case-insensitive substring filter across the listed columns
  - `?wp=<n>` — 1-based page index

  Order applied per field: filter → sort → paginate. Changing sort or filter resets the page to 1; pagination preserves the active filter + sort. Empty arrays / non-array fields no-op gracefully. Stable sort, nulls last, numeric vs string sort inferred from the data.

  Only takes effect on `ai-template` widgets today — the typed widget renderers (`dashboard`, `key-value`, `raw`, `diff-apply`) don't surface array data yet. Coming next: a first-class `table` field type on `dashboard` widgets.

- dd4b78a: dashboard: Build-from-goal Plan-ready stage gets an "Update plan" form

  The Questions block now renders a textarea + **Update plan** button. Typing
  clarifications and clicking Update plan re-runs the planner with the
  original goal plus the appended answer, instead of asking the user to
  copy-paste their reply into the (now-hidden) goal field and start over.

  Also fixes a long-standing bug where clicking **Commit** threw
  `ReferenceError: runId is not defined` because `wireCommit` referenced a
  variable that lived inside an inner `.then` scope. The planner runId is
  now lifted to the outer planner-run scope so commit-time telemetry
  correlation works.

### Patch Changes

- c788a70: dashboard: + Add tile button is always visible on /dashboards/:id

  Previously the button was CSS-gated to edit mode, which made it
  invisible to users who hadn't clicked Edit Layout first. Adding a
  tile is non-destructive, so the gate was friction without payoff.
  The button (and the empty-section "no tiles yet" hint) now show
  without entering edit mode.

- eb7eff3: dashboard: + Add tile moves to the top action bar (was being DOM-wiped)

  The previous per-section + Add tile buttons were rendered server-side
  inside #dashboard-containers, but widget-layout.js.ts wipes that host
  on load and re-renders sections from a client-side layout. So the
  buttons disappeared the moment the page hydrated.

  Move to a single + Add tile primary button in the top action bar
  alongside Edit layout / Edit sections / Save as pack. Modal still
  posts to section 0 (server-side section structure isn't visible in
  the live view anyway).

- a53adad: dashboard: pin "Create new" tiles at the top of the add-tile modal

  Replaced the small footer link with two full tile cards pinned at the
  top of the modal: **+ Blank agent** (links to /agents/new) and
  **✨ Build from goal** (opens the AI wizard). Cards use a dashed
  border to distinguish from existing-agent tiles, then turn solid +
  primary-accented on hover. Search filter only affects the agent grid
  below — the create tiles stay visible regardless of query.

- f55afe7: Make the Advanced LLM options disclosure on `/agents/new` visually prominent.

  PR #301 added the disclosure but styled it `dim text-xs`, which made it nearly invisible to anyone scanning the form. Now it renders as a bordered card with a semibold summary, an inline secondary hint listing the four fields it expands, and a divider above the expanded content.

- f336d0f: `ai-template` widgets now populate `{{#each}}` blocks from JSON wrapped in prose or a markdown fence — the common shape for claude-code summarisers that lead with a note and emit their JSON inside a ```json fence.

  `renderAiTemplate` previously did a bare `JSON.parse(output)` to seed top-level arrays / objects into the outputs map. Anything other than pure JSON threw, the outputs map stayed empty for top-level keys, and `{{#each outputs.rows as r}}` blocks rendered to nothing. Scalar fields (`{{outputs.total}}`) survived via the existing `extractField` backfill, but arrays didn't — extractField returns stringified JSON, which breaks `Array.isArray()` inside `#each`.

  Switching to `parseJsonFromOutput` (same recovery logic PR #274 added for scalar extraction) closes the asymmetry: arrays + objects now reach the template from prose-wrapped JSON the same way scalars already did.

- 3564c8c: Bump the build-planner's `plan` node from `timeout: 180 / maxTurns: 3` to `timeout: 360 / maxTurns: 5`. Three-minute ceiling was too tight when the planner has to draft multiple agents in one shot (now common via the Improve-layout → Build-from-goal hand-off, which can hand off up to 3 needsNew specs at once). Six minutes / five turns gives Claude room to produce the full plan without router-level timeouts.
- 4b3087c: dashboard: clear edit-mode flag on pagehide

  Followup to #258. Edit mode persisted across navigations (from #242)
  so returning to a layout surface re-entered edit mode unexpectedly.
  `pagehide` now clears the flag — edit mode still survives drags
  within a page session, but resets when you actually leave.

- 1a993ed: Preserve the execute bit on `dist/index.js` across rebuilds so `sua` stays runnable when the package is `npm link`-ed.

  `tsc` emits plain files without `+x`, so a clean rebuild against a globally-linked install (`npm link @some-useful-agents/cli`) silently breaks the `sua` shim until the next `npm install`. The build script now chmods the bin file after compilation. No effect on fresh installs (npm sets the bit itself during install) or published tarballs (npm preserves it).

- 1d128d9: Wire `integrationsStore` / `variablesStore` / `toolStore` into the `sua workflow run` CLI so one-shot CLI runs can resolve csv/postgres/sqlite generated tools, user MCP tools, and `{{vars.*}}` references.

  Previously only the daemon's schedule path and the dashboard run-now path opened these stores; the CLI runner skipped them and any v2 agent that referenced a generated tool failed setup with "Shell node 'X' has no command" (the executor falls through to legacy shell dispatch when the tool can't be resolved). Mirrors the existing wiring in `cli/src/commands/schedule.ts`. Each store opens best-effort — absence just means that feature doesn't resolve, same as the schedule path.

- 2cc72d3: Fix blank TEMPLATE picker in the Configure-tile modal on dashboard pages.

  The Configure-tile modal builds its template grid from a `#pulse-template-registry`
  JSON island that was only emitted on `/pulse`. Named dashboards (`/dashboards/:id`)
  reuse the same modal but never rendered the island, so opening Configure tile there
  showed an empty Template section. The island is now emitted on dashboard pages too.

- c560c69: Eliminate the kickoff race in the build orchestrator by accepting a caller-supplied `runId` on `executeAgentDag`'s options. `kickoffAgentRun` now pre-generates the run-id via `randomUUID()` and passes it through instead of trying to look up the just-created run via `queryRuns(agentName, limit: 1)` — that pattern was racy whenever multiple parallel kickoffs targeted the same agent (e.g. three `/agents/draft-one` requests, three `agent-drafter` runs, same agent name → all three queries returned the same most-recent row → all three "drafts" polled the same run → 1 succeeded, 2 failed with "agent id already exists"). Serializing the kickoffs (the previous fix in #330) only patched the in-orchestrator fan-out; this fix addresses the root cause so parallel `/agents/draft-one` calls work too.
- e0cc472: Harden the dashboard CSS bundler against the foot-gun where bare `tsc --build` skips `scripts/copy-assets.mjs` and leaves `dist/assets/` empty, causing the dashboard to serve five `/* missing */` stubs and a styleless page.

  Two changes in `routes/assets.ts`:

  - `loadDashboardCss()` now falls back to `<pkg>/src/assets/<name>.css` when `<pkg>/dist/assets/<name>.css` is absent. Dev workflows that build with bare `tsc` still get a fully-styled dashboard.
  - If _both_ locations are missing for every source file, the loader throws on startup with a message naming the most common cause ("re-run `npm run build`") rather than silently serving stubs.

  Plus a new vitest assertion (`serves a real /assets/dashboard.css`) that fetches the route and rejects any `/* missing */` content. CI now catches the regression at test time instead of at the user's hard-refresh.

- 86acb69: Fix the "delete empty dashboard?" prompt not appearing after removing the last tile. The trigger is now server-driven: the dashboard route reads the `?emptyDashboard=1` redirect flag, confirms the dashboard is user-owned and genuinely has zero tiles, and renders `data-offer-delete="1"` on the host element. The client reads that attribute directly instead of re-parsing `window.location.search` (more reliable), and the check runs before the layout/drag setup so it fires even if that machinery hiccups on an empty dashboard. Verified end-to-end against a running daemon.
- bc0a0fd: Give dashboard users more in-app context, and fix stale node-type labels.

  Adds compact, dismissible one-line intros to the Home, Pulse, and Integrations
  surfaces (dismissal persists in localStorage), a guided empty state on Home when
  no agents exist, and an actionable "no runs yet" state on the agent Runs tab.
  Fixes rendered terminology: `llm-prompt` nodes are no longer mislabeled as
  `claude-code` (node badges, control-flow "goes to" badges, the shared type
  badge, the /nodes catalog, and DAG node coloring all show the canonical name;
  `claude-code` is still accepted as the legacy alias).

- 15a39d6: Replace the two stacked native browser prompts on dashboard tile removal with a single in-app confirm modal. Previously, deleting a tile in edit mode fired the `onsubmit` `confirm()` AND the edit-mode `beforeunload` "Leave site?" guard — two system dialogs for one action. Now: tile-delete forms use `data-confirm-modal`, intercepted by a styled in-app modal (reusing the existing `pulse-configure-modal` chrome); confirming sets an intentional-navigation flag so the `beforeunload` guard doesn't double-prompt. Any plain form submit in edit mode also clears the guard so deliberate server actions don't trigger the "Leave site?" dialog.
- ad94b09: Tile removal on a named dashboard now (1) shows a confirm dialog before deleting and (2) keeps the user on the dashboard view afterward instead of bouncing them to `/dashboards/<id>/edit`. The X button in the dashboard view passes `returnTo=dashboard` to the delete route; the edit-sections page's existing flow (which legitimately wants to land on /edit) is unchanged.
- 5f88fbd: Run an agent once when it's first added to a dashboard, so its tile renders in place.

  A tile shows nothing until its agent has produced output, so adding a never-run
  agent to a dashboard left a blank card until the next scheduled or manual run.
  Adding a tile now fires one fire-and-forget courtesy run when the agent has no
  prior run, so the tile populates on the next render. Skipped for agents that
  already have a run (no redundant work when re-added or shared across dashboards)
  and for community shell agents that require explicit audit confirmation.

- 28e7274: Two fixes after the build-planner split:

  - **agent-drafter prompt**: tell it explicitly that `field-toggle` / `view-switch` controls aren't allowed on `ai-template` widgets — the HTML template owns layout. Without this rule the drafter was producing YAML that failed schema validation on every draft when it picked `ai-template`.
  - **Improve-layout proposed-layout copy**: when the plan has both `toAdd` (installed agents) and `needsNew` (to-draft specs), the "Will add N" panel headline now says "Will add N installed + M new" so the user understands Apply layout only would land just the N installed; Draft + apply lands all N+M.

- ca7be93: Two fixes for the Improve-layout draft flow:

  1. **Drafter run-id race**: serialize the orchestrator's drafter kickoffs. `kickoffAgentRun` resolves the new run-id via `queryRuns(agentName, limit: 1)` which is racy when N parallel kickoffs target the same agent — all three queries returned the same most-recent run-id and downstream polling observed the SAME run thrice. Symptom: 3 parallel "drafts" all produced identical output (same id, "agent-id already exists" collisions on 2 of 3). Serializing the kickoffs (a few-hundred-ms overhead) makes each query see its own freshly-created run. The LLM calls themselves still run in parallel.

  2. **Speculative `toAdd`**: tighten the layout-planner prompt with a `BEFORE_TOADD_RULE`. Every id in `toAdd[]` must be justified by a quotable substring of FOCUS. "Complements the layout" / "is a useful default" are NOT valid justifications. Adds 4 concrete examples (when toAdd is allowed vs must stay empty). Addresses `system-health` showing up whenever the user looks at a monitoring-themed dashboard, even when they asked for 3 brand-new agents.

- 5e974c0: Two fixes for the agent-drafter:

  - **Drafter prompt**: explicit STRICT rule about multi-line shell commands needing the YAML literal block scalar (`command: |` with indented body). The drafter was producing inline `python3 -c "..."` blocks that broke YAML parsing with "Implicit keys need to be on a single line."
  - **Orchestrator parse**: run `autoFixYaml` on the drafter's output before `parseAgent`, matching what the commit endpoint already does. Absorbs common LLM YAML mistakes (camelCase outputs, double-brace templates in shell nodes, etc.) so drafts don't fail validation on issues the autofixer would have caught downstream anyway. The autofixed YAML is stored on the draft so commit doesn't re-fix.

- 7043bd7: Critic + drafter-prompt fix for broken Pulse tiles on drafted agents. Pulse renders a tile from `signal.template`, not `outputWidget.type` — so an agent that declares an `ai-template` outputWidget but sets `signal.template` to a named slot template (e.g. `text-image`) renders the empty slot template on the tile and the rich widget never shows. `critiquePlan` now flags this (outputWidget present + `signal.template !== 'widget'`) so the per-drafter retry self-corrects, and the drafter prompt spells out the rule with ✓/✗ examples.
- 123f65c: Tighten the agent-drafter prompt with an explicit rule: ai-template placeholder paths are SINGLE LEVEL ONLY. The substituter supports `{{outputs.NAME}}` / `{{item.FIELD}}` but NOT nested paths like `{{outputs.featured_duel.title}}` or `{{item.away_pitcher.name}}`. The discovery catalog already documented this, but the drafter kept generating nested paths and the literals leaked into rendered tiles. The rule now lives in the drafter's own prompt with paired ✗/✓ examples and guidance to flatten nested outputs in a post-processing node.
- 6f76270: dashboard: prompt before navigating away from edit mode

  Adds a `beforeunload` guard while a layout surface (Pulse, Home, or
  /dashboards/:id) is in edit mode, so accidentally closing the tab or
  clicking a nav link mid-arrange triggers the browser's "leave site?"
  dialog. Drag/resize/palette changes already persist to localStorage
  instantly — this is purely a guardrail against losing your visual focus
  while still in the middle of arranging tiles. Browsers ignore the
  returned string and show their own generic dialog text.

- bd5f9f7: Scheduled agents fire their first window on daemon start, even with no prior `triggered_by='schedule'` run.

  Freshly registered scheduled agents used to silently skip their first window: `hasMissedFire(expr, undefined)` returned `false` for any agent that had never fired on schedule before, so the daemon's start-up catch-up logic skipped them. Manual fires (`triggered_by='cli'|'dashboard'`) didn't count toward seeding. Net effect: installing `daily-greeting` at 10 AM and starting the daemon meant nothing fired until 8 AM **the next day** — and only then because that fire seeded the catch-up for future windows.

  Now: when `since` is undefined, catch up if the most recent past cron tick is within the past 24 hours. Daily/hourly/sub-day crons fire on first daemon start as users expect. Weekly/monthly/yearly crons whose most recent tick is older than 24h aren't surprise-fired on daemon restart.

- e308131: Fix the × button on pulse tiles — it was toggling the legacy `signal.hidden` field, but the pulse-visibility filter has preferred `pulseVisible` since v0.19. Once any agent had `pulseVisible` set (which the Config-tab visibility toggle does on first click), clicking × posted successfully but the tile stayed visible.

  `POST /agents/:id/signal/toggle` now flips `pulseVisible` instead. The hide-all / show-all handlers + the Config-tab toggles all use the same field, so behaviour is consistent across surfaces.

- f53d2bf: ci: gitleaks secret-scan on push + PR

  Adds `.github/workflows/secret-scan.yml` running gitleaks on every
  push + pull request. Catches secret-shaped strings (`xoxb-…`,
  `ghp_…`, `AIza…`, base64 RSA keys, …) before they hit main on a
  public repo. Config in `.gitleaks.toml` extends the upstream default
  ruleset and allowlists test fixtures that intentionally hold
  secret-shaped strings (redactor self-tests, env-builder fixtures,
  ADR examples).

  `scripts/install-hooks.sh` is an opt-in local pre-commit hook that
  runs the same scan against staged changes so leaks die at commit
  time rather than after a force-push. Not auto-installed by
  `npm install` — explicit by design. Documented in docs/SECURITY.md.

- cd78065: Fix Improve-layout inline drafting: commit each drafted agent as its own single-agent BuildPlan instead of batching them into one commit. The commit endpoint schema requires `intent='agent'` to have exactly one `newAgents` entry, so the batched commit failed validation when the user drafted more than one agent at a time. Now: one commit per drafted agent, sequential; partial successes are surfaced and the layout still applies for whatever landed.
- 4dcf360: Fix duplicate-container overlap in the dashboard layout after repeated Improve-layout runs:

  - **Merge instead of duplicate**: `mergePlanWithDraftedAgents` now reuses an existing "Newly drafted" container if one is in the plan (carried over from a prior session by the planner). Previously it always appended a new one, producing two sections with the same label that overlapped visually.
  - **applyPlan dedupes by label**: the wizard's localStorage writeback now collapses any duplicate-label containers (case-insensitive) before saving, so even a plan that slips through with duplicates resolves into one section with the union of tiles.
  - **Server-side commit dedupes too**: `/dashboards/:id/layout-plan/commit` now merges duplicate-title sections before writing `dashboard.layout.sections`. Defensive — keeps the persisted layout clean regardless of what the client sent.

- 794465b: Refine-this-plan UX fix: when the user has typed into the refine textarea (or answered a clarifying question), "Update plan" promotes to primary styling and "Apply layout" demotes to ghost. Matches actual intent — if you're typing feedback, you mean to iterate, not commit. Repeated mis-clicks on Apply during refinement triggered this. The refine block is also now boxed (subtle surface-raised background, border) and sits with more breathing room above the Cancel/Apply action row so the two regions are visually distinct.
- 06c86a1: dashboard: tabs on Settings → Integrations + Gmail setup guide

  The integrations page is now tabbed by kind (All, Slack, Webhook, File,
  Gmail) so the surface stays scannable as more kinds land. The active
  tab is in the URL (`?tab=slack`), so deep links and form-error
  redirects land on the right card.

  The Gmail tab opens with a step-by-step setup guide pointing at
  `console.cloud.google.com` (not `admin.google.com`, which is a
  different surface that doesn't expose OAuth client creation), with
  direct links to each console page: create project, enable Gmail API,
  configure consent screen with the right scope, create the OAuth 2.0
  Client ID with the redirect URI registered. Also explains why sua
  asks the user to bring their own credentials (no embedded client →
  no Google verification gate → trust-clean for an open-source tool).

- acf89a5: The "Draft these agents" CTA now sits in the action row alongside Cancel and Apply layout, so all three choices are visible together: Cancel · Apply layout only · **Draft N agents + apply**. When the planner emits `needsNew[]`, Draft becomes the primary button (since the user explicitly asked for new agents) and Apply layout demotes to a ghost-style "skip drafting" escape hatch.
- 9bc2433: The Improve-layout wizard now auto-retries once on schema-validation failures, and the planner prompt has a strict, example-laden agent-id-format rule up front. Cuts down on user-facing schema errors like `topAgents.id must be lowercase_with_dashes_or_underscores` that the planner can fix itself.
- 2db5fdc: Layout planner no longer emits empty containers on named dashboards.

  The prompt previously told the planner to lead with a "Health" container holding the four system tiles. Pulse has those tiles; named dashboards don't. On a dashboard, the planner would dutifully emit an empty Health container and the whole plan failed schema validation (`containers.0.tiles must have at least one entry`). The rule is now conditional on `CURRENT_LAYOUT` actually containing system tiles, with an explicit "never emit a container with zero tiles" rule up top.

- 9dee250: The Improve-layout wizard's proposed-layout view now has an always-visible "Refine this plan" textarea + Update plan button just above the action row. Lets you redirect the planner ("drop stock-ticker", "go more educational", "no crypto") without backing out to the original FOCUS field. Previously Update plan only appeared when the planner emitted clarifying questions; now it's always there.
- dff8738: Edit mode on Pulse + dashboards now persists across page reloads.

  Edit Layout was a JS-only toggle that reset to off on every full page reload. Since most edit actions (configure tile, change palette, hide signal, drag-and-drop save, container delete) trigger a form POST + redirect, every tweak kicked the user out of edit mode and they had to click Edit Layout again before the next change.

  Persisted now in localStorage under `${storageKey}-edit-mode` (matched the existing `-palettes` / `-sizes` / `-collapsed` keys). Per-dashboard isolation is automatic via the runtime key suffix already used for the other keys.

- 5961e20: Run "Run again" in place on Pulse / dashboard widget tiles.

  Clicking a widget tile's "Run again" button used to start the run and then
  redirect to the run detail page, dropping you off the dashboard. It now
  re-runs the agent and refreshes the tile in place — the same in-place flow
  interactive widgets already use. Without JS the button still falls back to
  the run detail page, so nothing breaks.

- 9004048: Move the `chmod +x packages/cli/dist/index.js` from the cli package's build script into the root `npm run build` script.

  PR #299 added the chmod to `packages/cli/package.json`'s `build` script, intending to restore the execute bit on every CLI rebuild. But the root `npm run build` uses `tsc --build` (the TypeScript composite-project orchestrator), which compiles every workspace package but doesn't execute per-package npm scripts. So the chmod was bypassed on every full root rebuild — which is the workflow contributors actually use after a clean (per `CLAUDE.md` / `feedback_clean_build_before_push.md`).

  Symptom: `sua --version` started printing `permission denied: sua` again after any `rm -rf packages/*/dist && npm run build` cycle. Now the chmod is in the root build script so it's guaranteed to run after every full build, regardless of which entry point was used.

- ffb85c6: `sanitizeHtml` now preserves `<style>` blocks (with their bodies scrubbed for `javascript:` / `expression()` / `behavior:` / external `@import`) instead of stripping them entirely. ai-template widgets that rely on CSS-grid or flex layout — e.g. hero stat cards, dashboard hero sections — render with their intended layout instead of falling back to vertical block stacking.

  Threat model unchanged in practice: the dashboard's CSP already permits `'unsafe-inline'` styles, and the new `sanitizeStyleBlock` helper applies the same scrubbing the existing inline-`style="…"` sanitizer uses (kills `javascript:`/`expression()`) plus stylesheet-specific defenses (`behavior:`, external `@import`). `<script>` and other dangerous block constructs still get stripped.

- 040f530: Fix pulse tile footer being overlapped by tall interactive widgets.

  When a tile renders an interactive widget whose inputs form is taller than the tile's `max-height: 400px`, the footer (agent link + run age) used to scroll with the content and end up visually overlapped by the form fields — making the agent link unreachable and the timestamp invisible.

  `.pulse-tile__footer` now uses `position: sticky; bottom: 0; background: var(--color-surface)` so it pins to the bottom of the visible tile area regardless of how tall the body is. `margin-top: auto` is preserved so it still sits at the bottom of the flex column when content is short.

- 153306b: Template renderer drops leftover handlebars block tokens instead of leaking them to rendered widgets.

  When an ai-template uses an unsupported handlebars form (helpers like `{{#if (eq …)}}`, `{{else}}` branches, or item-scoped `{{#if item.field}}` inside an `{{#each}}` body), the renderer previously left the raw `{{#if …}}` / `{{/if}}` tokens in the output. A safety net now strips any remaining `{{#X}}…{{/X}}` blocks (and bare `{{else}}` / `{{#X}}` / `{{/X}}` tokens) after all supported substitution passes, so unsupported syntax fails closed rather than dumping handlebars source to the page.

- 80442ba: Fix ai-template renderer truncating tables when `{{#if outputs.X}}` wraps an `{{#each}}` whose body contains item-scoped `{{#if item.X}}…{{/if}}`.

  Outer `{{#if outputs.X}}` was processed first with a non-greedy body match, so it terminated at the FIRST `{{/if}}` — the inner item-scoped closer — truncating the wrapped table after the first cell and dropping every row. Reorder the passes so `{{#each}}` runs before outer `#if`/`#unless`: per-iteration rewriting consumes item-scoped `{{/if}}` tokens first, leaving the outer block with a balanced body. The wrapping pattern is the natural LLM-authored form (`{{#if outputs.X}}…table…{{/if}}{{#unless outputs.X}}…empty…{{/unless}}`) and now renders correctly. Regression caught by the greenhouse-search-discovered widget showing zero table rows.

- c1cc536: Pulse tile body now scrolls; chrome (header + footer) stays pinned.

  The previous fix for tall interactive-widget tiles used a sticky footer, which sat on top of the form's last input and obscured it because both used the same surface colour. New layout splits the tile into a static frame (header + footer + resize handle) and a `.pulse-tile__body` wrapper that owns the scroll. The agent link in the footer now stays reachable AND visually separate from the form, regardless of widget content height.

  Same `.pulse-tile__body` class the home widgets already used; CSS adds `flex: 1; min-height: 0; overflow-y: auto` plus a flex column with the existing gap so renderers don't have to think about it.

- a81a3d0: Two follow-ups to the tile-removal confirm modal:

  - **Stay in edit mode after removing a tile.** The `pagehide` handler cleared edit mode on every navigation, including the delete redirect — so removing a tile bounced you out of edit mode. It now skips the clear when the navigation is a deliberate in-app action (confirmed delete / form submit), so you stay in edit mode and can keep arranging.
  - **Pulse tiles get the same confirm modal.** The Pulse "hide from Pulse" × now shows the in-app modal too (previously it submitted with no confirmation). Confirm button label + title are per-form ("Hide" / "Hide tile?" on Pulse, "Remove" / "Remove tile?" on dashboards).

  Also fixes a double-escaping bug in the confirm message — the tile title was manually `&quot;`-escaped and then re-escaped by the `html` tag, surfacing literal `&quot;` in the dialog. The manual escape is removed; the tag handles it.

- 5a98732: Tool-policies PR B: file shape, loader, executor seam (always-allow stub).

  Defines the on-disk schema for `.sua/policies.json` (`version: 1`, `defaultAction`, `rules[]`) plus `loadPolicyDocument(dataDir)` which reads the file when present and returns the default allow-all document otherwise. Malformed JSON or schema-invalid files throw `PolicyLoadError` rather than falling back silently — operators want a loud failure on configuration bugs.

  The dag-executor now runs every tool dispatch through `evaluatePolicy()` before calling `tool.execute()`. **No behaviour change today**: the function is a stub that always returns `{effect: 'allow'}`. PR C drops in real glob matching + condition evaluation here without touching downstream dispatch.

  New `'policy_denied'` value on `NodeErrorCategory` and a corresponding `PolicyDeniedError` class. The executor's tool-dispatch catch is special-cased so a thrown `PolicyDeniedError` lands in `node_executions.errorCategory` as `policy_denied` instead of the generic `setup`. Policy denials are intentionally NOT in the default retryable-categories list — denying is a stable signal.

  `extractPrimaryResource(node, toolId)` extracts the URL/path/command the tool would touch, ready for PR C's matcher to glob against. Templated values are returned as-is (the seam runs before substitution, by design — authors can write deny rules against literal template strings).

- 09eadbd: Output Widget editor's Save no longer wipes `columns:` on table fields, `controls:`, or `actions:` — schema shapes the form doesn't yet surface are now carried forward from the previous version.

  The dashboard's Output Widget editor only has form fields for `name` / `label` / `type` per field plus the interactive-mode flags. Save used to rebuild `outputWidget` from scratch using only those inputs, silently dropping anything else — so any author who set up `controls:` / `actions:` via the YAML editor, or used the new `type: table` field (which requires `columns:`), would lose them on the next Save click. Preservation rules:

  - Per-field `columns:` carry forward when the field name AND type are both unchanged from the previous version. Switching a field's type away from `table` strips its `columns` (the new type can't use them).
  - Top-level `controls:` and `actions:` carry forward when the widget type is unchanged. A type switch implies "start over" — controls target arrays the new widget may not surface.

  Also adds `table` to the editor's `VALID_FIELD_TYPES` set (was missed in #286), so the type dropdown's `table` option actually saves through instead of being silently coerced to `text`.

- bc0ebfd: Output-widget editor now rejects a save that would silently wipe `outputWidget.fields` for typed widgets (`dashboard`, `key-value`, `diff-apply`, `raw`).

  Regression path: switching widget type from `ai-template` back to a typed widget via the editor cards shows an empty field table (the JS doesn't restore the prior rows). Clicking Save used to store `{ type: 'dashboard', fields: [] }`, which renders three blank divs AND silently dropped the previously-saved fields.

  POST `/agents/:id/output-widget/update` now returns a 303 redirect with a flash error like _"Add at least one field for 'dashboard', or click Remove output widget to delete it entirely. The previous version had 3 fields — they were dropped because the form posted no rows."_ — and leaves the stored widget untouched. The user either adds a row or uses the explicit Remove button.

- 215cb13: Dashboard widget extractor now recovers a trailing JSON object embedded inside human prose. claude-code summarisers commonly emit a human-readable narrative followed by a final `{…}` line that drives the widget — the prior extractor only handled pure-JSON output or XML tags, so the widget rendered empty for any agent that produced both kinds of output.

  `extractField()` is now exported from `views/output-widgets.ts` and unit-tested. The recovery strategy walks `{` positions from rightmost to leftmost and slices to the last `}`, preferring the smallest trailing object so we don't accidentally engulf earlier prose that contains brace characters.

- 7037a35: Planner prompts: teach the LLM to use `signal.template: widget` when the agent has an `outputWidget`.

  Pulse tile rendering is dispatched by `signal.template`, NOT by `outputWidget.type`. An agent with `outputWidget: { type: ai-template, template: <rich HTML> }` and `signal.template: text-headline` will silently render the bare headline on Pulse — the ai-template work is wasted.

  Both planner prompts (`agents/examples/agent-builder.yaml` and `agents/examples/build-planner.yaml`) previously omitted `widget` from the allowed `signal.template` list, so wizard-built rich-output agents could never reach Pulse with their template. Both now:

  - Include `widget` in the allowed list
  - Explicitly recommend `signal.template: widget` whenever the agent declares an `outputWidget`
  - Note that `signal.mapping` should be omitted in that case (the widget drives layout)

  The schema, autoFix, and Pulse Configure dialog have always accepted `widget` correctly — this PR closes the prompt gap that was preventing wizard-built agents from emitting it.

- 07d24c1: dashboard: fix wizard JS bundle parse error from #254

  The runPlanner refactor in #254 left the trailing `});` from the
  addEventListener it replaced — that produced an unbalanced `)` in the
  inlined script and broke parse for the entire build-from-goal bundle
  (`Uncaught SyntaxError: Unexpected token ')'`). Wizard didn't open at
  all on any page. Closes runPlanner with `}` and the IIFE with `})()`.

- Updated dependencies [c788a70]
- Updated dependencies [c1f605a]
- Updated dependencies [eb7eff3]
- Updated dependencies [a53adad]
- Updated dependencies [f55afe7]
- Updated dependencies [6459542]
- Updated dependencies [d72d4e6]
- Updated dependencies [1da69c4]
- Updated dependencies [f336d0f]
- Updated dependencies [6fa5149]
- Updated dependencies [3564c8c]
- Updated dependencies [84ecaa8]
- Updated dependencies [417bae9]
- Updated dependencies [4b3087c]
- Updated dependencies [63db5d1]
- Updated dependencies [1a993ed]
- Updated dependencies [1d128d9]
- Updated dependencies [2cc72d3]
- Updated dependencies [f1c4228]
- Updated dependencies [c560c69]
- Updated dependencies [e0cc472]
- Updated dependencies [16b0422]
- Updated dependencies [86acb69]
- Updated dependencies [260589e]
- Updated dependencies [bc0a0fd]
- Updated dependencies [15a39d6]
- Updated dependencies [ad94b09]
- Updated dependencies [5f88fbd]
- Updated dependencies [7686abb]
- Updated dependencies [8892cfa]
- Updated dependencies [28e7274]
- Updated dependencies [62ffca4]
- Updated dependencies [7d21677]
- Updated dependencies [ca7be93]
- Updated dependencies [5e974c0]
- Updated dependencies [7043bd7]
- Updated dependencies [123f65c]
- Updated dependencies [6f76270]
- Updated dependencies [d6f9872]
- Updated dependencies [be43277]
- Updated dependencies [bd5f9f7]
- Updated dependencies [f53d2bf]
- Updated dependencies [cd78065]
- Updated dependencies [4dcf360]
- Updated dependencies [60aa32f]
- Updated dependencies [d7af1b0]
- Updated dependencies [5aa3853]
- Updated dependencies [c7221dd]
- Updated dependencies [794465b]
- Updated dependencies [ab118ec]
- Updated dependencies [94e607b]
- Updated dependencies [c05f260]
- Updated dependencies [021f499]
- Updated dependencies [1295333]
- Updated dependencies [16e9a9a]
- Updated dependencies [06c86a1]
- Updated dependencies [75763e6]
- Updated dependencies [f60a468]
- Updated dependencies [9d99976]
- Updated dependencies [ed71f4c]
- Updated dependencies [8a09dab]
- Updated dependencies [621939d]
- Updated dependencies [3a0f43d]
- Updated dependencies [acf89a5]
- Updated dependencies [9bc2433]
- Updated dependencies [07f661d]
- Updated dependencies [2db5fdc]
- Updated dependencies [abed134]
- Updated dependencies [9dee250]
- Updated dependencies [0a88b2e]
- Updated dependencies [ec676a1]
- Updated dependencies [5d10f71]
- Updated dependencies [af5edb9]
- Updated dependencies [81dd182]
- Updated dependencies [262ffa9]
- Updated dependencies [7f41ba0]
- Updated dependencies [ee8cd9c]
- Updated dependencies [68174cc]
- Updated dependencies [2c82a16]
- Updated dependencies [d83b9ce]
- Updated dependencies [a1f854f]
- Updated dependencies [bd29502]
- Updated dependencies [5787f35]
- Updated dependencies [5961e20]
- Updated dependencies [9004048]
- Updated dependencies [ffb85c6]
- Updated dependencies [05b87a6]
- Updated dependencies [040f530]
- Updated dependencies [d2e3771]
- Updated dependencies [97a8c7a]
- Updated dependencies [8259154]
- Updated dependencies [153306b]
- Updated dependencies [80442ba]
- Updated dependencies [a81a3d0]
- Updated dependencies [9664423]
- Updated dependencies [5a98732]
- Updated dependencies [99c9f5a]
- Updated dependencies [43f84c8]
- Updated dependencies [e1d0cf9]
- Updated dependencies [09eadbd]
- Updated dependencies [bc0ebfd]
- Updated dependencies [215cb13]
- Updated dependencies [7037a35]
- Updated dependencies [670a46e]
- Updated dependencies [07d24c1]
- Updated dependencies [dd4b78a]
  - @some-useful-agents/core@0.21.0

## 0.20.0

### Minor Changes

- 5c2e83f: agent-builder uses the manifest layer.

  Wires the manifest data shipped in PR A.5/A.6/A.7 into the existing `design → validate → fix` agent-builder DAG. Three changes:

  **Discovery catalog upgrade** — `buildDiscoveryCatalog` now sources node-types from the canonical `NODE_CATALOG` (PR A.7) instead of a hand-authored string, and includes per-agent `outputs:` (PR A.5) + `capabilities:` (PR A.6) in the AVAILABLE AGENTS section. New CRITICAL — OUTPUT WIDGET FIELD SCHEMA section calls out the most common bug (`name:` is the JSON key, not a label; do NOT use `source:`/`path:`/`from:`/`key:`). New DESIGN DISCIPLINE section enforces decomposition (3+ stages → 3+ nodes), `outputs:` declaration, and template-syntax rules.

  **Agent-builder prompt** — `agents/examples/agent-builder.yaml` adds explicit decomposition discipline, outputs declaration rules, widget field schema rules with concrete examples, and signal-template/title rules.

  **`autoFixYaml` extensions** — five new fixes for residual LLM mistakes the prompt doesn't always prevent:

  - Widget field `source:` / `path:` / `from:` / `key:` → `name:` (with smart name/label swap when name was treated as a label)
  - Invalid `signal.template` → fallback to `text-headline`
  - `signal.title` JSEP-style expression → strip to first quoted segment
  - `signal.mapping.*` non-string value (array/object) → `result`
  - `outputWidget.title` (invented field) → silently strip

  **Dogfood result**: rebuilt the same weather-agent prompt that produced 6 distinct bugs in the baseline. Improved version produces clean YAML with `outputs:` declared, multi-node decomposition, correct widget field names, plain-string signal title, and a smarter API choice (Open-Meteo + geocoding instead of wttr.in). 12 new tests for the autoFixYaml extensions.

- 0042d16: Derived agent capabilities at the parse boundary.

  New `deriveCapabilities(agent: Agent): AgentCapabilities` in core. Computes a static, best-effort summary of what an agent uses and does — populated by `parseAgent` and `agent-store.rowToAgent` and exposed on `Agent.capabilities`.

  ```ts
  {
    tools_used:        string[],   // shell-exec, claude-code, http-get, allowedTools entries…
    mcp_servers_used:  string[],   // extracted from mcp__server__tool naming
    side_effects:      ('sends_notifications' | 'writes_files' | 'posts_http')[],
    reads_external:    string[],   // URLs from toolInputs.url/endpoint, regex hits in command/prompt
  }
  ```

  Heuristic and conservative — an empty array means "couldn't statically prove," not "doesn't do X." Not a security boundary. Used by the planner-fronted agent-builder (PR A) for cross-agent composition decisions and by the upcoming preflight checks ("does this agent need MCP servers I haven't installed?"). Recomputed on every read; never persisted.

- 0a73abe: Author-declared agent outputs.

  New top-level `outputs:` field on agents — a typed map describing the shape the agent's final-node JSON result reliably contains. Mirrors `inputs:` but with `lowercase_snake_case` names (matches JSON convention) and types `string | number | boolean | object | array`. Optional but recommended.

  ```yaml
  outputs:
    articles:
      type: array
      description: List of stories with title, url, score
    count:
      type: number
  ```

  Documentation, not a runtime contract — the executor doesn't verify the JSON matches. Used by the planner-fronted agent-builder (PR A) for cross-agent composition via `agent-invoke`, and by the Output Widget editor for `name:` field suggestions. Three example agents (`llm-tells-a-joke`, `daily-joke`, `two-step-digest`) now declare `outputs:` as reference patterns.

- 4ca3edf: New `sua agent reimport <path>` verb + sweep of example agents to enable pulse-tile interactivity.

  Editing `agents/examples/*.yaml` previously required a one-off node script to land — once an agent is in the run DB, the on-disk YAML is no longer authoritative. The new verb takes a YAML file or a directory, calls `agentStore.upsertAgent` for each, and prints a per-file `created` / `updated` (with version bump) / `unchanged` (DAG identical, metadata refreshed) / `failed` summary. Idempotent.

  Sweeps eight example agents that declare runtime `inputs:` (api-monitor, ashby-discover, ashby-jobs-multi, ashby-search-discovered, cat-video-finder, vimeo-staff-picks, weather-dashboard, weather-forecast) and adds `outputWidget.interactive: true` so their pulse tiles render with the inline inputs form + run button. Run `sua agent reimport agents/examples` after pulling to land them in your local DB.

- 0745598: ai-template iteration + per-agent visibility toggles.

  The ai-template widget now supports `{{#each outputs.X as item}}…{{/each}}` block iteration (with nested `{{item.field}}`, escaped `{{item.field}}` vs unescaped `{{{item.field}}}`, and `{{@index}}`) plus a `{{{outputs.X}}}` triple-brace unescaped variant. List-shaped agent outputs (HN feeds, GitHub PR digests, monitoring dashboards) can now render proper card layouts instead of HTML-escaped JSON blobs.

  Adds two new top-level agent fields — `pulseVisible` and `dashboardVisible` (both default true). Toggleable from a new Visibility card on the agent Config tab. `pulseVisible: false` hides a tile from /pulse even when a signal is declared (legacy `signal.hidden` still honored). `dashboardVisible: false` hides the agent from the /agents list view; it remains reachable via direct URL, MCP, scheduler, and the runs page.

- 9b482b6: ARG_MAX defense-in-depth — three follow-ups to the claude-stdin fix (#220).

  1. **Fat upstream tempfile fallback** for shell nodes. When an `UPSTREAM_<ID>_RESULT` env value exceeds 32KB, it gets truncated inline (with a `...(truncated; full value at $UPSTREAM_<ID>_RESULT_FILE)` marker) and the full payload is written to `$STATE_DIR/_upstream/<runId>/<nodeId>.txt`. A new `UPSTREAM_<ID>_RESULT_FILE` env var holds the path. Shell agents that need the full payload do `cat $UPSTREAM_<ID>_RESULT_FILE`. Small upstreams behave exactly as today.

  2. **Argv+env soft-cap guardrail** at `spawnProcess`. Refuses spawn with a structured `setup`-category error when the rendered argv+env exceeds 200KB (well below kernel ARG_MAX ~256KB so we leave headroom for under-sandbox stricter limits). Error message names the heaviest env var and suggests `$<NAME>_FILE` as a fix. Catches any future regression that re-introduces fat-arg/env paths instead of surfacing as raw `spawn E2BIG`.

  3. **Codex spawner now pipes prompt via stdin** (mirrors #220's claude fix). The `codex exec` invocation reads its prompt from stdin natively. Was untouched in #220 because the CLI's stdin behaviour wasn't verified; codex-using agents now share the same E2BIG immunity as claude-code.

  Verified live on `ashby-search-discovered`: fat upstream payloads (1.6MB JSON, 180KB HTML) are now correctly written to `_upstream/<runId>/<nodeId>.txt` instead of being stuffed into env vars.

- b2f5498: Auto-retry on transient failures (R2 of failed-runs-and-retry plan).

  Agents can declare a top-level `retry:` block. When a run fails with a configured `errorCategory`, the orchestrator sleeps with backoff and spawns a fresh attempt, linked back to the head of the chain via `retryOfRunId` (same shape as R1's manual retry).

  ```yaml
  retry:
    attempts: 3 # total tries including the first; default 1
    backoff: exponential # exponential (default) | linear | fixed
    delaySeconds: 30 # base; 30 → 60 → 120 for exponential
    categories: [timeout, spawn_failure] # default; conservative
  ```

  `cancelled`, `setup`, `input_resolution`, `condition_not_met`, `flow_ended` are NEVER retried regardless of policy — they're deterministic or user-driven.

  Implementation lives ABOVE the executor as a thin wrapper (`executeAgentWithRetry` in core/retry.ts). Callers — Run Now, manual retry, widget run, `sua workflow run` — switched from `executeAgentDag` to the wrapper. Replay route stays on the raw executor (replay is investigation, not auto-recovery). Agents without a `retry:` block fall through to a single executor call (zero overhead).

- c2b6ad5: Build from goal v2 — agents, dashboards, or both, with a survey-and-plan
  review screen.

  The wizard previously only built single agents. It now auto-classifies
  intent across four flavors: `agent`, `dashboard-existing`,
  `dashboard-new`, `dashboard-mixed`. The user's goal hits the new
  `build-planner` agent, which surveys what's already installed
  (matched agents, missing fragments, overlapping dashboards) and emits
  a structured `BuildPlan` JSON with:

  - the proposed dashboard (when applicable)
  - new agents to create (each with full YAML — editable in the review)
  - clarifying questions for ambiguous parts of the goal

  The review screen surfaces all four blocks; the user edits YAMLs
  inline, then commits via `POST /agents/build/commit` which walks the
  plan creating agents + the dashboard atomically (with partial-success
  reporting). Redirect lands on the new dashboard for dashboard intents,
  or the new agent's page for agent intents.

  **New plumbing:**

  - `packages/core/src/build-plan-schema.ts` — Zod schema for `BuildPlan`
    with cross-field validation (intent="agent" can't have a dashboard;
    dashboard agentIds must reference matched or new agents; etc.) plus
    `extractPlanJson()` for unwrapping `<plan>…</plan>` / fenced JSON.
  - `packages/core/src/discovery-catalog.ts` — accepts optional
    `dashboards` + `packs` args and renders them as new catalog sections
    so the planner LLM can see installed-state.
  - `agents/examples/build-planner.yaml` — the multi-flavor planner.
    Single claude-code node, structured output to `<plan>…</plan>`.
  - `POST /agents/build/commit` (new) + `GET /agents/build/:runId`
    (extended to return `BuildPlan` instead of raw YAML) +
    `POST /agents/build` (now invokes the planner instead of agent-builder).
  - `POST /agents/build/create` kept as a thin compat shim.
  - Wizard JS + modal copy updated to surface the plan-review stage and
    hint at the dashboard flavors.

  19 new unit + supertest cases; full suite 1066/1066 green. Live smoke
  on three goals (agent / dashboard-existing / dashboard-mixed)
  produces sensible plans.

- cd21018: Build planner: critic loop with auto-retry + tighter commit telemetry.

  The build wizard now structurally validates each plan before showing it to you. New `critiquePlan()` walks every newAgent YAML through `parseAgent`, checks dashboard refs against your actual catalog, and verifies that `loopConfig.agentId` / `agentInvokeConfig.agentId` cross-references inside generated agents resolve to either an installed agent or another newAgent in the same plan.

  When the critic flags issues, the planner is re-fired up to two more times with a structured "Critic feedback:" block appended to the goal — so it sees exactly which fields to fix. After all retries exhaust, the wizard surfaces the remaining issues with a "Commit anyway" override so you stay in control.

  Telemetry: `recordCommit` now only fires when an agent or dashboard actually landed, so `/metrics/planner` no longer counts dismissed/failed commits toward commit-rate. Retry attempts are routed back to the original telemetry row via the new alias map, so per-pipeline metrics stay accurate.

- 60a4f40: Build-from-goal v3 — bias the planner toward multi-agent / multi-node
  composition over rebuilding monoliths.

  When a goal looks like _primitive × list-of-inputs_ AND the catalog
  already has a matching primitive, the planner now proposes ONE
  orchestrator that wraps the existing primitive via `loop` +
  `agent-invoke`, instead of drafting parallel near-duplicate agents.

  Live verification: prompt _"Find me senior product manager roles
  across rula, ramp, notion, and linear, and refresh weekly"_ now
  produces a single `pm-role-tracker` orchestrator that does
  `agent-invoke ashby-jobs-multi` (the existing primitive) on a
  weekly schedule — not a fresh rewrite.

  Changes:

  - **`agents/examples/build-planner.yaml`** — adds a STEP 3b
    ("COMPOSE OVER EXISTING AGENTS") with the `loop + agent-invoke`
    recipe and an explicit anti-pattern callout for "two near-identical
    primitives." Uses angle-bracket placeholders (`«inputs.X»`) in the
    recipe pseudocode so the agent-yaml validator doesn't try to resolve
    the example template references against the planner's own scope.
  - **`packages/core/src/discovery-catalog.ts`** — AVAILABLE AGENTS
    section header now ends with: "ANY AGENT HERE IS LOOP-INVOKABLE…"
    - the per-iteration `$item.<field>` mapping syntax.
  - **NEW** `agents/examples/ashby-jobs-multi.yaml` — multi-company
    Ashby orchestrator (3 nodes: discover → fetch → explain).
    Inlined per-company logic; suitable as a worked example of the
    monolithic alternative the planner can now compose AROUND.
  - **EDIT** `agents/examples/ashby-job-finder.yaml` — strip the
    `{{inputs.X}}` from `signal.title` (the renderer doesn't substitute
    input values into signal titles, so the literal string was showing
    on tiles). Comment in the file documents WHY for the next reader.

  Catalog size budget bumped 11000 → 12500 chars to absorb the new
  composition guidance (~500 chars).

- 2f0aa90: Composition correctness — `agent-invoke` and `loop` now share one input-mapping resolver, and loop items expose parsed structured outputs.

  Two correctness fixes that block clean composed agents (the "wizard → orchestrator → result widget" pattern the build-planner v3 catalog promotes):

  1. `agent-invoke` `inputMapping` now substitutes `{{inputs.X}}` (forwarding the parent agent's inputs to the sub-run) and accepts `$upstream.<id>.<field>` and `$item.<path>` for symmetry with `loop`. Previously only `upstream.<id>.<field>` worked, so a literal `{{inputs.TOPIC}}` would be passed verbatim to the sub-agent.

  2. `loop` results expose `items[]` as **parsed structured outputs** when the sub-agent's result was a JSON object — so a downstream summariser prompt can dot-walk via `{{upstream.<loop>.items.0.<field>}}` instead of having to parse JSON-encoded strings out of an array of strings. Plain-text sub-agent results still come through as raw strings; failed sub-runs are still `null`.

  Both change paths share one resolver (`resolveSourceExpr`), so future composition node types stay consistent.

- 5e5f5e9: "Save as pack" — export a dashboard as a portable pack manifest YAML.

  Adds a download path so users can take a dashboard they've curated and
  turn it into a shareable pack file. Bundles the dashboard's layout
  plus the full YAML of every agent it references into one manifest.

  - **`dashboardToPackManifest()`** in core. Round-trips through
    `packManifestSchema` — the file the browser downloads is parseable
    by the existing pack loader and installable via `installPack`.
  - **`GET /dashboards/:id/export`** returns a YAML attachment with
    `Content-Disposition: attachment; filename="<pack-id>.pack.yaml"`.
    Missing agents (referenced in sections but not in the agent store)
    are dropped from the export and surfaced via an
    `X-Pack-Missing-Agents` response header.
  - **"Save as pack"** button on every dashboard view page, alongside
    Edit layout / Edit sections.

  For now there's no user-pack directory — the downloaded file is
  ready to share or commit, but installing it locally still means
  dropping it in `packages/core/packs/` (a follow-up will add a
  user-pack directory under `~/.sua/packs/` so the loader picks them
  up automatically).

  6 new unit tests cover round-trip-through-schema, missing-agent
  handling, namespace stripping, and id/name/version overrides.

- cc44352: Dashboard editor — create, customise, reorder (widget-packs PR 5/5).

  Closes the widget-packs architecture series. New surfaces:

  - **`GET /dashboards/:id/edit`** — editor for any stored dashboard.
    Each section gets a rename input + up/down arrows + delete; each
    tile gets up/down arrows + delete; an "Add tile" dropdown lists
    agents not already in the section; an "Add a section" form at the
    bottom; "Delete dashboard" for user-created dashboards.
  - **`POST /dashboards`** — create a user dashboard from the dropdown.
    The dashboards dropdown gained a "New dashboard name" input that
    POSTs here; redirects to the new dashboard's editor.
  - **Action endpoints** — `POST /dashboards/:id/sections`,
    `/sections/:idx/{rename,delete,move}`,
    `/sections/:idx/tiles`,
    `/sections/:idx/tiles/:tileIdx/{delete,move}`,
    `/dashboards/:id/delete`. All form-POST + 303-redirect — no JS.
  - **"Edit" button** on every dashboard view page (top-right of the
    header strip).
  - **Pack-owned dashboards are editable** but can't be deleted directly
    (uninstall the pack instead). User-created dashboards can be deleted.
  - The Default Dashboard backing `/pulse` stays non-editable — it's
    auto-derived from `pulseVisible`, so per-agent toggles are the
    edit affordance there (already exists via the existing × button).

  Drag-drop reorder is intentionally deferred. The existing
  `widget-layout.js.ts` has the bones for it (currently localStorage-only);
  swapping its persistence layer to call this PR's `/sections/:idx/move`
  endpoints is a clean follow-up.

  11 new supertest cases covering every action endpoint; full suite
  1038/1038 green. Live smoke: created "Morning Briefing" → added
  Weather section → added weather-forecast tile via the editor.

- be4551f: Render pack dashboards + add a switcher dropdown (widget-packs PR 4/5).

  - **`GET /dashboards/:id`** renders any installed dashboard via the
    existing Pulse tile machinery. Unknown agents render as muted
    placeholder cards so the user knows what's missing.
  - **Dashboards dropdown** above the Pulse header (and on each
    dashboard page) lists Default + every installed dashboard, plus a
    link to `/packs` to install more. Server-rendered `<details>` —
    no JS. Hidden when only the Default option exists (avoids noise).
  - **Pulse stays at `/pulse`** as the "Default Dashboard" — its
    visible tiles are still the agents with `pulseVisible !== false`,
    computed on each request (no rows in the dashboards table).
  - Refactor: extracted `buildPulseTile` from `routes/pulse.ts` to a
    new `views/pulse-tile-builder.ts` so the dashboards route can
    build identical tiles without cross-route imports.

  5 new supertest cases; full suite 1027/1027 green. Live smoke:
  install Starter pack → switch via dropdown to /dashboards/starter:media
  → Vimeo + cat-video tiles render in their "Video" section.

- 38f2da6: `file-write` first-class node type.

  A real schema gap surfaced by the dogfood: agent-builder kept reaching for `type: file-write` (a node type that didn't exist) instead of the longer `type: shell` + `tool: file-write` + `toolInputs: { path, content }` form. Promoting it to a first-class node type makes the LLM's intuition correct and keeps YAML readable.

  ```yaml
  - id: save
    type: file-write
    dependsOn: [build-summary]
    path: "output/digest-{{inputs.DATE}}.md"
    content: "{{upstream.build-summary.result}}"
    append: false # optional; default false
  ```

  Top-level `path:` and `content:` desugar to `tool: 'file-write'` + `toolInputs: { path, content, append }` at dispatch time — no executor branch added, just a small `resolveToolId`/`resolveToolInputs` extension. The existing `file-write` tool gained an `append:` mode (writes with `flag: 'a'`).

  Templating: built-in tool dispatch now resolves `{{upstream.X.field}}`, `{{vars.X}}`, and `{{inputs.X}}` in string-typed tool inputs, so `path:` and `content:` (and any other built-in tool's string fields) can reference upstream outputs and inputs. Previously only MCP tools had this.

  Schema enforces `path` + `content` are required when `type: file-write`, and validates that any `{{upstream.X.result}}` reference in `path` or `content` declares `X` in `dependsOn` (same rule as for shell/claude-code).

  Capabilities derivation (PR A.6) updated to recognize `type: file-write` as the `file-write` tool, so `tools_used` and `side_effects: ['writes_files']` populate correctly.

  Node catalog (PR A.7) gets a new entry with description, inputs, outputs, use-when guidance, and example. The forcing-function test ensures the new `NodeType` enum value has a catalog entry.

- 6065e6c: Built-in `http-get` and `http-post` tools now accept an optional `headers` input. Many APIs (icanhazdadjoke, GitHub, anything content-negotiating) return HTML or text by default unless an explicit `Accept` header is sent — the tools used to ignore custom headers entirely, leaving agents to scrape HTML or fall back to a shell `curl` node. The new input is a `{name: value}` object passed through to `fetch`; for `http-post` the caller's headers are merged on top of the default `Content-Type: application/json` (and can override it).

  Also fixes the `daily-joke` example agent: it was rendering the icanhazdadjoke HTML page on pulse because the default content type isn't JSON. Now sends `Accept: application/json` and `User-Agent: some-useful-agents` and gets the documented `{joke}` shape, which the format node parses cleanly.

- 475f28d: Interactive widgets: form is always visible alongside the result.

  Magic-8-ball-style Pulse tiles now render the inputs form below the last result in idle, so re-running with a tweaked prompt is one edit + one click instead of two clicks through a separate "Ask again" pane. Form fields pre-fill with the most recent run's input values rather than the agent's declared defaults. The state machine collapses to idle / running / stuck / error.

- 098bf28: `loopConfig.inputMapping` — pass per-iteration values to looped sub-agents.

  The build-planner v3 catalog teaches the `loop + agent-invoke` recipe with
  `inputMapping: { COMPANY_SLUG: "$item.slug", JOB_QUERY: "{{inputs.JOB_QUERY}}" }`,
  but the loop executor previously only set `ITEM` / `ITEM_INDEX` on each sub-run —
  so sub-agents fell through to their default inputs every iteration and the
  composition pattern never actually worked.

  This adds the schema field and resolves three source forms inside the loop:

  - `$item.<path>` — walk into the current iteration's item
  - `$upstream.<id>.<field>` — pull from any upstream node's structured output
  - `{{inputs.X}}` — forward the parent agent's input X down to each sub-run

  Anything else is treated as a literal. When `inputMapping` is unset, behaviour
  is unchanged (sub-agent still gets `{ITEM, ITEM_INDEX}`).

- 6e96119: Loop nodes now emit per-iteration progress events.

  When a parent agent uses `loop` to fan out across N items, the dashboard previously rendered the loop as a single black box that read "running" for the entire fan-out — users had to dig into nested sub-run pages by URL to see whether iteration 3 of 8 was alive, dead, or just slow.

  Loop nodes now create a `running` node-execution row up front and emit two `SpawnProgress` events per iteration (`loop_iteration_start` / `loop_iteration_complete`) into the existing `progressJson` channel. The dashboard's run-detail progress indicator already reads that channel, so messages like `iteration 3/4: rula done` and `iteration 1/4: ashby failed — <error>` show up inline at the parent run without further dashboard work.

  Failed iterations also surface their sub-run error in the message, so partial-failure debugging no longer requires URL-walking into nested runs.

- 96b1089: One-click manual retry on failed runs.

  Failed runs (`status: failed`) gain a Retry button on the run-detail page. Clicking it recovers the original agent-level inputs from the prior run, creates a fresh run with `attempt: N+1`, and links back to the head of the chain via the new `retryOfRunId` field. Distinct from Replay (which re-runs from a specific node reusing upstream outputs); Retry redoes the whole run from scratch — the right tool for transient failures. Run-detail header now shows an "attempt N" badge on any retry, plus a "Retry of" link back to the original.

  Schema additions: `runs.attempt INTEGER DEFAULT 1`, `runs.retry_of_run_id TEXT` (nullable). Migrations are additive — existing runs default to `attempt=1, retry_of_run_id=NULL`.

  Foundation for upcoming auto-retry (agent-declared `retry:` policy), notify deferral, and triage surfaces.

- bea09e7: Dashboard: control the outbound MCP server from `/settings/mcp`.

  A new Settings tab between Variables and MCP Servers shows the live state of the MCP server (the one Claude Desktop talks to): running/stopped status with PID, endpoint URL, bearer-token fingerprint with a link to rotate, list of `mcp: true` agents with run counts, and a pre-filled Claude Desktop config snippet you can copy directly into `claude_desktop_config.json`. Start and Stop buttons spawn or signal the MCP service via the same daemon supervisor `sua daemon start` uses, so the dashboard and the CLI agree on the PID file at `<dataDir>/daemon/mcp.pid`. The supervisor moved from the `cli` package to `core` so the dashboard can use it directly.

- 0f93483: mcp-server: `run-agent` accepts inputs.

  The MCP `run-agent` tool now takes an optional `inputs` map so MCP clients (Claude Desktop, Claude Code, Cursor) can run agents that declare an `inputs:` block, not only the input-less ones. Values are validated through the same path as dashboard / CLI / scheduler runs (type checks, enum membership, undeclared-key rejection, missing-required errors). Validation failures surface as MCP `isError: true` with the user-readable message instead of a generic 500.

  Two defensive caps live at the MCP boundary specifically: 8 KB per value, 64 KB total. Dashboard / CLI / scheduler are unaffected. The `list-agents` tool now also returns each agent's declared input schema (type, required, default, enum values) so callers can introspect what to pass.

  Known follow-up: shell agents that interpolate raw inputs into command strings via `{{inputs.X}}` (or unquoted env-var expansion) are vulnerable to injection regardless of trigger source. Tracked separately for a hardening pass at the substitution layer.

- 9bcce23: Node catalog API + dashboard page.

  Hand-authored typed contract for every first-class node type (`shell`, `claude-code`, `conditional`, `switch`, `loop`, `agent-invoke`, `branch`, `end`, `break`). Each contract has a description, full inputs and outputs lists, "use when" guidance, and a copy-pasteable example.

  - `NODE_CATALOG` + `listNodeContracts()` + `getNodeContract()` exported from `@some-useful-agents/core`.
  - Dashboard routes: `GET /api/nodes` (full catalog as JSON), `GET /api/nodes/:type` (single entry), `GET /nodes` (browseable HTML page).
  - New "Nodes" entry in the top nav between Tools and Runs.

  The planner-fronted agent-builder (PR A) will query `/api/nodes` during its discover step so the LLM works from the actual node-type contract instead of guessing or inventing names like `file-write` or `template`. The page is also useful for humans browsing what's available.

  Forcing function: a test asserts every `NodeType` has a catalog entry — adding a new node type without documenting it fails the test.

- 29b524f: Notify deferral: one page per retry chain, not one per attempt (R3).

  When an agent has a `retry:` policy, `notify:` handlers now fire **once per chain** at the terminal outcome instead of once per attempt. A 3-attempt agent that recovers on attempt 2 produces one `success` notify and zero `failure` notifies. A run that exhausts its budget over three failed attempts produces one `failure` notify, not three.

  Mechanism: `executeAgentDag` accepts a new `suppressNotify` option that the orchestrator sets on every internal attempt. The wrapper fires notify itself after the chain settles. Agents without a `retry:` policy fall through to single-attempt mode and fire notify exactly as before — no behavior change.

  Builds on R1 (manual retry) + R2 (auto-retry policy). R4 (triage surface) and R5 (scheduler backoff) still to come.

- 3508c50: Onboarding + discovery for widget packs and Build-from-goal.

  - **Home page** (`/`) gains a "Build from goal" CTA + "Browse packs"
    link in the header. The wizard modal markup is now a shared partial
    (`build-from-goal-modal.ts`) used by both the home page and
    `/agents`. New users start their session with the wizard one click
    away instead of having to navigate into Agents first.
  - **Dashboard tutorial** gains an 8th step ("Install a widget pack")
    that points users at `/packs`, marks itself done when any pack has
    `installed_at` set, and explains the dashboards switcher dropdown.
  - **CLI tutorial outro** now closes with a "Want a richer experience?"
    block: `sua dashboard start` plus the three surfaces worth visiting
    first (Packs, Pulse, Build from goal).
  - **README** "What you get" gains Widget packs + Dashboards bullets;
    the Output widgets bullet now mentions the `{{#if}}` / `{{#unless}}`
    / `{{#each}}` grammar and inline widget controls; the Dashboard
    section documents `/packs`, `/dashboards/:id`, the editor, and the
    Pulse "Hide all" / "Show all" bulk-toggle.

- 647e172: Rescue analyzer/builder LLM mistakes in `outputs:` and ai-template widgets,
  and add truthy `{{#if outputs.X}}` to the template grammar.

  Three changes that close a "Fix with AI" loop where every suggestion failed
  validation with `outputs.X: Expected object, received string`:

  - **Discovery catalog** now shows the canonical `outputs:` syntax with
    examples of both shorthand (`count: number`) and full form, and explicitly
    flags the two common LLM mistakes (description in the type slot, camelCase
    keys). The previous one-liner said "declare the shape" without a single
    example, which invited free-text descriptions in the value slot.
  - **`autoFixYaml`** now coerces any string value in `outputs:` to
    `{ type: 'string', description: val }` (instead of leaving non-type strings
    alone) and snake_cases camelCase keys. Strings are the most permissive
    output type, so this is safe and unblocks the user.
  - **`/analyze/fix-yaml` retry prompt** now lists the outputs rules so a
    second LLM pass can actually fix the problem.
  - **ai-template `{{#if outputs.X}} … {{/if}}`** now supported as a truthy
    conditional (single-level, no `else`, no helpers). LLMs reach for this
    constantly when describing "show success card if found"; the workaround
    was always-render which produced broken UIs. Helpers like `(eq …)` and
    `{{else}}` deliberately remain unsupported — render two templates and
    switch via a field-toggle for branching.
  - **`autoFixYaml` Fix 6b** un-escapes `{ {` → `{{` (and `} }` → `}}`)
    inside `outputWidget.template`, mirroring the existing fix for
    claude-code prompts. Without this, the renderer printed escape
    sequences as literal text.
  - **Discovery catalog** documents the full ai-template grammar (including
    `#if` and `#unless`) and explicitly enumerates what's NOT supported, so
    the builder LLM stops reaching for `(eq …)` and `{{else}}`.
  - **`{{#unless outputs.X}}`** added as the falsy complement to `#if`. Two
    adjacent blocks (`#if X` … `#unless X`) replace the if/else pattern
    without dragging in `{{else}}` parsing.
  - **`autoFixYaml` now runs on every YAML save**, not just on AI-suggested
    YAML from the analyze flow. Hand-edited and pasted YAML get the same
    rescues (un-escape `{ {`, shorthand outputs, signal/template
    normalisation).
  - **`<iframe>` allowed conditionally** in `sanitizeHtml` — HTTPS only,
    host on a small allowlist (YouTube + Vimeo to start), with a forced
    `sandbox="allow-scripts allow-presentation"` regardless of input. Was
    unconditionally stripped before, which made video-embed templates
    impossible. Author-supplied sandbox attrs are overridden so an
    `allow-same-origin` injection can't escape.

- be4551f: Pack manifest format + first built-in Starter pack (widget-packs PR 2/5).

  Builds on PR 1's stores. New modules in `packages/core`:

  - **`pack-schema.ts`** — Zod schema for the pack manifest YAML format.
    Validates pack id, semver version, dashboard structure, and the
    `yaml` / `yamlPath` mutual exclusion on agent refs.
  - **`pack-loader.ts`** — discovers `packages/core/packs/*.yaml` on
    daemon start, validates each, resolves `yamlPath` agent refs against
    the manifest's directory, and upserts into `PacksStore` as
    `source = 'builtin'`. Idempotent: reload preserves `installed_at`,
    so a manifest version bump doesn't toggle install state. Failures on
    individual files are skipped (returned in `result.skipped`) so one
    broken pack doesn't gate the rest.
  - **`pack-installer.ts`** — `installPack(packId, ctx)` and
    `uninstallPack(packId, ctx)` orchestrate across PacksStore +
    DashboardsStore + AgentStore (the latter optional). Reference-only
    ownership: install upserts missing agents from embedded YAML;
    uninstall removes only the dashboards.
  - **`packages/core/packs/starter.yaml`** — first built-in pack. Bundles
    the three dogfood agents from #199 (vimeo-staff-picks +
    weather-forecast + cat-video-finder) into two dashboards (Media +
    Weather). Auto-registers on daemon start; visible in PR 3's UI.

  Daemon startup (`packages/dashboard/src/index.ts`) now calls
  `loadBuiltinPacks(packsStore, defaultBuiltinPacksDir())` immediately
  after PacksStore init. Best-effort — failures don't block the
  dashboard from coming up.

  Added `packs/` to `packages/core/package.json`'s `files` array so the
  bundled manifest ships with the npm package.

  22 new unit tests; full suite 1017/1017 green.

- 9412fa4: Foundation for widget packs + dashboards (PR 1 of 5).

  Two new SQLite-backed stores in `packages/core`:

  - **`PacksStore`** — `packs` table holds pack registrations
    (`id, name, version, source, manifest_json, installed_at`). CRUD plus
    `markInstalled` / `markUninstalled` / `listInstalled`. Re-registering
    a built-in pack preserves its installed state across daemon restarts.
  - **`DashboardsStore`** — `dashboards` table holds named, ordered,
    sectioned views (`id, pack_id, name, layout_json, …`). CRUD plus
    `updateLayout`, `listByPack`, `listUserDashboards`, `deleteByPack`.

  Pack→dashboard cascade is handled explicitly via `deleteByPack`
  (no SQL FK) so the stores don't couple table-creation order.

  Both wired into `DashboardContext` (optional fields for now); no UI
  or routes consume them yet — that's PR 2 onwards. The
  "Default Dashboard" backing `/pulse` will be computed in PR 4, not
  stored here.

  Tests cover round-trips, install-state preservation across upsert,
  and explicit cascade behaviour.

- be4551f: Browse and install widget packs from the dashboard (widget-packs PR 3/5).

  New routes:

  - **`GET /packs`** — grid of all registered packs, split into Installed
    and Available sections. Cards show name, description, version, source,
    dashboard/agent counts.
  - **`GET /packs/:id`** — pack detail with manifest summary (dashboards
    by name + section count, agent ids) and an Install or Uninstall button.
  - **`POST /packs/:id/install`** / **`POST /packs/:id/uninstall`** — call
    the installer from PR 2; redirect back to the detail page with a flash
    banner reporting what changed.
  - **"Packs" entry in the top nav**, between Pulse and Settings.

  Plus a "clear-the-slate" pair on Pulse:

  - **`POST /pulse/hide-all`** — bulk-flip `pulseVisible=false` on every
    agent that has a signal block. Use case: "I want to install a pack
    and only see those tiles". Reversible.
  - **`POST /pulse/show-all`** — restores everything that was hidden.
  - **"Hide all" button** appears on the Pulse header when at least one
    signal is visible; flips to "Show all" when nothing is visible but
    hidden tiles exist.

  5 new route tests; full suite 1022/1022 green. Live smoke confirms
  install/uninstall round-trip + bulk hide/show.

- 3f7706b: Add `sua planner smoke` — automated end-to-end smoke tests for the build-planner pipeline.

  Hits a running daemon's HTTP endpoints, walks each scenario's poll + (optional) commit flow, asserts against the `planner_telemetry` row + response shapes the wizard expects. Real LLM calls are gated behind `--live` so neither CI nor a stray invocation burns budget.

  Six server-side scenarios cover the new critic-loop branches from the previous release: happy-path first-try clean, critic-retry on complex composition, the HN-digest signal.title regression reproducer, critic-exhaustion (3 attempts → "Commit anyway"), dismiss-without-commit, and the empty-commit gating fix. Two browser scenarios (`--browser`) drive the wizard via playwright to verify the warning flash + "Commit anyway" button label and dismiss-mid-retry cleanliness; playwright is loaded dynamically so non-browser users never pay the dep cost.

  Run `sua planner smoke` for a dry-run preview, `sua planner smoke --live` to actually execute. Output is one PASS/FAIL line per scenario plus a final summary; exit code 0 iff every selected scenario passed.

- 98a1031: Build-planner telemetry — `/metrics/planner` view + per-run record.

  The build-planner pipeline (`POST /agents/build` → poll → commit) was previously a black box: we couldn't measure how often plans extracted cleanly, how often `autoFixYaml` had to rescue an LLM mistake, or how plans-attempted mapped to plans-committed. This PR records one row per planner run in a new `planner_telemetry` table (sibling to `runs`, foreign-keyed with `ON DELETE CASCADE`) and surfaces aggregates at `/metrics/planner`.

  Captured per run: `plan_attempts` (1 today; PR2's critic-loop will increment), `plan_extract_status` (`ok` / `no-json` / `schema-invalid`), `plan_autofix_count`, `plan_validation_errors`, `time_to_plan_ms`, `time_to_commit_ms`, `committed_at`, `goal` (truncated to 1KB), `intent`.

  The headline metric — **first-attempt clean rate** — is the baseline for future quality work. PR2 (plan critic + auto-retry) and beyond can be measured against this.

- e628eff: Schedule is now editable from the agent's Config tab — previously you had to hand-edit YAML to set or clear a cron expression. New card shows the current cron expression, a human-readable summary (`Every day at 8:00 AM`), and a Save button that validates server-side via the same `validateScheduleInterval` the scheduler uses. Empty input clears the schedule. Sub-minute (6-field) cron is still rejected unless `allowHighFrequency` is set on the agent.

  Two latent bugs fixed along the way:

  1. **`allowHighFrequency` was being silently dropped on every save**: `extractDag` didn't include it, so even agents that declared `allowHighFrequency: true` lost it on every `upsertAgent`/`createNewVersion`, breaking the scheduler's frequency-cap exception. Now persisted via `AgentVersionDag`.
  2. **`updateAgentMeta` couldn't clear nullable fields**: it skipped any field whose value was `undefined`, conflating "key absent" with "key present, clear me." Switched the nullable fields (description, schedule, stateMaxBytes) to use `'key' in patch` so explicit-clear works.

- 1fcd534: Scheduler now fires v2 (DAG) agents — fixes silently-dropped wizard-built schedules.

  Until now the scheduler daemon only loaded v1 YAML agents from disk: every v2 agent built via the dashboard wizard (or `sua workflow import`) was silently skipped at load time, even though the dashboard's Scheduled widget cheerfully listed them with "last: never" and a green "Scheduler running" dot. The split came from `loadAgents` skipping any file with `id:` + `nodes:` (the v2 marker), with no other code path picking them up.

  `LocalScheduler` now accepts a parallel set of v2 agents plus a small dependency bundle, registers cron tasks for both v1 and v2 entries, and fires v2 agents directly through `executeAgentWithRetry` (the same path the dashboard's run-now and `sua workflow run` already use). The scheduler CLI now opens AgentStore + VariablesStore + EncryptedFileStore alongside the v1 loader and merges everything before starting.

  Also: scheduler heartbeat now distinguishes `idle` (alive, zero agents registered) from `running` (alive, at least one agent registered). The dashboard widget surfaces this with an orange dot and the label "Scheduler idle (0 agents registered)" so future cases of "daemon happy, nothing firing" are visible at a glance instead of silently green.

- 6ddff4f: State directory hardening.

  Three additions to the `$STATE_DIR` primitive shipped in PR D, addressing the most likely operational/correctness concerns:

  **1. Per-agent size cap** — new `agent.stateMaxBytes` field (default 100 MB; set 0 to disable). Pre-node check refuses to run when the dir exceeds the cap, with a clear error pointing to `sua state prune <agent>`. The node that _exceeded_ the cap completes; the _next_ node fails. This attributes the error to a fresh node rather than retroactively failing one that already finished.

  **2. `sua state` CLI** — four subcommands for operational hygiene:

  - `sua state list` — every agent with a state dir, sorted by size
  - `sua state du <agent>` — per-file breakdown
  - `sua state prune <agent>` — clear contents (or `--remove` the dir)
  - `sua state export <agent> [path]` — `tar.gz` to path or stdout

  **3. Audit trail** — additive `stateBytesBefore` / `stateBytesAfter` columns on `node_executions`. Captured per node when the agent has a state dir. Dashboard run-detail shows the delta as a small badge (`state +12 KB`) on each node when the value changed. Useful for spotting which node is growing state unexpectedly.

  Implementation notes:

  - `stateDirSize(id, dataRoot)` is a recursive synchronous walk; for typical agent state (a few files) it's microseconds. Symlinks are skipped (don't follow, don't count target size). Race-tolerant: silently skips files removed mid-walk.
  - `stateMaxBytes` is stored as a flat column on the `agents` table (alongside `pulse_visible`, `dashboard_visible`) — operator policy that shouldn't bump the agent version when changed.
  - The CLI uses system `tar` for `export` (avoids bundling a tar library for a rarely-used verb).

  Live smoke confirmed: cap enforcement refuses run 2 when state from run 1 exceeded 1-byte cap (status: failed, category: setup). Audit trail captured `0 → 6` bytes on the successful first run.

  Closes critical items 1, 2, 3 from the security roadmap entry added in PR D. Items 4–7 remain on the future-work list in `docs/SECURITY.md`.

- e71ba5e: `$STATE_DIR` primitive for stateful agents.

  Agents that need to persist data across runs (diff-over-time, caches, last-fired markers) get a per-agent directory at `data/agent-state/<agent-id>/`. Created lazily on first use, chmod 0o700, removed automatically when the agent is deleted.

  Available as:

  - `$STATE_DIR` env var in shell nodes (and as a string in any built-in tool input)
  - `{{state}}` template token in claude-code prompts and built-in tool inputs (e.g. `file-write`'s `path:`)

  ```yaml
  nodes:
    - id: diff
      type: shell
      command: |
        mkdir -p "$STATE_DIR"
        PREV="$STATE_DIR/last-readme.md"
        NEW="$STATE_DIR/current-readme.md"
        echo "$UPSTREAM_FETCH_RESULT" > "$NEW"
        if [ -f "$PREV" ] && ! diff -q "$PREV" "$NEW" > /dev/null; then
          echo '{"changed":true}'
        fi
        cp "$NEW" "$PREV"
  ```

  Promotes the convention agents had been inventing by hand (`.sua/state/<id>/`) into a first-class primitive. Surfaced by Round 2 dogfood Bug 8: the README diff agent invented its own state convention, and downstream agents would each invent a different one.

  **Cascading delete**: `agentStore.deleteAgent(id)` now also removes `data/agent-state/<id>/`. Idempotent (no-op when the dir was never created). State is **not** swept by the run-retention timer — it persists until the agent is deleted.

  **New `DagExecutorDeps.dataRoot`**: optional. When set, the executor exposes the state dir; when absent, `$STATE_DIR` is unset and `{{state}}` resolves to empty string. Tests and one-shot CLI runs typically omit it. Production paths (dashboard run-now / build / replay / widget-run, `sua workflow run` / `replay`) thread it through automatically.

  **Known limitation**: `sua schedule start` uses the v1 chain executor (via `LocalProvider`), not the DAG executor — scheduled agents going through that path don't get `$STATE_DIR` yet. The migration to the v2 path will pick this up.

  Sandbox: agent ids are validated against the lowercase+hyphens regex before path resolution; `removeStateDir` re-checks for defense in depth.

- c0b773f: Three new example agents that exercise the recently-shipped ai-template
  widget capabilities end-to-end:

  - **`vimeo-staff-picks`** — `ai-template` + `<iframe>` (player.vimeo.com,
    on the new sanitiser allowlist) + `{{#each}}` iteration + `replay`
    control. Renders the latest Vimeo Staff Picks as inline players.
  - **`weather-forecast`** — `dashboard` widget + `view-switch`
    (today/week) + `field-toggle` (extras) + `replay` (different city).
    Live wttr.in data; stress-tests every dashboard widget control type.
  - **`cat-video-finder`** — `ai-template` + `{{#if outputs.thumbnail}}` /
    `{{#unless outputs.url}}` + `replay` with input-tweak. Facade-pattern
    card around a YouTube search hit (clickable thumbnail, opens on
    YouTube).

  Together these cover all 7 capabilities that previously had zero
  in-repo examples: `replay`, `field-toggle`, `view-switch`, `{{#if}}`,
  `{{#unless}}`, `{{#each}}`, and `<iframe>` from the host allowlist.

- 539f569: Output widgets gain interactive controls.

  Agents can now declare a `controls:` array on `outputWidget` with three control types: `replay` (re-run inline, optionally with tweakable inputs), `field-toggle` (hide/show optional fields), and `view-switch` (tab-style switch between named field subsets — e.g. metric ↔ imperial). State lives in URL query params (`?wv=`, `?wh=`) so refresh resets to defaults and links can be shared. Renders on agent detail and run detail pages; Pulse tiles continue to render statically. The agent-builder prompt and discovery catalog teach the planner when to reach for each control type.

### Patch Changes

- 5610714: Dashboard: Agent Config tab UX cleanup.

  The per-agent Config tab (`/agents/<id>/config`) was a 7-card vertical stack ~2500px tall with seven competing primary buttons. This refactor cuts the page in half (~1400px), reorders sections by decision sequence (Variables → LLM → MCP → Secrets), promotes Variables to a full-width row above a two-column grid, collapses the heavyweight Output Widget and Notify editors when configured (with one-line "Set up" CTAs when not), and demotes gateway buttons so "Run now" is the only primary action above the fold. The agent Status dropdown moves to the page header next to "Run now" so lifecycle decisions live where runs are triggered. Persistence paths and form actions are unchanged.

- 3c77e9e: Dashboard: toggle MCP exposure from the agent Config tab.

  A new card on `/agents/<id>/config` flips `mcp: true/false` without editing YAML. Off → "Expose via MCP" button; on → "exposed" badge + "Stop exposing" button. The flip rewrites the agent record but does not restart the running MCP server — the form copy points at Settings → MCP for that.

- 1cba377: Dashboard: move Output Widget editor to its own page with sub-tabs, and make Preview match Pulse.

  The Output Widget editor was a ~1200px inline section on the Config tab — widget-type cards, contextual helper, field table, AI-template branch, interactive-mode subform, action bar, and live preview all stacked in one form. It now lives at `/agents/<id>/output-widget` with sub-tabs **Type**, **Fields**, **Interactive**, and **Preview** filtering which sections are visible. The action bar (Save / Remove) stays visible across all tabs. Save and validation errors return you to the editor (preserving iteration) instead of bouncing to Config. The Config tab's Output Widget card collapses to a one-line summary (`Type: dashboard, Layout: 5 fields, Interactive: yes`) plus an "Edit" link.

  Preview now respects `interactive: true`. When the editor's Interactive checkbox is on, the Preview tab renders the same `renderInteractiveWidget` Pulse uses (with the configured runInputs filter, askLabel, and replayLabel applied) — in `staticPreview` mode so clicks don't accidentally submit a real run. Previously the preview always rendered the static widget output, hiding the visual effect of every Interactive setting.

- 62e7a01: Fix `spawn E2BIG` on claude-code nodes with large upstream outputs.

  `claude-code` nodes were spawned with the resolved prompt as a single argv element AND with every upstream node's full result copied into env vars (`UPSTREAM_<ID>_RESULT`). When `{{upstream.X.result}}` substitution produced a fat prompt — typical for any agent whose upstream shell node returns a JSON payload or HTML page — `argv + env` total exceeded the kernel's `ARG_MAX` (~256KB Linux, lower under sandboxes), and `execve()` failed with `spawn E2BIG`. Surfaced loudly on `ashby-job-finder` running under a parent loop: any iteration whose company had a meaty job board (e.g. `ashby`, `zip`) failed instantly.

  Two changes:

  1. **Prompt rides on stdin instead of argv.** `claudeSpawner` / `claudeTextSpawner` no longer include the prompt as a positional arg; `spawnProcess` opens stdin as a pipe (new `stdinInput?: string` option) and writes the prompt. Claude CLI in `--print` mode reads from stdin natively.
  2. **`UPSTREAM_*_RESULT` env vars are stripped before exec for claude-code nodes.** They were already consumed at template-substitution time; passing them to claude was redundant bytes that contributed to the same ARG*MAX cap. Shell nodes still receive these env vars (intended consumer: `$UPSTREAM*<ID>\_RESULT` references).

  Codex spawner is left untouched in this PR (its CLI's stdin support hasn't been verified) — same fix applies and is tracked as a fast-follow.

- 726c856: CSP `frame-src` and `img-src` were missing the Vimeo + youtube-nocookie
  hosts that the iframe sanitizer's allowlist permits. The browser
  silently blocked Vimeo iframes (and their poster images) even though
  the sanitizer rendered them. Added `https://player.vimeo.com` and
  `https://www.youtube-nocookie.com` to `frame-src`, plus
  `https://i.vimeocdn.com` to `img-src` for the Vimeo CDN's posters.

  CSP block now mirrors the host allowlist in
  `packages/core/src/html-sanitizer.ts:IFRAME_ALLOWED_HOSTS`. Comment
  above the directive flags this — any future host added to the
  sanitizer must also be added here or it'll silently 4xx in browsers.

- 1531948: Dashboard: split `routes/agents.ts` and `views/agent-detail-v2.ts` into per-feature files.

  Internal refactor with no behaviour change. The 441-line agents router becomes a 22-line composition over six per-action modules under `routes/agents/`. The 466-line agent-detail view becomes a barrel over six per-tab renderers under `views/agent-detail/`. Adding new agent surfaces no longer requires scrolling through unrelated code.

- 934c1f9: Bring `/dashboards/:id` to parity with Pulse for tile-level controls.

  Tiles on a stored dashboard now get the same chrome as Pulse tiles:

  - **Configure tile** (already worked — listener is global).
  - **Palette cycle** with persistence (was renderless on dashboards).
  - **Resize handle** with persistence (didn't work at all on dashboards).
  - **Collapse / expand** with persistence (didn't work at all).
  - **"Edit layout" toggle** in the dashboard header reveals resize handles
    and delete buttons, mirroring Pulse's edit mode.
  - **× remove button**: when rendered on a dashboard, the × now removes
    the tile from THAT DASHBOARD's section (POSTs to the existing
    `/sections/:idx/tiles/:tileIdx/delete` endpoint) instead of toggling
    the agent's global Pulse visibility. Pulse's × keeps its old semantic.

  Cosmetic state (palette / size / collapsed) is persisted to localStorage
  keyed per-dashboard (`sua-dashboard-<kind>-<id>`), matching Pulse's
  client-state model. Server still owns section structure (which is
  edited via `/dashboards/:id/edit`'s up/down + add/remove flow).

  Implementation:

  - `widgetLayoutJS` gained an optional `runtimeKeySuffixAttr` that
    appends a host-element attribute value to all storage keys at
    runtime — so a single global JS bundle can serve every dashboard
    page with isolated state.
  - New `DASHBOARDS_LAYOUT_JS` module composes `widgetLayoutJS` with
    dashboard-specific element ids + a per-dashboard collapse handler.
  - `tileWrap` now accepts an optional `TileWrapContext` that controls
    the × button's form action.
  - The dashboards view renders a `#dashboard-containers` host with
    `data-dashboard-id`, embeds tile data in
    `<script id="dashboard-tile-data">`, and adds an "Edit layout"
    button next to the existing "Edit sections" link.

  Out of scope (deferred): drag-drop tile reorder + add-container —
  the existing `/dashboards/:id/edit` page covers section structure
  with up/down arrows.

  Tests bumped; full suite 1066/1066.

- 6d683f0: Output widgets now synthesise a default "Run again" control when no replay is declared.

  Authoring an output widget previously required adding `controls: [{type: replay}]` in YAML to get a Re-run button on the agent / run detail pages. Most authors forgot, so most widgets shipped without one. The button now synthesises automatically when (a) the renderer is invoked with a `controlState` (i.e. a detail-page render, not Pulse / home / interactive tile), and (b) the schema has no `replay` control declared.

  The synthesised control is wired with the agent's declared `inputs[*]` names so the inline form lets users tweak inputs before re-running. Authors who declared a custom replay (with custom label or input subset) keep their config.

- c04594f: Switch the two remaining dogfood agents to `signal.template: widget`
  so their dashboard tiles render the full output widget instead of a
  compact text-headline.

  `weather-forecast` and `vimeo-staff-picks` previously used
  `text-headline`, which surfaced just temperature/condition or
  `fetched_at` on tiles — none of the view-switch / field-toggle /
  replay / iframe machinery the agents were specifically built to
  showcase. `cat-video-finder` was already on `template: widget` and
  served as the proof. With this change all three demo tiles now
  render their full widgets, matching their behaviour on the agent
  detail page.

  Each YAML gained a comment explaining the trade-off: `text-headline`
  is the compact alternative for high-density Pulse layouts.

- 66c5394: Add `allow-same-origin` to the iframe sandbox so YouTube/Vimeo embeds can
  load posters and play-button overlays.

  YouTube's embed page hits its own origin's storage on init to render the
  poster image and player chrome. Without `allow-same-origin`, those calls
  fail and the iframe shows blank. Safe under the existing host allowlist
  invariant: every approved host is a third-party origin (youtube.com,
  vimeo.com), so granting same-origin lets the embed reach **its own**
  cookies, never ours. Locked the invariant in a comment so future hosts
  can't be added on the dashboard's origin without explicit review.

- 5b6267b: `{{inputs.X}}` in `loop` / `agent-invoke` `inputMapping` now resolves YAML-declared input defaults.

  The dashboard's run handler builds `options.inputs` from `input_*` form fields only — it does not merge in the agent's declared `inputs:` defaults. Per-node env construction applies defaults later, so single-node agents always saw their defaults. But composition node types (`loop`, `agent-invoke`) resolve `{{inputs.X}}` at the control-flow layer using `parentOptions.inputs` directly — which contained user-supplied values only.

  Effect: when a user ran a parent agent without supplying every declared input, any composition node referencing `{{inputs.X}}` for an unsupplied X passed empty string to the sub-run. The orchestrator's loop fanned out N times with empty `JOB_QUERY` even though the YAML declared a default.

  Both call sites now merge `parentAgent.inputs[*].default` into the resolved map before substitution, with user-supplied values still winning.

- 2ef8e44: Pulse tiles for parameterized agents now ship with the inputs form + re-run button by default.

  The flag (`outputWidget.interactive: true`) was always available, but neither the agent-builder nor the build-planner prompted the LLM to set it — so every wizard-built search/lookup agent rendered as a static tile on pulse, with the re-run UI only available on the `/agents/<id>` detail page. The agent-builder + build-planner prompts now both instruct the model to set `interactive: true` whenever the agent declares runtime `inputs:`.

  Also flips the flag on `agents/examples/ashby-job-finder.yaml` so it benefits immediately.

- 85e01ee: mcp-server: fix crash on the second client connection.

  The MCP server reused a single `McpServer` instance across all sessions and called `server.connect(transport)` on it once per new session. The MCP SDK requires a fresh server per transport — the second connect threw `Already connected to a transport`, surfaced as an unhandled HTTP-parser exception, and crashed the process. Symptom: `claude mcp list` (or any second client) reported `Failed to connect` and `daemon status` showed the MCP service as `stale (pid dead)`. Now each session gets its own `McpServer`; `provider` and `agentDirs` are still shared. Closing the session also closes its server.

- 343242e: `startMcpServer` now returns a `{ shutdown }` handle so callers (tests, CLI, embedders) can stop the listening http server cleanly.

  Pre-fix it returned `void`, leaving callers no way to drain the server. Two MCP test describe blocks ran random-port servers per test and never shut them down — across CI runs the random-port pool occasionally collided and a fresh test ended up talking to a prior test's still-running server (whose agentDir had been rm'd), surfacing as flaky `Agent "..." not found`. The planner-telemetry PR (#224) added enough test load to shift ordering and trip the latent flake reliably.

  `shutdown()` closes all live MCP transports, drains the provider, and awaits `httpServer.close()`. Also tightened the initial `listen()` to await the bind and surface listen errors instead of fire-and-forget.

- 63e9eb6: Make `startMcpServer().shutdown()` use `httpServer.closeAllConnections()` instead of per-session `McpServer.close()`.

  #225 added a `shutdown()` handle so tests could stop the listening http server, which fixed the EADDRINUSE flake. But the `for entry of sessions: await entry.server.close?.()` loop raced SDK transport teardown against the next test's first request, surfacing as a different flake: `TypeError: fetch failed — SocketError: other side closed`. The Release workflow tripped this on the post-#225 main push.

  Conservative fix: drop the per-session McpServer close, just `httpServer.closeAllConnections()` + drain provider + await `httpServer.close()`. Releases the port without poking at SDK internals. 10/10 stress runs of the file pass locally.

- 5fd8e74: Tidier `/nodes` catalog page.

  Cards are now collapsible (default collapsed), grouped by category (Execution / Control flow / Terminal), with a top toolbar that has a live filter (matches type, description, use-when, field names) plus collapse-all / expand-all buttons. Anchor chips at the top jump straight to a node type. Filter and per-card open state persist in sessionStorage so anchor clicks don't lose context.

- a5d41c1: Accept shorthand string form for `outputs:` declarations.

  LLM-generated YAML routinely writes `outputs.url: string` (the shorthand) instead of the verbose `outputs.url: { type: string }`. The schema now accepts both forms — the parser normalises the shorthand to the verbose object form, so downstream consumers always see the canonical shape. Fixes the painful "Fix with AI" loop where every Suggest improvements run hit the same `Expected object, received string` validation wall.

  The autofixer (run-now-build → autoFixYaml) also rewrites shorthand to verbose form so the canonical stored YAML stays stable in git.

  Camel-case output names (`mediaType`) still need to be renamed to snake_case (`media_type`) by hand — the schema can't auto-coerce keys without breaking template references.

- 62ccfdc: Two related Build-from-goal fixes that surfaced from a real-user dashboard
  where the planner hallucinated an agent id and the wizard still created
  the dashboard pointing at it.

  **A. Discovery catalog includes draft agents.** `buildAgentsSection`
  previously filtered to `status: 'active'` only, so any agent the user
  had scaffolded but not yet activated was invisible to the planner.
  Result: when the goal mentioned "the ashby job search," the planner
  couldn't see the user's draft `ashby-job-finder` and invented
  `ashby-job-hunter` instead. Drafts are now included, marked
  `(draft)` in the catalog so the LLM treats them as work-in-progress
  candidates rather than hidden. Cap raised from 20 → 30 agents.

  **B. Commit refuses to create a dashboard whose tiles reference
  agents that didn't land.** Previously each agent in `newAgents` had
  its YAML parsed/upserted independently; failures went into
  `agentsSkipped[]` but the dashboard was still upserted, leaving the
  user with empty "not installed" placeholder cards and no clear cause.
  The commit now checks every `dashboard.sections[].agentIds[]` against
  both the just-created agents AND the existing AgentStore. If any are
  unmet, the dashboard is NOT created and `dashboardError` includes the
  ids and the per-agent skip reasons.

  3 new tests (catalog draft inclusion, archived exclusion, commit
  integrity check); full suite 1075/1075 green.

- b07f1bb: Two daily-greeting dogfood bugs:

  1. **Inline replay form now honours input specs.** The Re-run button's inline input fields previously rendered as bare `<input type="text">` with no value attribute and no enum awareness — so `daily-greeting`'s `NAME` input showed empty even though the YAML declared `default: friend`, and `STYLE` was a free text field instead of a dropdown of its declared `enum` values. The renderer now mirrors the wizard form: `<select>` with options for enum/boolean, `value=spec.default` pre-fill for everything else.

  2. **`{{inputs.X}}` in shell commands now auto-fixed in both forms.** The build-planner sometimes generates shell commands using `{{inputs.X}}` template syntax (correct for claude-code prompts, wrong for shell). `autoFixYaml` already rewrote the canonical form to `$X`; it now also catches the space-escaped `{ {inputs.X}}` form that the template-substitution pipeline produces when planner output is piped through `{{upstream.X.result}}`. Plus a planner-prompt update so this generation mistake should happen less often: the catalog now explicitly contrasts shell `$VAR` vs claude-code `{{inputs.X}}` syntax.

- 746b1e5: Run detail: sticky DAG + result summary while scrolling node logs.

  The DAG visualization and result widget at the top of `/runs/:id` now stick to the viewport (capped at 60vh) while the node-execution panel scrolls below. On long runs with many nodes you keep the graph and final output in view instead of having to scroll back up. Falls back to a non-sticky stacked layout below 900px wide.

- 6a2088a: Three planner-pipeline bugs surfaced by the new `sua planner smoke` command.

  **`PlannerTelemetryStore.fromHandle` field-init bug.** Class-field initialisers (`private readonly retryAliases = new Map()`) only run inside `new` — `Object.create` skipped them, so any call into `resolveOriginalRunId` / `recordRetrySpawn` on a `fromHandle`-built store crashed with `Cannot read properties of undefined (reading 'get')`. The wizard always uses the constructor path so this only surfaced for CLI consumers.

  **`survey.existingDashboards` string-array shape.** The real planner sometimes emits `existingDashboards: ["dash-id-1", "dash-id-2"]` instead of the canonical `[{id, name?, reason?}]` objects. The schema now accepts either form, coercing strings into the canonical shape so the rest of the plan still validates.

  **Smoke command auth.** `sua planner smoke --live` was hitting `/agents/build` without a session cookie and getting "Missing session cookie" on every scenario. The runner now reads the dashboard token via `readMcpToken()` and threads it onto every authenticated request. Two scenarios (1 and 4) had over-strict asserts that fought the planner's stochasticity; they now PASS-with-informational-note when the planner happens to skip a branch instead of hard-failing.

- dc9e0f1: Styled 404 page that wraps the standard layout (topbar, theme toggle,
  suggestion cards) instead of the previous bare `<p>Not found</p>` scrap.

  The catch-all in `index.ts` and the unknown-id paths in the new
  dashboards routes now render `renderNotFoundPage`. Shows the requested
  path (HTML-escaped), an optional context message, and a card list of
  common destinations (Agents / Pulse / Packs / Runs).

- Updated dependencies [5c2e83f]
- Updated dependencies [0042d16]
- Updated dependencies [5610714]
- Updated dependencies [3c77e9e]
- Updated dependencies [1cba377]
- Updated dependencies [0a73abe]
- Updated dependencies [4ca3edf]
- Updated dependencies [0745598]
- Updated dependencies [9b482b6]
- Updated dependencies [b2f5498]
- Updated dependencies [c2b6ad5]
- Updated dependencies [cd21018]
- Updated dependencies [60a4f40]
- Updated dependencies [62e7a01]
- Updated dependencies [2f0aa90]
- Updated dependencies [726c856]
- Updated dependencies [5e5f5e9]
- Updated dependencies [1531948]
- Updated dependencies [934c1f9]
- Updated dependencies [cc44352]
- Updated dependencies [be4551f]
- Updated dependencies [6d683f0]
- Updated dependencies [c04594f]
- Updated dependencies [38f2da6]
- Updated dependencies [6065e6c]
- Updated dependencies [66c5394]
- Updated dependencies [5b6267b]
- Updated dependencies [475f28d]
- Updated dependencies [2ef8e44]
- Updated dependencies [098bf28]
- Updated dependencies [6e96119]
- Updated dependencies [96b1089]
- Updated dependencies [bea09e7]
- Updated dependencies [0f93483]
- Updated dependencies [85e01ee]
- Updated dependencies [343242e]
- Updated dependencies [63e9eb6]
- Updated dependencies [9bcce23]
- Updated dependencies [5fd8e74]
- Updated dependencies [29b524f]
- Updated dependencies [3508c50]
- Updated dependencies [a5d41c1]
- Updated dependencies [647e172]
- Updated dependencies [be4551f]
- Updated dependencies [9412fa4]
- Updated dependencies [be4551f]
- Updated dependencies [62ccfdc]
- Updated dependencies [3f7706b]
- Updated dependencies [98a1031]
- Updated dependencies [b07f1bb]
- Updated dependencies [746b1e5]
- Updated dependencies [e628eff]
- Updated dependencies [1fcd534]
- Updated dependencies [6a2088a]
- Updated dependencies [6ddff4f]
- Updated dependencies [e71ba5e]
- Updated dependencies [dc9e0f1]
- Updated dependencies [c0b773f]
- Updated dependencies [539f569]
  - @some-useful-agents/core@0.20.0

## 0.19.0

### Minor Changes

- 16e3a74: `sua agent install <url>` — fetch + validate + import an agent over HTTPS.

  End-to-end install flow for sharing agents. The CLI verb fetches a YAML, validates against `agentV2Schema`, and writes through the same `upsertAgent` path that `sua workflow import-yaml` uses (DB-backed). The dashboard ships a paste / preview / confirm form at `/agents/install`, mirroring the v0.18 MCP import idiom.

  - `core/registry`: GitHub `/blob/<branch>/<path>` URLs are normalized to `raw.githubusercontent.com`; `gist.github.com/<user>/<id>` is resolved via the `/raw` redirect; plain HTTPS passes through. Size cap (256 KB) and 10-second timeout. URL gated by `assertSafeUrl` before fetch — link-local and loopback hosts are blocked.
  - CLI accepts `--from-gist`, `--auth-header "Bearer ..."` for private fetches (never persisted), `--yes` for non-interactive runs (refuses overwrite without `--force`), and `--force` to upgrade an existing id. ID-collision diff prompt shows declared inputs / secrets / mcp / schedule before confirming.
  - Trust model: install never auto-runs. `source` is always set to `local` regardless of what the YAML declares — the installer takes ownership. Community-host allowlist is deferred until a trusted host actually exists.
  - Dashboard `/agents/install` — three-step paste/preview/confirm form. Same `Authorization` header support as the CLI; never persisted.
  - A `vitest.config.ts` resolve alias is added so cross-package tests resolve workspace packages to source TS without a rebuild step.

  Pairs with the source-on-upgrade fix that ensures the installer-takes-ownership invariant holds across upgrades, not just initial installs.

- 76411f7: Two key shipped agents rewritten, plus a parser fix that was silently breaking both.

  **Parser fix.** `parsedToAgent` and `NODE_KEY_ORDER` in `agent-yaml.ts` had drifted from the v0.16+ schema, silently stripping `tool`, `action`, `toolInputs`, `onlyIf`, `conditionalConfig`, `switchConfig`, `loopConfig`, `agentInvokeConfig`, and `endMessage` from every YAML round-trip. Same shape as the `outputWidget` drift fix in #167. Any agent using MCP-driven tools or control-flow nodes lost those fields on import — so `graphics-creator-mcp` arrived in the DB as a sequence of bare `claude-code` nodes with no prompts, and `agent-analyzer`'s `onlyIf` skip-on-valid optimisation never fired because the field was dropped. Two new round-trip tests lock down every node field the schema accepts so the next addition can't slip through silently.

  **graphics-creator-mcp** — single-node rewrite. The previous 6-node theme → save → render → composite pipeline carried multiple latent bugs (missing prompts, broken upstream wiring, theme step that produced nothing reusable). New version is one `claude-code` node that calls the modern-graphics MCP server's `list_themes` + `generate_graphic` tools in one round-trip, returns structured JSON, and ships with an interactive output widget so the tile becomes a self-contained ask → render → preview loop on `/pulse`.

  **agent-analyzer** — three improvements to the "Suggest improvements" agent:

  - `fix` node now skips entirely when validate's `valid` field is true (saves a Claude round-trip on the happy path; this was already declared but didn't survive parsing — now does).
  - `fix` timeout raised from 90s to 240s and `maxTurns` from 2 to 4.
  - `fix` prompt rewritten to be tighter: leads with the validation error in an explicit fence, includes common fix recipes (shell-vs-template upstream refs, uppercase input names, missing enum values, control-flow configs), and emphasises "minimal change" so Claude doesn't try to redesign the agent on every fix attempt.

  **Dashboard fix-attempt fallback** — the inline auto-fix used by the "Suggest improvements" modal had `timeout: 60s` / `maxWait: 65s` / `maxTurns: 1`, no slack for any non-trivial agent. Bumped to `timeout: 180s` / `maxWait: 200s` / `maxTurns: 3`. When the auto-fix still doesn't return in time, the new error message points users to "Edit manually" with the suggested rewrite as a starting point, rather than implying the dashboard is broken.

- 16e3a74: `sua daemon` — run schedule, dashboard, and (optional) MCP as detached background services.

  New top-level CLI verb with `start | stop | restart | status | logs` subcommands. PIDs and rotated logs live under `<dataDir>/daemon/`; existing scheduler heartbeat is reused for health detail. Detached subprocesses re-invoke the local `sua` binary with the corresponding verb so config and env propagate cleanly.

  - `sua daemon start` spawns the configured services, waits for them to settle, then reports per-service `started` / `crashed on startup` (with log path) / `already running`. Children that crash are caught by a post-spawn liveness check, not silently presented as running.
  - `sua daemon status` shows pid + scheduler heartbeat + a clickable URL column for services that bind a port. URLs render as OSC 8 hyperlinks in TTY-aware terminals; non-TTY contexts (pipes, file redirects) emit plain text. Dashboard URL embeds `/auth#token=<token>` so a click in a fresh browser completes the auth handshake without bouncing through a sign-in page.
  - New optional `daemon` config block: `services` (default `[schedule, dashboard]`), `logRotateBytes` (default 10 MB), plus separate `dashboardPort` (default 3000) and `dashboardBaseUrl` (default loopback) fields. Daemon now passes `--port` through to `dashboard start` and `mcp start` so configured ports actually take effect under supervision.
  - The scheduler now idles instead of exiting when zero agents have a `schedule:` field, so the daemon can supervise a dashboard-only project without the schedule slot flickering "stale (pid dead)".
  - Dashboard `startDashboardServer` rejects its listen promise on `'error'` events (e.g. EADDRINUSE) instead of hanging — the previous behavior left the daemon thinking the dashboard was running while it never bound.

  Closes the "schedules don't fire when the terminal closes" gap from the v0.19 operationalization plan.

- 16e3a74: Notify Slack messages now include a clickable run link.

  The notify dispatcher already supported a run-link in Slack Block Kit messages — the slack handler builds `<base/runs/<id>|Open run in dashboard>` when `dashboardBaseUrl` is on the dispatch context. Earlier release just never wired that field from any of the four sites that call `executeAgentDag`, so the link never rendered in practice.

  End-to-end plumbing in this release:

  - New optional `dashboardBaseUrl?: string` field on `SuaConfig` plus a `getDashboardBaseUrl()` helper that falls back to `http://127.0.0.1:<dashboardPort>`. Override when the dashboard is behind a reverse proxy or bound to a non-loopback host that the notify destination needs to reach.
  - `sua workflow run` and `sua workflow replay` pass the resolved base URL into executor deps.
  - `startDashboardServer` accepts an optional `dashboardBaseUrl` (CLI passes it from config; tests can override). Stored on `DashboardContext` (default `http://<host>:<port>` if not supplied). Run-now and replay routes thread `ctx.dashboardBaseUrl` into executor deps.
  - Integration test asserts the slack handler payload contains the expected dashboard link when `dashboardBaseUrl` is set on deps.

- e0b4d96: Interactive widgets — turn pulse tiles into mini-apps.

  Output widgets gain an opt-in `interactive: true` flag. When set, the pulse tile renders with an inline inputs form + Run button + state machine that polls `/runs/:id/widget-status` until the run completes — no navigating away. Each tile becomes a self-contained ask → think → answer → ask again loop with smooth CSS transitions between states.

  Five visible states (`idle | asking | running | success | error`) cross-fade at ~220 ms with a `transform: translateY` so content doesn't pop. The tile gets a subtle pulsing border while running so it reads as "active" at a glance from the pulse page. `prefers-reduced-motion` disables the animations.

  Schema additions on `outputWidget` (all optional):

  - `interactive: boolean` — opts the tile into the new mode
  - `runInputs: string[]` — subset of `agent.inputs` to expose in the form (defaults to all)
  - `askLabel: string` — overrides the initial Run button text (default "Run")
  - `replayLabel: string` — overrides the post-result button text (default "Run again")

  Two new dashboard routes:

  - `POST /agents/:name/widget-run` — accepts `input_*` form fields and returns `{ runId }` JSON. Reuses the existing DAG executor and auth.
  - `GET /runs/:id/widget-status` — lightweight `{ status, result, error }` JSON polled every 500 ms.

  Polling caps at 60 s (120 ticks) → tile transitions to a "still running, view details" state with a link to `/runs/:id`. Cancel button hooks the existing `/runs/:id/cancel` route.

  The output widget editor on agent config gains an "Interactive mode" disclosure: a checkbox to enable, checkboxes per declared input to filter what the tile shows, and label overrides for both buttons.

  Non-interactive widgets are completely unchanged. Existing widgets without the flag render in the same static mode they always have.

  Plan: `~/.claude/plans/interactive-widgets.md`.

  Out of scope (deferred):

  - Widget cross-fade replaces the result with the raw text in a `<pre>` for now; live re-render of the actual widget HTML on completion is a follow-up (the next pulse refresh swaps in the proper widget).
  - Streaming intermediate node outputs into the tile.
  - Channel/file/secret pickers tied to specific input types beyond text/number/enum/boolean.

- 4c8de94: Form-based notify editor for the dashboard.

  Replaces the JSON textarea on agent config with a structured form. Top-level checkboxes for `on` (failure/success/always), a comma-separated list for declared `secrets`, and per-handler cards with type-specific fields:

  - **slack** — `webhook_secret` dropdown (populated from the secrets list), `channel`, `mention`
  - **file** — `path`, `append` checkbox
  - **webhook** — `url`, `method` (POST/PUT), `headers_secret` dropdown (optional, also populated from the secrets list)

  Three "+ Add slack / + Add file / + Add webhook" buttons let operators compose the handler array without remembering schema field names. Removing a handler is an in-row "Remove" button. Saving serializes the form state to a single hidden `notify_json` field; the route validates the payload through the same `agentV2Schema` as the YAML import path so cross-checks (e.g. handler-referenced secrets must be declared) still fire.

  Backwards compat: the route accepts either the new `notify_json` field (preferred) or the legacy `notify` JSON blob — ad-hoc API callers and existing tests aren't broken.

  Out of scope (future): live Block Kit preview for slack handlers; channel picker via Slack OAuth (depends on PR-C); secret-name autocomplete (the cross-check at save time covers typos).

- 16e3a74: `notify:` field on agent v2 — fire user-declared handlers on run failure / success / always.

  After a DAG run commits its final state, the executor dispatches handlers in parallel and isolated. A broken Slack webhook can never turn a successful run into a failed one — handler exceptions are caught, logged via the existing logger, and never propagate back into the run.

  Three builtin handler types:

  - **slack** — POSTs a Block Kit message to a Slack incoming webhook URL stored as a secret. Headline (status emoji + agent name + status), agent id / run id / start+complete timestamps, last 200 chars of error if failed, and (when `dashboardBaseUrl` is configured) a clickable link back to the run page. Optional `mention` and `channel` fields.
  - **file** — appends a JSON line per fire to a project-cwd-scoped path. Reuses the file-write builtin's path-traversal guard.
  - **webhook** — generic `POST` with body `{ agent, run_id, status, started_at, completed_at, error?, output? }`. Optional secret-backed `Authorization` header. URL gated by the existing `assertSafeUrl` SSRF guard.

  Schema corrects the original plan's assumption that `{{secrets.X}}` templates work in handler config: secrets in this codebase are env-var-only at the node level, so notify config declares its own `secrets:` list and the dispatcher resolves values from the secrets store. A zod cross-check rejects handlers that reference an undeclared secret. `{{vars.X}}` template substitution works in string fields like `channel`, `path`, and `url` via the existing template helpers.

  Dashboard agent config gets a JSON-textarea editor for the notify block and a `POST /agents/:name/notify/update` route alongside the existing widget editor pattern. Email handler intentionally not in this release — defer until Slack proves the pattern.

- 12627d1: `sua workflow rm <id>` and dashboard delete — hard-delete agents.

  Closes the gap where `archive` was the only way to "remove" a v2 DB-backed agent. Archived agents stayed visible in `sua workflow list` and held the id namespace, making test fixtures and abandoned agents hard to clean up.

  - New CLI verb `sua workflow rm <id>` shows agent metadata (status, source, version count, run count + last fire, schedule), then a `[y/N]` confirmation prompt. `--yes` skips the prompt for scripts.
  - New dashboard "Danger zone" disclosure section on the agent overview tab. The form requires the operator to **type the agent id verbatim** before the browser will submit — the input's `pattern` attribute enforces the exact match. The route also re-validates the confirm token server-side, so a client bypassing the form still can't accidentally delete.
  - Both surfaces use the existing `AgentStore.deleteAgent`, which cascades to `agent_versions` rows but leaves runs intact (runs reference agent id as a string, no FK). Run history is preserved as append-only — clicking the agent column in /runs for a deleted agent now 404s with a "this agent has been deleted" hint, but the run row itself is still inspectable.

  Refuses to delete an agent that's invoked by another agent's `agent-invoke` node (existing core behavior — the error message names the dependent agents). No `--purge-runs` or cascade-runs flag; orphan-cleanup is a separate utility (deferred).

### Patch Changes

- 77ab55b: Fix YAML round-trip silently stripping `outputWidget` fields.

  `agent-v2-schema.ts` carried its own inline `outputWidget` zod definition that had drifted from the canonical `outputWidgetSchema` in `output-widget-schema.ts`. Anything that round-tripped agents through YAML (`workflow import-yaml`, `agent install`, `workflow export` → re-import) lost the missing fields silently because zod accepted the document but the inline definition didn't list those keys.

  Drift accumulated over time:

  - `ai-template` widget type
  - `preview` field type
  - `prompt` and `template` fields (ai-template generator output)
  - `interactive`, `runInputs`, `askLabel`, `replayLabel` (PR #166)

  Fix: the inline schema is replaced with `outputWidgetSchema.optional()` so there's a single source of truth.

  Surfaced when adding `interactive: true` to the Magic 8-Ball agent via `workflow export → patch → workflow import-yaml` and observing the field disappear on re-export. Also fixes the latent bug where ai-template widgets authored via the dashboard couldn't survive YAML round-trip — they parsed cleanly but the prompt/template fields were stripped.

  No agent data migration needed; existing DB-stored widgets keep their fields and now correctly survive a YAML round-trip.

- 16e3a74: Fix `sua agent install` not propagating `source: local` when upgrading an existing agent.

  The install path explicitly built its upsert payload with `source: 'local'` to honor its installer-takes-ownership contract, but both branches of `upsertAgent` (metadata-only update when DAG unchanged, new-version creation when DAG differs) called `updateAgentMeta` with a patch that omitted `source`, and `updateAgentMeta`'s type signature didn't accept it either. So an existing row with `source: 'examples'` would stay `examples` even after `sua agent install --force`, quietly violating the documented contract.

  `updateAgentMeta` now accepts `source` and writes it. Both `upsertAgent` paths pass `agent.source` through. New test in `AgentStore.upsertAgent` covers source change across both upsert paths (identical DAG → metadata-only update; differing DAG → new version).

  Initial installs of new agents were unaffected — `createAgent` honored `agent.source` directly. Only upgrades hit the bug.

- a7d1bf0: Fix `/agents` list page silently dropping flash banners.

  Mutation routes that redirect to `/agents?flash=...` (e.g. the new hard-delete from PR #162) had their messages dropped — the GET handler never read `req.query.flash` and `AgentsListInput` had no `flash` field, so the `layout()` call rendered without a banner. Users would delete an agent and see nothing change visually beyond the agent disappearing.

  Wires the `flash` end-to-end: route reads `req.query.flash` (kind=ok) and `req.query.error` (kind=error), `AgentsListInput` accepts the optional banner, and the layout renders it via the existing `flash--ok` / `flash--error` styles already used by `/runs`. Test added.

  Same pattern as `/runs` and the agent detail page already use; agents-list was the odd one out.

- 16e3a74: Add `.claude/` to `.gitignore` so subagent worktree directories from Claude Code sessions can't accidentally land in commits as embedded git repositories.

  No runtime impact; repo-hygiene only.

- 3d42b6b: Fix interactive widgets rendering raw JSON in a `<pre>` on completion.

  PR #166's interactive widgets shipped with a known follow-up: when a run completed in the tile, the result body got pretty-printed JSON instead of the actual widget. The proper widget render only appeared on the next pulse refresh, which broke the in-place feel — the whole point of interactive mode.

  Fix: `GET /runs/:id/widget-status` now server-renders the agent's `outputWidget` against the run result and includes a `widgetHtml` string in the response when the run is `completed` and the agent has a widget. The tile JS swaps that HTML into the result box on success, with the same fade-in transition as before. Falls back to the prior `<pre>` behavior when no widget is configured (e.g. agent without an outputWidget) or the widget renderer rejects the result.

  Same renderer that powers the static pulse tile now runs on the widget-status endpoint, so the rendering is identical between first-load and post-run states. No client-side widget logic to keep in sync.

- be8ef64: Fix interactive widgets resizing during state transitions.

  PR #166's interactive widgets used `display: none` to hide inactive panes (asking / running / success / error / stuck), which removed them from the layout entirely. That meant the tile's height jumped between states — the form pane is one height, the spinner-only running pane is much shorter, the result is variable, the error card is somewhere in between. Asking → running → success felt jarring as the container resized twice.

  Fix: switch to a CSS Grid stack. All panes share the same grid cell (`grid-template-areas: 'stack'`), so the cell's height is `max(child heights)` and stays stable across transitions. Inactive panes get `opacity: 0; visibility: hidden; pointer-events: none` instead of `display: none`, so they keep contributing to the cell sizing without affecting interaction. CTA rows also pin to the bottom via `margin-top: auto` so the Run button sits in the same place regardless of pane content.

  Short panes (running, stuck, error) center vertically inside the cell so they don't anchor awkwardly to the top of an oversized container. The container also gets a `min-height: 8rem` baseline so the very first pre-run render doesn't open at zero height.

- 16e3a74: Fix `/runs` page-size links rendering raw `<a>` HTML as escaped text.

  The page-size selector in the runs list footer was building anchor tags as plain strings concatenated with `.join(' ')`, then interpolating into a `html\`...\``template tag — which escapes string values. The result was visible literal`<a href="...">25</a>` text instead of clickable links.

  Switched to the same SafeHtml-fragment pattern the agents-list and tools-list pagers already use, so each link is a `html\`...\`` template literal that the renderer treats as trusted markup.

- 77687c5: Three small polish fixes surfaced during v0.19 testing rounds:

  **SSRF error copy is no longer caller-specific.** `assertSafeUrl` originally said `"http-get and http-post only allow requests to public addresses"` — accurate when it shipped, but `agent install` and the notify dispatcher now call it too. Generalized to `"SSRF protection: only public addresses are allowed."` so the message reads correctly from every caller.

  **`secrets rm` and `secrets remove` work as aliases for `secrets delete`.** Both are common muscle-memory choices (`rm` from shell, `remove` from npm). The canonical command stays `delete`; the aliases are commander-level so help text shows `delete|rm <name>` and either token resolves.

  **Deflaked the post-spawn settle test.** `waitForServiceSettle reports stale when the child dies during the settle window` was relying on a 20ms-vs-100ms timing window that lost on slow CI machines (occasional one-fail-out-of-many runs). Replaced the timer-based race with a deterministic `child.once('exit', ...)` await before the settle — verified 5× without a flake.

- Updated dependencies [16e3a74]
- Updated dependencies [77ab55b]
- Updated dependencies [16e3a74]
- Updated dependencies [a7d1bf0]
- Updated dependencies [76411f7]
- Updated dependencies [16e3a74]
- Updated dependencies [16e3a74]
- Updated dependencies [16e3a74]
- Updated dependencies [3d42b6b]
- Updated dependencies [be8ef64]
- Updated dependencies [e0b4d96]
- Updated dependencies [4c8de94]
- Updated dependencies [16e3a74]
- Updated dependencies [16e3a74]
- Updated dependencies [77687c5]
- Updated dependencies [12627d1]
  - @some-useful-agents/core@0.19.0

## 0.18.0

### Minor Changes

- 9b2956c: AI-generated output widget templates.

  New `ai-template` widget type: describe the layout in plain English, Claude generates an HTML template, we sanitize and reuse it for every run. Fields can be referenced via `{{outputs.NAME}}` and the raw output via `{{result}}`; values are HTML-escaped before substitution and the rendered result is run back through the sanitizer at render time (defense-in-depth).

  **Abstracted LLM provider** so Codex/Gemini/etc. can plug in via `registerTemplateGenerator()` without route changes. Ships with Claude (`claudeTemplateGenerator`) by default, spawning the local `claude --print` binary with a strict system prompt.

  **Pure tag/attribute allowlist sanitizer** (`sanitizeHtml`, zero deps). Strips `<script>`, `<iframe>`, `<form>`, `on*` handlers, `javascript:`/`vbscript:` URLs, and non-image `data:` URLs. Preserves SVG with its cased attributes (`viewBox`, `gradientUnits`, etc.) so generators can emit inline charts.

  **UX:** Generate click opens a modal with a spinner, elapsed-seconds counter, and a Cancel button wired through `AbortController` + `req.close` so Claude is actually killed on cancel.

  New exports from core: `sanitizeHtml`, `substitutePlaceholders`, `claudeTemplateGenerator`, `getTemplateGenerator`, `listTemplateGenerators`, `registerTemplateGenerator`.

- 9b2956c: New builtin tool + example agents for data visualization.

  - **`csv-to-chart-json`** builtin — turns CSV (inline or file path) into the JSON shape `modern-graphics-generate-graphic` expects. Three shapes: `simple` (labels + values), `series` (labels + named series), `cohort` (date + size + values). CSV parser handles quoted fields and escaped quotes.
  - **`graphics-creator-mcp`** example agent — topic + audience brief → modern-graphics theme creation → hero render → composite overlay. Demonstrates MCP tool chaining end-to-end.
  - **`chart-creator-mcp`** example agent — CSV input → `csv-to-chart-json` → `modern-graphics-generate-graphic`. Supports all 22 chart layouts via enum dropdown.

- 9b2956c: MCP servers as a first-class entity.

  Tools imported from an MCP server are now grouped under a named server record. The new `mcp_servers` SQLite table plus an additive `mcp_server_id` column on `tools` lets the dashboard manage whole servers at once — enable/disable gates every tool from that server without deleting anything, delete cascades to all its imported tools.

  - New `type: 'mcp'` tool implementation with pooled MCP client (stdio + streamable-HTTP)
  - `/tools/mcp/import` accepts a Claude-Desktop/Cursor `mcpServers` config, a bare map, or a single `{command,args,env}` entry. JSON and YAML. Multi-server paste discovers every entry in parallel and groups the picker by server.
  - `/tools/mcp/import` also has a "Quick add by URL" shortcut for HTTP servers.
  - `/settings/mcp-servers` — table with tool counts, enable/disable toggle, cascade delete.
  - Executor gate: nodes referencing a tool from a disabled server fail with `errorCategory: 'setup'` and a clear "server X is disabled" error.
  - Tool detail page shows the source server with a link back to settings.

  Parser exported from core: `parseMcpServersBlob`, with per-entry errors so a partially-valid blob still yields the servers that _are_ valid.

- 9b2956c: Output Widget editor made self-teaching.

  Replaced the bare widget-type dropdown with a card picker. Each card has a description, ASCII layout sketch, and context-aware helper copy that updates as you switch. Field-type dropdown gains per-type tooltips and dims types that don't apply to the selected widget.

  New **"Load example"** dropdown with 5 starter widgets (Report card, Metric dashboard, File preview, Diff applier, Key-value summary) that populate the form in one click.

  New **live preview card** below the form that rerenders the widget with synthetic sample data on every edit. Backed by a new `POST /agents/:id/output-widget/preview` route — no DB writes — that reuses the existing `renderOutputWidget()` renderer.

  Matching polish on the Pulse "Output Widget" tile explainer so both surfaces use the same vocabulary.

### Patch Changes

- 9b2956c: Dashboard polish bundle.

  - **/tools** now has **User** / **Built-in** tabs with per-tab counts and pagination — replaces the combined grid where builtins filled the first page.
  - **/agents** gets the same treatment: **User** / **Examples** tabs (and a conditional **Community** tab when relevant). Source filter dropdown folded into tabs.
  - **Variables editor** supports `enum` inputs end-to-end: new values column that accepts comma-separated or JSON-array form; enum without values surfaces a clear error instead of silently saving.
  - **Pagination size links** (`12 24 48 100`) rendered correctly on `/tools` — previously HTML-escaped by the tagged template.
  - **Pulse "Output Widget" tile** explainer is now informative: describes the four widget types, how fields map to output, and links to `/agents/<id>/config`.

- Updated dependencies [9b2956c]
- Updated dependencies [9b2956c]
- Updated dependencies [9b2956c]
- Updated dependencies [9b2956c]
- Updated dependencies [9b2956c]
  - @some-useful-agents/core@0.18.0

## 0.17.0

### Minor Changes

- 998e881: Security: SSRF protection on http-get/http-post, auth token moved from URL query param to fragment, CSP + security headers on dashboard, Postgres bound to localhost in Docker Compose.

### Patch Changes

- Updated dependencies [998e881]
  - @some-useful-agents/core@0.17.0

## 0.16.1

### Patch Changes

- **docs: update READMEs for v0.16 features.**

  All package READMEs updated to reflect Pulse, build-from-goal, tabbed agent detail, filtering/pagination, LLM defaults, and security improvements.

- Updated dependencies
  - @some-useful-agents/core@0.16.1

## 0.16.0

### Minor Changes

- **feat: goal-driven agent builder + self-correcting analyzer.**

  Build-from-goal wizard: describe what you want in plain language, the builder designs a complete DAG. Self-correcting: validates YAML and fixes errors automatically. Agent analyzer reviews existing agents and suggests improvements with "Apply now" one-click save. Dynamic tool catalog injected into builder prompt. Focus prompt and last-run output context for analyzer. Auto-fix shell template mistakes.

- **feat: dashboard UX overhaul — design system, tabs, filtering, pagination.**

  Design system: dark mode default, JetBrains Mono, warm stone neutrals, teal accent. Home page with output previews and activity feed. CSS consolidation (~200 inline styles → reusable classes). Agent detail page refactored from 2-column inspector to 5-tab layout (Overview, Nodes, Config, Runs, YAML). Agent-level provider/model defaults with dropdown UI. Filtering and sorting on agents list (search, status, source, sort). Filtering on tools list. Pagination (12 per page) on both. Node executions auto-expand on completion. "Suggest improvements" button on failed run pages.

- 170dd4c: **feat: node edit + delete in the dashboard (PR 3a of 5 for v0.15).**

  Closes the last big create/edit gap: users can now modify existing nodes and remove them without dropping to YAML or the CLI. Every change becomes a new version in the audit history.

  ### What ships

  - **`GET /agents/:id/nodes/:nodeId/edit`** — form pre-filled with the node's current state (type, command/prompt, dependsOn). Node id is **read-only** — renaming would break every `{{upstream.<id>.result}}` / `$UPSTREAM_<ID>_RESULT` reference in the same agent. Users who want a different id delete + re-create.
  - **`POST /agents/:id/nodes/:nodeId/edit`** — validates + writes a new version via `createNewVersion`. Commit message is auto-set to `Edited node "<id>"`. Cycle guard re-runs server-side; the form's picker already hides downstream nodes but a hand-crafted POST can't bypass it.
  - **`POST /agents/:id/nodes/:nodeId/delete`** — removes the node + creates a new version. Refuses if:
    - Any other node depends on this one (clear flash: `Cannot delete "fetch" — "digest" depends on it.`)
    - The agent has only one node (delete the agent itself from the CLI instead)
  - **Inline Edit + Delete buttons** on every row of the agent detail Nodes table.

  ### Design notes

  - **Node ids are immutable.** The form shows them in a disabled input with a hint explaining why. Rename becomes delete-and-recreate.
  - **Downstream-dep check on delete is explicit, not cascading.** Auto-trimming dependents' `dependsOn` would silently reshape the DAG; a loud refusal makes the user confront the consequence.
  - **Cycle guard uses colored-DFS.** Faster than re-running the full Zod schema for one topology check; re-validates only the edge under consideration.
  - **Fields not yet editable from the UI** (inputs, secrets, env, envAllowlist, allowedTools, model, maxTurns, timeout, redactSecrets) are preserved on edit — the form keeps them untouched, so editing a shell node's command doesn't wipe its secrets. Those land in PR 3b (the richer inspector) alongside drag-drop.

  ### Files

  - New: `packages/dashboard/src/views/agent-edit-node.ts`
  - Modified: `packages/dashboard/src/routes/agents.ts` (GET + POST for /edit, POST for /delete, plus `hasCycleAfterEdit` helper); `views/agent-detail-v2.ts` (Edit/Delete buttons on node rows + new Actions column)

  ### Tests

  55 total (48 → 55; +7 new):

  - GET edit pre-fills the form + id input is read-only
  - POST edit updates the node + bumps the version + leaves downstream alone
  - POST edit refuses a cycle-producing dependsOn with a 400
  - POST delete refuses when any node depends on the target
  - POST delete removes the node + bumps the version when nobody depends on it
  - POST delete refuses to remove the last node (1-node agent)
  - Agent detail renders Edit + Delete buttons on every row

  ### Plan

  Remaining v0.15 PRs: **3b (DAG drag-drop visual, deferred as its own PR) → 4 (settings CRUD + passphrase modal + MCP rotate) → 5 (replay UI + polish)**. v0.16 plan for structured outputs + Claude/Codex AI-assist comes after v0.15 wraps.

- d0ec3fc: **feat: replay on DAG click + node action dialog + template palette + polish (PR 5 of 5, closes v0.15).**

  Turns the DAG viz into the primary interaction surface (not a decoration above a table), adds a command-palette style autocomplete to node command/prompt textareas, and tightens the empty/error states the earlier PRs in this bundle didn't quite nail.

  ### Node action dialog

  - **Click any DAG node** on `/runs/:id` or `/agents/:id` to open an action dialog. Dialog shows the node's id, type badge, status badge (run detail only), depends-on list, and duration — plus context-specific action buttons.
  - **On `/runs/:id`** (terminal runs only): "Replay from here" button POSTs to `/runs/<priorRunId>/replay` with the clicked node as `fromNodeId`. Community shell agents add a confirm prompt + the audit flag. "Jump to details" scrolls to the per-node card below.
  - **On `/agents/:id`**: "Edit node" link jumps into `/agents/:id/nodes/:nodeId/edit`. When a latest completed run exists, "Replay from here" points at that run for one-click re-execution.
  - Uses the browser-native `<dialog>` element so ESC + backdrop clicks + focus return are free.
  - Replaces the misleading "Click a node to inspect it" inspector hint — the interaction now actually exists and the hint tells the truth.
  - Below-DAG "Replay" form is now a `<noscript>` fallback for users without JS.

  ### Template palette (autocomplete for `$` and `{{`)

  - Typing `$` in a **shell** textarea opens a floating palette with every available env-var injection:
    - `$UPSTREAM_<ID>_RESULT` for each other node in the agent
    - `$<INPUT>` for every declared agent-level input
    - `$<SECRET>` for every secret declared on the node
  - Typing `{{` in a **claude-code** prompt textarea opens the same idea with template refs:
    - `{{upstream.<id>.result}}` per upstream node
    - `{{inputs.<NAME>}}` per agent input
  - Keyboard: Up/Down to navigate, Enter/Tab to insert, Esc to close. Substring match + position-scored ranking.
  - Suggestions are computed server-side from the agent's node list + declared inputs + per-node secrets, embedded as a JSON payload in a `<script type="application/json">` tag — same pattern Cytoscape uses for its element payload.
  - Wired into both `/agents/:id/add-node` and `/agents/:id/nodes/:nodeId/edit`. Friendly inline hint below each textarea.

  ### Replay / empty / error polish

  - `POST /runs/:id/replay` — validates prior run is a v2 DAG run + agent exists + node is valid; dispatches `executeAgentDag` with `replayFrom`; 303s to the NEW run's page on success, flashes back to the prior run on failure.
  - `/runs` with zero runs renders a dedicated "No runs yet" card pointing to the Agents page + CLI. `/runs?agent=ghost` (filters + no matches) renders "No runs match" + a Reset filters link.
  - `/runs/<missing>` 303-redirects to `/runs` with a flash explaining the run may have been pruned by the retention policy. No more raw `<p>` fallback.
  - `/runs/:id` surfaces flash banners for replay errors via an error-vs-ok regex classifier in the route.

  ### Design notes

  - **Dialog chosen over popover.** The browser-native `<dialog>` element handles ESC, backdrop clicks, and focus return without extra JS. Building a custom popover positioned over a Cytoscape canvas gets messy fast.
  - **Replay always redirects to a new run.** Even on executor-side validation failure (missing upstream snapshot), the executor creates a failed run row for the audit trail. The dashboard flashes back to the prior run's page for those cases to keep the flow consistent.
  - **Palette doesn't filter by `dependsOn:` checkboxes.** Users can type a reference to a node they haven't yet marked as an upstream; save-time Zod validation catches it. Wiring the palette to live checkbox state adds complexity without clear value — the "helpful error at save" path already exists.
  - **Palette is inline JS, not a new asset.** The handler is ~180 lines; adding a second `/assets/*.js` file for it adds a network round-trip without material benefit. When the palette grows (v0.16 structured-outputs will add path completions), promote to its own asset file.

  ### Files

  - New: `packages/dashboard/src/routes/run-mutations.ts` (replay route), `packages/dashboard/src/views/template-palette.ts` (suggestions helper + payload renderer)
  - Modified: `views/dag-view.ts` (replay/editBase props + `<dialog>` shell), `routes/assets.ts` (node-click dialog logic in `graph-render.js` + additional per-node data), `views/run-detail.ts` (replay context + noscript fallback, removed inline replay form), `views/agent-detail-v2.ts` (editBase + replay wiring + honest hint), `views/agent-add-node.ts` + `views/agent-edit-node.ts` (palette wiring), `views/js.ts` (palette client), `routes/runs.ts` (flash classification + 303 on missing run), `views/runs-list.ts` (empty-state split), `assets/screens.css` (dialog + palette styles), `index.ts` (wire run-mutations router)

  ### Tests

  87 dashboard tests total (75 → 87; +12 new):

  - DAG wires `data-replay-run-id` on completed v2 runs + `<dialog>` shell present + click-hint rendered
  - No replay wiring on in-progress runs
  - Agent detail wires edit-base + replay-latest + replaced misleading inspector hint
  - `POST /replay` — missing node, unknown node, valid node, cross-origin refusal
  - `GET /runs/<missing>` redirect
  - Empty / filtered empty states
  - Palette JSON payload on add-node form (all candidate upstreams)
  - Palette JSON payload on edit-node form excludes the node under edit

  ### Plan

  v0.15 is feature-complete with this PR. Release work (changeset consolidation, CHANGELOG polish, version bump) happens via the Changesets release PR (#64). Post-v0.15: see `~/.claude/plans/agents-as-packages.md` and `~/.claude/plans/dashboard-revamp.md` for where this is heading.

- 663af58: **feat: settings CRUD in the dashboard — secrets + MCP token rotation (PR 4 of 5 for v0.15).**

  Moves the last CLI-only admin surfaces into the dashboard so operators can manage secrets and rotate the MCP bearer token without leaving the browser. Unblocks v0.16 AI-assist, whose Anthropic API key needs the `/settings/secrets` surface to have a home.

  ### What ships

  - **`/settings/secrets`** — list declared secret names (values never rendered), set a new secret, delete an existing one. Agent-declared secrets that aren't yet set are called out in a "Declared by agents but not set" list so missing config is visible without running `sua doctor`.
  - **Passphrase unlock flow** — when the store is `v2` passphrase-protected, the page renders a dedicated unlock form instead of the list. A correct passphrase is cached in dashboard-process memory for the rest of the session; never written to disk, cookies, or sessionStorage. A "Lock now" button clears it.
  - **`/settings/general`** — MCP token fingerprint (first 8 chars), retention-policy display, path block showing the run DB, secrets file, and MCP token file so users know where sua is reading and writing.
  - **MCP token rotation** — one-click rotate from `/settings/general`. The handler writes a fresh token to `~/.sua/mcp-token`, updates the in-process auth check, re-mints the dashboard session cookie so the operator stays signed in, and reveals the new value exactly once. Existing MCP clients (Claude Desktop) break until they're updated — the confirm dialog spells that out.
  - **`/settings/integrations`** — placeholder unchanged in behaviour, with copy updated to reflect that integrations are a later-release feature.

  ### Design notes

  - **Origin check is the CSRF defence.** Every POST under `/settings/*` flows through `requireAuth`, which already rejects non-loopback `Origin` headers. No second CSRF token layer needed.
  - **Passphrase never persisted.** Cached in a closure on the `SecretsSession` instance, cleared on `lock()` and at process shutdown. Dashboards that crash or restart require re-unlock — intentional.
  - **Declared-secrets discovery tolerates broken YAML.** A malformed agent file must not prevent the settings page from rendering; `collectDeclaredSecrets` swallows loader errors and falls back to what the v2 store knows.
  - **Rotated token is shown inline, not via flash.** `?rotated=<token>` in the redirect URL renders once on `/settings/general`; we accept that a browser back/reload can re-display it because the dashboard is a local loopback and the user asked to see it.

  ### Files

  - New: `packages/dashboard/src/secrets-session.ts` (SecretsSession interface + `EncryptedFileSecretsSession` + `MemorySecretsSession` for tests), `packages/dashboard/src/views/settings-secrets.ts`, `packages/dashboard/src/views/settings-general.ts`, `packages/dashboard/src/secrets-session.test.ts`
  - Modified: `packages/dashboard/src/routes/settings.ts` (real CRUD + unlock/lock/rotate routes), `context.ts` (tokenPath, secretsPath, dbPath, retentionDays, rotateToken, secretsSession), `index.ts` (wire new context fields + construct the session), `views/js.ts` (add `[data-confirm]` submit handler), `assets/screens.css` (settings-form styles), `packages/cli/src/commands/dashboard.ts` (pass retentionDays)

  ### Tests

  75 dashboard tests total (55 → 75; +20 new):

  - Unlock form gates the list when passphrase-protected + locked
  - Wrong passphrase is rejected; correct passphrase unlocks the session
  - `POST /settings/secrets/set` validates the `^[A-Z_][A-Z0-9_]*$` name pattern, rejects writes while locked, and stores + redirects on success
  - `POST /settings/secrets/delete` removes a stored secret
  - `POST /settings/secrets/lock` clears the cached passphrase
  - Cross-origin POST to `/settings/secrets/set` is refused (Origin check)
  - `/settings/general` renders the token fingerprint + retention + paths and never leaks the full token
  - `POST /settings/general/rotate-mcp-token` rotates, re-mints the session cookie, updates `ctx.token`, and reveals the new value once
  - After rotation, the old cookie is rejected and the new one authenticates
  - `/settings/integrations` renders placeholder copy
  - `EncryptedFileSecretsSession` round-trips through a real file, enforces passphrase gating, and throws when writing while locked
  - `MemorySecretsSession` simulates the passphrase-protected flow for dashboard tests

  ### Plan

  Remaining v0.15 PR: **5 (replay UI + microcopy polish + changeset release for the v0.15-follow-on bundle)**. v0.16 structured-outputs work comes after v0.15 wraps.

- 0f002da: **feat: agent version history + status toggle + rollback (PR 2 of 5 for v0.15).**

  Makes the "every save = new version" story visible and actionable. Users can now see the full history of an agent's DAG, rollback to any prior version, and toggle an agent's lifecycle state from the UI — no more dropping to the CLI for `sua workflow status`.

  ### What ships

  - **Status dropdown** on the agent detail inspector aside — `active` / `paused` / `draft` / `archived`. Writes through `POST /agents/:id/status` → `agentStore.updateAgentMeta`. Same values the CLI accepts.
  - **`GET /agents/:id/versions`** — table of every version with creation time, author, commit message, and a rollback button per non-current row. Current version is highlighted.
  - **`GET /agents/:id/versions/:version`** — single-version viewer showing the DAG as it was at that point in time, with a "Rollback to this version" primary CTA.
  - **`POST /agents/:id/rollback`** — reconstructs the target version's DAG and calls `createNewVersion` to produce a NEW version whose structure matches the target. Append-only: nothing is deleted, rollback is itself a versioned event.
  - Agent detail inspector gains:
    - A **"history →"** link next to the version field
    - A **"Versions"** button in the action row
    - (Already had "+ Add node" from PR 1.6)

  ### Design choices

  - **Rollback creates, doesn't mutate.** The alternative — setting `current_version` back to v1 — would hide the rollback from history. Creating a new v3 that matches v1's DAG is auditable and reversible.
  - **Status is metadata, not a version.** `updateAgentMeta` doesn't bump the version because status isn't part of the DAG schema. Only structural changes produce new versions.
  - **No diff view yet.** Showing a side-by-side DAG diff between v1 and v2 requires editor context to be useful; deferred to PR 3. For now, the single-version view shows each version's DAG in isolation.
  - **No general-purpose `POST /agents/:id/save` endpoint yet.** Without the editable inspector (PR 3) there's no UI to trigger it, and designing the API without a consumer risks getting it wrong. Lands alongside PR 3.

  ### Files

  - New: `packages/dashboard/src/views/versions.ts`
  - New: `packages/dashboard/src/routes/versions.ts` (versions list, single version, rollback, status)
  - Modified: `views/agent-detail-v2.ts` (inspector aside now has Status section + versions links), `index.ts` (mounts the new router)

  ### Tests

  48 total (41 → 48; +7 new):

  - `/agents/:id/versions` lists all versions with current marked
  - `/agents/:id/versions/:version` renders the DAG as it was at that version
  - Rollback creates a new version matching the target DAG, with a "Rollback to vN" commit message
  - Rollback rejects invalid target version (404)
  - Status toggle changes status + rejects invalid enum values
  - Agent detail renders the status dropdown form + versions link

  ### Plan

  Remaining v0.15 PRs: **3 (inspector editing + drag-drop) → 4 (settings CRUD + passphrase modal + MCP token rotate) → 5 (replay UI + states/microcopy polish)**.

- 96e5add: **feat: connected tutorial + in-UI create surface + DAG polish (PR 1.6 of v0.15).**

  Closes the gap from v0.15.0's first pass: the tutorial was a read-only status tracker and every "create X" step dead-ended at the CLI. This PR makes the dashboard an actual create surface.

  ### What ships

  - **`/agents/new`** — dashboard form that creates single-node v2 DAG agents via `agentStore.createAgent`. Validates id, name, command/prompt. No terminal handoff.
  - **`/agents/:id/add-node`** — form that appends a node to an existing agent, bumps to a new agent version via `upsertAgent`. Supports multi-node DAG authoring from the UI with a `dependsOn` checkbox set limited to existing node ids. Post-submit stays on the same form with a "Added X" flash so users can chain another node; "Done here — view DAG" exits to the agent detail.
  - **Active tutorial at `/help/tutorial`** — every step now has an inline action button, not a nav link:
    - Step 1: "Create hello agent" button → POST scaffolds a minimal single-node agent → redirects to `/agents/hello?from=tutorial` so the user immediately sees the DAG + composition.
    - Step 2: "Run <first-agent> now" button → POST runs it inline, flashes the user onto the run detail.
    - Step 4: "Scaffold demo DAG" button → creates a 2-node fetch→digest demo → redirects to `/agents/demo-digest`.
    - Every step shows a **"Will create" preview card** up front so the user sees the DAG shape + commands BEFORE clicking the button.
  - **Multi-hop back navigation** — new `?from=<origin>` query propagates through POST redirects (tutorial → agent detail → run detail). Back link label reflects the _original_ origin, not the immediate Referer. Handles the "I ran hello from the tutorial, now the run detail should offer Back to tutorial" case.
  - **DAG viewer unified + collapsible** — fixed a styling inconsistency where `/runs/:id` and `/agents/:id` rendered the DAG with different chrome (one used inline styles overriding the design-system class). Canvas now uses a dot-grid background, softer status/type tints, thinner edges, mono label font. Wrapped in a `<details open>` so deep pages can collapse the viz without scrolling past it.
  - **Multi-node agent cards** on `/agents` gain an inline `<details>` revealing each node's id + type + command snippet without navigating away.
  - **Contextual back link** on run detail — reads `Referer` (falls back to query param, same-origin only) and renders "← Back to runs / tutorial / agents / <agent-id>" above the page title. Off-host referers are ignored.
  - **Available variables panel** on the add-node form — lists every upstream node with its claude-code template syntax (`{{upstream.<id>.result}}`) and shell env-var form (`$UPSTREAM_<ID>_RESULT`) so authors don't have to remember. Notes that structured outputs arrive in v0.16.
  - **`docs/templating.md`** — reference doc for the current templating vocabulary plus a forward-looking sketch of the v0.16 structured-outputs expansion.

  ### Files

  - New: `packages/dashboard/src/views/{agent-new,agent-add-node,tutorial}.ts`
  - New: `packages/dashboard/src/routes/help.ts` scaffold endpoints (POST `/help/tutorial/scaffold-hello`, POST `/help/tutorial/scaffold-demo-dag`)
  - New: `docs/templating.md`
  - Modified: `views/{agents-list,agent-detail-v2,run-detail,dag-view,page-header}.ts`, `routes/{agents,runs,run-now,help,assets}.ts`, `assets/{components,screens}.css`
  - `page-header.ts` grows a `deriveBack(referer, host, fromParam)` helper the routes use to produce the contextual link.

  ### Tests

  41 total (35 → 41; +6 new):

  - Scaffold endpoints create + are idempotent + show inline action buttons
  - `/agents/new` renders form, creates on POST, rejects invalid id + dup id + missing prompt-for-claude-code
  - `/agents/:id/add-node` renders with current nodes, appends + bumps version, rejects unknown upstream, rejects duplicate node id
  - Back link renders for same-origin Referer, omitted for off-host

  ### Notes

  - The AI-assist idea ("Suggest with Claude" / "Write with Codex") is scoped to v0.16 alongside structured outputs — it needs the declared-outputs schema to have useful context. Plan file coming.
  - `/agents/new` creates single-node agents only. The chain flow (`/agents/:id/add-node`) covers multi-node authoring. Real inline drag-drop + version diff lands in PR 3 of v0.15.

- **feat: Pulse information radiator dashboard.**

  New /pulse page: customizable information radiator with signal tiles showing agent output as live widgets. 9 display templates (metric, text-headline, table, status, time-series, image, text-image, media, + backward compat). Container layout system with drag-and-drop reorder. Edit mode toggle. Widget palette (6 color options). Auto-theming by template type. Conditional thresholds. System metric tiles replace hardcoded health strip. Markdown rendering in text tiles. YouTube click-to-play media player. Tile collapse/expand. All agents wired with signal blocks.

- 9a5af08: **feat: tool CLI + /tools dashboard + tool visibility on agent detail (PR 3 of 6 for v0.16).**

  Surfaces the tool abstraction from PRs 1–2 so users can browse, inspect, and validate tools from both the CLI and the dashboard.

  ### What ships

  - **`sua tool list`** — tabular listing of all built-in + user-defined tools with id, source, implementation type, description.
  - **`sua tool show <id>`** — detailed view of a tool's inputs (name, type, required, default, description) + outputs + implementation.
  - **`sua tool validate <file>`** — schema-check a tool YAML without storing it. Reports each Zod issue with path + message.
  - **`/tools`** dashboard page — card grid of all tools, split into "Built-in tools" and "User tools" sections. Reuses the agent-card component.
  - **`/tools/:id`** detail page — inputs table, outputs table, implementation card, back-link to /tools.
  - **Tool visibility on agent detail sidebar** — new "Tools" section between Secrets and action buttons. Lists the unique tool ids this agent's nodes reference, each as a clickable badge linking to `/tools/:id`. v0.15 nodes show their implicit tool (`shell-exec` / `claude-code`).
  - **"Tools" nav link** in the topbar — sits between Agents and Runs.

  ### Tests

  521 total (517 → 521; +4 new):

  - `/tools` lists built-in tools
  - `/tools/http-get` renders detail with inputs/outputs
  - `/tools/nonexistent` redirects to /tools
  - Agent detail sidebar shows tool badge for implicit shell-exec

- 21cc114: **feat: tool picker on node forms + tool config/actions types (PR 4 of 6 for v0.16).**

  Replaces the Shell/Claude Code type radio on add-node and edit-node forms with a tool dropdown listing all 9 built-in tools + user tools. Selecting a tool dynamically renders its declared input fields with palette autocomplete (both `$` and `{{` triggers). Extends the tool model with `config` (project-level defaults) and `actions` (multi-action tools).

### Patch Changes

- 1744a9f: **feat: branch (merge) node + dashboard viz shapes (Flow PR F — closes flow control).**

  Final flow-control PR. Adds the `branch` merge-point node and distinct Cytoscape shapes for all control-flow node types.

  - **`branch` node**: explicit fan-in merge point. Collects all upstream outputs into `{ merged: Record<string, unknown>, count: number }`. Condition-skipped upstreams are excluded gracefully (the branch always runs, even if some paths were skipped). Bypasses the condition_not_met cascade that would otherwise skip downstream nodes with a skipped dependency.
  - **Dashboard viz shapes**: conditional/switch = diamond, loop = round-octagon, agent-invoke = barrel, branch = round-pentagon, end/break = octagon. Each control-flow type also has a distinct color tint so the DAG at a glance shows where routing happens vs where execution happens.

  ### Flow control is complete

  With PRs A–F, agent flows now support:

  - `conditional` — if/else predicate evaluation
  - `switch` — multi-case routing
  - `loop` — iterate over arrays with sub-agent invocation
  - `agent-invoke` — nested sub-flows with parent-child run linking
  - `branch` — explicit fan-in merge
  - `end` — clean early termination
  - `break` — exit current loop iteration
  - `onlyIf` — edge-level conditional execution on any node

- Updated dependencies
- Updated dependencies [544fb33]
- Updated dependencies
- Updated dependencies [2ca929d]
- Updated dependencies [b94f89b]
- Updated dependencies [4b97cc8]
- Updated dependencies [8b95d36]
- Updated dependencies [48c57f8]
- Updated dependencies [1744a9f]
- Updated dependencies
- Updated dependencies [3fe5c47]
- Updated dependencies [2cb27af]
- Updated dependencies [21cc114]
- Updated dependencies [6c25718]
- Updated dependencies [ffa2986]
  - @some-useful-agents/core@0.16.0

## 0.15.0

### Minor Changes

- 628b742: **feat: dashboard visual foundation + IA refactor (PR 1 of 5 for v0.15).**

  Locks a design system and refactors the information architecture before v0.15's editor and settings features land. No behavior changes to the run/agent/secrets flows — visible surface only.

  ### What ships

  - **Design system as real CSS.** Replaces the inlined `css.ts` template-literal with four source files under `packages/dashboard/src/assets/`: `tokens.css` (colors, type, spacing, radius, shadow), `base.css` (element defaults), `components.css` (badges, tables, buttons, flash, tab strip, modal, page header, filters), `screens.css` (per-screen grids). Concatenated at startup and served as `/assets/dashboard.css` with a 5-minute `Cache-Control`. Copied from `src/assets/` to `dist/assets/` by a new `copy-assets.mjs` post-build step, wired into the root `build` script.
  - **Layout shell.** Adds a Settings + Help nav entry, a sticky footer with version + GitHub + Docs + Help links, and a shared `pageHeader()` component so every detail screen exposes the primary CTA in the same spot.
  - **Agent detail (`/agents/:id`) → 2-column grid.** DAG viz stays on the left (60%); a right-column inspector panel shows agent metadata + secrets summary today and will become the node inspector in PR 3. Nodes / Secrets / Recent runs collapse into ordered sections under the grid.
  - **Agents list → single table by default.** Unmigrated v1 YAML agents now hide inside a `<details>` disclosure ("Show N legacy v1 agents") instead of appearing inline.
  - **Run detail → click-expandable node cards.** Each per-node execution renders as a `<details>` card; failed/errored nodes open by default so the user doesn't scroll hunting for failures, successful nodes collapse.
  - **`/settings` skeleton.** New route tree with a tab strip (Secrets | Integrations | General), placeholder content in each. Concrete CRUD + passphrase modal + MCP token rotation land in PR 4.
  - **`/help` route.** Static reference page listing the CLI surface grouped by purpose (getting started, agents & workflows, scheduling, secrets, MCP & dashboard), showing which commands map to dashboard features and which stay CLI-only. Includes a "Dashboard in 60 seconds" quick tour and a pitch for `sua tutorial`.

  ### Design tokens summary

  - Type scale: 13 / 14 / 17 / 22 / 28
  - Spacing: 4 / 8 / 12 / 16 / 24 / 32 / 48 (0.25rem–3rem)
  - Radius: 6 / 10 / 14
  - Shadow: subtle by default; `--shadow-md` reserved for modals + inspector slide-in (PR 3)
  - Teal primary kept (brand continuity); contrast verified AA (4.98:1 primary on white, 4.67:1 muted on bg)
  - Legacy class-name aliases (`.badge-ok`, `.flash-error`, `.run-now`, `.run-now-warn`, etc.) live in a compat block at the bottom of `components.css` so existing v1 view code keeps rendering without churn; removed in a follow-up PR once every callsite uses the BEM-style `.badge.badge--ok`.

  ### Files

  - New CSS: `packages/dashboard/src/assets/{tokens,base,components,screens}.css`
  - New scripts: `packages/dashboard/scripts/copy-assets.mjs`
  - New views: `packages/dashboard/src/views/{page-header,footer,help,settings-shell}.ts`
  - New routes: `packages/dashboard/src/routes/{settings,help}.ts`
  - Modified: `layout.ts` (stylesheet link + footer + nav), `agent-detail-v2.ts` (2-col + inspector aside), `agents-list.ts` (v1 disclosure), `run-detail.ts` (node cards), `components.ts` (BEM badge names), `routes/assets.ts` (serves concatenated CSS), `index.ts` (mounts settings + help routers)
  - Deleted: `packages/dashboard/src/views/css.ts`
  - Infrastructure: root `package.json` build script runs `copy-assets.mjs` after `tsc --build`

  ### Constraints preserved

  - No CDN, no bundler, no client framework
  - No new external dependencies
  - Existing 420-test suite still passes; no behavior regressions

  ### Plan

  Full scope in `~/.claude/plans/dashboard-v0.15.md`. Remaining v0.15 PRs:

  - PR 1.5 — dashboard-native tutorial at `/help/tutorial` (step-by-step guided flow)
  - PR 2 — mutation endpoints + version history + status toggle
  - PR 3 — node inspector editing + DAG drag-drop
  - PR 4 — settings CRUD + passphrase modal + MCP token rotation
  - PR 5 — replay UI + states & microcopy polish

- b210ec1: **feat: dashboard-native tutorial at `/help/tutorial` (PR 1.5 of v0.15).**

  A guided first-run flow that replaces the "open a terminal and run `sua tutorial`" friction for users who're already in the dashboard. Step completion is derived from observable project state (agent count, run count, DAG run presence, declared secrets) — not session cookies — so refreshing re-checks reality.

  ### Steps

  1. **You have a project** — done when any agent is registered. Empty-state pitches `sua init`.
  2. **Run your first agent** — done when any run exists. CTA deep-links to the friendliest starting agent (prefers a single-node v2 over a multi-node, v2 over v1).
  3. **Inspect the output** — done when a run exists AND a latest-run id is available. CTA links to the latest run.
  4. **See a multi-node DAG in action** — done when any run has `workflowId` set. Empty-state explains how to build one.
  5. **Wire up a secret** — done when any agent node declares a secret. CTA links to Settings → Secrets.

  ### Why state-derived, not session-tracked

  A cookie-based wizard remembers what you _clicked_, not what's _true_. If a user clicks through to step 3 and then deletes all their runs, the cookie still says "done". Sourcing from the DB + agent store means the tutorial always reflects the current project — and a second visitor to the dashboard (or the same user on a fresh cookie) sees accurate state on first load.

  ### Files

  - New: `packages/dashboard/src/views/tutorial.ts`
  - Modified: `packages/dashboard/src/routes/help.ts` (new `/help/tutorial` route handler pulls state from `agentStore` + `runStore` + `loadAgents`); `views/help.ts` (replaces the "Start here: `sua tutorial`" card with a prominent link to the dashboard tutorial, keeps the CLI command as a secondary option)

  ### Tests

  3 new cases in `dashboard.test.ts` (23 → 26):

  - `/help` renders with the tutorial CTA + CLI reference
  - `/help/tutorial` marks step 1 done when agents exist, surfaces "1 of 5 complete" when no runs yet
  - `/help/tutorial` deep-links the Run CTA to the first agent id

### Patch Changes

- @some-useful-agents/core@0.15.0

## 0.14.0

### Minor Changes

- b7c73aa: **feat: dashboard DAG visualization + per-node execution table (PR 5 of 5 for agents-as-DAGs).**

  Completes the v0.13 user story: import your v1 YAML into DAG agents, run them, watch them in the dashboard with a real graph view and per-node logs.

  ### What ships

  - **`/agents` page** splits into two tables: v2 "DAG agents" (from AgentStore) at the top, unmigrated v1 YAML agents below. An id that exists in both tables collapses to the v2 row; the v1 header only appears when there are v1-only agents to show.
  - **`/agents/:id`** (v2 variant) renders the DAG visually via Cytoscape.js (client-rendered from a server-supplied `<script type="application/json">` payload). Nodes are round-rectangles colored by type (shell green / claude-code magenta) with edges pointing downstream. `<noscript>` fallback lists nodes textually. "Run now" dispatches to the DAG executor; community-shell DAGs require confirmation.
  - **`/runs/:id`** gains a per-node execution table for DAG runs: status, error category, duration, exit code. The DAG viz renders here too, with nodes color-coded by their execution status (completed / failed / running / skipped / cancelled). Each row links to a per-node detail section with stderr and stdout. "Replayed from …" breadcrumb shown when present.
  - **Static assets** served from `/assets/cytoscape.min.js` + `/assets/graph-render.js` with long-cache headers. Cytoscape is resolved from `node_modules` at startup; no CDN, no bundler.

  ### Files

  - New: `packages/dashboard/src/routes/assets.ts`, `views/dag-view.ts`, `views/agent-detail-v2.ts`
  - Modified: `context.ts` (adds AgentStore), `index.ts` (opens AgentStore via shared path), `routes/agents.ts` (v2-first lookup), `routes/run-now.ts` (dispatches to DAG executor for v2), `routes/runs.ts` (joins node_executions for v2 runs), `views/agents-list.ts` (two-table split), `views/run-detail.ts` (DAG + per-node table when v2)

  ### Design constraints preserved

  - No CDN
  - No bundler (cytoscape vendored through npm, served from node_modules)
  - No framework (client JS = 2KB vanilla bootstrap)
  - v2 tagged-template rendering for everything HTML

  ### Tests

  8 new cases in `dashboard.test.ts`:

  - v2 agents appear under a "DAG agents" header on `/agents`
  - `/agents/:id` renders the Cytoscape JSON payload with correct nodes + edges
  - v2 preferred over v1 when same id in both
  - `/runs/:id` shows per-node table + DAG for v2 runs
  - `/runs/:id` stays minimal for v1 runs (no per-node UI)
  - Replayed-from breadcrumb renders when present
  - `/assets/cytoscape.min.js` serves (~100KB+)
  - `/assets/graph-render.js` serves with correct content-type

  412 → 420 repo-wide.

  ### Manual verification

  ```bash
  sua workflow import --apply
  sua workflow run <agent-id>
  sua dashboard start --port 3000
  # /agents → DAG agents table
  # /agents/<id> → DAG rendered + node list
  # /runs/<id> → per-node table + DAG colored by node status
  ```

  ### Deferred to v0.14

  - Drag-and-drop DAG editing (plan's v0.14 scope)
  - Node inspector (edit secrets/inputs/env in UI)
  - Version history view + diff + rollback in UI
  - `/settings/*` tree (secrets / integrations / general)
  - Version-aware DAG rendering (currently shows current_version's DAG for all runs; a follow-up can pull the exact version the run executed)
  - `LocalProvider.submitDagRun` unification (MCP + scheduler still dispatch to v1 chain-executor — dashboard now dispatches DAG directly)

### Patch Changes

- Updated dependencies [f7c0689]
- Updated dependencies [b7c73aa]
- Updated dependencies [31fd09f]
  - @some-useful-agents/core@0.14.0

## 0.13.0

### Patch Changes

- Updated dependencies [e8b3079]
- Updated dependencies [0e21b19]
  - @some-useful-agents/core@0.13.0

## 0.12.0

### Minor Changes

- 689b77a: **feat: `sua dashboard start` — read-only web UI with run-now + runs filter/pagination.** Closes v0.12's scope: a monitoring + nudge surface that complements the CLI without duplicating it.

  ### What ships

  - `sua dashboard start [--port 3000] [--host 127.0.0.1]` boots an Express app that shares the MCP bearer token at `~/.sua/mcp-token` for auth. Prints a one-time sign-in URL; cookie is the token itself, `HttpOnly` + `SameSite=Strict`, 8-hour expiry.
  - **Routes:** `/` redirects to `/agents`; `/agents` lists everything loadable with type/source badges; `/agents/:name` shows resolved YAML, declared inputs, live secrets-status (green/red/"unknown (store locked)" when v2 passphrase-protected), recent runs, run-now button.
  - **`/runs` — runs list with filters and pagination.** Agent dropdown + Triggered-by dropdown + multi-status checkboxes (OR within, AND across) + free-text `?q=` that prefix-matches on run id and substring-matches on agent name (case-insensitive). `?limit=` default 50, max 500. `?offset=` Prev/Next links preserve all filter state through the URL query string.
  - **`/runs/:id` — run detail** with status badge, timing, output frame, error pane. In-progress runs inline a 2-second poll via vanilla JS that swaps the container fragment without a full page reload.
  - **Run-now gate.** Local/examples agents submit directly. Community shell agents show a modal with the command and require an explicit audit checkbox before submit; the server double-checks `confirm_community_shell=yes` on the POST. Provider-level `UntrustedCommunityShellError` still applies — the modal is a UX, not a security, gate.
  - **Defenses** match MCP: `127.0.0.1` bind by default, Host + Origin allowlists (identical to the MCP server's, now shared via `@some-useful-agents/core/http-auth`), cookie-based session, CSRF defense via Origin check.

  ### New types + API

  - `Run.triggeredBy` adds `'dashboard'` to the union.
  - New `DashboardContext` exported from `@some-useful-agents/dashboard` for test harnesses that want to drive `buildDashboardApp(ctx)` via supertest without spinning an HTTP listener.

  ### Dependencies

  Adds `supertest` + `@types/supertest` (dev) to the dashboard package. Runtime deps unchanged — the UI is tagged template literals + inlined CSS/JS, no framework, no bundler, no CDN.

  ### Tests

  `packages/dashboard/src/dashboard.test.ts` — 15 supertest cases covering auth flows (cookie round-trip, Host/Origin rejection, wrong-token 401), filter routing (agent / status OR / unknown-status defense / pagination link preservation), and the run-now gate (community modal refusal without confirm, provider gate still fires with confirm).

  302 tests total across the repo (was 287; +15 new).

  ### Out of scope (deferred)

  - Custom-input form for run-now (YAML defaults only, as in the plan)
  - Editing YAML or setting secrets from the UI
  - Mermaid topology view of agent chains (planned for v0.13 alongside LLM-discoverable docs)

  ### Manual verify

  ```bash
  cd /tmp && mkdir sua-play && cd sua-play
  sua init
  sua agent run hello
  sua dashboard start --port 3000
  # Click the printed auth URL → cookie set → bookmark /
  # Explore /agents, /runs, try the run-now button.
  ```

### Patch Changes

- Updated dependencies [a84193d]
- Updated dependencies [689b77a]
  - @some-useful-agents/core@0.12.0

## 0.11.0

### Patch Changes

- ad651db: **fix: don't open the secrets store for agents that declare no secrets.**

  v0.10.0 regression: `LocalProvider.submitRun` and `runAgentActivity` both called `secretsStore.getAll()` unconditionally for every run, which meant any agent — even one with no `secrets:` field — needed the store to be unlockable. On a v2 passphrase-protected store that turned every run into "set SUA_SECRETS_PASSPHRASE or nothing works", which was never the intent.

  Now the store is only opened when the agent actually declares secrets. Regression test in `local-provider.test.ts` uses a store that throws on any read and asserts the provider never touches it for an agent with no `secrets:` field.

- Updated dependencies [a21055c]
- Updated dependencies [ad651db]
  - @some-useful-agents/core@0.11.0

## 0.10.0

### Minor Changes

- b855d95: **security: passphrase-based KEK for the secrets store (v0.10.0).** Closes the last finding from the original `/cso` audit. `data/secrets.enc` now encrypts under a key derived from a user passphrase via scrypt (N=2^17, r=8, p=1) with a per-store random salt, instead of the v1 hostname+username seed. A payload-exfil attacker can no longer decrypt the store by guessing trivially-known machine attributes.

  ### What changed

  - New v2 payload format: `{ version: 2, salt, iv, tag, data, kdfParams, obfuscatedFallback? }`. Salt and KDF parameters live alongside the ciphertext so we can tune scrypt upward in future versions without breaking old stores — readers honor whatever the file says.
  - Passphrase prompt on `sua secrets set` against a cold or v1 store. Confirmed twice before write. An empty passphrase explicitly opts into the legacy hostname-derived key and writes `obfuscatedFallback: true` into the payload so every subsequent read loudly warns.
  - New `sua secrets migrate` command: decrypt a v1 or v2-obfuscatedFallback store with the legacy key, re-encrypt under a new passphrase. Atomic via tempfile + rename.
  - `sua doctor --security` reports the store's encryption mode: `v2 passphrase-protected` (green), `v2 obfuscatedFallback` / `legacy v1` (red, points at `sua secrets migrate`).
  - `SUA_SECRETS_PASSPHRASE` environment variable is read by every code path that opens the store — required for CI/non-TTY contexts running scheduled agents against a v2 passphrase-protected store.
  - Legacy v1 payloads still decrypt for reads (with a warning on every load). First write auto-migrates to v2 under whatever passphrase the caller provides; run `sua secrets migrate` to upgrade without having to set a new secret first.

  ### Migration

  If you have an existing v0.9.x install with a `data/secrets.enc` on disk:

  ```bash
  # Option A: explicit migrate
  sua secrets migrate

  # Option B: auto — the next `sua secrets set` or `sua secrets delete` migrates
  sua secrets set ANY_KEY
  ```

  Both routes prompt for a new passphrase (or accept an empty one to stay on the legacy hostname key with an on-by-default warning).

  ### CI / non-TTY

  Set `SUA_SECRETS_PASSPHRASE` in the environment. A non-TTY `sua secrets set` against a cold store without the env var exits 1 with a clear error. If you want to preserve the pre-v0.10 zero-friction behavior, set `SUA_SECRETS_PASSPHRASE=` (explicit empty string) — this is treated as "use the legacy hostname-derived key" and is labeled as such in both the payload and in `sua doctor --security`.

  ### Rejected alternatives

  - **`keytar` / OS keychain** — native dependency that breaks `npx` on fresh machines (libsecret missing on Linux, Rosetta issues on M-series Macs). We may revisit with a pure-JS implementation later; for now, passphrase with empty-fallback covers the threat model without native bindings.
  - **Auto-derived "machine key" from additional attributes** — still guessable for a targeted attacker. Passphrase is the honest primitive.

  ### Not in this release

  - `sua secrets rotate-passphrase` — planned for v0.11 or later.
  - Keyfile-as-alternative-to-env-var (`SUA_SECRETS_KEYFILE`) — planned for v0.11 or later.
  - Dashboard badge for store encryption mode — v0.11.0 consumes the state surfaced by this release.

### Patch Changes

- Updated dependencies [b855d95]
  - @some-useful-agents/core@0.10.0

## 0.9.0

### Minor Changes

- b80d772: **feat: typed runtime inputs for agents.** Callers can now supply named, typed values at invocation time and agents substitute them into prompts or read them as environment variables. Closes the "I want my agent to take a parameter" story.

  ### Declare once, use everywhere

  ```yaml
  name: weather-verse
  type: claude-code
  prompt: "Weather for zip {{inputs.ZIP}} as a {{inputs.STYLE}}."
  inputs:
    ZIP:
      type: number
      required: true
    STYLE:
      type: enum
      values: [haiku, verse, limerick]
      default: haiku
  ```

  ```bash
  sua agent run weather-verse --input ZIP=94110
  sua agent run weather-verse --input ZIP=10001 --input STYLE=limerick
  ```

  ### Two execution models, one declaration

  - **claude-code agents** — `{{inputs.X}}` in the prompt (and in `env:` values) is substituted before spawn. Claude reads the resolved text; no injection class because prompts aren't executed.
  - **shell agents** — declared inputs become env vars. Authors write `"$ZIP"` in their commands; bash handles quoting. `{{inputs.X}}` inside a shell `command:` is rejected at load time with a clear error pointing to the `$X` form.

  ### Types

  | `type`    | Accepts                                           | Notes                           |
  | --------- | ------------------------------------------------- | ------------------------------- |
  | `string`  | any string                                        | default if unspecified          |
  | `number`  | `Number(x)` must be finite; empty string rejected | renders as decimal string       |
  | `boolean` | `true/false/1/0/yes/no` (case-insensitive)        | renders as `"true"` / `"false"` |
  | `enum`    | values listed in the spec's `values` array        | must declare `values`           |

  Type is for _validation at the boundary_, not downstream coercion. Every resolved input renders as a string — `{{inputs.VERBOSE}}` with `VERBOSE=true` substitutes the literal text `"true"`.

  ### Precedence (highest wins)

  1. `sua agent run --input K=V` (per-invocation)
  2. `sua schedule start --input K=V` (daemon-wide override, applies to every fired run; agents that don't declare the input ignore it)
  3. YAML `default:` (per-agent)
  4. Else fail loudly (`MissingInputError`, `InvalidInputTypeError`, `UndeclaredInputError`)

  ### Load-time checks

  - `inputs:` names must be `UPPERCASE_WITH_UNDERSCORES` (env-var convention)
  - `type: enum` must declare a non-empty `values:` array
  - Every `{{inputs.X}}` in prompt or `env:` values must appear in the `inputs:` block (typos caught before execution)
  - Shell `command:` cannot contain `{{inputs.X}}` — use `$X` instead

  ### Run-time checks

  Ordered: undeclared provided key → invalid type → missing required. All fail before spawn, recorded as a failed run in history.

  ### New exports from `@some-useful-agents/core`

  - `AgentInputSpec` type
  - `inputSpecSchema` — zod schema
  - `resolveInputs(specs, provided, options?)` — returns resolved string map or throws
  - `validateAndRender(name, spec, raw)` — single-value validator
  - `extractInputReferences(text)` — returns set of `{{inputs.X}}` names
  - `substituteInputs(text, resolved)` — applies the map to a string
  - `MissingInputError`, `InvalidInputTypeError`, `UndeclaredInputError`
  - `RunRequest` — formalized `submitRun` request shape with optional `inputs`

  ### API changes (library consumers)

  - `Provider.submitRun(request: RunRequest)` — request type now has `inputs?: Record<string, string>`.
  - `ExecutionOptions.inputs?: Record<string, string>` on `executeAgent`.
  - `ChainOptions.inputs?: Record<string, string>` on `executeChain` — flows to every agent in the chain.
  - `LocalSchedulerOptions.inputs?: Record<string, string>` — daemon-wide overrides applied to every fired run.
  - Temporal activities/workflows carry `inputs` in their payload so workers on other hosts inherit the caller's input values.

  ### Docs

  - README commands table and full-fat YAML example updated to show `inputs:` and `--input`.
  - ROADMAP lists v0.9.0 under "Now".
  - `sua agent audit` prints declared inputs with types, defaults, required flags, and descriptions.

### Patch Changes

- Updated dependencies [b80d772]
  - @some-useful-agents/core@0.9.0

## 0.8.0

### Minor Changes

- a171b77: **feat(cli): visual polish pass across every command.** One voice, one look. No behavior changes, no API changes.

  ### What shipped

  - **New `packages/cli/src/ui.ts`** — shared helpers (`ui.ok`, `ui.fail`, `ui.warn`, `ui.info`, `ui.step`, `ui.section`, `ui.banner`, `ui.outputFrame`, `ui.kv`, inline helpers `ui.agent`/`ui.cmd`/`ui.dim`/`ui.id`). Every command now routes its status lines through these helpers instead of reaching for `chalk.green/red/yellow` directly.
  - **Unified emoji symbol set** — ✅ success, ❌ failure, ⚠️ warning, 💡 info, 🚀 next-step. Tutorial's 🎭 dad-joke flourish preserved. Output looks the same whether you run `sua init`, `sua doctor --security`, or `sua agent new`.
  - **Boxed daemon banners** — `sua mcp start`, `sua schedule start`, and `sua worker start` now print a `boxen` banner with the config details instead of loose dim-text lines. Adds one new dep (`boxen@^8`, ~8KB, no surprises).
  - **Custom top-level `sua --help`** — now includes an Examples block and pointers to `docs/SECURITY.md` + the repo. `showHelpAfterError(true)` so unknown commands print help automatically.
  - **Unified output frame** — `sua agent run` and `sua agent logs` both wrap captured stdout in `╭── output ──╮ / ╰────────────╯` (was duplicated ad-hoc dim dashes in both files).
  - **`sua agent audit` key/value rows** go through `ui.kv()` instead of a command-local `row()` helper.
  - **`STATUS_COLORS` centralized** — moved from `commands/status.ts` to `ui.ts` so `status`, `schedule`, and future surfaces agree on what color a `running` / `pending` / `failed` run is.

  ### Files touched

  **New:**

  - `packages/cli/src/ui.ts`
  - `packages/cli/src/ui.test.ts` — 20 tests, pure stdout capture, covers every helper.

  **Modified (every command):**

  - `packages/cli/package.json` — add `boxen` dep
  - `packages/cli/src/index.ts` — Examples block + `showHelpAfterError`
  - All 13 command files: `init.ts`, `list.ts`, `status.ts`, `run.ts`, `cancel.ts`, `logs.ts`, `mcp.ts`, `schedule.ts`, `worker.ts`, `secrets.ts`, `doctor.ts`, `audit.ts`, `new.ts`, `tutorial.ts`

  ### Tests

  196 total (was 176; +20 new in `ui.test.ts`). Zero existing tests changed — the polish doesn't alter any assertable behavior. Lint + build clean.

  ### User-visible diffs

  - Every success line is now `✅  Created foo.yaml` instead of green-only `Created foo.yaml`.
  - Every error line is `❌  Agent "foo" not found.` instead of `Error: Agent ...` / bare red.
  - Every warning is `⚠️  ...` instead of `Warning: ...`.
  - `sua mcp start` / `sua schedule start` / `sua worker start` print a cyan-bordered banner with host/port/paths.
  - `sua --help` ends with an Examples block.
  - Run output is framed in a unicode box.

  If you were grepping command output in scripts (you shouldn't be), those strings changed. No machine-readable output was altered (JSON / tables / exit codes are all identical).

  ### Non-goals

  Deferred — not in this PR:

  - Switching `readline/promises` → `@inquirer/prompts` for `sua agent new` / `sua tutorial` (UX shift, separate design pass).
  - Timing info on `sua agent run` (`"completed in 2.3s"`).
  - Progress bars for long chains.
  - Themeable colors via config.

### Patch Changes

- Updated dependencies [a171b77]
  - @some-useful-agents/core@0.8.0

## 0.7.0

### Minor Changes

- 51155a4: **feat: `sua agent new` — interactive agent scaffolder.** Graduates users from "I ran an example" to "I authored an agent" without hand-writing YAML. Closes the _Interactive agent creator_ roadmap item.

  ### What it does

  `sua agent new` walks through a short prompt flow:

  1. **Type** — shell or claude-code (default shell)
  2. **Name** — validated against `[a-z0-9-]+` at prompt time
  3. **Description** — optional one-liner
  4. **Command** (shell) or **Prompt + Model** (claude-code)
  5. **Customize more?** — gate to the advanced fields
     - Timeout (default 300s)
     - Cron schedule (5-field; the v0.4.0 frequency cap still applies)
     - Secrets (comma-separated uppercase names; invalid ones are ignored with a warning)
     - `mcp: true` opt-in for Claude Desktop exposure
     - `redactSecrets: true` for known-prefix scrubbing of output
  6. **Preview + confirm** — prints the resolved YAML, asks before writing
  7. **Write** — lands in `agents/local/<name>.yaml`, chmod-safe, overwrite-guarded

  Every emitted YAML is validated against `agentDefinitionSchema` _before_ the file is written — if validation fails (shouldn't, given the prompt guards), the command exits 1 without side effects.

  ### Why now

  The security PRs (v0.4.0 → v0.6.1) added fields to the schema that are easy to forget by hand: `mcp`, `allowHighFrequency`, `redactSecrets`. Having the creator land _after_ those PRs means the prompt flow covers the full schema from day one, rather than being retrofitted.

  ### Implementation notes

  - Pure `buildAgentYaml(answers)` function is exported for testing — given an answers object, it emits deterministic, validated YAML with a stable key order (identity → type → execution → scheduling → capabilities).
  - Interactive flow uses `node:readline/promises`, matching the pattern already in `sua tutorial`. No new prompt-library dependency.
  - The command is read-only until the user confirms at the very end, so Ctrl-C at any stage leaves the filesystem untouched.

  ### Tests

  14 new tests in `packages/cli/src/commands/new.test.ts`:

  - YAML round-trips through `yaml.parse` to the expected object (shell + claude-code minimums).
  - Key order is semantic and stable.
  - Optional fields are omitted when not set; `mcp: false` / `redactSecrets: false` don't clutter the output.
  - Shell and claude-code fields don't leak into each other.
  - Every emitted YAML parses AND validates through `agentDefinitionSchema` (parameterized across several answer shapes).
  - Schedules emitted by the creator pass the v0.4.0 cron frequency cap.

  176 total tests pass.

  ### Follow-up (not in this PR)

  The tutorial's "now make your own" stage-6 wrapper — the thing that invokes this verb from inside `sua tutorial` — stays on the roadmap. It's a guided wrapper around this verb, not a new capability; making `sua agent new` a first-class verb means it's reusable outside the tutorial too.

### Patch Changes

- Updated dependencies [51155a4]
  - @some-useful-agents/core@0.7.0

## 0.6.1

### Patch Changes

- 9875ca4: **Fix: community agents are now runnable from the CLI so the v0.6.0 shell gate is actually reachable.** Before this patch, `sua agent run <name>` and `sua schedule start` only loaded `agents/examples/` + `agents/local/` — community agents were visible via `sua agent list --catalog` but "not found" at run time. The shell gate in `executeAgent` was effectively dead code for the primary CLI flow (it still fired for Temporal activities and `executeChain`, both tested).

  Now the runtime commands load from `dirs.all` (runnable + catalog) and the shell gate enforces per-agent opt-in via `--allow-untrusted-shell <name>` exactly as the v0.6.0 docs promised.

  ### Behavior changes

  - `sua agent run <community-agent>` is now accepted at lookup time and refuses at execute time with the expected `UntrustedCommunityShellError` message. Opt in with `--allow-untrusted-shell <name>`.
  - `sua schedule start` will now fire community agents that have a `schedule:` field; the gate still refuses unaudited community shell.
  - `sua mcp start` exposes community agents that have `mcp: true` in their YAML (still filtered by the opt-in flag — no behavior change for agents without it).
  - `sua doctor --security` now counts community shell agents whether or not they've been copied into `agents/local/`.
  - `sua secrets check <name>` now works on community agents.

  ### Unchanged by design

  - `sua agent list` still defaults to `runnable` vs `--catalog` so users can tell their own agents apart from third-party catalog entries.
  - `sua agent audit <name>` already loaded both; unchanged.

  ### Docs

  - `docs/SECURITY.md` and `README` version labels updated from the aspirational `v0.5.1` (what the plan predicted) to `v0.6.0` (what actually shipped). Future passphrase-KEK work renumbered to `v0.7.0`.
  - Version history in SECURITY.md gets a new `v0.6.1` entry documenting the gate wiring fix.

  No API changes. No migration needed.

- Updated dependencies [9875ca4]
  - @some-useful-agents/core@0.6.1

## 0.6.0

### Minor Changes

- d86595f: **Security: community shell agent gate + run-store hygiene + auditing surfaces.** Closes `/cso` findings #5 (shell sandbox — short-term gate) and #7 (run-store hygiene). Third and final wave of the security remediation plan before v0.6.0's passphrase-based secrets KEK.

  ### Behavior changes

  - **Community shell agents refuse to run by default.** `executeAgent` throws `UntrustedCommunityShellError` when an agent with `type: shell` and `source: community` reaches the executor without explicit opt-in. Opt in per-agent (not global) via the new `--allow-untrusted-shell <name>` flag on `sua agent run` and `sua schedule start`. The error message tells the user exactly how to proceed: audit the command, then re-run with the flag. The refusal is recorded in the run store as a failed run so it shows up in history.
  - **Run-store is locked down.** `data/runs.db` is `chmod 0o600` at create time. A startup sweep deletes rows older than `runRetentionDays` (default 30; configure in `sua.config.json` or via the `retentionDays` option on `RunStore`). `Infinity` disables the sweep.
  - **Opt-in secret redaction.** A new `redactSecrets: true` agent YAML field runs captured stdout/stderr through a known-prefix scrubber before the store records it. Targets AWS access key IDs (`AKIA…`), GitHub PATs (`ghp_…`), OpenAI / Anthropic keys (`sk-…` / `sk-ant-…` / `sk-proj-…`), and Slack tokens (`xoxb-`, `xoxp-`, `xapp-`). Intentionally narrow to avoid the false positives that kill generic "value > 20 chars" scrubbers.

  ### New CLI surfaces

  - **`sua agent audit <name>`** — read-only. Prints the resolved YAML with type, source, schedule, `mcp:`, `redactSecrets:`, secrets, envAllowlist, env, dependsOn, and the full `command:` or `prompt:`. Community agents get a loud warning footer explaining the `--allow-untrusted-shell` gate.
  - **`sua doctor --security`** — read-only. Checks chmod 0o600 on the MCP token, secrets store, and run-store DB; confirms the MCP bind host; lists community shell agents that would refuse to run; shows which agents are MCP-exposed. Non-zero exit when any check fails.

  ### API changes (for library consumers)

  - `executeAgent(agent, env, options?)` — new third argument `{ allowUntrustedShell?: ReadonlySet<string> }`. Community shell throws `UntrustedCommunityShellError` when the agent name is not in the set.
  - `LocalProvider` now accepts an options object as its third constructor arg: `{ allowUntrustedShell?, retentionDays? }`. The old two-arg form still works.
  - `TemporalProvider` accepts the same two options and propagates `allowUntrustedShell` through the workflow input so workers inherit the submitter's trust decision.
  - `RunStore` accepts a `{ retentionDays?: number }` options argument. Exposes `sweepExpired(days)` for manual invocation.
  - New exports from `@some-useful-agents/core`: `UntrustedCommunityShellError`, `ExecutionOptions`, `LocalProviderOptions`, `RunStoreOptions`, `DEFAULT_RETENTION_DAYS`, `redactKnownSecrets`.
  - New CLI helper: `createProvider(config, { providerOverride?, allowUntrustedShell? })`. The previous bare-string signature still works.

  ### Migration

  If you write shell agents under `agents/community/`, they will now refuse to run unless the caller passes `--allow-untrusted-shell <name>`. Either move the agent to `agents/local/` (treated as trusted) or audit and opt in per-invocation. Run `sua doctor --security` to see which agents are affected.

  If you want known-prefix redaction for an agent's output, add `redactSecrets: true` to its YAML. Default behavior is unchanged — existing agents keep storing output verbatim.

  `data/runs.db` will now be chmod 0600 and the startup sweep will delete rows older than 30 days. To change the window, add `"runRetentionDays": N` to `sua.config.json`; set it very large to effectively disable.

  Docs: `docs/SECURITY.md` and the README security notes are updated to reflect what shipped vs what remains on the roadmap.

### Patch Changes

- Updated dependencies [d86595f]
  - @some-useful-agents/core@0.6.0

## 0.5.0

### Minor Changes

- 3218194: **Security: chain trust propagation + MCP agent opt-in + threat model docs.** Closes `/cso` finding #4 and the MCP-scope portion of the remediation plan. Two behavior changes, one new default, and a new public doc.

  ### Behavior changes

  - **MCP agents must opt in to be callable.** Only agents with `mcp: true` in their YAML are exposed via the MCP server's `list-agents` and `run-agent` tools. Non-exposed agents respond as "not found" so a compromised client cannot enumerate your full catalog. Existing example YAMLs (`hello-shell`, `hello-claude`, `dad-joke`) ship with `mcp: true` so the tutorial keeps working; new agents scaffolded by `sua init` default to `mcp: false` with a commented hint.
  - **Community agent output flowing through chains is now treated as untrusted.**
    - Claude-code downstream prompts that consume `{{outputs.X.result}}` from a community-sourced X get a `[SECURITY NOTE]` prepended and the value wrapped in `BEGIN/END UNTRUSTED INPUT FROM X (source=community)` delimiters.
    - Shell downstream of a community upstream is **refused outright** with `UntrustedShellChainError`. This blocks the most direct RCE path (community output landing in a shell env var that a careless command could eval). Override via `executeChain`'s new `allowUntrustedShell: Set<agent-name>` option — per-agent, not global.
    - All chains, trusted or not, now receive `SUA_CHAIN_INPUT_TRUST=trusted|untrusted` in the downstream env so shell agents can branch.

  ### New documentation

  - **`docs/SECURITY.md`** — full threat model: intended use, trust rings, layered MCP defenses, chain trust propagation, env filtering, cron cap, supply-chain posture. Equally explicit about what sua does NOT defend against (shell sandbox, secrets-store encryption strength, run-output secrets, Temporal history, remote MCP, DoS) so operators can evaluate fit without reading the code.
  - **README** gains a four-sentence threat-model banner above the Quick start section, and the existing "Security notes" list is rewritten to reflect current reality.

  ### API changes (worth calling out for library consumers)

  - `ChainOutput` (new exported type) — the outputs map value is now `{ result, exitCode, source }`. The resolver uses `source` to decide whether to wrap.
  - `resolveTemplateTagged(template, outputs)` (new) — returns `{ text, upstreamSources: Set<AgentSource> }`.
  - `executeChain(agents, provider, triggeredBy, options)` — fourth argument is now an options object `{ allowUntrustedShell?, pollInterval? }`. The previous positional `pollInterval` signature is replaced. No internal callers exist so this is a clean break; adjust any direct consumers.
  - `UntrustedShellChainError` (new exported error) — thrown before the run starts.

  ### Migration

  If you author YAML agents: add `mcp: true` to any agent you want reachable from Claude Desktop or another MCP client. The CLI commands (`sua agent run`, `sua schedule start`, etc.) are unaffected.

  If you consume `@some-useful-agents/core` as a library: `executeChain`'s fourth arg became an options object, and the outputs map carries `source`. If you were passing a bare number for poll interval, wrap it as `{ pollInterval: n }`.

### Patch Changes

- Updated dependencies [3218194]
  - @some-useful-agents/core@0.5.0

## 0.4.0

### Minor Changes

- dae7022: **Security: transport lockdown.** Closes findings #1, #3, #6, and #8 from the `/cso` audit. This is the first wave of security hardening that lands before the broader community-trial push. Three behavior changes worth noting up front, plus several invisible defenses.

  ### Behavior changes

  - **MCP server now binds to `127.0.0.1` by default.** Previously it bound to all interfaces (Node's default for `listen(port)` with no host), so anyone on the same Wi-Fi could POST to the MCP endpoint and execute any loaded agent with the user's secrets. The console log used to lie about this — it claimed `localhost` while binding everywhere. New `--host` flag on `sua mcp start` for users who genuinely need LAN exposure (prints a warning).
  - **MCP server now requires a bearer token** (`Authorization: Bearer <token>`). `sua init` and `sua mcp start` create a 32-byte token at `~/.sua/mcp-token` (mode 0600) on first run. Existing MCP clients (Claude Desktop, etc.) need to be updated with the new header — `sua mcp start` prints a ready-to-paste config snippet. Use `sua mcp rotate-token` to roll the token; `sua mcp token` prints the current value.
  - **Cron schedules now have a 60-second minimum interval.** node-cron silently accepted 6-field "with-seconds" expressions like `* * * * * *` (every second), which could melt an Anthropic bill. 5-field expressions (the standard) still pass unchanged. The new `allowHighFrequency: true` YAML field bypasses the cap with a loud warning logged on every fire.

  ### Invisible hardening

  - MCP server checks the `Host` header against a loopback allowlist (defense for the `--host` case).
  - MCP server checks the `Origin` header against the same allowlist (defends against DNS rebinding from a browser tab).
  - Each MCP session is pinned to the sha256 of the bearer token used to create it, so `rotate-token` cannot be abused to hijack live sessions.
  - Bearer comparison uses `crypto.timingSafeEqual` to avoid timing leaks.
  - `actions/checkout`, `actions/setup-node`, and `changesets/action` are now SHA-pinned in CI workflows so a compromise of those orgs can't silently ship malicious code through a moving tag. Dependabot opens weekly PRs to refresh the SHAs.
  - New `.github/CODEOWNERS` requires owner review for any change under `.github/workflows/` once the matching ruleset is enabled on `main`.

  ### Migration

  If you are using the MCP server today: after upgrading, run `sua mcp start` once to see the printed config snippet, paste the new `Authorization` header into your client config (Claude Desktop, etc.), and restart your client. If you have YAML agents with 6-field cron schedules, either move them to a 5-field schedule (recommended) or add `allowHighFrequency: true`.

  Audit report and full threat model: see the project's `/cso` workflow.

### Patch Changes

- Updated dependencies [dae7022]
  - @some-useful-agents/core@0.4.0

## 0.3.2

### Patch Changes

- @some-useful-agents/core@0.3.2

## 0.3.1

### Patch Changes

- @some-useful-agents/core@0.3.1

## 0.3.0

### Minor Changes

- 89fd40d: Onboarding walkthrough and local cron scheduler.

  - `sua tutorial`: 5-stage interactive walkthrough that ends with a real scheduled dad-joke agent. Type `explain` at any stage for a Claude or Codex deep-dive.
  - `sua init`: now scaffolds `agents/local/hello.yaml` so `sua agent list` is never empty on first run.
  - `sua schedule start|list|validate`: cron-based scheduler via `node-cron`. Agents with a `schedule` field now actually fire.
  - `sua doctor`: new checks for scheduler readiness, installed LLM CLIs, and scheduled agent validity.
  - New core modules: `LocalScheduler` and `invokeLlm` / `detectLlms` utilities.
  - `dad-joke` example agent in `agents/examples/`.
  - Public `ROADMAP.md` at the repo root.

### Patch Changes

- Updated dependencies [89fd40d]
  - @some-useful-agents/core@0.3.0

## 0.2.0

### Minor Changes

- 3122f3f: Initial public release. Local-first agent playground with YAML agent definitions, CLI (`sua`), MCP server (HTTP/SSE), Temporal provider for durable execution, encrypted secrets store, and env filtering to prevent secret leakage to community agents.

### Patch Changes

- Updated dependencies [3122f3f]
  - @some-useful-agents/core@0.2.0
