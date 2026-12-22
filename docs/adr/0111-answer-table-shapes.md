# 0111. A table can say how a page draws it: before → after rows, ✓ ○ ✗ checks, or chips

- Status: accepted
- Date: 2026-12-22

## Context

With folds in place (ADR-0110), the parts left open were still grids of sentence-long cells:
- a site review's changes;
- the case for a line;
- proof and a buyer's questions;
- a list of terms.

DESIGN.md says to show it, not box it. A count like "2 of 3 backed" would flatter an answer whose backing is only the page's own word.

## Decision

- **A table, not new kinds.** An answer's `table` part may carry a `shape`, and each row a `mark`. Everything that reads tables (the brief, print, text copies, corrections) keeps reading a table. Only the page draws the shape.
  - **`compare`:** numbered rows. What it says now is muted, then →, then what to say instead in bold. Why is one press away.
  - **`checks`:** one line per row, marked by how it stands, in words, never a score:
    - ✓ an outside source;
    - ○ only the page's or subject's own word, or one click away on its site;
    - ✗ nothing backs it, or not answered.
  - **`chips`:** a list of words, the ones not explained first, marked ✗ or ✓.
- **Marks are kept honest in code.**
  - A row marked `outside` with nothing cited becomes `own`.
  - On a site review, an `outside` row that cites only the page's own read becomes `own`.
- **Who sets the shapes:**
  - A site review sets them itself: the changes compare; proof and questions check; jargon chips.
  - Answers written before this get their shapes from their keys and cells when shown.
  - The writer may give a case table `shape: "checks"` and a rewrite `shape: "compare"`.

## Consequences

The open parts of a site review read as lines with a verdict each. A writer's case for a line becomes one ✓ ○ ✗ list, not several tables saying the same. The first screen comes next.
