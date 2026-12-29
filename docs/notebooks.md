# Notebooks

A **notebook** is a goal you keep over time, like "Buy a used car" or "Find a new job". It holds:

- **what it's for**, in a sentence ("Find a reliable used SUV for family trips, and decide by Oct 15");
- **parameters**, the bounds it works within ("AWD", "under $26,000");
- **done when** criteria, ticked as they're met;
- a **pipeline**, the agents that gather for it, and how often they run;
- **entries**: options you're weighing, notes, evidence, and decisions, each with who added it;
- finally, **a decision** that closes it.

**In the dashboard they're Answers.** The top bar says **Answers**, and so do Home's shelf, the list, **Ask a question** (the page that starts one) and each one's page. `/answers` (and anything under it) goes to the same page under `/notebooks`, which stays the URL. Each answer's kind is the name of its page: **Shortlist**, **Meeting brief**, **Company brief**, **Topic brief**, **Explainer** (the page once called Answer), **How-to** (once Runbook), **Plan** or **Watch**. A page drawn under an old name reads as the new one, and an edit that names an old one still picks it. This doc, the code, the MCP tools and the `sua notebook` CLI still say notebook.

**An answer's header.** It shows what you need now and keeps the rest one click away.
- **Title:** the kind above the title (Shortlist, Meeting brief…), then the title and its ★.
- **You asked:** your question as you typed it, when it says more than the title (otherwise what it's for).
- **One meta line:** when it started, how many pages it learned from and how many of their quotes were found on them ("12 sources, 9 checked"), and **From this conversation →** when it was asked in one. That conversation lists the answers it started.
- **The actions in view:**
  - the one thing to do now: **Next step →**, **Try again** with **Move on**, **Narrow…**, **Decide…**, **Reopen**, or **Stop** while a step runs;
  - **Print**, to print, save as a PDF or send;
  - **More:** **Edit** (or press **e**), **+ Add entry**, **Decide…** or **Narrow…** when they aren't the main thing, and every format to share it in (the TL;DR picture, the spreadsheets, the answer file).
- **While a step runs:** a short list of its steps shows under the meta line.
- **Bands:** one at a time, in this order: what sua is waiting on you for, then an answer behind its newer sources, then what's new since the last run.
- **The page, answer first:** a shortlist leads with where it stands (or, once written up, its lay of the land), then the options, the write-up and what it rests on, and where its sources are from. Its charts (where they sit, how far they got), head to head, the checklist, the timeline, the search log and its limits are one fold, **Charts, checks and how it was found**. A notebook that kept the Shortlist page gets this order without picking it again. Pages sua drew for a notebook keep their own order.
- **Sources · N**, beside the answer: the first three pages it learned from (found quotes first) with ✓ found, ✗ not found or not checked yet, each opening its page, and how many more. The full list, each with its quote, is on the page.
- **Steps and details:** a fold under the header holds the steps with their own buttons (Search again, Check the top N, Answer again…), **Update all**, what you gave it and **＋ Add a file or paste**, its limits, how often it runs, what's new, **How it was made**, **Run the pipeline now**, and **Done when**.
  - It opens by itself when a step stopped short.
  - Once you open it, it stays open in this browser.

**Ask a follow-up, or tell sua about this one.** Beside each answer, under its sources, one card has two tabs.
- **Ask a follow-up:** a new answer of its own, asked in this answer's conversation. sua works out how to answer it and goes straight through. The card lists each follow-up with where it stands (**Under way**, then **Done →**), and the follow-up links back to the conversation.
- **Tell sua about this one:** talk to sua about this answer: what it's waiting on, a correction, a change.

**Ask a follow-up** opens first once its steps are done; **Tell sua** opens first while they're going or when sua has asked you something. Answers made before follow-ups have no conversation to link back to.

## Where to find them

**Notebooks** is in the top bar, first after Home. Notebooks also show up:
- **on Home:** the **Recent notebooks** shelf, a card for each of the four you changed most recently, not counting archived ones (one you decided is marked) with its best option, its price and its picture (another option's when the best has none yet), criteria as dots, and **sua asked you** when sua is waiting on you; plus **+ New notebook**. Home's **Ask sua** card has a **Start** row too: your templates, the kinds of notebook you've made ("Prepare for a meeting with …"), and a report. On Today each active notebook is one row: in **Needs you** while sua waits on your reply, otherwise in **Happening now** with its progress;
- **at `/notebooks`:** the list, with dots showing progress, plus **New notebook**;
- **through sua:** ask "where's my used car goal?" or "what did I decide about the car?", and sua answers from your notebooks with a link.

- **The Notebooks page** lists them as cards (**+ New notebook** is at the top right). Each has a cover: the best kept picture among options still in the running (a listing photo first, then an example photo, then an illustration), or until there is one, a cover drawn for it in its own colour with an icon for what it's about (a car, a job, an instrument, a bike, a laptop, a home…) and its stages. Opening the page also starts finding pictures for options that have none. Under the cover: the title (with a **decided**, **stopped** or **archived** chip; active ones have none, since the tab says so), what it's for (or what you decided), the best price with its lead option, one line of counts ("61 options · 3 in the running · at Facts sourced", the last being the furthest stage any option has reached; a meeting briefing counts topics instead, "8 of 12 topics kept", and a company briefing or an answer counts findings), and at the bottom its done-whens as dots ("●○○ 1 of 3 met"; hover for which) beside when it was last updated. Before you have any, the page says what a notebook is and offers three ways to start (choose between options, answer a question, prepare for a meeting), each opening **New notebook** with an example filled in for you to change, plus your templates if you've saved any. A tab with none (say, everything is archived) says which tabs yours are under and offers the same ways to start. Tabs show **Active** (the default), **Decided**, **Stopped** or **All** with counts, plus **Archived** when you've archived any; search matches titles, goals, decisions, limits and tags; sort by recently updated, newest or A–Z; 12 to a page.
- **Stars.** Star the notebooks you keep coming back to. A card's ☆ sits on its cover's top-left corner. It shows when you point at the card, and always on a touch screen. A notebook's page has one beside its title. Starred notebooks come first on every tab, whatever the sort, and a **★ Starred** tab lists them once you have any. Starring doesn't count as a change, so the notebook keeps its place under "recently updated". Archived notebooks keep their star, but show only under Archived.
- **Tags.** sua gives every notebook two to four topic tags ("used cars", "remote jobs", "personal finance"), archived ones included, and reuses the tags you already have rather than inventing near-copies. A card shows up to three. Under the tabs, a **Tags** row lists the tags on that tab's notebooks, most used first, each with how many have it (the first 12, then **N more**): click one to show only its notebooks, click it again to clear it. The tag stays on while you search, sort or switch tabs, and a tab with none says where they are ("6 under Archived"). Tagging runs in the background (sua's `notebook-tagger` agent, 20 notebooks a run) when the list opens or you start a notebook, so tags show up on the next visit; a notebook is tagged again when its title, goal or limits change, and a failed try waits a day. A notebook you **run again** keeps its tags. To change them, open the notebook's **Edit** page: under **Tags**, in the column at the right, each tag has a × to remove it, a box adds your own (it suggests tags you already use; 1 to 3 plain words, up to 12 of your own a notebook), and one of sua's you removed is listed under **You removed** with **Put back**. Each change saves straight away. Yours are kept when sua tags the notebook again, and a tag of sua's you removed stays off. Tags name the topic, never the kind of notebook or a person: who a meeting or briefing is about is kept separately, and search finds it too. ([ADR-0071](adr/0071-notebooks-have-topic-tags.md))

## Archiving and deleting

Both are under **Manage**, in the column at the right of a notebook's **Edit** page. **Archive** is also one press away:

- on the Notebooks page, a card's archive button sits on its cover's top-right corner (it shows when you point at the card, and always on a touch screen); you stay on the same tab and page. On the **Archived** tab the same button restores it;
- on a notebook's page, **Archive** sits beside **Reopen** once it's decided or stopped, and under **More** while it's active.

Archiving doesn't ask first, since nothing is deleted.

- **Archive** hides the notebook:
  - from your notebooks (**All** too), Home's shelf, Today, sua's notebook list and the agent catalog's "fills notebooks";
  - its schedule stops.

  Nothing in it is deleted, and its address and its options' pages still open, with an "Archived" note and **Restore**. An archived notebook is stopped: a step that was running stops when you archive it (or run it again as a new one), its **Next step**, **Try again** and **Move on** buttons are gone from its page and its conversation, and nothing starts until you restore it. Find it under the **Archived** tab. Restoring it brings it back as it was; its schedule waits for its next slot rather than catching up. Its conversation with sua still shows the notebook's card, and sua still files into it there.
- **Delete…** asks once, then removes the notebook and everything in it:
  - options, notes, evidence and decisions;
  - price history and searches;
  - passes, kept photos and its layout.

  Its page and its options' pages stop existing. Its conversation with sua and the runs that fed it stay. It can't be undone. While its pipeline is running, delete waits until the run finishes.

## Starting one

**Ask sua.** The quickest way is to ask your question in sua's bar ("Which noise-cancelling headphones under $300 are best for flights?", "I'm meeting Acme's CEO on Thursday, what should I know?"). When it needs research, sua answers with a **Look into** card that runs on its own: it drafts the notebook from your words (about a minute), makes it and starts it. Its steps then run straight through, and sua links the notebook in the same conversation ("It's under way: …"). Nothing to check or press, unless it gets stuck or needs something from you. A quick question sua can answer directly stays a reply. If you have a notebook like it already, sua offers that first.

**What the conversation already found comes with it.** Asked partway through a conversation ("make this into an answer"), the notebook starts from what was said there, not from scratch:

- **sua reads the conversation first.** Your turns and sua's go in as something you gave it, titled "what was said in the conversation it came from", and sua reads it before any step runs. Every step then knows what you asked and what sua said. sua's lines are marked as not checked: they're claims to test, not facts.
- **Pages sua cited become sources not checked yet.** Each goes in once, with the sentence it was cited for. The find step is asked to read each page and file what it actually says, with a quote. The answer can't cite one until its check finds that quote on the page.
- **A page you name is read first.** When the question (or something you said in the conversation) names a web page ("rebrand this site https://…"), sua reads that page before drafting, in a browser when the page needs one. The plan is made from what the page says about itself. The page also goes in as "the page you named", which sua reads before any step runs. Every step is told the answer is about what's at that address: a page about something else with the same name doesn't count, and a source about a different buyer or market doesn't support a claim about it. Up to two pages are read. This works for questions asked in a conversation and through MCP's `notebook-create`, but not yet from **Ask a question**.
- **It never asks for what it already has.** sua drops a "needs" item that asks for the conversation itself (for example, "prior research from this thread").

Up to 6,000 characters of the conversation go with it. When there's more, your turns and sua's findings with sources come first, then the rest, newest first. What you type in **Ask a question** can be up to 4,000 characters. Spend stays under your run and day limits ([cost](cost.md)).

To check the setup before anything runs, use **New notebook** instead:

![Start a notebook: one sentence becomes a draft you can edit](images/new-notebook-draft.png)

**+ New notebook** (on Home's shelf or the Notebooks page) opens **Start a notebook**:
1. **Say it in a sentence**, the way you'd tell a friend ("a reliable used hatchback for my commute, under $12k, within 50 miles, decide by the end of the month"), then **Draft it** (or press Enter).
2. **sua drafts the notebook:** a title, what it's for, your limits, what "done" means (with your deadline), what to note for each option, what to check before deciding, the stages an option moves through, and which of your agents could search for it, with how often.
3. **Check it.** Every part is editable: change or remove a limit, add a check, edit the stages, untick an agent. Or ask sua to change it ("only over-ear, drop the deadline").
4. **Looks right, start it** creates the notebook already set up, and sua says hello in its conversation with the next thing to tell it.

Under the box, up to three **pills from your conversations** suggest notebooks you might want: things you were looking for, researching or choosing with sua that aren't notebooks yet ("Tires for the RAV4"). Clicking one fills the box with the sentence; then **Draft it**. sua refreshes them in the background about twice a day (the `notebook-suggester` agent reads your own conversations, including finished and dismissed ones, but not a notebook's own conversation or sua fixing its agents).

Nothing is created until you start it. **Skip the draft** starts the notebook from your sentence alone, and sua asks the rest in its conversation.

**A draft is kept until you start or discard it**, so you can leave the page and come back:
- Once sua starts drafting, the page's address becomes `/notebooks/new?draft=…`, so Back or a reload returns to it, even while sua is still drafting.
- Your changes to the draft (title, limits, checks, stages, which agents search, how often) are saved as you make them ("Draft saved"). An agent you untick is still offered when you come back.
- **Drafts you haven't started** are listed on the Notebooks page and on **New notebook**, each with where sua got to (drafting, ready to check, or couldn't draft it), **Continue →** and **Discard**.
- **Change it** keeps the same draft. **Draft again** from the sentence replaces it. Starting the notebook clears it.
- Drafts are stored with the dashboard, so a restart doesn't lose them. One that was mid-draft when the dashboard stopped reads as failed ("Draft it again"). If a change fails, the draft before it comes back. A draft untouched for two weeks is dropped.
- The sentence you're still typing, before **Draft it**, is kept in your browser.

### "Tell me about…": a briefing on a subject

Ask sua to learn about one named thing ("Tell me about Acme Trails https://acmetrails.example", "what is roadschooling", "brief me on the Model 7") and the draft is a **briefing on that subject** ([ADR-0080](adr/0080-a-briefing-on-a-subject.md)), not a question to answer:

- **Who or what it's on is kept with the notebook**: the name as you wrote it, what kind of thing it is (an organization, a person, a product, a topic), and its own site when you gave a link.
- **Its steps**: for an organization or a person, **Learn about** them first (their facts with sources, logo or photo, competitors); then **Find** sources on the subject, **Check** them, and **Write** the briefing. A product or a topic skips the first step.
- **The search stays on the subject.** Every search names it. For an organization, a person or a product it covers the subject's own site and at least three places that aren't its own site (press, reviews, listings, its social or podcast pages), and says so when fewer exist. No general guidance or law pages on the wider topic are added, and a page that doesn't name the subject isn't kept.
- **The site you gave is its site.** For an organization, the link in your ask is kept as its website and used for its logo, even when research turns up a namesake's.
- **The briefing is written in parts**, each with the sources it rests on: *What it is and who is behind it*, *What it offers and who it is for* (a table when the sources list several offerings or prices), *How it works and what it costs*, and *What others say*. A two-sentence lead comes first, and what isn't known is listed at the end.
  - A part the sources say nothing about is left out; the gap goes under what isn't known.
  - *What others say* may rest only on sources that aren't the subject's own site. If the writer cites only the subject's own pages there, the part is dropped.
  - What the subject says about itself is written as its own claim ("its site says…").
  - Each part ticks the done-when that names it.
- **Pictures come from the sources themselves.** Each source page's own lead picture (the one that page publishes for previews) is kept as that source's picture and credited to its site. No image search is run for a subject briefing; a source with no picture of its own gets a small drawing on the page.
  - The sources are drawn as **cards with their pictures** when any has one (a table when none does). The same holds on the Answer and Company briefing pages.
  - **The brief and its PDF carry them**: a card for each source with its picture and its site. A page part drawn as stories shows in the brief too.
  - **Beside the lead**: a photo from one of its sources, the subject's own site first; when no source has a photo, the small drawing sua makes of what it's about.
- **Its TL;DR picture uses those photos.** The standard picture shows up to four of the sources' own photos in a strip under the lead, each with the site it is from, the subject's own site first. Never a logo, a drawing or a photo from an image search.
  - **Redraw…** has **Use its photos**: the **gallery** layout puts the photos first, side by side (it needs two; with one it is drawn as a cover).
  - A cover or a spotlight shows one of the photos large, where it would otherwise blow up the subject's logo.
  - "No photos" leaves them out.
- **Its page** is the ready-made **Subject briefing**: who or what it is with what's known, the briefing's lead and parts, what it rests on, competitors when there are some, then the sources as cards. It has this page from the start and keeps its kind.

### When it needs something from you

Some notebooks depend on something you referred to but didn't put in the request: "a job search matched to my LinkedIn profile", "a shortlist based on my résumé", "check these against the attached spec". sua can't read LinkedIn, and a link is not the thing itself. So the notebook asks, and waits ([ADR-0077](adr/0077-a-notebook-waits-for-what-it-depends-on.md)):

- **The draft names it.** The draft page shows "sua needs your LinkedIn profile", why, and a box to paste it into. You can paste it there, or start the notebook and answer on its page.
- **The notebook's page asks at the top**, above everything else: what it needs, the link it couldn't read, a paste box with **Use this**, and **Go on without it**. Its conversation with sua says the same and offers no Start. The header shows "Waiting on you" in place of **Next step**.
- **Nothing runs until you answer.** No step starts, no search again, no pipeline run. Nothing is searched on a guess.
- **Pasting it** (a few lines at least; up to 40,000 characters are kept, and the page says so if yours was longer) starts the step that was waiting, after sua has read it.
- **Or choose a file.** Under each paste box, **Choose a file** puts the file's text in the box for you to look over; nothing is kept until you press the box's button. For LinkedIn this is the better route: on the profile, **More → Save to PDF** gives every role with its title and dates and none of the page's clutter. PDFs up to 15 MB and 60 pages are read. Only text that is in the file is used: a scan (pictures of pages) has none and the page says so. Word files (.docx) are read too, along with PDF, plain text and Markdown, as allowed under **Settings → General → Files sua takes**.
- **sua reads the paste into a short form first.** A page copied from LinkedIn carries menus, buttons and other people's names, and the part that matters may be at the end. So sua reads the whole paste once into a summary and up to 30 facts (for a profile: current role, location, level, years of experience, each past role, strengths, education). Each fact comes with the words of your paste it was taken from, and a fact whose words aren't in your paste is thrown away, so nothing in it is sua's own. This usually takes under a minute; the step waits for it. If the reading fails, the step starts anyway on the text as pasted.
- **The page says when it's reading.** While sua reads, the notebook's header shows "Reading your LinkedIn profile" as work and offers no Start, and the card says nothing searches until it's done; the page updates by itself when it is. A notebook started with something pasted or uploaded says the reading comes first. When it's done, the notebook's history gets a note ("Read your LinkedIn profile: 29 facts"), or one saying it couldn't be read.
- **Every step works from that reading**, as "What they gave you", with the instruction that it is all they know of it: sua's finder plans its searches from it, the checker judges checks against it, and the writer writes from it.
- **You can see it and fix it.** The notebook's page shows "Your LinkedIn profile, as sua read it" with the facts (unfolded until a step has run, a line to open after that), with **Fix this** and **Read it again**. **Fix this** opens Edit, where the facts are lines of `Label: value` you can change, add or delete; lines you change are marked "yours". What was already found was matched to the earlier reading, so search again after a correction. A notebook whose paste was never read (one from before this) offers **Read it**.
- **Go on without it** is a choice the notebook records. Every step is told it was NOT given: work from the rest, never assume it, never say anything matches it. The page says "Not matched to your LinkedIn profile: it wasn't given" with **Add it**, so you can still give it later.
- **A search can ask too.** When a find step's plan says it needs something the draft didn't foresee (see [sua's finder](#suas-finder)), the step stops, and the same box appears at the top of the page.
- **Edit → What you gave it** (the column at the right) lists each one with what sua read from it (to correct) and the text you pasted (to replace or remove).

### Adding a file or a paste it didn't ask for

![Add a file or paste, open on a meeting briefing; above it, a profile as sua read it](images/notebook-add-file.png)

Any notebook takes something of yours, asked for or not: the LinkedIn profile of the person you're meeting saved as a PDF, your résumé, a job description, your notes.

- **Where:** **Add a file or paste**, a folded row under the notebook's header (inside the card at the top when the notebook already has something of yours), and under **Edit → What you gave it**.
- **How:** say what it is ("Their LinkedIn profile"), then paste its text or press **Choose a file**. A chosen file fills in its own name when you haven't typed one. Press **Add it**.
- **What's kept:** the text (up to 40,000 characters) and sua's reading of it. The file itself is not kept. A notebook holds up to 8 things you gave it; adding one under a name it already has replaces that one's text.
- **It's read at once**, the same way as something the notebook asked for: a summary and facts you can check and fix.
- **Nothing runs again because of it.** Steps that haven't run yet work from it when they do. When steps have already run, the card says so ("Their LinkedIn profile was added after Learn about Dana Reyes and Write talking points last ran") with one button:
  - **Update the profile and brief with this**, on a notebook about a person or company: the profile step looks again and the write-up is written again. No new search for options is run.
  - **Run its steps again with this**, on other notebooks: every step an update runs.
- **The profile step works from it.** The researcher is given the reading as first-hand: it answers from it before searching, keeps it where a page disagrees, and uses it to tell which of a shared name is the right one. A fact taken from it shows "from their LinkedIn profile" where a page's link would be.
- **When it changes their company.** If what you gave says they work somewhere else than the profile had, the profile takes the new company, the old one moves to their other companies, and what was learned about the old company (its facts and logo) is dropped so it never shows under the new name.
- **In a conversation.** The paperclip beside Send (on Home's Ask sua, in the side panel, in a conversation, and in a notebook's **Talk to sua** box) attaches a file to your message (PDF, plain text, Markdown or Word, whichever kinds are on under **Settings → General → Files sua takes**); you can also drop a file on the box. A line under the box says what was attached, and the message carries a marker for it. When you send:
  - in a notebook's conversation, the file is added to that notebook under What you gave it and read, before sua replies. The message shows "Attached: … (added to this notebook under What you gave it)";
  - anywhere else, it stays with the conversation. sua sees its name and the start of its text and can answer from it; when a notebook is started from that conversation, what you attached is added to it.
  - A file attached and never sent is dropped after a day. Conversations with an agent (not sua) don't take files.
- **When starting one.** The draft page has **Add a file or paste** above its Start button: what you add there is kept when the notebook starts and read before its first step.
- **A template can ask for it.** A template saved from a notebook asks for what that notebook was given: the label, never the text. Something you added yourself becomes an ask "if you have it" (a box on the new notebook, nothing waits); something the notebook needed becomes "needed before it starts" (nothing runs until you add it or go on without it). `{subject}` in a label is filled in ("{subject}'s LinkedIn profile" asks for "Dana Reyes's LinkedIn profile"). Change the asks on **Make a template → Edit the words yourself → What it asks you for**, or tell sua ("ask for their LinkedIn profile each time"). A template asks for up to 4 things.
- **Which kinds of file.** PDF, plain text (.txt), Markdown (.md) and Word (.docx), all on to start. **Settings → General → Files sua takes** turns any of them off; a kind that is off is refused by the pickers and by the server, with a line saying where to change it. With all of them off there is no file picker, only the paste box. A Word file's text is its paragraphs in order (headers, footers, comments and text inside pictures are not read); an older .doc has to be saved as .docx or PDF first. Pictures (.jpg, .png, .gif) and scanned PDFs can't be read yet.

  ![Settings → General → Files sua takes](images/settings-files.png)
- **Not for:** an archived notebook, or an experiment's copy of one (add to the notebook it was copied from).

The notebook also keeps your request as you typed it, links included (the drafter's tidied sentence under "What it's for" may leave a link out). **Run it again** carries both the request and what you gave it to the new notebook.

### When you ask for one you already have

Ask sua for a new notebook ("start a notebook to find an acoustic guitar I can travel with", "prepare for my meeting with Sam Ortiz") and it first looks at the notebooks you have, archived ones included. It matches your words against each notebook's title, goal, limits and [tags](#where-to-find-them), and against who or what it's about.

- **The same thing.** sua says you have one, with its link and where it stands, and offers two buttons: **Run it again** and **Start a new one**. *Run it again* gives you the usual [Clear and run again](#a-notebooks-page) card to approve: a fresh notebook with the same setup, the old one archived. *Start a new one* gives you the New notebook link with your words filled in.
- **The same kind, for someone or something else.** A meeting with another person, a briefing on another company, the same shoes in another model. sua offers to **set the new one up like** the one you have: a **Create notebook** card that shows which notebook it copies, who or what the new one is about, and the title, goal, limits, checks and steps as they will be. Approving it creates an empty notebook with that notebook's steps, the facts it notes, its checks and its page, with the name swapped everywhere, and changes sua read in your ask (a size, a budget) applied. The notebook it copied is left as it is. If you saved a template from that notebook, sua starts from the template instead, and a notebook that doesn't say who or what it's about can't be copied this way.
- **Neither, or you said you want a fresh one** ("a new one", "from scratch"): sua just offers New notebook.

**On New notebook too.** Type your sentence at **New notebook** (or arrive with it filled in) and the same check runs when the page opens and when you press **Draft it**. Above the draft, a box says **You may already have this** with the notebook's link, **Open it** and **Run it again**; or **You have one like this, about …** with a box for who or what this one is about and **Set it up like that**, which creates the new notebook straight away and opens it. The draft carries on underneath either way, so if it isn't what you meant, ignore the box. A notebook you saved a template from isn't offered for copying here: its template is in the list just below.

A notebook you ran again several times counts once (the one in use, otherwise the newest). The matching itself uses no model. In a conversation sua reads up to three candidates and decides whether one is really what you meant, so a near miss is simply not mentioned; on New notebook there is no second look, which is why the box is worded as a maybe.

## Talk to sua; it fills the notebook

**When you start a notebook, sua says hello first.** Once it has set the notebook up, it posts a message in the notebook's conversation:
- **First, the one most useful thing to tell it:** what the notebook is for, your limits, or any options you've already seen.
- **Then how it'll keep the notebook:** what it notes for each option, the stages, and what "done" means.
- **Then a Start button for its first step**, when sua can run it: a step its own agent, sua's finder or sua's checker works on, not one that's yours (Decide, Narrow) or a source step with no agent yet. "Press **Start** when you're ready and I'll begin with **Find 5 desks**." **Start** runs step 1, the same as the header's **Next step →**; **Not now** leaves it for later. Once the step has started or moved on, the button does nothing.

The conversation waits on your reply, so it's on Today. On the notebook page, the message shows under **Talk to sua**, and the big start box points there instead of offering a second place to type.

**The conversation shows its notebook.** In the inbox and in the sua drawer, a notebook's conversation has a card under its title: the notebook's picture, name, how many options are in the running, criteria done and the best price so far. Click it to open the notebook.

You don't fill in a notebook by hand. A new notebook opens with **Tell sua what you're looking for**. Talk it through: who it's for, budget, must-haves, what you've seen or ruled out. The conversation opens beside the page in the sua drawer.

- **sua files what you say as you go**, and the page updates on its own:
  - preferences and context become **notes**;
  - specific candidates become **options**;
  - facts about them become **evidence**;
  - "skip anything with a salvage title" becomes a **ruled-out decision**;
  - limits and "done when" lines are added to the notebook's parameters and criteria.

  This follows your autonomy setting: under Full it applies right away, otherwise it waits as a card. Every entry can be removed.
- **sua suggests a pipeline** when there isn't one, from agents you have (e.g. a listings search every morning). That's a **Set up the pipeline** card you approve, and it can run once right away.
- **Agents sua runs in the conversation feed the notebook.** A search becomes options, evidence, or a note such as "Searched Seattle Craigslist for Foresters: nothing that fits yet", each linked to its run. When sua builds an agent for the notebook, it offers to add it to the pipeline.
- **A whole new set of limits replaces the old ones.** Changing or dropping one limit, check or done-when ("the budget is $600 now", "drop the CPA check") is a correction (below): sua shows what it brings back and checks again.
- **Corrections change the option itself.** Say "the price is actually $136.64" or "it's 30 inches, not 24", and sua shows what that changes (below); applied, it updates that option's facts, so its card, its page, the chart and the stats change too. It isn't filed as a separate note. The option's history shows **Corrected**, with what it replaced ("Price $4,023 → $136.64"). The old source and estimate mark for that fact go. A correction stands over the option's own title and earlier searches. A corrected price starts the price history over, so fixing a wrong price doesn't read as a price drop.
- **Correct something, and sua works out what it changes.** Say "she's COO now, not VP Ops", "he's based in Denver", or "that talking point is wrong, she never said that". sua's correction agent (`notebook-correction`) reads the notebook part by part: what was found (evidence), what was concluded from it (check results, picks, talking points, findings), and the rules you set. It names the smallest change you meant and what rests on it.
  - **A card shows it before anything changes:**
    - the change ("Role: VP Ops → COO");
    - each part it rewrites, takes out or looks at again, and why;
    - how many parts it keeps as they are.
  - **What was found stays.** A quote is still what they said, even when a point drawn from it no longer holds.
  - **When it can't tell** which part you mean, or what it should say, sua asks instead.
  - **Applied while a step runs:** the card says it waits for that step, and applies itself when the step is done (stopped or met) — before the step's next cards, so a recheck it starts goes first. **Don't apply** takes it back. Replying in the conversation doesn't drop it. If it fails, sua can say why when you ask.
  - **Apply:**
    - The fact changes, and stays yours: a later **Look again** or **Update** doesn't change it back, and sources that disagree only on the value you said is wrong don't raise it again. Say a fact is simply wrong, and it goes.
    - Questions that rest on the old value come out.
    - Talking points that rest on it are written again in their places (the rest stay).
    - Findings and plan items you say are wrong come out, and aren't written again.
    - **Their photo or logo:** say "use the portrait on my About page" or "that photo isn't me". Give a link to the picture itself, or to a page it's on; sua finds their picture on that page the way research does. It's fetched with the same guards as any picture and kept as the one you picked: a later **Look again** or **Update** doesn't replace it. "Not them" with no link takes the picture out, and it isn't used again (like **Not them** under the photo). A picture's link that was kept as a fact about them goes with it.
    - **An option's fact:** its results for the checks that rest on it are forgotten, and the notebook's check step checks just that option again, on just those checks. If a check ruled it out (sua's check, not you, and it isn't gone), it's back in to be checked again. A picked option that now fails a check stays picked, and sua says which check, so you can unpick it. Talking points, findings and plan items that cite it are written again.
    - **A limit, check or done-when** changes or comes out where it is.
      - **A changed check:** its results are forgotten, and options sua ruled out on it come back. Then the check step checks every option in the running (in its top N, if it has one) on the new check. A check taken out brings back what it ruled out.
      - **A changed limit:** options it ruled out (the agent names them, by their reason) come back and are checked again, and the next search uses the new limit.
      - **A done-when:** just that changes.
      - **Rules that go together change together.** "The comp bar is $180k+ now" changes the limit, the check that applies it and the done-when that names it, each shown on the card.
      - Options you ruled out yourself stay out. A card made before the rule changed again finds it by its words, or says to ask again.
    - **How the recheck counts:** an option is checked again once the checks the correction reopened are answered; a check that was still open before the correction isn't held against it.
  - See [ADR-0063](adr/0063-notebook-corrections.md).
- **The notebook keeps its conversation.** the page shows sua's latest message, **Continue the conversation** reopens it, and a conversation started from the notebook's page belongs to it. To add an entry yourself, use **+ Add entry** in the notebook's header.

- **A conversation that turns to a notebook** sees it too. Ask "which notebook should I work on next?" anywhere, pick one, and once sua's reply links just that notebook, sua has its options, steps and fields for the rest of the conversation, as if you'd asked on its page. sua sees every option still in the running, however long the notebook's history, so its count matches the page's. Results of searches you run there still go into the notebook only from its own conversation.
- **When something waits on you, the page says so,** with the drawer closed too. A bar under the notebook's steps and the top of **Talk to sua** turn amber:
  - **sua needs your answer** (a question), **sua needs your OK** (a card to approve) or **Something failed**, with the ask and a button that opens the conversation;
  - **Ready when you are**, when all sua is waiting on is the notebook's own next step (a new notebook's **Start**, **Continue** after a step, or **Try again** / **Move on** after one stopped short): the bar carries those buttons itself (**Start step 1**, **Try again**, **Move on**), the same ones as the header, so one press starts the step with no trip to the conversation. **Ask sua** beside them opens the conversation if you'd rather talk first;
  - or **Your step**, when nothing is asked there but the next step is yours (Decide or Narrow), with **Decide…** / **Narrow…** and **Ask sua**.

  If it starts waiting while you're on the page, a toast says so, and **Open** goes to it. While sua is replying there, or a step or pass is running, the same bar says so with a moving dot, and **Watch** opens the conversation.
- **With the sua panel open,** the page's **Talk to sua** box is hidden, so there's one place to type, and the notebook widens into the space it leaves. Closing the panel on the notebook's conversation refreshes the talk box and the notebook, so sua's latest reply shows.
- **Enter sends** what you type in **Tell sua** (as in the drawer); **Shift+Enter** starts a new line, and **Cmd/Ctrl+Enter** sends too.

## A notebook's page

![A notebook's page: where it stands and what is done](images/notebook.png)

![A meeting briefing's page: who they are, what is known with its sources, and the talking points](images/meeting-briefing.png)

![The same notebook with its conversation open in the sua panel](images/drawer.png)

**Its header.** The header keeps to a few lines:
1. **The title**, with ☆ after it and the main buttons at the right. On a narrow screen the buttons drop under the title.
2. **The kind of page** (MEETING BRIEFING, RUNBOOK…), under the title.
3. **What it's for**, which is left out when it only repeats the title.
4. **One muted line:** when it started, how often it runs, what's new, and "Made by N agents in M runs →" into How it was made. Before anything has run, that link reads "How it was made →".
5. **Its steps.**

A status chip shows only when the notebook isn't active (decided, stopped or archived).

Under the steps, one row of links holds what you add to a notebook:
- **＋ Add the meeting**, on a meeting's notebook. A meeting you set shows as its own line there ("Meeting Tue 3pm · in 2 days").
- **You gave: …** ("You gave 3 things" when there are several), which opens what sua read from it, with Fix this and Read it again.
- **If you have …**, for something it could use but doesn't wait for.
- **＋ Add a file or paste.**

Each opens under the row, one at a time, and Escape closes it.

What needs you stays above the title, as a card:
- something sua needs before its steps can run;
- something you went on without ("Not matched to …");
- something sua is reading or couldn't read;
- something you added after its steps ran ("Update with it").

Something sua has just read, before any step has used it, shows open just under the header, so you can check it first.

**What's new since the last run.** When a briefing's profile, find or write step runs again (Look again, Write again, or its schedule), a band under the made-by strip says what that run found that the one before didn't: new facts, changed ones ("Changed: Role, VP Ops → COO"), new competitors and other companies, new findings from the search (named), and talking points (or findings, or plan items) that are new or were dropped. Each part is compared with its own run before. A fact the run learned or changed gets a **new** or **changed** mark in What we know (hover a changed one for what it was; in the brief it's beside it). What it was is written the way facts are now ("1.04B", "900 employees") and cut at a sentence, even when it was learned before facts were written that way. A recheck that finds nothing says "Looked again Oct 28: nothing new since Oct 26." There's no band after a first run, or while a step is running. A fact you settle afterwards, or points you edit, aren't counted. The brief leaves it out, since a brief is where the notebook stands: **The brief with what's new** under **More formats** (**Open ↗**, **PDF**; `brief.html?new=1`, `brief.pdf?new=1`) starts it with the same **What's new** section. And the timeline gets a **Looked again** or **Wrote again** entry for each rerun.

**Clear and run again.** To start over from a clean slate (not update what's there), **Edit** → **Manage** → **Clear and run again…**, or say it to sua ("clear this and run again", "start this one over") and approve the card. A new notebook with the same setup (what it's for, limits, done-whens, checks, stages, the facts each option notes, its steps with their agents, schedule and pipeline, its page and whose it is) is created with none of the content (no options, notes, decision, answer or plan, who it's about, photos or history), its first step starts, and the one you were on is archived with everything it found (one already archived stays so); each notes the other, and **Restore** on the old one's Edit page brings it back. No template is made.

**Update all.** A notebook with two or more done profile, find, source or check (after a find) or write steps has **Update all →**: after the step chips (each step's own Look again, Search again, Check the top N and Write again are in that step's chip), or under the full strip while a step runs or is stuck. Briefings, answers, plans and shortlists that search and check all have it. It runs them again in order, as one run: Look again, Search again, then the source and check steps on only the new ones the search found (in their top N, when they have one: a source step whose agent reads each option's own page reads each new page, up to 8), then Write again. Options it had before, decide steps, your picks and what you ruled out stay as they are; **Stop** stops it between steps. Then sua says in the notebook's conversation what's new since the last run, the band's lines ("1 new fact: Revenue"), or "Nothing new since Oct 26", with a line per step. Asking sua "rerun the briefing", "update it" or "check what you found since last time" gives one **Update it** card that does the same. Facts learned before this was kept have no first time, so the first rerun shows only what it added or changed.

**The header shows the notebook's picture** (a listing photo, an example photo or an illustration of the lead option), the same one its card and conversation show. A notebook with no picture yet shows the notebook icon.

**The sua panel follows you to a notebook.** Open a notebook with the panel open (docked or wide) and the panel switches to that notebook's conversation. A closed or minimised panel stays as it was.

- **The cover** shows the title, status, what it's for, the parameters, and the cadence. The pipeline is drawn as connected agents, each with its last run (ran, failed, not run yet, not installed). Without widgets, a ring shows how many criteria are met (click a criterion to tick it); with widgets the header is compact (see [Steps](#steps-the-work-in-order)).
- **Its sections** are drawn from the notebook's own surface (`notebook:<id>`; see [surfaces](surfaces.md)):
  - **Options**;
  - **Notes and decisions**, with decisions first;
  - **Evidence**.
- **+ Add entry** (in the header, beside **Decide…**) adds a note, an option, evidence, or a decision.
- **Edit** (in the header) opens the notebook's Edit page. You change the notebook by saying what to change, editing it as a document, or picking how it looks, and see it before anything is saved:
  - **Talk** (the first tab): the notebook in a few lines (what it's for, limits, done-whens, what it notes, its steps, how it looks), then say what to change, the way you'd ask a person ("add a step to learn about her company", "put who she is at the top", "stop noting the price"). Four starters under the box begin a sentence for you (**Add a step to…**, **Make the page lead with…**, **Also note each one's…**, **It's done when…**). Pressing one fills the box and shows what can finish it for this notebook: for **Make the page lead with…**, only the parts this notebook has something to show for (the TL;DR picture, the best option, the top three side by side, a chart by its price, the full list, how far along it is; the answer, the talking points or who they are when it has those), each said as what you'd see; for a step, the kinds it doesn't have yet; for facts, common ones it doesn't note; for done-whens, ones it doesn't already have. Pressing an option fills in the whole sentence, to send or change; or finish it your own way. sua changes the setup (the drafter that drafts new notebooks); when what you said is about the page, or the notebook's own page no longer fits what it does, the page agent changes the page too, starting from the one it has. sua answers with what it changed, one line each.
  - **Prompt** (the second tab): the whole notebook as a markdown document: `# Title`, what it's for, then **Limits**, **Done when** (`- [x]` for met), **Facts each option notes** (`- Price: money, price, lower is better`), **Checks**, **Steps** (`1. Find 8 wagons (find 8; with an-agent)`, `(profile; about Dana Reyes)`, `(source; facts revenue, employees; top 5)`), **Stages** (`Found → Checked`), **Agents and schedule** and **How it looks** (a ready-made look by name; a document with the older **Page** heading still works). **Show in the preview** takes it as your change and opens the preview; a section you leave out stays as it was. On **Talk**, a request with nothing more said ("do it better", "improve it", "redo it", "redraw it", "clean it up") does both in one proposal: it enhances the whole notebook, as below, and sua draws its page again to fit what it's for. A request that says what to change ("make it better for the launch") is taken as it is. **✦ Enhance this prompt** has sua make it a sharper prompt for its goal, starting from what's in the box (your edits included). It makes what it's for one specific sentence, the limits concrete and checkable, and the done-whens 2 to 4 outcomes you can tick off. It also checks that the facts have the right types and roles, that the checks are things to confirm with a source, and that the steps fit the goal: decide for a choice, write (answer) for a question, write (plan) for a plan, a schedule for a watch. It never adds goals or facts about the world. It comes back as a change in the preview with a line on what it made sharper; nothing is saved until you save. **Edit field by field** (folded under it) is the setup form, which saves straight away.
  - **Preview** (beside the tabs; **Preview changes** once there are some) opens the notebook's page as your changes would draw it, header and all, over the editor. It opens by itself once when sua finishes a change or you show the prompt in it, says "as it is now" or "with your changes, not saved", and has **Save changes** in its bar. **Close**, Escape or a click outside it goes back to editing.
  - **Save changes** (in the bar that lists them) makes them the notebook: a step you kept keeps how far it got (matched by its title, else its kind and place), the step that's running can't be removed, met done-whens stay met, a fact you kept keeps what options have for it, and a page you changed is yours (the notebook won't pick another). **Discard** drops them. Unsaved changes wait for you (two weeks) and aren't listed with new notebooks' drafts.
  - **How it looks** (the third tab, beside Talk and Prompt) shows each look as a small picture of its page, drawn from the page itself (its rows and widths, a portrait, numbered points, quotes, a map, a grid of options), with a line on what it's for, the way Settings → Appearance shows brands: the look made for this notebook (when it has one), **Shortlist** (where it stands and the counts, beside done-when and the one number that matters: the best by the deciding field and how many have one; the map, or bars by that field when there's no map, beside the funnel; the shortlist; the top three head to head; then the checks and the history), **Meeting briefing**, **Company briefing** (down the left, who the company is, then what the research found and how sure and what it rests on, beside its facts; then its competitors and the sources), **Answer** (the answer beside done-when, then the parts it was asked for full width as the page's hero, a rubric drawn as ruled rows, then what it rests on and the evidence), **Runbook** (laid out like a recipe, for a primer or how-to: the answer beside **At a glance**, then **Before you start**, the steps as cards, **If something goes wrong**, and why it's done this way, with the research folded; see **A runbook** under Writing the answer), **Plan** (the plan beside done-when, then the days full width as the hero, the plan's other parts, then what it draws on), **Watch** (what changed beside the lowest now), and **Let sua pick** (the page agent reads what it's for and draws one). The one it has says **Now**; one you picked says **In your changes**. The Answer and Plan cards say that sua composes the page around the answer or plan once it's written; a picked ready-made page keeps that (only a page you asked sua to change is left as you asked). Picking one puts it in your changes and opens the preview; Save or Discard as with any change. **Undo the last saved change to how it looks** goes back one saved look.
  - **Tags** and **Manage** sit in a column at the right of every tab (under the editing on a narrow screen), so they're in reach without scrolling past the editor. **Manage** lists its actions, each a button with a line on what it does: **Stop** (or **Reopen**), **Save as a template…**, **Clear and run again…** (a fresh copy with the same setup and none of the content; this one archived), **Archive** (or **Restore**) and **Delete…**, which asks first.
- **The schedule runs the pipeline.** A notebook with a schedule ("every morning") runs its searches when it's due, the same as pressing Run. The header says when it runs next. Each due time runs once. After the dashboard has been off, it catches up with one run, not one per missed time. A new or changed schedule waits for its next time. A schedule needs at least one search to run; without one the header says so. Scheduled runs are marked **on schedule** in **How it was made**. Schedules run while the dashboard is running (always, under `sua daemon`). See [ADR-0050](adr/0050-notebook-schedules-run-in-the-dashboard.md). Editing the criteria keeps the ticks on the ones you didn't change.
- **Decide…** lists the options still in the running, best first, with their fit, price or measure and how many checks they pass. Tick the ones you chose (one, with a radio button, when the decide step wants one), say why if you like, and **Choose these N and close**. The picks are marked chosen, the decision ("Chose Acme and Hooli. Closest in size") is kept as an entry, the decide step is done, and the notebook closes. **Pick the top N** ticks the best N for you. When sua has recommended some in your conversation, they carry a **sua** badge and **Tick sua's picks (N)** ticks exactly those (its latest recommendation replaces the one before). Each row shows the option's picture when it has one. Chosen options carry a **✓ chosen** ribbon on their shortlist card (a chip in the table view and on the option's page). Once you've decided (closed it), the shortlist shows just the chosen ones, first (untick **Only chosen** to see the rest; that's kept per notebook in your browser), **Where it stands** says what you decided, and the funnel's **Chosen** counts every pick. With nothing in the running, you just say what you decided. **Save picks, keep it open** marks the ticked ones chosen without closing: for a notebook you keep shopping from ("I bought this one"). You can also pick one at a time: **Pick this one** on an option's page and **Pick** on its shortlist card (click **✓ Picked** or **Unpick** to take it back). A decide step is done once it has as many picks as it wants, and open again if you take one back. A decide step's card has its own **Pick N… →** button, which opens Decide…. **Reopen** any time (your picks stay ticked); **Stop** pauses a notebook without deciding.

### Changing its picture

Ask in the notebook's conversation ("give me a different photo", "use this picture"). The photo at the top of a notebook's page comes from its sources' own photos; sua finds another itself, an openly licensed one with its page and credit, and shows it in the conversation. You don't need to know what was found or send a link. A **Use this picture** card follows, previewing it. Approving it fetches the picture (a JPEG, PNG, GIF or WebP, through the same guarded fetch as everything else) and keeps a copy in the notebook, so the page never loads it from that site. It then leads the page, credited and linked to where it's from. A file or article page works in place of the image itself: its preview picture is used. Ask to go back to its sources' photos any time.

### Pictures an agent made

When an agent in a conversation makes a picture (Artboard illustrator's illustrated steps, Graphics creator's card, a chart), the finished run shows it in the conversation; click it to open it full size.

- **A conversation about one answer** (it links to it, or the answer was asked from it): the picture goes into that answer by itself, and the conversation says so ("Added … to …"). Under the picture: **In [answer] · Remove**.
- **About none, or several:** under the picture, **Add to [the answer it's most likely for]**, and the others behind **Another answer**. A picture goes into an answer once; pressing Add again does nothing.

In the answer it's kept as a note (what it is, who made it), with the image. The answer's page shows it under **Pictures**, at the column's width, with its title, a link to the run that made it and a **Remove** button that takes it out of the answer, whatever layout the page has; its brief has a **Pictures** section too, and a downloaded brief or PDF carries the picture inside it. Only PNG, JPEG, GIF and WebP pictures up to 10 MB are kept.

If the agent saved its picture somewhere sua can't read (a tool server in Docker keeps what it saves inside its container unless it's in a folder it shares; see [MCP](mcp.md#where-a-docker-server-saves-files)), the conversation says so and gives the path it reported, instead of showing a broken image.

To have one **drawn** (pictures, not text in boxes), ask for an illustration, illustrated steps, a scene, a journey, a cutaway, a before-and-after or a comparison: sua uses [Artboard illustrator](../agents/examples/artboard-illustrator.yaml). It sketches the layout first as a wireframe (regions sized by importance along a reading path, not a grid of equal cards) and picks the form that fits what you asked (numbered steps only when order matters; one scene, a path through places, an object opened up, two states side by side…), or the one you name ("as a map", "before and after"), which always wins. It draws with Claude's Fable model, following the shipped `drawing-artboards` (form, layout, text) and `drawing-scenes` (people, objects, composition) skills and any saved skill that fits (an illustrate-wireframes skill for a wireframe), and [`picture-from-svg`](tools/picture-from-svg.md) turns the drawing into the picture. Before it replies, it draws a draft once, looks at the picture and the tool's notes (labels too small or far from what they name, text over a drawing, numbers where they don't belong), and fixes what's wrong, so a picture takes about two to seven minutes. Graphics creator fills the graphics server's templates (a title card, numbered text boxes) and can't draw.

**Site reader.** [Site reader](../agents/examples/site-reader.yaml) reads a web page as a first-time visitor does and says how it reads. Its read is evidence, not conclusions: a **site review** (the answer to "does my site read well?") files it and draws its verdict and changes from it.

- **What it looks at:** the page scrolled through, with its folded sections opened, its outline and all its words, plus its first screen on a phone. Fable then looks at the page itself, with the full text beside it.
- **The rest of the site, one click away:** it also reads up to five pages the page links to on the same site, one level deep, as text only: pricing, customers, how it works, about, questions ([ADR-0109](adr/0109-site-read-linked-pages.md)).
  - These pages only answer "is it anywhere on the site?". Proof and a buyer's question may be answered there, and code says which page.
  - Pricing or social proof on a linked page is shown as *one click away*, not missing.
  - The read itself (the first screen, the observations, what works, the call to action) is still of the page you named only.
- **What it writes:**
  - who the page is for and what it must get a visitor to do, marked *given* or *assumed*;
  - the five-second read on a desktop and a phone, including what a stranger would repeat back;
  - what works;
  - up to ten observations, each quoting the page, with its section and screen, the job that part is doing, a verdict, why, and whether it's an *observation* or an *opinion*;
  - the call to action (how many actions compete with it, what happens after the click, and whether the ask fits);
  - the claims and their proof;
  - the three objections a buyer would have, and whether the page answers them;
  - terms a stranger won't know;
  - whether there's pricing and social proof;
  - what it couldn't see.
- **Quotes are checked in code:** every quote must be on the page word for word, with curly quotes, dashes, spacing and capitals aside. A quote that isn't is dropped, and the read says how many were checked and dropped.
- **Cost:** on agentvision.app, a read took about two minutes and cost $0.79, with 29 quotes checked and none dropped.

**The read step.** A notebook runs the site reader with a **read** step ("Read the page", with the page in its `page`). With no `page`, it reads the page the question named, else the first address in what the notebook is for. With none of those, it stops and says to name one.

- **What its owner said:** three things you gave the notebook are passed to the read, by these labels: *who the page is for*, *what the page must get a visitor to do* and *where its visitors come from*. Left out, the read works out the first two from the page and says they're assumed.
- **What it keeps:**
  - the read on the notebook (`siteRead`), with when it was read and how many quotes were checked and dropped;
  - each note as evidence of the page: what works, then each observation, in the page's own words, with its section, screen, verdict and why, and "(an opinion)" when it is one.
- **Its goal:** the page read, with at least one note that quotes it ("page read"). A read with no notes left after the quote check isn't kept, and the step says why.
- **Reading it again:** once it's done, its card has **Read again →**. **Update all** runs it again, and so does adding or changing what its owner said. A new read replaces the last one, and its evidence too, so a page never has two reads.
- **Who does it:** sua's site reader (`site-reader`). It's about a page, not options, so it isn't part of the options funnel.

**The site review.** Ask how a page reads and name it ("Does my site read well? https://…", "review my homepage", "is our messaging clear?"), and the answer is a site review ([ADR-0107](adr/0107-site-review.md)).

- **How it's planned:** a read step first, then the written answer. The answer asks three optional questions, each a line to answer: *who the page is for*, *what the page must get a visitor to do* and *where its visitors come from*. Nothing waits for them. Answer one later, and its **Update** reads the page again and rewrites the review.
- **What the answer says:** the verdict itself (what a stranger takes from the first five seconds against what the page means to say, and the biggest fix), with up to three changes, most impact first.
- **What code checks in each change:**
  - its "before" must be one of the read's quotes, which were found on the page word for word, so it is shown as what your page says, with where it sits. A change quoting anything else is left out, and the review says how many were;
  - a number, name or promise in its "after" that the page and you never said is marked *Needs proof*;
  - a qualifier the "before" had and the "after" dropped ("2.x", "beta", "in the works") is named;
  - a change that only holds for an assumed buyer says so.
- **Its parts, always in this order:** who it's for, the top changes, the first five seconds (desktop and phone), what works, the call to action, claims and their proof (and whether there's pricing and social proof), what a buyer would ask, words a stranger won't know, what the read couldn't see (in full, with when it was read and how many quotes were checked and dropped), then every other note. A part with nothing in it is left out. sua lays these out from the read, not the writer.
- **Confidence:** capped at medium while who the page is for is assumed. The read's own notes on the page don't count as relying on one publisher.

**Questions about what your page should say.** Ask what a page should say and name it ("What 'why' and 'why now' should lead a rebrand of https://…?", "what should our homepage lead with?"), and sua reads the page first and keeps its research ([ADR-0108](adr/0108-page-questions-read-the-page.md)). The answer has both halves:

1. the line to lead with and why;
2. the case for it, with sources;
3. the changes that move the page toward it, checked as in a site review;
4. who it's for, then the rest of the read.

An answer written before it read its page shows **Read <host> too**. That adds the read, writes the answer again with both halves, and keeps the research without running it again.

**The answer poster.** [Answer poster](../agents/examples/answer-poster.yaml) draws an answer's TL;DR as one picture to share: the answer's point first and biggest, the numbers or quoted lines behind it, and the page the question named, screenshotted and marked where the answer speaks to it ("Their page leads on parallel agents · 84% of Claude Code users peak at 1–2 at once (Jellyfish)"). It's drawn from the written answer only, with no new research:

1. **A look at the page.** [web-screenshot](tools/web-screenshot.md) takes its first screen and the words that show on it, since a mark can only go where something is visible.
2. **What goes on it.** A model picks the lead, at most two blocks of numbers, an earlier idea the answer replaced, and up to three places on the page to mark.
3. **Code checks the pick before anything is drawn.** Every number has to be the answer's, every phrase to mark has to be word for word in what shows on the first screen, and there must be at least two numbers. The footer's sources are worked out from what's on it. Otherwise there's no poster, and the reason is given. The model also says "no poster" when the answer has no clear point or its confidence is low.
4. **The screenshot.** [web-screenshot](tools/web-screenshot.md#finding-phrases-on-the-picture) takes the page's first screen and says where each phrase sits on it.
5. **The drawing.** Fable draws it in the `annotated-page` form, with the screenshot in the drawing ([pictures from the same run](tools/picture-from-svg.md#pictures-from-the-same-run)), washed back so the point leads. A ring goes only where a phrase was found, and every note sits on a solid callout with its source. It looks at a draft once and fixes it.
6. **Code checks the drawing.** Numbers on it must be the answer's, quotes must be the page's or the answer's, and the screenshot must be in it. One fix is tried when something's wrong; then it's kept, or there's no poster.

It takes about the time and cost of an artboard: on the AgentVision answer, about four minutes and $1.64. You start it from an answer's TL;DR page, with **Illustrated poster** (see [The TL;DR picture](#the-tldr-picture)).

**Every kind of notebook can have one.** A notebook with no written answer gets its poster from what it holds, in its own words and numbers, so the same checks apply:

- **A shortlist** (one that ends in Decide, with nothing written): how many options are in the running, then up to five of them, each with its first few facts. It is drawn as unsure, since nothing is chosen yet.
- **A decision:** what was chosen and why, then the options it was chosen from.
- **A plan:** its summary, then its items in order.
- **A meeting's talking points:** the points, and the questions to ask.
- **A person or company looked up:** the summary and key facts.

A notebook with nothing in it yet has no poster, and the TL;DR page doesn't offer one.

**What it shows when no page was named.** A screenshot only when the question named a page. With none, it shows what the answer is about, with its parts ringed (for "is a hot dog a sandwich?", the split roll and the filling):

- **A free photo of it,** from [free-photo](tools/free-photo.md), with the photographer's credit under it. The check makes sure the credit is on the poster word for word.
- **A drawing of it,** by Fable, when no free photo fits, or when the answer isn't about a thing a photo can show.

The TL;DR page says which of these the poster will use.

**Answers without numbers.** An answer that rests on what sources say, like a definition or a ruling, can show two or three of the lines it quotes instead of numbers. Code checks that each line is the answer's own words.

**A site review's poster.** For a site review ([ADR-0107](adr/0107-site-review.md)), code sets what the poster leads with, not the model:

- **The lead** is "Say instead" and one of the review's changes, its "after" word for word: the first that needs no proof. An "after" of two lines leads with the first, and the second goes under it. When every change needs proof, it's the first, with a "Needs proof:" line under it.
- **The line it replaces** sits under the lead, as "Your page says", in quotes.
- **The marks** are the lines the review changes, each ringed on the screenshot and numbered 1–3. A line not on the first screen isn't ringed. When none of them shows there, there's no poster, and the reason is given.
- **The notes** are the model's, one per change, else the first sentence of that change's why.

The poster needs no numbers, and the page it screenshots is the one the read read.

**Asking for it in words.** Typing "make it a poster", "annotated" or "mark up the page" into **Redraw it** makes the poster, or says why it can't.

The photo of who a notebook is **about** (a person's photo on a person or meeting briefing, their company's logo) is part of what sua learned about them, so it's a correction: give a link, or ask for a new one and sua finds one that is clearly them, shows it, and offers the change.

## Option facts

Options record their facts as data, not only as text, so they can be compared, sorted and charted.

**Numbers are checked against what the search said.** When the keeper files what a search found, every number it gives (a price, miles, a width, a count) must appear in that run's output. It's matched the ways people write it: "$4,023", "4.9k", "157k mi", "1.2M", "18 million", "125–175k", "two hooks", within 1% for rounding. A number the output never states is left out rather than guessed. The run's note on the notebook says so ("1 number not in its output left out"), and a later search that states it fills it in. Facts setup gives an option must appear in that option's own text, or in the output. An agent that files its own `<notebook>` block from code isn't second-guessed.

**A long result is read in parts, not cut off.** The keeper reads about 12,000 characters at a time. A longer output (research over eight options, with sources and quotes for each) is split where its items end and read a part at a time, up to six parts, so the eighth option gets its fact as well as the first. If a part can't be read, the others are still filed and the pass says so. In a notebook's conversation, sua is told what a run filed ("0 new, 8 updated"), so it reports what was found; it doesn't offer to copy the results in a second time.

- **Each notebook has fields:** what every option records, e.g. price, miles, year, location and listing for a car; rent, sq ft and neighborhood for a flat.
- **sua sets them up for you,** along with the stages: in the background when you start a notebook (from its goal), when a notebook has options but no fields (the first time you open it, or right after sua files an option from your conversation), or the first time a search finds options. Setup gives options already in the notebook their facts, read from their text. While it runs, the page says "sua is setting up what to track…" and redraws when it's done; it's tried once per notebook. Each field has a type (money, number, text, link, image, date) and, optionally, a role. The roles are what let one widget work for any notebook:
  - `price`: what it costs;
  - `measure`: the main number to compare;
  - `place`;
  - `link`: the listing;
  - `image`;
  - `when`;
  - `org`: the company or seller, to group by;
  - `quote`: what someone said, or what suggests it (a briefing's evidence);
  - `ask`: a question to raise about it.
- **Money and number fields say which way is better.** A price is better lower, a salary or a rating higher. Ranking and charts use it, and a `price` field is better lower unless the notebook says otherwise.
- **Ranges:** a money or number field can take a span ("$150k–$180k", shown as $150,000–$180,000). Sorting and charts use its midpoint.
- **Any kind of search fits.** For a car: price, miles, year, location, listing. For a job: salary (a range, better higher), company (`org`), commute, posted date, posting. For a product: price, rating (better higher), store (`org`), photo.
- **Options kept before the notebook had fields** get filled in from their text when the fields are set. Only unambiguous facts are read: a dollar amount, a number with the measure's unit, a leading year, a web address.
- **The same option is one entry.** Each option has a fingerprint: a VIN or listing id when the agent gives one, else its listing's address. When a later run finds it again, its facts are refreshed and the card says "seen again". It isn't added a second time.
  - **Companies match by name.** In a notebook whose options are organizations (each option's title begins with its company, as in "Motive: planning and forecasting"), a run that names a company the notebook already has, as "Motive" with its employees and founding year, fills in that option's facts instead of adding it again. This holds even with no website to go by, and even when the run repeats the option's exact title. It applies only when the company names exactly one option. Notebooks of listings or jobs never match this way, since two "2008 Subaru Forester" listings or two Stripe postings are different options.
- **On the page**, an option shows its facts as chips (the price highlighted) and its listing as a link.
- **Price history:** each time a search finds an option, what it said is kept. A card shows how the price moved since it was first seen ("↓ $123 since Oct 5"): green when it moved the way that's better (lower for a price, higher for a salary), amber otherwise.
- **Photos:** a notebook keeps a copy of each option's photo, so a card shows the actual car (or flat, or product), even after the listing is gone. After each search, when you open the notebook, and when you press **Get photos** on the Options heading, sua tries options that don't have a listing photo yet (an example photo or an illustration doesn't count; a real photo replaces it):
  - the option's image field (role `image`), when the search gave a photo address;
  - otherwise its listing page's own preview photo. The listing is the option's link field, or when the notebook has none, the first of its facts holding a web address (an "Availability" field with a product page counts; it also gives the option its **Listing ↗** button). The photo is used only when the address is one listing (it carries an id, not a page of results) and the page's title names the option (its year and model). A results page shows a generic picture, which would be the wrong car.

  Every photo is fetched with the same guards as web pages (no private or local addresses, every redirect checked) and must be a real JPEG, PNG, GIF or WebP of at most 3 MB; never SVG. The copy is kept in sua's database and served from your dashboard, so the page never loads from the seller's site. The browser checks back each time it shows one (a quick "not modified" when it hasn't changed), so a picture that changes, a drawing replaced by a logo or a better photo, shows at once. An address that didn't give a photo isn't tried again, and an option keeps its example photo or illustration when it doesn't. Images are requested as WebP, PNG, JPEG or GIF, so image servers that would otherwise send AVIF (which isn't kept) send one of those. Some sites block automated requests (AutoTrader serves a "page unavailable" page), and results-page links give no photo, so the most reliable source is a search agent that returns each listing's own link and photo address.
- **Representative pictures:** an option still without a photo (the listing gave none, or blocked the request) gets a **representative** one: sua's `notebook-picture` agent searches for a picture of what it is (a Wikimedia photo of that model and generation, the product's image, the company's logo), fetched with the same guards as listing photos (one at a time, retrying a busy host; large Wikimedia originals as 500px thumbnails). When none can be found or fetched, sua shows its own **illustration** of what the option is (a car, a bike, a guitar, a laptop, a home, a company's monogram for a job), tinted per option and labelled with its name, and tries for a real photo again a day later. Cards label them **example photo** or **illustration**, so they're never mistaken for the real one. This runs after each search, from **Get photos**, and when you open a notebook or the Notebooks page; ruled-out options are skipped.
- **Company logos:** in a notebook of jobs or companies (one with a company field, about jobs, roles, accounts, vendors or leads), an option's picture is its company's **logo**, taken from the company's own website: its app icon (`apple-touch-icon`), else an icon it lists at 96px or larger, else a 128px favicon from Google's favicon service. One smaller than 48px (a plain favicon) isn't kept. The website comes from the option's facts (a website field, or its link when that's the company's own site, a careers subdomain included), never from a job board, applicant tracking system, recruiter or LinkedIn page; otherwise `notebook-picture` names it. A logo the agent finds itself counts as one too, and example photos it had described as a logo become logos. A logo shows whole on a white tile, in both themes, with no label, sized by its shape so it reads: a wordmark (1.6 times as wide as it is tall, or more) fills the frame's width, and the notebook's header gives it a wider tile; a square app icon sits at about half a large frame's height, with a margin in a small one. Options that don't name their company keep their monogram illustration.
- **Pictures show whole.** Everywhere a picture appears (shortlist cards and table, the option's page, the notebook's header, the Notebooks page, Home's shelf, the conversation's card), it's scaled to fit its frame, never cropped. A tall photo (a guitar) sits in the middle of a wide frame, and every card in a row keeps the same frame size however tall its photo is. A frame holding a photo is the card's own surface, so a product shot on white blends in; illustrations keep their tinted frame. On the Notebooks page, a soft, blurred copy of the cover photo fills the rest of its frame, so a wide frame has no white bands beside a photo. The same goes for pictures in messages, run output and Pulse tiles: they scale down to fit their column.
- **Not seen lately:** each search is recorded, along with how many options it found. When the last 2 searches by the agent that found an option found other options but not this one, its card says "not in the last 2 searches". It may be sold, filled or taken down. A search that found nothing doesn't count, since web search results vary from run to run. Being found again clears it.
- **For widgets:** `GET /notebooks/<id>/data.json` returns the notebook as data, the same shape for every notebook:
  - `limits`, `criteria`, `progress` and `fields`;
  - `options`, each with its facts by key, `priceHistory` and `priceChange`, `missedSearches` and `notSeenLately`, plus `price`, `measure`, `place`, `org` and `link` picked out by role, `image` (the kept photo's address on your dashboard) and `imageSource` (where it came from) (a range's midpoint for `price` and `measure`), and `firstSeenAt` / `lastSeenAt`;
  - `notes`, `evidence`, `decisions` and `history`.

## Widgets

Once a notebook has fields and options, its page is drawn as A2UI widgets (see [A2UI views](a2ui-views.md)), the same for a car, a job or a product:

- **Where it stands:** a short paragraph (how many are in the running; how many still need their checks and how many lack their own page; the best lead and the next best; the furthest stage; and the steps left) with **Next:**, e.g. "check still listed and clean title on the top two before you contact anyone". Beside it, **Done when** shows a progress ring and the steps, with the current one highlighted.
- **Stats:** in the running, best price (or pay), furthest along, ruled out.
- **Where they sit:** price against the main measure (miles, sq ft, commute). Your limits are shaded, the best lead in the running is highlighted, and ruled-out options are hollow. Hover or tap a dot for its name, price and measure in full, and where it stands. Click a dot to open [its page](#an-options-page); on a phone, tap it, then **Open →**. **How far they got** shows the funnel per stage, with ruled-out counts (hover for why).
- **Shortlist:** cards (photo or "No photo yet", rank, a short name, price, facts, stage, price move) or a table. Options that share a short name (the same job title at several companies) carry whose they are in front, "Acme · Staff Software Engineer", here and in every chart, checklist and the TL;DR picture. A card's or row's name opens the option's page. **Filters** above the cards narrow the list. Each shows as a row of chips, and each chip says how many options picking it would show:
  - **Last run:** **New** (first found by the last run that found options), **Seen again** (already here, and that run found it again), or **Earlier**. A step or pipeline run of several agents counts as one run, and a later search that found nothing doesn't replace it. New cards carry a **new** tag. After a re-run, the header says "**3 new in the last run →**", which opens the shortlist showing only those. The address `?added=new` does the same. This filter doesn't show after the first run, when every option is new;
  - **Listing:** current, or not seen lately;
  - **Stage**;
  - each text fact the options differ on (seller, make/model, location…), when at least two options share a value and the values are short. A fact where every option has its own value (a company name) or that's a sentence about each option isn't a filter: a chip would pick out one option.

  Filters combine. Ranks and the best stay those of the whole shortlist. **Clear filters** resets them, and your choice is remembered in this browser for that notebook. Ruled-out options are **hidden by default**; **Show ruled out (N)** brings them back, and your choice is remembered in this browser. Each card has **Listing ↗**, **<next stage> →** and **Rule out…**, whose first choice is **No longer available** (sold, filled, out of stock), followed by quick reasons or your own words. "Not seen lately" cards also offer **Mark gone**.
- **Short labels for long facts.** When a fact is a sentence per option ("Office-of-CFO suite: close, consolidation, compliance, disclosure"), sua's `notebook-facets` agent groups its values into a few short labels ("Office of the CFO", "Finance-led FP&A", "Connected planning"), and the shortlist filters by those. It runs in the background when you open the notebook and some value has no label yet; new values reuse the labels already there. A value not labelled yet has no chip until it is, and a failed try waits a day. The labels are kept with the notebook.
- **Before you decide** (a third of the row): a checklist for the top two (the notebook's checks, e.g. Still listed, Clean title). Tick boxes right there.
- **How we got here** (two thirds of its row): a timeline, newest first. **Each search** shows which agent ran, when, its run (linked), and how many options it returned, plus which sites it reached when known; searches from before that was recorded are rebuilt from the options each run added, and **failed runs** of the agents that feed the notebook show too (they leave nothing else behind): runs made for this notebook (its pipeline, its steps, its conversation), and any run of an agent only this notebook uses. A shared agent's failures for another notebook stay off this one's timeline. Notes, decisions and rulings, and moves are there as well. The same event again in a row (the same agent's "Search returned no options", say) folds into one row with **×N** and its time range; **show N** lists each, with its run. Filter chips (**All**, **Searches**, **Notes**, **Decisions and rulings**, **Moves**, each with a count) and a **search box** (title, note, agent, every word) narrow it, with "N of M"; **Show N more** goes past the first 8 rows.
- **Search log** (it was called *Where sua looked*): the latest search's sites: how many it found on each, and which were blocked or skipped. This is what sua searched, not its sources.
- **Where its sources are from:** every page has it once the notebook has learned from a page, whatever kind of page it is, including one sua drew. It lists each publisher of the pages it learned from (whose own pages they are, or from outside; what kind of source; how many pages), each linked to its pages, with what to weigh about them. It sits just before the search log. A line over it says how many pages from how many publishers, and how many of their quotes were found on their page ("15 pages from 10 publishers · 9 quotes found on their pages").
- **Tap a source to check it.** Wherever an answer cites a page (its findings, its details, the list of sources), the page's name opens a small card in place: who publishes it and what kind of source it is, the quote sua filed it with, whether that quote was found on the page (or the page couldn't be read, or it hasn't been checked yet), and **Open** to go to the page. A finding's **Verified** / **Supported** / **Unverified** tag opens the same way to say what it means. This works on a phone, where hovering doesn't. **Limits:** your limits, with ones that disagree (two different budgets, two mileage ranges) flagged.

A notebook without fields shows cards instead. The widgets bind to the notebook's data (`/notebook/...`, the same as `data.json`).

**Layouts.** The page above is the **Shortlist** layout, for choosing among many options. A layout is an [A2UI](a2ui-views.md) document kept with the notebook: any of the catalog's components (callouts, key/value lists, tables, the shortlist, the timeline…), bound to the notebook's data (`/notebook/...`). So a notebook's page can be drawn to fit what it's for. Two notebook extensions make one document fit many notebooks:
- `"when": "map"` on a component draws it only when the notebook has it. The flags are `map` (a price and a measure), `funnel` (2+ steps or stages), `steps`, `options` and `decided`, and `"!decided"` negates one. A part left out leaves its row, and the row's other parts share the space.
- `{"path": "/notebook/layout/sort"}` as a value fills in a setting from the notebook. The settings are the map's labels, formats and note, and the shortlist's sort, filters, CSV link, stage chips and chosen-first.

**Pages read like a magazine, not a grid.** A drawn page's parts take a treatment instead of all being framed boxes: a **lede** opens it (no frame, a teal eyebrow), a **feature** carries the main story (a rule above its title), **asides** hold facts and context beside it (a hairline on the left), a **band** is a full-width strip, and **plain** (a frame) is kept for tools. The briefing parts have expressive versions: a person as a **cover** (a large portrait or initials, their name in display type, a pull quote of the first thing they said), the agenda with large **numerals**, facts **ruled** line by line, and quotes **led** by one set large. The ready-made shortlist and watch say their numbers with a **Lead** (the best by the deciding field: the score, else the price, else the first money or number field) and the shortlist weighs its top three head to head in a **Compare**, with **Bars** by that field standing in for the map when there's no price and measure to map. Rows are full width or 2:1, 1:2, 3:2, 2:3, 1:1 or 1:1:1, never the same shape twice in a row; a page has one lede, at most 3 framed parts, and long lists only in a feature or a fold. When the notebook draws its own page and it reads like a grid, it gets one more try with what to change; if that try can't be drawn, the first stands. **Meeting briefing** is a ready-made page in this style (the cover beside what's known about the person, the agenda beside their company and its facts, then what they said, the research folded), and a notebook that prepares you to meet someone starts from it. See DESIGN.md, "Notebook pages".

**The header is part of the page.** A page can begin with a `NotebookHeader`, which shapes the header above it: a subtitle ("Meeting briefing"), no cover when the lead option's picture isn't what the notebook is about, what it's for shown or not, and a small part drawn on its right (a short agenda, a few stats). The header's buttons, steps and "Your step" work as always. A page without one has the usual header. See [ADR-0059](adr/0059-notebook-header-in-layout.md).

**No part runs on.** Lists on a drawn page show a few rows, then "Show N more": what they said (QuoteList) 4, at most 6; the agenda's questions 3, at most 5; the timeline 6, at most 8; a table 8, at most 12. Pages are drawn to open with a row of short parts side by side, with long lists lower or folded.

**Learning about who it's about.** A notebook that prepares you to meet someone can start with a **profile** step ("Learn about Dana Reyes", its `subject`). sua's researcher (`research-one`) looks the person up: their role, company, where they're based, background, what they're known for, their site and LinkedIn, the other companies they lead, founded or work with (each with their role, its site and the page that says so), and a photo. The company you settled as theirs (when sources disagreed) stays their company on a later look; a different one the research names, and their company before when it changes, are kept as other companies. Up to 12 other companies are kept; a later look adds the ones it names and keeps the earlier ones. Each other company not looked at yet gets a quick look of its own (one `research-one` run each, at most 5, three at a time): what it does, its site, industry and stage or size, with the page they came from. The meeting briefing lists them under **Also runs** (`/notebook/affiliations`, a Table; `"when": "affiliations"`), including one a settled conflict set aside, and sua's writer reads them. If it finds their company, it looks that up too: what it does, website, industry, business model, its competitors, size, revenue, stage, founding year, headquarters, recent news. That look is quick, so some of these are often not found. When the find step ends, sua looks once more for the ones still missing (one `research-one` run, with the pages just found to open first); what it finds is kept with its page and a quote like any fact, and where the person lives is never taken for where the company is based. It asks for each missing fact once per set of found pages, and not at all once the question's budget is spent. Its competitors (up to 5 a page names as competitors or alternatives) are kept as their own list, each with its site, a line on how it competes and the page that names it; the meeting briefing shows them under **Their competitors** (`/notebook/competitors`, a Table; `"when": "competitors"`), and a later look that names some replaces the list. A company alone is looked up as a company, thoroughly (up to 6 pages; their company in a meeting gets a quick look, up to 3). The researcher is told the links you gave the notebook first (in what it's for, what you asked, or the meeting's notes), then what it's for and the meeting's goal and notes, so it can tell which person of a shared name it is. A LinkedIn profile you gave (`linkedin.com/in/…`) is kept as their LinkedIn, over any it found: LinkedIn can't be read, so research would otherwise list it as not found. Each fact is kept with the page it came from; what wasn't found is listed. sua keeps a copy of their photo only when it can show it's them: the page it's on must be about them (its title names them, and its address or kind says it's their page: an author, speaker, guest, team or about page, or their own site), and the picture must be theirs on that page (captioned with their name, or the page's own picture); logos, icons and banners never count, nor a page about two people, and it never reads LinkedIn. It looks at the research's photo first, then the pages the facts came from. The cover says where the photo came from ("Photo: sellbetter.xyz ↗", with why on hover), and **Not them** removes it and never uses that picture again. It keeps the company's logo from its own site, and the notebook's header shows their photo. Starting the step again always looks again (for a photo, or to learn more), and once it's done its card on the strip has **Look again →**, which learns about them once more without moving the steps (what it learned stays; a fact seen again is updated). The step is met with 4 facts. A later run updates what it finds and keeps the rest. The drafter and sua add a profile step first when a notebook prepares you to meet someone. A page binds them as `/notebook/person`, `/notebook/company` (ProfileCard), `/notebook/facts` and `/notebook/notFound` (FactSheet), and `"when": "about"` draws those parts once something is learned.

**Writing the talking points.** A notebook that prepares you for a meeting ends with a **write** step ("Write the talking points", its `target` how many, 3 to 5) instead of a decide step: you don't pick from what was found; sua's writer (`notebook-writer`) writes the points from it. It reads what the notebook is for, who it's about (the profile step's facts) and the themes still in the running (what they said, its source, the question, whether it was chosen or checked), and writes each point as something to raise ("Ask what she never hands to AI"), why it matters to them, a question, and the themes it rests on, by id. The quotes and sources shown with a point are those themes' own, never the writer's words; an id that isn't one of the notebook's themes is dropped, and a theme ruled out later drops off the point. It also writes more questions to ask and up to 3 things to watch for. The agenda ("What to talk about", `/notebook/talkingPoints`, `/notebook/questions`, `/notebook/watch`) and the brief show them; before the step runs they show the chosen themes (else the first 5) and their questions, as before. The step is met with enough points; once it's done its card on the strip has **Write again →**, which writes them once more from what the notebook has now (they're replaced, your edits too), and **Edit the points →**. **Edit** on the agenda (beside **Copy as text**) opens the same page: reword a point, why it matters and its question, move points up or down, remove some or add your own, and change the questions and what to watch for, a line each. The themes a point rests on stay as they are, so its quotes are still theirs. The briefing and its brief show what you save. **Replace** on a point (it shows when you hover one) strikes it, and sua's writer writes one new point in its place, about something the others don't already cover; the other points stay as they are. A point you strike, or remove on the edit page, isn't written again: **Write again** skips it and anything like it. A point and its why are notes to you about the person; only its question is words to say to them. If the writer's points speak to the person ("you urged…"), they go back to it once to be rewritten. The question reminds the person what they said and where ("In your March post on hiring you argued…") rather than assuming they remember it, and a point isn't spent just confirming their title or company. A briefing page saved before agendas had things to watch for shows them too. The drafter and sua end a meeting notebook with it. A notebook whose steps don't have you pick or narrow (one that ends in a write step) has no **Decide…** in its header: there's nothing to pick from. See [ADR-0061](adr/0061-notebook-write-step.md).

**The meeting.** A meeting notebook (the Meeting briefing page, or a write step that writes talking points) keeps the meeting it prepares for: **when** (a date, or a date and time), **your goal** (what you want out of it) and **notes** (what you already know, who else is coming).

- **Where it comes from:**
  - sua's draft picks it up from what you said, resolving "Thursday at 2" against today, and shows it as **The meeting** on the draft;
  - the notebook's header asks for it when it's missing (**Add the meeting**), and so does sua's first message;
  - you can tell sua in the conversation ("the meeting's Thursday at 2; I want to agree on a pilot");
  - Edit → Prompt has a `## The meeting` section (`- When: 2026-10-29 14:00`, `- Goal: …`, `- Notes: …`).
- **Where it shows:** the header reads "Meeting **Thu, Oct 29, 2:00 PM** · in 3 days · Your goal: …", and the brief shows the same.
- **What it changes:**
  - the find step looks for what bears on your goal;
  - the writer aims the talking points at it: an easy opener first, the last point moving toward what you want, and watch-outs that cut against it;
  - your notes are taken as known, not explained back to you.
- **When the points are old:** once they're 3 or more days old with the meeting still ahead, the header says so, with **Write again →**.

**When what was found disagrees with who they are.** After a find, source or profile step, and before talking points are written, sua's reconciler (`notebook-reconciler`) compares who the notebook is about with what was found. It looks for disagreements about the present: their role, their company, where they're based, what the company does. Each one shows at the top of the notebook until it's settled, with the question (e.g. "Is she at Globex now, or still running Northwind?") and each side with its source and date.
- **Check it:** sua looks it up as of today, with both sides as leads, and keeps the sourced answer.
- **It's …:** keeps the side you know is right.

Until it's settled, the talking points state neither side; the questions to ask start with one that lets them say. See [ADR-0062](adr/0062-who-they-are-now-conflicts.md).

**Writing the answer.** A notebook that asks a question ("What do 10-person sales teams pay for a CRM?", "Is it worth upgrading to …?") ends with a write step that writes the answer: `"shape": "answer"`, written `Write the answer (write; answer)` in the Prompt tab. The drafter lays it out for a goal that's a question or something to find out rather than something to pick. Its find step gathers sources, and it ends with this step instead of decide. Each page it files as evidence counts toward the find step's goal (once per page, however many findings it gave), as options do, so an answer explained from 8 sources reads "8 of 8 found", not 0. sua's writer reads what the notebook asks, the sources and findings still in the running, and the notes its research left. From those it writes:

- **The answer:** one to four sentences, the key part in **bold**.
- **How sure:** high, medium or low ("sure", "fairly sure", "not sure yet"), and why.
- **3 to 6 findings:** each rests on the sources it came from, by id. An id the notebook doesn't have is dropped.
- **What's still open:** up to 5 questions it couldn't settle, or what to check next.
- **The parts it was asked for** (`sections`, up to 5), when the question or its done-whens ask for more than an answer: a **table** for a rubric, framework, scorecard or comparison (2 to 5 columns, up to 12 rows, such as *If… / Then… / Why*); **steps** for a how-to, an SOP, a playbook or a checklist (2 to 10, in order, each with an optional line on how); at most one short **text** explanation; and up to two **diagrams** drawn from the answer's own numbers: a *ladder* of terms on a month axis (a CD ladder, a schedule), a *split* of an amount (it must add up to the amount the notebook names, or it isn't drawn) or a *flow* of a decision's steps in order. sua lays the diagram out and draws it as plain bars and boxes in the page's own colours (never a model's drawing), with a text version for screen readers and the brief. Each step and row cites what it rests on, like a finding, and one that nothing found supports is left out; a source every row of a table cites is said once, under the table. A section that gives one of the done-whens says so (`delivers`), and that done-when ticks itself; one worded as something written ("A rubric written", "Steps to open the accounts included") also ticks itself when the answer has a part of that kind, so in an answer notebook "A decision rubric written" no longer waits for a decision. The Answer page shows them under **The details**, just after the answer (pages saved before get it too), with a small drawing of what the question is about beside the answer (money, a home, a trip, health, tech, learning; drawn in code, like an option's illustration; not on a page that shows who it's about), the brief prints them, and `notebook-read` reads them. A step or row you say is wrong in the notebook's conversation is taken out and not written again.
- **A runbook** (the **Runbook** look, for a primer, a how-to or a lesson someone will follow): the answer says what they'll have at the end and about how long it takes, and its parts, up to 7, are what to have ready, the steps, what to copy, what goes wrong and the guides it rests on. Each step can say **How** (where to click or what to type), **You'll see** (what it looks like when it worked), **If not** (the usual mistake and its fix) and how long it takes. With more than four steps, each step names its **phase** ("Prep", "Make", "Finish"). The writer also gives the runbook as a **lesson**: what you'll be able to do (2–4 goals), what you'll need (one item each), how you know you're done, three key points, what to try next, and a short self-check with answers. They're in plain words with no facts of their own (a fact lives in a step and cites there). A runbook written before this gets what you'll need from its "What to have ready" part; **Write again** adds the rest. A step that is the writer's own advice (how to teach it, what order works) is marked **Advice** and cites nothing; a fact (a menu's name, a setting) must cite a source. **Copy** parts (up to 3: a prompt for Claude, a starter file, a command) keep their line breaks, and the page gives each a **Copy** button; the brief and PDF print them in monospace. The **Runbook** page lays it out like a lesson ([ADR-0097](adr/0097-a-runbook-reads-like-a-lesson.md)). It opens with **What you'll make** (the outcome in a sentence, then "You'll be able to" and its goals) beside **At a glance**. **What you'll need** follows, a box to tick for each item (this browser remembers them). Then **The steps**, grouped by phase ("Prep · steps 1–2") under a bar that stays at the top as you scroll: how many are done, how long the rest takes, and **Step 3 of 6 ▾** to jump to any step. Each step's sources are small numbered marks, and its usual mistake is folded under **Stuck?**. Ticking **Done** moves you on to the next step, which is outlined. **Follow along** opens one step at a time, full screen and in large type: its phase and "Step 3 of 6", how, what you'll see, the part to copy, and Stuck?. **Back**, **Next** and **Done & next** (which ticks it) move you, as do the ← and → keys or a swipe; Esc closes it. Your place is kept in this browser, so reopening picks up at the step you were on, and the screen stays awake while it's open (where the browser allows it). Then **If something goes wrong** and **Finish**: "You're done when…", the key points, what's next, and **Check yourself** (each question's answer folded under it; printed on paper). **How sua knows this**, folded at the end, holds the answer and how sure it is, why it's done this way, what it rests on, where its sources are from, and the evidence. A runbook written before lessons opens with its answer and lists what you'll need from its "What to have ready" part; **Write again** adds the goals and Finish. A notebook that picked the Runbook page gets these changes without picking it again. Earlier, the page laid it out like a recipe. **At a glance** sits beside the answer: how long it takes in all (as the writer says, or the steps' times added up when each is a number), how many steps, who it's for, and what you'll end with. **Before you start** comes next. Then **The steps**: each step is a card with a big number, how, a ✓ for what you'll see, an amber **If not**, and a **Done** box that this browser remembers. The thing to copy sits inside the step that uses it, so "paste the prompt below" has the prompt right there. **If something goes wrong** reads symptom → fix, with the likely cause beneath. Then **Why it's done this way** (the guides and the findings) and where the sources are from; the evidence, research activity and where sua looked are folded at the end. The page places each part by what it's for (what to have ready, the method, what goes wrong, background), not by its title, so a rewrite that renames them keeps the layout; an answer written before that works out each part's role from its kind and title. The brief and PDF print the same order, each step card whole on one page with an empty box to tick. A new notebook that asks to be taught or walked through something ("teach me how to make a PB&J sandwich", "walk me through filing a 1099", "how do I set up a Raspberry Pi", "turn this into a runbook") and ends by writing the answer starts on the **Runbook** page, and its write step writes a runbook; a question ("how do I choose a CRM?") still gets the Answer page. Once written, a Runbook page is kept as it is, not composed around one part. To make one from an existing notebook: choose **Runbook** under **Edit → How it looks**, then **Write again**; if it reads well, **Save as template** so the next one starts that way. It's a page and a way of writing an answer, not a new kind of notebook: a runbook is for a person to follow. On a Runbook page the write step always writes the answer: one set to write a plan (days or slots) is switched to the answer when you pick the page or set the steps.

**Where its sources come from** ([ADR-0081](adr/0081-where-an-answers-sources-come-from.md)). Agreement among pages isn't evidence when the pages all speak for the same side, so every page an answer learns from says who publishes it:

- **Publisher:** who is behind the page ("CopilotKit", "Google"). The finder says, and otherwise it's read from the address: a code host's owner (`github.com/ag-ui-protocol`), else the site without its subdomains.
- **Kind:** *primary* (the thing itself: its spec, official docs or repo, a standards body), *vendor*, *independent* (third-party analysis, press, research) or *community*.
- **Whose own:** whether it's one of the notebook's subjects speaking about itself. The subjects are the briefing's subject, or the names in the title and what it's for (A2UI, AG-UI, CopilotKit). A page whose site or repo is named for a subject is that subject's own, whatever the finder said. The finder can also say so for a page the address can't tell, such as the maker's blog post.

The writer reads all three with each source and judges how sure it is by how good and how independent its sources are, never by how many repeat a claim. Pages that are only the subjects' own make it "fairly sure" at most. On the page, each finding's source links are named for their publisher ("CopilotKit", "CopilotKit (2)"). When every page the answer cites is a subject's own, or only one publisher is from outside them, **Still open** says so first. The Answer page's **Where its sources are from** part lists each publisher once, whose pages they are, of what kind and how many, each linked to its pages (`/notebook/sources`, with what to weigh at `/notebook/sourceCautions`). Pages filed before this have their publisher and whose-own read from their address.

**Finding sources from outside.** An answer's **Find** step counts publishers, not pages: three pages of one project's docs are one voice, so "Find 8 sources" reads "4 of 8 publishers". When the question names what it's about, the step is met only once at least two publishers from outside those subjects are among them; until then it says what's still needed ("1 from outside A2UI, AG-UI, CopilotKit"). sua's finder is told who the sources are from so far, and when fewer than two are from outside, one of its learn searches is an independent one: third-party comparisons, analyses, engineering write-ups, standards bodies or press that name the subjects, leaving out the subjects' own sites (`-site:…`). If the finder's plan doesn't make one, code adds it, and that search keeps only pages from someone with no stake. A briefing on one subject keeps its own rule (at least three pages that aren't its own site) and counts pages.

**Tracing its sources** ([ADR-0082](adr/0082-tracing-an-answers-sources.md)). An answer notebook's **Check** step has no options to check, so it traces the answer's sources: for each page, code reads it and looks for the quote the finder copied from it, word for word (spacing, quote marks and dashes aside). No model is involved. It reads the page as downloaded, then rendered in a browser when the download is thin, up to 30 pages a press, 4 at a time. Each source keeps what was found (on its page, not on it, the page couldn't be read, or no quote to check), and the step reads "9 of 12 sources traced". Each finding then says how what it cites traced: **Verified** (a quote found on a primary page: the thing's own spec, docs or repo), **Supported** (found on another page) or **Unverified** (none of its quotes found). The page and the brief show this as a small tag after the finding, and the writer is told which sources' quotes weren't found.

**Every kind traces its sources.** Each step that files pages (a find step, Search again, Look again, Update all) has its new pages traced on its own once it finishes, whatever kind of notebook it is: a shortlist, a meeting brief, a company or topic brief, a watch. It runs in the background, so the next step doesn't wait for it, and each page is traced once. A Check step that comes next waits for that trace and then traces only what's left, so no page is read twice. Each source card then says whether its quote was found on its page, and the sources line over the list counts how many were. An answer's Check step starts on its own even though it has no checks: tracing is its check.

**With options too.** A notebook that has options *and* writes an answer or a write-up (a job search's write-up, an answer that kept a few options) traces its source pages in the same Check step, before checking its options: it isn't done while a page is untraced. A finding that cites options rather than pages is tagged by how they did on the notebook's checks, each confirmed by sua's checker with a quote from the option's own page: **Verified** when every option it cites passed every check, **Supported** when some passed, **Unverified** when none was confirmed. **Update all** does the same: its Check traces the pages that update found, and any not traced yet, before the answer or write-up is written again.

**How sure it is** ([ADR-0083](adr/0083-how-sure-an-answer-is.md)). The writer says how sure the answer is, and code caps it from the evidence where it's shown. It is never raised. It is at most **fairly sure** when fewer than two publishers it cites are from outside what it's about, when its sources haven't been traced yet, when no finding traces to a primary page, when some findings' quotes weren't found, or when its sources disagree. It is **not sure yet** when most findings' quotes weren't found. The page says **Why not higher:** after the writer's reason, and sua and `notebook-read` report the same. The writer marks each finding as a **fact** (what a source says, which the trace checks) or an **interpretation** (what it draws from them, tagged *Interpretation*). It also lists where its sources disagree, each naming the sources on both sides; these lead **Still open** as "Sources disagree: …". A write-up of a shortlist, which rests on options, keeps the writer's word.

**A question in parts** ([ADR-0106](adr/0106-answers-in-parts.md)). When answering a question means finding out two or three different things in different places, the draft splits it into parts. For example: what the product does (its own site), what's changed in the market (independent surveys), how others position themselves (competitors' sites). Each part is a short question with where to look. You can edit the parts on the draft (**In parts**), and the answer page lists them under **Steps and details**. Every step looks into each part, and each source says which part it answers. The written answer covers each part in its own section, saying what was found or that nothing was, then concludes across them. Most questions are one part, and none has more than three.

**What an answer shows can be trusted.**
- **Sources:**
  - The count under its title ("3 sources, 2 checked") and **Where its sources are from** cover only the pages the written answer cites, not every page it looked at.
  - The page the question named is one of its sources, quoted in its own words, so the check step can confirm it.
  - Its evidence is shown as sources: counted as sources, with no "best price", **Pick** or **Rule out**, whatever page it was drawn with.
- **The brief:** its head lists only the links the answer rests on, and its closing note doesn't report a search that found nothing.
- **How sure it is:** never more than **not sure** when everything it cites is from one publisher, or when the answer calls its own recommendation a hypothesis to test.
- **The poster:** one drawn before the answer was last rewritten no longer leads the TL;DR, and the TL;DR page says it's out of date. A poster's lead is the answer's own words, checked in code.

**An answer that argues.** When an answer recommends or concludes something, the writer also gives:

- **The case against it:** the strongest point against the answer, in a sentence, citing the sources it rests on. It comes last among what the answer rests on, as "The case against: …", linked to those sources. One that cites nothing isn't kept.
- **What would change it:** what, if it turned out true, would change the answer ("If buyers pick on cost, lead with spend instead").
- **Test next:** up to three things to try or check to settle what's uncertain.

The last two go in **Still open**, after where the sources disagree. Every judgment (an interpretation, or the case against) cites what it rests on, or it's left out. One that rests on a single source, or on a quote that wasn't found on its page, says so in its own words. When an answer rests on one publisher alone, **Still open** says so first ("It rests on one publisher (…); no second source confirms what it says").

**Keeping up with its sources.** When the notebook finds sources after the answer was written, the notebook page says so under its steps: "5 sources found after the answer was written: 2 primary, 1 from outside A2UI, AG-UI, CopilotKit. The answer doesn't use them yet." It has an **Answer again →** button that writes the answer from what the notebook has now. The writer reads up to 8 sources, picked best first rather than newest first: those from outside what it's about and primary sources (a primary page whose quote was found on it first), then the subjects' other pages, and no more than 3 from one publisher until the rest have had a turn. A done-when worded as the answer itself ("The answer on how they differ written") ticks itself once there's an answer.

The step is met once there's an answer, and **Answer again →** writes it once more from what the notebook has now. sua picks the ready-made **Answer** page for these notebooks, and you can pick it under Edit → How it looks. The page shows the question and the answer, or where it stands until there is one. Under that it shows what the answer rests on (the findings, each linking to its sources, then **Still open**) beside the steps, then the evidence as a table, and the research folded at the end. The brief prints the same, each finding with the sources it came from. Ask sua "what did it find?" and it answers from the same answer. The data paths are `/notebook/answer/*`, `/notebook/findings` and `/notebook/openQuestions`, and a page part can wait for an answer with `"when": "answered"`.

**Writing up a shortlist.** A notebook that picks from many (a job search, a car, a vendor) has no question to answer, but it has a story: what the field looks like, where the options cluster, why the top ones lead, what to do next. A write step with `"shape": "writeup"` (written `Write up the field (write; writeup)` in the Prompt tab) writes it; the drafter lays it in after check (and source) and before decide, and you can add it to a notebook you have with the Prompt tab. sua's writer reads the options ranked (the best first by the notebook's own ranking), with their facts, what each passed and failed, the short labels their facets give, a few of the ruled-out with why, the pages the research found that explain what to weigh, and the notes. From those it writes, in the same shape as an answer (it is kept as the notebook's answer; see [ADR-0069](adr/0069-a-writeup-is-an-answer.md)):

- **The lay of the land:** two to four sentences: how many and of what kind, where they cluster, what the strongest share, what's thin. When some are chosen, those lead, and why.
- **How well checked** the field is, and why.
- **3 to 6 patterns across the field**, each resting on the options it cites.
- **What to check or decide next.**
- **Three parts:** *The field in groups* (a table: Group, Which, What they share), *The top three and why* (in rank order, each with its tradeoff; *Why these*, once you've chosen), and *What to do next* (in order). A done-when they give ticks itself; one worded as a list ("A final list of 10 roles recorded", "Recommendations written") is given by the groups table in a notebook with this step. A rubric (*What to weigh*) when the ask wants one. No diagrams: the page's bars and head-to-head already draw the numbers.

The step is met once it's written; **Write up again →** writes it once more. It is also written again when you **Decide** (or change your picks), so it says why those, and when a scheduled search finds new options (a search that finds nothing new leaves it). Update all rewrites it like any write step. `notebook-read` prints it as **Write-up**, and corrections to its findings and rows work as an answer's do. The shortlist page leads with it as *The lay of the land* (the counts move to *By the numbers* under the strip), and after *Head to head* shows *The write-up* (its parts) and *What it rests on* (the patterns and what's still open); a page sua drew for the notebook gets the same three parts added without changing its kind. The brief (and the extended brief) leads with the lay of the land too, its findings are the key findings with what's still open, and its parts follow the shortlist.

**Writing the plan.** A notebook that makes a plan ("4 days in Lisbon in March", "a week of dinners", "move house by June") ends with a write step that writes the plan: `"shape": "plan"`, written `Write the plan (write; plan)` in the Prompt tab. The drafter lays it out for a goal that's a plan rather than a choice or a question. Its find step gathers the places, things or options the plan could use, and it ends with this step instead of decide. sua's writer reads what it's for, its limits (dates, budget, where, who), what's in the running and the notes its research left. From those it writes:

- **The plan in a sentence or two.**
- **The parts it was asked for besides the days** (`sections`, the same shapes as an answer's): a cost table when there's a budget (a cost it doesn't have is left out and said in what's open), steps to get ready, and a diagram: a split of the budget when the costs add up to it, or a ladder for a schedule over weeks or months. The Plan page shows them under **Also for the plan**, after the days (pages saved before get it too), with a small drawing beside the plan; a done-when they give ticks itself, as does one like "The plan written".
- **The items in order:** each with its day, date, week or slot ("Day 1", "Week 2", "Morning"), what to do, an optional line on when, how long or cost, and the options it uses (an id the notebook doesn't have is dropped). An item with no day joins the one before it.
- **Up to 8 things to book or do before it starts.**
- **What's still open.**

The step is met once there's a plan, and **Plan again →** writes it once more. sua picks the ready-made **Plan** page for these notebooks, and you can pick it under Edit → How it looks. The page shows the plan in a sentence (or where it stands until there is one), then **Day by day** (the new **Itinerary** widget, with Copy as text) beside the steps, then what it draws on, and the research folded at the end. The brief prints the same. The data paths are `/notebook/planIntro/*`, `/notebook/planDays`, `/notebook/planBefore` and `/notebook/planOpen`, and a part can wait for a plan with `"when": "planned"`. Itinerary is in the catalog like any widget, so a board or an agent's view can use it too: `days` as `[{when, items: [{text, note?, refs?}]}]`, with `before` and `open`.

**Keeping watch.** A notebook that keeps an eye on something over time ("tell me when a used X100V under $1,200 shows up", "watch flights to Lisbon in March", "track this price") is a **watch**:

- **What sua drafts:** a find step (source or check only when a fact needs its own lookup), no decide or write step, and a schedule. It searches every morning unless you said another rhythm, and you can change that on the draft.
- **The page:** sua picks the ready-made **Watch** page, and you can pick it under Edit → How it looks. It leads with **what changed since the search before the latest**, worked out from what the notebook keeps (never by a model):
  - **new:** listings or options the latest search found first;
  - **price changes:** each marked better or worse by which way the price should go;
  - **other facts that changed:** for example, a condition or a mileage;
  - **gone:** its page said it's sold or removed;
  - **not seen lately:** the latest search was the second in a row to find others but not this one (it may be sold or taken down). Said once, when it happens, not on every search after.

  A line sums it up ("Since Oct 20 · checked Oct 21: 1 new, 1 price change"), or says nothing changed. The first search is a "first look", not everything new.
- **Below that:** everything it's watching, then the research folded at the end. The brief prints the same.
- **For other pages:** the **Changes** widget is in the catalog (`items` as `[{kind, title, detail?, href?, tone?}]`), and the data paths are `/notebook/changes` and `/notebook/changesIntro/*`.

**A short part never sits beside a long one.** A cover, a callout or a few stats beside an agenda, quotes or a table leaves a hole under the short one; a drawn page that does gets one more try, and the Meeting briefing pairs the cover with the facts about them. **Edit** → **How it looks** offers the Meeting briefing (and any other ready-made look) as a picture to pick.

**A drawn page has no empty boxes.** A part of a drawn page with nothing in it yet (notes before there are any, a decision before it's made) is left out until it has something, and its row closes up; the brief does the same. The shortlist keeps every part, as it always has.

**What they said comes from each option's source.** With a quote field, that's the option's quote. A notebook about a person with no quote field (meeting topics: topic, why it matters, question, source) uses the words the finder kept from each option's source instead, so "In their words" and the cover's pull quote show what they wrote or said there. **You can change the pull quote.** Say "that line under his name is the podcast host, not him; use his line about hiring instead" and sua shows the change as a correction to apply. Applied, the line you chose leads the page, its brief and the PDF; the line you said isn't theirs leaves the page's quotes as well. Say only that it isn't theirs, and the next thing they said leads. **The pull quote says where it was said.** On the page, the source's name is a link under the quote; in the brief and the PDF the source is named under the quote with a numbered source note, like every other cited line. A line you chose that none of the sources holds has no source to show.

**The brief keeps a few of what they said.** "In their words" in the brief shows 3 to 5 quotes, one per theme before a second from any, and says how many more there are; the extended brief has every one under "Everything they said".

**The brief lists the links you gave and leaves out empty searches.** Links in what the notebook is for, what you asked, or the meeting's notes and goal are listed under its title, each once ("linkedin.com/in/dana-reyes"). Research activity leaves out searches that found nothing, so the activity that matters fits.

**Checking pages still fit their jobs.** Eight example notebooks, one per kind of job (a used car, a job, accounts by fit, a product, meeting a person, a call with a company, a question to answer, a trip), live in `packages/dashboard/src/lib/notebook-page-examples.ts`, with what the page agent answered for each in `fixtures/notebook-pages/answers.json`. On every change, the tests check that each gets the right kind of page, that it draws before and after it has data and reads well, that every part is bound to data it has (no empty box), that its outline only changes on purpose (a snapshot, so a change to a ready-made page or the drawing guide shows as a diff), and that its brief prints its parts in its order. Two scripts go further, on demand, after `npm run build`:

- `npm run notebook-pages:eval -- --runs 2` asks the real page agent (a few dozen model calls, in a scratch store) and prints a scorecard: the right kind of page, usable on the first try, the parts the job needs, the same answer each run, against `scripts/notebook-pages/baseline.json`. Run it before merging a change to the page agent, the guide or a ready-made page. `--record` saves its answers for the tests; `--write-baseline` saves the scorecard.
- `npm run notebook-pages:layout` opens each example's page in a browser (wide light, wide dark, phone) on a scratch dashboard that calls no model, flags holes beside taller parts, parts longer than a screen and a half, and sideways scrolling, and writes a contact sheet of screenshots. `--chrome <path>` uses a Chrome you have when Playwright's own isn't installed.

**Briefing parts.** Four components fit a notebook that prepares you for something (a meeting) rather than a choice: **Agenda** (what to talk about), **QuoteList** (what they said), **ProfileCard** (who they are) and **FactSheet** (what's known, with sources). A notebook gives the first two their data:
- `/notebook/quotes`: each option's quote (a field with the role `quote`: the evidence, what they said), with its source, date and question, grouped by the short label of the notebook's first labelled fact (a theme). Chosen options come first; ruled-out ones aren't listed.
- `/notebook/talkingPoints`: the chosen options, else the first 5 in the running, each with its question (a field with the role `ask`).
- `/notebook/questions`: the other options' questions, each once.

A shortlist has no quote or question fields, so these are empty there. A profile step (below) gives ProfileCard and FactSheet who it's about.

**Ask sua to change the page.** On the Edit page's **Talk**, or in the notebook's conversation, say what you want it to show or how ("put who they are at the top", "make this a briefing, not a shortlist", "a table of the themes with their sources"). sua draws the whole page and offers a **Change the page** card that lists what it adds, removes and changes. Only the page changes, never what the notebook has, and a page drawn for a notebook shows even before it has options. If the page changed after the card was offered, the card refuses. On **Edit** → **How it looks**, the look it has is marked **Now**, with **Undo the last saved change to how it looks** (the last 20 are kept) and the Shortlist to go back to.

**A new notebook decides its page.** Once sua has set it up (what it's for, the facts it notes, its steps), the notebook decides its page from what it's for. A choice among many options keeps the Shortlist; a notebook that prepares you for a meeting, answers a question or makes a plan gets a page drawn for that (`notebook-page`), with no card to approve. While it decides, the page says sua is setting it up; the greeting in its conversation says what was drawn. If the drawn page doesn't check out, sua tries once more with the reasons, then keeps the Shortlist. Once its first step reaches its goal, the notebook knows more (who it's about, its first options), so it decides again and says so in its conversation; it does this only while the page is still its own pick, never after you changed it (Undo, or picking a look on **How it looks**) or approved one of sua's page cards ([ADR-0060](adr/0060-page-decided-again-after-first-step.md)). A page the notebook came with (a template's) is never replaced. On **Edit** → **How it looks**, the look made for it says what it is, Undo puts the Shortlist back, and **Let sua pick** lets any notebook, old ones included, decide again (as a change you preview and save). See [ADR-0058](adr/0058-notebook-decides-its-page.md).

**Once it's written, the page is composed around it.** When a write step writes the answer or the plan (and each time it's written again: **Answer again**, **Plan again**, **Update all**), the notebook decides its page once more, this time seeing the shape of what was written: each part's key, kind and size (a table of 9 rows, a ladder of 5 rungs, 3 steps) and the done-when it delivers, never its words. sua composes the page around those parts the way an editor lays out a story from the copy: one **hero** (a diagram over a table, a rubric over steps, the answer itself when nothing stands out) in a full-width feature just after the answer, each other part where it reads best (steps beside the findings, a long table low or folded, a short explanation as an aside), and one place for anything written later. The page says so in its conversation, and Undo on **Edit** puts the ready-made page back. This happens while the page is the notebook's own pick, and for a ready-made page you picked on **How it looks** (Answer, Plan, or any other: sua composes it around what's written but keeps its kind, and never swaps it for another page). A page you asked sua to change, or undid, is left as you asked. See [ADR-0068](adr/0068-picked-page-still-composes.md). A composed page binds each part by its key: an `AnswerSections` with `only: ["a-simple-rubric"]` draws that part (a Panel titled with its title), one with `rest: true` draws the parts nothing else places, and `/notebook/section/<key>` binds one part by path. A part's key comes from its title and stays across rewrites while the title does; a part whose key is gone leaves its place out, and a new one shows in the leftovers. See [ADR-0064](adr/0064-page-composed-from-what-was-written.md).

**Said with a number or a drawing, not another box.** The hero is a Panel marked `hero` (its title set large, full width, one per page) holding a **Figure**: one written part drawn large (`size: hero`), a ladder with tall bars, a split as a wide band, an If / Then / Why table as ruled decision rows (`rubric: true`, also on `AnswerSections`). When a money or number fact decides it (the highest APY, the lowest price), the page can say so with a **Lead**, the one number set large with a line naming the option, bound to `/notebook/numbers/<field>/best` (or `/high`, `/low`, `/count`), worked out from the options in the running, never typed in; **Bars** draws the options by that field, best first; **Compare** sets the top two or three side by side, their facts ruled line by line. These are catalog parts like any other, so a board or an agent's view can use them too. Pages take one of three shapes from the top: hero + rail, story + rail, or a band opener. See [ADR-0065](adr/0065-representation-levers.md) and DESIGN.md, "Notebook pages".

**A diagram you can move.** A ladder or a split the writer draws may name up to two **what-ifs** (`params`): the amount it divides, a ladder's longest term in months, or how many rungs it has. On the page, each is a slider above the drawing with its value in mono; move one and the drawing follows in the browser (a split re-divides the amount in its parts' own proportions; a ladder scales its rungs' amounts and terms, and another count of rungs rebuilds it as equal rungs up to the longest term, their labels saying the term). Nothing is written to the notebook: what you moved it to is kept in your browser only, by page and part, and **Reset** puts it back to what was written. The slider's rest is always the diagram as written (sua fills the value from the diagram itself and a sensible range when the writer gives none; a range that doesn't hold the value is replaced). The brief prints the diagram as written and says where it moves; the page agent sees which parts have what-ifs (`whatIf`) and prefers one as the hero. The arithmetic is the same on the server and in the browser (`assets/diagram-math.js`; a test keeps them the same). See [ADR-0066](adr/0066-what-if-diagrams.md).

**The page fills in as it goes.** The notebook page asks for a fresh copy of itself every few seconds. When the same parts are in the same places, only their data changes: each part takes its new words and numbers where it stands, nothing jumps, and a diagram you moved keeps its what-if. When a part appeared or went, or the page's shape changed, the column is redrawn as before. While something runs, the working panel in the header is redrawn in place every few seconds so its clock moves (the page used to reload itself every six seconds for that). While a step runs, a part that has nothing yet (the findings before the find step, the ladder before the answer is written again) holds its place as a **skeleton**, its title over three grey rules, so the page's shape shows from the first minute; once the step is done, a part that's still empty goes, as it always did. The leftovers part ("Also written") never holds a place, since it's rightly empty when everything is placed, and neither does a quotes part on a notebook with nothing to quote (no quote field, and not about a person). The brief prints nothing for a part that's pending.

A notebook with no layout of its own uses the Shortlist, drawn exactly as before. A layout is checked when it's set: as a notebook with everything would draw it, it must be a valid A2UI view. A template keeps its notebook's layout, and a notebook started from it gets it, with the subject in the page's own words ("who Arrive is") swapped for this one's. See [ADR-0056](adr/0056-notebook-layouts.md).

**No longer available** is not a ruling: the option leaves the running and reads "No longer available", not your reason. Tell sua too ("the RAV4 sold", "they filled the Stripe role").

**Facts are checked against the option's own text.** If a fact sua records for an option contradicts the year, price or measure its text states (a model can mix up two options), the text wins. That text describes the option when it was filed, though: when a later search finds the same option again (by its link) and sees a newer price or measure, the newer facts win over the text. Facts stored before this check are repaired when you open the notebook. A span in the text ("$150k–$160k") is a range for a range field (a salary), and a single figure agrees with a range it falls in ("from $170k" with $170k–$200k, which keeps the range). Options whose facts an earlier version cut down to a salary's first number, wrongly read as a contradiction, get their facts back from when they were filed the next time you open the notebook. Only numbers count: a link in the text (a source, the post a quote came from) never counts as a mix-up and never replaces the option's own link; it fills in only when the option has none. Fields without a role get the one their name implies (`price`, `miles` in mi, `listing_url`, `photo`, `location`, `seller`, and for text, `evidence` or `quote` as `quote`, `conversation_question` or `question_to_ask` as `ask`).

**Deciding** (**Decide…** in the header) lists every option still in the running to pick from: with steps, the ones that got through the most steps first, then the best fit (or price); without, the furthest stage first. Each row opens its option's page (↗). The count ("3 of 10 picked") follows the decide step's target. Recording the decision closes the notebook.

**How much a page shows open.** An answer's page shows a few parts open and folds the rest, whoever lays it out: the ready-made page, the page sua draws, or a template ([ADR-0110](adr/0110-answer-page-density.md)).

- **What starts open:**
  - the parts that lead (a site review's changes, the case for the answer) first;
  - then others in order, at most two parts and about 500 words;
  - a site read's details fold.
- **A folded part** is one line: its title and its point ("'Who makes this?' goes unanswered", "no pricing on the page; 3 claims unbacked").
- **Long parts:** tables show 5 rows, then **Show N more**; long cells and prose are clipped, the rest one press away. Findings and sources show 3 each.
- **Print and the brief** show everything.
- **The first screen** ([ADR-0112](adr/0112-answer-first-screen.md)) is the header, the TL;DR poster, then one line of how sure the answer is (and why not surer) and its next step: the first done-when not met, with **Ask this →** to ask it as a follow-up. "Done when" is under Steps and details. The poster isn't shown again under Pictures.
- **A TL;DR card set to Always that only repeats the answer** (no poster, photo, chart or who it's about) shows as a small thumbnail with a link to it, not a second copy of the answer ([ADR-0113](adr/0113-tldr-card-small-when-it-repeats.md)). Its brief and PDF still show it full size.
- **Tables that read better as something else** draw that way ([ADR-0111](adr/0111-answer-table-shapes.md)): a site review's changes as before → after rows; proof, a buyer's questions and the case for a line as ✓ ○ ✗ lines (an outside source, only the page's own word or one click away, nothing); the words a stranger won't know as chips.

## An option's page

Each option has its own page at `/notebooks/<notebook>/entries/<option>`, with everything the notebook keeps about it. Open it from a dot on **Where they sit** or an option's name on the **Shortlist**.

- **Previous / Next** (top right, beside the breadcrumbs): the options either side of this one in the running, best first: **← #2 …**, **3 of 22**, **#4 … →**. The **←** and **→** keys do the same (not while you're typing).
  - They follow the filters you picked on the notebook's **Shortlist**: with **Listing: Current** on, Next skips listings not seen lately, and the count reads **2 of 5 filtered**.
  - A ruled-out option keeps its place: Previous / Next go to the ones either side of where it ranked (the count reads **ruled out · 21 in the running**), so after **Rule out** you can press **→** to go on.
- **The header:**
  - its picture;
  - its short name and full title;
  - where it stands: **best price** (or best fit), or **#3 of 12** in the running;
  - its price, with the latest move;
  - the controls the cards have (**<next stage> →**, **Rule out…**, **Bring back**), which return to this page;
  - **Listing ↗** and **← Back to the notebook**;
  - who found it, when, and when it was last seen.
- **What sua knows:** every fact, in the notebook's field order. The cards show at most five. A fact whose value is a web address (a link field, or any field holding one, like "Availability") is a link; on a card it shows the site (**target.com ↗**). An estimate reads **≈**, a fact with a source links to it, and the quote that backs a fact is shown under it (marked "checked in the source" when code found it there).
- **Price over time:** each price a search saw. It's shown once the price has changed.
- **Before you decide:** the notebook's checks for this option, whatever its rank; the notebook page shows them only for the top two. Ticking one saves it.
- **Its history**, newest first:
  - **Found** (or **You added it**);
  - each search that found it again, with **Price dropped / went up** and the old and new price;
  - its move to a stage;
  - its ruling and why.

  Each entry links the run behind it.

- **Talk to sua about this item** (beside the details): ask about this option, or correct it ("is it still available?", "the price is actually $136.64").
  - It goes into the notebook's conversation and opens it in the sua drawer.
  - The message names the option ("About “Zeus & Ruta…”: …"), and sua gets everything the notebook knows about it, so it answers about that one. A correction changes the option itself.
  - With the drawer open, the box hides and the details widen, as on the notebook's page.
  - Asking from the notebook's own box afterwards drops the focus on that option.
  - **"Next"** ("open the next item", "I'm done with this one, go to the previous") goes straight to that option's page, the same one the Next button names, without asking sua. Anything more ("rule it out and open the next") goes to sua: it does what you asked about this one, then links the next one (sua knows the options either side of it, in rank order).

A note, evidence or a decision has no page of its own; its address goes to its place in the notebook.

## Ranked by fit, not price

Some notebooks aren't about the cheapest option: accounts to qualify, leads, vendors. A field with the role **score** (how well an option fits, e.g. an ICP fit from 0 to 100, higher is better) changes how the notebook ranks:
- **Where it stands** names the **best fit** ("fit 88, 140 employees, in Austin") and the next best by fit.
- The stat shows the best fit, the shortlist is "ranked by fit, highest first", and each card shows its fit as the headline number with a **Best fit** ribbon.
- **Decide…**, Home's shelf and the Notebooks page pick leads by fit too.

sua's drafter adds a fit score to account-style notebooks ("companies with $10–50M revenue and 50–500 employees…"), keeps revenue a plain fact (not a price), and the keeper scores each option it files against your limits and criteria. A field named `fit`, `icp_score` or `match_score` gets the role on its own. Without a score field, notebooks rank by price as before.

**Where a fact came from.** A fact can carry its source and whether it's an estimate (revenue and headcount usually are). The keeper adds them when a run's output says where a figure came from or that it's approximate. On the shortlist, an estimate reads **≈ $30M–$40M** (dashed), and a fact with a source links to it (**$20M ↗**). When a later search states the fact again, its source and estimate flag are replaced (or cleared, if it's simply stated); facts it doesn't mention keep theirs. Agents can give a fact as `{"value": 20000000, "source": "https://…", "estimate": true}` instead of a bare value.

Money of a million and up reads short ("$18M–$22M"). Companies get a monogram tile from their company name when there's no picture.

## Scored against weighted criteria

Choosing between software, vendors or anything with a rubric: a **number field with a weight** is a scoring criterion. Each option scores it **0–4** (0 unsuitable, 1 major gaps, 2 partial fit, 3 meets the need, 4 exceeds it in a way that matters), and a criterion can say what each score means for this job and which side of a 2x2 it counts toward (**suitability** or **feasibility**). A missing score is **unknown, never zero**. The notebook's **checks are its gates**: passed, failed or not known yet.

The scorecard is worked out in code, not by a model (`/notebooks/<id>/data.json` → `notebook.scorecard`):
- **Bounds:** the lower bound counts only known scores (weight × score / 4, out of 100); the upper bound adds the weight still unknown. **Coverage** is the weight that's known.
- **Gates:** a failed gate puts an option out. An unknown gate, or coverage under 80%, leaves it **provisional**: ranked, never a definitive winner.
- **Sensitivity:** it tries equal weights and each criterion of weight 15 or more at half and one and a half times, and lists the ones that put a different option first.
- **The 2x2:** each option's `suitability` and `feasibility` (0–100) come from its scored criteria on that side, and are left out when less than half of that side is known.

In the setup text a criterion reads `Job fit: number, weight 25, suitability`. Change the weight there; what each score means is kept.

**The Comparison page** (a ready-made page under Edit → How it looks, and what a comparison template uses): where it stands beside done-when, then the **Scorecard** (each option's score as a range out of 100, how much is known, its gates, and its 0–4 on each criterion, — for unknown, each linked to its source), then **Fit and feasibility**, a 2x2 of suitability by feasibility with lines at 50 and a word in each corner (where each falls, not a decision; an option with too little known on a side isn't placed), then the recommendation and proof plan, what it rests on, and each option's evidence and how it was found under one fold. The scorecard and the 2x2 wait until the notebook has weighted criteria.

### Templates

A notebook you run again and again (a job search, a car search, a comp set) can be kept as a template, and new ones started from it by asking sua. To run one again just once, with nothing changed, **Clear and run again** on its Edit page does it without a template.

- **Save one:** on the notebook, **Edit** → **Manage** → **Save as a template…** opens **Make a template from this notebook**:
  - **The template:** a preview of what a notebook from it starts with: its name, what it asks each time (highlighted wherever it goes), what it's for, limits, done-whens, checks, steps and the facts each option notes. Before you save, it's sua's first guess, which takes the name in the title as what changes each time.
  - **Talk to sua about the template:** say what you want ("make it work for anyone I'm meeting, a person or a company", "call it Prepare for a meeting", "drop the third check"), or click a starter. sua drafts the whole template and offers a **Save the template** card listing its words. It drops limits that only fit this time, makes the wording fit anyone ("him" → "them") and finishes text that was cut off. Approving saves it, and the preview updates on its own. Ask again to change it; saving the same name replaces it. However a template is saved, a limit that's only the subject ("Arrive"), that what it's for already says ("company briefing"), or that notes what was given ("LinkedIn profile provided", "Meeting date not specified") is left out, since it tells the research nothing. A drafted notebook leaves the same filler out of its limits; meeting details go in its meeting.
  - **Its page:** the notebook's page, drawn with this notebook's findings, as notebooks from the template will look once they fill. Ask sua on the notebook to change the page; the template keeps it.
  - **Edit the words yourself:** the same template as boxes, folded away: the name, what changes each time (what to ask, and what it was here), what it's for, limits, done-whens, checks, step titles and fact labels. Wherever the subject is named, the texts say `{subject}`.

  Archived notebooks can be saved too, so you can archive a finished one and keep its template. Saving the same name again replaces it.
- **What it keeps:** the notebook's setup, not its content:
  - **Kept:** what it's for, its limits, its done-whens (all unmet), the facts each option notes, its checks and stages, its steps (with their agents; status reset), its schedule and pipeline.
  - **Not kept:** options, notes, decision, history and filter labels. Every notebook made from it starts empty.
- **Templates from a skill:** see [below](#templates-from-a-skill).
- **Start one with sua:** ask "start a notebook from my Job search template", or use **Start with sua →** next to it on **New notebook**. A template with a subject has a box for it there ("Acme Corp"); without one, sua asks it first. Every `{subject}` is filled in when you approve. A subject given with its website ("Duolingo, duolingo.com") is split: the name is filled in, and the site is kept as that organization's own site, so the notebook becomes a briefing on it. A notebook with no title of its own is named after the template and its subject ("Company briefing: Duolingo"). sua then:
  - fills in what the template asks for from what you already said (a budget, the tools you use), so its first step doesn't wait for it; the card lists those answers, and the rest show as "asks you for";
  - asks what's different this time, one or two questions per reply and at most 4 in all, each with button answers: the template's own value first ("Remote or Austin, TX"), then likely alternatives, or type your own. It asks about the limits that change between runs (place, level, pay floor, budget), how many to find and a deadline, and skips what you already said. **Use the template as is** skips the rest;
  - offers a **Create notebook** card showing the template, the title, the limits, done-whens and checks (before → after when they change: a check that names a place, level or pay floor changes with it) and the steps.
- **When you approve it:** the notebook is created empty with the template's setup and this time's changes. A step whose agent is no longer installed falls back to sua's finder or checker, or says it needs an agent. Nothing runs until you start its first step.
- **Archive or delete one:** on **New notebook**, each template's row says what it's for, with a box for its subject and **Start →**; its **⋯** menu has **Archive** and **Delete…**. **Archive** keeps a template but stops it being offered there or by sua. Archived ones fold away under **Archived templates**, each with **Restore**. Saving a template with the same name restores it too. The **×** deletes a template (it asks once). Notebooks made from it stay either way.


### Templates from a skill

A [skill](skills.md) that says how a kind of work is done can become a template without a notebook to start from. Ask sua: "build a comparison template for picking a CRM for a 5-person sales team" (say "quick" for the skill's quick mode). sua hands the job and the skills to the **template drafter**, which follows them to write the whole template:
- what it's for, as the skill's job statement;
- what each notebook asks for before it runs (your stack, volume, budget), at most 4;
- its checks (for a comparison, the gates every option must pass);
- the facts each option notes, with the **scored criteria** (each with its weight, what 0–4 mean for this job, and its side of the 2x2);
- its steps, each with its agent, and its page.

Drafting changes nothing. The draft is checked in code like any template: the weights add to 100, each scored criterion has its anchors and a side, at most 6 steps and 4 asks, and every step's agent is installed. One that fails is drafted once more, told what was wrong. It ends in a **Save the template** card listing the gates, each criterion's weight and side (with what 0–4 mean folded under it), the steps and the page. Approve it, then start notebooks from it like any template. Ask again to change it ("make integration 30", "add a gate for SSO"): the card says it replaces the one you have.

The drafter is generic: the skills say what goes in. The shipped pair `evaluate-software` and `software-rubric` make a comparison: find 5–8 options (3–5 in quick mode) → check the gates → score each criterion → write up the field → pick one, on the Comparison page.

A template made this way is held to a few more rules, each found on a real run: at most 12 facts in all (scored criteria included), criterion labels of 1–3 words with the detail in the anchors, step titles under 60 characters, no placeholders left in what it's for, and every source step naming its agent (sua has no default one for it).

**Scoring** is the **software scorer**, the source step's agent: for each option still missing scores, it researches the criteria three options at a time (research-fanout), scores what the research found against the anchors (a model with no tools, following `software-rubric`), then keeps a score only when code finds its quote word for word on the page it cites. A score with no page, words that aren't there, or a page that can't be read stays **unknown**, never 0, and the run's note says how many. Each kept score carries its source, quote and confidence (high, medium, low).


**What a run costs** (one real run, quick mode, a CRM for a 5-person team, November 2026): drafting the template took under a minute ($0.29 a draft, plus sua's reply). The notebook found 9 options in a minute ($0.63). Its gates step ran three checker passes, about 15 minutes and $3 in all, and settled 21 gate results without finishing any option's six. Scoring took three tries, about 5 minutes and $3.10, and kept 20 of 35 scores: 17 on the first try, then 2, then 1. Most of the rest were dropped because the words weren't on the page cited. The write-up took a minute ($0.34). That's about $8 and 23 minutes of runs. Every option stayed provisional with no leader, as it should with gates unsettled. Pressing **Move on** after the first scoring try saves most of that step's cost.

### A brief to share

**More formats** is one short menu. **To share** comes first, a row per thing with its forms as small buttons at the right:

| Row | Buttons |
|---|---|
| **The brief** | **Open ↗**, **PDF**, **HTML** |
| **TL;DR picture** | **Open ↗**, **PNG**, **Redraw…** |
| **TL;DR card on the page** | **Auto** (when it adds a chart or a photo), **Always**, **Never** |
| **The brief with what's new** (a briefing, once a rerun found something) | **Open ↗**, **PDF** |
| **What's new** (with how many; only once a later run added some) | **Open ↗**, **PDF** |
| **Each option in full** (the extended brief; **Every finding in full** for a briefing) | **Open ↗**, **PDF** |

Below it, **The options as a spreadsheet** lists the CSVs (in the running, everything with ruled out, new in the last run).

**The brief → Open ↗** shows the notebook as a summary of what it found, on one page to send:
- **The goal**, then the decision or where it stands in a paragraph, then the **TL;DR picture's bars** when there's something to plot (see [The TL;DR picture](#the-tldr-picture)): how the options compare by the deciding fact. Only the bars: the best lead and the numbers are already in the paragraph above and the key findings below, so the brief doesn't say them twice. A decided notebook's decision shows once: when, how many were chosen, the picks as a list, and why.
- **Key findings**, worked out from the notebook itself (nothing written by a model, nothing guessed):
  - how many options were looked at, over how many searches, and how many are in the running, chosen and ruled out;
  - the span of the price or salary in the running (a salary range counts by both ends), and how many don't list it;
  - the fit span and how many score 80 or more; the main measure's span;
  - how they split on a short fact like Remote or Location;
  - why the rest were ruled out, grouped ("unfit (6); posting closed (4)", or the check they failed);
  - what's still open, and where the last search looked.
- **The shortlist as a table**: one row per option in the running, with the key facts that most of them state. Each name links to its own page, in the PDF too, and has the option's picture beside it (its photo, an example photo, its company's logo or its illustration), as on its page.
- **In detail**: each option's facts (not the ones its title already says), why it's there (the first sentence of its notes), its checks once any are ticked, and its own page.
- **Ruled out**: the latest 12 with their reasons.
- **Notes along the way**: sua's latest notes.
- **The limits and done-whens.**

Nothing is folded away, so a PDF has it all. It's self-contained (no scripts, no app around it), works in light and dark and at phone width, and prints cleanly:
- the light palette, colours kept;
- no option split across pages;
- each **Own page** link followed by the site it goes to ("batteriesplus.com"), not its whole address: the link itself works in a PDF;
- white paper, and type set a little smaller and closer than on screen, so a shortlist of eight is three pages.

#### The TL;DR picture

**More formats → TL;DR picture → Open ↗** (or **PNG** to download it) gives you the notebook as one picture, a PNG to drop into a message. Everything on it comes from the notebook's own data; nothing is written for it by a model.

**On the page, the brief and the PDF: only when it adds something.** A page drawn with the TL;DR picture shows it as a card. By default (**Auto**) that card shows only when it says something the page doesn't: bars comparing the options, its sources' own photos, or who it's about with their photo or logo. An answer or write-up's card, which would only say the answer and its first findings again over a drawing, is left out. Redrawing the picture doesn't change that: it's how the picture looks when you share it. **More formats → TL;DR card on the page** sets it to **Always** or **Never** instead (`POST /notebooks/<id>/tldr-card`, `mode=auto|always|never`). **Always** shows it on any page: a page with no place for the card (a ready-made one: Answer, Runbook, Plan…) gets a full-width **In short** card leading it, under its title and before the answer, on the page, in the brief and in the PDF. A picture chosen for the notebook ("use this photo") leads the card's photos there too, credited as it was given; a photo shown large on the card carries its credit on it. A page you have sua redraw to show the TL;DR picture (**Make the page lead with… the TL;DR picture**) is set to Always, unless you've chosen. **Never** also leaves the bars out of a shortlist's brief. **Always** draws the whole card, as you redrew it, at the top of a shortlist's brief and PDF too, under **In short**, and its bars aren't repeated further down. The picture itself (**Open ↗**, **PNG**, **Redraw…**) is there either way ([ADR-0093](adr/0093-tldr-card-when-it-adds.md)).

- **The title**, with the date.
- **The best lead**: its name, the fact that ranks it first, up to three more of its facts, and its picture. Once you've decided, it's **Chosen**. A notebook that wrote an answer leads with the answer instead, in whole sentences (it never stops mid-sentence).
- **Up to three numbers**: for a written answer with nothing to plot, how many sources and findings it has. Otherwise: how many options are in the running (or chosen), the span of the deciding fact ("$139.99–$2,130.99"), and how they split on a short fact ("3 of 8 in Mesa, Arizona"), or how many were ruled out.
- **The options as ranked bars**, up to eight, by the fact that decides between them: fit when the notebook scores it, else price, else its main measure. The lead's bar is in the accent colour, each bar has its value at the right, and "and 13 more in the running" counts the rest. When too few options state the deciding fact, the bars use the next one that at least two state, in that fact's order.
- **About someone** (a meeting, a company briefing): the card leads with them. For a person: their photo as a square portrait, their name, role and company, then your goal for the meeting (or who they are in a sentence). For a company: its logo, shown whole, what it does, where it is and its size. Under that, the numbers and the first four talking points once they're written, or the first findings until then. The photo is the one the notebook kept from its profile step; with none kept, the card has no picture.
- **Nothing to plot and no one it's about** (a plan): the card says what it's for or where it stands in a sentence, the numbers, and the first findings, numbered.

The picture is 2160 pixels wide (twice the card, so text stays sharp), in the light theme with your brand colours; `tldr.png?theme=dark` gives the dark one, and `tldr.html` is the card as a page. It needs the same headless browser as the PDF; without one the link opens the card as a page. Its bars alone follow the "where it stands" paragraph in a shortlist's brief and PDF.

**An illustration drawn for the answer.** A picture added to the answer (an artboard an agent drew for it, under **Pictures** on its page; see [Pictures an agent made](#pictures-an-agent-made)) is one of the TL;DR picture's photos: the newest one. Between it and a picture chosen for the notebook ("use this photo"), whichever was put there last leads, so a new artboard takes over from an older photo, and choosing a photo after it puts the photo back in front. It's drawn whole on white, never cropped, and credited to what drew it ("Drawn by Artboard illustrator"); a cover with the headline over its picture puts the words under an illustration instead, so they don't cover its panels. The same goes for the card on the page, in the brief and in the PDF.

**Illustrated poster.** For a written answer, the TL;DR picture's page (**Redraw…**) offers **Illustrated poster** first among its ways to draw it, or you can type "make it a poster". sua's [answer poster](#pictures-an-agent-made) draws the answer as one picture. Its point comes first and biggest, then the numbers or quoted lines behind it, then a picture marked where the answer speaks to it: the page you named, or a free photo (or a drawing) of what the answer is about. It's set in the answer page's look: its fonts and colours, your brand theme's when you have one.

- **How it runs:** in the background, in about five minutes. Its cost counts toward the question's budget, and it doesn't start once that's spent.
- **Where it goes:** it's filed under **Pictures**, and while it's the newest picture it is the whole TL;DR card, edge to edge, with one line under it saying what drew it and when.
- **When there's no poster:** the page says why, in the agent's own words (fewer than two of the answer's numbers to show, no clear point, no picture of the page).
- **Going back:** add a newer picture, or choose a photo, and the standard card is back.

**Redrawing it.** **More formats → TL;DR picture → Redraw…** opens a page with the picture and a box. Say how you want it drawn in your own words ("make it suitable for sharing on LinkedIn", "make it more editorial", "be more creative"). Or press a starter, which asks with one press: **Fit this page**, **For LinkedIn**, **More editorial**, **Lead with the photo**, **Use its photos**, **Use its drawing**, **Be more creative** or **Just the numbers**.

- **sua composes the card** ([ADR-0098](adr/0098-a-tldr-redraw-is-composed-for-its-page.md), building on [ADR-0096](adr/0096-tldr-card-composed-as-a2ui.md)). Every redraw lays the card out as an A2UI view. It chooses a size and a tone, and may write a headline and one line of takeaway. It arranges the card from these parts:
  - **PhotoCover**: a photo full-bleed with the title, headline and takeaway over it.
  - **PhotoGrid**: up to four of its photos.
  - **TldrPart**: any of the standard card's parts (the header, the lead, one thing very large, the numbers, the bars, the findings, the photo strip, the foot).
  - **Column, Row, Columns and Text**, to arrange them.

  Every picture, name and number is bound from the card's own data (`/tldr/…`), never written in. Each photo shown is credited on the card.
- **Shaped for its page.** Unless you name a size or what to lead with, a redraw follows what the notebook's page prefers. The Redraw page says what that is ("This page prefers: Landscape 1200×627, leading with its sources' photos in a grid (a subject briefing)"), and **Fit this page** asks for exactly that. Every page prefers the landscape size, 1200×627, because the **In short** card runs the full width of the page and a wide card is also the one that shares well. What leads depends on the page:

  | Page | What leads |
  |---|---|
  | Shortlist, Watch | the options as ranked bars |
  | Meeting briefing, Company briefing | its photo (the portrait or the company's picture) with the headline over it |
  | Subject briefing | its sources' photos in a grid |
  | Answer, Runbook, Plan | the headline, then its findings or steps |

  A page sua drew for the notebook goes by what the card has: bars, then two or more photos, then a picture, then the headline. A card that can't draw what its page wants steps down. A photo grid with only one photo becomes a cover, a cover with no picture becomes the headline, and bars with no bars become the findings.
- **Its words are checked.** Any number in the headline or takeaway has to be in the picture's own data, written as it is there. If it isn't, those words are left out and the card is kept. A number written into the view's own words is sent back once.
- **It takes about ten seconds.** The page shows sua working, with what you asked, and changes when it's done.
- **When it can't be composed.** An answer with no view, or one that can't be drawn (a component that isn't for the card, or a binding outside `/tldr/`), is asked for once more with the reason. If that fails too, the picture stays as it was. The page says why and offers **Try again**. A redraw never falls back to one of the older fixed layouts.
- **The result is kept.** The redrawn picture is the notebook's TL;DR from then on, and the menu's **Open ↗** and **PNG** give it. The page says how it's drawn ("Landscape 1200×627 · editorial · composed: its photos in a grid · with a headline"), what sua made, and what you asked. The page, the PNG, the brief and the PDF draw it the same way.
- **Undo** puts back the one before (the last 10 are kept). **Back to the standard picture** returns to the one every notebook starts with, and `tldr.png?standard=1` is always that one.
- **Each ask builds on how it's drawn now**, so "more editorial" after "for LinkedIn" keeps it wide.
- **Its picture.** A cover takes its picture in this order:
  1. the picture you chose for the notebook in its conversation;
  2. its sources' own photos;
  3. who it's about;
  4. **the notebook's drawing**, the same colour and icon as its card on the Notebooks page.

  A shortlist that leads with what it wrote has no photo of its own: there, its top options' own photos (up to four, each credited to its site) are the card's photos, so "lead with the photo" shows the best option's photo and "use its photos" puts them in a grid.

  **Use its drawing** makes the drawing the picture even when there are photos. "No picture" draws none at all. A picture you chose for the notebook also shows in the standard picture's strip.
- **Older pictures.** A picture redrawn before this change, in one of the seven fixed layouts (stack, split, hero, cover, lineup, spotlight, gallery), still draws as it did, and the MCP tool below still sets them.

The brief and the PDF are not affected: they carry the plain bars.

**From an MCP client.** `notebook-tldr` sets how the picture is drawn, with the client choosing from the fixed sizes, tones and layouts instead of sua composing it. Setting a `layout` or `parts` replaces a composed card; setting only a tone or size keeps it. Give the notebook (its id, link or words from its title) and any of `size`, `tone`, `layout`, `parts` (in order; leave one out to drop it, e.g. no `stats`), `bars`, `headline` and `takeaway`. What isn't given stays as it's drawn now. `action: "show"` says how it's drawn and what can be chosen, `"undo"` puts back the one before, and `"standard"` returns to the standard picture. The rules are the same as a redraw by sua: the picture is still drawn from the notebook's own data, and a headline or takeaway with a number the notebook doesn't have is refused. A policy rule on `notebook-tldr` (with the notebook's id as its resource) can block it.

**Leading a notebook's page with it.** The picture can open the notebook's own page. On **Edit → Talk**, press **Make the page lead with…** and then **the TL;DR picture** (or say it in your own words: "open with the image", "make it visual"). sua draws the page with the picture full width at the top, as you last redrew it, followed by the rest (where it stands, the list). A square or tall picture is capped at 520px (or 60% of the window) tall and keeps its shape; a wide one still fills the width. Clicking it opens the Redraw page. It updates when the notebook changes or you redraw it. In a saved brief or PDF of that page the picture is drawn in place as its card, since a file can't load the image.

**Leading with a photo of what it's about.** The TL;DR picture is a summary of the page, not a photo of anything. Ask for a picture of the thing itself ("lead with a picture of a hot dog", "show me what it is") and sua leads the page with a real photo from one of the notebook's sources instead: a source's own photo first (on a briefing, the subject's own site first), else an example photo sua found for a source, never a logo or a drawing. It is credited to the site it came from ("Photo from rd.com: …"), and clicking it opens that source. When no source has a photo, the part isn't drawn. A saved brief or PDF prints the same photo.

**The choices**, which also work by address to try one without keeping it:

| | Choices |
|---|---|
| `size` | `standard` (1080 wide, as tall as it needs), `landscape` (1200×627: a LinkedIn or X link image, a slide), `square` (1080×1080), `portrait` (1080×1350) |
| `tone` | `plain` (as the dashboard looks), `editorial` (a magazine page: a large headline, rules, numerals in the accent colour), `bold` (the accent colour as the ground, white type) |
| `layout` | `stack` (one column), `split` (words at the left, bars or points at the right), `hero` (the lead's number, or the person, very large), `cover` (the lead's picture as a band across the top), `lineup` (the top options as pictures side by side), `spotlight` (the lead's picture down one whole side) |

For example `tldr.png?size=landscape&layout=split&tone=editorial`. A fixed size holds only what fits (landscape 5 bars, square 6, portrait 8; 3 to 5 points), counts the rest ("and 3 more in the running"), and measures its bars against the longest one shown. `parts=lead,bars` chooses which parts and their order, `headline=` and `takeaway=` add a headline over the notebook's title and a line under it. **Layouts that lead with the picture.** Three of the layouts make the picture the main thing; ask for them in words ("lead with the photo", "show the top options side by side") or press **Lead with the photo**:

- **Cover**: the lead's picture, or the person's portrait, as a band across the top, with the headline, the numbers and a few bars or points under it. Not on landscape, where there's no room for a band (it's drawn as a spotlight).
- **Lineup**: the top options side by side as picture tiles (four on standard and landscape, three on square and portrait), each with its rank, name and value, the best one marked. The tiles take the place of the lead and the bars. It needs pictures of at least three of the top options, and isn't used for a notebook about a person.
- **Spotlight**: the picture takes one whole side, top to bottom, with the words and the bars or points on the other. Made for landscape and for a person's portrait; on square and portrait the picture goes on top, as a cover.

How a picture sits in its frame depends on what it is. A photo is shown whole over a blurred copy of itself, so a small or odd-shaped one fills the frame without being stretched or cut. A person's portrait fills a spotlight's side, and sits whole in a cover's wide band so the face isn't cut. A logo or a drawing sits whole on white.

A layout that leads with a picture needs one. When there isn't one (no photo kept, fewer than three pictured options), the picture is drawn in the closest layout that works (a stack or a split), whatever was chosen.

With 4 sizes, 3 tones and 6 layouts, "be more creative" still has a ceiling: after several asks you will have seen what there is.

Bars compare the numbers as the notebook has them. If some options are priced each and others as a set, the bars say so no better than the notebook does.

**For a briefing** (a notebook that ends in sua writing: a meeting or company briefing, an answer, a plan), **More formats** starts with the brief and ends with **The findings as a spreadsheet**: **What it found (CSV)**, and **With what it set aside** when some were. It doesn't ask which options, since there's nothing to pick. An answer sua explained from sources alone (the sources filed as evidence, no options) still has **More formats**: the brief and the TL;DR picture, without the spreadsheet or the extended brief, which would be empty.

**What's new** (under **More formats**, once the last run that found options added some): **New in the last run** downloads a CSV of only those (`shortlist.csv?rows=new`). The **What's new** row (**Open ↗**, **PDF**) gives the brief of only those (`brief.html?latest=1`). It has their table and details, the ones from that run that were ruled out, and the notes since then. Key findings stay the whole notebook's.

**The extended brief** (an option under **More formats**: **Each option in full → Open ↗** or **PDF**) is the same summary, then **Each option in full**. Every option in the running gets what its own page shows: its stage, every fact (with its link, its source and the words quoted from it, or "an estimate"), its notes, each check ticked or not, and what happened to it (found, seen again, price moves, corrections), under its picture. The shorter **In detail** list is left out, since each option is there in full. When printed, each option starts a new page. By address: `brief.html?full=1`.

**Every brief is one prepared document.** Whatever the notebook is (a meeting briefing, a subject or company briefing, an answer, a trip, a watch, an experiment, a shortlist), its brief has the same head (what it is and its date, "Prepared by sua", the title, what it was asked for unless that only repeats the title, the links you gave, the meeting's time and your goal), numbered sections so one can be pointed to, prose that stops at about 75 characters a line, and a colophon for an ending: where sua looked and how much it found in one sentence ("Looked in 5 places and found 17: press and interviews 5, …"), then what the brief is and when it was made. The research log itself is in the extended brief and on the notebook. On paper, what's looked up (facts, tables, asides) is set a size smaller than what's read first.

**Source notes.** Where something comes from is a small number after it, and the pages are listed once at the end under **Source notes**, each with its name and its address as a link (the number jumps to it in the PDF). A fact, a row of a table, a quote, a finding and a part of a write-up all cite this way, so a page cited six times is one line, and a table has no "Said on" column. What you gave the notebook is a source by name ("Dana Reyes's LinkedIn profile"). A finding that rests on a page outside the notebook lists that page with its link. A row, step or finding that names options by their company ("Hims & Hers, Webflow, JLL") cites each of them, even ones the writer left out, as long as that company is one option's alone; each cites up to 12. The options listed under *Also in the running* and *Ruled out* link to their own pages too.

**A link opens the page a person reads.** The research sometimes reads a site's text copy of a page (the same address ending ".md", or a job board's text address) and keeps that as an option's link or a fact's source. An option's own page, a fact's source and a source note all give the page's own address instead, so the link opens the posting, not raw text. A file that really is Markdown on a code host is left as it is.

**A drawn page prints as itself.** When a notebook's page was drawn for it (a Meeting briefing, a report), its brief is that page, not the shortlist summary: the same parts in the same order and treatments, set for reading and print (the cover with their photo and where it came from, the facts in a ruled sidebar, the numbered agenda with every question, what they said with sources, the research at the end). Tables and timelines print longer than the page shows them (15 rows, 8 events); what they said shows 3 to 5 quotes, one per theme first, and the extended brief has every one. The extended brief then adds everything behind the page: **Everything they said** (every quote with its full source address), **Every fact, with its page**, and **Each one in full**. A chart prints as its picture. What's new (`?latest=1`) stays the shortlist brief.

On paper (the PDF, or the page printed) a drawn page is set to fill its pages and break cleanly:
- a sidebar of facts moves under the part it sat beside, three facts to a row, so no page is left half empty beside a long sidebar;
- a part that can't print (a chart) prints no heading, and gives its room to what's beside it;
- a label stays with its list, and a list doesn't leave one line alone on a page;
- a table is ruled, not boxed, and repeats its headings when it runs onto the next page;
- the research at the end is small: its latest three lines and where sua looked. The extended brief has every line.

And its type is set for paper: a talking point's reasoning prints in the text colour, and the question it ends with ("Ask: …") gets its own line with a rule beside it; each fact's source is a small line under it; labels share one face and links are plain underlined text; a table has no tinted panel behind it; a goal that only repeats the title is left out.

**The lead.** A page that opens on who or what it's about has them as the document's head: their photo, name, role and a line on them, with the notebook's title as a small line above, so the name is said once and there is no separate "Who they are" part. A meeting briefing then leads with what to say: **What to talk about**, its points two to a row (about 55 characters a line) each with its question, then the questions beside what to watch for; what we know, their company and the rest follow in the page's order. On paper the lead is set close so the person and the points share the first page when they can. The page itself keeps its layout.

**The reference parts.** Facts are set as a spec sheet: each fact a row with its label in a column at the left and its value beside it, in two columns each read from the top down. What they said prints two to a row, its theme above each quote and where it's from under it.

**What's shown is tidied, not what's stored.** On the page and in the brief: a round figure the research wrote as digits ("40000000") reads "40M", with a "$" when the passage it came from gives money; one line carried by two articles is one quote, and a quote's marks come in pairs; a profile's stats kept as a quote don't lead the page or take a place in the brief's few quotes (the extended brief has them); what you gave is named in their capitals ("Dana Reyes's LinkedIn profile"); and a company that a settled conflict set aside isn't listed twice under **Also runs**.

The brief looks like the dashboard: its design tokens and your brand theme (**Settings → Appearance**: colours, fonts) are inside the file, in the mode you use the dashboard in (the **More formats** links pass it as `?theme=light` or `?theme=dark`; without it, dark, the dashboard's default). Printed or saved as PDF, it's on paper: the theme's light colours. The file has no scripts.

**Printing the page itself** (your browser's Print, or Save as PDF) keeps the page as you see it. On the page a finding links to its own page in the dashboard; in the printed copy each of those links goes to where the finding came from, since whoever reads the PDF can't open your dashboard. A finding with no source has no link there. The brief's PDF below is the one made for sending.

**The brief → PDF** gives you a PDF file named after the notebook ("Choose batteries for a 2000 EZGO TXT.pdf"), ready to send. sua makes it itself with a headless browser, so it has none of what a print dialog adds (the time you printed, this dashboard's address on every page): each page ends with the notebook's title, the date and "2 / 3". Its pictures are inside it and its links work. The **PDF** buttons on **What's new** and **Each option in full** do the same for those briefs (`brief.pdf?latest=1`, `brief.pdf?full=1`; add `paper=a4` for A4, Letter otherwise). It needs the browser sua uses for screenshots (`npx playwright install chromium`); without one (or after an update that needs a newer browser download), the brief opens as its print view and says at the top that sua couldn't make the PDF, with the command to fix it and a **Print** button (choose Save as PDF); the note never prints. The print view is also still there by address: `brief.html?print=1`. **The brief → HTML** saves it as one HTML file, with its pictures inside it (each up to 600 KB, 8 MB in all), since the dashboard's own picture addresses need you signed in. Hand it to Claude to publish it as an artifact you can share by link. By address: `/notebooks/<id>/brief.html` (`?download=1` to save it, `?print=1` to open the print dialog).

### Each option's own page

A list is most useful when each option links to its own page: the listing, the job posting, the product page, not a search page that lists many. Agents are asked for that (a find step's job says so, and sua's keeper leaves out a results page rather than file it as the link). When a link is a search page anyway, because several options share it or it's shaped like one (`/search`, `?q=`, CarGurus `/Cars/l-…`, Edmunds `/used-2011-…-seattle-wa`, Craigslist `/search/`), its button reads **Search page ↗** instead of the listing, it never counts as two options being the same, and **Where it stands** says how many lack their own page once most do. To find them, add a source step that looks up the link field ("Find each car's own listing", with the link field's key as its fact); a search-page link counts as missing until it's replaced.

A source step whose agent reads each option's own page reads up to **3 sites at once**, each site's pages one after another, so no site gets several requests at the same time. Pages were read one at a time before (about 12 seconds each). **Stop** cancels every page being read.

Photos for what a step found are fetched after the step says how it went, not before: the step's card comes as soon as its results are filed, and the photos (then pictures for the rest) appear as they land, with "Finding photos…" in the header meanwhile.

### Merging duplicates

When two options are the same one (a car listed twice, a company under two names), open either one's page and use **Merge with…**. Likely copies (the same address, the same name or company) are listed first with ★. The other one's facts fill in what this one is missing, its checks, picks and history come along, and it goes; this one keeps its own facts, stage, and whether it's ruled out. You can also tell sua ("those two RAV4s are the same car") and it merges them.

## Stages and ruling out: the funnel

Options move through the notebook's **stages** toward a decision, and you can rule any of them out.

- **Each notebook has stages,** e.g. Found → Checked → Test drive → Offer → Bought for a car, or Found → Applied → Screen → Interview → Offer for a job. The keeper proposes them along with the fields; you can change them on **Edit** (say so on **Talk**, or edit **Stages** under **Prompt**). New options start at the first stage. If you remove a stage, its options move to the first one.
- **Move an option along** with **Move to <next stage> →** on its card, or tell sua ("I applied to Stripe and Plaid", "we test-drove the RAV4").
- **Rule an option out** with **Rule out…**: pick a quick reason (Not interested, Too expensive, No reply, Failed a check) or write your own. Or tell sua ("rule out the XT, too pricey", "no callback from Plaid").
  - A ruled-out option **stays in the notebook,** dimmed and at the end of its section, showing where it was ruled out and why: "Ruled out at Applied: no callback". **Bring back** undoes it, and so does moving it to a stage.
  - **Ruled out stays ruled out.** When a search finds the same option again (same fingerprint), it isn't suggested again. The keeper also sees why options were ruled out and skips others that fail for the same reason. When three or more are ruled out for one reason, sua offers to make it a limit.
- **The funnel** above the options shows how many reached each stage and how many were ruled out there ("4 Found −2 → 1 Checked → 1 Test drive"); hover for the reasons.
- **With [steps](#steps-the-work-in-order), the funnel is the steps:** Found → Facts sourced → Checked → Chosen, counted from each option itself (its facts, its ticked checks, whether you picked it), not the stage it was moved to. An option counts as far as it got in order: one with every check ticked but a fact missing stops at Found. A step kind used twice goes by its steps' titles.
- **With steps, stages moved by hand are hidden:** shortlist cards and the option page drop the stage chip and the **Move to … →** button, the table's Stage column and the stage filter go, and a ruled-out option reads "Ruled out: why" rather than "at Found". The steps say how far each option got. Your stages are kept (Edit still lists them) and come back if you remove the steps.
- **In conversation, sua can also tick a done-when criterion** when what you said shows it's met ("the title's clean").
- **Done-whens that repeat the notebook's own work tick themselves**, when that work is done or when you open the page:
  - "A decision recorded", "decided yes/no", "A final set recorded" tick when you decide;
  - "At least 10 companies…" ticks once that many are in the running;
  - "… sourced for each" ticks when the source step reaches its goal (not when you moved on from it short);
  - one that names a check ("clean title" for the check "Clean title (VIN)") ticks when every option you chose passes it.

  Hover one to see what ticks it. Anything else is yours to tick. Once you (or sua, at your word) tick or untick one, it's left as you set it.
- `data.json` includes `stages`, a `funnel` (per stage: reached, here now, ruled out, top reasons; per step when it has steps), each option's `stage`, `stageIndex`, `ruledOut` and `chosen`, and `active` / `ruledOutCount`.

## How it was made

Under a notebook's steps, once something has run, a line says what made it: **Made by 6 agents in 39 runs · last 14m ago**, the agents by name (sua's own by their role: sua's researcher, sua's finder, sua's checker, sua's writer), and **See how it was made →**. Before anything runs, the header's meta line has **How it was made →** instead. Each step card that has run has **How →**, which opens How it was made on that step's latest pass (`/notebooks/:id/workflow?step=<step id>`).

How it was made opens its **Workflow**: every run that filed into the notebook, the runs those started (a sweep's calls to other agents, loops, agents used as tools), and what each left ("3 options · 2 notes · saw 3 again"), drawn as one graph, left to right, the same way a run's steps are drawn. Click any box to open that run.

Runs come in **passes**: one go at filling the notebook. A pipeline run of all its agents is one pass (failed runs included); a run filed from the notebook's conversation, or with **Add to notebook**, is a pass of its own. A pass a step ran is named for it (**Step 2 · Find 5 sources on Arrive**): each pass keeps its step, and one from before passes did is matched to the one step its agent does. A profile or write step's runs (sua's researcher, sua's writer, and their Look again / Write again) are passes too. Pick a pass at the top to draw it (the newest is drawn first); the list under the graph groups every run by pass, with each pass's note ("3 new entries · car-sweep: 3 new"). Runs from before passes were kept show as **Earlier run**, one each.

A run's own page links back too: **Notebook: *title* · how it was made**, including for a run that another agent started ("through the run that started this one"). A run another agent started counts as part of its parent's search, so it's never offered under **Runs not in this notebook yet** and never shows as a failed search of its own.

## Account research

The **account-research** agent fills an accounts notebook ("B2B software companies with 50–500 people that run Kafka and are hiring platform engineers") from what companies say in their own public job posts. It needs no API keys.

1. **Plan:** it breaks the profile into signals (the stack they run, the problem they have, the roles they're hiring) and searches the Ashby, Greenhouse and Lever job boards for them, skipping job aggregators and staffing firms.
2. **Read:** code fetches each company's posts from the boards' public APIs and keeps the ones that mention the signals.
3. **Score:** each company gets a fit score from 0 to 100 on a fixed rubric, backed by a word-for-word quote from its post:

   | Score | Tier | What the post shows |
   |---|---|---|
   | 85–100 | Tier 1, immediate fit | an active initiative or problem the profile is about |
   | 70–84 | Tier 2, high potential | the stack and senior hiring for it; the problem is implied |
   | 50–69 | Tier 3 | size or industry only |
   | below 50 | Unfit | filed as ruled out, with why, so the next search doesn't bring it back |

4. **Check:** code, not a model, checks every quote is in the post word for word. A score whose quote isn't can't rank above tier 3, and its card says so.

The notebook files the result directly: company, fit, tier, and the job post as the option's link. Under each fit score the card shows the quote, marked **✓ checked in the source** and linked to the post. Revenue and headcount are filled only when a post states them, and marked as estimates. Ideas from [account-fleet](https://github.com/NatesVibeCode/account-fleet).

## Which agents fill notebooks

An agent "fills" a notebook when it's in the notebook's searches or has filed into it. The agents list badges them (**feeds 2 notebooks**) and the **Feeds notebooks** chip narrows the list to them. An agent's page shows the notebooks it fills under **Connections**, next to the agents it runs and the ones that run it. When sua drafts a new notebook, agents that already fill notebooks are listed first and preferred for its searches.

## Download the shortlist

**More formats** in a notebook's header saves options as a spreadsheet and asks which ones: **Chosen** (once you've decided), **In the running**, or **Everything, with ruled out** (ruled-out ones last, with why). Best first (by fit when the notebook has a fit score, else by price), chosen ones ahead of the rest. To pick rows yourself, filter the shortlist (its chips, **Only chosen**, **Show ruled out**) and use **CSV of these N** in its bar: you get exactly the options it shows.

Each row has one column per fact (numbers as plain numbers, ranges as `min-max`), **Chosen** (once any are), then which facts are estimates, where facts came from, the quote that backs the ranking and whether it was checked, how many of the notebook's checks are done, and when each option was first and last seen. **Stage** is how far it got: with steps, the funnel's words (Found, Facts sourced, Checked, Chosen). It opens cleanly in Excel, Numbers and Google Sheets. Text that a spreadsheet would run as a formula is prefixed with `'`. With a link field, **Own page** has each option's own listing (only when it has one) and **Found on** the search page when that's all it has. By address: `shortlist.csv?rows=chosen|running|all`, and `&ids=a,b` for exact options; a plain `shortlist.csv` is the chosen ones once you've decided, else the ones in the running.

## Filing directly (for agent authors)

Normally sua's keeper reads a run's output and decides what to file. An agent that already knows the notebook's shape can skip that: put a `<notebook>` JSON block in its output, and the notebook files it as is: no keeper model, no 12,000-character limit, up to 50 entries per run. It's cleaned exactly like the keeper's own output (fields, links, facts, sources).

```
<notebook>
{"entries": [
  {"kind": "option", "title": "Ledgerline, AP automation", "body": "Why it fits…",
   "fingerprint": "ledgerline.example.com",
   "data": {"company": "Ledgerline", "website": "https://ledgerline.example.com",
            "revenue": {"value": 20000000, "source": "https://…"},
            "employees": {"value": 140, "estimate": true}, "fit": 88}},
  {"kind": "note", "title": "Searched the startup directory: 3 more were outside the revenue range"}
],
 "sources": [{"name": "Company directory", "found": 12, "status": "found"}],
 "criteriaMet": [0],
 "summary": "One line on what this run found."}
</notebook>
```

`data` keys are the notebook's field keys. A fact can also carry `"quote"`: the words in its source that back it (15+ characters); add `"checked": true` only when your agent's code found them there. The mark is believed only from a directly filed block, never from sua's keeper. An option can carry `"ruleOut": "why"` to file it ruled out. Entry kinds are option, note, evidence and decision.

**Checks on options the notebook already has:** `"facts": [{"id": "<option id>", "checked": ["Sells enterprise software"], "ruleOut": "Fails …"}]`. Each named check (matched to the notebook's checks, ignoring case) is ticked, and `ruleOut` rules the option out. Only a directly filed block can do this, never sua's keeper, so tick a check only when your agent's code confirmed it. A block with checks but no entries is still filed directly. A block with neither entries nor checks (or that isn't valid JSON) goes to the keeper as usual. The pass note says "(filed directly)".

## A notebook an experiment runs

An [experiment](experiments.md#running-a-whole-notebook) can run a whole notebook: a fresh copy for each version of a change (other limits, another finder, another model), taken through its steps unattended, to see what changes the options it is left with. Your notebook is not touched; the copies are kept archived, out of your lists, and open from the experiment's page.

## A notebook that shows an experiment

An [experiment](experiments.md) measures what changes what an agent produces. **Show it in a notebook**, on the experiment's page, makes a notebook whose page is that experiment's results: the finding, the figures, each version, and what each version found, read from the experiment each time the page opens. It has no steps and nothing to decide; **Open the experiment** is where it is run. Talk to sua there about what the results mean. See [Experiments: showing it in a notebook](experiments.md#showing-it-in-a-notebook).

## Notebooks from elsewhere

### Send a copy to another machine

To move a notebook to sua on your other machine (laptop to desktop), save it as a **notebook file** and import it there. The copy then lives on its own; nothing keeps the two in step.

- **Save it:** **More formats → To another sua → Notebook file** on the notebook, or `sua notebook export <id> [file]`. It's one `<title>.suanb` file (gzipped JSON) with everything the notebook keeps: its setup and steps, its page, its options and their facts and history, pictures (including a person's photo), what sua wrote, and what you gave it (a pasted résumé travels too). It also carries the agents of yours it runs, the agents they call, your tools they use, and the names of the secrets those agents need. Never their values.
- **Not in it:** the conversation it was talked about in (the copy starts a new one), its runs and their files, and the undo histories.
- **Import it:** **New notebook → Have a notebook file from another sua? Import it** (`/notebooks/import`), or `sua notebook import <file>`. Before anything is saved it shows what will happen:
  - agents and tools it runs that aren't here are added; ones already here as in the copy are used;
  - one of yours that differs here is kept, and the notebook runs yours;
  - a shipped agent that's been removed here is named, to install from the examples;
  - secrets its agents need that this machine doesn't have are named, to add in Settings → Secrets;
  - when a notebook with its id is already here, the copy gets a new one (`-2`), and its links point to the copy.
- **Its schedule comes in off**, so two machines don't both fill it. Turn it on in the copy if this machine should.
- A note on the copy says where it came from and when. If the import can't finish, nothing is saved.


### Reading one

What a notebook learned isn't stuck on its page. The built-in [`notebook-read`](tools/notebook-read.md) tool reads it: what it's for, the facts about who it's about with their sources, what it wrote, its options with facts and check results, and its notes. Archived notebooks can be read too.

- **An agent** adds `notebook-read` to a node's `tools:` and names the notebook by id, link or title words, so one notebook's research can feed another's work.
- **An MCP client** (Claude Desktop, Codex…) connected to `sua mcp` gets the same tool, so another app can ask what a notebook knows.

`notebook-read` only reads. Your [tool policy](tool-policies.md) can keep a notebook private: deny `notebook-read` for its id.

**From any conversation with sua.** Paste a notebook's link into any thread, not only the notebook's own conversation ("use /notebooks/brief-northwind-example to tell me what Acme Ventures as an investor would mean"). sua reads what the notebook knows and answers from it first, with its sources. Archived notebooks work too. Naming a notebook works too, archived or not: its title, or who or what it's about ("what did we learn about Dana Whitfield?", "what does my Northwind notebook say?"). Words every notebook of a kind shares, like "meeting" or "brief", don't count as naming one. The thread doesn't become that notebook's conversation, so sua won't add to it or change it from there unless you ask. When sua starts research to go further, it gives the research agent what the notebook already knows (starter-research's `KNOWN` input), so the research goes after what's new instead of finding the same facts again. sua reads at most two linked notebooks per turn.

### Starting one over MCP

An MCP client can start a notebook the way New notebook would, so another app (or another agent) doesn't have to send you to the dashboard. See [`notebook-create`](tools/notebook-create.md).

- **`notebook-templates`** lists your templates so the client can pick the right one: each one's id and name, what it's for (its goal), its steps, the page it opens on, the subject it needs ("The company, e.g. Northwind"), and anything it asks you for.
- **`notebook-create`** starts one of two ways:
  - from a template, with `template` (its id or words from its name) and `subject` (`{"template": "company briefing", "subject": "Acme"}`);
  - from an ask that sua drafts, as when you type a sentence on New notebook (`{"ask": "Tell me about Acme, https://acme.example"}`). An ask about one named thing becomes a briefing on it.

  Templates come first. When an ask looks like one of your templates (a meeting ask and your Meeting briefing, "tell me about…" and your Company briefing, "buy…" and your Buy something), nothing is started: the reply names the template and how to use it, and the client calls again with it, or with `fresh: true` to draft a new notebook anyway. The match is by the kind of notebook and the template's name, no model, so it's a suggestion for the client to weigh.

  `title` names it; without one, a template's notebook is named after the template and its subject ("Company briefing: Duolingo"). Its page is the template's own, or else the one sua picks for it, as for any new notebook; a drafted briefing on one named thing gets the Subject briefing page. `start: true` also starts its first step; without it, the notebook waits for you to press **Next step**, as one started from a sua card does. A notebook that needs something from you first (a profile its template asks for) won't start until you give it.
- **`notebook-create-status`** says how it's going: queued, drafting, creating, then ready with the new notebook's id and link (read it with `notebook-read`), or failed with why.

The MCP server only queues the request. The dashboard makes the notebook within a few seconds, because setup, drafting and steps run there (the same way [`build-board`](boards.md) works), so the dashboard has to be running. A request it was making when it restarted is marked failed; ask again. A notebook started this way puts a note in your inbox. To stop other apps starting notebooks, deny `notebook-create` in your [tool policy](tool-policies.md).

## Runs not in the notebook yet

A run's results go into the notebook by themselves when it was started from the notebook's conversation or its pipeline. A run the notebook made itself (one of its steps, including a source step's page reader that only fills in facts on options it already has) is in it too. A run of one of its agents started anywhere else (the agent's **Run** button, its schedule) isn't filed. The notebook page lists these under **Runs not in this notebook yet**: finished runs from the last two weeks, by agents that have filled this notebook. **Skip** says one doesn't belong here (an agent that feeds several notebooks ran for another), and it isn't offered again; **Skip all** does that for every run listed. **Add** files one the same way: new options, evidence and notes, a search on the timeline, and pictures. Options already there are refreshed, not repeated (in a notebook of organizations, the same company by name, however each agent keys it: `pigment.com`, `pigment`, `lever:pigment`; a title that isn't the company itself, like a job there, stays its own option; and in any notebook, the same address in its link field, as long as the year in the title, the main measure (within 5%) and the company agree, since a search-results page several listings point at isn't one listing): figures a run gives for one the notebook has (a company's revenue, headcount, founding year) go onto that option's facts, with their source and estimate marks, rather than into evidence; the run's note says "8 updated". As with any run, a number that isn't in its output is left out. A run never rules out an option the notebook already has (that's yours to decide); a new one that breaks the limits is added as ruled out, with why. This works on a decided or stopped notebook too (anything learned after deciding is still worth keeping); only an archived notebook doesn't take new runs.

## The pipeline

On the **Edit** page, tick the agents that gather for the notebook under **Searches**. **Run the pipeline now** runs them one after another. The diagram shows which agent is running, and the page updates as it goes. While a step or pass runs, the notebook's header shows it as sua's working panel (a ring, the step, anything else it's doing, and how long it's been). Scroll past it and a line pinned to the bottom of the window keeps it in view; click it to go back up.

- **Each agent gets the notebook's goal.** Any input it declares named `GOAL`, `NOTEBOOK`, `NOTEBOOK_CONTEXT` or `BRIEF` gets the statement, parameters and criteria. `TOPIC`, `QUERY`, `QUESTION` or `SEARCH` gets the statement. Other inputs keep their defaults.
- **It also says what the notebook already has.** That same notebook input lists the options in the running (best first, up to 40) so the search doesn't bring them back, and for each one the facts the notebook tracks that it's still missing ("Motive: planning and forecasting — employees, revenue, founded"). The link, picture and fit score aren't asked for. So a search can fill gaps in what the notebook has, by each option's name, as well as find new options. Each agent in a run sees what the agents before it added.
- **The notebook keeper turns output into entries.** After each agent finishes, the keeper (a built-in sua agent, `notebook-keeper`) reads what it found against the notebook's goal, parameters, criteria and existing entries. It writes what's new:
  - **options** that fit the parameters;
  - **evidence** about them;
  - **notes**;
  - **ruled-out decisions** with the reason, e.g. "Ruled out: 2018 CR-V, over the mileage limit".
- **Nothing is added twice.** It skips anything whose title the notebook already has, and adds at most 12 entries per agent per run. An option it finds again (see [Option facts](#option-facts)) is updated instead.
- **Each entry links back** to the agent and run it came from.
- **Criteria:** if an agent's output clearly shows a criterion is met, the keeper ticks it and adds a "Met: …" note saying why. It doesn't tick on a guess.
- **The last run's summary** shows under the diagram, e.g. "8 new entries · listings: 8 new". A failed agent or a missing one is noted there too, and the rest of the pipeline still runs. A notebook runs one pipeline at a time.

## Steps: the work in order

A notebook can lay out its work as steps instead of running every search at once. For a comp set, that could be:
1. find 10 companies;
2. source their employees, revenue and founding year;
3. check each against "value to customers";
4. pick the final set.

**While nothing runs, the steps are chips.** The header shows one chip per step, in order: `✓ Find 4/5`, `✓ Source 18/20 · short`, `✓ Check 3/4 · short`, `✓ Write`, `○ Pick 3 · yours`. A step that moved on short of its goal is tinted amber, and the next step when it's yours (Pick, Narrow) is in the accent colour. Pressing a chip opens a small card with the step's name, its agent, how far it got, why it moved on, and what it offers (Search again, Source the top 3, Pick 3…, How →). One card is open at a time; Escape or a click outside closes it. **Update all →** follows the chips, and **All steps ▾** opens the full strip under them. While a step runs, or when one is stuck, the full strip shows, as before. Every notebook does this, so the steps take a line instead of most of the header.

Each step has a **kind**, which decides its goal. The notebook checks that goal itself, with no model:

| Kind | Its goal | Shown as |
|------|----------|----------|
| `profile` | at least 4 facts learned about its `subject` (who the notebook is about) and their company; see [Learning about who it's about](#a-notebooks-page) | "4 of 4 facts learned" |
| `read` | the page in its `page` (else the one the question named) read, with at least one note that quotes it; see [the read step](#pictures-an-agent-made) | "page read" |
| `find` | at least `target` options in the running (5 if not given) | "8 of 10 found" |
| `source` | every option in the running has each fact the step looks up: its `facts` (field keys or labels) when it names them, else every fact the notebook tracks (not its link, picture or fit score). Counted fact by fact | "93 of 120 facts" |
| `check` | every option in the running has each of the notebook's checks ticked; one that fails is ruled out, so it's no longer in the running | "12 of 12 checked" |
| `narrow` | you've kept the ones that stay in the running (the rest are ruled out); `target` is about how many | "keep 6" |
| `decide` | you've confirmed the final set of `target` options | "pick 10" |
| `write` | sua has written `target` talking points (3 if not given); see [Writing the talking points](#a-notebooks-page). With a `shape`, the answer (`answer`), the plan (`plan`) or a shortlist's write-up (`writeup`), each met once written | "4 of 4 points written", "answer written", "write-up written" |

- **On the page:** the steps replace the pipeline diagram. Each shows its agent and a progress bar, and the step being worked on is outlined. Hover a step to see what it still needs ("Brightline: founded").
- **Agents:** a step names the agent that works on it. A step is only ever given its job through the agent's inputs; the agent itself is never edited for it, so agents other notebooks use keep doing what they did. A `check` step without an agent uses sua's checker, and a `find` step without one uses sua's finder (below); a `source` step without one says "needs an agent".
- **Statuses:** to do, running, goal met, stuck or done.
- **A source step can name its facts.** An agent that looks up revenue, employees and founding year can't fill "why people buy it", so a step that counted every fact would never reach its goal with it. Give the step `"facts": ["revenue", "employees", "founded"]` and only those count; its agent is asked only for those, and the step shows them beside its agent ("with firmographic-research · revenue, employees, founded"). Leave the other facts to another step. Names that aren't the notebook's facts are dropped.

  ![An example notebook's source step that looks up revenue, employees and founded: 18 of 36 facts](images/notebook-source-step-facts.png)
- **A source step whose agent reads one page a run** (like `listing-page-facts`) works option by option. It recognises such an agent by its inputs: a page address (`PAGE_URL`, `URL`, `ITEM_URL`, `LISTING_URL` or `LINK`), optionally the facts to read (`WANT` or `FACTS`), and nothing about the notebook.
  - **Each run:** the agent runs once for each option still missing the step's facts (best first, at most 8 a press), with that option's own page and the names of the facts it lacks.
  - **What it reads** is filed on that option, each fact sourced to the page.
  - **A page saying the item is sold, expired or removed** rules the option out as gone.
  - **A blocked page** is named in the pass ("ebay.com blocked the reader").
  - **An option without a page of its own is skipped**, so the agent never runs on an empty address. The step's note counts them.
  - Pressing again does the next 8.
  - **Only on a source step.** A find or check step has no page to read. Given one of these agents, the step uses sua's finder or checker instead and says so: "Sua’s checker does “Verify the claims”: listing-page-facts reads one item's own page at a time, so it can only do a source step."
    - This happens when the steps are saved (Edit, sua's steps card, a draft) and when an older step runs.
    - It's noted on the page and in the conversation, and the step shows sua's agent from then on.
- **From your sentence:**

  ![A notebook draft's Steps: find with account-research, source with firmographic-research, check with sua's checker, and decide with you](images/new-notebook-steps.png)

  When you start a notebook, sua's draft lays out its steps too (find first, decide last, source and check only when they're needed; a notebook that prepares you to meet someone starts with a profile step and ends with a write step instead of decide). Each step gets the one of your agents whose description fits that job. A find step keeps sua's finder unless one of your agents is made for that kind of search (a listings sweep for cars); a general research or brief agent isn't given a find step. A source step with none says "needs an agent". On the draft you can rename a step, pick its agent (a check step can use sua's checker, a find step sua's finder) or remove it. Your changes are kept with the draft, and **Start** saves them with the notebook.
- **When a notebook starts without any:** if you used **Skip the draft**, or the draft came back with no steps, sua lays them out itself once it has set the notebook up. It works from the notebook's goal, what it notes for each option, and your agents, the same way a draft would, and changes nothing else. A source step names the facts it looks up. sua's first message in the conversation lists them ("The work, one step at a time: find 10 companies, then source firmographics, then …"). Steps you set before it finishes are kept. If nothing fits, the notebook has no steps and runs its pipeline as before.

  ![An example notebook started with Skip the draft: sua laid out four steps (find, source revenue and headcount, check, pick the final set)](images/notebook-steps-from-setup.png)

- **From the conversation:** when a goal needs several kinds of work, or you describe it in stages, or you keep asking sua for one stage after another, sua proposes the steps as a card instead of running the stages itself. The card shows each step with its agent and what it replaces. **Set them up** saves them; **Set them up and start** also starts step 1. Only installed agents can be named, and none is changed. If no agent fits a step, sua offers to build one and then proposes the steps again with it. To change the steps, ask sua; it proposes the whole list again.
- **Setting them directly:** `POST /notebooks/:id/steps` with `{"steps": [{"title": "Find 10 companies", "kind": "find", "agentId": "account-research", "target": 10}, {"title": "Source firmographics", "kind": "source", "agentId": "firmographic-research", "facts": ["revenue", "employees", "founded"]}, …]}`. At most 6 steps. Agents must be installed, and an empty list removes the steps.
- **On a notebook partway done:** the work it already has counts. However the steps are set up, sua checks them in order, and each step whose goal is already met is marked done, up to the first one that isn't. That's where **Next step →** starts. sua says so in the conversation, e.g. "The notebook already has what this step needs, so it's done: step 1, Find 10 companies (12 found, goal 10). Next is step 2, Source firmographics (30 of 36 facts sourced)." A decide step is never done for you.

  ![An example notebook whose first step was already done when its steps were set up; Next step starts at step 2](images/notebook-steps-already-done.png)

### Running steps

![An example notebook with four steps: the first has met its goal, and the header's main button reads Next step](images/notebook-steps.png)

**How the header shows them.** The steps sit in one row, in order, under what the notebook is for. That's two columns on a narrow screen and one on a phone. Each step shows its agent (with only some facts to look up, how many, with the list on hover), a bar toward its goal, the count ("6 of 6 facts") and a status chip: done, moved on, stuck, running or to do. The step being worked on is outlined. Hover a step for what it still needs and its last run. When every step is done, or the notebook is decided, the row turns into one quiet line per step, and a step that moved on short still says so. On a notebook drawn as widgets, the header's buttons (**Next step →**, **Decide…**, **+ Add entry**, **Edit**, **More formats**) sit beside the title. A decided notebook lists its picks under **Decided**, each linking to its page, with the reason you gave after them.

While a notebook has steps left, the main button in its header is **Next step →** (the steps themselves are under **Steps and details**). Hover it to see the step it starts ("Step 2 of 4: Source firmographics"). For a step that stopped short it reads **Move on** or **Try again**, with the other beside it; **Finish** after the last one; and "Working on step N…" while a step runs, with **Stop** beside it. **Decide…** steps aside until the next move is yours. The pipeline's **Run the pipeline now** button comes back once every step is done.

1. **The agent gets the step's job.** It goes first in the agent's notebook input (`GOAL`, `NOTEBOOK`, `NOTEBOOK_CONTEXT` or `BRIEF`) and its topic input (`TOPIC`, `QUERY`, `QUESTION` or `SEARCH`), and fills a `STEP` input if the agent declares one. For example: "This step: Source firmographics. Don't look for new options. For these options only, find the missing facts, each with a source: …". The agent itself isn't changed.
2. **What it finds is filed,** the same way as a pipeline run.
3. **The step's goal is checked.** Short of the goal, the agent runs again with what's still missing, up to 3 times per press. It stops early when a run gets no closer.
   - **Check and source steps work the best few.** One with no **top** of its own works on your pick plus 2, at least 5 (a pick of 1 checks the best 5; keeping 10 jobs checks 12). One ruled out lets the next best in. **Check the top N** on the step sets it yourself.
   - **A find try is sized to what's still needed:** about one search per two options (2 to 5). A top-up of 2 makes 2 searches.
   - **A question has a budget** (Settings → Usage, $8 by default): once its steps have spent it, sua starts no new try and doesn't go on to its next step by itself, but a write-up still runs. See [cost.md](cost.md#limits).
   - **A check step has to earn another try.** It's judged by its option-by-check pairs (4 options and 2 checks make 8). A try that settles fewer than a quarter of the open ones, and checks no option all the way through, is its last this press. One that confirms little would mostly repeat itself at the same cost (about five minutes and several searches a try).
   - **A shortlist spans more than one site.** When more than half of a find step's target (rounded up) comes from one site, and a check step comes after it, its next try is told to look "somewhere other than" that site: at once if it's still short of its count, or with one more try if it already has enough. Either way it then goes on, saying how the extra try went ("1 more from other sites", or "the other sites had none that fit"). A check can't confirm much from a single store whose pages refuse automated reading. This doesn't apply to targets under 4, to a site you asked for, or to job boards that host many companies' postings (Ashby, Greenhouse, Lever, Workday and the like).
4. **It goes on, or pauses.** A notebook runs straight through: it asks you only when it's stuck, needs something of yours, or the next step is yours.
   - **A new notebook starts by itself.** Once it's set up, sua starts its first step and says so in the greeting ("I've started on Find 10 companies. I'll go straight through and only stop if I get stuck or need you."). There's no **Start** to press, unless the first step can't start (sua says why, and the **Start** card follows).
   - **Done:** when the last of sua's steps finishes (there's none after it, or the next is yours), sua says so once in the conversation, with what it found and the way to the answer: "Done: 5 options, 6 sources, 5 quotes found on their pages. One step is yours: **Pick one**. [Open the answer →]". The conversation's card is the answer's: its kind ("Shortlist"), its steps as a short list (✓ done, a spinner running, ! stopped short, ● yours, ○ to do, each with its own note), and **Open the answer →**. Two or more "Step i of N is done" messages in a row fold behind **Show each step**. For half an hour, the top bar's pill names the answer ("✓ Done: Headphones for flights") and opens it.
   - **Goal met:** the next step starts by itself. sua says so in the notebook's conversation ("Step 1 of 4 is done: Find 10 companies (12 of 10 found). Going on to Source firmographics, with firmographic-research."). When the next step is yours (Decide, Narrow), it waits for you there. When the next step can't start (a check step with no checks, an agent that can't do it), sua says why ("I couldn't go on to Check them: …") and a **Continue** card waits; the header's **Next step →** does the same.
   - **A check that stopped short, with a write-up next:** it goes on by itself ("Check them stopped after 1 try (3 of 20 checks confirmed or ruled out). Going on to Write up the field: it marks what wasn't confirmed as unconfirmed."). The step is marked moved on, and its **Check the top N** on the page checks the best few again. It doesn't go on when there's nothing to write from (nothing found is in the running, and no page found that explains): it stops there and says the find step came back short, rather than write from nothing.
   - **Stuck:** sua lists what's still missing, with two cards: **Move on** and **Try again**. Move on keeps what the step found, marks it done ("3 of 5 found · moved on") and starts the next step (or leaves Decide to you). Try again runs it once more with what's still missing. You can also tell sua what to do differently, for example change the step or its agent, or just say to stop or move on, and it proposes Move on.
   - **A find step that finds nothing new** gets one wider try first: the finder is told to drop any limit to particular sites or publishers, use broader words and look for independent sources, while staying on what the notebook is about.
   - **A find step with most of its count goes on.** Straight through, with a write-up to come, a find step that has at least 60% of what it looks for (and at least 3) after a try goes on to the next step instead of searching again for the last one or two: each top-up try plans and searches again, a minute or more, and the answer waits on it. Its message says so ("has enough to go on (5 of 8 found)"), and **Search again** on its page looks for more. A step whose next one is yours (a pick), or with no write-up after it, tops up as before. Its searches run all at once (five at most). Each search has two minutes; one that runs past that is dropped and the step goes on with what the others found.
   - **A source step that stopped short, with a write-up to come:** straight through, it goes on by itself ("Source prices stopped short (11 of 15 facts sourced). … Going on to Check them: the write-up says which facts weren't found.") instead of waiting for **Move on**. Before a step that's yours, or with no write-up after it, it asks as before.
   - **A check on its way to a write-up tries again only when it's getting somewhere:** a try must settle at least half of the checks still open to earn another (a quarter when it isn't going straight on to a write-up). On a real shortlist a second try took four minutes to settle 3 of 14 checks and a third settled none, while the answer waited. **Check the top N** on the page checks the best few again.
   - **When its agent can't do it:** a press in which no run got the step any closer (its runs found nothing new, or failed) stops then, and sua says the agent couldn't get any further and may not be able to find the rest. **Move on** comes first. A step that was still getting closer when it ran out of tries puts **Try again** first.
   - **Why it came out short:** a stuck step says why, under it on the page and in sua's message, from what its last try did. For example: "Its last search looked at Craigslist, OfferUp and Facebook Marketplace: none had a match. Autotrader blocked the search." Other reasons it gives:
     - what it found was already in the notebook, or already ruled out;
     - the new ones didn't fit, so it ruled them out;
     - its open checks couldn't be confirmed from a source;
     - a page blocked the page reader, or an option has no page of its own;
     - its run failed, timed out or ran out of turns;
     - you stopped it.

     When the agent said something about it, that's quoted too. The reason stays on a step you moved on from, and goes when the step runs again. Ask sua "why did that step stop?" and it answers from the same reason.

     ![An example notebook whose sourcing step couldn't get any further: the header's main button is Move on, with Try again beside it](images/notebook-step-move-on.png)
   - **Already met:** a step whose goal is met by the time it runs (an earlier step or search found enough) is met without a run.
   - **Stopped:** **Stop** in the header (or the run's own Stop button) stops the step's run, and the step stops too, as stuck with **Move on** first, instead of starting another try. What earlier runs found is kept.
- **Narrow:** a narrow step is yours too, for cutting the list down without deciding ("Decide which cars stay in the running"). While it's the current step, **Narrow…** is the header's main button: the same list as Decide, with pictures and facts. Tick the ones to keep and **Keep 6, rule out 15**. The rest are ruled out, with your reason if you give one (else "Not kept at …"), the step is done ("kept 6 of 21"), and the notebook stays open for the next step. Bring any back from its card. In the funnel it's **Kept**.
- **Search again:** a find step that's done (or met) shows **Search again →** under it. It runs the step's agent (or sua's finder) once more, for as many new ones as the step's goal, and skips the options the notebook already has. What it finds is filed as usual, the steps stay where they are, and sua says in the conversation how many are new ("1 new option in the notebook: …", or "nothing new"). Asking sua to "search again", "re-run the search" or "find more" in the conversation gives one **Search again** card that does the same, rather than a card for each job board or search agent.
- **Check (or source) the top N:** a check or source step you moved on from short, or one that got stuck, shows **Check the top 5 →** (or **Source the top 10 →**) under it. It works on that step again for just the best options in the running: its goal becomes those, and its agent (or sua's checker) is given only them. N is your decide or narrow step's target, else 5. The step then reads "2 of 5 checked · top 5". A done-when like "… sourced for each" still means all of them.
- **Decide:** a decide step is yours. Its card's **Pick N… →** opens **Decide…**, and nothing runs. Picking there, or with **Pick** on options, marks the step done ("2 chosen").
- **A closed conversation comes back:** when a step finishes or stops short and the notebook's conversation was dismissed or resolved (by you, or cleared from Today), sua reopens it as waiting on you, so the step's message and its cards show under **need your reply**. A conversation that's still open keeps its status.
- **One queue for the header and the conversation:** the header's buttons and the conversation's cards are two ways to answer the same request, the step's card waiting in the conversation.
  - **Pressing a header button uses that card.** **Next step**, **Continue**, **Try again**, **Move on**, **Search again** and **Update all** on the page take the card that's waiting (or add one) and run it. The conversation then says what happened ("✓ you, from the notebook"), with the same words the page flashes, including why it couldn't start.
  - **Each pause leaves one card.** When a step pauses, its card waits: **Continue**, or **Move on** and **Try again**. A card asking the same as a newer one goes ("A newer card asks the same.").
  - **Cards that no longer apply go, with why.** A card goes when its step moved on, started from the page, the steps changed, or the notebook closed: "The notebook has moved on from this.", "The notebook is already working on it." This also happens when you open the notebook, so an older conversation catches up. In the conversation, a run of cards the notebook let go folds into one quiet line ("3 step cards the notebook moved past ▸"); open it to see them and why each went. Cards you skipped yourself stay as they are.
  - **sua's own step cards are tied to the step as it is** when sua proposes them, and it doesn't propose one while a step runs. Replying to sua leaves the step's card waiting (other cards are still replaced by your reply).
  - **A Continue that can't start the next step leaves the step met.** For example, the next step has no checks, or its agent can't do that kind of step. The reason shows on the page and on the card, and the same card isn't put back each time you open the notebook. Fix the step, then press Next step again.

**When it's working.** While a step or a pass runs, or sua is doing something for the notebook in the background (finding photos, labelling facts for filters, getting listing photos, adding a run), the header says so with a pulsing dot ("Running step 2 of 4 · Finding photos…"), the running step's number turns, and the page refreshes until it's quiet. The header also catches up on its own when a step starts, pauses or gets a new card from the conversation, so its buttons always match the card waiting there. It holds off only while you're typing (a box with something in it); a box that just has focus, like the conversation's after you send, doesn't stop it. A notice from a button ("Working on Write up the field now; I'll say here when it's done") isn't shown again when the page catches up. If sua restarts while a step runs, that step stops there ("stopped by a restart"), keeping what it found. sua says so in the conversation, and **Try again** and **Move on** wait.

### sua's checker

A check step with no agent of its own uses sua's checker (`notebook-checker`, a built-in agent). It needs the notebook to have checks ("Sells enterprise software", "Why people buy is quoted from a customer case study").

1. **It takes 8 options per run**, best first: the ones still missing a check, each with its facts, sources and notes, and the checks it still needs.
2. **A model judges each check from the option's own facts and notes** as met, not met or unknown, with no web, so it's quick. A check that compares the option with something the notebook wasn't given ("Required qualifications match the profile", with no profile in the notebook) is **not given**: it is never ticked, isn't sent to the web (no page has it), and the step's note says so ("2 couldn't be judged (the notebook wasn't given what they compare against)"). For met and not met it must give a quote of 15+ characters copied word for word.
3. **Only the checks still unknown go to the web**, through `research-fanout` (see [agents](agents.md#research-that-takes-a-while-research-fanout)): one small research run per option, five at a time, each opening up to 2 pages, starting with the option's own. Each answer comes with the page and the words that show it. If that research fails, the step keeps what the facts settled. Each web answer is filed against the option it was asked about, even when the option's name is long or has a dash in it, so its checks don't stay open run after run.
4. **Code confirms each quote** in the page it cites, or in the option's own notes and facts (as the model saw them, `"Employees":777`, or as `Employees: 777`). Only a confirmed quote counts:
   - **met:** the check is ticked on the option;
   - **not met:** the option is ruled out, with the quote as the reason (`Fails "Sells enterprise software": "hand tools for hobbyists"`). An option you've chosen isn't ruled out: the failed check is a note on the notebook (once per check), it shows on the option as ✗ "fails; you kept it", and it counts as checked, so the step can finish. The decision stays yours;
   - **unknown, or a quote it couldn't find word for word:** the check stays open for the next try. It's never guessed.
5. **A second look, by screenshot**, for a "met" whose quote wasn't in the page as downloaded (a page that only shows its text in a browser): up to 4 such pages a run get a [screenshot](tools/web-screenshot.md) at the same time (one small `notebook-look-one` run per page, so four pages take about as long as one), read by a model that can see it. One it sees there is ticked, with an **evidence** entry, "Seen on a screenshot: *check*", giving the words, the page and the screenshot (`/runs/<id>/files/<name>.png`). A screenshot never rules an option out. A site that refuses automated reading (a 401, 403 or 429, or a bot-check page such as Cloudflare's "Just a moment...", as G2 and Crunchbase do) is spotted by code when the page is downloaded: it gets no screenshot (a browser is refused too), and it's named in the run note ("g2.com and crunchbase.com refused automated reading, so their pages couldn't be checked"), so it's clear why its check stays open.

The step runs again while each run gets further, up to 3 times per press, so a long list takes a few presses. The run note says what happened ("2 checks met, 1 ruled out on a check").

### sua's finder

A find step with no agent of its own uses sua's finder (`notebook-finder`, a built-in agent). One search asked to cover everything (four job boards, each posting opened and checked) runs out of turns, so the finder splits it up:

1. **It plans 3 to 5 narrow searches**, each covering ground the others don't: for jobs, one per job board (Greenhouse, Lever, Ashby, Workday) plus the open web; for cars, one per listings site; for products, one per store. The plan says where and how to look, never what it will find. It's given the options the notebook already has, as short "name: link" lines, so it doesn't look for them again.
   - **It never searches on something it wasn't given.** When the notebook refers to something it doesn't contain ("matched to my LinkedIn profile", with no profile in the notebook), the plan says what is missing and plans nothing. Code checks every plan before a search runs (`vet`): a plan that says it needs something, or whose searches carry blanks such as `"[target role]"`, `<location>` or `TBD`, runs no search at all. The step stops after that one try with what it needs ("Nothing was searched: it needs your LinkedIn profile or résumé, and the notebook doesn't have it. Nothing was guessed."), files nothing, and counts no search. The notebook then [asks you for it](#when-it-needs-something-from-you) at the top of its page: paste it, or go on without it. Each search is also told that who the notebook is for comes only from the notebook's own words, never from anything else it knows or can reach.
2. **The searches run 3 at a time** (a parallel `loop`, [flows.md](flows.md)). Each is its own small run (`notebook-find-one`, 8 turns) that searches, opens up to 4 candidates' own pages (or a job board's JSON API, one call for every opening with pay) and returns each with its facts by the notebook's fields, a quote from its page, and why it fits. One that runs out of turns answers with what it found; one that fails doesn't sink the others. A **near miss**, the right thing that misses one limit by a little ("62 miles away; the limit is 50"), comes back too, up to 3 per search: it's filed ruled out with that reason, so you can see what's close and press **Reinstate** on one you'd take anyway. One that's sold, gone or misses by a lot is still skipped.
3. **Code files what they found**, as they found it: one option per page (the same posting found twice is one option), facts only for the notebook's fields, nothing already in the notebook, long titles cut at a word. It adds a note saying where it looked and what each search found ("Searched 5 places at once: Greenhouse (2), Lever (1), Ashby (0), Workday (1), Open web (2). Nothing new from Ashby."), and the notebook's Where it looked shows each search.

4. **A notebook that ends in a written answer or plan also learns.** Its brief says so, and 1 or 2 of the searches are *learn* searches: they look for pages that explain (how it works, the steps, what to weigh, the rules), from regulators, official bodies and reputable guides first. Each page found is filed as **evidence** with its page and a sentence copied from it, not as an option, and counts in that search's number ("Ladder guidance (3)"). The same page found again isn't filed twice. The write step's writer reads these pages alongside the options and cites them by id, so an answer can rest on a guide as well as on the accounts it found; on the Answer page a finding's source links to the page itself. A question with only pages that explain (no options) can still be answered. For a question or a plan, the drafter writes the last done-when as what's written ("A rubric for the $25,000 written"), not a decision.

On the job notebook it found 6 new roles in about 3 minutes on the first try, where one search had come back empty.

### "Find me X and recommend one": a recommendation

Ask sua to choose ("find vintage jerseys in size M under $125 and recommend one to buy and a runner-up", "which standing desk should I get") and its plan ends with a write-up that picks, with no decide step waiting on you ([ADR-0119](adr/0119-recommendations.md)). Five things differ from a shortlist you pick from:

1. **It states what it assumed.** When the ask leaves out a limit a buyer has to settle (size, budget, era), the draft says what it assumed in its place. Each one is kept as a limit that starts "Assumed:", so every step reads it, the page shows it, and sua's first message lists them and asks you to correct any that's wrong. From Claude, `sua-ask` is told to ask you for those limits first.
2. **It searches by variant and doesn't stop at its count.** Every find try makes five searches, split by the variants of what you asked for (the players or models, the makers, the eras, the size written the ways sellers write it) before by site. Once it has its count it makes one more pass for better ones, by variants it hasn't searched, and another while a pass adds any that fit (three tries at most). A search for five jerseys once stopped at six, one search short of the cheapest.
3. **Facts first, ranked once.** The searches note what each page shows and write a seller's "authentic" or "1990s" as the seller's claim. They never call one a pick or a runner-up: ranking happens once, in the write-up.
4. **Sold prices come with the listings.** One of the searches looks for what ones like these sold for (sold or completed listings, auction results, price guides) and files each with its price and sale date, marked "Sold:". The write-up keeps them in a part of their own, apart from asking prices. When none were found it says so: "No sold prices were found, so the prices here are asking prices only."
5. **The answer leads with the decision, and rates two things.** **The pick** comes first: Buy, Runner-up and Skip, each with a reason and what isn't confirmed about it. Then **Compared**, a table with price with shipping, size and measurements, condition, the evidence it's what it claims, and the date it was checked. The buy and the runner-up have to be options still in the running; code drops a pick that isn't. How sure it is comes in two parts: the recommendation's (the answer's own) and the facts', which the basis names apart. Code lowers the recommendation's from what's open about the buy: the notebook's checks it hasn't passed, and what the writer listed as unverified. One open thing is medium at most; two or more is low. An answer once said "fairly sure" with the pick's availability and era both unconfirmed.

**A step that can't start is skipped, not waited on.** A look-up step with no agent, or a check with nothing to check, used to stop the notebook at a Continue card. Straight through, when a write-up comes later, sua now marks it skipped, files a note that starts "Not done:" (the writer reads notes, so the answer says what's missing), says so in the conversation, and starts the next step. A writer that fails or times out gets one more try before it stops. From Claude, `sua-show` on an answer that has stopped says so, with why, instead of offering to wait.

**Steps are checked before the run starts.** At a run's first step, sua looks at every later step for an agent that can do it. One that has none is said in the conversation then ("Before I start: step 3 can't run…"), not when the run gets there. A look-up or a check with steps after it is skipped when reached, with a "Not done:" note. Any other step is marked as unable to start, and the answer reads **waiting on you** with the reason once the run reaches it. Pressing **Next step** or **Continue** on a look-up or check that can't start skips it and goes on, where it used to answer "This step needs an agent" and stay put.

## Coming next

- **Start any notebook from sua:** sua starts one from a template today; "start a notebook to research X" without one still opens **New notebook**.
