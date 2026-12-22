import type { Provider, SpawnNodeFn, RunStore, SecretsStore, AgentDefinition, AgentStore, ToolStore, VariablesStore, LlmSettingsStore, PacksStore, DashboardsStore, LayoutHintsStore, BlockedImgHostsStore, InboxStore, IntegrationsStore, PlannerTelemetryStore, PlannerLoopStepLogStore, PlannerMemoryStore, AgentMemoryStore, OutcomeStore, OnRunCompleteInfo, LoadBehaviorsResult } from '@some-useful-agents/core';
import type { BackgroundTasks } from './lib/background.js';
import type { SecretsSession } from './secrets-session.js';
import type { InboxEventBus } from './lib/inbox-event-bus.js';

/**
 * Shared resources a request handler needs. Built once in
 * `startDashboardServer` and attached to the Express app via `app.locals`.
 * Keeps route modules free of construction concerns.
 */
export interface DashboardContext {
  /** Canonical bearer token, read from ~/.sua/mcp-token at startup. */
  token: string;
  /** Loopback host/origin allowlist for the bound port. */
  allowlist: Set<string>;
  /** Expected Host header's port (for loopback checks). */
  port: number;
  /**
   * Provider used to submit "Run now" POSTs (v1 single-node agents) and to
   * cancel runs. Defaults to LocalProvider; the CLI injects a TemporalProvider
   * when started with `--provider temporal`. v2 DAG agents bypass this and run
   * in-process via executeAgentDag regardless of provider (see ADR-0013).
   */
  provider: Provider;
  /**
   * v2 DAG node-execution backend. Set when the provider is Temporal (built via
   * `provider.createSpawnNode()` at startup); undefined for local. Every
   * `executeAgentDag` call passes it as `deps.spawnNode` — undefined ⇒ the
   * executor's in-process spawner. This is how v2 DAGs run on Temporal workers
   * while orchestration stays in the dashboard (B1b).
   */
  workflowSpawnNode?: SpawnNodeFn;
  /**
   * Temporal connection config (shown read-only on /settings/temporal). Set by
   * the CLI from sua.config.json; the worker uses these same values.
   */
  temporal?: { address: string; namespace: string; taskQueue: string };
  /**
   * The local model server (`daemon.model` in sua.config.json), started and
   * stopped from /settings/llm. Set by the CLI; undefined when not configured.
   */
  modelService?: { command: string; args?: string[]; healthUrl?: string };
  /**
   * Run-failure hook passed into every executeAgentDag call. Raises an inbox
   * conversation when a Temporal run fails so the triage agent sees it (B1c).
   * Undefined when there's no inbox store.
   */
  onRunFailure?: (info: { run: import('@some-useful-agents/core').Run; failedNodeId?: string; errorCategory?: string }) => void;
  /**
   * Post-run observer passed into every executeAgentDag call for a
   * user-initiated run. Detects the outcome (deterministic — no LLM judge on
   * the dashboard path) and, when a run completed but MISSED its declared
   * outcome, raises an inbox thread. No-ops for agents with no `outcome:`
   * block, so it is safe to pass everywhere. Undefined when there's no
   * outcome store.
   */
  onRunComplete?: (info: OnRunCompleteInfo) => Promise<void>;
  /**
   * Record-only variant: detects and stores the outcome but never raises an
   * inbox thread. Used for runs that ARE inbox actions — their thread already
   * exists, and raising from inside it would spawn a parallel conversation
   * about the same work. Verification still needs the record, hence recording
   * rather than skipping detection entirely.
   */
  onRunCompleteQuiet?: (info: OnRunCompleteInfo) => Promise<void>;
  /** Outcome records for finished runs. See docs/outcome-detection.md. */
  outcomeStore?: OutcomeStore;
  /** Run store reader for /runs and /runs/:id. */
  runStore: RunStore;
  /**
   * v2 DAG-agent store reader. Dashboard prefers v2 agents when an id is
   * present in both the YAML loader and the store (migrated agents). For
   * v0.13 this is the read path; editing lands in v0.14.
   */
  agentStore: AgentStore;
  /** Loads v1 agents on each request (no cache; cheap from YAML). */
  loadAgents: () => { agents: Map<string, AgentDefinition>; warnings: Array<{ file: string; message: string }> };
  /**
   * Agent Behavior spec discovery (https://www.agentbehavior.dev/).
   *
   * OPTIONAL on purpose: every existing test fixture builds a context with
   * `as unknown as DashboardContext`, and making this required would break all
   * of them for a read-only page. Absent → /behaviors renders an explanatory
   * empty state instead of a 500.
   *
   * NOTE this reads `.agents/behaviors` (dotted), which is unrelated to
   * `loadAgents` above and to this project's own `agents/` directory.
   */
  loadBehaviors?: () => LoadBehaviorsResult;
  /** Secrets store for "declared + set / missing" badges. */
  secretsStore: SecretsStore;
  /**
   * Write-capable secrets session. Adds a passphrase cache on top of
   * the raw store so /settings/secrets can unlock once per process
   * rather than prompting per write. Memory-only, never persisted.
   */
  secretsSession: SecretsSession;
  /**
   * On-disk path to the MCP bearer token file. Used by the "rotate
   * token" endpoint on /settings/general.
   */
  tokenPath: string;
  /**
   * Run-history retention in days. Read-only for v0.15; editing
   * sua.config.json from the dashboard is a v0.16 item.
   */
  retentionDays: number;
  /**
   * Path to the run DB. Displayed on /settings/general so users know
   * where sua is writing.
   */
  dbPath: string;
  /**
   * Path to the encrypted secrets file. Displayed on /settings/general
   * and used to re-derive the secrets session if needed.
   */
  secretsPath: string;
  /** Path to the global variables JSON, if configured. Passed to durable runs. */
  variablesPath?: string;
  /**
   * Rotate the MCP bearer token. Defaults to `rotateMcpToken(tokenPath)`;
   * tests inject a stub that doesn't write to `~/.sua/mcp-token`.
   * Mutating callers must also update `ctx.token` so the auth
   * middleware's constant-time compare sees the new value.
   */
  rotateToken: () => string;
  /**
   * v0.16+: tool store for user-defined tools. Built-in tools are resolved
   * from the in-memory registry; user tools come from this store.
   */
  toolStore?: ToolStore;
  /** When true, the dashboard allows POSTs that would execute community shell. */
  allowUntrustedShell: Set<string>;
  /**
   * v0.17+: global variables store. Plain-text, non-sensitive values that
   * are available to every agent at run time. Surfaces in the palette
   * autocomplete and the /settings/variables tab.
   */
  variablesStore?: VariablesStore;
  /**
   * v0.24+: LLM provider config + fallback policy. When set, the
   * dashboard threads a snapshot into every `executeAgentDag` call
   * so node-spawner can retry under the fallback provider if the
   * primary returns a fallback-worthy error category.
   */
  llmSettingsStore?: LlmSettingsStore;
  /**
   * Widget packs store. Optional today (PR 1 of widget-packs-and-dashboards)
   * because no routes consume it yet; later PRs make it required.
   */
  packsStore?: PacksStore;
  /**
   * Dashboards store. Optional today (PR 1 of widget-packs-and-dashboards)
   * because no routes consume it yet; later PRs make it required.
   */
  dashboardsStore?: DashboardsStore;
  /**
   * Per-agent layout hints (size / tileFit / height) written by the
   * Improve-layout wizard. Decoupled from the agent's versioned
   * `signal` and `outputWidget` so the planner can write on every
   * commit without bumping agent versions. Optional — when absent,
   * renderers fall back to `agent.signal.size` and
   * `agent.outputWidget.tileFit`. Reads are non-fatal.
   */
  layoutHintsStore?: LayoutHintsStore;
  /**
   * Per-agent record of img-src hosts that the browser CSP has blocked.
   * Client `csp-img-report.js.ts` listens for `securitypolicyviolation`
   * events and POSTs them to `/api/img-block-report`. Surfaces in the
   * agent config page as one-click "add to allowlist" pills. Optional
   * — booting without it just disables the suggestion UI.
   */
  blockedImgHostsStore?: BlockedImgHostsStore;
  /**
   * Unified "needs your attention" queue (PR 1 of the Inbox feature
   * series). The dashboard's `/inbox` views read from this; producer
   * hooks + a triage system agent are wired in follow-up PRs.
   * Optional — booting without it just disables the Inbox surface.
   */
  inboxStore?: InboxStore;
  /**
   * In-memory pub/sub for inbox conversation events (PR 2 of the
   * streaming UX rollout). Powers the SSE endpoint at
   * `GET /inbox/:id/events`. Optional — booting without it leaves
   * the modal on its 1.5s fragment-poll path (which still works).
   */
  /** Live chat events (agent conversations), sent over the WebSocket. See lib/chat-turn.ts. */
  chatEventBus?: import('./lib/inbox-event-bus.js').InboxEventBus;
  inboxEventBus?: InboxEventBus;
  /**
   * Integrations store. Holds project-scoped named external-service configs
   * (slack, webhook, file, …) that agents and notify handlers reference by
   * id. PR 1 wires the storage + UI; PR 2 onward connects them to notify.
   * Optional so the dashboard boots even if the table can't be created.
   */
  integrationsStore?: IntegrationsStore;
  /**
   * Build-planner telemetry store. Records one row per planner run with
   * timing + failure-class counters; feeds `/metrics/planner`. Optional so
   * the dashboard still boots if the table can't be created (best-effort,
   * mirrors packsStore).
   */
  plannerTelemetryStore?: PlannerTelemetryStore;
  /**
   * Append-only step log for the planner loop (PR 2). One row per
   * primitive invocation per attempt. Optional like the telemetry store
   * — booting without it keeps the loop running, just without observability.
   */
  plannerLoopStepLogStore?: PlannerLoopStepLogStore;
  /**
   * Cross-run planner memory (PR 3 of the planner refactor). One row per
   * committed plan. Feeds the `understand` phase via Jaccard retrieval.
   * Optional — booting without it is a no-op (planner just doesn't see
   * prior plans).
   */
  plannerMemoryStore?: PlannerMemoryStore;
  /**
   * Per-iteration log for agents that declare `successCriteria` (PR 4 of
   * the planner refactor). Written by `AgentLoopRunner` after each
   * iteration. Optional — agent loop runs without it, just doesn't persist.
   */
  agentMemoryStore?: AgentMemoryStore;
  /**
   * Active DAG runs with their AbortControllers. Used by POST /runs/:id/cancel
   * to signal cancellation to the executor. Entries are added when a run starts
   * and removed on completion.
   */
  activeRuns: Map<string, AbortController>;
  /**
   * True only for the real dashboard (startDashboardServer). It starts the
   * queue watchers and lets system agents (Home's Next up, the edition editor,
   * the board reviewer) run a model. A context built by hand, as tests do,
   * leaves it unset, so a page test never starts a real model run.
   */
  live?: boolean;
  /** Stops for the intervals buildDashboardApp starts (queue watchers); close() calls them. */
  stopOnClose?: Array<() => void>;
  /** Work started without waiting for it (lib/background.ts). Created on first use. */
  background?: BackgroundTasks;
  /**
   * Active inbox-triage runs, keyed by inbox message id. Lets POST
   * /inbox/:id/triage/cancel find the run-in-flight for a thread
   * without scanning the runs table: the route launches triage and
   * registers the pre-generated runId + abort controller here; the
   * cancel route aborts the controller (which also cascades into
   * activeRuns + the runStore). Cleared on completion. Only one
   * triage run per message at a time — re-entering replaces.
   */
  inboxTriageAbortControllers: Map<string, { runId: string; controller: AbortController }>;
  /**
   * Message ids whose latest `runTriageAgent` call was deferred
   * because an earlier triage run was still in flight. After the
   * earlier run finishes, the `finally` block fires a fresh triage
   * turn so the operator's later reply doesn't sit silently. Membership
   * is idempotent — multiple deferred calls collapse to one re-fire.
   */
  inboxTriagePendingRefires: Set<string>;
  /**
   * Notebook pipelines running now (goal surfaces G2), by notebook id: which
   * agent is on, step N of M. One run per notebook at a time.
   */
  /** Steps wait for Start and Continue instead of running straight through (tests that exercise the cards). */
  notebookStepsWait?: boolean;
  /** Sources aren't traced on their own after a step (tests that don't read pages); a Check step still traces them. */
  notebookTraceWait?: boolean;
  /** When the question a notebook is working on began (a press, or its greeting): its budget counts the spend of its steps since then. In memory; after a restart, the last two hours. */
  notebookQuestionFrom?: Map<string, string>;
  /** Tests: what a notebook's question has spent, instead of summing its runs. */
  notebookQuestionSpend?: (notebookId: string) => number;
  /** The question (its start, as notebookQuestionFrom) each notebook last said Done for: Done is said once a question. */
  notebookDoneSaid?: Map<string, string>;
  notebookPipelines?: Map<string, { agentId: string; step: number; of: number; startedAt: number; runId?: string; /** Runs going at once (a source step reads pages side by side): Stop cancels each. */ runIds?: Set<string>; stopped?: boolean; again?: boolean }>;
  /** Notebooks being set up (fields, stages) right now. */
  notebookSetups?: Set<string>;
  /** Runs being added to a notebook from its page (Add to notebook) right now. */
  notebookAddingRuns?: Set<string>;
  /** Tests only: answer for the notebook drafter instead of running it. */
  notebookDrafterRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** New notebook's suggestion pills are being refreshed right now. */
  notebookSuggesting?: boolean;
  /** Tests only: answer for the notebook suggester instead of running it. */
  notebookSuggesterRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** A change to Today's edition asked for in words, being worked out or waiting to be applied (lib/edition-ask.ts). */
  editionAsk?: import('./lib/edition-ask.js').EditionAsk;
  /** Tests only: answer for the edition-editor agent instead of running it. */
  editionEditorRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Test stand-in for starting an agent's run from Pulse (routes/widget-run.ts startAgentRun): records it instead of running. */
  agentRunStart?: (agentId: string, inputs: Record<string, string>) => void;
  /** The latest board review or page redraw started from a board's suggestions, so tests can wait for it. */
  boardReviewWork?: Promise<void>;
  /** Tests only: answer for the board-reviewer agent instead of running it (lib/board-review.ts). */
  boardReviewRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Home's Next up is being worded (lib/home-next-words.ts): one run at a time. */
  homeNextWording?: boolean;
  /** That run, so tests can wait for it. */
  homeNextWork?: Promise<void>;
  /** Tests only: answer for the home-next agent instead of running it. */
  homeNextRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /**
   * Tests only: answer for the notebook keeper instead of running it (returns
   * the keeper's output text). Production leaves it unset.
   */
  notebookKeeperRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests only: answer for the picture agent instead of running it. */
  notebookPictureRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests only: fetch company logos without the network (lib/notebook-logos.ts). */
  notebookLogoDeps?: import('./lib/notebook-logos.js').LogoDeps;
  /** Notebooks whose long facts are being labelled right now (lib/notebook-facets.ts). */
  notebookFacets?: Set<string>;
  /** Notebooks deciding their page right now (lib/notebook-page.ts). */
  notebookPages?: Set<string>;
  /** Tests only: answer for the notebook-reconciler agent instead of running it. */
  notebookReconcilerRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Notebooks with a conflict sua is checking right now, as "<notebook>|<who>|<fact>" (lib/notebook-reconcile.ts). */
  notebookConflictChecks?: Set<string>;
  /** Tests only: answer for the notebook-writer agent (a write step) instead of running it. */
  notebookWriterRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests only: answer for the notebook-correction agent (lib/notebook-correction.ts) instead of running it. */
  notebookCorrectionRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests only: answer for the notebook-page agent instead of running it. */
  notebookPageRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Boards deciding their page right now (lib/board-page.ts). */
  boardPages?: Set<string>;
  /** Tests only: answer for the board-page agent instead of running it. */
  boardPageRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** "What do you want to do?" answers on /agents, by id and by question (lib/agent-find.ts). */
  agentFinds?: Map<string, import('./lib/agent-find.js').AgentFind>;
  /** True while sua sorts the catalog's agents into groups (lib/agent-catalog-sort.ts). */
  agentCatalogSorting?: boolean;
  /** Tests only: answer for agent-catalog-sorter instead of running it. */
  agentCatalogSortRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests only: answer for agent-catalog-search on /agents instead of running it. */
  agentFindRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests only: make a brief's PDF or a notebook's picture without a browser (core htmlToPdf / htmlToPng). */
  notebookPdf?: (html: string, opts: { footer?: string; paper?: 'Letter' | 'A4' }) => Promise<import('@some-useful-agents/core').BrowserFile>;
  notebookPng?: (html: string, opts: { width?: number; scale?: number; selector?: string }) => Promise<import('@some-useful-agents/core').BrowserFile>;
  /** TL;DR pictures being redrawn, and how the last redraw ended, by notebook (lib/notebook-tldr-redraw.ts). */
  notebookTldrRedraws?: Map<string, import('./lib/notebook-tldr-redraw.js').TldrRedrawState>;
  /** Tests only: answer for the notebook-tldr agent instead of running it. */
  notebookTldrRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Answer posters being drawn, by notebook id (lib/notebook-poster.ts). */
  notebookPosters?: Map<string, import('./lib/notebook-poster.js').PosterState>;
  /** Tests: the answer-poster run without a model or a browser (its run id, status and result). */
  notebookPosterRun?: (inputs: Record<string, string>) => Promise<{ runId: string; status: string; result?: string; error?: string }>;
  /** What you pasted for a notebook being read, and readings that failed, by notebook and given thing (lib/notebook-given-read.ts). */
  notebookGivenReads?: Map<string, import('./lib/notebook-given-read.js').GivenReadState>;
  /** Experiment passes running in this process, by pass id (lib/experiment-runner.ts). */
  experimentPasses?: Map<string, import('./lib/experiment-runner.js').ExperimentPassState>;
  /** Notebook copies an experiment is running, by notebook id: how each step's agent is swapped for that copy (lib/experiment-copy-agent.ts). */
  experimentCopies?: Map<string, import('./lib/experiment-copy-agent.js').CopySwap>;
  /** Tests only: what an experiment's agent run produced for one cell, instead of running it. */
  experimentTaskRun?: (inputs: Record<string, string>, at: { conditionId: string; repeat: number }) => Promise<string | undefined>;
  /** Tests only: an experiment judge's answer for one result, instead of running the judge. */
  experimentJudgeRun?: (inputs: Record<string, string>, at: { conditionId: string; repeat: number; scorerId: string }) => Promise<string | undefined>;
  /** Tests only: answer for the notebook-given-reader agent instead of running it. */
  notebookGivenReaderRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** TL;DR pictures made lately, by a hash of the card they were made from (routes/notebooks.ts tldr.png). */
  tldrPngs?: Map<string, Buffer>;
  /** True while sua tags notebooks (lib/notebook-tags.ts). */
  notebookTagging?: boolean;
  /** Tests only: answer for the notebook-tagger agent instead of running it. */
  notebookTaggerRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests only: answer for the notebook-facets agent instead of running it. */
  notebookFacetsRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests only: answer for the notebook-checker agent (a check step) instead of running it. */
  notebookCheckerRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Test seam: how the notebook-photo card fetches a picture; core's guarded fetch otherwise. */
  notebookPhotoDeps?: import('./lib/notebook-photo-action.js').PhotoDeps;
  /** Test seam: how an answer's check step reads a page for a quote (ADR-0082); real reads otherwise. */
  notebookTrace?: (url: string, quote: string) => Promise<'found' | 'missing' | 'unread' | 'no-quote'>;
  /** Tests: read a page a question names (lib/notebook-named-page.ts) without the network. */
  notebookNamedPageFetch?: (url: string) => Promise<import('@some-useful-agents/core').WebFetchResult>;
  /** Tests only: check a page for a person's photo without the network (core findPersonPhoto). */
  notebookPersonPhotoCheck?: (page: string, name: string, want?: string) => Promise<import('@some-useful-agents/core').PersonPhotoFound | { why: string }>;
  /** Tests only: answer for research-one in a profile step (lib/notebook-profile.ts) instead of running it. */
  notebookResearchRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests: stands in for sua's site reader (a read step); gets its inputs (URL, BUYER, GOAL, TRAFFIC), returns its result. */
  notebookSiteReadRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests only: answer for the notebook-finder agent (a find step without its own agent) instead of running it. */
  notebookFinderRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Notebooks whose pictures are being found or drawn right now. */
  notebookPictures?: Set<string>;
  /** Notebooks trying their options' listing photos right now. */
  notebookListingPhotos?: Set<string>;
  /** Settings → Appearance: sua is proposing a brand right now. */
  brandProposalRunning?: boolean;
  /** Tests only: answer for the brand maker instead of running it. Production leaves it unset. */
  brandMakerRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** The view designer is running for these agent ids (one proposal per agent at a time). */
  viewDesignerRunning?: Set<string>;
  /** Tests: stand in for the view-designer agent; gets its inputs, returns its reply. */
  viewDesignerRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tools → New tool → Describe it: drafts being made or ready, by id (lib/tool-drafter.ts). */
  toolDrafts?: Map<string, import('./lib/tool-drafter.js').ToolDraft>;
  /** Tests: stand in for the tool-drafter agent; gets its inputs, returns its reply. */
  toolDrafterRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tools → New tool → Or start from…: ideas being made or ready, by id (lib/tool-ideas.ts). */
  toolIdeaJobs?: Map<string, import('./lib/tool-ideas.js').ToolIdeaJob>;
  /** Tests: stand in for the tool-suggester agent; gets its inputs, returns its reply. */
  toolSuggesterRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests: stand in for the tool-refactorer agent (sua's tool-refactor; lib/tool-refactor-draft.ts). */
  toolRefactorRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests: the skill-drafter's reply, instead of running it (lib/skill-actions.ts). */
  skillDrafterRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests: the template-drafter's reply, instead of running it (lib/template-actions.ts). */
  templateDrafterRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /** Tests: stand in for the agent-retooler agent, once per agent. */
  agentRetoolerRun?: (inputs: Record<string, string>) => Promise<string | undefined>;
  /**
   * Message ids the operator has explicitly STOPPED (clicked Cancel/Stop).
   * While present, `maybeRefireTriage` will not auto-fire a follow-up triage
   * turn and auto-approved actions will not auto-run — so the autonomous
   * analyze→edit→refire chain halts after the in-flight step instead of running
   * to the consecutive-turn cap. Cleared when the operator replies (a fresh
   * user message is genuine re-engagement). Optional so existing test contexts
   * that omit it simply behave as "nothing stopped".
   */
  inboxTriageStopped?: Set<string>;
  /**
   * Per-message count of CONSECUTIVE triage runs that crashed with an infra
   * error (provider/worker/network), keyed by inbox message id. A transient
   * failure shouldn't permanently strand a thread, so the crash handler
   * auto-retries triage a bounded number of times before posting a terminal
   * "crashed" note. Reset to 0 on the first successful turn and whenever the
   * operator posts a fresh reply / asks triage to re-look. In-memory only — a
   * dashboard restart resets the budget, which is the desired behavior (a
   * restart is itself a recovery). Optional so existing ctx literals (tests)
   * compile; `runTriageAgent` lazily initializes it.
   */
  inboxTriageCrashRetries?: Map<string, number>;
  /**
   * Data directory path. Used by the health endpoint to read the scheduler
   * heartbeat file and report scheduler status.
   */
  dataDir: string;
  /**
   * Public base URL the dashboard is reachable at, e.g. `http://127.0.0.1:3000`.
   * Used to build clickable run links inside notify handler payloads. Built
   * once at startup from `dashboardBaseUrl` opts (or `http://<host>:<port>`
   * fallback) and threaded into the DAG executor on run-now / replay.
   */
  dashboardBaseUrl: string;
}

/**
 * Express 5 types for `app.locals` are a weak point; this tiny accessor
 * centralises the cast so route handlers don't repeat it.
 */
export function getContext(locals: unknown): DashboardContext {
  return locals as DashboardContext;
}
