# free-photo

Finds a photo of a thing that anyone may share with a credit, and keeps it with the run. The [answer poster](../notebooks.md) uses it when the question named no page.

```yaml
- id: photo
  type: shell
  tool: free-photo
  toolInputs:
    query: "hot dog"
```

## What it keeps

It searches [Wikimedia Commons](https://commons.wikimedia.org) and keeps the first result that is all of these:

- **Free to share with a credit:** CC0, public domain, CC BY or CC BY-SA. Non-commercial (NC) and no-derivatives (ND) licences are never used.
- **A photo:** JPEG or PNG, and not a logo, map, diagram, drawing, chart, sign or menu.
- **Big enough for a poster:** at least 1000×600, and not a thin strip.

It fetches the photo at 1600px wide and keeps it as a PNG, like a screenshot. A drawing puts it in with `<image href="run:FILE" …/>`.

The search runs in code, with no model, so it costs nothing beyond the fetch.

## Inputs

| Input | Meaning |
|---|---|
| `query` | What to find a photo of, in a few plain words (`hot dog`, `espresso machine`). |

## Outputs

| Output | Meaning |
|---|---|
| `file` | The photo's name with the run (`photo-1.png`), or empty when none fits. |
| `credit` | The credit line to show with it: `Photo: <author>, CC BY-SA 4.0, via Wikimedia Commons`. |
| `licence` | The photo's licence. |
| `page` | The photo's page on Commons. |
| `title`, `width`, `height`, `path` | Its Commons title, its size, and where it is on disk. |

When nothing fits, `file` is empty and `result` says so. That isn't an error: draw the thing instead.

**Show the credit.** These licences let anyone share the photo only with its credit. The answer poster checks that the credit is on the drawing word for word.
