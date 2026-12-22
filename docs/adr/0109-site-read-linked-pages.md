# 0109. A site read glances at up to five linked pages, one level deep, as text

- Status: accepted
- Date: 2026-12-22

## Context

The site reader (#1356) reads one page: the one the question names. A site keeps much of what a buyer asks about on other pages: pricing, customers, how it works, an FAQ. On linear.app, the read recorded "no pricing" and the review advised saying what "Get started" costs, while **Pricing** sat in the page's own menu. For a site with several pages, "missing" was often wrong: the thing was one click away.

## Decision

- **The read glances at a few linked pages beside the page, never instead of it.**
  - The capture keeps the page's links.
  - Code picks at most **five**, on the **same site**, and only **one level deep**: links on the named page, never a link found on a linked page.
  - They're picked by what a visitor goes for, in this order: pricing, customers, how it works, about, questions. Each kind gets its first link before any kind gets a second.
  - Sign-in, legal, blog and careers pages, files and other sites are never read.
- **Text only.** Each linked page is fetched as web-fetch reads it, up to 5,000 characters. There are no screenshots and no model calls, which keeps the cost to seconds and a few thousand tokens.
- **The read stays about the named page.** The first screen, observations, what works, the call to action and the jargon must quote the named page. Only proof and the answers to a buyer's questions may come from a linked page. Code checks the quote there and records which page (`on`).
- **One click away is not missing.**
  - The read says where pricing or social proof is (`has.foundOn`). Code keeps a page there only if it's one the read actually glanced at.
  - The review shows such things as "one click away (Pricing)".
  - The writer may still suggest bringing something onto the page, but never says the site lacks it.
- **What it read is said.** "What the read couldn't see" lists the linked pages it glanced at and any it couldn't read, and says nothing further away was read.

## Consequences

- **The size limit is handled.** A page's words plus its linked pages easily pass 32 KB. Outputs that size used to be left out of the next step altogether, so the check had no page to check against, and a prompt's `{{upstream.look.text}}` came out empty for any long page. They're now passed in a file (`UPSTREAM_<ID>_OUTPUTS_FILE`), which the shell helpers and prompt templates both read.
- **The read step refreshes the site reader** from the bundled copy before it runs, as the poster does, so a change to the read reaches every install.

- A review of a multi-page site no longer calls things missing that are one click away, and proof found on a customers page counts.
- A sixth useful page, or one two clicks away, is never read. That's deliberate, to keep a read's cost flat. A site whose pricing sits two levels down still reads as "not found on the pages it glanced at", and the review says which pages those were.
- The pages are read as text. Their layout and first screens aren't judged; that's the named page's job.
