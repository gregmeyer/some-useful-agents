# picture-from-svg

Turn an **SVG drawing** (one a model wrote) into a PNG picture kept with the run. It's how [Artboard illustrator](../../agents/examples/artboard-illustrator.yaml) makes its artboards: the model draws, this makes the picture. The picture shows in a conversation and on the run's page, and can be added to an answer ([notebooks](../notebooks.md#pictures-an-agent-made)).

## Inputs

| Name | Type | Required | Description |
|---|---|---|---|
| `svg` | string | yes | The drawing: one `<svg>…</svg>` with a `width` and `height` or a `viewBox`. A reply holding one is fine; the text around it (Artboard illustrator's `TITLE:`, `FORM:`, `LAYOUT:` and `PLAN:` lines) is ignored, except a `TITLE:` line when `title` is blank and a `FORM:` line when `form` is blank. |
| `title` | string | no | What it is, for the picture's caption |
| `form` | string | no | The artboard's form (`steps`, `hero`, `journey`, …), so the notes know whether numbers or frames belong |
| `draft` | boolean | no | Draw it to look at and get notes, without keeping a picture (default false) |
| `timeout` | number | no | Timeout in seconds (default 60) |

## Outputs

| Name | Type | Description |
|---|---|---|
| `title` | string | What it is |
| `graphic_path` | string | Where the picture is on disk, with the run (none for a draft) |
| `file` | string | The picture's name with the run (`<node>-<n>.png`; none for a draft) |
| `width`, `height` | number | The size it was drawn at, px (the PNG is twice that, so it stays sharp) |
| `notes` | array | What in the drawing breaks an artboard's rules, one sentence each; empty when nothing's found |
| `error` | string | Plain-English failure reason, or null on success |

`result` is the same as JSON (`{"title", "graphic_path", "file", "width", "height", "notes"}`), so a node that ends with it gives an output widget a `graphic_path` to show.

## Notes

Read from the drawing's text, not its picture, so they're cheap and exact but can't judge a pose or a composition. Each names one habit the [drawing-artboards](../../agents/examples/skills/drawing-artboards/SKILL.md) skill warns against:

- number badges on a board whose form isn't `steps`;
- the same person stamped with `<use>`;
- one shape drawn three or more times exactly alike;
- three or more matching rounded cards, unless the form is `steps`, `comparison`, `before-after` or a wireframe's own layout;
- more than three text sizes, text under 18px (scaled to a canvas 1600 wide), captions over 8 words, text placed past the canvas edge;
- text set straight on a picture (an `<image>`, such as a screenshot) with no solid shape behind it. A see-through wash doesn't count as a ground.

Notes never fail the run. They're there for the model to fix, or for a person reading the run.

## What the model sees

Called as a tool by a model, it also hands back the picture as drawn: one JPEG at the drawing's own size (an artboard's 1600×1000), like [web-screenshot](web-screenshot.md#what-the-model-sees)'s views. Claude and Codex get it; an OpenAI-compatible provider only with `vision: true`. So a model can draw, call it with `draft: true`, look at the picture and the notes, fix what's wrong, and reply with the final drawing. A draft keeps no file, so drafts don't pile up with the run's pictures. [Artboard illustrator](../../agents/examples/artboard-illustrator.yaml) works this way: its draw step has the tool, calls it once with `draft: true`, and fixes the drawing before its reply is made into the kept picture. Run as a step in a flow (not by a model), nothing is attached; the outputs are the same.

## Pictures from the same run

A picture the run already kept, such as a screenshot from [web-screenshot](web-screenshot.md), goes into a drawing by its file name: `<image href="run:research-1.png" x="…" y="…" width="…" height="…"/>`. So a drawing can show a page and mark it up (ring a sentence, add a callout), without the model fetching or pasting the picture. The reference is held aside while the drawing is cleaned, then replaced with the picture itself.

Only a picture of the same run, by its plain name, works: up to 4 in one drawing, each up to 4 MB. A name that isn't one of the run's pictures, or `run:` outside a run, is refused with the reason.

## What's taken out first

The drawing comes from a model, so before it's drawn: `<script>`, `<foreignObject>` and other embedded content go, as do event handlers (`onclick=` …), `javascript:` and any link or CSS `url()` that would fetch something. Only links within the drawing (`#id`) and inline PNG, JPEG, GIF or WebP pictures stay. A drawing over 400,000 characters, or with no size, is refused with the reason. It's drawn in the same headless browser as [web-screenshot](web-screenshot.md), at its own size up to 2000px wide.

## Where it's kept

As a PNG in `<data dir>/run-files/<run id>/`, like a screenshot: the run page lists it, `/runs/<id>/files/<name>` serves it (signed in). A call outside a run has nowhere to keep it and says so.
