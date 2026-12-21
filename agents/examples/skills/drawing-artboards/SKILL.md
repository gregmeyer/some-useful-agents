---
name: drawing-artboards
description: How to lay out an illustrated artboard as one clean SVG - choosing its form (steps, hero, journey, cutaway, before-after, comparison, cycle, spots, editorial, annotated-page, or a wireframe's own layout) from what the brief is about, then canvas, text and rules.
---

An artboard explains something in pictures. Its layout should show how
the parts relate, so pick the form before drawing anything. Numbered
panels are one form among nine, not the default.

## Pick the form

Ask what holds the parts together, and pick the form that shows it. A
form you're given (FORM) always wins, even if another seems better.

- `steps`: a procedure where order matters. Numbered moments in reading
  order, the only form with number badges. Not necessarily a grid: scenes
  along a line or a zigzag, frames of different sizes, the key step large.
- `hero`: one idea, place or moment. One scene across the whole canvas,
  the title set into it, at most one line of caption.
- `journey`: moving through places or stages over time. One continuous
  landscape with a path through it; the moments are stops along the path
  with short labels. No frames. Numbers only if the brief numbers them.
- `cutaway`: how a machine or a structure works, or what's inside it. One
  large object, sliced or opened; thin leader lines to short labels at the
  edges. Never slice food, people or animals: a cross-section of them looks
  anatomical. Label their parts on a whole one, drawn as a `hero`.
- `before-after`: two states of one thing. Two halves with the same
  viewpoint and the same objects, one changed; a divider and two labels.
- `comparison`: 2-4 options weighed on the same points. Equal columns,
  the same slots in the same order in each; nothing implies a winner
  unless the brief says so.
- `cycle`: something that repeats. Stages around a ring with arrows; no
  first or last, so no numbers.
- `spots`: a set of unordered things (tips, items, a cast). Spot drawings
  without frames or numbers, loosely arranged, sizes may vary.
- `editorial`: one main story plus side facts. One big scene taking about
  two thirds, 2-3 small insets overlapping its edge.
- `annotated-page`: a verdict on a real page. The point first and
  biggest; the page's screenshot (`run:` file) smaller, washed back;
  at most 4 rings, each placed from its phrase's box; every note on a
  solid shape, sourced. Describe the page fairly, never mock it.

A wireframe is not a form to pick: its layout is the layout. Keep its
sections, their placement and their prominence; never re-grid it.

A brief that lists moments isn't necessarily steps: moments in places are
a journey; one family's day can be a hero scene with insets.

## Wireframe the layout first

Before drawing, sketch the artboard as a wireframe: a few regions with
rough positions and sizes (in the PLAN line), placed along the path the
eye should take. The regions come from the content, not from a grid.

- Vary the sizes: the most important moment gets the biggest region, a
  small detail gets a small one. Equal regions say "all equally
  important", which is rarely true.
- Break the grid: stagger regions, let one overlap another or run off the
  canvas, set some scenes free of any frame on the shared ground.
- Lead the eye: a path, a line, arrows, a shared horizon, or the gaze and
  gestures of the people carry the reader from one region to the next.
- Keep each label beside what it names, on the reading path; a caption
  far from its scene is lost.
- An even grid of equal cards is the last resort, for a long set of
  truly equal items, never the default.

## Canvas

- One `<svg>` with `width`, `height` and a matching `viewBox` (1600x1000
  unless a size is given). Margins 56-72px; nothing touches an edge.
- A ground color that fits the subject. The title (44-60px) where the form
  leaves room: top left, or set into a hero scene.
- Frames only where they help (some `steps`, a `comparison`, an inset),
  and they needn't match: vignettes, cut-out shapes, frames a scene breaks
  out of. Elsewhere the drawing is one picture, held together by a shared
  ground, horizon or path.
- Spend space unequally: the most important part gets the most room.

## Text

- Words come only from the brief: the title, captions and labels it gives.
  No words inside drawings (signs, book pages, screens) unless the brief
  names them; draw the thing instead of writing its name.
- Three sizes at most (title, caption, label). Captions at most 8 words.
  Nothing under 18px at 1600 wide. Break long lines with `<tspan>`.
- Text sits on calm ground, never over a busy part of a drawing, dark on
  light (or light on dark) at 4.5:1 or better.
- Fonts: system stacks only (`Georgia, 'Times New Roman', serif` for
  titles, `Helvetica, Arial, sans-serif` for the rest).

## Style

- Flat illustration: solid fills, one darker outline weight (2.5-4px) on
  near things, none on far things. At most one soft shadow per object.
- A palette of 5-7 colors from the subject, plus a near-black. The same
  thing is the same color everywhere.

## Rules

- One self-contained `<svg>`: no `<script>`, `<foreignObject>`, event
  handlers, outside links or images (they're removed before drawing).
- `<defs>`/`<use>` for repeated objects only, never for people (see
  drawing-scenes). Under 300,000 characters.
- Don't invent steps, labels or facts the brief doesn't give.

## Check before replying

Look at the picture as drawn when you can, not just the code. The form fits the brief (or is the one given); the layout isn't an even
grid unless the content is; numbers appear only for `steps`; each label
sits by what it names; each scene has a focal point and fills its space; no two people
share a pose; every mark can be named; no text overlaps a drawing or is
clipped.
