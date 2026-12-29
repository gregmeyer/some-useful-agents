/**
 * Inbox triage / actions / extraction ENGINE.
 *
 * Extracted from inbox.ts: the triage agent spawner, the proposed-action
 * executor, the auto-propose / auto-commit helpers, and the learning
 * extractor. The D↔E call cycle (runTriageAgent ↔ runProposedAction /
 * maybeRefireTriage) lives entirely in this one file so no cross-file
 * import cycle is created — the route handlers in inbox.ts call into the
 * exported entry points only.
 */

import { startAskedNotebook } from '../lib/notebook-request.js';
import { fileRunPictures } from '../lib/run-pictures.js';
import { contextWithAttachments, fileThreadAttachments } from '../lib/conversation-attach.js';
import { inBackground } from '../lib/background.js';
import { randomUUID } from 'node:crypto';
import { meetingWhenWords } from '../lib/notebook-edit.js';
import { forkForNotebook } from '../lib/agent-fork.js';
import { proposedSkillsJson, checkCardSkills, saveCardSkills } from '../lib/skill-proposals.js';
import { parseAgentEdit, prepareAgentEdit, applyAgentEdit, preservedNote } from '../lib/agent-edit.js';
import { TOOL_REFACTOR_APPLY, readToolRefactorInputs, applyToolRefactor } from '../lib/tool-refactor.js';
import { startToolRefactor } from '../lib/tool-refactor-draft.js';
import { executeSkillSave, skillsForTriage, skillsLinked, startSkillDraft } from '../lib/skill-actions.js';
import { executeTemplateSave, startTemplateDraft } from '../lib/template-actions.js';
import { rerunNotebook, createNotebookFrom, type NewNotebookSetup } from '../lib/notebook-create.js';
import { experimentsForTriage, experimentsLinked } from '../lib/experiment-notebook.js';
import { previewNotebookLayout, executeNotebookLayout } from '../lib/notebook-layout-action.js';
import { executeNotebookPhoto } from '../lib/notebook-photo-action.js';
import { previewBoardPage, executeBoardPage } from '../lib/board-page-action.js';
import { applyNotebookCorrection, startNotebookCorrection } from '../lib/notebook-correction.js';
import { previewNotebookTemplate, executeNotebookTemplate, templateOfNotebook } from '../lib/notebook-template-action.js';
import { templateNameFrom } from '../views/notebook-template.js';
import { notebooksOf, parseNotebookAdd, applyNotebookAdd, parseNotebookPipeline, describePipelineChange, parseNotebookSteps, describeStepsChange, notebookForThread, notebookTalkedAbout, notebooksLinked, describeNotebookForTriage, threadOptionFocus, describeCorrection } from '../lib/notebook-chat.js';
import { startNotebookSetup, startNotebookPipeline, keepIntoNotebook, passNote } from '../lib/notebook-pipeline.js';
import { parseBoardOps, previewBoardChange, applyBoardChange, boardOutlineFor, boardsOf, boardHref } from '../lib/board-arrange.js';
import { readHomeSurface, HOME_SURFACE_ID } from '../lib/home-surface.js';
import { parseSurfaceOps, previewSurfaceChange, describeHomeForTriage } from '../lib/surface-adjust.js';
import { readSettingsForm, applySettings, settingsBodyFromChanges, describeSettings } from '../lib/agent-settings.js';
import {
  type NotebookTemplate,
  executeAgentDag,
  extractPlanJson,
  extractTaggedJson,
  exportAgent,
  isAppleIntegrationEnabled,
  isTriageLearningsEnabled,
  parseAgent,
  slugifyDashboardName,
  allocateUserDashboardId,
  mutateSections,
  validateScheduleInterval,
  cronToHuman,
  CronInvalidError,
  CronTooFrequentError,
  LEARNING_CATEGORIES,
  LEARNING_SCOPES,
  type Agent,
  type Run,
  type RunStatus,
  type InboxActionMeta,
  type InboxActionStatus,
  type InboxResponse,
  type LearningCategory,
  type LearningScope,
  SurfaceStore,
  SurfaceVersionConflict,
  NotebookStore,
  calledAgentIds,
  partialInlineWidget,
  prepareViewForRender,
  viewToMessages,
  fillSubject, splitSubject, TEMPLATE_SUBJECT, givenFromAsks, subjectOut, layoutWords, templateWithEdits, templateSubjectGuess, similarNotebooks, notebookPurpose, notebookTags,
  type NotebookTemplateSetup, type Notebook,
  notebookLayoutGuide,
  suaComponentDocs,
  type ProviderFailure,
  answerStatus,
} from '@some-useful-agents/core';
import { getContext } from '../context.js';
import { startBoardBuild } from '../lib/board-build.js';
import { startViewProposal } from '../lib/view-designer.js';
import { startEditionAsk } from '../lib/edition-ask.js';
import { maybeKickoffFirstRun } from './dashboard-first-run.js';
import { buildLlmSettingsSnapshot } from '../lib/llm-settings-snapshot.js';
import { autoFixYaml } from './run-now-build.js';
import { applyProviderPin } from './build-orchestrator.js';
import { loadTriageKernel, loadTriagePlaybook } from './triage-prompt.js';
import { resolveRunBackend } from '../lib/run-backend.js';
import {
  publishInboxEvent,
  publishInboxChanged,
  addSystemMessage,
  latestUserRequest,
  localIsoNow,
  parseActionMeta,
  formatLearnings,
  formatConversationSnapshot,
  latestAskAt,
  isTriagePaused,
  TRIAGE_REJECTION_RECOVERY_NOTE,
  PENDING_USER_REPLY_WINDOW_MS,
  TRIAGE_AGENT_ID,
  SYSTEM_AGENT_IDS,
  waitingStatus,
  settleAfterAction,
} from './inbox-shared.js';
import {
  getSubAgentAllowlist,
  getRunnableCandidates,
  ensureSystemAgentCurrent,
  buildTriageCatalogJson,
  buildStrongCandidateHint,
  buildDashboardsCatalogJson,
  buildRunnableAgentSpecsJson,
  enrichAgentAnalyzerInputs,
  enrichAgentCatalogSearchInputs,
  enrichAgentBuilderInputs,
  extractAgentBuilderProviderPin,
  deriveRunFailureReason,
  collectRunSummary,
  collectOutcomeSummary,
} from './inbox-catalog.js';
import {
  parseProposedActions,
  mergeListActions,
  parseTriageLinks, parseTriageWidget, parseTriageOpen,
  triageReplyBody,
  hasRecoveryRefireSinceLastUser,
  postTriageFailureFallback,
  planTriageCrashRecovery,
  hasMatchingFailedAction,
  fixLoopExhausted,
  fixTargetOf,
  countAppliedFixes,
} from './inbox-plan.js';
import { canRenderInlineInboxWidget } from './inbox-widgets.js';

/** Experimental learnings extractor — route-dispatched on thread resolve. */
const LEARNING_EXTRACTOR_AGENT_ID = 'inbox-learning-extractor';
/** Sources rich enough to learn from (agentId reliably present). */
const LEARNING_SOURCES: ReadonlySet<string> = new Set(['run-failure', 'permission-request']);
/** Cap a stored lesson; the extractor is told ~280, this is the hard limit. */
const LEARNING_MAX_CHARS = 600;

/**
 * Agent IDs that the inbox-triage agent is allowed to propose running
 * on the operator's behalf. Each entry that resolves to an installed
 * (or auto-importable) agent becomes available to triage. v1 keeps
 * this hardcoded — a future PR can move it to a per-area config.
 *
 * `agent-analyzer` is the agent behind the "Suggest improvements"
 * button on the agent detail page. When triage proposes it, the route
 * auto-injects AGENT_YAML (from the inbox message's agentId) +
 * LAST_RUN_OUTPUT, mirroring the analyze route at
 * `run-now-build.ts:415`.
 */
/**
 * Agents whose proposed-action cards are auto-approved when triage
 * emits them — they kick straight to `running` without waiting for an
 * operator click. The set is the proven safe chain: analyzer (read-only
 * diagnosis), editor (writes only the YAML diff already shown in the
 * card), catalog-search (read-only catalog probe). Anything outside
 * this set still requires manual Run.
 *
 * Operator can still skip an in-flight action via the standard
 * action-card controls, and the chevron/dismiss flows are unaffected.
 *
 * v1 keeps this hardcoded. A future PR can move it to a per-thread or
 * global override (`data/.sua/inbox-settings.json`) once a non-trivial
 * subset of operators want different defaults.
 */
// `agent-editor` is NOT here: replacing an agent's definition always waits
// for the operator to read the diff and approve it (an operator can still
// opt it in with the per-agent trust toggle).
const TRIAGE_AUTO_APPROVE_AGENTS: ReadonlySet<string> = new Set([
  'agent-analyzer',
  'agent-catalog-search',
  'agent-builder',
  'dashboard-editor',
  'agent-schedule',
  'board-build',
  // Only asks for a proposal; the operator compares and chooses on the View page.
  'view-redesign',
  // Only works out changes to Today's edition; each is applied (or a run started) on Pulse.
  'edition-ask',
  // Additive and removable entry by entry: what you said goes into the notebook as you talk.
  'notebook-add',
  // Only works out what a correction changes; applying it is its own card.
  'notebook-correct',
  // Only drafts a shared tool and the agents' changes; saving them is its own card.
  'tool-refactor',
  // Only drafts a skill; saving it is its own card.
  'skill-draft',
  // Only drafts a template; saving it is its own card.
  'template-draft',
  // A question asked: sua researches it and writes the answer, within the run and day spend limits.
  'notebook-ask',
]);

/**
 * Should a proposed action for `agentId` auto-run, per operator trust policy?
 *
 * Resolution order (operator-tunable trust, B2):
 *   1. Global autonomy mode — `off`/`propose-only` mean NOTHING auto-runs
 *      (the operator wants to approve everything, or paused the loop).
 *   2. An explicit per-agent policy the operator set (`auto` | `propose`).
 *   3. The engine's compiled default set (`TRIAGE_AUTO_APPROVE_AGENTS`).
 *
 * With no store or an empty trust table this is exactly the old behavior, so
 * the policy layer is inert until the operator edits it. Exported so the UI
 * can render the same verdict it enforces ("auto-runs" vs "needs approval").
 */
/** A commitment chip for work that waits for the operator's Run. Pure. */
export function waitingChip(summary: string): string {
  return /^waiting for you/i.test(summary) ? summary : `waiting for you: ${summary}`;
}

/** The agents a proposed action starts on its own right now (the rest wait for Run), for triage's STARTS_ON_ITS_OWN. */
export function startsOnItsOwn(ctx: ReturnType<typeof getContext>, agentIds: readonly string[]): string[] {
  return agentIds.filter((id) => isAutoApproved(ctx, id));
}

export function isAutoApproved(ctx: ReturnType<typeof getContext>, agentId: string): boolean {
  const store = ctx.inboxStore;
  if (!store) return TRIAGE_AUTO_APPROVE_AGENTS.has(agentId);
  if (store.getAutonomyMode() !== 'full') return false;
  const explicit = store.getAgentTrust(agentId);
  if (explicit) return explicit === 'auto';
  return TRIAGE_AUTO_APPROVE_AGENTS.has(agentId);
}

/**
 * Is an agent eligible for auto-approval AT ALL (ignoring the current global
 * mode)? True when it's in the compiled default set or the operator explicitly
 * set it to `auto`. Drives which action cards show the per-agent trust toggle.
 */
export function isAutoApprovable(ctx: ReturnType<typeof getContext>, agentId: string): boolean {
  const explicit = ctx.inboxStore?.getAgentTrust(agentId);
  if (explicit) return explicit === 'auto';
  return TRIAGE_AUTO_APPROVE_AGENTS.has(agentId);
}

/**
 * Agent IDs handled by the route directly rather than dispatched as a
 * sub-agent run. The "agent" entry here exists so the allowlist + UI
 * affordances behave consistently, but the actual side effect (e.g.
 * committing a YAML change via `agentStore.upsertAgent`) is performed
 * synchronously inside `runProposedAction`.
 */
const ROUTE_HANDLED_AGENTS: ReadonlySet<string> = new Set(['agent-editor', 'agent-compose', 'dashboard-editor', 'agent-schedule', 'agent-settings', 'adjust-surface', 'arrange-board', 'board-page', 'notebook-add', 'notebook-pipeline', 'notebook-step', 'notebook-steps', 'notebook-create', 'notebook-ask', 'notebook-rerun', 'notebook-layout', 'notebook-photo', 'notebook-template', 'notebook-correct', 'notebook-correct-apply', 'board-build', 'view-redesign', 'edition-ask', TOOL_REFACTOR_APPLY, 'tool-refactor', 'skill-draft', 'skill-save', 'template-draft', 'template-save']);

/**
 * Hard cap on `action`-role responses per inbox message. Triage gets a
 * follow-up turn after each action resolves; without a cap, a bad
 * prompt could fan out indefinitely. 24 (about two per turn of
 * MAX_AUTO_TRIAGE_TURNS) so this cap doesn't end a long chain before the
 * turn cap would; it was 10.
 */
export const MAX_ACTIONS_PER_MESSAGE = 24;

/** Truncate the sub-agent run output that's stored in action meta. */
const ACTION_RESULT_PREVIEW_LIMIT = 500;

/**
 * Triage is "pending" — and the modal should keep polling — if any of:
 *   (a) the message has a triageRunId whose run is in flight,
 *   (b) the most recent response is from the user, posted in the
 *       last 30 seconds, with no later triage / system / action reply
 *       (covers the race between POST /respond returning 204 and the
 *       dag-executor inserting its run-store row), or
 *   (c) any `action`-role response on this message is in `running`
 *       state (the sub-agent is mid-flight; updates land via
 *       updateResponse and the modal should re-render).
 */
export function isTriagePending(
  ctx: ReturnType<typeof getContext>,
  message: { triageRunId?: string; source?: string; agentId?: string },
  responses: InboxResponse[],
): boolean {
  // A run's question (ask node) is answered by a person, never triaged.
  if (message.source === 'question') return false;
  // An agent's conversation is answered by the agent (its turn streams on its own channel).
  if (message.source === 'conversation' && message.agentId) return false;
  if (message.triageRunId) {
    try {
      const run = ctx.runStore.getRun(message.triageRunId);
      if (run && (run.status === 'pending' || run.status === 'running')) return true;
    } catch { /* ignore */ }
  }
  for (const r of responses) {
    if (r.role !== 'action') continue;
    const meta = parseActionMeta(r);
    if (meta?.status === 'running') return true;
  }
  if (responses.length === 0) return false;
  const last = responses[responses.length - 1];
  if (last.role !== 'user') return false;
  return Date.now() - last.createdAt < PENDING_USER_REPLY_WINDOW_MS;
}

/** Poll the shared run row until it reaches a terminal status (the worker
 * activity owns the lifecycle for durable runs). Returns the last-seen run on
 * timeout so a long build isn't mis-reported as failed prematurely.
 * Exported for the boot reconciler's resume waiters. */
export async function awaitRunTerminal(
  ctx: ReturnType<typeof getContext>,
  runId: string,
  capMs = 600_000,
): Promise<Run | null> {
  const terminal = new Set<RunStatus>(['completed', 'failed', 'cancelled']);
  const deadline = Date.now() + capMs;
  for (;;) {
    let run: Run | null;
    try { run = ctx.runStore.getRun(runId); } catch { run = null; }
    if (run && terminal.has(run.status)) return run;
    if (Date.now() >= deadline) return run;
    await new Promise((r) => setTimeout(r, 750));
  }
}

/**
 * Run a dispatched sub-agent to completion via the right backend.
 *
 * Temporal: submit the WHOLE DAG to the worker (submitDagRun) and poll the run
 * row to terminal — NOT per-node orchestration from the dashboard. Integration
 * tools (apple, csv, sqlite, postgres) only resolve where an IntegrationsStore
 * exists (the worker activity builds one), and the apple runner needs the GUI
 * worker's TCC grants; orchestrating here would fail to resolve or execute in
 * the grant-less dashboard. Local: no worker, so run in-process WITH the
 * integration/tool/agent stores. Either way the experimental Apple gate is
 * read from this (reliable) process and threaded to wherever the run lands.
 */
export async function runDispatchedAgentToTerminal(
  ctx: ReturnType<typeof getContext>,
  agent: Agent,
  inputs: Record<string, string>,
  onRunId?: (runId: string) => void,
): Promise<{ id: string; status: RunStatus; result?: string; error?: string }> {
  if (resolveRunBackend(ctx.provider, agent) === 'temporal' && ctx.provider.submitDagRun) {
    const submitted = await ctx.provider.submitDagRun(agent, {
      inputs,
      triggeredBy: 'dashboard',
      variablesPath: ctx.variablesPath,
      dataRoot: ctx.agentStore.dataRoot,
      llmProviders: buildLlmSettingsSnapshot(ctx)?.providers,
      allowUntrustedShell: ctx.allowUntrustedShell ? [...ctx.allowUntrustedShell] : undefined,
      experimentalApple: isAppleIntegrationEnabled(),
    });
    // Surface the runId the instant it exists so the Stop route can reach
    // this in-flight run (via provider.cancelRun) before it reaches terminal.
    try { onRunId?.(submitted.id); } catch { /* best-effort */ }
    const final = await awaitRunTerminal(ctx, submitted.id);
    return {
      id: submitted.id,
      status: final?.status ?? 'failed',
      result: typeof final?.result === 'string' ? final.result : undefined,
      error: final?.error ?? (final ? undefined : 'Run did not finish within the dispatch window.'),
    };
  }
  // Pre-generate the runId + AbortController and register in activeRuns
  // (same shape as the triage run itself) so the Stop route can cancel an
  // in-flight sub-agent action instead of only suppressing the next turn.
  const runId: string = randomUUID();
  const abortController = new AbortController();
  ctx.activeRuns.set(runId, abortController);
  // Publish the runId before dispatch so the Stop route can find the
  // registered AbortController (keyed by runId) and abort this run mid-flight.
  try { onRunId?.(runId); } catch { /* best-effort */ }
  try {
    const run = await executeAgentDag(
      agent,
      { triggeredBy: 'dashboard', inputs, runId, signal: abortController.signal },
      {
        runStore: ctx.runStore,
        secretsStore: ctx.secretsStore,
        variablesStore: ctx.variablesStore,
        integrationsStore: ctx.integrationsStore,
        toolStore: ctx.toolStore,
        agentStore: ctx.agentStore,
        dataRoot: ctx.agentStore.dataRoot,
        llmSettings: buildLlmSettingsSnapshot(ctx),
        // Deliberately NO onRunFailure: this run IS an inbox action — its
        // failure lands on the action card (refusalReason + follow-up triage
        // turn). Raising a second run-failure thread for it would be noise.
        //
        // Outcome detection DOES run, but in record-only mode for the same
        // reason: verification (`verifyResolveEvidence`) needs a record for
        // this run to tell whether the action actually achieved anything,
        // while raising an outcome thread from inside a thread would start a
        // parallel conversation about the work we're already discussing.
        onRunComplete: ctx.onRunCompleteQuiet,
        experimentalApple: isAppleIntegrationEnabled(),
      },
    );
    return {
      id: run.id,
      // Stopped from the Stop button: say so, whatever the node reported (a shell step reads it as a timeout).
      status: abortController.signal.aborted && run.status !== 'completed' ? 'cancelled' : run.status,
      result: typeof run.result === 'string' ? run.result : undefined,
      error: run.error,
    };
  } finally {
    ctx.activeRuns.delete(runId);
  }
}

/**
 * Execute a single proposed action: walks meta through `running`,
 * dispatches the sub-agent (on the Temporal worker when that's the backend),
 * then patches meta to `completed | failed` with run lineage + a short result
 * preview. When all proposed actions on the parent message have resolved (any
 * non-`proposed` state) AND at least one ran, re-fire triage so it can
 * summarize the outcome in the conversation.
 */
export async function runProposedAction(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  response: InboxResponse,
  meta: InboxActionMeta,
): Promise<void> {
  try {
    await runProposedActionNow(ctx, messageId, response, meta);
  } finally {
    // The card is done: the thread waits on you only if it still asks something. A step card that started an update leaves
    // work running; the update settles the thread again when it ends.
    try {
      const msg = ctx.inboxStore?.get(messageId);
      const nb = msg ? notebookForThread(ctx, messageId, msg.contextJson) : undefined;
      settleAfterAction(ctx, messageId, { stillWorking: !!nb && !!ctx.notebookPipelines?.has(nb.id), waitsOnPerson: !!nb && answerStatus(nb) === 'waiting on you' });
    } catch { /* the thread keeps its status */ }
  }
}

async function runProposedActionNow(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  response: InboxResponse,
  meta: InboxActionMeta,
): Promise<void> {
  if (!ctx.inboxStore) return;

  // The route handler already transitioned proposed → running
  // atomically (see /actions/:rid/run); meta passed in already
  // carries status='running' + startedAt.
  const startedAt = meta.startedAt ?? Date.now();

  // Route-handled agents (e.g. agent-editor) perform their side
  // effect synchronously inside the route — no DAG dispatch. The
  // YAML on disk for these agents is a stub that documents the
  // contract; the actual write happens here.
  if (ROUTE_HANDLED_AGENTS.has(meta.agentId)) {
    const result = await executeRouteHandledAgent(ctx, messageId, meta);
    // Approved but not yet (a correction while its notebook runs a step): the card waits, saying what for.
    if (result.status === 'proposed') {
      ctx.inboxStore.updateResponse(response.id, {
        metaJson: JSON.stringify({ ...meta, status: 'proposed', startedAt: undefined, waitingFor: result.waitingFor }),
      });
      publishInboxEvent(ctx, messageId, 'action:status', { responseId: response.id, status: 'proposed', agentId: meta.agentId });
      return;
    }
    const endedAt = Date.now();
    ctx.inboxStore.updateResponse(response.id, {
      metaJson: JSON.stringify({
        ...meta,
        status: result.status,
        startedAt,
        endedAt,
        resultSummary: result.summary,
        refusalReason: result.refusalReason,
      }),
    });
    publishInboxEvent(ctx, messageId, 'action:status', {
      responseId: response.id,
      status: result.status,
      agentId: meta.agentId,
      startedAt,
      endedAt,
      resultSummary: result.summary,
      refusalReason: result.refusalReason,
    });
    // A notebook step runs in the background and posts how it went itself; a
    // follow-up turn now would only guess ("still running…") and go stale.
    // A correction posts its own card (or question), and its rewrite says how it went.
    if (meta.agentId !== 'notebook-step' && meta.agentId !== 'notebook-ask' && meta.agentId !== 'notebook-correct' && meta.agentId !== 'notebook-correct-apply' && meta.agentId !== 'tool-refactor' && meta.agentId !== 'skill-draft' && meta.agentId !== 'template-draft') maybeRefireTriage(ctx, messageId);
    return;
  }

  const subAgent = ctx.agentStore.getAgent(meta.agentId);
  if (!subAgent) {
    const endedAt = Date.now();
    const refusalReason = `Agent "${meta.agentId}" is not installed.`;
    ctx.inboxStore.updateResponse(response.id, {
      metaJson: JSON.stringify({
        ...meta,
        status: 'failed',
        endedAt,
        refusalReason,
      }),
    });
    publishInboxEvent(ctx, messageId, 'action:status', {
      responseId: response.id,
      status: 'failed',
      agentId: meta.agentId,
      endedAt,
      refusalReason,
    });
    return;
  }

  // "Enable & run": the operator approved running an agent that hadn't
  // been granted inbox-run permission. The approval IS the grant — flip
  // permissions.inboxRunnable durably, then fall through to the normal
  // run. Idempotent if it's somehow already set. Revocable from the
  // agent's Config tab. Never auto-runs without this explicit approval.
  if (meta.grantsInboxRunnable && !subAgent.permissions?.inboxRunnable) {
    try {
      ctx.agentStore.upsertAgent(
        { ...subAgent, permissions: { ...subAgent.permissions, inboxRunnable: true } },
        'dashboard',
        'Granted inboxRunnable via inbox approve-to-run',
      );
      // Past-tense + no "running it now…": the grant note's created_at is
      // later than the action card (proposed earlier), so it renders BELOW
      // the run result. "Running it now…" then reads as if the run hasn't
      // happened — confusing the operator AND the follow-up triage turn into
      // "wait for the result" when it already finished. State only the durable
      // fact; the action card itself shows the run's outcome.
      const note = `Enabled **${subAgent.name}** to run from inbox threads — revoke any time in its Config tab.`;
      const sysReply = ctx.inboxStore.addResponse(messageId, 'system', note);
      publishInboxEvent(ctx, messageId, 'message:created', {
        responseId: sysReply.id, role: 'system', body: note, createdAt: sysReply.createdAt,
      });
    } catch { /* grant is best-effort — fall through and let the run proceed */ }
  }

  // Per-agent input enrichment. Triage's prompt context can't carry
  // heavyweight inputs (full agent YAMLs, catalog snapshots), so we
  // inject them here at action-run time based on agentId.
  //
  // Pre-flight the analyzer dispatch: if the inbox message's
  // referenced agent isn't installed locally, enrichment will leave
  // AGENT_YAML empty and the analyzer dies at input resolution with a
  // generic "Missing required input" — confusing for the operator
  // because it looks like a triage / analyzer bug rather than the
  // real cause (target agent not in the catalog). Refuse the dispatch
  // up front with a clear conversation message instead.
  let effectiveInputs = meta.inputs;
  if (meta.agentId === 'agent-analyzer') {
    const parentMessage = ctx.inboxStore.get(messageId);
    // The agent to analyze: an explicit AGENT_ID from triage (so it can analyze
    // ANY agent, e.g. one it just built, or on a manual thread) wins; otherwise
    // fall back to the thread's own target agent. Without this, the analyzer's
    // preflight node hard-fails (exit 1, "requires AGENT_YAML") whenever the
    // thread has no agentId — the bug that made every analyzer run on a manual
    // thread fail.
    const targetAgentId = meta.inputs.AGENT_ID?.trim() || parentMessage?.agentId;
    if (!targetAgentId) {
      const reason = `Can't run agent-analyzer — there's no agent to analyze on this thread. Tell me which installed agent to look at (or run it from its /agents/<id> page).`;
      const endedAt = Date.now();
      ctx.inboxStore.updateResponse(response.id, {
        metaJson: JSON.stringify({ ...meta, status: 'failed', startedAt, endedAt, refusalReason: reason }),
      });
      publishInboxEvent(ctx, messageId, 'action:status', {
        responseId: response.id, status: 'failed', agentId: meta.agentId, startedAt, endedAt, refusalReason: reason,
      });
      const sysReply = ctx.inboxStore.addResponse(messageId, 'system', reason);
      publishInboxEvent(ctx, messageId, 'message:created', {
        responseId: sysReply.id, role: 'system', body: reason, createdAt: sysReply.createdAt,
      });
      maybeRefireTriage(ctx, messageId);
      return;
    }
    if (!ctx.agentStore.getAgent(targetAgentId)) {
      const reason = `Can't dispatch agent-analyzer — the target agent "${targetAgentId}" is not installed in this catalog. Install it (e.g. from agents/examples or via the Agents → Import page) and try again.`;
      const endedAt = Date.now();
      ctx.inboxStore.updateResponse(response.id, {
        metaJson: JSON.stringify({
          ...meta,
          status: 'failed',
          startedAt,
          endedAt,
          refusalReason: reason,
        }),
      });
      publishInboxEvent(ctx, messageId, 'action:status', {
        responseId: response.id,
        status: 'failed',
        agentId: meta.agentId,
        startedAt,
        endedAt,
        refusalReason: reason,
      });
      const sysReply = ctx.inboxStore.addResponse(messageId, 'system', reason);
      publishInboxEvent(ctx, messageId, 'message:created', {
        responseId: sysReply.id,
        role: 'system',
        body: reason,
        createdAt: sysReply.createdAt,
      });
      maybeRefireTriage(ctx, messageId);
      return;
    }
    effectiveInputs = enrichAgentAnalyzerInputs(ctx, targetAgentId, meta.inputs);
  } else if (meta.agentId === 'agent-catalog-search') {
    effectiveInputs = enrichAgentCatalogSearchInputs(ctx, meta.inputs);
  } else if (meta.agentId === 'agent-builder') {
    effectiveInputs = enrichAgentBuilderInputs(ctx, meta.inputs);
  }

  // Provider pin from triage's action inputs. agent-builder is the
  // only consumer today — operator says "build it on apple" and triage
  // emits PROVIDER=apple-foundation-models. The pin runs first in the
  // waterfall; the global fallback chain still applies on classified
  // failures. Strip is already handled inside enrichAgentBuilderInputs.
  let dispatchAgent = subAgent;
  if (meta.agentId === 'agent-builder') {
    const providerPin = extractAgentBuilderProviderPin(meta.inputs);
    if (providerPin) dispatchAgent = applyProviderPin(subAgent, providerPin);
  }

  let outcome: ActionRunOutcome;
  let filed: string | undefined;
  try {
    outcome = await runDispatchedAgentToTerminal(ctx, dispatchAgent, effectiveInputs, (runId) => {
      // Persist the runId onto the action card meta the moment the run
      // starts — NOT just at finalize. Without this the card stays `running`
      // with no runId for its whole lifetime, so the Stop route's
      // `!m.runId` guard skips it and Stop silently no-ops on an in-flight
      // action (the "Stop didn't respond" bug). Status stays `running`; the
      // normal finalize path overwrites this meta with the terminal state.
      try {
        ctx.inboxStore?.updateResponse(response.id, {
          metaJson: JSON.stringify({ ...meta, status: 'running', startedAt, runId }),
        });
      } catch { /* best-effort — a missed persist just means Stop can't reach it */ }
    });
  } catch (err) {
    outcome = { status: 'failed', error: err instanceof Error ? err.message : String(err) };
  }
  // In a notebook's conversation, what the agent found goes into the notebook
  // (options, evidence, "searched X: nothing yet"), before sua follows up.
  // A decided or stopped notebook still keeps it (you asked for this run); only an archived one doesn't.
  if (outcome.status === 'completed' && outcome.id && !SYSTEM_AGENT_IDS.has(meta.agentId)) {
    try {
      const msg = ctx.inboxStore?.get(messageId);
      const nb = msg ? notebookForThread(ctx, messageId, msg.contextJson) : undefined;
      // What it filed goes on the action, so sua's follow-up knows the notebook already has it.
      if (nb && !nb.archivedAt) filed = passNote(meta.agentId, await keepIntoNotebook(ctx, nb, meta.agentId, outcome.id, outcome.result ?? ''));
    } catch { /* the conversation still goes on */ }
  }
  finalizeActionFromOutcome(ctx, messageId, response.id, filed ? { ...meta, notebookFiled: filed } : meta, outcome, { startedAt });
}

/**
 * The terminal state of a dispatched action's run, as seen by the
 * finalizer. `id` is absent when the dispatch itself threw before a run
 * row existed (the finalizer then reports the raw error instead of a
 * run-derived failure reason).
 */
export interface ActionRunOutcome {
  id?: string;
  status: RunStatus;
  result?: string;
  error?: string;
}

/**
 * Settle an action's meta from its run outcome: patch the response to
 * `completed | failed` with run lineage + a short result preview, publish
 * the terminal `action:status` event, fire the per-agent post-processing
 * hooks (analyzer → propose editor card; builder → commit draft + propose
 * install), and re-fire triage so it can summarize.
 *
 * Extracted from the tail of `runProposedAction` so the boot reconciler can
 * settle actions stranded `running` by a restart through the exact same
 * path as a live dispatch. `refire: false` lets the reconciler finalize
 * without spawning a triage turn (it gates refires on the auto-triage flag).
 */
export function finalizeActionFromOutcome(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  responseId: string,
  meta: InboxActionMeta,
  outcome: ActionRunOutcome,
  opts: { startedAt?: number; refire?: boolean } = {},
): void {
  if (!ctx.inboxStore) return;
  const startedAt = opts.startedAt ?? meta.startedAt;
  const runId = outcome.id;
  let nextStatus: InboxActionStatus = 'failed';
  let resultSummary: string | undefined;
  let refusalReason: string | undefined;
  if (outcome.status === 'completed') {
    nextStatus = 'completed';
    const fullResult = outcome.result ?? '';
    resultSummary = fullResult.length > ACTION_RESULT_PREVIEW_LIMIT
      ? fullResult.slice(0, ACTION_RESULT_PREVIEW_LIMIT) + '…'
      : fullResult;
  } else if (runId) {
    refusalReason = deriveRunFailureReason(ctx, runId, outcome.error ?? `Run ended in status ${outcome.status}.`);
  } else {
    refusalReason = outcome.error;
  }
  const endedAt = Date.now();
  ctx.inboxStore.updateResponse(responseId, {
    metaJson: JSON.stringify({
      ...meta,
      status: nextStatus,
      startedAt,
      endedAt,
      runId,
      resultSummary,
      refusalReason,
    }),
  });
  publishInboxEvent(ctx, messageId, 'action:status', {
    responseId,
    status: nextStatus,
    agentId: meta.agentId,
    startedAt,
    endedAt,
    runId,
    resultSummary,
    refusalReason,
  });

  // After agent-analyzer completes successfully, look for a
  // `<yaml>...</yaml>` block in the `analyze` (or `fix`) node output —
  // NOT the run-level result, which is the trailing `validate` shell
  // node's `{valid:true}` JSON. If present + valid + targeting the
  // inbox message's agent, auto-propose an agent-editor action card
  // with the parsed YAML.
  if (meta.agentId === 'agent-analyzer' && nextStatus === 'completed' && runId) {
    maybeAutoProposeEditorAction(ctx, messageId, runId);
  } else if (meta.agentId === 'agent-builder' && nextStatus === 'completed' && runId && !helperFor(ctx, meta)) {
    maybeAutoProposeBuilderInstallAction(ctx, messageId, runId);
  }

  // After agent-builder completes, the designed agent only exists as a
  // `<yaml>` block in the run output — agent-builder validates but never
  // commits. Persist it (as a draft) so `/agents/<id>` actually resolves
  // and triage can propose running it. Without this the agent is a ghost:
  // triage reports success on a build that produced text, not a catalog
  // entry.
  if (meta.agentId === 'agent-builder' && nextStatus === 'completed' && runId) {
    const built = maybeCommitBuiltAgent(ctx, messageId, runId);
    // Built as a helper for another agent: work out where that agent calls it.
    const parent = helperFor(ctx, meta);
    if (built && parent && built !== parent) proposeWiring(ctx, messageId, parent, built);
  }

  // A picture the run made goes into the answer the conversation is about,
  // said here before sua replies (so it says where it went, not a path).
  if (nextStatus === 'completed' && runId) {
    try {
      if (fileRunPictures(ctx, messageId, { agentId: meta.agentId, runId }) > 0) publishInboxEvent(ctx, messageId, 'message:created', { role: 'system' });
    } catch { /* it can still be added by hand */ }
  }

  if (opts.refire !== false) maybeRefireTriage(ctx, messageId);
}

/**
 * Maximum number of consecutive auto-fired triage turns between
 * operator interventions. Each completed sub-agent action triggers a
 * triage refire (so triage can summarize what came back); if triage
 * then proposes another auto-approved action that completes, that's
 * another refire, etc. The cap prevents a runaway loop when triage
 * keeps proposing actions on its own. Reset when the operator posts
 * a user response.
 *
 * 12 leaves room for long chains (find → build → run → file → fix → rerun)
 * without a reply after every few steps; Stop, the action cap and the
 * convergence guard (repeated fixes without a good run) still end a loop
 * that isn't getting anywhere. Was 5, which paused ordinary work.
 */
export const MAX_AUTO_TRIAGE_TURNS = 12;

/** Delay before an auto-retry so a transient backend has a moment to recover. */
const TRIAGE_CRASH_RETRY_DELAY_MS = 2000;

/** Lazily-initialized per-message crash-retry counter (see DashboardContext). */
function triageCrashRetries(ctx: ReturnType<typeof getContext>): Map<string, number> {
  return (ctx.inboxTriageCrashRetries ??= new Map());
}

/** Clear a thread's crash-retry budget (a fresh user turn or a success). */
export function resetTriageCrashRetries(ctx: ReturnType<typeof getContext>, messageId: string): void {
  triageCrashRetries(ctx).delete(messageId);
}

/**
 * Count the number of `triage` responses since the most recent `user`
 * response (or message creation if no user reply yet). Drives the
 * auto-refire cap — the operator hitting Reply resets the counter so
 * fresh user input always gets a fresh budget.
 */
export function countConsecutiveTriageTurns(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
): number {
  if (!ctx.inboxStore) return 0;
  const responses = ctx.inboxStore.listResponses(messageId);
  let count = 0;
  for (let i = responses.length - 1; i >= 0; i -= 1) {
    const r = responses[i];
    if (r.role === 'user') break;
    if (r.role === 'triage') count += 1;
  }
  return count;
}

/**
 * Commit the agent that agent-builder just designed. The build DAG
 * (design → validate → fix) emits a validated `<yaml>` block in the
 * `design` (or `fix`) node output but never writes to the catalog — the
 * dashboard wizard commits separately via `/agents/build/commit`. When a
 * build runs as an inbox action there's no such step, so the agent is a
 * ghost: `/agents/<id>` 404s and triage can't run it.
 *
 * This closes that gap: parse the YAML and upsert the agent as a DRAFT
 * (visible + runnable on demand, but not live/scheduled until the operator
 * reviews it). Emits a system note with a REAL link so the operator — and
 * triage's follow-up turn — see an agent that actually exists.
 *
 * Guards: never clobber an existing non-draft agent (a real user agent
 * sharing the id wins); skip silently when no parseable YAML is present.
 */
export function maybeCommitBuiltAgent(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  builderRunId: string,
): string | undefined {
  if (!ctx.inboxStore) return undefined;
  const execs = ctx.runStore.listNodeExecutions(builderRunId);
  // Prefer `fix` (runs only when validate found issues) over `design`.
  const fix = execs.find((e) => e.nodeId === 'fix' && e.status === 'completed');
  const design = execs.find((e) => e.nodeId === 'design' && e.status === 'completed');
  const source = (fix?.result ?? design?.result ?? '').toString();
  const match = source.match(/<yaml>\s*\n?([\s\S]*?)<\/yaml>/);
  if (!match) return undefined;
  // Run the same repair the dashboard wizard applies before committing an
  // LLM-built agent. Most important here: autoFixYaml un-escapes `{ {` back to
  // `{{` in outputWidget.template / prompts — the template pipeline escapes
  // `{{` → `{ {` to prevent re-expansion, and without this repair the inbox path
  // persists the escaped form, so the widget renders a literal `{ {outputs.X}}`.
  const builtYaml = autoFixYaml(match[1].trim());
  if (builtYaml.length < 10) return undefined;

  let parsed;
  try { parsed = parseAgent(builtYaml); } catch { return undefined; }

  // Never overwrite a real (non-draft) agent that already owns this id.
  // A draft of the same id is fair game to re-commit (iterating a build).
  const existing = ctx.agentStore.getAgent(parsed.id);
  if (existing && existing.status !== 'draft') {
    const note = `Built **${parsed.name}** but an agent with id \`${parsed.id}\` already exists and is not a draft — not overwriting it. Review the build output and pick a different id if needed.`;
    const sysReply = ctx.inboxStore.addResponse(messageId, 'system', note);
    publishInboxEvent(ctx, messageId, 'message:created', {
      responseId: sysReply.id, role: 'system', body: note, createdAt: sysReply.createdAt,
    });
    return undefined;
  }

  // Commit as a draft regardless of what status the YAML declared — an
  // LLM-designed agent should not go live or scheduled without review.
  // Stamp `permissions.inboxRunnable` so the draft is immediately runnable
  // from this thread via the runnable-agent model (getSubAgentAllowlist),
  // approval-gated — "build me an agent, now run it" in one thread.
  try {
    ctx.agentStore.upsertAgent(
      {
        ...parsed,
        status: 'draft',
        permissions: { ...parsed.permissions, inboxRunnable: true },
      },
      'import',
      `Auto-committed (draft) from inbox build on thread ${messageId}`,
    );
  } catch {
    return undefined; // store rejected it (e.g. constraint) — leave the thread untouched
  }

  const href = `/agents/${parsed.id}`;
  const note = `Created **${parsed.name}** as a draft at ${href}. Review it, then approve a run to see its output here.`;
  const sysReply = ctx.inboxStore.addResponse(
    messageId,
    'system',
    note,
    JSON.stringify({ links: [{ label: `Open ${parsed.name}`, href }] }),
  );
  publishInboxEvent(ctx, messageId, 'message:created', {
    responseId: sysReply.id, role: 'system', body: note, createdAt: sysReply.createdAt,
  });
  return parsed.id;
}

/** Hoisted from the end of `runProposedAction` so route-handled and
 *  DAG-dispatched paths share the same re-fire trigger.
 *
 *  Layer 3 of the triage follow-through plan: when a sub-agent action
 *  completes and resolves all outstanding actions on the thread,
 *  re-invoke triage so it can summarize the result and either propose
 *  the next step, mark `awaiting_user`, or mark resolved. The
 *  CONVERSATION snapshot already includes each action's status +
 *  resultSummary, so triage sees what came back without any new
 *  input plumbing.
 *
 *  The cap (MAX_AUTO_TRIAGE_TURNS) prevents runaway loops. When hit,
 *  we post a system note + mark the thread awaiting_user so the
 *  operator can decide whether to continue. */
function maybeRefireTriage(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
): void {
  if (!ctx.inboxStore) return;
  // Operator hit Stop — halt the autonomous analyze→edit→refire chain. The
  // in-flight action still finishes (sub-agent runs aren't abortable mid-flight),
  // but we do NOT spawn the next triage turn. Cleared when the operator replies.
  // Checks the persisted `paused` column too, so a stop survives restarts.
  if (isTriagePaused(ctx, messageId)) return;
  if (!(allActionsResolved(ctx, messageId) && atLeastOneActionExecuted(ctx, messageId))) return;
  // The action said what it did (its card carries the summary): another turn would only
  // repeat it, 13-28s later. The thread waits on the person instead.
  const said = actionsReportedThemselves(ctx, messageId);
  if (said) {
    // Their own words as sua's reply, so it reads (links and all) as an answer.
    const reply = ctx.inboxStore.addResponse(messageId, 'triage', said.join('\n\n'));
    publishInboxEvent(ctx, messageId, 'message:created', { responseId: reply.id, role: 'triage', body: reply.body, createdAt: reply.createdAt });
    try {
      ctx.inboxStore.updateStatus(messageId, 'awaiting_user');
      publishInboxChanged(ctx, messageId, 'awaiting_user');
    } catch { /* ignore */ }
    publishInboxEvent(ctx, messageId, 'state', { phase: 'done', since: Date.now() });
    return;
  }
  if (countConsecutiveTriageTurns(ctx, messageId) >= MAX_AUTO_TRIAGE_TURNS) {
    const note = `Auto-follow-up paused after ${MAX_AUTO_TRIAGE_TURNS} consecutive triage turns. Reply or dismiss to continue.`;
    const sysReply = ctx.inboxStore.addResponse(messageId, 'system', note);
    publishInboxEvent(ctx, messageId, 'message:created', {
      responseId: sysReply.id, role: 'system', body: sysReply.body, createdAt: sysReply.createdAt,
    });
    try {
      ctx.inboxStore.updateStatus(messageId, 'awaiting_user');
      publishInboxChanged(ctx, messageId, 'awaiting_user');
    } catch { /* ignore */ }
    publishInboxEvent(ctx, messageId, 'state', { phase: 'done', since: Date.now() });
    return;
  }
  inBackground(ctx, 'runTriageAgent', runTriageAgent(ctx, messageId).catch(() => { /* swallow */ }));
}

/**
 * Synchronous executor for agents listed in `ROUTE_HANDLED_AGENTS`:
 * `agent-editor` commits a YAML change via `agentStore.upsertAgent`, and
 * `dashboard-editor` writes a user dashboard via `dashboardsStore`. Each runs
 * after validation and returns the action's terminal status + a summary line
 * for the conversation thread.
 */
async function executeRouteHandledAgent(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  meta: InboxActionMeta,
): Promise<{ status: InboxActionStatus; summary?: string; refusalReason?: string; waitingFor?: string }> {
  if (meta.agentId === 'agent-editor') {
    return executeAgentEditor(ctx, messageId, meta);
  }
  if (meta.agentId === 'agent-compose') {
    return executeAgentCompose(ctx, messageId, meta);
  }
  if (meta.agentId === 'dashboard-editor') {
    return executeDashboardEditor(ctx, meta);
  }
  if (meta.agentId === 'agent-schedule') {
    return executeAgentSchedule(ctx, meta);
  }
  if (meta.agentId === 'agent-settings') {
    return executeAgentSettings(ctx, meta);
  }
  if (meta.agentId === 'adjust-surface') {
    return executeAdjustSurface(ctx, meta);
  }
  if (meta.agentId === 'arrange-board') {
    return executeArrangeBoard(ctx, meta);
  }
  if (meta.agentId === 'board-page') {
    return executeBoardPage(ctx, meta);
  }
  if (meta.agentId === 'notebook-add') {
    return executeNotebookAdd(ctx, meta);
  }
  if (meta.agentId === 'notebook-pipeline') {
    return executeNotebookPipeline(ctx, meta);
  }
  if (meta.agentId === 'notebook-step') {
    return executeNotebookStep(ctx, meta);
  }
  if (meta.agentId === 'notebook-steps') {
    return executeNotebookSteps(ctx, meta);
  }
  if (meta.agentId === 'notebook-layout') {
    return executeNotebookLayout(ctx, meta);
  }
  if (meta.agentId === 'notebook-photo') {
    return executeNotebookPhoto(ctx, meta);
  }
  if (meta.agentId === 'notebook-template') {
    return executeNotebookTemplate(ctx, meta);
  }
  if (meta.agentId === 'notebook-correct') {
    return startNotebookCorrection(ctx, messageId, meta);
  }
  if (meta.agentId === 'notebook-correct-apply') {
    return applyNotebookCorrection(ctx, messageId, meta);
  }
  if (meta.agentId === 'tool-refactor') {
    // Works out a shared tool and each agent's change; posts the card itself.
    return startToolRefactor(ctx, messageId, meta);
  }
  if (meta.agentId === 'skill-draft') {
    // The skill-drafter writes it in the background; posts the skill-save card itself.
    return startSkillDraft(ctx, messageId, meta);
  }
  if (meta.agentId === 'skill-save') {
    return executeSkillSave(ctx, meta);
  }
  if (meta.agentId === 'template-draft') {
    // The template-drafter drafts it in the background; posts the template-save card itself.
    return startTemplateDraft(ctx, messageId, meta);
  }
  if (meta.agentId === 'template-save') {
    return executeTemplateSave(ctx, meta);
  }
  if (meta.agentId === TOOL_REFACTOR_APPLY) {
    // A shared tool and the agents that then call it: all saved, or none.
    const card = readToolRefactorInputs(meta.inputs);
    if ('error' in card) return { status: 'failed', refusalReason: card.error };
    return applyToolRefactor(ctx, card);
  }
  if (meta.agentId === 'notebook-create') {
    return executeNotebookCreate(ctx, meta, messageId);
  }
  if (meta.agentId === 'notebook-ask') {
    const ask = meta.inputs.ASK?.trim();
    if (!ask) return { status: 'failed', refusalReason: 'There is no question to look into.' };
    startAskedNotebook(ctx, { ask, ...(meta.inputs.TITLE ? { title: meta.inputs.TITLE } : {}), threadId: messageId });
    return { status: 'completed', summary: 'Working out how to research it (about a minute), then it starts by itself. I\'ll link it here.' };
  }
  if (meta.agentId === 'notebook-rerun') {
    return executeNotebookRerun(ctx, meta);
  }
  if (meta.agentId === 'board-build') {
    return executeBoardBuild(ctx, meta);
  }
  if (meta.agentId === 'view-redesign') {
    return executeViewRedesign(ctx, meta);
  }
  if (meta.agentId === 'edition-ask') {
    return executeEditionAskAction(ctx, meta);
  }
  return {
    status: 'failed',
    refusalReason: `Route-handled agent "${meta.agentId}" has no executor.`,
  };
}

/**
 * Execute a `view-redesign` action (docs/a2ui-views.md, Redesign with sua):
 * start the view designer for the agent and return the View page link at
 * once. Nothing about the agent changes until the operator uses the proposal.
 */
export function executeViewRedesign(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const id = (meta.inputs.AGENT_ID ?? '').trim();
  const agent = id ? ctx.agentStore.getAgent(id) : null;
  if (!agent) return { status: 'failed', refusalReason: `view-redesign needs the AGENT_ID of an installed agent${id ? ` ("${id}" isn't one)` : ''}.` };
  const link = `/agents/${encodeURIComponent(agent.id)}/view#redesign`;
  if (!startViewProposal(ctx, agent, meta.inputs.REQUEST ?? '')) {
    return { status: 'completed', summary: `sua is already redesigning ${agent.name}'s view (or the view designer isn't available). See ${link}.` };
  }
  return { status: 'completed', summary: `Redesigning ${agent.name}'s view now. In a minute or two the proposal is at ${link}, beside the current view; nothing changes until it's used.` };
}

/**
 * Execute an `edition-ask` action: start working out the change to Today's
 * edition (lib/edition-ask.ts) and return the Pulse link at once. The changes
 * wait on Pulse, one row each; nothing changes and nothing runs until the
 * operator presses Apply or Run there.
 */
export function executeEditionAskAction(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const out = startEditionAsk(ctx, meta.inputs.ASK ?? '');
  if (out.error) return { status: 'failed', refusalReason: out.error };
  if (out.work) ctx.boardReviewWork = out.work;
  return { status: 'completed', summary: "Working out that change to Today's edition now. In a minute the changes are on Pulse (/pulse), one row each; nothing changes until you apply them there." };
}

/**
 * Execute a `board-build` action: build a whole board from a request (docs/boards.md
 * § Build a board) — the board builder picks agents, the board is laid out and
 * run, and the inbox says when it's ready (missing agents are drafted behind
 * one approval). Starts the background build and returns at once with the link.
 */
export function executeBoardBuild(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const request = (meta.inputs.REQUEST ?? '').trim();
  if (!request) return { status: 'failed', refusalReason: 'board-build needs a REQUEST saying what the board should show.' };
  try {
    const name = (meta.inputs.NAME ?? '').trim();
    const { boardId } = startBoardBuild(ctx, { request, ...(name ? { name } : {}), origin: 'inbox' });
    return { status: 'completed', summary: `Building the board now — /dashboards/${boardId}. It picks from your agents, runs them, and a separate inbox message says when it's ready (with anything it couldn't cover).` };
  } catch (err) {
    return { status: 'failed', refusalReason: (err as Error).message };
  }
}

/**
 * Resolve a dashboard from a `target` that may be an exact id (`user:<slug>`,
 * `<pack>:<id>`) OR a human display name ("Morning Brief"). Tries: exact id,
 * then the user-namespaced slug of the name, then a case-insensitive name
 * match across all dashboards. Returns null when nothing matches (caller
 * creates). This is what prevents add-tile/create-by-name from minting a
 * duplicate of an existing dashboard.
 */
function resolveExistingDashboard(
  store: NonNullable<ReturnType<typeof getContext>['dashboardsStore']>,
  target: string,
) {
  const byId = store.getDashboard(target);
  if (byId) return byId;
  const wantSlugId = `user:${slugifyDashboardName(target)}`;
  const targetLc = target.trim().toLowerCase();
  for (const d of store.listDashboards()) {
    if (d.id === wantSlugId || d.name.trim().toLowerCase() === targetLc) return d;
  }
  return null;
}

/**
 * Execute a `dashboard-editor` action — the WRITE counterpart to `show-widget`.
 * Route-handled and synchronous (mirrors `executeAgentEditor`): mutates a user
 * dashboard via `ctx.dashboardsStore`. Two ops carried in `meta.inputs.op`:
 *
 *   create   — make an empty `user:<slug>` dashboard from a DASHBOARD name.
 *   add-tile — pin AGENT_ID's tile onto DASHBOARD (a name or an existing
 *              `user:<slug>` id), creating the dashboard if it doesn't exist,
 *              in section SECTION (default "Widgets").
 *
 * Dashboards only render tiles for agents that have a Pulse `signal`, so
 * add-tile refuses an agent without one (the kernel pre-filters via the
 * catalog's `hasSignal` flag; this is the backstop). On success the summary
 * embeds `/dashboards/<id>` — the refire turn turns that into a one-click link.
 */
export function executeDashboardEditor(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  if (!ctx.dashboardsStore) {
    return { status: 'failed', refusalReason: 'Dashboards store unavailable.' };
  }
  const store = ctx.dashboardsStore;
  const op = meta.inputs.op;

  if (op === 'create') {
    const name = (meta.inputs.DASHBOARD ?? '').trim();
    if (!name) return { status: 'failed', refusalReason: 'create requires a DASHBOARD name.' };
    // Idempotent: if a dashboard with this name/slug already exists, return it
    // rather than minting a near-duplicate `user:<slug>-<ts>`.
    const existing = resolveExistingDashboard(store, name);
    if (existing) {
      return { status: 'completed', summary: `Dashboard "${existing.name}" already exists — /dashboards/${existing.id}` };
    }
    const id = allocateUserDashboardId(name, (c) => Boolean(store.getDashboard(c)));
    store.upsertDashboard({ id, packId: null, name, layout: { sections: [] } });
    return { status: 'completed', summary: `Created dashboard "${name}" — /dashboards/${id}` };
  }

  if (op === 'add-tile') {
    const agentId = (meta.inputs.AGENT_ID ?? '').trim();
    const target = (meta.inputs.DASHBOARD ?? '').trim();
    const sectionTitle = (meta.inputs.SECTION ?? '').trim() || 'Widgets';
    if (!agentId || !target) {
      return { status: 'failed', refusalReason: 'add-tile requires AGENT_ID and DASHBOARD.' };
    }
    const agent = ctx.agentStore.getAgent(agentId);
    if (!agent) return { status: 'failed', refusalReason: `Agent "${agentId}" is not installed.` };
    if (!agent.signal) {
      return {
        status: 'failed',
        refusalReason: `${agent.name || agentId} has no Pulse signal, so it can't show as a dashboard tile. Dashboards display signal tiles only.`,
      };
    }

    // Resolve-or-create: target may be an existing dashboard id (`user:<slug>`,
    // `<pack>:<id>`) OR a display name like "Morning Brief". Resolving by name
    // is what keeps "add X to Morning Brief" from minting a duplicate when the
    // dashboard already exists under id `user:morning-brief`.
    let dash = resolveExistingDashboard(store, target);
    let id = dash?.id ?? target;
    let created = false;
    if (!dash) {
      id = allocateUserDashboardId(target, (c) => Boolean(store.getDashboard(c)));
      store.upsertDashboard({ id, packId: null, name: target, layout: { sections: [] } });
      dash = store.getDashboard(id)!;
      created = true;
    }

    // Dedupe: already on this dashboard (any section) → no-op success.
    if (dash.layout.sections.some((s) => s.agentIds.includes(agentId))) {
      return {
        status: 'completed',
        summary: `${agent.name || agentId} is already on "${dash.name}" — /dashboards/${id}`,
      };
    }

    const sections = mutateSections(dash.layout, (arr) => {
      let sec = arr.find((s) => s.title === sectionTitle);
      if (!sec) {
        sec = { title: sectionTitle, agentIds: [] };
        arr.push(sec);
      }
      sec.agentIds = [...sec.agentIds, agentId];
    });
    store.updateLayout(id, { sections });
    maybeKickoffFirstRun(ctx, agentId); // populate the freshly added blank tile

    return {
      status: 'completed',
      summary: `Added ${agent.name || agentId} to ${created ? 'new dashboard' : 'dashboard'} "${dash.name}" — /dashboards/${id}`,
    };
  }

  return { status: 'failed', refusalReason: `Unknown dashboard-editor op "${op}".` };
}

/**
 * `agent-schedule` — change (or clear) an agent's cron cadence. Route-handled,
 * synchronous, mutates the store directly (like dashboard-editor). `SCHEDULE` is
 * a 5-field cron string, or empty to unschedule. Applied via `updateAgentMeta`
 * (schedule is agents-row metadata — no version bump).
 *
 * The running LocalScheduler snapshots cron at daemon start and does not reload,
 * so the change only fires on the new cadence after `sua schedule start` is
 * restarted — the summary says so explicitly (matching the dashboard editor).
 */
export function executeAgentSchedule(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const agentId = (meta.inputs.AGENT_ID ?? '').trim();
  if (!agentId) return { status: 'failed', refusalReason: 'agent-schedule requires AGENT_ID.' };

  const agent = ctx.agentStore.getAgent(agentId);
  if (!agent) return { status: 'failed', refusalReason: `Agent "${agentId}" is not installed.` };

  const schedule = (meta.inputs.SCHEDULE ?? '').trim();
  const label = agent.name || agentId;
  // The scheduler reads schedules again every 30s (sua schedule start): no restart.
  const restart = 'The scheduler picks it up within a minute.';

  // Clear the schedule.
  if (!schedule) {
    ctx.agentStore.updateAgentMeta(agentId, { schedule: undefined });
    return { status: 'completed', summary: `Unscheduled "${label}". ${restart}` };
  }

  // Validate before applying — same rules the dashboard schedule editor enforces.
  try {
    validateScheduleInterval(schedule, { allowHighFrequency: agent.allowHighFrequency });
  } catch (err) {
    if (err instanceof CronTooFrequentError || err instanceof CronInvalidError) {
      return { status: 'failed', refusalReason: err.message };
    }
    throw err;
  }

  ctx.agentStore.updateAgentMeta(agentId, { schedule });
  return {
    status: 'completed',
    summary: `Set "${label}" to run ${cronToHuman(schedule)} (\`${schedule}\`). ${restart}`,
  };
}

/** What you said, into the notebook (applied as you talk; each entry can be removed). */
export function executeNotebookAdd(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const { add, error } = parseNotebookAdd(meta.inputs.CHANGES ?? '');
  if (!add) return { status: 'failed', refusalReason: error };
  try {
    const store = notebooksOf(ctx);
    const out = applyNotebookAdd(store, meta.inputs.NOTEBOOK ?? '', add);
    // Options but no fields yet: set the notebook up (fields, stages, their facts).
    if (store.needsSetup(meta.inputs.NOTEBOOK ?? '')) startNotebookSetup(ctx, meta.inputs.NOTEBOOK ?? '');
    if (out.added.length === 0) return { status: 'completed', summary: 'The notebook already has all of that.' };
    // Only corrections: say so (they change options; nothing was added).
    const corrected = out.added.filter((a) => a.startsWith('corrected: ')).length;
    if (corrected && corrected === out.added.length) return { status: 'completed', summary: `Corrected ${String(corrected)} option${corrected === 1 ? '' : 's'}.` };
    return { status: 'completed', summary: `Added ${String(out.added.length)} to the notebook${out.skipped ? ` (${String(out.skipped)} it already had)` : ''}.` };
  } catch (err) {
    return { status: 'failed', refusalReason: err instanceof Error ? err.message : String(err) };
  }
}

/** Set the notebook's pipeline (and schedule), and run it once if asked. */
export function executeNotebookPipeline(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const id = meta.inputs.NOTEBOOK ?? '';
  const p = parseNotebookPipeline(ctx, meta.inputs.AGENTS ?? '', meta.inputs.CADENCE ?? '');
  if (!p.agents) return { status: 'failed', refusalReason: p.error };
  try {
    notebooksOf(ctx).update(id, { pipeline: p.agents, ...(p.cadence !== undefined && meta.inputs.CADENCE !== undefined ? { cadence: p.cadence } : {}) });
    const started = meta.inputs.RUN === '1' ? startNotebookPipeline(ctx, id) : undefined;
    return { status: 'completed', summary: `Pipeline set: ${p.agents.join(' → ')}.${started?.started ? ' Running it now; new entries show up in the notebook as each agent finishes.' : ' Run it from the notebook any time.'}` };
  } catch (err) {
    return { status: 'failed', refusalReason: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * sua's "Set up the steps" card from a notebook's conversation: the notebook's
 * work as steps (agents must be installed; none edited), and with RUN=1 the
 * first one starts.
 */
export async function executeNotebookSteps(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): Promise<{ status: InboxActionStatus; summary?: string; refusalReason?: string }> {
  const id = meta.inputs.NOTEBOOK ?? '';
  const p = parseNotebookSteps(ctx, meta.inputs.STEPS ?? '');
  if (!p.steps) return { status: 'failed', refusalReason: p.error };
  try {
    const nb = notebooksOf(ctx).setSteps(id, p.steps);
    const list = (nb.steps ?? []).map((x, i) => `${String(i + 1)}. ${x.title}`).join('; ');
    const { startNotebookStep, confirmDoneSteps } = await import('../lib/notebook-steps.js');
    const { reconcileStepCards } = await import('../lib/notebook-step-queue.js');
    // Steps the notebook's work already covers are done; the next one is where it starts.
    const already = confirmDoneSteps(ctx, id);
    const said = `${p.notes?.length ? ` ${p.notes.join(' ')}` : ''}${already.words ? ` ${already.words}` : ''}`;
    if (meta.inputs.RUN !== '1') {
      // Cards for the old steps go; the current one gets its Start card.
      reconcileStepCards(ctx, id);
      return { status: 'completed', summary: `Steps set: ${list}.${said} Run ${already.done.length ? 'the next step' : 'step 1'} from the notebook when you're ready.` };
    }
    const started = startNotebookStep(ctx, id);
    reconcileStepCards(ctx, id);
    return { status: 'completed', summary: `Steps set: ${list}.${said}${started.started ? ` Working on **${started.step!.title}** now; I'll say here when it's done.` : ` ${started.reason ?? ''}`}` };
  } catch (err) {
    return { status: 'failed', refusalReason: err instanceof Error ? err.message : String(err) };
  }
}

/** A list input (a JSON list, or one per line); the fallback when it's empty or not given. */
function listInput(raw: string | undefined, fallback: readonly string[]): string[] {
  if (raw === undefined || !raw.trim()) return [...fallback];
  let items: unknown[] = [];
  try { const v = JSON.parse(raw) as unknown; items = Array.isArray(v) ? v : [raw]; } catch { items = raw.split('\n'); }
  const out = items.filter((x): x is string => typeof x === 'string').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 20);
  return out.length ? out : [...fallback];
}

/**
 * The notebook a `notebook-create` card would start: the template's setup
 * with what's different this time (title, what it's for, limits, done-whens,
 * how many to find). Steps whose agent isn't installed any more fall back to
 * sua's own (finder, checker) or say they need one; its pipeline keeps only
 * installed agents.
 */
export function notebookFromTemplate(ctx: ReturnType<typeof getContext>, meta: InboxActionMeta): { from: NotebookSetupSource; setup: NewNotebookSetup } | { error: string } {
  const from = notebookSetupSource(ctx, meta);
  if ('error' in from) return from;
  const t = from;
  const installed = (id: string) => { const a = ctx.agentStore.getAgent(id); return !!a && a.status !== 'archived'; };
  const target = Number(meta.inputs.TARGET);
  // What changes each time ("Who you're meeting"): filled into every text that says {subject}.
  // Given with its website ("Duolingo, duolingo.com"): the name goes into its texts, the site is where its profile looks.
  const said = splitSubject((meta.inputs.SUBJECT ?? '').replace(/\s+/g, ' ').trim().slice(0, 300));
  const subject = said.name.slice(0, 80);
  if (t.setup.subject && !subject) return { error: `The template "${t.name}" needs to know ${t.setup.subject.label.replace(/^./, (c) => c.toLowerCase())} (SUBJECT).` };
  const fill = (x: string) => fillSubject(x, subject);
  // Its page's words: {subject} filled in (a template saved before its page's words were swapped still names its example).
  const example = t.setup.subject?.example ?? '';
  const fillPage = (x: string) => fill(example ? subjectOut(x, example) : x);
  const steps = t.setup.steps.map(({ agentId, ...s }) => ({
    ...s,
    title: fill(s.title),
    ...(s.subject ? { subject: fill(s.subject) } : {}),
    ...(agentId && installed(agentId) ? { agentId } : {}),
    ...(s.kind === 'find' && Number.isFinite(target) && target >= 1 ? { target: Math.min(100, Math.round(target)) } : {}),
    status: 'todo' as const, tries: 0,
  }));
  return {
    from: t,
    setup: {
      // No title given: the template's name, with who it's about when the name doesn't say ("Company briefing: Duolingo").
      title: fill((meta.inputs.TITLE ?? '').replace(/\s+/g, ' ').trim().slice(0, 120) || (subject && !t.name.includes(TEMPLATE_SUBJECT) && !t.name.toLowerCase().includes(subject.toLowerCase()) ? `${t.name}: ${subject}` : t.name)),
      statement: fill((meta.inputs.STATEMENT ?? '').trim() || t.setup.statement),
      params: listInput(meta.inputs.PARAMS, t.setup.params).map(fill),
      criteria: listInput(meta.inputs.CRITERIA, t.setup.criteria).map(fill),
      pipeline: t.setup.pipeline.filter(installed),
      cadence: t.setup.cadence,
      fields: t.setup.fields.map((f) => ({ ...f, label: fill(f.label) })),
      stages: t.setup.stages,
      checks: listInput(meta.inputs.CHECKS, t.setup.checks).map(fill),
      steps,
      // What the template asks you for: a box each on the new notebook (a needed one holds its first step).
      ...(t.setup.asks?.length ? { given: givenFromAsks(t.setup.asks, subject) } : {}),
      // A site given with it: a briefing on that organization, whose site that is (the profile keeps it, ADR-0080).
      // Its page is still decided as any template's is (a company's gets Company briefing), not taken from that.
      ...(said.site && subject ? { briefOn: { name: subject, kind: 'organization' as const, site: said.site }, decidePage: true } : {}),
      // Like a notebook: its page stays whose it was (as when it's run again). From a template: the template's.
      ...(t.setup.layout ? { layout: layoutWords(t.setup.layout, fillPage), ...(t.like?.layoutBy ? { layoutBy: t.like.layoutBy } : {}) } : {}),
    },
  };
}

/**
 * Notebooks the current ask could be, for triage (A NOTEBOOK LIKE THIS
 * EXISTS): up to 3, the same topic first, each with what it's for, its kind,
 * who or what it's about and its tags, the template saved from it if any,
 * and for a same-kind one its limits, done-whens and checks. Empty when nothing is close. Never throws.
 */
export function notebookCandidates(ctx: ReturnType<typeof getContext>, request: string): string {
  try {
    const found = similarNotebooks(request, notebooksOf(ctx).list({ archived: 'include' }));
    if (!found.length) return '';
    return JSON.stringify(found.map(({ notebook: n, match }) => {
      const template = templateOfNotebook(ctx, n);
      return {
        id: n.id, title: n.title, match, kind: notebookPurpose(n), for: n.statement.slice(0, 200),
        ...(n.tags?.subject ? { subject: n.tags.subject } : {}), tags: notebookTags(n),
        status: n.status, archived: !!n.archivedAt, link: `/notebooks/${encodeURIComponent(n.id)}`,
        // To set a new one up like it, sua needs what else it says, to change what this ask changes (a size, a budget).
        ...(match === 'same-kind' ? { limits: n.params, doneWhen: n.criteria.map((c) => c.text), checks: n.checks } : {}),
        ...(template && !template.archivedAt ? { template: template.id } : {}),
      };
    }));
  } catch { return ''; }
}

/** What a `notebook-create` card starts from: one of your templates (TEMPLATE), or a notebook's own setup with who it's about swapped (LIKE). */
export interface NotebookSetupSource { name: string; description: string; setup: NotebookTemplateSetup; template?: NotebookTemplate; like?: Notebook }

/**
 * The setup a `notebook-create` card starts from. TEMPLATE: a saved template.
 * LIKE: a notebook (archived ones too), as a template would be saved from it
 * right now, with who or what it's about as the part that changes: its tagged
 * subject, else a limit its title repeats, else who its profile learned. A
 * notebook that doesn't name anyone can't be set up for someone else, so
 * that's refused rather than made with the old name all through it.
 */
export function notebookSetupSource(ctx: ReturnType<typeof getContext>, meta: InboxActionMeta): NotebookSetupSource | { error: string } {
  const likeId = (meta.inputs.LIKE ?? '').trim();
  if (likeId) {
    const nb = notebooksOf(ctx).get(likeId);
    if (!nb) return { error: `There's no notebook "${likeId}" to set this one up like.` };
    const named = (x: string | undefined): x is string => !!x && (subjectOut(nb.title, x) !== nb.title || subjectOut(nb.statement, x) !== nb.statement);
    const example = [nb.tags?.subject, templateSubjectGuess(nb), nb.about?.person?.name, nb.about?.company?.name].find(named);
    if (!example) return { error: `"${nb.title}" doesn't say who or what it's about, so it can't be set up for someone else. Start a new one at [New notebook](/notebooks/new) instead.` };
    const setup = templateWithEdits(nb, { subject: { label: 'Who or what it’s about', example } });
    return { name: templateNameFrom(nb.title, example), description: `${String(setup.fields.length)} facts · ${String(setup.steps.length)} steps`, setup, like: nb };
  }
  const t = notebooksOf(ctx).getTemplate((meta.inputs.TEMPLATE ?? '').trim());
  if (!t) return { error: `There's no template "${meta.inputs.TEMPLATE ?? ''}". Save a notebook as a template from its Edit panel first.` };
  if (t.archivedAt) return { error: `The template "${t.name}" is archived. Restore it from New notebook → Archived templates first.` };
  return { name: t.name, description: t.description, setup: t.setup, template: t };
}

/** Start a notebook from a template (a card sua proposed after asking what's different). */
export function executeNotebookCreate(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
  threadId?: string,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const made = startNotebookFrom(ctx, meta.inputs);
  if ('error' in made) return { status: 'failed', refusalReason: made.error };
  const { notebook: nb, from } = made;
  // It links back to the conversation it was started in, and that conversation lists it.
  if (threadId) notebooksOf(ctx).setAskedIn(nb.id, threadId);
  // What was attached in the conversation it was started from goes on it.
  const attached = threadId ? fileThreadAttachments(ctx, threadId, nb.id) : [];
  const first = nb.steps?.[0];
  return {
    status: 'completed',
    summary: `Created [${nb.title}](/notebooks/${encodeURIComponent(nb.id)}) ${from.like ? `set up like [${from.like.title}](/notebooks/${encodeURIComponent(from.like.id)})` : `from your ${from.name} template`} (${from.description}). It starts empty${first ? `; its first step is **${first.title}**: press Next step on the notebook when you're ready` : ''}.${attached.length ? ` Added what you attached (${attached.join(', ')}) under What you gave it.` : ''}`,
  };
}

/**
 * Make the notebook a `notebook-create` card describes (its inputs: TEMPLATE
 * or LIKE, TITLE, SUBJECT…): from a template, which counts as used; or set up
 * like a notebook, which the new one notes and which is left as it is. Also
 * what New notebook's "Set it up like that" does.
 */
/**
 * GIVEN on a notebook-create card: {"<what it asks for>": "<their answer>"}.
 * Each answer to one of the notebook's asks (matched by its words, any
 * case) is kept as given, as "<ask>: <answer>". Unmatched ones are left out. Never throws.
 */
/** The create card's rows for what the template asks: answered already (GIVEN), or asked on the notebook. Pure. */
function givenRows(asks: ReadonlyArray<{ label: string }>, raw: string | undefined): Array<{ what: string; before: string; after: string }> {
  if (!asks.length) return [];
  let answers: Record<string, unknown> = {};
  try { const v = JSON.parse(raw ?? '{}') as unknown; if (v && typeof v === 'object' && !Array.isArray(v)) answers = v as Record<string, unknown>; } catch { /* none */ }
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const said = asks.map((a) => ({ a, v: Object.entries(answers).find(([k, x]) => norm(k) === norm(a.label) && typeof x === 'string' && x.trim())?.[1] as string | undefined }));
  const open = said.filter((x) => !x.v).map((x) => x.a.label);
  return [
    ...said.filter((x) => x.v).map((x) => ({ what: x.a.label, before: '—', after: x.v!.replace(/\s+/g, ' ').trim().slice(0, 200) })),
    ...(open.length ? [{ what: 'asks you for', before: '—', after: open.join('; ') }] : []),
  ];
}

export function fillGivenFromInputs(ctx: ReturnType<typeof getContext>, nb: Notebook, raw: string | undefined): Notebook {
  if (!raw || !nb.given?.length) return nb;
  let answers: Record<string, unknown>;
  try { const v = JSON.parse(raw) as unknown; if (!v || typeof v !== 'object' || Array.isArray(v)) return nb; answers = v as Record<string, unknown>; } catch { return nb; }
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  let out = nb;
  for (const [label, answer] of Object.entries(answers)) {
    if (typeof answer !== 'string' || !answer.trim()) continue;
    const g = (out.given ?? []).find((x) => x.state === 'missing' && (norm(x.label) === norm(label) || x.key === label));
    if (!g) continue;
    const said = answer.replace(/\s+/g, ' ').trim().slice(0, 3000);
    try {
      out = notebooksOf(ctx).answerGiven(out.id, g.key, { text: `${g.label}: ${said}` });
      // Said in a line or two in the conversation: it's already its own short form, so there's nothing for sua to read.
      out = notebooksOf(ctx).answerGiven(out.id, g.key, { read: { summary: said.slice(0, 300), facts: [{ label: g.label, value: said.slice(0, 300), byYou: true }], at: new Date().toISOString() } });
    } catch { /* too short or gone: it stays asked */ }
  }
  return out;
}

export function startNotebookFrom(ctx: ReturnType<typeof getContext>, inputs: Readonly<Record<string, string>>): { notebook: Notebook; from: NotebookSetupSource } | { error: string } {
  const made = notebookFromTemplate(ctx, { kind: 'action', status: 'proposed', agentId: 'notebook-create', inputs: { ...inputs } });
  if ('error' in made) return made;
  try {
    let nb = createNotebookFrom(ctx, made.setup);
    // What the template asks for that they already said in the conversation (GIVEN): kept as given, so the first step doesn't wait on it.
    nb = fillGivenFromInputs(ctx, nb, inputs.GIVEN);
    const { template, like } = made.from;
    if (template) notebooksOf(ctx).markTemplateUsed(template.id);
    if (like) notebooksOf(ctx).addEntry(nb.id, { kind: 'note', title: 'Set up like another notebook', body: `Set up like [${like.title}](/notebooks/${encodeURIComponent(like.id)}): its steps, what it notes, its checks and its page, with none of what it found.`, by: 'you' });
    return { notebook: nb, from: made.from };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

/** Run a notebook again as a new one (a card sua proposed): the same setup, none of its content; the old one archived. */
export function executeNotebookRerun(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const id = meta.inputs.NOTEBOOK;
  const old = id ? notebooksOf(ctx).get(id) : undefined;
  if (!old) return { status: 'failed', refusalReason: 'No such notebook.' };
  try {
    const { notebook, started, reason } = rerunNotebook(ctx, id!);
    const first = notebook.steps?.[0];
    return {
      status: 'completed',
      summary: `Started again as [${notebook.title}](/notebooks/${encodeURIComponent(notebook.id)}): the same setup, none of what the old one found.${started && first ? ` Its first step, **${first.title}**, is running.` : reason ? ` ${reason}` : ''} The one before is archived; Restore on its Edit page brings it back.`,
    };
  } catch (err) {
    return { status: 'failed', refusalReason: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * A notebook step's Continue / Try again card (lib/notebook-steps.ts): starts
 * the next step, or the same one again, if the notebook is still where the
 * card left it; a stale card does nothing. AGAIN "1" searches again with a
 * find step that's already done (one card for "re-run the search").
 */
export async function executeNotebookStep(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): Promise<{ status: InboxActionStatus; summary?: string; refusalReason?: string }> {
  const { reconcileStepCards } = await import('../lib/notebook-step-queue.js');
  const out = await notebookStepOutcome(ctx, meta);
  // Every other card for the notebook's steps now matches where it is (one queue: ADR-0055).
  reconcileStepCards(ctx, meta.inputs.NOTEBOOK ?? '');
  return out;
}

async function notebookStepOutcome(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): Promise<{ status: InboxActionStatus; summary?: string; refusalReason?: string }> {
  const { startNotebookStep, moveOnFromStep, searchAgain, updateBriefing, skipStepThatCantStart } = await import('../lib/notebook-steps.js');
  // Update: Look, Search and Write again, in order; then what's new.
  if (meta.inputs.UPDATE === '1') {
    const u = updateBriefing(ctx, meta.inputs.NOTEBOOK ?? '');
    if (!u.started) return { status: 'failed', refusalReason: u.reason ?? 'It could not start.' };
    return { status: 'completed', summary: `Updating it: ${u.steps!.map((s) => `**${s.title}**`).join(', then ')}. I'll say here what's new since the last run.` };
  }
  // Search again: a find step that's done runs once more for new options.
  if (meta.inputs.AGAIN === '1') {
    const a = searchAgain(ctx, meta.inputs.NOTEBOOK ?? '', { stepId: meta.inputs.STEP });
    if (!a.started) return { status: 'failed', refusalReason: a.reason ?? 'It could not start.' };
    const doing = a.step!.kind === 'write' ? `Writing again: **${a.step!.title}**. ${a.step!.shape === 'answer' ? 'The answer is' : a.step!.shape === 'plan' ? 'The plan is' : a.step!.shape === 'writeup' ? 'The write-up is' : 'The talking points are'} replaced when it's done.`
      : a.step!.kind === 'profile' ? `Looking again: **${a.step!.title}**. I'll say here what's new.`
      : a.step!.kind === 'read' ? `Reading the page again: **${a.step!.title}**. I'll say here how it reads now.`
      : `Searching again: **${a.step!.title}**. I'll say here how many are new.`;
    return { status: 'completed', summary: doing };
  }
  // Move on: keep what the step found, mark it done, and start the next.
  if (meta.inputs.MOVE === '1') {
    const m = moveOnFromStep(ctx, meta.inputs.NOTEBOOK ?? '', { stepId: meta.inputs.STEP });
    if (!m.moved) return { status: 'failed', refusalReason: m.reason ?? 'It could not move on.' };
    const then = m.next?.started ? `${m.next.note ? ` ${m.next.note}` : ''} Working on **${m.next.step!.title}** now; I'll say here when it's done.` : m.next?.reason ? ` ${m.next.reason}` : ' Next is yours: pick the final set with Decide.';
    return { status: 'completed', summary: `Moved on from **${m.step!.title}**, keeping what it found.${then}` };
  }
  // todo: the greeting's Start, for a notebook's first step.
  const was = meta.inputs.WAS === 'met' || meta.inputs.WAS === 'stuck' || meta.inputs.WAS === 'todo' ? meta.inputs.WAS : undefined;
  const out = startNotebookStep(ctx, meta.inputs.NOTEBOOK ?? '', { stepId: meta.inputs.STEP, expect: was });
  // The step can't start (no agent does it) and steps follow it: the press skips it and goes on, rather than answer "ask sua to pick one" and stay put.
  if (!out.started && out.reason && out.step && skipStepThatCantStart(ctx, meta.inputs.NOTEBOOK ?? '', was === 'met' ? meta.inputs.STEP : undefined, out.step.id, out.reason, 0, true)) {
    return { status: 'completed', summary: `Skipped **${out.step.title}**: ${out.reason.replace(/\s*Ask sua to pick or build one\.?$/, '')} I've gone on to what's next.` };
  }
  if (!out.started) return { status: 'failed', refusalReason: out.reason ?? 'It could not start.' };
  return { status: 'completed', summary: `${out.note ? `${out.note} ` : ''}Working on **${out.step!.title}**${out.step!.agentId ? ` with ${out.step!.agentId}` : ''}. I'll say here when it's done or stuck.` };
}

/**
 * Apply sua's "Arrange <board>" card: through board-place, as one new board
 * version (undo from the board), refused if the board changed since.
 */
export async function executeArrangeBoard(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): Promise<{ status: InboxActionStatus; summary?: string; refusalReason?: string }> {
  const { ops, error } = parseBoardOps(meta.inputs.OPS ?? '');
  if (!ops) return { status: 'failed', refusalReason: error };
  const board = meta.inputs.BOARD ?? '';
  // Check the version first: after another change, the ops may not even apply.
  const now = boardsOf(ctx).loadDocOrDerive(board);
  if (meta.base && now && now.version !== meta.base.version) {
    return { status: 'failed', refusalReason: `The board changed since this was proposed (it's on version ${String(now.version)} now). Ask again to get changes against what it shows now.` };
  }
  const out = await applyBoardChange(ctx, board, ops, meta.base?.version);
  if (!out.ok) return { status: 'failed', refusalReason: out.text.replace(/^Nothing was changed: /, '') };
  return { status: 'completed', summary: `Saved ${meta.inputs.BOARD_NAME ?? board} as a new version. Open [the board](${boardHref(board)}) to see it; undo from its ✎ Arrange.` };
}

/**
 * Apply sua's "Change Home" card (goal surfaces S5): the ops go through the one
 * mutation path as you-through-sua, and refuse if Home changed since the card
 * was proposed (its preview would be wrong).
 */
export function executeAdjustSurface(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const { ops, error } = parseSurfaceOps(meta.inputs.OPS ?? '');
  if (!ops) return { status: 'failed', refusalReason: error };
  try {
    const saved = SurfaceStore.fromHandle(ctx.runStore.databaseHandle()).apply(
      HOME_SURFACE_ID, ops, 'user-conversation',
      (meta.rationale ?? 'You asked sua to change Home').replace(/\s+/g, ' ').slice(0, 280),
      meta.base ? { expectedVersion: meta.base.version } : {},
    );
    return { status: 'completed', summary: `Home updated (v${String(saved.version)}). Each change is kept; pin, move or hide by hand from Today.` };
  } catch (err) {
    if (err instanceof SurfaceVersionConflict) return { status: 'failed', refusalReason: 'Home changed since this was proposed. Ask again to get a change against what it shows now.' };
    return { status: 'failed', refusalReason: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Apply sua's "Change N settings" card: the same read, validation and save as
 * the Settings page's one Save (lib/agent-settings.ts). Refuses when the agent
 * got a new version since the card was proposed and the change is versioned.
 */
export function executeAgentSettings(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const agentId = (meta.inputs.AGENT_ID ?? '').trim();
  const agent = agentId ? ctx.agentStore.getAgent(agentId) : null;
  if (!agent) return { status: 'failed', refusalReason: agentId ? `Agent "${agentId}" is not installed.` : 'agent-settings requires AGENT_ID.' };
  const { body, error } = settingsBodyFromChanges(meta.inputs.CHANGES ?? '');
  if (!body) return { status: 'failed', refusalReason: error };
  const read = readSettingsForm(agent, body);
  if (read.errors.length > 0) return { status: 'failed', refusalReason: read.errors.join(' ') };
  if (meta.base && meta.base.version !== agent.version && read.versioned) {
    return { status: 'failed', refusalReason: `${agentId} changed since this was proposed (it's on v${String(agent.version)} now). Ask again to get changes against the current version.` };
  }
  if (read.changes.length === 0) return { status: 'completed', summary: `Nothing to change: ${agentId} already has these settings.` };
  const saved = applySettings(ctx.agentStore, agent, read);
  return { status: 'completed', summary: `${agentId}: ${saved.message}` };
}

/**
 * Resolve a `show-widget` action: point it at the target agent's LATEST
 * COMPLETED run so the existing inline-widget render path
 * (`buildInlineActionWidgets`) displays that run's output widget. Pure lookup —
 * no dispatch, no run cost. Returns the resolved runId on success, or a clear
 * reason when there's nothing to show.
 */
export function resolveShowWidgetAction(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
): { status: InboxActionStatus; runId?: string; summary?: string; refusalReason?: string } {
  const agent = ctx.agentStore.getAgent(meta.agentId);
  if (!agent) {
    return { status: 'failed', refusalReason: `Agent "${meta.agentId}" is not installed.` };
  }
  if (!canRenderInlineInboxWidget(agent)) {
    return { status: 'failed', refusalReason: `${agent.name || meta.agentId} has no inline output widget.` };
  }
  let latest;
  try {
    latest = ctx.runStore.listRuns({ agentName: meta.agentId, status: 'completed', limit: 1 })[0];
  } catch {
    latest = undefined;
  }
  if (!latest) {
    return { status: 'failed', refusalReason: `No completed run yet for ${agent.name || meta.agentId} — run it first.` };
  }
  return {
    status: 'completed',
    runId: latest.id,
    summary: `Latest output from ${agent.name || meta.agentId} · run ${latest.id.slice(0, 8)}.`,
  };
}

/**
 * True when a `show-widget` for `agentId` would re-render a run that is ALREADY
 * displayed inline in this thread. Triage tends to propose a show-widget right
 * after a run-agent action completes — but the run action's own completed
 * widget is already on screen, so the show-widget would draw the same run's
 * widget a second time. We resolve to the same "latest completed run" the
 * action would point at and check whether an earlier completed action
 * (run-agent OR a prior show-widget) on this thread already renders it inline.
 * Used to decline the redundant proposal before a duplicate card is created.
 */
export function showWidgetWouldDuplicate(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  agentId: string,
): boolean {
  if (!ctx.inboxStore) return false;
  const agent = ctx.agentStore.getAgent(agentId);
  if (!agent || !canRenderInlineInboxWidget(agent)) return false;
  let latest;
  try {
    latest = ctx.runStore.listRuns({ agentName: agentId, status: 'completed', limit: 1 })[0];
  } catch {
    latest = undefined;
  }
  if (!latest) return false;
  for (const r of ctx.inboxStore.listResponses(messageId)) {
    if (r.role !== 'action') continue;
    const m = parseActionMeta(r);
    // Mirror buildInlineActionWidgets' render predicate: a completed action
    // pointing at this run renders its widget inline.
    if (m && m.status === 'completed' && m.runId === latest.id) return true;
  }
  return false;
}

/** After this many failures in one run-failure thread, sua looks for a fix. */
export const REPEATED_FAILURE_THRESHOLD = 3;
/** meta_json kind on the note that proposes a fix, so it's proposed once per thread. */
const FIX_NOTE_KIND = 'propose-fix';

/** Failures recorded in a run-failure thread: its own run plus each coalesced "Another run of …" note. */
export function countThreadFailures(ctx: ReturnType<typeof getContext>, messageId: string): number {
  const responses = ctx.inboxStore?.listResponses(messageId) ?? [];
  return 1 + responses.filter((r) => r.role === 'system' && r.body.startsWith('Another run of ')).length;
}

/**
 * Propose "find a fix for this agent" on a thread: a note saying why, then an
 * agent-analyzer card for `agentId`. When the analyzer finishes, its drafted
 * fix becomes an agent-editor card (maybeAutoProposeEditorAction), which
 * always waits for your approval, diffs against the agent as it was, and is
 * saved as a new version under the same id. The analyzer itself runs on its
 * own when the trust policy allows (it only reads). Returns the card's id, or
 * undefined when nothing was proposed (no agent, archived, at the action cap,
 * or one already proposed on this thread).
 */
export function proposeAgentFix(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  agentId: string,
  why: string,
  /**
   * `asks`: sua opens the conversation with a question (its own message, not a
   * system note) and the analysis card waits for a click, whatever the trust
   * policy: the operator may want to say what they saw first.
   */
  opts: { asks?: boolean } = {},
): string | undefined {
  const store = ctx.inboxStore;
  if (!store) return undefined;
  const agent = ctx.agentStore.getAgent(agentId);
  if (!agent || agent.status === 'archived') return undefined;
  const responses = store.listResponses(messageId);
  if (responses.some((r) => r.metaJson?.includes(`"kind":"${FIX_NOTE_KIND}"`))) return undefined;
  if (countActionsSinceLastUser(ctx, messageId) >= MAX_ACTIONS_PER_MESSAGE) return undefined;

  const noteRole = opts.asks ? 'triage' : 'system';
  const note = store.addResponse(messageId, noteRole, why, JSON.stringify({ kind: FIX_NOTE_KIND, agentId }));
  publishInboxEvent(ctx, messageId, 'message:created', { responseId: note.id, role: noteRole, body: note.body, createdAt: note.createdAt });
  const action: InboxActionMeta = {
    kind: 'action',
    status: 'proposed',
    agentId: 'agent-analyzer',
    effect: 'read',
    inputs: { AGENT_ID: agentId },
    rationale: opts.asks
      ? `Look at \`${agentId}\` and its recent runs, then draft a fix for you to approve.`
      : `Look at why \`${agentId}\` isn't working and draft a fix.`,
    ctaLabel: opts.asks ? 'Look at its recent runs' : 'Find a fix',
  };
  const resp = store.addResponse(messageId, 'action', action.rationale!, JSON.stringify(action));
  publishInboxEvent(ctx, messageId, 'action:created', {
    responseId: resp.id, agentId: action.agentId, rationale: action.rationale, inputs: action.inputs, createdAt: resp.createdAt,
  });
  if (!opts.asks && isAutoApproved(ctx, action.agentId) && !isTriagePaused(ctx, messageId)) {
    const startedAt = Date.now();
    const runningMeta: InboxActionMeta = { ...action, status: 'running', startedAt, approvedBy: 'policy' };
    if (store.transitionActionStatus(resp.id, 'proposed', JSON.stringify(runningMeta))) {
      publishInboxEvent(ctx, messageId, 'action:status', { responseId: resp.id, status: 'running', agentId: action.agentId, startedAt });
      const claimed = store.getResponse(resp.id) ?? resp;
      inBackground(ctx, 'runProposedAction', runProposedAction(ctx, messageId, claimed, runningMeta).catch((err) => {
        process.stderr.write(`[inbox] fix analysis ${resp.id} crashed: ${(err as Error)?.message ?? err}\n`);
      }));
    }
  }
  return resp.id;
}

/**
 * A failing agent's thread reached REPEATED_FAILURE_THRESHOLD failures: ask
 * for a fix, once per thread. Not when the loop is switched off, the thread is
 * paused, or the operator stopped sua on it.
 */
export function maybeProposeFixForRepeatedFailures(ctx: ReturnType<typeof getContext>, messageId: string): boolean {
  const store = ctx.inboxStore;
  const message = store?.get(messageId);
  if (!store || !message || message.source !== 'run-failure' || !message.agentId) return false;
  if (store.getAutonomyMode() === 'off' || message.paused || ctx.inboxTriageStopped?.has(messageId)) return false;
  const failures = countThreadFailures(ctx, messageId);
  if (failures < REPEATED_FAILURE_THRESHOLD) return false;
  return proposeAgentFix(ctx, messageId, message.agentId,
    `**${message.agentId}** has failed ${failures} times. sua is looking at why and will draft a fix for you to approve; nothing changes until you do.`) !== undefined;
}

/**
 * Stamp an agent-editor proposal with the target agent as it is now
 * (`meta.base`), so the card's diff is against what was really there and
 * applying it can refuse if the agent changed in between. A no-op for other
 * actions and for agents that don't exist yet (an install).
 */
export function withEditorBase(ctx: ReturnType<typeof getContext>, action: InboxActionMeta, messageId?: string): InboxActionMeta {
  if (action.agentId === 'notebook-create' && !action.surfaceChanges) {
    const made = notebookFromTemplate(ctx, action);
    if ('error' in made) return action;
    const { from: t, setup } = made;
    const changed = (a: readonly string[], b: readonly string[]) => a.join('\n') !== b.join('\n');
    return {
      ...action,
      inputs: { ...action.inputs, ...(t.like ? { LIKE_TITLE: t.like.title } : { TEMPLATE_NAME: t.name }) },
      surfaceChanges: [
        t.like
          ? { what: 'set up like', before: '—', after: `${t.like.title} (${t.description})` }
          : { what: 'template', before: '—', after: `${t.name} (${t.description})` },
        ...(t.setup.subject ? [{ what: t.setup.subject.label, before: '—', after: action.inputs.SUBJECT?.trim() || '—' }] : []),
        { what: 'title', before: '—', after: setup.title },
        ...(setup.statement !== t.setup.statement ? [{ what: "what it's for", before: t.setup.statement || '—', after: setup.statement }] : []),
        { what: 'limits', before: changed(setup.params, t.setup.params) ? t.setup.params.join('; ') || '—' : '—', after: setup.params.join('; ') || '(none)' },
        { what: 'done when', before: changed(setup.criteria, t.setup.criteria) ? t.setup.criteria.join('; ') || '—' : '—', after: setup.criteria.join('; ') || '(none)' },
        ...(setup.checks?.length || t.setup.checks.length ? [{ what: 'checks', before: changed(setup.checks ?? [], t.setup.checks) ? t.setup.checks.join('; ') || '—' : '—', after: (setup.checks ?? []).join('; ') || '(none)' }] : []),
        ...(setup.steps?.length ? [{ what: 'steps', before: '—', after: setup.steps.map((x, i) => `${String(i + 1)}. ${x.title}`).join('; ') }] : []),
        ...givenRows((Array.isArray(setup.given) ? setup.given : []) as Array<{ label: string }>, action.inputs.GIVEN),
      ],
    };
  }
  if (action.agentId === 'notebook-steps' && !action.surfaceChanges) {
    const nb = notebooksOf(ctx).get(action.inputs.NOTEBOOK ?? '');
    const { steps } = parseNotebookSteps(ctx, action.inputs.STEPS ?? '');
    if (!steps) return action;
    return { ...action, inputs: { ...action.inputs, ...(nb ? { NOTEBOOK_TITLE: nb.title } : {}) }, surfaceChanges: describeStepsChange(nb, steps) };
  }
  if ((action.agentId === 'notebook-add' || action.agentId === 'notebook-pipeline') && !action.surfaceChanges) {
    try {
      const nb = notebooksOf(ctx).get(action.inputs.NOTEBOOK ?? '');
      const named = { ...action.inputs, ...(nb ? { NOTEBOOK_TITLE: nb.title } : {}) };
      if (action.agentId === 'notebook-add') {
        const { add } = parseNotebookAdd(action.inputs.CHANGES ?? '');
        if (!add) return action;
        const changes = [
          ...add.entries.map((e) => ({ what: e.kind, before: '—', after: e.title })),
          ...add.params.map((p) => ({ what: 'parameter', before: '—', after: p })),
          ...add.criteria.map((c) => ({ what: 'done when', before: '—', after: c })),
          ...(add.stages ? [{ what: 'stages', before: nb?.stages.join(' → ') || '—', after: add.stages.join(' → ') }] : []),
          ...add.moves.map((m) => ({ what: 'move', before: m.option, after: m.stage })),
          ...add.ruleOut.map((r) => ({ what: 'rule out', before: r.option, after: r.reason })),
          ...add.reinstate.map((r) => ({ what: 'bring back', before: '—', after: r })),
          ...add.gone.map((r) => ({ what: 'no longer available', before: '—', after: r })),
          ...add.met.map((c) => ({ what: 'done when, met', before: '—', after: c })),
          ...add.update.map((u) => ({ what: 'correct', before: u.option, after: describeCorrection(nb?.fields ?? [], u.data) })),
          // The meeting, each part it sets, against what it had.
          ...(add.meeting?.when ? [{ what: 'meeting', before: nb?.meeting?.when ? meetingWhenWords(nb.meeting.when) : '—', after: meetingWhenWords(add.meeting.when) }] : []),
          ...(add.meeting?.goal ? [{ what: 'your goal', before: nb?.meeting?.goal || '—', after: add.meeting.goal }] : []),
          ...(add.meeting?.notes ? [{ what: 'meeting notes', before: nb?.meeting?.notes || '—', after: add.meeting.notes }] : []),
        ];
        return { ...action, inputs: named, surfaceChanges: changes };
      }
      const p = parseNotebookPipeline(ctx, action.inputs.AGENTS ?? '', action.inputs.CADENCE ?? '');
      if (!p.agents) return action;
      return { ...action, inputs: named, surfaceChanges: describePipelineChange(nb, p.agents, p.cadence ?? '') };
    } catch {
      return action;
    }
  }
  if (action.agentId === 'notebook-layout' && !action.surfaceChanges) {
    return previewNotebookLayout(ctx, action);
  }
  if (action.agentId === 'notebook-template' && !action.surfaceChanges) {
    return previewNotebookTemplate(ctx, action);
  }
  if (action.agentId === 'board-page' && !action.surfaceChanges) {
    return previewBoardPage(ctx, action);
  }
  if (action.agentId === 'arrange-board' && !action.base) {
    try {
      const { ops } = parseBoardOps(action.inputs.OPS ?? '');
      if (!ops) return action;
      const p = previewBoardChange(boardsOf(ctx), action.inputs.BOARD ?? '', ops);
      return { ...action, base: { version: p.version, yaml: '' }, surfaceChanges: p.changes, inputs: { ...action.inputs, BOARD_NAME: p.name } };
    } catch {
      return action;
    }
  }
  if (action.agentId === 'adjust-surface' && !action.base) {
    try {
      const home = readHomeSurface(ctx);
      const { ops } = parseSurfaceOps(action.inputs.OPS ?? '');
      if (!ops) return action;
      return { ...action, base: { version: home.version, yaml: '' }, surfaceChanges: previewSurfaceChange(home, ops) };
    } catch {
      return action;
    }
  }
  if (action.agentId === 'agent-settings' && action.inputs.AGENT_ID && !action.base) {
    const target = ctx.agentStore.getAgent(action.inputs.AGENT_ID);
    const { body } = settingsBodyFromChanges(action.inputs.CHANGES ?? '');
    if (!target || !body) return action;
    const read = readSettingsForm(target, body);
    return {
      ...action,
      base: { version: target.version, yaml: '' },
      settingsChanges: read.changes.map(({ what, before, after }) => ({ what, before, after })),
    };
  }
  if ((action.agentId !== 'agent-editor' && action.agentId !== 'agent-compose') || !action.inputs.AGENT_ID || action.base) return action;
  const target = ctx.agentStore.getAgent(action.inputs.AGENT_ID);
  if (!target) return action;
  try {
    // From a notebook's conversation, a shared agent (an example, or one other
    // notebooks search with) is fixed as a copy for this notebook (lib/agent-fork.ts).
    const fork = messageId ? forkForNotebook(ctx, messageId, target.id) : undefined;
    return { ...action, base: { version: target.version, yaml: exportAgent(target) }, ...(fork ? { fork, ctaLabel: action.agentId === 'agent-compose' ? 'Add it, with a copy' : 'Save as a copy' } : {}) };
  } catch {
    return action;
  }
}

/**
 * Apply a YAML change to an existing agent. Validates:
 *   - `AGENT_ID` input is present
 *   - `NEW_YAML` parses cleanly via `parseAgent`
 *   - parsed `id` matches `AGENT_ID` (prevents accidentally targeting
 *     the wrong agent if triage hallucinates an id mismatch)
 *
 * On success commits via `agentStore.upsertAgent` (creates a new
 * version — undo via the agent detail page). On failure leaves the
 * agent untouched and surfaces the reason in the action card.
 */
export function executeAgentEditor(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  meta: InboxActionMeta,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const agentId = meta.inputs.AGENT_ID;
  const newYaml = meta.inputs.NEW_YAML;
  if (!agentId || !newYaml) {
    return {
      status: 'failed',
      refusalReason: 'agent-editor requires both AGENT_ID and NEW_YAML inputs.',
    };
  }
  // Parse it: the right agent, calling only installed agents (lib/agent-edit.ts,
  // shared with the shared-tool card, which also checks the tools it uses).
  const read = parseAgentEdit(ctx, agentId, newYaml);
  if (!read.ok) return { status: 'failed', refusalReason: read.reason };
  const { parsed, repairedYaml } = read.value;
  // Skills on the card, and every skill the agent lists: checked before
  // anything is saved, so a fix can't leave an agent that fails to start.
  const skillCheck = checkCardSkills(ctx, meta.inputs.NEW_SKILLS, { id: agentId, skills: parsed.skills ?? ctx.agentStore.getAgent(agentId)?.skills });
  if (skillCheck.error) return { status: 'failed', refusalReason: skillCheck.error };
  if (meta.fork) {
    let skillsSaved;
    try { skillsSaved = saveCardSkills(ctx, skillCheck.skills); } catch (err) {
      return { status: 'failed', refusalReason: err instanceof Error ? err.message : String(err) };
    }
    const forked = applyFixAsCopy(ctx, meta, parsed);
    if (forked.status === 'failed') skillsSaved.undo();
    else if (forked.summary) forked.summary += skillsSaved.note;
    return forked;
  }
  // Refused if the agent moved on since this was proposed; what the edit
  // omitted that it shouldn't take away (status, schedule, outcome, success
  // criteria, behaviors, skills) is carried over.
  const ready = prepareAgentEdit(ctx, parsed, repairedYaml, meta.base?.version);
  if (!ready.ok) return { status: 'failed', refusalReason: ready.reason };
  const { preserved } = ready.value;
  let skillsSaved;
  try { skillsSaved = saveCardSkills(ctx, skillCheck.skills); } catch (err) {
    return { status: 'failed', refusalReason: err instanceof Error ? err.message : String(err) };
  }
  let version: number | string;
  try {
    ({ version } = applyAgentEdit(ctx, parsed, ready.value.before, 'Inbox triage applied YAML fix'));
  } catch (err) {
    skillsSaved.undo();
    return {
      status: 'failed',
      refusalReason: `upsertAgent failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
  const message = ctx.inboxStore?.get(messageId);
  const installed = !message?.agentId || message.agentId !== agentId;
  // Say so out loud — a silent preservation is only marginally better than a
  // silent deletion.
  const note = preservedNote(preserved) + skillsSaved.note;
  return {
    status: 'completed',
    summary: installed
      ? `Installed agent \`${agentId}\` at v${version}.${note}`
      : `Updated agent \`${agentId}\` to v${version}.${note}`,
  };
}

/**
 * The fix, saved as a copy for the notebook (meta.fork) instead of over the
 * shared agent: the copy is a local agent with the fixed definition, the same
 * run-from-a-conversation grant, and no schedule (the notebook runs it). The
 * notebook's searches switch to it; the original isn't touched.
 */
function applyFixAsCopy(
  ctx: ReturnType<typeof getContext>,
  meta: InboxActionMeta,
  parsed: ReturnType<typeof parseAgent>,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const fork = meta.fork!;
  const original = ctx.agentStore.getAgent(parsed.id);
  if (original && meta.base && original.version !== meta.base.version) {
    return { status: 'failed', refusalReason: `\`${parsed.id}\` changed since this fix was proposed (v${meta.base.version} → v${original.version}). Ask sua to look again so the fix starts from the current version.` };
  }
  const copy = {
    ...parsed,
    id: fork.id,
    name: fork.name,
    source: 'local' as const,
    status: 'active' as const,
    schedule: undefined,
    description: `${(parsed.description ?? '').trim()}${parsed.description ? '\n\n' : ''}A copy of ${parsed.id} for the notebook "${fork.notebookTitle}", fixed there without changing ${parsed.id} (${fork.why}).`.trim(),
    ...(original?.permissions && !parsed.permissions ? { permissions: original.permissions } : {}),
    // What the agent is graded and held to carries over when the fix omits it (as in place).
    ...(original?.outcome && !parsed.outcome ? { outcome: original.outcome } : {}),
    ...(original?.successCriteria && !parsed.successCriteria ? { successCriteria: original.successCriteria } : {}),
    ...(original?.behaviors && !parsed.behaviors ? { behaviors: original.behaviors } : {}),
  };
  try {
    ctx.agentStore.upsertAgent(copy, 'dashboard', `Copy of ${parsed.id} for notebook ${fork.notebookId}, with sua's fix`);
  } catch (err) {
    return { status: 'failed', refusalReason: `Couldn't save the copy: ${err instanceof Error ? err.message : String(err)}` };
  }
  const store = notebooksOf(ctx);
  const nb = store.get(fork.notebookId);
  const switched = !!nb && nb.pipeline.includes(parsed.id);
  if (nb && switched) store.update(nb.id, { pipeline: nb.pipeline.map((a) => (a === parsed.id ? fork.id : a)) });
  const version = ctx.agentStore.getAgent(fork.id)?.version ?? 1;
  return {
    status: 'completed',
    summary: `Saved the fix as \`${fork.id}\` (v${String(version)}), a copy for this notebook, because ${fork.why}.${switched ? ` This notebook now searches with the copy;` : ''} \`${parsed.id}\` is unchanged.`,
  };
}

/** The completed replies of these nodes, in order (for proposed skills). */
function runNodeReplies(ctx: ReturnType<typeof getContext>, runId: string, nodeIds: readonly string[]): string[] {
  const execs = ctx.runStore.listNodeExecutions(runId);
  return nodeIds.map((id) => String(execs.find((e) => e.nodeId === id && e.status === 'completed')?.result ?? '')).filter(Boolean);
}

function extractYamlBlockFromRunNodes(
  ctx: ReturnType<typeof getContext>,
  runId: string,
  preferredNodeIds: readonly string[],
): string | undefined {
  const execs = ctx.runStore.listNodeExecutions(runId);
  for (const nodeId of preferredNodeIds) {
    const exec = execs.find((entry) => entry.nodeId === nodeId && entry.status === 'completed');
    const source = (exec?.result ?? '').toString();
    const match = source.match(/<yaml>\s*\n?([\s\S]*?)<\/yaml>/);
    if (!match) continue;
    const yaml = match[1].trim();
    if (yaml.length >= 10) return yaml;
  }
  return undefined;
}

/**
 * The agent a builder action is building a helper for (its FOR_AGENT input),
 * when that agent is installed; else undefined (an ordinary build).
 */
function helperFor(ctx: ReturnType<typeof getContext>, meta: InboxActionMeta): string | undefined {
  const parent = meta.inputs.FOR_AGENT?.trim();
  return parent && ctx.agentStore.getAgent(parent) ? parent : undefined;
}

/** A helper in one line for its card: what it does and what it takes. */
function helperAbout(ctx: ReturnType<typeof getContext>, helperId: string): string {
  const h = ctx.agentStore.getAgent(helperId);
  if (!h) return '';
  const inputs = Object.keys(h.inputs ?? {});
  const what = (h.description ?? h.name).replace(/\s+/g, ' ').replace(/^helper for [^:]+:\s*/i, '').trim().slice(0, 240);
  return `${what}${/[.!?]$/.test(what) ? '' : '.'}${inputs.length ? ` Takes ${inputs.join(', ')}.` : ''}`;
}

/** The helper an analyzer run was wiring in (its action's COMPOSE_HELPER), if any. */
function wiringHelperOf(ctx: ReturnType<typeof getContext>, messageId: string, analyzerRunId: string): string | undefined {
  for (const r of ctx.inboxStore?.listResponses(messageId) ?? []) {
    const m = r.role === 'action' ? parseActionMeta(r) : undefined;
    if (m?.agentId === 'agent-analyzer' && m.runId === analyzerRunId) return m.inputs.COMPOSE_HELPER?.trim() || undefined;
  }
  return undefined;
}

/**
 * A helper was just built for `parentId` (agent-builder with FOR_AGENT): ask
 * agent-analyzer where `parentId` should call it. Its YAML becomes one
 * agent-compose card (maybeAutoProposeEditorAction) that turns the helper on
 * and saves the parent with the call. Runs on its own when the trust policy
 * allows (the analysis only reads), like proposeAgentFix.
 */
export function proposeWiring(ctx: ReturnType<typeof getContext>, messageId: string, parentId: string, helperId: string): string | undefined {
  const store = ctx.inboxStore;
  const helper = ctx.agentStore.getAgent(helperId);
  if (!store || !helper || !ctx.agentStore.getAgent(parentId)) return undefined;
  if (countActionsSinceLastUser(ctx, messageId) >= MAX_ACTIONS_PER_MESSAGE) return undefined;
  const inputs = Object.keys(helper.inputs ?? {});
  const action: InboxActionMeta = {
    kind: 'action',
    status: 'proposed',
    agentId: 'agent-analyzer',
    effect: 'read',
    inputs: {
      AGENT_ID: parentId,
      COMPOSE_HELPER: helperId,
      FOCUS: `Wire in the new agent \`${helperId}\` (${(helper.description ?? helper.name).replace(/\s+/g, ' ').trim().slice(0, 200)}${inputs.length ? `; inputs: ${inputs.join(', ')}` : ''}). Add ONE agent-invoke node in \`${parentId}\` that calls \`${helperId}\` at the point that needs it, map its inputs, and make the node that should use its result read it. Change nothing else.`,
    },
    rationale: `Work out where \`${parentId}\` should call \`${helperId}\`, then show you the change.`,
    ctaLabel: 'Wire it in',
  };
  const resp = store.addResponse(messageId, 'action', action.rationale!, JSON.stringify(action));
  publishInboxEvent(ctx, messageId, 'action:created', {
    responseId: resp.id, agentId: action.agentId, rationale: action.rationale, inputs: action.inputs, createdAt: resp.createdAt,
  });
  if (isAutoApproved(ctx, action.agentId) && !isTriagePaused(ctx, messageId)) {
    const startedAt = Date.now();
    const runningMeta: InboxActionMeta = { ...action, status: 'running', startedAt, approvedBy: 'policy' };
    if (store.transitionActionStatus(resp.id, 'proposed', JSON.stringify(runningMeta))) {
      publishInboxEvent(ctx, messageId, 'action:status', { responseId: resp.id, status: 'running', agentId: action.agentId, startedAt });
      const claimed = store.getResponse(resp.id) ?? resp;
      inBackground(ctx, 'runProposedAction', runProposedAction(ctx, messageId, claimed, runningMeta).catch((err) => {
        process.stderr.write(`[inbox] wiring analysis ${resp.id} crashed: ${(err as Error)?.message ?? err}\n`);
      }));
    }
  }
  return resp.id;
}

/**
 * Build and wire, on one approval: turn the helper on (active, marked
 * "Helper for <agent>"), then save the agent that calls it, as the editor
 * card would (a new version, or a notebook's copy). If saving the agent
 * fails, the helper goes back to how it was.
 */
export function executeAgentCompose(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  meta: InboxActionMeta,
): { status: InboxActionStatus; summary?: string; refusalReason?: string } {
  const helperId = meta.inputs.HELPER_ID;
  const parentId = meta.inputs.AGENT_ID;
  const helper = helperId ? ctx.agentStore.getAgent(helperId) : undefined;
  if (!helper || !parentId) return { status: 'failed', refusalReason: `The helper \`${helperId ?? ''}\` isn't there any more. Ask sua to build it again.` };
  const turnOn = helper.status !== 'active' || !/^helper for /i.test(helper.description ?? '');
  if (turnOn) {
    const description = /^helper for /i.test(helper.description ?? '') ? helper.description : `Helper for ${parentId}: ${(helper.description ?? helper.name).trim()}`;
    ctx.agentStore.upsertAgent({ ...helper, status: 'active', description }, 'dashboard', `Turned on as a helper for ${parentId}`);
  }
  const wired = executeAgentEditor(ctx, messageId, { ...meta, agentId: 'agent-editor' });
  if (wired.status !== 'completed') {
    if (turnOn) ctx.agentStore.upsertAgent(helper, 'dashboard', `Put back: wiring it into ${parentId} failed`);
    return { status: 'failed', refusalReason: `${wired.refusalReason ?? 'Saving the change failed.'} \`${helperId}\` is left as it was.` };
  }
  return { status: 'completed', summary: `Turned on \`${helperId}\` as a helper. ${wired.summary ?? ''}`.trim() };
}

/**
 * Extract a `<yaml>...</yaml>` block from agent-analyzer's run result, validate
 * it, and (if its id is an installed agent) auto-insert a proposed
 * `agent-editor` action card — the "approve the fix" button. Targets the YAML's
 * own agent id (the agent the analyzer corrected), so it works on manual
 * threads and when analyzing any agent, not just the thread's. Silently no-ops
 * if no yaml block is present, if it doesn't parse, if its agent isn't
 * installed, or if the per-message action cap has been hit.
 */
export function maybeAutoProposeEditorAction(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  analyzerRunId: string,
): void {
  if (!ctx.inboxStore) return;
  const proposedYaml = extractYamlBlockFromRunNodes(ctx, analyzerRunId, ['fix', 'analyze']);
  if (!proposedYaml) return;
  let parsed;
  try { parsed = parseAgent(proposedYaml); } catch { return; }

  // The analyzer produces a corrected version of the agent it analyzed, so the
  // fix target is the YAML's own id. Resolve from there — NOT from
  // message.agentId, which is empty on a manual thread and wrong when analyzing
  // an agent other than the thread's (the #524 class of bug: it dropped the
  // approve card entirely). Only require that agent to be installed.
  if (!parsed.id || !ctx.agentStore.getAgent(parsed.id)) return;

  // A wiring run (proposeWiring): when its YAML calls the helper, one card
  // turns the helper on and saves the agent that calls it.
  const helper = wiringHelperOf(ctx, messageId, analyzerRunId);
  const composes = !!helper && helper !== parsed.id && calledAgentIds(parsed).includes(helper);

  // Respect the cap so a chatty analyzer can't fan out unbounded edits.
  if (countActionsSinceLastUser(ctx, messageId) >= MAX_ACTIONS_PER_MESSAGE) return;
  // A skill it proposed with the fix rides on the same card (docs/skills.md).
  const newSkills = proposedSkillsJson(ctx, runNodeReplies(ctx, analyzerRunId, ['analyze', 'fix']));

  // Avoid duplicate proposals if the same YAML was already proposed
  // and is still pending — operator might be mid-decision.
  for (const r of ctx.inboxStore.listResponses(messageId)) {
    if (r.role !== 'action') continue;
    const m = parseActionMeta(r);
    if (m && (m.agentId === 'agent-editor' || m.agentId === 'agent-compose')
      && (m.status === 'proposed' || m.status === 'running')
      && m.inputs.NEW_YAML === proposedYaml) return;
  }

  if (composes) {
    const compose: InboxActionMeta = {
      kind: 'action',
      status: 'proposed',
      agentId: 'agent-compose',
      effect: 'write',
      inputs: { AGENT_ID: parsed.id, NEW_YAML: proposedYaml, HELPER_ID: helper!, HELPER_ABOUT: helperAbout(ctx, helper!), ...(newSkills ? { NEW_SKILLS: newSkills } : {}) },
      rationale: `The new helper and the step that calls it, approved together.`,
      ctaLabel: 'Add it and wire it in',
    };
    const resp = ctx.inboxStore.addResponse(messageId, 'action', compose.rationale!, JSON.stringify(withEditorBase(ctx, compose, messageId)));
    publishInboxEvent(ctx, messageId, 'action:created', {
      responseId: resp.id, agentId: compose.agentId, rationale: compose.rationale, inputs: compose.inputs, createdAt: resp.createdAt,
    });
    return;
  }

  const action: InboxActionMeta = {
    kind: 'action',
    status: 'proposed',
    agentId: 'agent-editor',
    // `effect: 'write'` is load-bearing, not decoration. `writeActionExecuted`
    // keys the verify-on-resolve gate off it, and inbox-plan's sequencer keys
    // the one-write-per-turn rule off it. Omitting it here — which this card
    // did — meant the primary analyzer→editor path rewrote an agent and then
    // resolved the thread WITHOUT verifying anything, because the gate saw no
    // write. Only inbox-plan's parser had ever set the field.
    effect: 'write',
    inputs: { AGENT_ID: parsed.id, NEW_YAML: proposedYaml, ...(newSkills ? { NEW_SKILLS: newSkills } : {}) },
    rationale: `Apply the YAML fix that agent-analyzer produced.`,
  };
  const editorResp = ctx.inboxStore.addResponse(
    messageId,
    'action',
    action.rationale!,
    JSON.stringify(withEditorBase(ctx, action, messageId)),
  );
  publishInboxEvent(ctx, messageId, 'action:created', {
    responseId: editorResp.id,
    agentId: action.agentId,
    rationale: action.rationale,
    inputs: action.inputs,
    createdAt: editorResp.createdAt,
  });
}

export function maybeAutoProposeBuilderInstallAction(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
  builderRunId: string,
): void {
  if (!ctx.inboxStore) return;
  const rawYaml = extractYamlBlockFromRunNodes(ctx, builderRunId, ['fix', 'design']);
  if (!rawYaml) return;
  let parsed;
  try { parsed = parseAgent(rawYaml); } catch { return; }
  parsed = {
    ...parsed,
    permissions: {
      ...(parsed.permissions ?? {}),
      inboxRunnable: true,
    },
  };
  const proposedYaml = exportAgent(parsed);

  if (countActionsSinceLastUser(ctx, messageId) >= MAX_ACTIONS_PER_MESSAGE) return;

  for (const r of ctx.inboxStore.listResponses(messageId)) {
    if (r.role !== 'action') continue;
    const m = parseActionMeta(r);
    if (m && m.agentId === 'agent-editor'
      && (m.status === 'proposed' || m.status === 'running' || m.status === 'completed')
      && m.inputs.NEW_YAML === proposedYaml) return;
  }

  const newSkills = proposedSkillsJson(ctx, runNodeReplies(ctx, builderRunId, ['design', 'fix']));
  const alreadyInstalled = ctx.agentStore.getAgent(parsed.id);
  const rationale = alreadyInstalled
    ? `Apply the drafted update for \`${parsed.id}\`.`
    : `Install the drafted agent \`${parsed.id}\` into this catalog.`;
  const action: InboxActionMeta = {
    kind: 'action',
    status: 'proposed',
    agentId: 'agent-editor',
    // See the note on the analyzer-fix card above — installing a builder draft
    // is a write too, and must reach the same verify gate.
    effect: 'write',
    inputs: { AGENT_ID: parsed.id, NEW_YAML: proposedYaml, ...(newSkills ? { NEW_SKILLS: newSkills } : {}) },
    rationale,
    ctaLabel: alreadyInstalled ? 'Apply draft' : 'Install draft',
  };
  const editorResp = ctx.inboxStore.addResponse(
    messageId,
    'action',
    rationale,
    JSON.stringify(withEditorBase(ctx, action, messageId)),
  );
  publishInboxEvent(ctx, messageId, 'action:created', {
    responseId: editorResp.id,
    agentId: action.agentId,
    rationale: action.rationale,
    inputs: action.inputs,
    createdAt: editorResp.createdAt,
  });
}

function allActionsResolved(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
): boolean {
  if (!ctx.inboxStore) return false;
  const responses = ctx.inboxStore.listResponses(messageId);
  for (const r of responses) {
    if (r.role !== 'action') continue;
    const m = parseActionMeta(r);
    if (m && (m.status === 'proposed' || m.status === 'running')) return false;
  }
  return true;
}

export function atLeastOneActionExecuted(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
): boolean {
  if (!ctx.inboxStore) return false;
  const responses = ctx.inboxStore.listResponses(messageId);
  for (const r of responses) {
    if (r.role !== 'action') continue;
    const m = parseActionMeta(r);
    // show-widget is a read-only snapshot, not an execution — it must not
    // count as "something ran" (else it would trigger a follow-up triage turn,
    // risking a show→refire→show loop).
    if (m?.mode === 'show-widget') continue;
    // resolve-thread closes the thread; it's not an outcome to summarize, so it
    // must not trigger a follow-up triage turn.
    if (m?.mode === 'resolve') continue;
    if (m && (m.status === 'completed' || m.status === 'failed')) return true;
  }
  return false;
}

/**
 * Did a `write`-effect action complete on this thread? A write is a mutation
 * (edit/create/send) whose success is worth confirming before we call the
 * thread done — the trigger for the verify-on-resolve gate. Read-only actions
 * (analyze, catalog-search, show-widget) don't warrant verification.
 */
export function writeActionExecuted(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
): boolean {
  if (!ctx.inboxStore) return false;
  for (const r of ctx.inboxStore.listResponses(messageId)) {
    const m = parseActionMeta(r);
    if (m && m.status === 'completed' && m.effect === 'write') return true;
  }
  return false;
}

/**
 * When did this thread last change something? Returns the `createdAt` of the
 * most recent completed `write` action, or undefined if none.
 *
 * Used to reject stale evidence: a run that STARTED before the fix landed
 * cannot tell you whether the fix worked, however clean it looks.
 */
export function latestWriteActionAt(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
): number | undefined {
  if (!ctx.inboxStore) return undefined;
  let latest: number | undefined;
  for (const r of ctx.inboxStore.listResponses(messageId)) {
    const m = parseActionMeta(r);
    if (m && m.status === 'completed' && m.effect === 'write') {
      // InboxResponse.createdAt is epoch ms; Run.startedAt is an ISO string.
      // Normalising here keeps the comparison in one place.
      if (latest === undefined || r.createdAt > latest) latest = r.createdAt;
    }
  }
  return latest;
}

/**
 * Programmatic verdict for the verify-on-resolve gate. Rather than take triage
 * at its word that a fix worked, confirm against evidence already on hand: the
 * focus agent's most recent run.
 *
 * When that agent declares an `outcome:` block, the verdict comes from the
 * OUTCOME of the run, not its exit code. This distinction is the whole reason
 * OutcomeDetection exists: this function used to answer `ok` whenever the
 * latest run reached `completed`, which auto-resolved the thread as "fixed"
 * for an agent that ran perfectly and produced nothing. A digest agent that
 * emits zero headlines exits 0 every time.
 *
 * Precedence, and why:
 *   1. outcome record  — what the run actually achieved (agent opted in)
 *   2. run status      — unchanged legacy behaviour for every other agent
 *
 * `undetermined` deliberately maps to `pending`, never `ok`: not being able to
 * tell whether something worked is not the same as it having worked, and this
 * verdict closes threads.
 *
 * Deterministic and side-effect-free — it never re-runs an agent (that would be
 * unbounded spend on arbitrary agents); it only reads the run + outcome stores.
 */
export function verifyResolveEvidence(
  ctx: ReturnType<typeof getContext>,
  focusAgentId: string | undefined,
  /**
   * When the fix landed. A run that started before this cannot be evidence
   * that the fix worked — nothing re-runs the agent on this path, so the
   * "latest run" is usually the pre-edit failing one (or an unrelated run from
   * a cron tick). Without this, an edit gets declared verified against a run
   * the edited definition never produced.
   */
  since?: number,
): { verdict: 'ok' | 'not_ok' | 'pending'; evidence: string } {
  if (!focusAgentId) return { verdict: 'pending', evidence: 'no target agent to verify against' };
  let latest;
  try {
    latest = ctx.runStore.listRuns({ agentName: focusAgentId, limit: 1 })[0];
  } catch {
    latest = undefined;
  }
  if (!latest) return { verdict: 'pending', evidence: `no run of \`${focusAgentId}\` to check yet` };

  const shortId = latest.id.slice(0, 8);

  const startedAtMs = Date.parse(latest.startedAt);
  if (since !== undefined && Number.isFinite(startedAtMs) && startedAtMs <= since) {
    return {
      verdict: 'pending',
      evidence: `\`${focusAgentId}\` hasn't run since the change was applied — its latest run (${shortId}) predates the change, so it can't confirm anything`,
    };
  }

  // Outcome evidence wins when the agent declared what it was supposed to
  // achieve. Wrapped: a store failure must degrade to the run-status path
  // rather than block resolution entirely.
  let outcome;
  try {
    outcome = ctx.outcomeStore?.get(latest.id)?.record;
  } catch {
    outcome = undefined;
  }
  if (outcome) {
    const { satisfied } = outcome.evaluation;
    if (satisfied === 'yes') {
      const checks = outcome.evaluation.criteriaResults?.length ?? 0;
      return {
        verdict: 'ok',
        evidence: checks > 0
          ? `latest run of \`${focusAgentId}\` (${shortId}) achieved its declared outcome — all ${checks} check${checks === 1 ? '' : 's'} passed`
          : `latest run of \`${focusAgentId}\` (${shortId}) achieved its declared outcome`,
      };
    }
    if (satisfied === 'no' || satisfied === 'partial') {
      const failed = (outcome.evaluation.criteriaResults ?? []).filter((c) => !c.passed);
      const why = failed.length > 0
        ? ` — \`${failed[0].description}\`: ${failed[0].reason ?? 'failed'}`
        : '';
      // The run itself is fine; say so, or this reads like a crash report.
      return {
        verdict: 'not_ok',
        evidence: `latest run of \`${focusAgentId}\` (${shortId}) completed but ${satisfied === 'partial' ? 'only partly achieved' : 'did not achieve'} its declared outcome${why}`,
      };
    }
    // undetermined
    return {
      verdict: 'pending',
      evidence: `latest run of \`${focusAgentId}\` (${shortId}) finished, but there isn't enough evidence to tell whether the outcome was achieved`,
    };
  }

  if (latest.status === 'completed') {
    return { verdict: 'ok', evidence: `latest run of \`${focusAgentId}\` (${shortId}) completed cleanly` };
  }
  if (latest.status === 'failed') {
    return { verdict: 'not_ok', evidence: `latest run of \`${focusAgentId}\` (${shortId}) still failed` };
  }
  return { verdict: 'pending', evidence: `latest run of \`${focusAgentId}\` is ${latest.status}` };
}

/**
 * Count `action`-role responses SINCE the operator's last message. The cap
 * (MAX_ACTIONS_PER_MESSAGE) is a runaway-fan-out guard: it bounds how many
 * actions an AUTONOMOUS refire chain can produce without operator input. A fresh
 * user reply is genuine engagement, not runaway, so it resets the budget — a
 * long, actively-driven debugging thread isn't blocked, but triage still can't
 * silently fan out unbounded actions between replies.
 */
/**
 * Actions whose own summary is the whole answer: a change made in place, said
 * in a line with a link ("Changed the notebook's page. Undo it from…", "Added 2
 * to the notebook."). Nothing to interpret and nothing to chain, unlike an
 * analysis, an agent fix (rerun to verify) or a new notebook (start it).
 */
export const REPORTS_ITSELF: ReadonlySet<string> = new Set(['notebook-layout', 'notebook-photo', 'notebook-add', 'adjust-surface', 'arrange-board', 'board-page', 'agent-schedule', 'agent-settings', 'notebook-template', 'dashboard-editor', 'skill-save', 'template-save']);

/**
 * Every action since their last message ran, finished with a summary, and is
 * one that reports itself: their summaries (each once), for a reply without a
 * follow-up turn. Undefined otherwise: a failed one still gets a turn, so sua
 * can say what went wrong and what to try.
 */
export function actionsReportedThemselves(ctx: ReturnType<typeof getContext>, messageId: string): string[] | undefined {
  if (!ctx.inboxStore) return undefined;
  const responses = ctx.inboxStore.listResponses(messageId);
  let lastUserIdx = -1;
  for (let i = responses.length - 1; i >= 0; i--) {
    if (responses[i].role === 'user') { lastUserIdx = i; break; }
  }
  const ran = responses.slice(lastUserIdx + 1).filter((r) => r.role === 'action').map(parseActionMeta).filter((m): m is InboxActionMeta => !!m && m.mode !== 'show-widget' && m.mode !== 'resolve');
  if (ran.length === 0 || !ran.every((m) => REPORTS_ITSELF.has(m.agentId) && m.status === 'completed' && !!m.resultSummary?.trim())) return undefined;
  return [...new Set(ran.map((m) => m.resultSummary!.trim()))];
}

export function countActionsSinceLastUser(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
): number {
  if (!ctx.inboxStore) return 0;
  const responses = ctx.inboxStore.listResponses(messageId);
  let lastUserIdx = -1;
  for (let i = responses.length - 1; i >= 0; i--) {
    if (responses[i].role === 'user') { lastUserIdx = i; break; }
  }
  let n = 0;
  for (let i = lastUserIdx + 1; i < responses.length; i++) {
    if (responses[i].role === 'action') n++;
  }
  return n;
}

/**
 * After a thread is RESOLVED, distill a durable lesson via the
 * inbox-learning-extractor sub-agent and store it as a `pending` learning for
 * the operator to approve. Experimental + flag-gated. Cheapest-first gates keep
 * the common case free; only run-failure / permission-request threads with real
 * triage activity ever reach the (one) LLM call. Best-effort — never throws
 * into the resolve route.
 */
export async function maybeExtractLearning(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
): Promise<void> {
  if (!isTriageLearningsEnabled()) return;                 // global kill switch
  if (!ctx.inboxStore) return;
  const message = ctx.inboxStore.get(messageId);
  if (!message) return;
  if (!LEARNING_SOURCES.has(message.source)) return;       // only lesson-rich sources
  const responses = ctx.inboxStore.listResponses(messageId);
  if (!responses.some((r) => r.role === 'triage')) return; // nothing was triaged
  if (!ensureSystemAgentCurrent(ctx, LEARNING_EXTRACTOR_AGENT_ID, 'inbox learning extraction')) return;
  const extractor = ctx.agentStore.getAgent(LEARNING_EXTRACTOR_AGENT_ID);
  if (!extractor) return;

  try {
    const run = await runDispatchedAgentToTerminal(ctx, extractor, {
      MESSAGE_SOURCE: message.source,
      AGENT_ID: message.agentId ?? '',
      TERMINAL_STATE: 'resolved',
      CONVERSATION: formatConversationSnapshot(responses),
      CONTEXT_JSON: message.contextJson ?? '',
    });
    if (run.status !== 'completed' || !run.result) return;
    const json = extractTaggedJson(run.result, 'learning');
    if (!json) return;
    let parsed: { lesson?: unknown; category?: unknown; scope?: unknown };
    try { parsed = JSON.parse(json); } catch { return; }
    const lesson = typeof parsed.lesson === 'string' ? parsed.lesson.trim() : '';
    if (!lesson) return;                                    // null/empty ⇒ no durable lesson
    const category = (LEARNING_CATEGORIES as readonly string[]).includes(parsed.category as string)
      ? (parsed.category as LearningCategory) : undefined;
    const scope = (LEARNING_SCOPES as readonly string[]).includes(parsed.scope as string)
      ? (parsed.scope as LearningScope) : 'agent';
    const created = ctx.inboxStore.addLearning({
      source: message.source,
      agentId: message.agentId,
      scope,
      category,
      lesson: lesson.slice(0, LEARNING_MAX_CHARS),
      sourceMessageId: messageId,
      sourceRunId: message.triageRunId,
    });
    if (created) {
      publishInboxEvent(ctx, messageId, 'learning:created', {
        learningId: created.id, lesson: created.lesson, category: created.category,
      });
    }
  } catch (err) {
    process.stderr.write(`[inbox-learning] extraction failed for ${messageId}: ${(err as Error)?.message ?? err}\n`);
  }
}

/**
 * The agent a thread is ABOUT — for injecting run-awareness into triage.
 * Prefers the message's own target. On a manual thread (no target), walks the
 * actions newest-first and returns the real agent the latest one touched: for a
 * system/route-handled action (agent-analyzer/agent-editor/dashboard-editor)
 * that's `inputs.AGENT_ID`; for a `run-agent` action it's the action's agentId.
 * System pseudo-agents are skipped, and the candidate must be installed.
 */
export function resolveFocusAgentId(
  ctx: ReturnType<typeof getContext>,
  messageAgentId: string | undefined,
  responses: readonly InboxResponse[],
): string | undefined {
  if (messageAgentId) return messageAgentId;
  for (let i = responses.length - 1; i >= 0; i--) {
    if (responses[i].role !== 'action') continue;
    const m = parseActionMeta(responses[i]);
    if (!m) continue;
    const cand = (SYSTEM_AGENT_IDS.has(m.agentId) ? m.inputs.AGENT_ID : m.agentId)?.trim();
    if (cand && !SYSTEM_AGENT_IDS.has(cand) && ctx.agentStore.getAgent(cand)) return cand;
  }
  return undefined;
}

/**
 * Spawn the inbox-triage system agent for a message. Lazy-installs the
 * YAML on first call (mirrors layout-planner). After the run
 * completes, parses the `<plan>{...}</plan>` block and appends a
 * `triage`-role response to the conversation. Sets the message
 * status to `awaiting_user` so subsequent renders carry the
 * recommendation context.
 */
export async function runTriageAgent(
  ctx: ReturnType<typeof getContext>,
  messageId: string,
): Promise<void> {
  if (!ctx.inboxStore) return;
  const message = ctx.inboxStore.get(messageId);
  if (!message) return;

  // Concurrent-triage guard. PR #425 added an in-flight controller
  // registry; if one already exists, an earlier triage run is mid-
  // flight and a second concurrent run would race against the
  // first's response + the message-status updates. The deferred
  // call lands in `inboxTriagePendingRefires`; the in-flight run's
  // `finally` block schedules a fresh triage turn after it clears
  // its own controller, so any reply the operator posted while
  // triage was thinking still gets a response. Operator can hit the
  // stop button to abandon the prior run if they want fresh.
  if (ctx.inboxTriageAbortControllers.has(messageId)) {
    ctx.inboxTriagePendingRefires.add(messageId);
    return;
  }

  // Auto-install + auto-refresh inbox-triage from the bundled YAML.
  // Pre-PR #399 this only handled the install case — operators who
  // installed inbox-triage before PR #395's VOICE-section update kept
  // emitting stage directions ("Reply with X: ...") in every triage
  // turn because the older prompt was still cached in the store.
  // Reuses the same diff-and-refresh helper that
  // getSubAgentAllowlist uses for the sub-agent allowlist.
  if (!ensureSystemAgentCurrent(ctx, TRIAGE_AGENT_ID, 'inbox triage')) {
    process.stderr.write(
      `[inbox-triage] could not load agent yaml from agents/examples/${TRIAGE_AGENT_ID}.yaml\n`,
    );
    return;
  }
  const triage = ctx.agentStore.getAgent(TRIAGE_AGENT_ID);
  if (!triage) return;

  // SSE: announce the thinking phase so connected clients can show
  // the witty waiting label immediately, without waiting for the
  // 1.5s poll heuristic to flip the indicator on.
  publishInboxEvent(ctx, messageId, 'triage:started', {});
  publishInboxEvent(ctx, messageId, 'state', { phase: 'thinking', since: Date.now() });

  // Build conversation snapshot for the prompt. For action-role rows,
  // include the structured status so the model can see what already
  // ran rather than just the rationale body.
  const responsesSnapshot = ctx.inboxStore.listResponses(messageId);
  const conversation = formatConversationSnapshot(responsesSnapshot);

  // The operator's latest real ask is the authoritative current intent.
  // MESSAGE_BODY is frozen at thread creation, so on a mid-thread pivot
  // (or an auto-follow-up turn after a pivot) it would otherwise pull
  // triage back to the original request. Falls back to the message body
  // when the operator hasn't replied yet (triage is first responder).
  const currentRequest = latestUserRequest(responsesSnapshot) ?? message.body;

  // Run-awareness: the agent this thread is ABOUT (the message's target, or the
  // most-recent agent a thread action touched). Inject its latest run output —
  // including a "MOST RECENT RUN FAILED" block — so triage can REPORT a failure
  // (node + error) directly instead of telling the operator to "run it and see".
  const focusAgentId = resolveFocusAgentId(ctx, message.agentId, responsesSnapshot);
  // Asked from a board: its outline (with ids) so sua can propose arrange-board.
  const askedFromBoard = (() => { try { const p = (JSON.parse(message.contextJson ?? '{}') as { page?: { kind?: string; id?: string } }).page; return p?.kind === 'board' ? p.id : undefined; } catch { return undefined; } })();
  const boardOutline = askedFromBoard ? await boardOutlineFor(ctx, askedFromBoard).catch(() => '') : '';
  // The notebook this conversation is about (started on its page, or linked to it),
  // or else the one it has turned to (sua's latest reply links just that one).
  const threadNotebook = (() => { try { return notebookForThread(ctx, messageId, message.contextJson) ?? notebookTalkedAbout(ctx, messageId); } catch { return undefined; } })();
  // Its failure says how long ago, and whether it came before what they last asked (then it's history, not news).
  const latestAsk = latestAskAt(responsesSnapshot);
  const focusAgentRun = focusAgentId ? collectRunSummary(ctx, focusAgentId, { now: Date.now(), ...(latestAsk !== undefined ? { latestAsk } : {}) }) : '';
  // Outcome-awareness: what the latest run was SUPPOSED to achieve and whether
  // it did. Run output alone can't answer that — a clean run with an empty
  // digest looks fine in FOCUS_AGENT_RUN. Empty when the agent declared no
  // `outcome:` block.
  const focusAgentOutcome = focusAgentId ? collectOutcomeSummary(ctx, focusAgentId) : '';

  const allowlist = getSubAgentAllowlist(ctx);
  const runnableAgentSpecs = buildRunnableAgentSpecsJson(ctx, allowlist);
  // Installed agents triage may propose running even though they aren't
  // granted yet — proposing one yields an approval-gated "Enable & run".
  const candidates = getRunnableCandidates(ctx);
  const candidateAgentSpecs = buildRunnableAgentSpecsJson(ctx, candidates);
  // Approved cross-thread lessons relevant to this thread (experimental).
  // Empty string when the flag is off → the kernel section degrades to a no-op.
  const relevantLearnings = isTriageLearningsEnabled()
    ? formatLearnings(ctx.inboxStore.listApprovedLearningsForTriage({ agentId: message.agentId, source: message.source }))
    : '';

  // Pre-generate the runId + AbortController so the cancel route
  // (/inbox/:id/triage/cancel) can find and abort the in-flight run
  // without scanning the runs table. Replace any prior in-flight
  // triage controller for this message — last writer wins, the
  // older run's abort will run to completion safely.
  const runId: string = randomUUID();
  const abortController = new AbortController();
  ctx.activeRuns.set(runId, abortController);
  ctx.inboxTriageAbortControllers.set(messageId, { runId, controller: abortController });
  // Set the triageRunId on the message immediately so the
  // run-detail page and the inbox modal can both point at the
  // in-flight run. We refresh the status post-run anyway.
  try {
    const triagedStatus = message.status === 'open' ? 'triaged' : message.status;
    ctx.inboxStore.updateStatus(
      messageId,
      triagedStatus,
      { triageRunId: runId },
    );
    publishInboxChanged(ctx, messageId, triagedStatus);
  } catch { /* ignore — message may have been dismissed mid-flight */ }

  try {
    // The plan as it streams, and how many of its widget's components are drawn so far.
    let planStream = '';
    let widgetDrawn = 0;
    const streamedNodes = new Set<string>();
    const runPromise = executeAgentDag(
      triage,
      {
        triggeredBy: 'dashboard',
        inputs: {
          MESSAGE_ID: message.id,
          MESSAGE_TITLE: message.title,
          MESSAGE_BODY: message.body,
          CURRENT_REQUEST: currentRequest,
          NOW: localIsoNow(),
          MESSAGE_PRIORITY: message.priority,
          MESSAGE_SOURCE: message.source,
          CONTEXT_JSON: contextWithAttachments(ctx, messageId, message.contextJson),
          RELEVANT_LEARNINGS: relevantLearnings,
          CONVERSATION: conversation,
          FOCUS_AGENT: focusAgentId ?? '',
          FOCUS_AGENT_RUN: focusAgentRun,
          FOCUS_AGENT_OUTCOME: focusAgentOutcome,
          BOARD_OUTLINE: boardOutline,
          NOTEBOOK_FOCUS: threadNotebook ? describeNotebookForTriage(ctx, threadNotebook, threadOptionFocus(message.contextJson)) : '',
          // Other notebooks this thread links (yours or sua's, archived too), or that you name, as notebook-read reads them.
          NOTEBOOKS_LINKED: (() => {
            try { return notebooksLinked(ctx, [currentRequest, ...responsesSnapshot.map((r) => r.body).reverse(), message.body], threadNotebook?.id, [currentRequest]); } catch { return ''; }
          })(),
          // How to draw a notebook's page (notebook-layout), only in a notebook's conversation.
          LAYOUT_GUIDE: threadNotebook ? notebookLayoutGuide(suaComponentDocs()) : '',
          // Their experiments: what each found, counted from its runs (EXPERIMENTS).
          EXPERIMENTS: experimentsForTriage(ctx),
          // Experiments this thread links or the latest message names, read in full (as experiment-read reads them).
          EXPERIMENTS_LINKED: experimentsLinked(ctx, [currentRequest, ...responsesSnapshot.map((r) => r.body).reverse(), message.body], [currentRequest]),
          // Their skills: know-how their agents share (SKILLS), and any the latest message names, in full.
          SKILLS: skillsForTriage(ctx),
          SKILLS_LINKED: skillsLinked(ctx, currentRequest),
          // Their templates: start a notebook like one they've done (NOTEBOOK TEMPLATES).
          TEMPLATES: (() => {
            try {
              return JSON.stringify(notebooksOf(ctx).listTemplates(20).map((t) => ({
                id: t.id, name: t.name, for: t.setup.statement, limits: t.setup.params, doneWhen: t.setup.criteria, checks: t.setup.checks,
                fields: t.setup.fields.map((f) => f.label), steps: t.setup.steps.map((x) => x.title), uses: t.uses,
                ...(t.setup.subject ? { asks: t.setup.subject.label, example: t.setup.subject.example } : {}),
              })));
            } catch { return '[]'; }
          })(),
          // Notebooks: goals kept over time ("where's my used car goal?").
          NOTEBOOKS: (() => {
            try {
              const nbs = NotebookStore.fromHandle(ctx.runStore.databaseHandle());
              return JSON.stringify(nbs.list().slice(0, 20).map((n) => ({
                id: n.id, title: n.title, for: n.statement, status: n.status, tags: notebookTags(n),
                criteriaMet: `${String(n.criteria.filter((c) => c.met).length)}/${String(n.criteria.length)}`,
                entries: nbs.entries(n.id, 500).length, ...(n.decision ? { decision: n.decision } : {}),
                link: `/notebooks/${encodeURIComponent(n.id)}`,
              })));
            } catch { return '[]'; }
          })(),
          // Notebooks this ask could be (archived too): the same topic, or the same kind for someone else.
          NOTEBOOK_CANDIDATES: notebookCandidates(ctx, currentRequest),
          // Archived notebooks, by name only: kept whole, just out of lists.
          NOTEBOOKS_ARCHIVED: (() => {
            try {
              return JSON.stringify(NotebookStore.fromHandle(ctx.runStore.databaseHandle()).list({ archived: 'only' }).slice(0, 40)
                .map((n) => ({ id: n.id, title: n.title, link: `/notebooks/${encodeURIComponent(n.id)}` })));
            } catch { return '[]'; }
          })(),
          // Home as it is now (goal, rules, items with their ids), for adjust-surface.
          HOME_SURFACE: (() => { try { return describeHomeForTriage(readHomeSurface(ctx)); } catch { return ''; } })(),
          // Its current settings, in the field names an agent-settings CHANGES uses.
          FOCUS_AGENT_SETTINGS: focusAgentId ? (() => { const a = ctx.agentStore.getAgent(focusAgentId); return a ? describeSettings(a) : ''; })() : '',
          ALLOWED_SUB_AGENTS: allowlist.join(', '),
          RUNNABLE_AGENT_SPECS: runnableAgentSpecs,
          RUNNABLE_CANDIDATES: candidates.join(', '),
          RUNNABLE_CANDIDATE_SPECS: candidateAgentSpecs,
          // Which of them start on their own when proposed; the rest wait for the operator's Run.
          STARTS_ON_ITS_OWN: startsOnItsOwn(ctx, [...new Set([...allowlist, ...candidates])]).join(', '),
          // Trimmed installed-agent catalog (newest first) so triage can answer
          // recency / "what does agent X do" directly, with a link, instead of
          // dispatching agent-catalog-search for a simple lookup.
          AGENT_CATALOG: buildTriageCatalogJson(ctx, currentRequest),
          // A single existing agent that clearly fits the request (or ""), so
          // triage leads with REUSE instead of recommending a brand-new agent.
          STRONG_CANDIDATE: buildStrongCandidateHint(ctx, currentRequest),
          // The operator's existing dashboards so triage can answer "where can
          // I add agents" and target an existing one by id (no duplicates).
          DASHBOARDS: buildDashboardsCatalogJson(ctx),
          // Compose the prompt from fragments on disk: the shared kernel
          // (voice, action mechanics, <plan> schema) + the one playbook that
          // matches this thread's source. Deterministic — no classifier LLM.
          TRIAGE_KERNEL: loadTriageKernel(),
          SOURCE_PLAYBOOK: loadTriagePlaybook(message.source),
        },
        runId,
        signal: abortController.signal,
      },
      {
        runStore: ctx.runStore,
        secretsStore: ctx.secretsStore,
        variablesStore: ctx.variablesStore,
        dataRoot: ctx.agentStore.dataRoot,
        llmSettings: buildLlmSettingsSnapshot(ctx),
        spawnNode: ctx.workflowSpawnNode,
        // Deliberately NO onRunFailure: this is the triage run itself. Its
        // failures are handled by the crash-retry path below; raising a
        // run-failure thread for a failed triage turn would feed the inbox
        // back into itself (auto-first-touch → triage → failure → new item).
        // Forward token-level progress from the triage LLM node to
        // the SSE bus. Filtered to output text (deltas, else whole
        // messages) so we don't spam clients with turn_start / tool_use markers (those still
        // land in progressJson via the DB path). Other progress
        // types remain DB-only.
        inboxOnProgress: ({ nodeId, progress }) => {
          // Text deltas as the model writes (Claude), else each message whole;
          // a node that streamed deltas already sent its messages' text.
          if (progress.type === 'output_delta') streamedNodes.add(nodeId);
          else if (progress.type !== 'output_chunk' || streamedNodes.has(nodeId)) return;
          if (!progress.message) return;
          publishInboxEvent(ctx, messageId, 'triage:token', {
            nodeId,
            chunk: progress.message,
            at: Date.now(),
          });
          // The plan's widget, drawn as it's written (as an agent's reply's
          // widgets are): redraw each time another component is complete.
          planStream += progress.message;
          const at = planStream.indexOf('"widget"');
          if (at < 0) return;
          const partial = partialInlineWidget(`<a2ui>${planStream.slice(at)}`);
          if (!partial || partial.count <= widgetDrawn) return;
          widgetDrawn = partial.count;
          const model = { data: {} };
          publishInboxEvent(ctx, messageId, 'triage:widget', {
            messages: viewToMessages(`triage-live-${messageId}`, prepareViewForRender(partial.components, model), model),
          });
        },
      },
    );
    const finished = await runPromise;
    void finished;

    // Operator-cancelled via the stop button? Bail without adding the
    // unfriendly "did not complete" continuation — the cancel route
    // already posted "Triage stopped by operator." and finalized the
    // run. Hits BOTH races: the executor returning 'failed' before
    // the cancel route force-updates to 'cancelled', and the executor
    // returning 'cancelled' cleanly. Either way, the signal-aborted
    // bit is the load-bearing operator-intent signal.
    if (abortController.signal.aborted) return;

    const run = runId ? ctx.runStore.getRun(runId) : null;
    // Also catch the case where the run row itself ended up cancelled
    // (e.g. /runs/:id/cancel hit by a sibling tab while we were
    // waiting) — same friendly silence.
    if (run?.status === 'cancelled') return;
    if (!run || run.status !== 'completed' || !run.result) {
      addSystemMessage(
        ctx,
        messageId,
        `Triage agent did not complete (${run?.status ?? 'unknown'}). ${run?.error ?? ''}`.trim(),
      );
      postTriageFailureFallback(ctx, message, ctx.inboxStore.listResponses(messageId), run ? runProviderFailures(ctx, run.id) : []);
      return;
    }
    const planJson = extractPlanJson(run.result);
    if (!planJson) {
      addSystemMessage(
        ctx,
        messageId,
        'Triage agent returned no <plan>…</plan> block; raw response was discarded.',
      );
      postTriageFailureFallback(ctx, message, ctx.inboxStore.listResponses(messageId));
      return;
    }
    let parsed: { recommendation?: unknown; verifyHint?: unknown; actions?: unknown; commitmentSummary?: unknown; links?: unknown; widget?: unknown; open?: unknown };
    try {
      parsed = JSON.parse(planJson);
    } catch {
      addSystemMessage(ctx, messageId, 'Triage agent returned malformed JSON.');
      postTriageFailureFallback(ctx, message, ctx.inboxStore.listResponses(messageId));
      return;
    }
    const rec = typeof parsed.recommendation === 'string' ? parsed.recommendation.trim() : '';
    if (!rec || rec.length < 10 || rec.length > 2000) {
      const sysReply = ctx.inboxStore.addResponse(messageId, 'system', 'Triage agent recommendation failed validation.');
      publishInboxEvent(ctx, messageId, 'message:created', {
        responseId: sysReply.id, role: 'system', body: sysReply.body, createdAt: sysReply.createdAt,
      });
      postTriageFailureFallback(ctx, message, ctx.inboxStore.listResponses(messageId));
      return;
    }
    const verifyHint = typeof parsed.verifyHint === 'string' && parsed.verifyHint.trim()
      ? parsed.verifyHint.trim()
      : undefined;
    // Pending-work chip text. Only honored when this turn also
    // proposes at least one action (enforced post-action-parse below)
    // — a commitment with no job behind it is the prose-only failure
    // mode the chip exists to prevent.
    const commitmentRaw = typeof parsed.commitmentSummary === 'string'
      ? parsed.commitmentSummary.trim()
      : '';
    const commitmentSummary = commitmentRaw.length >= 3 && commitmentRaw.length <= 60
      ? commitmentRaw
      : undefined;
    const links = parseTriageLinks(parsed.links, (id) => Boolean(ctx.agentStore.getAgent(id)));
    const triageMeta: Record<string, string> = {};
    if (verifyHint) triageMeta.verifyHint = verifyHint;
    if (commitmentSummary) triageMeta.commitmentSummary = commitmentSummary;
    if (links.length > 0) triageMeta.links = JSON.stringify(links);
    // Asked to open a page: the panel moves the page behind it there (once, live).
    const open = parseTriageOpen(parsed.open);
    if (open) triageMeta.opened = open;
    // sua's widget (docs/a2ui-views.md, "In chat"): checked like any view (a part
    // that doesn't check out becomes a note, an unreadable one is dropped), then
    // kept inline in the reply, as an agent's reply keeps it (triageReplyBody).
    // Parse + persist any proposed actions (only when allowlist is
    // non-empty). Refusals (out-of-allowlist or malformed) get a
    // single grouped `system` note so the operator can see what was
    // declined and why.
    // Enter when there are runnable sub-agents OR the plan summons a widget
    // (show-widget is read-only and isn't gated on the run allowlist, so it
    // works on threads with no runnable agents, e.g. a manual "show me X").
    // When a resolve-thread action closes the thread, skip the awaiting_user
    // status update below so the `resolved` status sticks.
    let threadResolved = false;
    // Tracks whether this turn actually landed runnable work (a dispatched or
    // route-handled action left proposed/running). Drives the commitment-chip
    // honesty guard below: a commitment with no job behind it is the prose-only
    // promise the chip exists to prevent. The triage reply is written before
    // actions are parsed, so we decide the chip after the fact.
    let pendingWorkInserted = false;
    // Proposed work that waits for the operator's Run (not one it starts on its own): its chip says so.
    let waitsForRun = false;
    let startedOnItsOwn = false;
    const rawActionList = Array.isArray(parsed.actions) ? parsed.actions : [];
    const planHasShowWidget = rawActionList.some(
      (a) => a && typeof a === 'object' && (a as { type?: unknown }).type === 'show-widget',
    );
    // dashboard-editor is route-handled (not allowlist-gated), like show-widget,
    // so a "create me a dashboard" plan on a thread with no runnable agents must
    // still enter the action block.
    const planHasDashboardEditor = rawActionList.some(
      (a) => a && typeof a === 'object' && (a as { type?: unknown }).type === 'dashboard-editor',
    );
    // resolve-thread runs nothing (not allowlist-gated) but must still enter the
    // action block on a thread with no runnable agents (e.g. "thanks, we're done").
    const planHasResolve = rawActionList.some(
      (a) => a && typeof a === 'object' && (a as { type?: unknown }).type === 'resolve-thread',
    );
    // agent-settings is route-handled too: a settings request needs no runnable agents.
    const planHasSettings = rawActionList.some(
      (a) => a && typeof a === 'object' && ['agent-settings', 'adjust-surface', 'arrange-board', 'notebook-add', 'notebook-pipeline', 'notebook-steps', 'notebook-create', 'notebook-ask', 'notebook-rerun', 'notebook-layout', 'notebook-photo', 'notebook-template', 'notebook-correct', 'tool-refactor', 'skill-draft', 'skill-save', 'template-draft'].includes(String((a as { type?: unknown }).type)),
    );
    // The proposed actions are checked BEFORE the reply is posted: when every one
    // is refused and a recovery turn will run anyway, the reply (which described a
    // refused action) isn't posted and the retry starts at once.
    let vetted: { rejected: Array<{ agentId: string; reason: string }>; deferred: unknown[]; dedupedAccepted: InboxActionMeta[]; convergenceBlocked: Set<string> } | undefined;
    if (allowlist.length > 0 || planHasShowWidget || planHasDashboardEditor || planHasResolve || planHasSettings) {
      const { accepted, rejected, deferred } = parseProposedActions(parsed.actions, allowlist, candidates);
      const dedupedAccepted: InboxActionMeta[] = [];
      // Targets whose analyze→fix loop has exhausted its budget this turn. Each
      // triggers an escalation note instead of another fix, and suppresses the
      // recovery-refire so the thread halts on the operator rather than looping.
      const convergenceBlocked = new Set<string>();
      // Asked from another page ("fix this dashboard"), a Home change is the
      // wrong target unless they said Home / Today.
      const askedFrom = (() => { try { return (JSON.parse(message.contextJson ?? '{}') as { page?: { kind?: string; title?: string; path?: string } }).page; } catch { return undefined; } })();
      const saidHome = /\b(home|today)\b/i.test(latestUserRequest(ctx.inboxStore?.listResponses(messageId) ?? []) ?? '');
      for (const action of mergeListActions(accepted, (id) => ctx.agentStore.getAgent(id)?.inputs)) {
        if (action.agentId === 'adjust-surface' && askedFrom && askedFrom.kind !== 'home' && !saidHome) {
          rejected.push({
            agentId: 'adjust-surface',
            reason: `the operator is on ${askedFrom.title || askedFrom.path || 'another page'} (${askedFrom.kind}), not Home; "this" means that page. Change Home only when they say Home or Today`,
          });
          continue;
        }
        if (action.mode === 'show-widget' && !ctx.agentStore.getAgent(action.agentId)) {
          rejected.push({ agentId: action.agentId, reason: 'agent is not installed' });
          continue;
        }
        if (action.mode === 'show-widget' && showWidgetWouldDuplicate(ctx, messageId, action.agentId)) {
          rejected.push({
            agentId: action.agentId,
            reason: 'its latest output is already shown in this thread',
          });
          continue;
        }
        if (hasMatchingFailedAction(ctx, messageId, action)) {
          rejected.push({
            agentId: action.agentId,
            reason: 'same action already failed on this thread; revise the inputs or choose a different next step',
          });
          continue;
        }
        // Convergence guard: don't propose an (N+1)th fix for a target that has
        // already had MAX_FIX_ATTEMPTS_PER_TARGET fixes applied without success
        // — that's the non-converging analyze→fix loop. Escalate to the operator.
        const exhaustedTarget = fixLoopExhausted(ctx, messageId, action, message.agentId)
          ? fixTargetOf(action, message.agentId)
          : undefined;
        if (exhaustedTarget) {
          convergenceBlocked.add(exhaustedTarget);
          continue;
        }
        // A notebook step card acts on the step as it is now: pinned to it (STEP, WAS), never while one runs.
        if (action.agentId === 'notebook-step') {
          const { pinStepAction } = await import('../lib/notebook-step-queue.js');
          const pinned = pinStepAction(ctx, action);
          if (!pinned.action) { rejected.push({ agentId: action.agentId, reason: pinned.reason ?? 'not now' }); continue; }
          dedupedAccepted.push(pinned.action);
          continue;
        }
        dedupedAccepted.push(action);
      }
      vetted = { rejected, deferred, dedupedAccepted, convergenceBlocked };
    }
    if (vetted
      && vetted.convergenceBlocked.size === 0
      && vetted.rejected.length > 0
      && vetted.dedupedAccepted.length === 0
      && vetted.deferred.length === 0
      && !hasRecoveryRefireSinceLastUser(ctx, messageId)
      && countConsecutiveTriageTurns(ctx, messageId) < MAX_AUTO_TRIAGE_TURNS) {
      addSystemMessage(ctx, messageId, vetted.rejected.map((r) => `Refused action on \`${r.agentId}\`: ${r.reason}.`).join('\n'));
      addSystemMessage(ctx, messageId, TRIAGE_REJECTION_RECOVERY_NOTE);
      inBackground(ctx, 'runTriageAgent', runTriageAgent(ctx, messageId).catch(() => { /* swallow */ }));
      return;
    }

    const body = triageReplyBody(rec, parseTriageWidget(parsed.widget));
    const triageReply = ctx.inboxStore.addResponse(
      messageId,
      'triage',
      body,
      Object.keys(triageMeta).length > 0 ? JSON.stringify(triageMeta) : undefined,
    );
    // The canonical "triage finished" signal. Clients use this to
    // replace any in-progress typewriter bubble (PR 4) with the
    // persisted entry.
    publishInboxEvent(ctx, messageId, 'triage:complete', {
      responseId: triageReply.id,
      role: 'triage',
      body: rec,
      verifyHint,
      commitmentSummary,
      ...(open ? { open } : {}),
      createdAt: triageReply.createdAt,
    });

    if (vetted) {
      const { rejected, deferred, dedupedAccepted, convergenceBlocked } = vetted;
      const existing = countActionsSinceLastUser(ctx, messageId);
      const budget = Math.max(0, MAX_ACTIONS_PER_MESSAGE - existing);
      const toInsert = dedupedAccepted.slice(0, budget);
      const overflow = dedupedAccepted.length - toInsert.length;
      for (const action of toInsert) {
        const body = action.rationale
          ?? (action.mode === 'show-widget'
            ? `Show the latest output from \`${action.agentId}\`.`
            : action.mode === 'resolve'
              ? 'Resolve this thread — nothing left to run or diagnose.'
              : `Run agent \`${action.agentId}\`.`);
        // Stamp once (base version, preview, names) so an auto-run keeps it too.
        const stamped = withEditorBase(ctx, action, messageId);
        const actionResp = ctx.inboxStore.addResponse(messageId, 'action', body, JSON.stringify(stamped));
        publishInboxEvent(ctx, messageId, 'action:created', {
          responseId: actionResp.id,
          agentId: action.agentId,
          rationale: action.rationale,
          inputs: action.inputs,
          createdAt: actionResp.createdAt,
        });
        // resolve-thread closes the thread synchronously (no dispatch): mark the
        // action completed and set the thread status to `resolved`. `break` —
        // the thread is closed, so any remaining proposed actions this turn are
        // moot. `threadResolved` suppresses the awaiting_user update below.
        if (action.mode === 'resolve') {
          // Verify-on-resolve: don't take triage's word that a fix worked when
          // the thread actually mutated something (a `write` action completed)
          // AND triage flagged what to check (verifyHint). Move the thread to
          // `verifying` (the previously-dead status), check the focus agent's
          // latest run as evidence, and only resolve on a clean verdict. A
          // `not_ok` bounces back to awaiting_user so the loop isn't declared
          // done while still broken; `pending` (nothing to judge yet) resolves
          // optimistically with a note rather than stranding the thread.
          if (verifyHint && writeActionExecuted(ctx, messageId)) {
            const now = Date.now();
            const resolvedMeta: InboxActionMeta = {
              ...action, status: 'completed', startedAt: now, endedAt: now,
              resultSummary: action.rationale ? `Resolved: ${action.rationale}` : 'Resolved by triage.',
            };
            ctx.inboxStore.transitionActionStatus(actionResp.id, 'proposed', JSON.stringify(resolvedMeta));
            try { ctx.inboxStore.updateStatus(messageId, 'verifying'); } catch { /* ignore */ }
            publishInboxChanged(ctx, messageId, 'verifying');
            publishInboxEvent(ctx, messageId, 'state', { phase: 'verifying', since: now });
            const focusAgentId = resolveFocusAgentId(ctx, message.agentId, ctx.inboxStore.listResponses(messageId));
            const { verdict, evidence } = verifyResolveEvidence(ctx, focusAgentId, latestWriteActionAt(ctx, messageId));
            if (verdict === 'not_ok') {
              addSystemMessage(ctx, messageId, `Didn't resolve — couldn't verify the fix: ${evidence}. Leaving this with you.`, JSON.stringify({ kind: 'verify-failed' }));
              try { ctx.inboxStore.updateStatus(messageId, 'awaiting_user'); } catch { /* ignore */ }
            } else {
              addSystemMessage(ctx, messageId, verdict === 'ok' ? `Verified: ${evidence}.` : `Resolving — ${evidence}, so nothing to verify against yet.`, JSON.stringify({ kind: verdict === 'ok' ? 'verified' : 'verify-pending' }));
              try { ctx.inboxStore.updateStatus(messageId, 'resolved', { autoResolved: true }); } catch { /* ignore */ }
              threadResolved = true;
            }
            break;
          }
          const now = Date.now();
          const resolvedMeta: InboxActionMeta = {
            ...action,
            status: 'completed',
            resultSummary: action.rationale ? `Resolved: ${action.rationale}` : 'Resolved by triage.',
            startedAt: now,
            endedAt: now,
          };
          if (ctx.inboxStore.transitionActionStatus(actionResp.id, 'proposed', JSON.stringify(resolvedMeta))) {
            publishInboxEvent(ctx, messageId, 'action:status', {
              responseId: actionResp.id,
              status: 'completed',
              agentId: action.agentId,
              resultSummary: resolvedMeta.resultSummary,
              endedAt: now,
            });
          }
          try { ctx.inboxStore.updateStatus(messageId, 'resolved', { autoResolved: true }); } catch { /* ignore */ }
          threadResolved = true;
          break;
        }
        // show-widget resolves synchronously to the agent's latest completed
        // run (read-only, no dispatch) → proposed → completed/failed in one
        // step. No `running` phase (a zero-latency lookup), and NO refire (it's
        // a snapshot, not an outcome to summarize). The existing
        // buildInlineActionWidgets then renders the widget on the next fragment.
        if (action.mode === 'show-widget') {
          const resolved = resolveShowWidgetAction(ctx, action);
          const now = Date.now();
          const resolvedMeta: InboxActionMeta = {
            ...action,
            status: resolved.status,
            runId: resolved.runId,
            resultSummary: resolved.summary,
            refusalReason: resolved.refusalReason,
            startedAt: now,
            endedAt: now,
          };
          if (ctx.inboxStore.transitionActionStatus(actionResp.id, 'proposed', JSON.stringify(resolvedMeta))) {
            publishInboxEvent(ctx, messageId, 'action:status', {
              responseId: actionResp.id,
              status: resolved.status,
              agentId: action.agentId,
              runId: resolved.runId,
              resultSummary: resolved.summary,
              refusalReason: resolved.refusalReason,
              endedAt: now,
            });
          }
          continue;
        }
        // Past the resolve/show-widget branches: this is a dispatched or
        // route-handled action that will sit proposed or run — real pending
        // work, so a commitment chip on this turn is honest.
        pendingWorkInserted = true;
        // Auto-approve per the operator's trust policy (B2): global autonomy
        // mode + per-agent overrides, falling back to the compiled default set.
        // The proposed -> running transition is atomic via
        // transitionActionStatus, so a concurrent operator click on /run no-ops
        // idempotently. On completion runProposedAction publishes the terminal
        // action:status event and (when all actions resolve) fires the
        // follow-up triage turn.
        if (!isAutoApproved(ctx, action.agentId) || isTriagePaused(ctx, messageId)) waitsForRun = true;
        else {
          startedOnItsOwn = true;
          const startedAt = Date.now();
          const runningMeta: InboxActionMeta = { ...stamped, status: 'running', startedAt, approvedBy: 'policy' };
          const claimed = ctx.inboxStore.transitionActionStatus(
            actionResp.id,
            'proposed',
            JSON.stringify(runningMeta),
          );
          if (claimed) {
            publishInboxEvent(ctx, messageId, 'action:status', {
              responseId: actionResp.id,
              status: 'running',
              agentId: action.agentId,
              startedAt,
            });
            const claimedResponse = ctx.inboxStore.getResponse(actionResp.id) ?? actionResp;
            inBackground(ctx, 'runProposedAction', runProposedAction(ctx, messageId, claimedResponse, runningMeta).catch((err) => {
              process.stderr.write(`[inbox-triage] auto-approved action ${actionResp.id} crashed: ${(err as Error)?.message ?? err}\n`);
            }));
          }
        }
      }
      const notes: string[] = [];
      for (const r of rejected) {
        notes.push(`Refused action on \`${r.agentId}\`: ${r.reason}.`);
      }
      if (overflow > 0) {
        notes.push(`Skipped ${overflow} additional proposed action${overflow === 1 ? '' : 's'} — ${MAX_ACTIONS_PER_MESSAGE} actions already ran since your last message. Reply to continue and the next steps can be proposed.`);
      }
      if (deferred.length > 0) {
        notes.push(`Holding ${deferred.length} more side-effecting action${deferred.length === 1 ? '' : 's'} until the one above completes — I'll propose the next once it's done.`);
      }
      if (notes.length > 0) {
        const sysReply = ctx.inboxStore.addResponse(messageId, 'system', notes.join('\n'));
        publishInboxEvent(ctx, messageId, 'message:created', {
          responseId: sysReply.id, role: 'system', body: sysReply.body, createdAt: sysReply.createdAt,
        });
      }
      // Convergence escalation: a target's fix loop is exhausted. Post a clear
      // hand-off note per target and DO NOT recovery-refire — the whole point
      // is to stop the loop and put the ball in the operator's court.
      for (const target of convergenceBlocked) {
        const applied = countAppliedFixes(ctx, messageId, target);
        addSystemMessage(
          ctx,
          messageId,
          `I've applied ${applied} fixes to \`${target}\` without a successful run, so I'm stopping automatic fixes to avoid looping. ` +
          `Reply with what to try next and I'll keep going, or review \`${target}\` directly (its /agents page shows the latest runs).`,
        );
      }
      if (convergenceBlocked.size === 0
        && rejected.length > 0
        && toInsert.length === 0
        && !hasRecoveryRefireSinceLastUser(ctx, messageId)
        && countConsecutiveTriageTurns(ctx, messageId) < MAX_AUTO_TRIAGE_TURNS) {
        addSystemMessage(ctx, messageId, TRIAGE_REJECTION_RECOVERY_NOTE);
        inBackground(ctx, 'runTriageAgent', runTriageAgent(ctx, messageId).catch(() => { /* swallow */ }));
      }
    }

    // Commitment-chip honesty guard (the enforcement the reply-write comment
    // promised): if triage claimed a commitment but no runnable work landed
    // this turn, strip it from the stored reply so a prose-only promise can't
    // masquerade as pending work. A resolve turn also carries no pending work,
    // but the thread is closing so the chip is moot either way.
    if (commitmentSummary && !pendingWorkInserted) {
      const { commitmentSummary: _dropped, ...keptMeta } = triageMeta;
      ctx.inboxStore.updateResponse(triageReply.id, {
        metaJson: Object.keys(keptMeta).length > 0 ? JSON.stringify(keptMeta) : null,
      });
    }
    // Nothing started on its own and the work waits for the operator's Run: the chip says it's waiting, not under way.
    else if (commitmentSummary && waitsForRun && !startedOnItsOwn) {
      ctx.inboxStore.updateResponse(triageReply.id, { metaJson: JSON.stringify({ ...triageMeta, commitmentSummary: waitingChip(commitmentSummary) }) });
    }

    // A resolve-thread action already set the thread to `resolved`; don't stomp
    // it back to awaiting_user.
    // Waiting on you only when the turn asks something; a reply that just reports back is answered.
    const settled = threadResolved ? 'resolved' : waitingStatus(ctx.inboxStore, messageId);
    if (!threadResolved) {
      try {
        ctx.inboxStore.updateStatus(messageId, settled, { recommendation: rec, triageRunId: runId });
      } catch { /* ignore */ }
    }
    // One coarse global push at the turn's terminal settle so the live
    // badge/list reflect the final state (the inner verify/resolve branches
    // already left the status set; this just broadcasts it once).
    publishInboxChanged(ctx, messageId, settled);
    // A turn completed cleanly — the thread isn't in a crash loop, so refund
    // the auto-retry budget for any future transient failure.
    resetTriageCrashRetries(ctx, messageId);
    publishInboxEvent(ctx, messageId, 'state', { phase: 'done', since: Date.now() });
  } catch (err) {
    // Operator-cancelled exceptions look like crashes here (the
    // abort signal surfaces as a thrown error inside the executor).
    // Skip the "Triage agent crashed" system note — the cancel route
    // already posted "Triage stopped by operator." and the state:done
    // event below still fires so the modal clears its pending UI.
    if (!abortController.signal.aborted) {
      const msg = err instanceof Error ? err.message : String(err);
      process.stderr.write(`[inbox-triage] run failed: ${msg}\n${(err as Error)?.stack ?? ''}\n`);
      // A triage crash is almost always a transient infra failure (provider
      // hiccup, worker dispatch race, network). Don't strand the thread on the
      // first blip: auto-retry a bounded number of times with a short backoff,
      // and only post a terminal "crashed" note once the budget is spent. The
      // thread is left `awaiting_user` either way so it stays actionable (the
      // operator can reply or hit "ask triage" even if the retry never lands).
      const retries = triageCrashRetries(ctx);
      const used = retries.get(messageId) ?? 0;
      const { willRetry, noteBody } = planTriageCrashRecovery(used, msg);
      try {
        const sysReply = ctx.inboxStore.addResponse(messageId, 'system', noteBody);
        publishInboxEvent(ctx, messageId, 'message:created', {
          responseId: sysReply.id, role: 'system', body: sysReply.body, createdAt: sysReply.createdAt,
        });
      } catch { /* ignore */ }
      try {
        ctx.inboxStore.updateStatus(messageId, 'awaiting_user');
        publishInboxChanged(ctx, messageId, 'awaiting_user');
      } catch { /* ignore */ }
      if (willRetry) {
        retries.set(messageId, used + 1);
        // Fire AFTER this run's `finally` clears the abort-controller guard
        // (the delay comfortably outlasts the synchronous teardown), so the
        // retry isn't deferred as a concurrent run.
        setTimeout(() => {
          inBackground(ctx, 'runTriageAgent', runTriageAgent(ctx, messageId).catch(() => { /* swallow — terminal note posts on final failure */ }));
        }, TRIAGE_CRASH_RETRY_DELAY_MS);
      } else {
        retries.delete(messageId);
      }
    }
    publishInboxEvent(ctx, messageId, 'state', { phase: 'done', since: Date.now() });
  } finally {
    // Clear the abort-controller registry entries for this run.
    // Cancel-route already deletes activeRuns when it fires; this
    // covers the normal-completion path. Use ?-checks because a
    // re-entry would have already replaced the entry with a fresh
    // controller pointing at a newer runId.
    ctx.activeRuns.delete(runId);
    const existing = ctx.inboxTriageAbortControllers.get(messageId);
    if (existing && existing.runId === runId) {
      ctx.inboxTriageAbortControllers.delete(messageId);
    }
    // Drain a pending re-fire (queued while this run was holding the
    // guard). Use setImmediate so the new run starts AFTER the
    // current frame's state mutations settle and any SSE listeners
    // see this run's `state:done` before the next one's
    // `triage:started`. The cancel-aborted path skips the drain —
    // operator-cancelled means "stop responding," not "queue up the
    // next turn."
    if (!abortController.signal.aborted && ctx.inboxTriagePendingRefires.delete(messageId)) {
      setImmediate(() => {
        runTriageAgent(ctx, messageId).catch(() => { /* swallow */ });
      });
    }
  }
}

/** What a run's model steps ran into, attempt by attempt (empty when none was kept). */
function runProviderFailures(ctx: ReturnType<typeof getContext>, runId: string): ProviderFailure[] {
  try {
    return ctx.runStore.listNodeExecutions(runId).flatMap((n) => {
      try { return n.providerFailures ? (JSON.parse(n.providerFailures) as ProviderFailure[]) : []; } catch { return []; }
    });
  } catch { return []; }
}
