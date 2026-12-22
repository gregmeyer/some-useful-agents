# web-screenshot

Take a **picture of a web page** as a browser shows it, and keep it with the run. Use it as proof of what a page said on the day, or when a page's text can't be read (an image-heavy page, a chart, a layout). To read a page's text, use [`web-fetch`](web-fetch.md).

## Inputs

| Name | Type | Required | Description |
|---|---|---|---|
| `url` | string | yes | Absolute `http(s)` URL of the page |
| `full_page` | boolean | no | The whole page (`true`, cut at 8000px tall) or just the first screen (`false`, the default) |
| `width` | number | no | Browser width in px, 320–1920 (default 1280) |
| `find` | array | no | Up to 8 phrases to locate on the picture, in the page's own words |
| `phone` | boolean | no | Also the first screen on a phone (390 wide), as a second picture |
| `outline` | boolean | no | Also the page's outline and all its words. The page is scrolled through first. |
| `linked` | number | no | With `outline`: also read up to this many (at most 5) pages it links to on the same site, one level deep, as text only (default 0). See [Linked pages](#linked-pages). |
| `timeout` | number | no | Timeout in seconds (default 30) |

## Outputs

| Name | Type | Description |
|---|---|---|
| `url` | string | Final URL after redirects |
| `title` | string | Page title |
| `file` | string | The picture's name with the run (`<node>-<n>.png`) |
| `path` | string | Where the picture is on disk |
| `width`, `height` | number | Picture size, px |
| `status` | number | HTTP status of the page |
| `found` | array | Each phrase from `find` that shows on the picture: `{text, x, y, width, height}` in the picture's pixels |
| `visible` | string | The words on the first screen, in page order, one piece per line |
| `phone_file`, `phone_visible` | string | With `phone`: the phone picture's name with the run, and the words on its first screen |
| `outline` | array | With `outline`: headings `{kind: heading, level, text, y}` and calls to action `{kind: action, text, y, href}`, top to bottom (at most 80) |
| `text` | string | With `outline`: all the page's words as a visitor reads them (up to 60,000 characters), what a quote from the page is checked against |
| `linked` | array | With `linked`: the pages read beside it, each `{url, label, kind, title, text}`, or `{url, label, kind, error}` when one couldn't be read |
| `linked_text` | string | With `linked`: those pages' words, each under its label, kind and address |
| `notes` | array | What got in the way and what was done ("Declined a cookie banner (nothing accepted).") |
| `wall` | string | `login`, `bot-check` or `refused`, when a wall stopped it (with `error`) |
| `error` | string | Plain-English failure reason, or null on success |

`result` says what was taken and where it's kept: `Took a screenshot of https://… ("Title"): 1280×900px, kept with the run as research-1.png (/runs/<id>/files/research-1.png).`

## Reading a page as a visitor does

- **Loading:** it waits for the page to load, then briefly for it to go quiet, then a moment to settle. A page that keeps polling still gets read instead of timing out.
- **Browser:** it presents itself as an ordinary browser, so the site serves what its visitors see.
- **Scrolling:** with `outline` (or `full_page`), it scrolls through the page first, so sections that load or fade in as you scroll are in the picture and the outline. A model is shown the top 4,200px; the outline covers the rest, and a note says so.
- **Folded sections:** with `outline`, folded sections (an FAQ's answers: `<details>`, and buttons marked collapsed that say which part they open) are opened first, so their words are in `text`. At most 30 are opened. Links and forms are never touched.
- **Cookie banners:** declined when the banner offers that (reject, necessary only, close), and **never accepted**. A banner that can only be accepted is left in place, as a visitor sees it, and noted.
- **Walls:** a sign-in (a password box on the first screen, or a sign-in address), a bot check, or a page that refuses the visit (401, 403, 429) stops it, with the reason in `error` and the kind in `wall`. It never tries to get past one.
- **Phone:** with `phone`, the first screen is also taken as a phone shows it: 390 wide, with a phone's browser. The fold, the headline's wrap and the button can all differ from the desktop's.

## Linked pages

With `linked`, it also reads a few pages the page links to, for what the page itself may not say but its site does (ADR-0109):

- **One level deep:** only links on the page itself. A link found on a linked page is never followed.
- **The same site only:** `www.` or not. Never another site, a sign-in or sign-up, a legal page, a blog, careers, or a file.
- **By what a visitor goes for, at most 5:** pricing, customers (case studies, reviews), how it works (product, features), about, then questions (FAQ, help, security). Each kind gets its first link before any kind gets a second.
- **Text only:** each page is read as [web-fetch](web-fetch.md) reads it, up to 5,000 characters. There are no screenshots and no model calls, so it adds seconds, not dollars.

## Finding phrases on the picture

`find` lists phrases to locate, in the page's own words ("Manage multiple agents working in parallel"). Each one found comes back in `found` with the box it fills on the picture, so a drawing can ring or point at it exactly. The match ignores case and spacing. A phrase split across styled parts (a headline with one word in another colour) is found in the smallest element that holds it. A phrase below the picture isn't returned, and nothing should be drawn for it. `result` lists what was found and how to use the picture in a drawing: `<image href="run:research-1.png" …/>` (see [picture-from-svg](picture-from-svg.md#pictures-from-the-same-run)).

## Where it's kept

Each picture is a PNG in `<data dir>/run-files/<run id>/`, named for the node that took it. The run page shows a node's screenshots under its card (**Screenshots**), each opening full size; by address, `/runs/<id>/files/<name>` (signed in). A tool call outside a run (nowhere to keep it) says so and takes nothing.

## What the model sees

Called by a model, the tool also hands it the page to look at: the first screen, or for `full_page` the top of the page in up to 3 pictures of 1400px each (JPEG, so the text stays readable; a tall picture would be shrunk until it isn't). The kept PNG is the whole page.

- **claude** and **codex** get them as image content in the tool result.
- An **OpenAI-compatible provider** gets them only when it's marked `vision: true` in its settings (a model that can read images); the pictures follow the tool results as a message with `image_url` parts. Otherwise its result says the pictures weren't shown.

The pictures go to the model only: they're never kept in the run's outputs or its tool-call trace.

## Safety

- Every request the page makes is checked against private, loopback, link-local and cloud-metadata addresses (not only the first URL), so a redirect or a script on the page can't reach your network.
- Tool policies match it by its `url`, like `web-fetch` ([tool-policies.md](../tool-policies.md)).

## Needs a browser

It uses Playwright's headless Chromium, an optional dependency. Without it the tool says so and takes nothing; install it with:

```bash
npx playwright install chromium
```

## Example

```yaml
nodes:
  - id: research
    type: llm-prompt
    tools: [web-fetch, web-screenshot]
    prompt: |
      Read {{inputs.URL}}. If its text is thin or missing, take a screenshot of it as proof.
```
