import { NotebookStore, providerHealthProblems, summarizeProviderHealth } from '@some-useful-agents/core';
import { inBackground } from './lib/background.js';
import { settleInFlight } from './lib/shutdown.js';
import { setCurrentFileTypes } from './lib/file-types.js';
import { recordBootReap, recordWatchdogReap } from './lib/reaper-stats.js';
import express, { type Application } from 'express';
import type { Server } from 'node:http';
import { dirname } from 'node:path';
import {
  LocalProvider,
  RunStore,
  AgentStore,
  ToolStore,
  PacksStore,
  DashboardsStore,
  LayoutHintsStore,
  BlockedImgHostsStore,
  InboxStore,
  IntegrationsStore,
  ensureErrorReferenceIntegration,
  PlannerTelemetryStore,
  PlannerLoopStepLogStore,
  PlannerMemoryStore,
  AgentMemoryStore,
  OutcomeStore,
  outcomeDetectionHook,
  loadBuiltinPacks,
  defaultBuiltinPacksDir,
  LlmSettingsStore,
  VariablesStore,
  EncryptedFileStore,
  loadAgents,
  loadBehaviors,
  defaultBehaviorScopes,
  readMcpToken,
  getMcpTokenPath,
  rotateMcpToken,
  buildLoopbackAllowlist,
  reapOrphanedRuns,
  reapStuckRuns,
  type SecretsStore,
  type Provider,
} from '@some-useful-agents/core';
import type { DashboardContext } from './context.js';
import { getContext } from './context.js';
import { EncryptedFileSecretsSession } from './secrets-session.js';
import { requireAuth, readCookie } from './auth-middleware.js';
import { hooksRouter, hooksErrorHandler } from './routes/hooks.js';
import { connectModelRouter, MODEL_GATE_SKIP_COOKIE } from './routes/connect-model.js';
import { getProviderReadiness, warmProviderReadiness } from './lib/provider-readiness.js';
import { buildDashboardErrorHandler, buildRefusedWriteLogger } from './error-middleware.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { sessionRouter } from './routes/session.js';
import { agentsRouter } from './routes/agents.js';
import { agentInstallRouter } from './routes/agent-install.js';
import { agentNodesRouter } from './routes/agent-nodes.js';
import { agentInputsRouter } from './routes/agent-inputs.js';
import { agentViewRouter } from './routes/agent-view.js';
import { runsRouter } from './routes/runs.js';
import { runNowRouter } from './routes/run-now.js';
import { buildRouter } from './routes/run-now-build.js';
import { attachChatSocket } from './lib/chat-socket.js';
import { boardsRouter } from './routes/boards.js';
import { reportInterruptedBoardBuilds, startQueuedBoardBuilds, watchQueuedBoardBuilds } from './lib/board-build.js';
import { failInterruptedNotebookRequests, startQueuedNotebookRequests, watchQueuedNotebookRequests } from './lib/notebook-request.js';
import { watchQueuedReplies } from './lib/mcp-replies.js';
import { buildTryRouter } from './routes/build-try.js';
import { metricsPlannerRouter } from './routes/metrics-planner.js';
import { runMutationsRouter } from './routes/run-mutations.js';
import { widgetRunRouter } from './routes/widget-run.js';
import { toolsRouter } from './routes/tools.js';
import { skillsRouter } from './routes/skills.js';
import { nodesRouter } from './routes/nodes.js';
import { assetsRouter } from './routes/assets.js';
import { outputFilesRouter } from './routes/output-files.js';
import { settingsRouter } from './routes/settings.js';
import { settingsMcpRouter } from './routes/settings-mcp.js';
import { settingsTemporalRouter } from './routes/settings-temporal.js';
import { helpRouter } from './routes/help.js';
import { versionsRouter } from './routes/versions.js';
import { imgBlockReportRouter } from './routes/img-block-report.js';
import { inboxRouter, sendHomePage } from './routes/inbox.js';
import { inboxPicturesRouter } from './routes/inbox-pictures.js';
import { inboxEventsRouter } from './routes/inbox-events.js';
import { inboxCountRouter } from './routes/inbox-count.js';
import { itemsRouter } from './routes/items.js';
import { surfacesRouter } from './routes/surfaces.js';
import { notebooksRouter } from './routes/notebooks.js';
import { InboxEventBus } from './lib/inbox-event-bus.js';
import { seedInboxDemoIfRequested } from './inbox-demo-seed.js';
import { raiseRunFailureInbox } from './lib/run-failure-inbox.js';
import { raiseOutcomeInbox } from './lib/outcome-inbox.js';
import { maybeAutoFirstTouch, startInboxSweeper } from './lib/inbox-sweeper.js';
import { startQuestionSweeper } from './lib/ask-human.js';
import { startDailyDigest } from './lib/daily-digest.js';
import { startNotebookCadence } from './lib/notebook-cadence.js';
import { startSchedulerHealthInbox } from './lib/scheduler-health-inbox.js';
import { startModelWatch } from './lib/model-watch.js';
import { installCatalogSorter } from './lib/agent-catalog-sort.js';
import { installNotebookTagger } from './lib/notebook-tags.js';
import { installGivenReader } from './lib/notebook-given-read.js';
import { installExperimentJudge, reconcileExperimentsOnBoot } from './lib/experiment-runner.js';
import { experimentsRouter } from './routes/experiments.js';
import { publishInboxEvent, publishInboxChanged, SYSTEM_AGENT_IDS } from './routes/inbox-shared.js';
import { runTriageAgent, maybeProposeFixForRepeatedFailures } from './routes/inbox-engine.js';
import { reconcileInboxOnBoot } from './routes/inbox-reconcile.js';
import { reconcileStepsOnBoot } from './lib/notebook-step-queue.js';
import { pulseRouter } from './routes/pulse.js';
import { pulseLayoutPlanRouter } from './routes/pulse-layout-plan.js';
import { dashboardLayoutPlanRouter } from './routes/dashboard-layout-plan.js';
import { packsRouter } from './routes/packs.js';
import { behaviorsRouter } from './routes/behaviors.js';
import { startHereRouter } from './routes/start-here.js';
import { scheduledRouter } from './routes/scheduled.js';
import { dashboardsRouter } from './routes/dashboards.js';
import { dashboardsEditRouter } from './routes/dashboards-edit.js';

export interface StartDashboardOptions {
  port: number;
  /** Bind host. Defaults to '127.0.0.1'. Non-loopback emits a warning. */
  host?: string;
  /** How long close() lets in-flight work finish before stopping it (lib/shutdown.ts). Default 10s. */
  shutdownGraceMs?: number;
  /** Agent source directories. Typically `getAgentDirs(config).all`. */
  agentDirs: string[];
  /** Path to the run store SQLite DB. */
  dbPath: string;
  /** Path to the encrypted secrets file. */
  secretsPath: string;
  /** Path to the plain-text global variables file (.sua/variables.json). */
  variablesPath?: string;
  /**
   * Path to the LLM settings JSON file (primary + fallback provider).
   * When unset, `/settings/llm` runs in read-only mode and the
   * dashboard skips threading fallback policy into `executeAgentDag`.
   */
  llmSettingsPath?: string;
  /** Path to the bearer token file. Defaults to `~/.sua/mcp-token`. */
  tokenPath?: string;
  /** Community shell agents the operator has pre-allowed. */
  allowUntrustedShell?: Set<string>;
  /** Run-history retention in days (shown on /settings/general). Defaults to 30. */
  retentionDays?: number;
  /** Temporal connection config, shown read-only on /settings/temporal. */
  temporal?: { address: string; namespace: string; taskQueue: string };
  /** Local model server command (`daemon.model`), controlled from /settings/llm. */
  modelService?: { command: string; args?: string[]; healthUrl?: string };
  /**
   * Public base URL the dashboard is reachable at. Used to build clickable
   * run links inside notify handler payloads (Slack, etc). Falls back to
   * `http://<host>:<port>` if unset.
   */
  dashboardBaseUrl?: string;
  /** Optional SecretsStore override (tests). */
  secretsStore?: SecretsStore;
  /**
   * Provider that backs "Run now" + run cancellation. Defaults to a
   * LocalProvider over `dbPath`. The CLI injects a TemporalProvider here when
   * `sua dashboard start --provider temporal` is used; tests inject a
   * LocalProvider directly.
   */
  provider?: Provider;
  /** Optional RunStore override (tests). */
  runStore?: RunStore;
  /** Optional AgentStore override (tests). */
  agentStore?: AgentStore;
  /** Optional token override (tests). */
  token?: string;
}

export interface DashboardHandle {
  server: Server;
  /** Builds the one-time auth URL: http://host:port/auth#token=<...>. */
  authUrl: string;
  close(): Promise<void>;
}

/**
 * Create and configure the Express app without starting an HTTP listener.
 * Exported so tests can drive it via supertest.
 */
export function buildDashboardApp(ctx: DashboardContext): Application {
  const app = express();
  app.locals = ctx as unknown as Application['locals'];
  // A press the dashboard turned away says why in the log (error-middleware.ts).
  app.use(buildRefusedWriteLogger());

  // Inbound webhooks: before the body parsers (a GitHub signature covers the
  // raw bytes) and before the session check (callers are outside services;
  // the per-agent secret is the credential). See routes/hooks.ts.
  app.use(hooksRouter);
  app.use(hooksErrorHandler);

  app.use(express.urlencoded({ extended: false }));
  app.use(express.json());

  // Security headers on all responses.
  //
  // The img-src directive starts with the dashboard's baseline hosts
  // (the iframe sanitizer's IFRAME_ALLOWED_HOSTS allowlist — see
  // packages/core/src/html-sanitizer.ts; mirror additions in both
  // places) and is widened by every active agent's
  // `permissions.imgSrc` declarations so widgets can render images
  // from external services they explicitly opt into. Computed per
  // request because the agent set can change at runtime; cost is one
  // sqlite scan + a join, negligible for local-first.
  const BASE_IMG_SRC = ["'self'", 'data:', 'https://img.youtube.com', 'https://i.vimeocdn.com'];
  // Cache the computed img-src for 5s. Pulse pages and asset requests
  // hit the middleware many times per page load — recomputing every
  // time means listAgents() per request, which is wasteful even on a
  // local sqlite. 5s is short enough that newly-installed agents
  // light up after one polling tick without manual invalidation.
  let cachedImgSrc = '';
  let cachedAt = 0;
  const computeImgSrc = (): string => {
    if (Date.now() - cachedAt < 5000 && cachedImgSrc) return cachedImgSrc;
    const declared = new Set<string>();
    try {
      for (const a of ctx.agentStore.listAgents()) {
        for (const host of a.permissions?.imgSrc ?? []) declared.add(`https://${host}`);
      }
    } catch { /* agent store unavailable — fall back to baseline */ }
    cachedImgSrc = [...BASE_IMG_SRC, ...Array.from(declared).sort()].join(' ');
    cachedAt = Date.now();
    return cachedImgSrc;
  };
  // The chat WebSocket (lib/chat-socket.ts): 'self' covers ws: in current
  // Chrome/Firefox but not every browser, so name the dashboard's own ws://
  // origins (host:port entries of the allowlist) explicitly.
  // CSP host-sources can't be IPv6 literals ([::1]), so those are left out.
  const wsSrc = [...ctx.allowlist].filter((h) => h.includes(':') && !h.startsWith('['))
    .map((h) => `ws://${h}`).join(' ');
  app.use((_req, res, next) => {
    const imgSrc = computeImgSrc();
    res.setHeader(
      'Content-Security-Policy',
      `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src ${imgSrc}; font-src 'self' https://fonts.gstatic.com; connect-src 'self' ${wsSrc}; frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com; frame-ancestors 'none'`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // Public routes (no auth).
  app.use(healthRouter);
  app.use(authRouter);
  // Static assets (cytoscape.js + graph-render.js). Unauth so the auth
  // page itself could embed them if needed; the content is nonsecret
  // library code and a tiny bootstrap script.
  app.use(assetsRouter);

  // Everything below requires the session cookie.
  app.use(requireAuth);

  // The kinds of file sua takes (Settings → General), for the pages' file pickers.
  app.use((req, _res, next) => {
    try { setCurrentFileTypes(NotebookStore.fromHandle(getContext(req.app.locals).runStore.databaseHandle()).attachFileTypes()); } catch { /* the default stands */ }
    next();
  });

  // Session liveness probe for the client guard. First router behind the
  // auth gate so the 401 it produces is the plain middleware response.
  app.use(sessionRouter);

  // Output files: behind requireAuth (so auth works properly), but
  // removes X-Frame-Options so the preview iframe can embed content.
  app.use((req, res, next) => {
    if (req.path === '/output-file') {
      res.removeHeader('X-Frame-Options');
    }
    next();
  });
  app.use(outputFilesRouter);

  // Home page with today's stats + recent activity (paginated).
  app.get('/', (req, res) => {
    // First-run gate: without a model, every llm-prompt agent fails at spawn
    // time with a confusing `binary_missing`. Readiness cannot be read out of
    // llm-settings.json — see lib/provider-readiness.ts for why — so this is a
    // probed answer. Only `/` is gated, and only when NOTHING resolves; the
    // rest of the dashboard stays reachable, and "Skip for now" sets a cookie.
    {
      const ctx = getContext(req.app.locals);
      const skipped = readCookie(req.headers.cookie, MODEL_GATE_SKIP_COOKIE) === '1';
      if (ctx.llmSettingsStore && !skipped && !getProviderReadiness(ctx).ready) {
        res.redirect(302, '/connect-model');
        return;
      }
    }

    // Home: what needs you (Today), full width; the list-and-thread inbox
    // canvas is /inbox (views/home-page.ts).
    sendHomePage(req, res);
  });

  app.use(connectModelRouter);
  app.use(agentInstallRouter);
  app.use(agentsRouter);
  app.use(agentNodesRouter);
  app.use(agentInputsRouter);
  app.use(agentViewRouter);
  app.use(runsRouter);
  app.use(runNowRouter);
  app.use(buildRouter);
  app.use(boardsRouter);
  // Builds a restart interrupted are reported in the inbox, not left silent.
  reportInterruptedBoardBuilds(ctx);
  // Builds queued by the MCP server (or while the dashboard was down) start here.
  startQueuedBoardBuilds(ctx);
  if (ctx.live) (ctx.stopOnClose ??= []).push(watchQueuedBoardBuilds(ctx));
  // Notebooks the MCP server's notebook-create queued: made here.
  failInterruptedNotebookRequests(ctx);
  if (ctx.live) { inBackground(ctx, 'startQueuedNotebookRequests', Promise.allSettled(startQueuedNotebookRequests(ctx))); (ctx.stopOnClose ??= []).push(watchQueuedNotebookRequests(ctx)); }
  // Replies sent from Claude (sua-reply): put in their threads here, where sua can answer them.
  if (ctx.live) (ctx.stopOnClose ??= []).push(watchQueuedReplies(ctx));
  app.use(buildTryRouter);
  app.use(metricsPlannerRouter);
  app.use(runMutationsRouter);
  app.use(widgetRunRouter);
  app.use(settingsMcpRouter);
  app.use(settingsTemporalRouter);
  app.use(settingsRouter);
  app.use(helpRouter);
  app.use(versionsRouter);
  app.use(imgBlockReportRouter);
  // SSE before the main inbox router so the more specific
  // `/inbox/:id/events` route resolves before any catch-all paths
  // in the inbox router try to claim it.
  // Count endpoint first so `/inbox/needs-you-count` isn't shadowed by
  // the inbox router's `/inbox/:id`.
  app.use(inboxCountRouter);
  app.use(itemsRouter);
  app.use(surfacesRouter);
  app.use(notebooksRouter);
  app.use(experimentsRouter);
  app.use(inboxEventsRouter);
  app.use(inboxPicturesRouter);
  app.use(inboxRouter);
  app.use(toolsRouter);
  app.use(skillsRouter);
  app.use(nodesRouter);
  app.use(pulseRouter);
  app.use(pulseLayoutPlanRouter);
  app.use(dashboardLayoutPlanRouter);
  app.use(packsRouter);
  app.use(behaviorsRouter);
  app.use(startHereRouter);
  app.use(scheduledRouter);
  app.use(dashboardsEditRouter);
  app.use(dashboardsRouter);

  // Catch-all 404 for authenticated routes.
  app.use(async (req, res) => {
    const { renderNotFoundPage } = await import('./views/not-found.js');
    res.status(404).type('html').send(renderNotFoundPage({ path: req.originalUrl }));
  });

  // Express error handler — see error-middleware.ts for the contract.
  // Must be the LAST middleware registered.
  app.use(buildDashboardErrorHandler());

  return app;
}

/**
 * Bind an Express app, resolving only on a genuinely successful listen.
 *
 * Express's `app.listen(port, host, cb)` invokes the callback even when the
 * underlying bind fails (e.g. EADDRINUSE) — the returned server is left
 * unbound (`listening === false`, `address() === null`), and depending on
 * timing the failure can also surface as an uncaught `error` event. Keying
 * off the `listening` event instead means a port conflict reliably rejects,
 * so callers can handle it (see the EADDRINUSE branch in the CLI) rather than
 * appearing to start against a server that never bound.
 */
export function listenWithErrors(app: Application, port: number, host: string): Promise<Server> {
  return new Promise<Server>((resolve, reject) => {
    const s = app.listen(port, host);
    s.once('error', reject);
    s.once('listening', () => {
      s.removeListener('error', reject);
      resolve(s);
    });
  });
}

export async function startDashboardServer(opts: StartDashboardOptions): Promise<DashboardHandle> {
  const host = opts.host ?? '127.0.0.1';
  const tokenPath = opts.tokenPath ?? getMcpTokenPath();

  const token = opts.token ?? readMcpToken(tokenPath);
  if (!token) {
    throw new Error(
      `No MCP token at ${tokenPath}. Run \`sua init\` or \`sua mcp rotate-token\` first; ` +
      `the dashboard shares the MCP bearer token.`,
    );
  }

  const runStore = opts.runStore ?? new RunStore(opts.dbPath);

  // Orphan reap. Any run still flagged `running` or `pending` at boot is, by
  // definition, an orphan — the only process that could be executing it is
  // this dashboard, and we just started fresh. A daemon restart / crash mid-
  // run leaves the row in non-terminal state forever; the in-memory
  // setTimeout(SIGTERM) armed inside the previous process died with it, and
  // the cancel route's activeRuns Map is empty. Finalize those rows so
  // dashboards stop polling and downstream notify/retry don't hang.
  //
  // PR C: when the node row carries a persisted childPid + childStartedAtMs,
  // the reaper additionally SIGKILLs the orphaned process after a ps-cross-
  // check defends against PID reuse. This stops the token bleed for orphans
  // still streaming to the Anthropic API at boot time.
  const reapResult = reapOrphanedRuns(runStore);
  recordBootReap(reapResult);
  if (reapResult.runsReaped > 0) {
    console.warn(
      `[orphan-reaper] Finalized ${reapResult.runsReaped} run(s) and ${reapResult.nodesReaped} node execution(s) ` +
      `(killed ${reapResult.pidsKilled} orphaned process(es)) ` +
      `left in non-terminal state by a prior dashboard exit. Run ids: ${reapResult.reapedRunIds.slice(0, 10).join(', ')}` +
      `${reapResult.reapedRunIds.length > 10 ? ` (+${reapResult.reapedRunIds.length - 10} more)` : ''}`,
    );
  }

  // AgentStore reads v2 DAG agents from the same runs.db file. Uses its own
  // DatabaseSync — avoids changing RunStore's constructor signature. WAL
  // mode makes concurrent handles safe.
  const agentStore = opts.agentStore ?? new AgentStore(opts.dbPath);
  const secretsStore = opts.secretsStore ?? new EncryptedFileStore(opts.secretsPath);
  // An injected provider (the CLI's createProvider, or a test's) arrives
  // already initialized — re-initializing a TemporalProvider would open a
  // second client connection. Only initialize the fallback we construct here.
  let provider = opts.provider;
  if (!provider) {
    provider = new LocalProvider(opts.dbPath, secretsStore, {
      allowUntrustedShell: opts.allowUntrustedShell,
    });
    await provider.initialize();
  }

  const secretsSession = new EncryptedFileSecretsSession(opts.secretsPath);
  // Tool store shares the same DB path. WAL mode makes concurrent handles safe.
  let toolStore: ToolStore | undefined;
  try {
    toolStore = new ToolStore(opts.dbPath);
  } catch {
    // Non-fatal: tools surface degrades to built-ins only.
  }

  // Global variables store (plain-text, non-sensitive).
  let variablesStore: VariablesStore | undefined;
  if (opts.variablesPath) {
    variablesStore = new VariablesStore(opts.variablesPath);
  }

  // LLM provider settings: primary + optional fallback. Threaded into
  // every executeAgentDag call so node-spawner can retry under the
  // fallback when the primary returns a recognized "should fall back"
  // error category.
  let llmSettingsStore: LlmSettingsStore | undefined;
  if (opts.llmSettingsPath) {
    llmSettingsStore = new LlmSettingsStore(opts.llmSettingsPath);
  }

  // A provider in the chain that never answers (not started, not installed) or mostly
  // fails hides behind the next one: say so at start (provider-health.ts).
  try {
    const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const s = llmSettingsStore?.get();
    const disabled = new Set(s?.disabledProviders ?? []);
    for (const p of providerHealthProblems(summarizeProviderHealth(runStore.providerHealthRows(since), since), (s?.providers ?? []).filter((x) => !disabled.has(x)))) {
      console.warn(`[providers] ${p.message}`);
    }
  } catch { /* a nicety */ }

  // Widget packs + dashboards stores. Same DB file as agents/runs/tools.
  let packsStore: PacksStore | undefined;
  let dashboardsStore: DashboardsStore | undefined;
  let layoutHintsStore: LayoutHintsStore | undefined;
  let blockedImgHostsStore: BlockedImgHostsStore | undefined;
  let inboxStore: InboxStore | undefined;
  try {
    packsStore = new PacksStore(opts.dbPath);
    dashboardsStore = new DashboardsStore(opts.dbPath);
    // Discover and register bundled packs. Idempotent — re-running on each
    // restart picks up version/manifest changes without toggling install state.
    // Failures here are non-fatal: a broken pack manifest shouldn't gate the
    // dashboard from coming up.
    try {
      loadBuiltinPacks(packsStore, defaultBuiltinPacksDir());
    } catch { /* ignore — packs discovery is best-effort */ }
  } catch {
    // Non-fatal: packs/dashboards surface stays absent until later PRs
    // wire routes that depend on these stores.
  }

  // Layout hints store. Same DB file. Optional and independent from packs/
  // dashboards — renderers fall back to signal.size / outputWidget.tileFit
  // if this fails to come up.
  try {
    layoutHintsStore = new LayoutHintsStore(opts.dbPath);
  } catch {
    // Non-fatal: layout hints surface stays absent; renderers fall back.
  }

  // Blocked img-src telemetry. Same DB file. When the client CSP
  // listener can't reach this store, nothing renders — that's fine,
  // it's a UX nudge rather than a security feature.
  try {
    blockedImgHostsStore = new BlockedImgHostsStore(opts.dbPath);
  } catch {
    // Non-fatal: blocked-img suggestions just won't appear.
  }

  // Inbox store. Same DB file. The /inbox surface degrades to an
  // empty-state if the table can't be created.
  try {
    inboxStore = new InboxStore(opts.dbPath);
  } catch {
    // Non-fatal: /inbox renders empty state instead.
  }

  // Demo seed: when SUA_INBOX_DEMO=1, drop three sample rows (one per
  // priority) into an empty inbox so the page renders something
  // before real producers ship in PR 3. No-op without the env flag.
  seedInboxDemoIfRequested(inboxStore, agentStore);

  // B1c: surface failed Temporal runs in the inbox so the triage agent notices.
  // The reusable hook is passed into every executeAgentDag call (in-band
  // failures); the loop below covers the silent case — runs orphaned because a
  // prior dashboard process died mid-run, just finalized as failed by the
  // reaper above. Both no-op for local runs and dedupe by runId.
  const dashboardBaseUrl = (opts.dashboardBaseUrl ?? `http://${host}:${opts.port}`).replace(/\/$/, '');
  // Late-bound context reference for the failure hook: `onRunFailure` must be
  // built before the ctx literal below (ctx includes it), but the autonomous
  // first-touch kick needs the full ctx. Assigned right after ctx creation —
  // failures only fire at runtime, well after boot.
  let ctxForInboxKick: DashboardContext | undefined;
  const onRunFailure = inboxStore
    ? (info: { run: import('@some-useful-agents/core').Run; failedNodeId?: string; errorCategory?: string; exitCode?: number | null; error?: string }) => {
        const raised = raiseRunFailureInbox(inboxStore, info, dashboardBaseUrl);
        if (!raised || !ctxForInboxKick) return;
        // A run failure changed the inbox (new thread, or fresh activity on a
        // coalesced one) — nudge the global badge/list so an operator on any
        // page sees it without waiting for the 30s poll.
        publishInboxChanged(ctxForInboxKick, raised.message.id, raised.message.status);
        if (raised.coalesced) {
          // An existing active thread absorbed this failure as a system
          // note — surface it live to any open modal. No triage kick: the
          // thread already has a conversation; the note is input for its
          // NEXT turn, not grounds to start a parallel one.
          if (raised.response) {
            publishInboxEvent(ctxForInboxKick, raised.message.id, 'message:created', {
              responseId: raised.response.id, role: 'system', body: raised.response.body, createdAt: raised.response.createdAt,
            });
            // It keeps failing: once per thread, sua looks for a fix you approve.
            maybeProposeFixForRepeatedFailures(ctxForInboxKick, raised.message.id);
          }
          return;
        }
        // Low-latency autonomous first-touch (flag-gated; no-op when off).
        // The sweeper below is the durable fallback for anything missed here.
        maybeAutoFirstTouch(ctxForInboxKick, raised.message.id, runTriageAgent);
      }
    : undefined;
  if (inboxStore) {
    // Boot-reap raises happen before ctx exists, so no kick here — the
    // sweeper picks these up on its first pass (they're already >20s old).
    for (const rid of reapResult.reapedRunIds) {
      const orphan = runStore.getRun(rid);
      if (orphan) raiseRunFailureInbox(inboxStore, { run: orphan, errorCategory: 'abandoned' }, dashboardBaseUrl);
    }
  }

  // Periodic stuck-run watchdog — the up-time counterpart to the boot reaper
  // above. Boot-only reaping misses runs that wedge while the dashboard stays
  // up for days (executor child died but the row never finalized, or a node
  // hung past its timeout on a machine that slept). Every 30s, reap only LOCAL
  // runs that are provably not progressing (dead child, or past the max
  // runtime), never a live one — Temporal runs recover via Temporal. A reaped
  // run flips to `failed` with an explanatory reason, so it stops polling and
  // surfaces on its run page — AND in the inbox, now that the run-failure
  // producer covers local runs (a wedged run is a failure the operator never
  // saw happen; exactly the silent case the inbox exists for).
  // Unref'd so it never keeps the process alive; cleared on close().
  const STUCK_WATCHDOG_INTERVAL_MS = 30_000;
  const stuckWatchdog = setInterval(() => {
    try {
      const res = reapStuckRuns(runStore);
      recordWatchdogReap(res);
      if (res.runsReaped > 0) {
        console.warn(
          `[stuck-run-watchdog] Reaped ${res.runsReaped} stuck run(s) and ${res.nodesReaped} node execution(s) ` +
          `(killed ${res.pidsKilled} process(es)). Run ids: ${res.reapedRunIds.slice(0, 10).join(', ')}` +
          `${res.reapedRunIds.length > 10 ? ` (+${res.reapedRunIds.length - 10} more)` : ''}`,
        );
        if (inboxStore && onRunFailure) {
          for (const rid of res.reapedRunIds) {
            const reaped = runStore.getRun(rid);
            if (reaped) onRunFailure({ run: reaped, errorCategory: 'stuck' });
          }
        }
      }
    } catch (err) {
      console.warn('[stuck-run-watchdog] sweep failed:', err instanceof Error ? err.message : String(err));
    }
  }, STUCK_WATCHDOG_INTERVAL_MS);
  stuckWatchdog.unref?.();

  // Integrations store. Same DB file. Independently optional from packs/
  // dashboards so a schema issue in either doesn't keep the other offline.
  let integrationsStore: IntegrationsStore | undefined;
  try {
    integrationsStore = new IntegrationsStore(opts.dbPath);
  } catch {
    // Non-fatal: settings/integrations surface stays absent.
  }

  // Provision the read-only `error-reference` SQLite integration that backs the
  // `error-troubleshooter` agent, generating its catalog DB from ERROR_CATALOG.
  // Idempotent + non-fatal: a failure here must never keep the dashboard offline.
  if (integrationsStore) {
    try {
      ensureErrorReferenceIntegration(integrationsStore, opts.dbPath);
    } catch {
      // Non-fatal: the troubleshooter agent's sqlite tool just won't exist.
    }
  }


  // Planner telemetry store. Records one row per planner run; feeds /metrics/planner.
  let plannerTelemetryStore: PlannerTelemetryStore | undefined;
  try {
    plannerTelemetryStore = new PlannerTelemetryStore(opts.dbPath);
  } catch {
    // Non-fatal: telemetry stays absent if the table can't be created.
  }

  // Planner-loop step log (PR 2). Append-only per-primitive record so the
  // graph of "what the planner actually did this run" can be reconstructed
  // for debugging and metrics.
  let plannerLoopStepLogStore: PlannerLoopStepLogStore | undefined;
  try {
    plannerLoopStepLogStore = new PlannerLoopStepLogStore(opts.dbPath);
  } catch {
    // Non-fatal: step log stays absent if the table can't be created.
  }

  // Cross-run planner memory (PR 3). Read by the `understand` phase to
  // surface prior committed plans for similar goals.
  let plannerMemoryStore: PlannerMemoryStore | undefined;
  try {
    plannerMemoryStore = new PlannerMemoryStore(opts.dbPath);
  } catch {
    // Non-fatal: planner just doesn't see prior plans.
  }

  // Per-iteration agent memory (PR 4). Written by AgentLoopRunner when
  // an agent declares successCriteria. Non-fatal if unavailable.
  let agentMemoryStore: AgentMemoryStore | undefined;
  try {
    agentMemoryStore = new AgentMemoryStore(opts.dbPath);
  } catch {
    // Non-fatal: agent loop still runs, just doesn't persist iterations.
  }

  // OutcomeDetection (docs/outcome-detection.md). Records what RESULTED from a
  // run, for agents that declare an `outcome:` block. Non-fatal if unavailable.
  let outcomeStore: OutcomeStore | undefined;
  try {
    outcomeStore = new OutcomeStore(opts.dbPath);
  } catch {
    // Non-fatal: runs still execute, they just aren't evaluated for outcomes.
  }

  // Two post-run observers, both deterministic — NO LLM judge on the dashboard
  // path, so a background run can never silently spend tokens.
  //
  //   onRunComplete      records the outcome AND raises an inbox thread when a
  //                      run completed but missed what it promised.
  //   onRunCompleteQuiet records only. Used by runs that ARE inbox actions:
  //                      they already have a thread, and raising from inside
  //                      one would start a parallel conversation about the
  //                      same work. Verification still needs the record.
  //
  // Both no-op for agents without an `outcome:` block, so passing them
  // everywhere costs nothing for every agent that predates this feature.
  const onRunCompleteQuiet = outcomeStore
    ? outcomeDetectionHook({ outcomeStore })
    : undefined;
  const onRunComplete = outcomeStore
    ? outcomeDetectionHook({
        outcomeStore,
        onRecord: (record) => {
          if (!ctxForInboxKick) return;
          const run = runStore.getRun(record.runId);
          if (!run) return;
          const raised = raiseOutcomeInbox(inboxStore, record, run, dashboardBaseUrl);
          if (!raised) return;
          publishInboxChanged(ctxForInboxKick, raised.message.id, raised.message.status);
          if (raised.coalesced) {
            // Same rule as run-failure: a note on an existing thread is input
            // for its NEXT turn, not grounds to start a parallel one.
            if (raised.response) {
              publishInboxEvent(ctxForInboxKick, raised.message.id, 'message:created', {
                responseId: raised.response.id, role: 'system', body: raised.response.body, createdAt: raised.response.createdAt,
              });
            }
            return;
          }
          maybeAutoFirstTouch(ctxForInboxKick, raised.message.id, runTriageAgent);
        },
      })
    : undefined;

  // v2 DAG node backend. When the provider is Temporal it builds a SpawnNodeFn
  // that runs each node on the worker; every executeAgentDag call passes it as
  // deps.spawnNode. Undefined for local ⇒ in-process execution (unchanged).
  const workflowSpawnNode = provider.createSpawnNode?.();

  const ctx: DashboardContext = {
    token,
    allowlist: buildLoopbackAllowlist(opts.port),
    port: opts.port,
    provider,
    workflowSpawnNode,
    temporal: opts.temporal,
    modelService: opts.modelService,
    onRunFailure,
    onRunComplete,
    onRunCompleteQuiet,
    outcomeStore,
    runStore,
    agentStore,
    loadAgents: () => loadAgents({ directories: opts.agentDirs }),
    // Behavior specs are re-read per request rather than cached: they are
    // hand-edited files, and an author expects a refresh to show their edit.
    loadBehaviors: () => loadBehaviors({ scopes: defaultBehaviorScopes() }),
    secretsStore,
    secretsSession,
    tokenPath,
    retentionDays: opts.retentionDays ?? 30,
    dbPath: opts.dbPath,
    secretsPath: opts.secretsPath,
    variablesPath: opts.variablesPath,
    rotateToken: () => rotateMcpToken(tokenPath),
    toolStore,
    variablesStore,
    llmSettingsStore,
    packsStore,
    dashboardsStore,
    layoutHintsStore,
    blockedImgHostsStore,
    inboxStore,
    // Streaming pub/sub for inbox conversation events. Powers the SSE
    // endpoint at GET /inbox/:id/events. Always instantiated — even
    // when inboxStore is unavailable the bus is a cheap empty Map,
    // and routes that don't have a store will short-circuit before
    // touching it.
    inboxEventBus: new InboxEventBus(),
    chatEventBus: new InboxEventBus({ ringSize: 400 }),
    integrationsStore,
    plannerTelemetryStore,
    plannerLoopStepLogStore,
    plannerMemoryStore,
    agentMemoryStore,
    allowUntrustedShell: opts.allowUntrustedShell ?? new Set(),
    live: true,
    activeRuns: new Map(),
    inboxTriageAbortControllers: new Map(),
    inboxTriagePendingRefires: new Set(),
    inboxTriageStopped: new Set(),
    inboxTriageCrashRetries: new Map(),
    dataDir: dirname(opts.dbPath),
    dashboardBaseUrl,
  };

  ctxForInboxKick = ctx;

  // Boot-time inbox reconciliation: settle action cards stranded `running`
  // by a restart against run-store truth, re-attach waiters to genuinely
  // in-flight Temporal runs, and (auto-triage only) re-fire triage on
  // threads whose turn died with the old process. Depends on the boot
  // run-reaper above having already finalized dead local runs. Never throws.
  try {
    reconcileInboxOnBoot(ctx);
  } catch (err) {
    console.warn('[inbox-reconcile] boot pass failed:', err instanceof Error ? err.message : String(err));
  }
  // Experiment passes a restart cut off stop where they were, to be resumed from their page (ADR-0078).
  try {
    const cut = reconcileExperimentsOnBoot(ctx);
    if (cut) console.log(`[experiments] ${String(cut)} pass(es) cut off by a restart; resume them from their pages.`);
  } catch (err) {
    console.warn('[experiments] boot pass failed:', err instanceof Error ? err.message : String(err));
  }
  // Notebook steps a restart left running stop there, with Try again / Move on (ADR-0055).
  try {
    const stopped = reconcileStepsOnBoot(ctx);
    if (stopped) console.log(`[notebook-steps] ${String(stopped)} step(s) left running by a restart now stopped short.`);
  } catch (err) {
    console.warn('[notebook-steps] boot pass failed:', err instanceof Error ? err.message : String(err));
  }

  // Autonomous first-touch sweeper — the durable half of auto-triage (the
  // insert-hook kick above is the low-latency half). Every sweep is a no-op
  // while SUA_INBOX_AUTO_TRIAGE is off. Same lifecycle shape as the
  // stuck-run watchdog: unref'd, stopped on close().
  const stopInboxSweeper = startInboxSweeper(ctx, runTriageAgent);
  // Questions from ask nodes: expire unanswered ones, raise any missing inbox item.
  const stopQuestionSweeper = startQuestionSweeper(ctx);

  // Daily run digest — the first `cadence` producer. Posts one low-priority
  // inbox thread each morning summarizing the previous day's runs (skipped
  // while SUA_DAILY_DIGEST=0). Same lifecycle as the sweeper; publishes via an
  // injected callback so this stays out of routes/.
  // Notebooks' own schedules (their cadence): runs each one's pipeline when due.
  const stopNotebookCadence = startNotebookCadence(ctx);

  const stopDailyDigest = startDailyDigest(ctx, {
    onPosted: (id, status) => publishInboxChanged(ctx, id, status),
    excludeAgent: (name) => SYSTEM_AGENT_IDS.has(name),
  });

  // Scheduler-down watcher: a crashed scheduler fails nothing, so no
  // run-failure thread ever opens. Posts one `system-health` thread per
  // crash and resolves it when the scheduler heartbeats again.
  const stopSchedulerHealth = ctx.inboxStore
    ? startSchedulerHealthInbox(ctx.inboxStore, ctx.dataDir, {
        onChanged: (m) => publishInboxChanged(ctx, m.id, m.status),
      })
    : () => {};

  // Providers retire models; a retired Codex model fails every attempt over to
  // the next provider without failing the run. Tell sua once per model.
  const stopModelWatch = ctx.inboxStore
    ? startModelWatch(ctx.inboxStore, () => ({
        settings: ctx.llmSettingsStore?.get(),
        agents: ctx.agentStore.listAgents(),
      }), {
        onChanged: (m) => publishInboxChanged(ctx, m.id, m.status),
      })
    : () => {};

  // The /agents page sorts agents into groups with this system agent; install
  // (or refresh) it here so page loads never import agents themselves.
  try { installCatalogSorter(ctx); } catch { /* the catalog just stays unsorted */ }
  // The same for the Notebooks list's topic tags.
  try { installNotebookTagger(ctx); } catch { /* notebooks just stay untagged */ }
  // And for reading what's pasted for a notebook into a short profile.
  try { installGivenReader(ctx); } catch { /* steps just get the text as pasted */ }
  // And the judge an experiment's scorers can use.
  try { installExperimentJudge(ctx); } catch { /* a judge scorer says it isn't installed */ }

  const app = buildDashboardApp(ctx);

  // Pay the detectLlms() spawn cost (and any Apple-runner compile) off the
  // request path, so the gate check on the first `GET /` is a cache read.
  warmProviderReadiness(ctx);

  if (host !== '127.0.0.1' && host !== '::1' && host !== 'localhost') {
    console.warn(
      `[warning] Dashboard binding to non-loopback host "${host}". The bearer token ` +
      `is your only defense against remote callers — keep ${tokenPath} secret.`,
    );
  }

  const server = await listenWithErrors(app, opts.port, host);
  // Live chat (agent conversations) over a WebSocket on the same port.
  const chatSocket = attachChatSocket(server, ctx);

  const authUrl = `http://${host}:${opts.port}/auth#token=${token}`;

  return {
    server,
    authUrl,
    async close() {
      clearInterval(stuckWatchdog);
      stopInboxSweeper();
      stopQuestionSweeper();
      stopDailyDigest();
      stopNotebookCadence();
      stopSchedulerHealth();
      stopModelWatch();
      // `server.close()` only stops accepting NEW connections; it resolves its
      // callback once EXISTING ones drain. The inbox SSE stream and the 2s poll
      // keep-alives never close on their own, so a naive close() hangs forever —
      // SIGTERM appears to do nothing and the process becomes a zombie squatting
      // on the port (the EADDRINUSE-on-restart symptom). Force-terminate the
      // lingering sockets after asking the server to stop. `closeAllConnections`
      // exists on Node 18.2+; optional-chain it so older runtimes degrade to the
      // old (hanging) behavior rather than throwing.
      // Upgraded WebSocket connections aren't HTTP connections, so
      // closeAllConnections() doesn't reach them; close them first.
      chatSocket.close();
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections?.();
      });
      for (const stop of ctx.stopOnClose ?? []) stop();
      // Work in flight finishes, or is stopped and records that, before the stores close (lib/shutdown.ts).
      const { stopped, unfinished } = await settleInFlight(ctx, opts.shutdownGraceMs);
      if (stopped.length) console.warn(`[shutdown] Stopped ${stopped.length} still running after the grace period: ${stopped.slice(0, 10).join(', ')}`);
      if (unfinished.length) console.warn(`[shutdown] Closing with work unfinished: ${unfinished.slice(0, 10).join(', ')}`);
      await provider.shutdown();
      runStore.close();
      agentStore.close();
    },
  };
}

export { buildDashboardApp as _buildDashboardApp };
export type { DashboardContext } from './context.js';
export { getBuildInfo } from './build-info.js';
export type { BuildInfo } from './build-info.js';
