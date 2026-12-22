# Templating reference

This page defines the template variables sua substitutes into node commands and prompts at run time.

- Agents declare nodes; nodes declare dependencies.
- At run time, each node's body is substituted with values from **agent inputs** (supplied at `sua workflow run --input`) and **upstream node outputs** (the stdout of each `dependsOn` node).
- Two syntaxes coexist: **`{{handlebars}}`** for llm-prompt prompts, **`$ENV_VARS`** for shell commands.

## Agent-level inputs

Passed to `sua workflow run <agent> --input KEY=value`.

| Node type | Syntax | Example |
|---|---|---|
| `llm-prompt` | `{{inputs.KEY}}` | `Summarise the {{inputs.TOPIC}} headlines.` |
| `shell` | `$KEY` (as regular env var) | `curl -s "$BASE_URL/items"` |

Every `{{inputs.X}}` reference must match a declared input on the agent — typos fail the schema at save time.

## Upstream node outputs

Every node in the current node's `dependsOn` list exposes its stdout under `upstream.<id>`.

| Node type | Syntax | Example |
|---|---|---|
| `llm-prompt` | `{{upstream.<nodeId>.result}}` | `Summarise: {{upstream.fetch.result}}` |
| `shell` | `$UPSTREAM_<NODEID>_RESULT` (uppercase, hyphens → underscores) | `echo "got: $UPSTREAM_FETCH_RESULT"` |

Notes:

- `upstream` is a **reserved keyword**, not a placeholder for an agent name.
- `<nodeId>` is the upstream **node's id**, scoped to the same agent.
- `.result` is the **full stdout as a single string**. No sub-paths today — for structured access, emit JSON and parse it downstream (`echo "$UPSTREAM_FETCH_RESULT" | jq .count`).
- A node can only reference upstreams it declares in `dependsOn`. Unknown references fail the schema.
- **Big results.** A result over 32 KB is too big to pass whole in a shell node's environment: `$UPSTREAM_<ID>_RESULT` holds the first 32 KB and `$UPSTREAM_<ID>_RESULT_FILE` names a file with all of it. `{{upstream.<id>.result}}` in a prompt is not cut at 32 KB — it reads that file, up to 256 KB, since the prompt doesn't travel through the environment.
- Look-alikes such as `{{nodes.<id>}}`, `{{steps.<id>}}` or `{{upstream.<id>}}` (no `.result`) are never substituted, so they'd reach the prompt as literal text. When `<id>` is a node in the agent, saving fails with a message pointing at `{{upstream.<id>.result}}`.

### Shell helpers (Python)

A shell step written in Python can import the shipped helpers, which are on
`PYTHONPATH` for every shell step (`agents/examples/lib/sua_helpers.py`):

```yaml
command: |
  python3 - <<'PY'
  from sua_helpers import upstream, upstream_json, last_json, emit
  plan = upstream_json("plan", {})
  reply = last_json(upstream("research"), "found", "summary") or {}
  emit({"items": plan.get("items", []), "found": reply.get("found", {})})
  PY
```

| Helper | Gives |
|---|---|
| `upstream("step-id")` | The step's whole result as text; past 32 KB it reads `$UPSTREAM_<ID>_RESULT_FILE`, so nothing is cut short. |
| `last_json(text, *keys)` | The object a model's reply carries: the reply itself when it's one JSON object, else the last top-level object in it (words around it are fine). With keys, only an object that has one of them (a nested one when no top-level object has them). |
| `tagged_json(text, tag)` | The JSON inside `<tag>…</tag>` in a reply. |
| `upstream_json("step-id", default)` | The result as JSON, else the last object in it, else `default`. |
| `upstream_outputs("step-id")` | The step's structured outputs as a dict. Past 32 KB they're passed in a file (`$UPSTREAM_<ID>_OUTPUTS_FILE`) instead of the environment; this reads either. `{{upstream.<id>.<field>}}` in a prompt reads the file too. |
| `as_obj(value, *keys)` | A sub-run's answer as an object, whether it came back as one or as text. |
| `emit(obj)` | The step's result, printed as one line of JSON. |

Use them instead of pasting your own copies, so a fix reaches every agent.
The `shell-steps` [skill](skills.md) teaches the builder and analyzer the same.
`PYTHONPATH` can't be set from inputs or variables; only this directory is put
on it.

## What the executor guarantees today

For every node, the runtime provides:

- **Shell nodes:** `$UPSTREAM_<ID>_RESULT` per declared upstream + `$<INPUT_NAME>` per declared agent input. The rest of the env is filtered to the `envAllowlist` plus the node's explicit `env:` + `secrets:` lists.
- **`llm-prompt` nodes:** `{{inputs.X}}` and `{{upstream.X.result}}` interpolated in the prompt before the call. `allowedTools` gates which tools the model can invoke.

## Execution vocabulary — current surface

What's available today:

```
{{inputs.<NAME>}}              # agent-level runtime input (llm-prompt)
$<NAME>                        # same, as env var (shell)
{{upstream.<nodeId>.result}}   # upstream stdout (llm-prompt)
$UPSTREAM_<NODEID>_RESULT      # same, as env var (shell)
```

That's it. Everything else the executor knows is not yet addressable from a template.

## Global variables

Non-sensitive, project-wide values. Set via `/settings/variables` or `sua vars set NAME value`.

| Node type | Syntax | Example |
|---|---|---|
| `llm-prompt` | `{{vars.NAME}}` | `Publish to {{vars.SLACK_CHANNEL}}` |
| `shell` | `$NAME` (same as inputs — env var) | `echo "deploying to $DEPLOY_ENV"` |

Variables lose to agent inputs with the same name, so agents can selectively override.

## Tool-declared outputs

A user tool can declare typed outputs in its YAML; the runtime extracts them from the tool's result. See [Tool reference](tools.md) for the schema.

Downstream nodes reach those fields via the same `{{upstream.<id>.<field>}}` shape. Example — the `csv-to-chart-json` builtin emits `data_json`, `labels`, `values`, `series`, `cohorts`:

```yaml
- id: parse
  tool: csv-to-chart-json
  toolInputs:
    csv: "{{inputs.CSV_TEXT}}"
    shape: simple

- id: chart
  tool: modern-graphics-generate-graphic
  dependsOn: [parse]
  toolInputs:
    layout: bar-chart
    data: "{{upstream.parse.result}}"     # the stringified JSON
```

For shell downstream nodes, an upstream's outputs come as one JSON object in `$UPSTREAM_<NODEID>_OUTPUTS` (left out when it's too big for the environment); read a field from it, as in `json.loads(os.environ['UPSTREAM_LOOK_OUTPUTS'])['visible']`.

## Output widget placeholders

Output widgets use the **same extractor** (XML tag or JSON key) but a different template syntax — `{{outputs.NAME}}` and `{{result}}`. See [Output widgets](output-widgets.md) for the full reference.

Run output is extracted first, HTML-escaped, then substituted into the (sanitized) template. A `{{…}}` placeholder in text also draws the value's inline Markdown (links, bold, italic, code), so an agent's answer with `[a source](https://…)` shows a link; in an attribute it stays the plain value. The AI-generated `ai-template` widget is the primary consumer.

## Quick reference

```
{{inputs.<NAME>}}              # agent-level runtime input (llm-prompt)
$<NAME>                        # same, as env var (shell)
{{vars.<NAME>}}                # global variable (llm-prompt)
$<NAME>                        # same — inputs win if the name collides (shell)
{{upstream.<nodeId>.result}}   # upstream stdout (llm-prompt)
$UPSTREAM_<NODEID>_RESULT      # same, as env var (shell)
{{outputs.<NAME>}}             # output widget placeholder (ai-template widgets only)
{{result}}                     # raw run output (ai-template widgets only)
```

## Related

- [Agents reference](agents.md) — declaring `inputs:` on an agent
- [Tools reference](tools.md) — declaring `outputs:` on a tool
- [Output widgets](output-widgets.md) — `{{outputs.*}}` and the AI template flow
