/**
 * Notebooks (goal surfaces G1): GET /notebooks, POST /notebooks (start one),
 * GET /notebooks/:id (its page), and the forms on it: add / remove an entry,
 * tick a criterion, edit, decide, stop / reopen. Every form redirects back
 * with a flash.
 */
import { ANSWER_POSTER_ID } from '../views/notebook-tldr.js';
import { asksForPoster, clearPosterState, posterInputs, posterState, startAnswerPoster } from '../lib/notebook-poster.js';
import { answerAgentFunction } from '../lib/a2ui-agent-functions.js';
import { inBackground } from '../lib/background.js';
import { briefChartPictures } from '../lib/brief-charts.js';
import { ATTACH_FILE_TYPES, chosenPhotoId, attachFileWords, attachTypeOfMime } from '@some-useful-agents/core';
import { docxText } from '../lib/docx-text.js';
import { takeAttachments } from '../lib/conversation-attach.js';
import { renderTalkingPointsEdit } from '../views/notebook-talking-points.js';
import { readEdit, proposedNotebook, describeSetupChange, setupOf, notebookToMarkdown, startEditTalk, startEditEnhance, startEditPick, proposeLook, proposeFromMarkdown, saveEdit, discardEdit } from '../lib/notebook-edit.js';
import { createHash } from 'node:crypto';
import express, { Router, type Request, type Response } from 'express';
import { renderNotFoundPage } from '../views/not-found.js';
import { notebookMadeBy, type NotebookMadeBy } from '../lib/notebook-made-by.js';
import { whatsNew } from '../lib/notebook-whats-new.js';
import { briefTheme } from '../lib/brief-theme.js';
import { renderNotebookWorkflow } from '../views/notebook-workflow.js';
import { renderNotebookOptionPage } from '../views/notebook-option.js';
import { navOrder, notebookOptionData, optionNeighbours, optionPage } from '../lib/notebook-option.js';
import { notebookWidgetData, notebookWidgetMessages } from '../lib/notebook-widgets.js';
import { render } from '../views/html.js';
import { renderNotebookNew, renderDraftReview, renderSuggestionPills, renderNotebookLike, type NotebookLike } from '../views/notebook-new.js';
import { renderTemplateSave, renderTemplatePreview, templateEditsFrom, type TemplatePreview } from '../views/notebook-template.js';
import { templateOfNotebook, draftTemplate } from '../lib/notebook-template-action.js';
import { conversationWorking } from '../lib/conversation-working.js';
import { renderSurfaceHost } from '../lib/a2ui-surface.js';
import { notebookSuggestions } from '../lib/notebook-suggestions.js';
import { startConflictCheck } from '../lib/notebook-reconcile.js';
import { CHECKING_WHO } from '../views/notebooks.js';
import { startNotebookDraft, readDraft, searchAgents, listDrafts, discardDraft, saveDraftEdits, draftSteps, stepsFromForm, meetingFromForm, briefOnFromDraft, DRAFT_TEXT_MAX, partsFromForm } from '../lib/notebook-draft.js';
import {
  givenMissing, NOTEBOOK_GIVEN_MAX, NotebookStore, SurfaceStore, notebookLineage, notebookCsv, shortName, compileSurface, notebookEntryItems, notebookViewData, notebookPhotoPath, validateScheduleInterval, markdownToText,
  type Notebook,
  type NotebookEntry,
  type NotebookEntryKind,
} from '@some-useful-agents/core';
import { cleanBriefing, cleanTag, cleanTldrSpec, htmlToPdf, htmlToPng, TLDR_SIZES, loadBrandTheme, notebookTags, similarNotebooks, subjectOut, TEMPLATE_SUBJECT, tldrPreferenceWords } from '@some-useful-agents/core';
import { getContext } from '../context.js';
import { experimentDataFor } from '../lib/experiment-notebook.js';
import { rerunNotebook, createNotebookFrom } from '../lib/notebook-create.js';
import { confirmDoneStepsAndSay, fitStepAgents, focusStepOnTop, givenNotUsed, givenUpdateSteps, hasOpenSteps, readPageToo, replaceTalkingPoint, rewriteAfterDecide, startNotebookStep, stopNotebookStep, updateWithGiven } from '../lib/notebook-steps.js';
import { actOnStep, reconcileStepCards, stepsKey } from '../lib/notebook-step-queue.js';
import { correctedRead, givenReadingReason, givenReadStates, startGivenRead } from '../lib/notebook-given-read.js';
import { pdfText, PDF_MAX_BYTES } from '../lib/pdf-text.js';
import { notebookLive, notebookLiveKey } from '../lib/notebook-live.js';
import { parseFlash as parseQueryFlash } from './inbox-shared.js';
import { renderNotebookPage, renderNotebookEdit, renderNotebooksList, formatFieldValue, type PipelineStage } from '../views/notebooks.js';
import { renderNotebookBrief, type BriefPicture } from '../views/notebook-brief.js';
import { briefIsPage, renderPageBrief } from '../views/notebook-page-brief.js';
import { chosenPhotoPath, chosenTldrPhoto, renderNotebookTldr, showsTldrCard, tldrData, tldrIllustrationsOf, type TldrData } from '../views/notebook-tldr.js';
import { renderTldrRedraw } from '../views/notebook-tldr-redraw.js';
import { startTldrRedraw, tldrRedrawState, clearTldrRedraw, tldrPreferenceFor } from '../lib/notebook-tldr-redraw.js';
import { localBack } from '../lib/local-back.js';
import { notebookCard, notebookCover, notebookCoverSrc, notebookLead } from '../lib/notebook-card.js';
import { startNotebookPipeline, pipelineRunning, startNotebookSetup, setupRunning, unfiledRuns, addingRun, addRunToNotebook, skipUnfiledRuns } from '../lib/notebook-pipeline.js';
import { keepPhotos, startListingPhotos } from '../lib/notebook-photos.js';
import { optionIllustration, illustrationKind } from '../lib/notebook-illustrations.js';
import { notebookThread, setThreadOptionFocus, optionNavIntent } from '../lib/notebook-chat.js';
import { startAskedNotebook } from '../lib/notebook-request.js';
import { startNotebookPictures, picturesRunning } from '../lib/notebook-pictures.js';
import { startNotebookFacets } from '../lib/notebook-facets.js';
import { startNotebookTags, tagCounts } from '../lib/notebook-tags.js';
import { publishInboxEvent, publishInboxChanged, isAjax } from './inbox-shared.js';
import { runTriageAgent, notebookSetupSource, startNotebookFrom } from './inbox-engine.js';
import { renderNotebookMain, nextStep } from '../views/notebooks.js';
import { renderNotebookImport, renderImportPlan } from '../views/notebook-import.js';
import { checkUploadedNotebookFile, importCheckedNotebookFile, bundleStores, notebookFileName } from '../lib/notebook-file.js';
import { exportNotebookBundle, packNotebookBundle, NotebookFileError } from '@some-useful-agents/core';

/** The most a notebook file upload may be (the largest seen is about 11 MB). */
const NOTEBOOK_FILE_UPLOAD_MAX = 150 * 1024 * 1024;

export const notebooksRouter: Router = Router();

const store = (req: Request) => NotebookStore.fromHandle(getContext(req.app.locals).runStore.databaseHandle());
const lines = (v: unknown): string[] => (typeof v === 'string' ? v.split(/\r?\n/) : []);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
/** A page's message: ?ok= / ?error= / ?info=, or the ?flash= notebook actions come back with (said as it is). */
function parseFlash(req: Request): { kind: 'ok' | 'error' | 'info'; message: string } | undefined {
  return parseQueryFlash(req) ?? (typeof req.query.flash === 'string' && req.query.flash ? { kind: 'info', message: req.query.flash } : undefined);
}


/** A local URL with a flash added to its query (it may already have one). */
const withFlash = (to: string, flash: string) => `${to}${to.includes('?') ? '&' : '?'}flash=${encodeURIComponent(flash)}`;
const back = (id: string, flash: string, hash = '') => `/notebooks/${encodeURIComponent(id)}?flash=${encodeURIComponent(flash)}${hash}`;
/** Back to the notebook (at the option's card), or to the option's own page when its form says `back=option`. */
const backFrom = (req: Request, id: string, entryId: string, flash: string) => (req.body?.back === 'option'
  ? `/notebooks/${encodeURIComponent(id)}/entries/${encodeURIComponent(entryId)}?flash=${encodeURIComponent(flash)}`
  : back(id, flash, `#entry-${entryId}`));

const LIST_PAGE = 12;

/** The store, plus recent runs of an agent, for the widgets' timeline. */
function widgetHistory(ctx: ReturnType<typeof getContext>, s: NotebookStore): NotebookStore & { recentRuns(agentId: string): Array<{ id: string; status: string; startedAt: string; error?: string }> } {
  return Object.assign(Object.create(s) as NotebookStore, {
    // A run another agent started belongs to its parent's search, not the notebook's.
    recentRuns: (agentId: string) => ctx.runStore.listRuns({ agentName: agentId, limit: 10 })
      .filter((r) => !r.parentRunId)
      .map((r) => ({ id: r.id, status: r.status, startedAt: r.startedAt, ...(r.error ? { error: r.error } : {}) })),
    experiment: (experimentId: string) => experimentDataFor(ctx, experimentId),
  });
}

// Answers is what the notebooks are called (ADR-0049 keeps the /notebooks URLs): /answers and anything under it go there, the query kept.
notebooksRouter.get(/^\/answers(\/.*)?$/, (req: Request, res: Response) => {
  const rest = req.path.slice('/answers'.length);
  const q = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
  res.redirect(301, `/notebooks${rest}${q}`);
});

notebooksRouter.get('/notebooks', (req: Request, res: Response) => {
  // The old "+ New notebook" form opened with ?new=1; it's a page now.
  if (req.query.new === '1') { res.redirect(302, `/notebooks/new${req.query.flash ? `?flash=${encodeURIComponent(str(req.query.flash))}` : ''}`); return; }
  const s = store(req);
  const q = str(req.query.q).trim().slice(0, 100);
  const status = (['active', 'decided', 'stopped', 'all', 'starred', 'archived'] as const).find((v) => v === req.query.status) ?? 'active';
  const sort = (['updated', 'created', 'title'] as const).find((v) => v === req.query.sort) ?? 'updated';
  // Archived notebooks show only under Archived; All means everything not archived.
  const all = s.list();
  const archived = s.list({ archived: 'only' });
  const counts = { active: 0, decided: 0, stopped: 0, all: all.length, starred: 0, archived: archived.length };
  for (const nb of all) { counts[nb.status]++; if (nb.starredAt) counts.starred++; }
  const needle = q.toLowerCase();
  const tag = cleanTag(str(req.query.tag));
  const onTab = (status === 'archived' ? archived : all)
    .filter((nb) => status === 'all' || status === 'archived' || (status === 'starred' ? !!nb.starredAt : nb.status === status));
  // The tab's tags, most used first; the one filtered by stays listed even when nothing has it now.
  const tags = tagCounts(onTab);
  if (tag && !tags.some((t) => t.tag === tag)) tags.unshift({ tag, count: 0 });
  const found = (nb: Notebook) => (!tag || notebookTags(nb).includes(tag))
    && (!needle || [nb.title, nb.statement, nb.decision ?? '', ...nb.params, ...notebookTags(nb), nb.tags?.subject ?? ''].some((t) => t.toLowerCase().includes(needle)));
  const matches = onTab.filter(found)
    // Starred ones first, whatever the sort.
    .sort((a, b) => Number(!!b.starredAt) - Number(!!a.starredAt)
      || (sort === 'title' ? a.title.localeCompare(b.title) : sort === 'created' ? b.createdAt.localeCompare(a.createdAt) : b.updatedAt.localeCompare(a.updatedAt)));
  // Nothing here for a search or tag: where it does match (All, Archived), so it isn't a dead end.
  const elsewhere = matches.length || !(needle || tag) ? [] : ([['all', all], ['archived', archived]] as const)
    .filter(([st]) => st !== status)
    .map(([st, list]) => ({ status: st, count: list.filter(found).length }))
    .filter((e) => e.count > 0);
  const pages = Math.max(1, Math.ceil(matches.length / LIST_PAGE));
  const page = Math.min(pages, Math.max(1, Number(req.query.page) || 1));
  const shown = matches.slice((page - 1) * LIST_PAGE, page * LIST_PAGE);
  // Options with no picture get one in the background (once each), so covers fill in.
  const ctx = getContext(req.app.locals);
  for (const nb of shown.filter((n) => n.status === 'active' && n.fields.length).slice(0, 4)) {
    try { startNotebookPictures(ctx, nb.id); } catch { /* covers are a nicety */ }
  }
  // Notebooks with no tags yet (or changed since) get them in the background.
  try { startNotebookTags(ctx); } catch { /* tags are a nicety */ }
  const notebooks = shown.map((nb) => notebookCard(s, nb));
  res.type('html').send(renderNotebooksList({
    notebooks, openNew: req.query.new === '1', flash: parseFlash(req),
    query: { q, status, sort, page, pages, total: matches.length, perPage: LIST_PAGE, ...(tag ? { tag } : {}) }, counts, tags, elsewhere,
    drafts: listDrafts(ctx),
    // Nothing to show (and no search): ways to start, with your templates.
    ...(matches.length || q || tag ? {} : { templates: s.listTemplates() }),
  }));
});

/** A form value repeated once a row, empty ones kept, so the rows' fields stay lined up. */
const rows = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? x : '')) : typeof v === 'string' ? [v] : []);

/** A form value that may repeat (chips) or be one newline-separated text. */
const many = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : lines(v)).map((x) => x.trim()).filter(Boolean);

/** A title from what was said, when none was given ("Skip the draft"). */
const titleFrom = (text: string): string => {
  const first = text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s/)[0] ?? '';
  return first.length <= 60 ? first.replace(/[.!?]$/, '') : `${first.slice(0, 57).replace(/\s+\S*$/, '')}…`;
};

/**
 * The notebook you have that a sentence on New notebook could be: the closest
 * one (core similarNotebooks; archived too). A same-kind one counts only when
 * it can be copied for someone else (it names who it's about) and no template
 * was saved from it (the templates listed on the page are the way then).
 */
function notebookLikeFor(ctx: ReturnType<typeof getContext>, s: NotebookStore, text: string): NotebookLike | undefined {
  try {
    for (const { notebook: nb, match } of similarNotebooks(text, s.list({ archived: 'include' }))) {
      const canCopy = match === 'same-kind' && !('error' in notebookSetupSource(ctx, { kind: 'action', status: 'proposed', agentId: 'notebook-create', inputs: { LIKE: nb.id } })) && !templateOfNotebook(ctx, nb);
      if (match === 'same-kind' && !canCopy) continue;
      return { id: nb.id, title: nb.title, match, status: nb.status, archived: !!nb.archivedAt, updatedAt: nb.updatedAt, ...(nb.tags?.subject ? { subject: nb.tags.subject } : {}), canCopy };
    }
  } catch { /* a hint only */ }
  return undefined;
}

/** New notebook → "Set it up like that": a new notebook with this one's setup, for who or what you said. */
notebooksRouter.post('/notebooks/:id/like', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const ctx = getContext(req.app.locals);
  const subject = str(req.body?.subject).replace(/\s+/g, ' ').trim().slice(0, 80);
  const fail = (msg: string) => res.redirect(303, `/notebooks/new?flash=${encodeURIComponent(msg)}`);
  if (!subject) { fail('Say who or what the new notebook is about.'); return; }
  const from = notebookSetupSource(ctx, { kind: 'action', status: 'proposed', agentId: 'notebook-create', inputs: { LIKE: id } });
  if ('error' in from) { fail(from.error); return; }
  // Its title with the name swapped; a title that doesn't name them gets the new name after it.
  const example = from.setup.subject?.example ?? '';
  const swapped = subjectOut(from.like!.title, example);
  const made = startNotebookFrom(ctx, { LIKE: id, SUBJECT: subject, TITLE: swapped.includes(TEMPLATE_SUBJECT) ? swapped : `${from.like!.title}: ${TEMPLATE_SUBJECT}` });
  if ('error' in made) { fail(made.error); return; }
  res.redirect(303, back(made.notebook.id, `Set up like ${from.like!.title}, for ${subject}. It starts empty; that one is as it was.`));
});

// New notebook (views/notebook-new.ts): say it, sua drafts it, you check it.
// A notebook file from another sua (docs/notebooks.md "Send a copy to another machine"):
// choose it, see what importing will do here, then Import.
notebooksRouter.get('/notebooks/import', (req: Request, res: Response) => {
  const flash = typeof req.query.error === 'string' ? { kind: 'error' as const, message: req.query.error } : undefined;
  res.type('html').send(renderNotebookImport({ flash }));
});

notebooksRouter.post('/notebooks/import/check', express.raw({ type: () => true, limit: NOTEBOOK_FILE_UPLOAD_MAX }), async (req: Request, res: Response) => {
  const body: unknown = req.body;
  if (!Buffer.isBuffer(body) || body.length === 0) { res.status(400).json({ ok: false, error: 'Choose a notebook file (.suanb).' }); return; }
  try {
    const { key, plan } = await checkUploadedNotebookFile(getContext(req.app.locals), body);
    res.json({ ok: true, key, html: render(renderImportPlan(plan, key)) });
  } catch (err) {
    res.status(err instanceof NotebookFileError ? 422 : 500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

notebooksRouter.post('/notebooks/import/:key', async (req: Request, res: Response) => {
  try {
    const done = await importCheckedNotebookFile(getContext(req.app.locals), String(req.params.key));
    if (!done) { res.redirect(303, `/notebooks/import?error=${encodeURIComponent('That file was checked too long ago. Choose it again.')}`); return; }
    res.redirect(303, `/notebooks/${encodeURIComponent(done.notebookId)}?flash=${encodeURIComponent(`Imported "${done.plan.title}". Its schedule is off here; a note on it says where it came from.`)}`);
  } catch (err) {
    res.redirect(303, `/notebooks/import?error=${encodeURIComponent(err instanceof Error ? err.message : String(err))}`);
  }
});

// Download / share → Notebook file: a copy to import into another sua.
notebooksRouter.get('/notebooks/:id/export.suanb', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const bundle = exportNotebookBundle(bundleStores(ctx), String(req.params.id));
  if (!bundle) { res.status(404).type('text/plain').send('No such notebook.'); return; }
  const file = packNotebookBundle(bundle);
  res.set({ 'Content-Type': 'application/gzip', 'Content-Length': String(file.length), 'Cache-Control': 'private, no-store', 'Content-Disposition': attachment(notebookFileName(bundle.meta.title)) }).send(file);
});

notebooksRouter.get('/notebooks/new', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const sug = notebookSuggestions(ctx);
  // ?draft=<id>: back to a draft you left (its sentence, and the draft as you last changed it).
  const draftId = str(req.query.draft);
  const d = draftId ? readDraft(ctx, draftId) : undefined;
  const others = listDrafts(ctx).filter((x) => x.id !== draftId);
  const text = d?.text ?? str(req.query.text).slice(0, DRAFT_TEXT_MAX);
  const like = text.trim() ? notebookLikeFor(ctx, store(req), text) : undefined;
  res.type('html').send(renderNotebookNew({
    text, ...(like ? { like } : {}), suggestions: sug.items, refreshing: sug.refreshing,
    flash: parseFlash(req) ?? (draftId && !d ? { kind: 'info', message: 'That draft is gone (started, discarded or expired).' } : undefined),
    ...(d ? { draft: { id: draftId, state: d, agents: searchAgents(ctx) } } : {}),
    others,
    templates: store(req).listTemplates(),
    archivedTemplates: store(req).listTemplates(50, { archived: 'only' }),
  }));
});

/** Keep your changes to a draft as you make them (notebook-new.js.ts posts its form here). */
notebooksRouter.post('/notebooks/draft/:id/edits', (req: Request, res: Response) => {
  const ok = saveDraftEdits(getContext(req.app.locals), String(req.params.id), (req.body ?? {}) as Record<string, unknown>);
  res.status(ok ? 204 : 404).end();
});

notebooksRouter.post('/notebooks/draft/:id/discard', (req: Request, res: Response) => {
  discardDraft(getContext(req.app.locals), String(req.params.id));
  if (isAjax(req)) { res.status(204).end(); return; }
  res.redirect(303, str(req.body?.back) === 'list' ? '/notebooks' : '/notebooks/new');
});

/** The pills, redrawn when a refresh finishes (notebook-new.js.ts). */
notebooksRouter.get('/notebooks/suggestions', (req: Request, res: Response) => {
  const sug = notebookSuggestions(getContext(req.app.locals));
  res.json({ refreshing: sug.refreshing, html: render(renderSuggestionPills(sug.items, sug.refreshing)) });
});

notebooksRouter.post('/notebooks/draft', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const from = str(req.body?.from) ? readDraft(ctx, str(req.body?.from)) : undefined;
  const out = startNotebookDraft(ctx, str(req.body?.text), from?.status === 'ready' ? { id: str(req.body?.from), draft: from.draft, change: str(req.body?.change) } : undefined);
  if (typeof out !== 'string') { res.status(400).json({ error: out.error }); return; }
  // Drafting the sentence again: the draft you were on is replaced.
  const replaced = str(req.body?.replace);
  if (replaced && replaced !== out) discardDraft(ctx, replaced);
  // A notebook you have that this could be, said above the draft. A change to the draft you're on: the hint stays as it was.
  const change = !!str(req.body?.change).trim();
  res.status(202).json({ id: out, ...(change ? {} : { like: render(renderNotebookLike(notebookLikeFor(ctx, store(req), str(req.body?.text)))) }) });
});

notebooksRouter.get('/notebooks/draft/:id', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const d = readDraft(ctx, String(req.params.id));
  if (!d) { res.status(404).json({ status: 'gone', error: 'That draft has expired. Draft it again.' }); return; }
  if (d.status === 'working') { res.json({ status: 'working' }); return; }
  if (d.status === 'failed') { res.json({ status: 'failed', error: d.error }); return; }
  res.json({ status: 'ready', html: render(renderDraftReview(String(req.params.id), d.draft, searchAgents(ctx), d.error)) });
});

notebooksRouter.post('/notebooks', (req: Request, res: Response) => {
  try {
    const statement = str(req.body?.statement);
    const ctx = getContext(req.app.locals);
    const known = new Set(searchAgents(ctx).map((a) => a.id));
    let cadence = str(req.body?.cadence).trim();
    if (cadence) { try { validateScheduleInterval(cadence, {}); } catch { cadence = ''; } }
    // The steps sua will take, as you left them on the draft; and from a draft,
    // what to note, the stages and the checks (so setup is skipped).
    const { steps } = draftSteps(stepsFromForm(req.body ?? {}), known);
    const fields = many(req.body?.field).map((f) => { try { return JSON.parse(f) as unknown; } catch { return undefined; } }).filter(Boolean);
    // From a draft: what you asked in your own words (its links with it), and what the draft said it needs from you,
    // with anything you pasted for it on the draft page.
    const from = str(req.body?.draft) ? readDraft(ctx, str(req.body?.draft)) : undefined;
    const needs = from?.status === 'ready' ? (from.draft.needs ?? []).map((n) => ({ ...n, text: str((req.body as Record<string, unknown> | undefined)?.[`need_${n.key}`]) })) : [];
    // Something you added on the draft page without being asked: kept as given, wanted not needed.
    const added = str(req.body?.add_text).trim();
    const given = [...needs, ...(added.length >= 20 ? [{ label: str(req.body?.add_label).trim() || 'What you added', text: added, optional: true }] : [])];
    const nb = createNotebookFrom(ctx, {
      title: str(req.body?.title).trim() || titleFrom(statement),
      statement,
      params: many(req.body?.params),
      criteria: many(req.body?.criteria),
      pipeline: many(req.body?.pipeline).filter((id) => known.has(id)),
      cadence,
      ...(from?.text ? { asked: from.text } : {}),
      // A briefing on one named thing: who or what, and its own site when you gave a link in the ask.
      ...(() => { const on = from?.status === 'ready' ? briefOnFromDraft(from.text, from.draft) : undefined; return on ? { briefOn: on } : {}; })(),
      ...(given.length ? { given } : {}),
      // The question's parts (ADR-0106), as you left them on the draft (a part you didn't change keeps where to look).
      ...(() => { const parts = partsFromForm(req.body ?? {}, from?.status === 'ready' ? from.draft.parts : undefined); return parts.length ? { parts } : {}; })(),
      ...(steps ? { steps } : {}),
      ...(() => { const m = meetingFromForm(req.body ?? {}); return m ? { meeting: m } : {}; })(),
      ...(fields.length ? {
        fields,
        stages: many(req.body?.stages).flatMap((x) => x.split(/\s*(?:→|->|,)\s*/)).filter(Boolean),
        checks: many(req.body?.checks),
      } : {}),
    });
    // What you pasted on the draft page is read into the short form its steps use.
    const reading = (nb.given ?? []).filter((g) => g.state === 'given' && !g.read && startGivenRead(ctx, nb.id, g.key)).map((g) => g.label);
    // Started from a draft: it's done with.
    if (str(req.body?.draft)) discardDraft(ctx, str(req.body?.draft));
    res.redirect(303, back(nb.id, reading.length
      ? `Notebook started. sua is reading ${reading.join(' and ')} first, about a minute. This page shows what it read when that's done; nothing searches before then.`
      : 'Notebook started. sua is setting up what to track for it; tell it what you know.'));
  } catch (err) {
    res.redirect(303, `/notebooks/new?flash=${encodeURIComponent(err instanceof Error ? err.message : String(err))}`);
  }
});

/** How this notebook was made: its runs, the runs they started, and what each left. */
notebooksRouter.get('/notebooks/:id/workflow', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const s = store(req);
  const nb = s.get(String(req.params.id));
  if (!nb) { res.status(404).type('html').send(renderNotFoundPage({ path: req.originalUrl, message: 'No such notebook.' })); return; }
  const lineage = notebookLineage(s, ctx.runStore, nb.id);
  // ?step=<id>: that step's latest pass (a step card's How →).
  const step = str(req.query.step);
  const pass = str(req.query.pass) || (step ? notebookMadeBy(nb, lineage).stepPass[step] : undefined);
  res.type('html').send(renderNotebookWorkflow({ nb, lineage, ...(pass ? { pass } : {}) }));
});

notebooksRouter.get('/notebooks/:id', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const s = store(req);
  const found = s.get(String(req.params.id));
  if (!found) { res.status(404).redirect(303, `/notebooks?flash=${encodeURIComponent('No such notebook.')}`); return; }
  // Done-whens the notebook's own work now meets tick themselves (enough options, a decision…).
  const nb = s.autoMeetCriteria(found.id).nb;
  // The conversation's step cards match the steps as they are (one queue: ADR-0055).
  reconcileStepCards(ctx, nb.id);
  // A notebook with options but no fields (kept before fields existed, or
  // filled by talking): set it up once, in the background; the page redraws.
  if (s.needsSetup(nb.id)) startNotebookSetup(ctx, nb.id);
  // Facts that contradict an option's own text (mixed up by a model) are repaired from the text.
  s.reconcileOptionFacts(nb.id);
  // Options with a listing link get its photo; ones with no picture yet get a
  // representative one or a drawing (each tried once).
  if (nb.fields.length) {
    try { startListingPhotos(ctx, s, nb.id); } catch { /* a nicety */ }
    startNotebookPictures(ctx, nb.id);
    // Long facts get short labels for the shortlist's filter chips.
    try { startNotebookFacets(ctx, nb.id); } catch { /* a nicety */ }
  }
  const entries = s.entries(nb.id);
  const surface = SurfaceStore.fromHandle(ctx.runStore.databaseHandle()).current(`notebook:${nb.id}`);
  const compiled = compileSurface(surface.doc, notebookEntryItems(nb, entries));
  // Each pipeline agent's last run, for the diagram.
  const running = pipelineRunning(ctx, nb.id);
  const stages: PipelineStage[] = nb.pipeline.map((agentId, i) => {
    if (running && running.step === i + 1) return { agentId, status: 'running', note: 'running now' };
    const last = ctx.runStore.listRuns({ agentName: agentId, limit: 1 })[0];
    if (!last) return { agentId, status: 'never', note: ctx.agentStore.getAgent(agentId) ? 'not run yet' : 'not installed' };
    return { agentId, status: last.status === 'failed' ? 'failed' : 'ok', note: last.status === 'failed' ? 'failed' : last.status === 'completed' ? 'ran' : last.status };
  });
  // sua's latest word in the notebook's conversation, so the page shows it remembers.
  const last = nb.conversationId ? ctx.inboxStore?.listResponses(nb.conversationId).filter((r) => r.role === 'triage').pop() : undefined;
  const lastWord = last ? { text: markdownToText(last.body.replace(/<plan>[\s\S]*?<\/plan>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 240) + (last.body.length > 240 ? '…' : ''), at: last.createdAt } : undefined;
  // The same picture as the notebook's card: the lead option's, else the cover.
  const coverPhoto = notebookCoverSrc(s, nb, notebookLead(nb, entries));
  // What sua is doing for this notebook in the background (shown as working in the header).
  const unfiled = unfiledRuns(ctx, nb).map((r) => ({ ...r, adding: addingRun(ctx, r.id) }));
  const busy = [
    // What you gave it being read: its steps wait on that, so it shows as work (and Start stays away).
    ...Object.entries(givenReadStates(ctx, nb)).filter(([, st]) => st === 'working').map(([key]) => `Reading ${nb.given?.find((g) => g.key === key)?.label ?? 'what you gave it'}`),
    ...(picturesRunning(ctx, nb.id) ? ['Finding photos'] : []),
    ...(ctx.notebookListingPhotos?.has(nb.id) ? ['Getting listing photos'] : []),
    ...(ctx.notebookFacets?.has(nb.id) ? ['Labelling facts for filters'] : []),
    ...(unfiled.some((r) => r.adding) ? ['Adding a run'] : []),
    ...([...(ctx.notebookConflictChecks ?? [])].some((k) => k.startsWith(`${nb.id}|`)) ? [CHECKING_WHO] : []),
  ];
  // What's live: the conversation waiting on you or replying, and the notebook's own work.
  const live = notebookLive(ctx, s.get(nb.id) ?? nb, running ? { step: running.step, of: running.of, startedAt: running.startedAt } : undefined, busy);
  // What made it (the made-by strip and each step's How →); a failure to read it never fails the page.
  let madeBy: NotebookMadeBy | undefined;
  try { madeBy = notebookMadeBy(nb, notebookLineage(s, ctx.runStore, nb.id, 12, 100), (a) => ctx.agentStore.getAgent(a)?.name); } catch { madeBy = undefined; }
  // What the latest run found that the one before didn't (a briefing rerun); never fails the page.
  let fresh: ReturnType<typeof whatsNew>;
  try { fresh = whatsNew(nb, entries, s.passes(nb.id, 60)); } catch { fresh = undefined; }
  // The follow-ups asked from it: new answers asked in its conversation.
  // Each follow-up with where it stands: done once none of sua's steps is left (a step of yours may wait), else under way.
  let followUps: Array<{ id: string; title: string; state: 'working' | 'done' }> = [];
  try {
    followUps = nb.conversationId ? s.askedInThread(nb.conversationId).filter((x) => x.id !== nb.id).map((x) => ({
      id: x.id, title: x.title,
      state: (x.steps ?? []).length && !(x.steps ?? []).some((st) => st.status !== 'done' && st.status !== 'met' && st.kind !== 'decide' && st.kind !== 'narrow') ? 'done' as const : 'working' as const,
    })) : [];
  } catch { followUps = []; }
  res.type('html').send(renderNotebookPage({ followUps, nb, unfiled, busy, live, reading: givenReadStates(ctx, nb), givenNotUsed: givenNotUsed(nb, s.passes(nb.id, 60)), pictures: s.pictureNoteIds(nb.id), liveKey: notebookLiveKey(live), ...(fresh ? { whatsNew: fresh } : {}), ...(coverPhoto ? { cover: coverPhoto } : {}), entries, compiled, history: widgetHistory(ctx, s), settingUp: setupRunning(ctx, nb.id), stages, running: running ? { step: running.step, of: running.of } : undefined, ...(lastWord ? { lastWord } : {}), stepsKey: stepsKey(ctx, s.get(nb.id) ?? nb), ...(madeBy ? { madeBy } : {}), flash: parseFlash(req) }));
});

notebooksRouter.post('/notebooks/:id/entries', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    const kind = str(req.body?.kind) as NotebookEntryKind;
    const entry = store(req).addEntry(id, { kind, title: str(req.body?.title), body: str(req.body?.body), by: 'you' });
    res.redirect(303, back(id, `Added the ${kind}.`, `#entry-${entry.id}`));
  } catch (err) {
    res.redirect(303, back(id, err instanceof Error ? err.message : String(err)));
  }
});

notebooksRouter.post('/notebooks/:id/entries/:entry/remove', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const removed = store(req).removeEntry(id, String(req.params.entry));
  res.redirect(303, back(id, removed ? 'Removed.' : 'That entry was already gone.'));
});

// An option's kept photo. Served as an image only: never sniffed, never run.
/** An option's illustration, drawn now (so earlier drawings improve too). */
function drawOption(nb: Notebook, entry: NotebookEntry): string {
  const name = shortName(entry.title);
  // A company's tile shows its own name's initials (the org field), not the option's title.
  const orgKey = nb.fields.find((f) => f.role === 'org')?.key;
  const org = orgKey && typeof entry.data?.[orgKey] === 'string' ? (entry.data[orgKey] as string) : undefined;
  const kind = illustrationKind(nb, name);
  return optionIllustration({ kind, name: kind === 'job' && org ? org : name, seed: entry.id });
}

/** A saved brief's pictures, inside the file: each up to 600KB, 8MB in all; past that, none. */
const BRIEF_PICTURE_MAX = 600 * 1024;
/**
 * The pictures that may lead the TL;DR: an answer poster drawn before the
 * answer was last written is out of date (its lead may not be the answer's
 * any more), so it doesn't lead; the others do as before. Pure.
 */
export function freshPictures<T extends { at: string; agentId?: string }>(nb: Pick<Notebook, 'answer'>, pictures: readonly T[]): T[] {
  const written = nb.answer?.at;
  return pictures.filter((p) => p.agentId !== ANSWER_POSTER_ID || !written || p.at >= written);
}

/** An added picture (an artboard) is bigger than a photo and the point of it: up to 4 MB in a downloaded brief. */
const BRIEF_ADDED_PICTURE_MAX = 4 * 1024 * 1024;

/**
 * The pictures added to an answer (an agent's artboard), oldest first: where
 * each is (its copy inside, when `embed`: a file can't load it from the
 * dashboard), its title, what made it and when it was added.
 */
function answerPictures(ctx: ReturnType<typeof getContext>, s: NotebookStore, nb: Notebook, entries: readonly NotebookEntry[], embed: boolean): Array<{ src: string; title: string; entryId: string; by: string; at: string; agentId?: string }> {
  return s.pictureNoteIds(nb.id).map((eid) => {
    const e = entries.find((x) => x.id === eid);
    const photo = embed ? s.photo(eid) : undefined;
    const src = embed ? (photo && photo.bytes.length <= BRIEF_ADDED_PICTURE_MAX ? `data:${photo.contentType};base64,${Buffer.from(photo.bytes).toString('base64')}` : undefined) : `/notebooks/${encodeURIComponent(nb.id)}/entries/${encodeURIComponent(eid)}/photo`;
    if (!e || !src) return undefined;
    const agentId = e.by.startsWith('agent:') ? e.by.slice('agent:'.length) : undefined;
    const by = agentId ? (ctx.agentStore.getAgent(agentId)?.name ?? agentId) : e.by === 'you' ? 'you' : e.by;
    return { src, title: e.title, entryId: eid, by, at: e.createdAt, ...(agentId ? { agentId } : {}) };
  }).filter((x): x is { src: string; title: string; entryId: string; by: string; at: string; agentId?: string } => !!x);
}


const BRIEF_PICTURES_MAX = 8 * 1024 * 1024;
function embeddedPictures(s: NotebookStore, nb: Notebook, entries: readonly NotebookEntry[]): BriefPicture {
  let total = 0;
  const cache = new Map<string, string | undefined>();
  return (o) => {
    if (cache.has(o.id)) return cache.get(o.id);
    let uri: string | undefined;
    const photo = o.image ? s.photo(o.id) : undefined;
    const entry = photo?.kind === 'illustration' ? entries.find((e) => e.id === o.id) : undefined;
    const bytes = entry ? Buffer.from(drawOption(nb, entry)) : photo ? Buffer.from(photo.bytes) : undefined;
    if (bytes && bytes.length <= BRIEF_PICTURE_MAX && total + bytes.length <= BRIEF_PICTURES_MAX) {
      total += bytes.length;
      uri = `data:${entry ? 'image/svg+xml' : photo!.contentType};base64,${bytes.toString('base64')}`;
    }
    cache.set(o.id, uri);
    return uri;
  };
}

/** A saved brief carries its person's photo, company logo and the notebook's chosen picture inside it (dashboard addresses wouldn't open elsewhere). */
function embeddedAboutPicture(s: NotebookStore, nb: Notebook): (src: string) => string | undefined {
  return (src) => {
    const who = /\/about\/(person|company)\/photo$/.exec(src)?.[1] as 'person' | 'company' | undefined;
    // The picture chosen for the notebook itself (/notebooks/:id/photo?v=…).
    const chosen = !who && /\/notebooks\/[^/]+\/photo(\?.*)?$/.test(src);
    const photo = who ? s.aboutPhoto(nb.id, who) : chosen ? s.photo(chosenPhotoId(nb.id)) : undefined;
    return photo && photo.bytes.length <= BRIEF_PICTURE_MAX ? `data:${photo.contentType};base64,${Buffer.from(photo.bytes).toString('base64')}` : undefined;
  };
}

// Not them: the photo goes, and isn't used for them again (the page they're on is kept as it is).
notebooksRouter.post('/notebooks/:id/about/:who/photo/reject', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const who = String(req.params.who);
  const done = (who === 'person' || who === 'company') && store(req).rejectAboutPhoto(id, who);
  res.redirect(303, `/notebooks/${encodeURIComponent(id)}?${done ? 'ok' : 'info'}=${encodeURIComponent(done ? 'Removed that photo; it won\u2019t be used again. Search again on the Learn about step to look for another.' : 'There was no photo to remove.')}`);
});

// A kept picture of who a notebook is about (a profile step): a person's photo, a company's logo.
notebooksRouter.get('/notebooks/:id/about/:who/photo', (req: Request, res: Response) => {
  const who = String(req.params.who);
  const photo = who === 'person' || who === 'company' ? store(req).aboutPhoto(String(req.params.id), who) : undefined;
  if (!photo || !/^image\/(jpeg|png|gif|webp)$/.test(photo.contentType)) { res.status(404).end(); return; }
  res.setHeader('Content-Type', photo.contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-cache');
  res.end(Buffer.from(photo.bytes));
});

/**
 * A notebook page's A2UI agent function call (callAgentFunction), answered
 * (agentFunctionResponse; ADR-0088): only for that notebook's own page, about
 * that notebook, and only reading it.
 */
notebooksRouter.post('/a2ui/agent-functions', (req: Request, res: Response) => {
  const answer = answerAgentFunction(store(req), req.body);
  if (!answer) { res.status(400).json({ error: 'Not a callAgentFunction message.' }); return; }
  res.json(answer);
});

/** The picture chosen for the notebook itself, as kept (never loaded from its site). */
notebooksRouter.get('/notebooks/:id/photo', (req: Request, res: Response) => {
  const photo = store(req).photo(chosenPhotoId(String(req.params.id)));
  if (!photo) { res.status(404).end(); return; }
  res.setHeader('Content-Type', photo.contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.end(Buffer.from(photo.bytes));
});

notebooksRouter.get('/notebooks/:id/entries/:entry/photo', (req: Request, res: Response) => {
  const s = store(req);
  const photo = s.photo(String(req.params.entry));
  if (!photo) { res.status(404).end(); return; }
  // An illustration is drawn here, each time (so earlier drawings improve too).
  if (photo.kind === 'illustration') {
    const nb = s.get(String(req.params.id));
    const entry = nb ? s.entries(nb.id, 1000).find((e) => e.id === String(req.params.entry)) : undefined;
    if (nb && entry) {
      const svg = drawOption(nb, entry);
      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
      // Drawn on every request (cheap), so the browser always asks: a better drawing shows at once.
      res.setHeader('Cache-Control', 'private, no-cache');
      res.end(svg);
      return;
    }
  }
  // A picture can change at the same address (a drawing becomes a logo, a better photo is found):
  // the browser asks each time and gets a 304 while it hasn't.
  const etag = `"${photo.kind}-${photo.fetchedAt}"`;
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'private, no-cache');
  if (req.headers['if-none-match'] === etag) { res.status(304).end(); return; }
  res.setHeader('Content-Type', photo.contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.end(Buffer.from(photo.bytes));
});

// Look for photos now (they're also fetched after each search).
notebooksRouter.post('/notebooks/:id/photos', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const s = store(req);
  if (!s.get(id)) { res.redirect(303, `/notebooks?flash=${encodeURIComponent('No such notebook.')}`); return; }
  const { kept, tried } = await keepPhotos(s, id);
  // Anything still without a picture: sua finds a representative one or draws it.
  const drawing = startNotebookPictures(getContext(req.app.locals), id);
  res.redirect(303, back(id, `${tried === 0 ? 'No listing photos left to try.' : `Found ${String(kept)} listing photo${kept === 1 ? '' : 's'}.`}${drawing ? ' sua is finding or drawing pictures for the rest; they appear here when ready.' : ''}`));
});

// An option's stage, ruling it out (it stays, with why), and bringing it back.
// One option's page: every fact with its source, the price over time, its checks and its history.
notebooksRouter.get('/notebooks/:id/entries/:entry', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const s = store(req);
  const nb = s.get(String(req.params.id));
  const entries = nb ? s.entries(nb.id, 1000) : [];
  const entry = entries.find((e) => e.id === String(req.params.entry));
  if (!nb || !entry) { res.status(404).type('html').send(renderNotFoundPage({ path: req.originalUrl, message: nb ? 'No such option in this notebook.' : 'No such notebook.' })); return; }
  // A note or decision has no page of its own: its place in the notebook.
  if (entry.kind !== 'option') { res.redirect(302, `/notebooks/${encodeURIComponent(nb.id)}#entry-${entry.id}`); return; }
  const data = notebookOptionData(nb, entries, entry.id, widgetHistory(ctx, s));
  if (!data) { res.status(404).type('html').send(renderNotFoundPage({ path: req.originalUrl, message: 'No such option in this notebook.' })); return; }
  res.type('html').send(renderNotebookOptionPage({ nb, entry, data, others: entries.filter((x) => x.kind === 'option' && x.id !== entry.id), flash: parseFlash(req) }));
});

/** Merge another option (the same one, found again) into this one: back to this option's page. */
notebooksRouter.post('/notebooks/:id/entries/:entry/merge', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const keep = String(req.params.entry);
  const page = (flash: string) => `/notebooks/${encodeURIComponent(id)}/entries/${encodeURIComponent(keep)}?flash=${encodeURIComponent(flash)}`;
  try {
    const copy = store(req).entries(id, 1000).find((e) => e.id === str(req.body?.copy) && e.kind === 'option');
    if (!copy) { res.redirect(303, page('Pick the copy to merge in.')); return; }
    store(req).mergeOptions(id, keep, [copy.id]);
    res.redirect(303, page(`Merged “${copy.title}” into this one.`));
  } catch (err) {
    res.redirect(303, page(err instanceof Error ? err.message : String(err)));
  }
});

notebooksRouter.post('/notebooks/:id/entries/:entry/stage', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    const e = store(req).moveOption(id, String(req.params.entry), str(req.body?.stage));
    res.redirect(303, backFrom(req, id, e.id, `${e.title} → ${e.stage ?? ''}`));
  } catch (err) {
    res.redirect(303, backFrom(req, id, String(req.params.entry), err instanceof Error ? err.message : String(err)));
  }
});

notebooksRouter.post('/notebooks/:id/entries/:entry/rule-out', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    const gone = req.body?.gone === '1';
    const e = store(req).ruleOut(id, String(req.params.entry), str(req.body?.reason).trim() || str(req.body?.quick), 'you', { gone });
    res.redirect(303, backFrom(req, id, e.id, gone ? `${e.title}: no longer available.` : `Ruled out: ${e.title}. Searches won't suggest it again.`));
  } catch (err) {
    res.redirect(303, backFrom(req, id, String(req.params.entry), err instanceof Error ? err.message : String(err)));
  }
});

/** Pick an option (`on=0` takes the pick back); the notebook stays open. */
notebooksRouter.post('/notebooks/:id/entries/:entry/choose', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    const on = req.body?.on !== '0';
    const e = store(req).choose(id, String(req.params.entry), on);
    res.redirect(303, backFrom(req, id, e.id, on ? `Picked ${e.title}.` : `Took back the pick: ${e.title}.`));
  } catch (err) {
    res.redirect(303, backFrom(req, id, String(req.params.entry), err instanceof Error ? err.message : String(err)));
  }
});

// Tick (or untick) one of the notebook's checks for an option.
/**
 * Set the notebook's steps: `steps` is a JSON list of {title, kind, agentId?,
 * target?} (an empty list removes them). Agents must be installed. JSON in
 * or a form post; JSON gets the notebook back.
 */
notebooksRouter.post('/notebooks/:id/steps', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const wantsJson = !!req.is('application/json');
  try {
    const raw: unknown = typeof req.body?.steps === 'string' ? JSON.parse(req.body.steps) : req.body?.steps;
    if (!Array.isArray(raw)) throw new Error('Steps must be a list.');
    const ctx = getContext(req.app.locals);
    const unknownAgent = raw.map((x) => (x && typeof x === 'object' ? (x as { agentId?: unknown }).agentId : undefined))
      .find((a) => typeof a === 'string' && a && !ctx.agentStore.getAgent(a));
    if (unknownAgent) throw new Error(`No agent "${String(unknownAgent)}".`);
    // An agent that can't do its step comes off it (sua's finder or checker does it), said in the flash.
    const fit = fitStepAgents(ctx, raw);
    store(req).setSteps(id, fit.steps);
    // Steps the notebook's work already covers are done (sua says so in its conversation).
    const already = confirmDoneStepsAndSay(ctx, id);
    const nb = store(req).get(id)!;
    if (wantsJson) { res.json({ steps: nb.steps ?? [], ...(fit.notes.length ? { notes: fit.notes } : {}) }); return; }
    const done = already.done.length ? ` ${String(already.done.length)} already done.` : '';
    const fixed = fit.notes.length ? ` ${fit.notes.join(' ')}` : '';
    res.redirect(303, back(id, nb.steps?.length ? `Saved ${String(nb.steps.length)} steps.${done}${fixed}` : 'Steps removed.'));
  } catch (err) {
    const msg = err instanceof SyntaxError ? 'Steps must be valid JSON.' : err instanceof Error ? err.message : String(err);
    if (wantsJson) { res.status(400).json({ error: msg }); return; }
    res.redirect(303, back(id, msg));
  }
});

notebooksRouter.post('/notebooks/:id/entries/:entry/check', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    const item = str(req.body?.item).trim();
    if (!item) throw new Error('Which check?');
    store(req).checkOption(id, String(req.params.entry), item, req.body?.done === '1' || req.body?.done === 'true');
    res.redirect(303, back(id, 'Saved.'));
  } catch (err) {
    res.redirect(303, back(id, err instanceof Error ? err.message : String(err)));
  }
});

notebooksRouter.post('/notebooks/:id/entries/:entry/reinstate', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    const e = store(req).reinstate(id, String(req.params.entry));
    res.redirect(303, backFrom(req, id, e.id, `Brought back: ${e.title}.`));
  } catch (err) {
    res.redirect(303, backFrom(req, id, String(req.params.entry), err instanceof Error ? err.message : String(err)));
  }
});

// Archive (hide from lists, Home, Today and schedules; nothing deleted) or restore.
/** The template a notebook's template page shows: the one saved from it, else sua's first guess. */
function templatePreviewFor(ctx: ReturnType<typeof getContext>, nb: Notebook): TemplatePreview {
  const t = templateOfNotebook(ctx, nb);
  return t ? { name: t.name, setup: t.setup, saved: true, uses: t.uses, updatedAt: t.updatedAt } : { ...draftTemplate(nb), saved: false };
}

/** Make a template: a preview of it, a conversation with sua that drafts it, and the words by hand. */
notebooksRouter.get('/notebooks/:id/template', (req: Request, res: Response) => {
  const nb = store(req).get(String(req.params.id));
  if (!nb) { res.status(404).redirect(303, `/notebooks?flash=${encodeURIComponent('No such notebook.')}`); return; }
  const ctx = getContext(req.app.locals);
  const s = store(req);
  const entries = s.entries(nb.id, 1000);
  const widgets = notebookWidgetMessages(nb, entries, widgetHistory(ctx, s), { tldrCard: showsTldrCard(nb, entries, widgetHistory(ctx, s)) });
  const msg = nb.conversationId ? ctx.inboxStore?.get(nb.conversationId) : undefined;
  res.type('html').send(renderTemplateSave({
    nb, preview: templatePreviewFor(ctx, nb), flash: parseFlash(req),
    ...(widgets ? { page: renderSurfaceHost(`notebook-${nb.id}`, widgets, { label: `${nb.title}: its page` }) } : {}),
    ...(msg && conversationWorking(ctx, msg) ? { working: true } : {}),
  }));
});

/** The template's preview alone, so the page can redraw it as sua saves new versions. */
notebooksRouter.get('/notebooks/:id/template/preview', (req: Request, res: Response) => {
  const nb = store(req).get(String(req.params.id));
  if (!nb) { res.status(404).end(); return; }
  res.type('html').send(render(renderTemplatePreview(templatePreviewFor(getContext(req.app.locals), nb))));
});

/**
 * Keep this notebook's setup as a template (its options aren't kept). From
 * the review page (`review=1`), with its edited texts and subject.
 */
notebooksRouter.post('/notebooks/:id/template', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    const s = store(req);
    const nb = s.get(id);
    if (!nb) throw new Error('No such notebook.');
    const edits = req.body?.review === '1' ? templateEditsFrom(req.body as Record<string, unknown>, nb) : undefined;
    const t = s.saveTemplate(str(req.body?.name), id, undefined, edits);
    res.redirect(303, back(id, `Saved as the template “${t.name}” (${t.description}). Start a notebook from it on New notebook, or ask sua: start a notebook from my ${t.name} template.`));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (req.body?.review === '1') res.redirect(303, `/notebooks/${encodeURIComponent(id)}/template?error=${encodeURIComponent(msg)}`);
    else res.redirect(303, back(id, msg));
  }
});

/** Archive a template (kept, not offered), or restore it with archived=0. */
notebooksRouter.post('/notebooks/templates/:tid/archive', (req: Request, res: Response) => {
  const s = store(req);
  const t = s.getTemplate(String(req.params.tid));
  const restore = req.body?.archived === '0';
  const done = t ? s.archiveTemplate(t.id, !restore) : false;
  const msg = !done ? 'No such template.' : restore ? `Restored the template “${t!.name}”.` : `Archived the template “${t!.name}”. sua won't offer it; restore it under Archived templates.`;
  res.redirect(303, `/notebooks/new?flash=${encodeURIComponent(msg)}`);
});

/** Remove a template (the notebooks made from it stay). */
notebooksRouter.post('/notebooks/templates/:tid/delete', (req: Request, res: Response) => {
  const gone = store(req).deleteTemplate(String(req.params.tid));
  res.redirect(303, `/notebooks/new?flash=${encodeURIComponent(gone ? 'Template removed. Notebooks made from it stay.' : 'No such template.')}`);
});

// Run it again as a new notebook: the same setup, none of the content; this one archived.
notebooksRouter.post('/notebooks/:id/rerun', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const ctx = getContext(req.app.locals);
  try {
    const { notebook, started, reason } = rerunNotebook(ctx, id);
    const first = notebook.steps?.[0];
    const words = started && first ? `Started again as a new notebook; its first step, ${first.title}, is running.` : `Started again as a new notebook.${reason ? ` ${reason}` : ''}`;
    res.redirect(303, back(notebook.id, `${words} The one before is archived (Restore on its Edit page).`));
  } catch (err) {
    res.redirect(303, `/notebooks/${encodeURIComponent(id)}/edit?flash=${encodeURIComponent(`Couldn't run it again: ${err instanceof Error ? err.message : String(err)}`)}`);
  }
});

// A PDF chosen in place of a paste (what a notebook needs from you): its text, for the box on the page.
// Nothing is kept here; the text is stored only when the box's own form is sent.
notebooksRouter.post('/notebooks/given-file', express.raw({ type: ATTACH_FILE_TYPES.filter((t) => t.read === 'server').flatMap((t) => t.mime), limit: PDF_MAX_BYTES }), async (req: Request, res: Response) => {
  const body: unknown = req.body;
  const kind = attachTypeOfMime(req.headers['content-type']);
  if (!Buffer.isBuffer(body) || !kind) { res.status(415).json({ error: 'Send the file itself, as a PDF or a Word (.docx) file.' }); return; }
  // Only the kinds allowed in Settings → General → Files sua takes.
  const allowed = store(req).attachFileTypes();
  if (!allowed.includes(kind.ext)) { res.status(415).json({ error: `sua isn't set to take ${kind.word} files${allowed.length ? ` (it takes ${attachFileWords(allowed)})` : ''}. Change it under Settings → General, or paste the text.` }); return; }
  const over = (chars: number) => (chars > NOTEBOOK_GIVEN_MAX ? ` A notebook keeps the first ${NOTEBOOK_GIVEN_MAX.toLocaleString('en-US')}, so its end will be left out.` : '');
  if (kind.ext === 'docx') {
    const doc = docxText(body);
    if ('error' in doc) { res.status(422).json(doc); return; }
    res.json({ text: doc.text, chars: doc.text.length, said: `${doc.text.length.toLocaleString('en-US')} characters.${over(doc.text.length)}` });
    return;
  }
  const out = await pdfText(body);
  if ('error' in out) { res.status(422).json(out); return; }
  const chars = out.text.length;
  res.json({ text: out.text, pages: out.pages, chars, said: `${String(out.pages)} ${out.pages === 1 ? 'page' : 'pages'}, ${chars.toLocaleString('en-US')} characters.${over(chars)}` });
});

// A file's text kept until its message is sent (the conversation's attach control): returns the marker to put in the message.
notebooksRouter.post('/notebooks/attach', express.json({ limit: '300kb' }), (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const a = store(req).addAttachment({ label: str(body.label), text: str(body.text) });
    res.json({ id: a.id, label: a.label, marker: `[file: ${a.label} · ${a.id}]`, chars: a.text.length });
  } catch (err) {
    res.status(422).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// Something of yours the notebook didn't ask for (a profile saved as a PDF, notes): say what it is and paste it or
// choose a file. Kept as given and read; nothing runs again because of it (the page offers that once it's read).
notebooksRouter.post('/notebooks/:id/given', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const toEdit = req.body?.to === 'edit';
  const say = (flash: string) => (toEdit ? `/notebooks/${encodeURIComponent(id)}/edit?flash=${encodeURIComponent(flash)}` : back(id, flash));
  try {
    const ctx = getContext(req.app.locals);
    const s = store(req);
    const before = s.get(id);
    if (!before) throw new Error('No such notebook.');
    if (before.archivedAt) throw new Error('This notebook is archived. Restore it to add to it.');
    if (before.experimentRun) throw new Error('This is an experiment\u2019s copy. Add to the notebook it was copied from.');
    const text = str(req.body?.text);
    const after = s.addGiven(id, { label: str(req.body?.label), text });
    const g = [...(after.given ?? [])].filter((x) => x.state === 'given').sort((a, b) => b.at.localeCompare(a.at))[0];
    if (!g) throw new Error('It couldn\u2019t be added.');
    const wasWaiting = givenMissing(before).length > 0;
    const reading = startGivenRead(ctx, id, g.key, { then: () => {
      const now = s.get(id);
      if (wasWaiting && now && !givenMissing(now).length && hasOpenSteps(now)) startNotebookStep(ctx, id);
    } });
    const ran = givenUpdateSteps(after).length > 0;
    res.redirect(303, say(`Added ${g.label}.${reading ? ' sua is reading it.' : ''}${ran ? ' Steps that already ran don\u2019t use it yet: the notebook\u2019s page offers to update them.' : ' Its steps work from it when they run.'}`));
  } catch (err) {
    res.redirect(303, say(err instanceof Error ? err.message : String(err)));
  }
});

// Run the steps that work from what you gave it again, now that you added something.
notebooksRouter.post('/notebooks/:id/given-update', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const out = updateWithGiven(getContext(req.app.locals), id);
  res.redirect(303, back(id, out.started ? `Running ${(out.steps ?? []).map((x) => x.title).join(', then ')} again with what you added.` : out.reason ?? 'It could not start.'));
});

// What the notebook is waiting on from you: paste it (text), go on without it (skip=1), or take it off (remove=1).
// Once nothing is missing, the step that was waiting starts.
notebooksRouter.post('/notebooks/:id/given/:key', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    const ctx = getContext(req.app.locals);
    const s = store(req);
    const before = s.get(id);
    if (!before) throw new Error('No such notebook.');
    const g = before.given?.find((x) => x.key === String(req.params.key));
    if (!g) throw new Error('The notebook isn’t waiting on that.');
    const wasWaiting = givenMissing(before).length > 0;
    // Read it (again): sua reads what's pasted into the short form steps use.
    if (req.body?.reread === '1') {
      const going = startGivenRead(ctx, id, g.key);
      res.redirect(303, back(id, going ? `sua is reading ${g.label}. This page shows what it read when it's done.` : givenReadingReason(ctx, before) ?? `sua can't read ${g.label} right now; steps use the text as pasted.`));
      return;
    }
    // Your correction of what sua read: lines of "Label: value".
    if (typeof req.body?.facts === 'string') {
      s.answerGiven(id, g.key, { read: correctedRead(g.read, req.body.facts) ?? null });
      res.redirect(303, `/notebooks/${encodeURIComponent(id)}/edit?flash=${encodeURIComponent(`Saved what ${g.label} says. Steps use it from now on; what's already found was matched to how it read before, so search again to match to this.`)}`);
      return;
    }
    const pasted = req.body?.remove !== '1' && req.body?.skip !== '1';
    const after = req.body?.remove === '1' ? s.answerGiven(id, g.key, { remove: true })
      : req.body?.skip === '1' ? s.answerGiven(id, g.key, { skip: true })
      : s.answerGiven(id, g.key, { text: str(req.body?.text) });
    const said = req.body?.remove === '1' ? `Removed ${g.label}.`
      : req.body?.skip === '1' ? `Going on without ${g.label}. Results won’t be matched to it.`
      : `Got ${g.label}.`;
    const left = givenMissing(after);
    const starts = wasWaiting && !left.length && hasOpenSteps(after);
    // A paste is read first (into the short form steps use); the step that was waiting starts when that's done, read or not.
    const reading = pasted && startGivenRead(ctx, id, g.key, { then: () => {
      const now = s.get(id);
      if (wasWaiting && now && !givenMissing(now).length && hasOpenSteps(now)) startNotebookStep(ctx, id);
    } });
    let then = '';
    if (reading) then = ` sua is reading it${starts ? '; its next step starts when that’s done' : ''}.${left.length ? ` Still waiting on ${left.map((x) => x.label).join(', ')}.` : ''}`;
    else if (starts) {
      const out = startNotebookStep(ctx, id);
      then = out.started ? ` ${out.step?.title ?? 'Its step'} is running.` : out.reason ? ` ${out.reason}` : '';
    } else if (left.length) then = ` Still waiting on ${left.map((x) => x.label).join(', ')}.`;
    res.redirect(303, back(id, `${said}${then}`));
  } catch (err) {
    res.redirect(303, back(id, err instanceof Error ? err.message : String(err)));
  }
});

/**
 * POST /notebooks/:id/star — star or unstar it (`starred=1|0`; no value
 * flips it). Back to the page you starred it from (this dashboard only).
 */
notebooksRouter.post('/notebooks/:id/star', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const s = store(req);
  const nb = s.get(id);
  if (!nb) { res.redirect(303, '/notebooks'); return; }
  const want = req.body?.starred === '1' ? true : req.body?.starred === '0' ? false : !nb.starredAt;
  s.setStarred(id, want);
  res.redirect(303, localBack(req.body?.back) ?? `/notebooks/${encodeURIComponent(id)}`);
});


notebooksRouter.post('/notebooks/:id/archive', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    const s = store(req);
    if (req.body?.archived === '0') {
      const nb = s.unarchive(id);
      const to = localBack(req.body?.back);
      res.redirect(303, to ? withFlash(to, `Restored “${nb.title}”.`) : back(id, 'Restored. It shows in your notebooks again.'));
    } else {
      // Put away means stopped: a step that's running stops, and its step cards are retired.
      stopNotebookStep(getContext(req.app.locals), id);
      const nb = s.archive(id);
      reconcileStepCards(getContext(req.app.locals), id);
      res.redirect(303, withFlash(localBack(req.body?.back) ?? '/notebooks', `Archived “${nb.title}”. Restore it from the Archived tab.`));
    }
  } catch (err) {
    res.redirect(303, back(id, err instanceof Error ? err.message : String(err)));
  }
});

// Delete a notebook and everything in it. The form names the notebook (confirm), so a stray post can't.
notebooksRouter.post('/notebooks/:id/delete', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const id = String(req.params.id);
  const s = store(req);
  const nb = s.get(id);
  if (!nb) { res.redirect(303, `/notebooks?flash=${encodeURIComponent('That notebook was already gone.')}`); return; }
  if (str(req.body?.confirm) !== nb.id) { res.redirect(303, back(id, 'Confirm the delete from Edit → Delete….')); return; }
  if (pipelineRunning(ctx, nb.id)) { res.redirect(303, back(id, 'Its pipeline is running. Delete it once that finishes.')); return; }
  s.delete(nb.id);
  SurfaceStore.fromHandle(ctx.runStore.databaseHandle()).remove(`notebook:${nb.id}`);
  res.redirect(303, `/notebooks?flash=${encodeURIComponent(`Deleted “${nb.title}”.`)}`);
});

notebooksRouter.post('/notebooks/:id/criteria/:index', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    store(req).markCriterion(id, Number(req.params.index), req.body?.met === '1');
    res.redirect(303, `/notebooks/${encodeURIComponent(id)}`);
  } catch (err) {
    res.redirect(303, back(id, err instanceof Error ? err.message : String(err)));
  }
});

/** Edit this notebook: its whole setup, on its own page. */
notebooksRouter.get('/notebooks/:id/edit', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const s = store(req);
  const nb = s.get(String(req.params.id));
  if (!nb) { res.status(404).redirect(303, `/notebooks?flash=${encodeURIComponent('No such notebook.')}`); return; }
  const edit = readEdit(ctx, nb.id);
  const proposed = proposedNotebook(nb, edit);
  const entries = s.entries(nb.id);
  const compiled = compileSurface(SurfaceStore.fromHandle(ctx.runStore.databaseHandle()).current(`notebook:${nb.id}`).doc, notebookEntryItems(proposed, entries));
  res.type('html').send(renderNotebookEdit({
    nb, proposed, turns: edit?.turns ?? [], working: edit?.status === 'working',
    pending: edit ? describeSetupChange(setupOf(nb), edit.setup, nb.layout, edit.layout) : [],
    tab: str(req.query.tab) === 'prompt' ? 'prompt' : str(req.query.tab) === 'looks' ? 'looks' : 'talk',
    openPreview: str(req.query.preview) === '1' && !!edit && edit.status !== 'working',
    ...(edit?.layout !== undefined ? { lookChanged: edit.layout } : {}),
    markdown: notebookToMarkdown(edit?.setup ?? setupOf(nb), proposed.layout),
    entries, compiled, history: widgetHistory(ctx, s),
    agents: searchAgents(ctx), flash: parseFlash(req), layoutUndos: s.layoutUndos(nb.id), pagePicking: !!ctx.notebookPages?.has(nb.id),
    tagVocabulary: tagCounts(s.list({ archived: 'include' })).map((t) => t.tag),
  }));
});

/** Back to the Edit page, on a tab, with a message (error | info | ok). */
function editBack(id: string, msg?: string, kind: 'error' | 'info' | 'ok' = 'error', tab?: 'prompt' | 'looks', preview = false): string {
  const qs = [tab ? `tab=${tab}` : '', preview ? 'preview=1' : '', msg ? `${kind}=${encodeURIComponent(msg)}` : ''].filter(Boolean).join('&');
  return `/notebooks/${encodeURIComponent(id)}/edit${qs ? `?${qs}` : ''}`;
}

/** Edit → Tags: add a tag of your own, remove one, or put back one of sua's (one change a form). */
notebooksRouter.post('/notebooks/:id/tags', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const tab = str(req.body?.tab) === 'prompt' ? 'prompt' : str(req.body?.tab) === 'looks' ? 'looks' : undefined;
  const has = (k: string) => typeof req.body?.[k] === 'string';
  try {
    store(req).setUserTags(id, { ...(has('add') ? { add: str(req.body.add) } : {}), ...(has('remove') ? { remove: str(req.body.remove) } : {}), ...(has('restore') ? { restore: str(req.body.restore) } : {}) });
    res.redirect(303, `${editBack(id, undefined, 'info', tab)}#nbe-tags`);
  } catch (err) {
    res.redirect(303, `${editBack(id, err instanceof Error ? err.message : String(err), 'error', tab)}#nbe-tags`);
  }
});

/** A conflict about who they are: sua checks it (in the background), or you pick the one that's right. */
notebooksRouter.post('/notebooks/:id/about/:who/conflicts/:fact/check', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const who = str(req.params.who) === 'company' ? 'company' : 'person';
  const out = startConflictCheck(getContext(req.app.locals), id, who, str(req.params.fact));
  res.redirect(303, back(id, out.started ? 'sua is checking it. This page shows what it finds.' : out.reason ?? "Couldn't check it."));
});

notebooksRouter.post('/notebooks/:id/about/:who/conflicts/:fact/settle', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const s = store(req);
  const who = str(req.params.who) === 'company' ? 'company' : 'person';
  try {
    const nb = s.get(id);
    const c = nb?.about?.[who]?.conflicts?.find((x) => x.fact === str(req.params.fact) && !x.settled);
    const claim = c?.claims.find((x) => x.value === str(req.body?.value));
    const value = claim?.value ?? str(req.body?.value).trim();
    s.settleConflict(id, who, str(req.params.fact), { value, by: 'you', ...(claim?.source ? { source: claim.source } : {}) });
    res.redirect(303, back(id, `Kept: ${c?.label ?? 'it'} is ${value}. Write again uses it.`));
  } catch (err) {
    res.redirect(303, back(id, err instanceof Error ? err.message : String(err)));
  }
});

/** The meeting a notebook prepares for: your words, saved as they are (no proposal to check). */
notebooksRouter.post('/notebooks/:id/meeting', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const s = store(req);
  const nb = s.get(id);
  if (!nb) { res.redirect(303, '/notebooks'); return; }
  const m = meetingFromForm(req.body ?? {});
  if (str(req.body?.meeting_date) && !m?.when) { res.redirect(303, back(id, "That date didn't read as a date.")); return; }
  s.setMeeting(id, m);
  res.redirect(303, back(id, m ? 'Saved the meeting. Write again aims the talking points at it.' : 'Cleared the meeting.'));
});

/** Say what to change: sua changes the proposal in the background (lib/notebook-edit.ts). */
notebooksRouter.post('/notebooks/:id/edit/talk', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const nb = store(req).get(id);
  if (!nb) { res.redirect(303, '/notebooks'); return; }
  const out = startEditTalk(getContext(req.app.locals), nb, str(req.body?.text));
  res.redirect(303, 'error' in out ? editBack(id, out.error) : editBack(id));
});

/** Whether sua is still changing it (the Edit page waits on this). */
notebooksRouter.get('/notebooks/:id/edit/state', (req: Request, res: Response) => {
  const edit = readEdit(getContext(req.app.locals), String(req.params.id));
  res.json({ status: edit?.status ?? 'none' });
});

/** The Prompt tab: the notebook as a document becomes the proposal. */
notebooksRouter.post('/notebooks/:id/edit/prompt', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const nb = store(req).get(id);
  if (!nb) { res.redirect(303, '/notebooks'); return; }
  const out = proposeFromMarkdown(getContext(req.app.locals), nb, str(req.body?.markdown));
  res.redirect(303, 'error' in out ? editBack(id, out.error, 'error', 'prompt')
    : editBack(id, out.changes.length ? `${String(out.changes.length)} ${out.changes.length === 1 ? 'change' : 'changes'} in the preview. Save them when it looks right.` : 'Nothing changed.', 'info', 'prompt', out.changes.length > 0));
});

/** Enhance (the Prompt tab): what's in the box, made sharper by sua for what it's for; it comes back as a change to preview. */
notebooksRouter.post('/notebooks/:id/edit/enhance', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const nb = store(req).get(id);
  if (!nb) { res.redirect(303, '/notebooks'); return; }
  const md = typeof req.body?.markdown === 'string' ? String(req.body.markdown) : undefined;
  const out = startEditEnhance(getContext(req.app.locals), nb, md);
  res.redirect(303, 'error' in out ? editBack(id, out.error, 'error', 'prompt') : editBack(id, undefined, 'info', 'prompt'));
});

/** How it looks: a ready-made look, back to the one it has, or let sua pick; then the preview. */
notebooksRouter.post('/notebooks/:id/edit/look', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const nb = store(req).get(id);
  if (!nb) { res.redirect(303, '/notebooks'); return; }
  const ctx = getContext(req.app.locals);
  const look = str(req.body?.look);
  if (look === 'pick') {
    const out = startEditPick(ctx, nb);
    res.redirect(303, 'error' in out ? editBack(id, out.error, 'error', 'looks') : editBack(id, undefined, 'info', 'looks'));
    return;
  }
  const out = proposeLook(ctx, nb, look);
  res.redirect(303, 'error' in out ? editBack(id, out.error, 'error', 'looks') : editBack(id, undefined, 'info', 'looks', out.changes.length > 0));
});

notebooksRouter.post('/notebooks/:id/edit/save', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    const { changes, notes } = saveEdit(getContext(req.app.locals), id);
    res.redirect(303, back(id, `Saved${changes.length ? ` ${String(changes.length)} ${changes.length === 1 ? 'change' : 'changes'}` : ''}.${notes.length ? ` ${notes.join(' ')}` : ''}`));
  } catch (err) {
    res.redirect(303, editBack(id, err instanceof Error ? err.message : String(err)));
  }
});

notebooksRouter.post('/notebooks/:id/edit/discard', (req: Request, res: Response) => {
  const id = String(req.params.id);
  discardEdit(getContext(req.app.locals), id);
  res.redirect(303, editBack(id, 'Discarded your changes. The notebook is as it was.', 'info'));
});

/** Edit the talking points sua wrote (its write step): reword, reorder, remove, add. */
notebooksRouter.get('/notebooks/:id/talking-points', (req: Request, res: Response) => {
  const s = store(req);
  const nb = s.get(String(req.params.id));
  if (!nb) { res.status(404).redirect(303, `/notebooks?flash=${encodeURIComponent('No such notebook.')}`); return; }
  res.type('html').send(renderTalkingPointsEdit({ nb, entries: s.entries(nb.id, 1000), flash: parseFlash(req) }));
});

notebooksRouter.post('/notebooks/:id/talking-points', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const s = store(req);
  const nb = s.get(id);
  if (!nb) { res.redirect(303, '/notebooks'); return; }
  // One value a row, in the order the rows are on the page; a removed row is ticked by its uid; the empty new row adds nothing.
  const uids = rows(req.body?.point_uid);
  const texts = rows(req.body?.point_text);
  const whys = rows(req.body?.point_why);
  const asks = rows(req.body?.point_ask);
  const froms = rows(req.body?.point_from);
  const drop = new Set(many(req.body?.point_drop));
  const points = uids.map((uid, i) => ({ uid, text: texts[i] ?? '', why: whys[i] ?? '', ask: asks[i] ?? '', from: (froms[i] ?? '').split(',').filter(Boolean) }))
    .filter((p) => p.text.trim() && !drop.has(p.uid))
    .map(({ uid: _u, ...p }) => p);
  const lines = (v: unknown) => str(v).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  // The themes a point rests on stay as they were: any option the notebook has.
  const optionIds = new Set(s.entries(id, 1000).filter((e) => e.kind === 'option').map((e) => e.id));
  // Ones you removed aren't written again (Write again skips them).
  const removed = uids.map((uid, i) => (drop.has(uid) ? (texts[i] ?? '').trim() : '')).filter(Boolean);
  const cleaned = cleanBriefing({ points, questions: lines(req.body?.questions), watch: lines(req.body?.watch) }, optionIds, 'you');
  const struck = [...(nb.briefing?.struck ?? []).filter((x) => !removed.includes(x)), ...removed];
  const briefing = cleaned && struck.length ? { ...cleaned, struck } : cleaned;
  s.setBriefing(id, briefing);
  res.redirect(303, back(id, briefing ? `Saved the talking points (${String(briefing.points.length)}).` : 'Removed the talking points.'));
});

/** Strike one talking point and have sua write a new one in its place (the Agenda's Replace). */
notebooksRouter.post('/notebooks/:id/talking-points/replace', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const at = Number(str(req.body?.at));
  const r = Number.isInteger(at) && at >= 0 ? replaceTalkingPoint(getContext(req.app.locals), id, at, str(req.body?.text)) : { started: false, reason: 'Which point? Nothing was struck.' };
  res.redirect(303, back(id, r.started ? 'Struck it. sua is writing a new point in its place.' : r.reason ?? 'Nothing was struck.'));
});

/** The notebook's page: back to a preset, or undo the last change (sua draws new ones in its conversation). */
notebooksRouter.post('/notebooks/:id/layout', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const edit = (msg: string, kind = 'ok') => `/notebooks/${encodeURIComponent(id)}/edit?${kind}=${encodeURIComponent(msg)}`;
  try {
    const s = store(req);
    if (req.body?.undo === '1') { res.redirect(303, edit(s.undoLayout(id) ? 'Put the page back how it was before the last change.' : 'There\'s no page change to undo.', 'info')); return; }
    throw new Error('Pick how it looks on the Edit page.');
  } catch (err) {
    res.redirect(303, edit(err instanceof Error ? err.message : String(err), 'error'));
  }
});

/**
 * Save the Edit page. Lists come as one value per item (the setup editor's
 * chips and rows) or as one text, one per line. From the Edit page
 * (`setup=1`), the fields, checks and steps are saved too: a step you kept
 * keeps how far it got, and the one running can't be removed.
 */
notebooksRouter.post('/notebooks/:id/edit', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const cadence = str(req.body?.cadence).trim();
  const editPage = `/notebooks/${encodeURIComponent(id)}/edit`;
  try {
    if (cadence) validateScheduleInterval(cadence, {});
    const ctx = getContext(req.app.locals);
    let fixedSteps: string[] = [];
    const s = store(req);
    const nb = s.get(id);
    if (!nb) throw new Error('No such notebook.');
    const full = req.body?.setup === '1';
    let steps: unknown[] | undefined;
    if (full && nb.steps?.length) {
      const known = new Set(searchAgents(ctx).map((a) => a.id));
      const ids = many(req.body?.step_id);
      const posted = stepsFromForm(req.body ?? {});
      const running = nb.steps.find((x) => x.status === 'running');
      if (running && !ids.includes(running.id)) throw new Error(`"${running.title}" is running. Stop it before removing it.`);
      // A kept step starts from itself (its facts, how far it got); what you changed goes on top.
      steps = posted.map((x, i) => {
        const was = nb.steps!.find((w) => w.id === ids[i]);
        const agentId = x.agentId && (known.has(x.agentId) || x.agentId === was?.agentId) ? x.agentId : undefined;
        const target = x.target ? Number(x.target) : undefined;
        const { agentId: _a, target: _t, ...rest } = was ?? { id: '', kind: x.kind };
        return { ...rest, title: x.title, kind: x.kind, ...(agentId ? { agentId } : {}), ...(target !== undefined && Number.isFinite(target) ? { target } : {}) };
      });
    }
    s.update(id, {
      title: str(req.body?.title), statement: str(req.body?.statement),
      params: many(req.body?.params), pipeline: many(req.body?.pipeline), cadence,
    });
    s.setCriteria(id, many(req.body?.criteria));
    // The meeting, when the form had its row (a meeting notebook).
    if (req.body && ('meeting_date' in req.body || 'meeting_goal' in req.body)) s.setMeeting(id, meetingFromForm(req.body));
    if (req.body?.stages !== undefined || full) s.setStages(id, many(req.body?.stages).flatMap((x) => x.split(/\s*(?:→|->|,)\s*/)).filter(Boolean));
    if (full) {
      s.setChecks(id, many(req.body?.checks));
      // The fields you kept, in their order (each as it was: only removing is done here).
      const kept = new Set(many(req.body?.field).map((f) => { try { return (JSON.parse(f) as { key?: unknown }).key; } catch { return undefined; } }));
      s.setFields(id, nb.fields.filter((f) => kept.has(f.key)));
      if (steps) {
        const fit = fitStepAgents(ctx, steps);
        s.setSteps(id, fit.steps);
        confirmDoneStepsAndSay(ctx, id);
        fixedSteps = fit.notes;
      }
    }
    res.redirect(303, back(id, `Saved.${fixedSteps.length ? ` ${fixedSteps.join(' ')}` : ''}`));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const say = cadence && /cron|schedule|frequen/i.test(msg) ? `"${cadence}" isn't a schedule sua understands. Use five fields, e.g. 0 7 * * *.` : msg;
    res.redirect(303, req.body?.setup === "1" ? editBack(id, say, "error", "prompt") : back(id, say));
  }
});

notebooksRouter.post('/notebooks/:id/decide', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    // The picks: one or several `chosen` option ids (none: the text says it).
    const raw: unknown = req.body?.chosen;
    const chosen = (Array.isArray(raw) ? raw : raw === undefined ? [] : [raw]).map((x) => String(x)).filter(Boolean);
    // Save picks, keep it open: these are the picks now, and the notebook stays active.
    if (req.body?.keep === '1') {
      const s = store(req);
      const running = s.entries(id, 1000).filter((e) => e.kind === 'option' && !e.ruledOut);
      for (const o of running) if (!!o.chosenAt !== chosen.includes(o.id)) s.choose(id, o.id, chosen.includes(o.id));
      const n = running.filter((o) => chosen.includes(o.id)).length;
      // Picks changed: a write-up says why these.
      const w = n ? rewriteAfterDecide(getContext(req.app.locals), id) : { started: false };
      res.redirect(303, back(id, n ? `Picked ${String(n)}. The notebook stays open.${w.started ? ' The write-up is being written again around them.' : ''}` : 'No picks now.'));
      return;
    }
    store(req).decide(id, str(req.body?.decision), 'you', chosen);
    reconcileStepCards(getContext(req.app.locals), id);
    const w = rewriteAfterDecide(getContext(req.app.locals), id);
    res.redirect(303, back(id, `Decided. The notebook is closed; reopen it any time.${w.started ? ' The write-up is being written again around your picks.' : ''}`));
  } catch (err) {
    res.redirect(303, back(id, err instanceof Error ? err.message : String(err)));
  }
});

/** Narrow: keep the picked options in the running, rule out the rest; the notebook stays open. */
notebooksRouter.post('/notebooks/:id/narrow', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try {
    const raw: unknown = req.body?.chosen;
    const keep = [...new Set((Array.isArray(raw) ? raw : raw === undefined ? [] : [raw]).map((x) => String(x)).filter(Boolean))];
    const before = store(req).entries(id, 1000).filter((e) => e.kind === 'option' && !e.ruledOut).length;
    const nb = store(req).narrow(id, keep, str(req.body?.decision), 'you');
    reconcileStepCards(getContext(req.app.locals), id);
    const next = nb.steps?.find((x) => x.status !== 'done');
    res.redirect(303, back(id, `Kept ${String(keep.length)}, ruled out ${String(before - keep.length)}.${next ? ` Next: ${next.title}.` : ''}`));
  } catch (err) {
    res.redirect(303, back(id, err instanceof Error ? err.message : String(err)));
  }
});

// Whether the page, brief and PDF show the TL;DR card: Auto (when it adds something), Always or Never.
notebooksRouter.post('/notebooks/:id/tldr-card', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const mode = str(req.body?.mode);
  if (mode !== 'auto' && mode !== 'always' && mode !== 'never') { res.redirect(303, back(id, 'Choose Auto, Always or Never.')); return; }
  try {
    store(req).setTldrCard(id, mode);
    res.redirect(303, back(id, mode === 'auto' ? 'The TL;DR card shows when it adds something: a chart or a photo.' : mode === 'always' ? 'The TL;DR card always shows.' : 'The TL;DR card is hidden. The TL;DR picture is still under Download / share.'));
  } catch (err) {
    res.redirect(303, back(id, err instanceof Error ? err.message : String(err)));
  }
});

notebooksRouter.post('/notebooks/:id/status', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const status = str(req.body?.status);
  if (status !== 'active' && status !== 'stopped') { res.redirect(303, back(id, 'Unknown status.')); return; }
  try {
    store(req).setStatus(id, status);
    reconcileStepCards(getContext(req.app.locals), id);
    res.redirect(303, back(id, status === 'active' ? 'Reopened.' : 'Stopped. Its pipeline won’t run until you reopen it.'));
  } catch (err) {
    res.redirect(303, back(id, err instanceof Error ? err.message : String(err)));
  }
});

/** Run the pipeline now (G2): each agent in order, then the keeper adds what's new. */
/** Add to notebook: file a finished run of one of its agents that ran elsewhere. */
notebooksRouter.post('/notebooks/:id/runs/:runId/add', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const out = addRunToNotebook(getContext(req.app.locals), id, String(req.params.runId));
  res.redirect(303, back(id, out.started ? 'Adding that run\'s results. They show up here in a minute or so.' : out.reason ?? 'It could not be added.'));
});

// Skip: a run of one of its agents that doesn't belong here stops being offered.
notebooksRouter.post('/notebooks/:id/runs/skip-all', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const nb = store(req).get(id);
  if (!nb) { res.redirect(303, '/notebooks'); return; }
  const n = skipUnfiledRuns(getContext(req.app.locals), nb, 'all');
  res.redirect(303, back(id, n ? `Skipped ${String(n)} run${n === 1 ? '' : 's'}. They won't be offered here again.` : 'Nothing to skip.'));
});

notebooksRouter.post('/notebooks/:id/runs/:runId/skip', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const nb = store(req).get(id);
  if (!nb) { res.redirect(303, '/notebooks'); return; }
  const n = skipUnfiledRuns(getContext(req.app.locals), nb, [String(req.params.runId)]);
  res.redirect(303, back(id, n ? 'Skipped. It won\'t be offered here again.' : 'That run isn\'t offered here.'));
});

/** A step's outcome, as the header flashes it (the conversation has the same words). */
const flashWords = (s: string) => s.replace(/\*\*/g, '');

notebooksRouter.post('/notebooks/:id/run', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const ctx = getContext(req.app.locals);
  // With steps still to do, Run works on the current one (Continue, Try again)
  // through the conversation's card for it; else the pipeline, as before.
  const nb = store(req).get(id);
  if (nb && hasOpenSteps(nb)) {
    const out = await actOnStep(ctx, id, 'start');
    res.redirect(303, back(id, flashWords(out.message)));
    return;
  }
  const out = startNotebookPipeline(ctx, id);
  res.redirect(303, back(id, out.started ? 'Running the pipeline. New entries show up here as each agent finishes.' : out.reason ?? 'It could not start.'));
});

/** Stop the step that's running (the header's Stop): it keeps what it found and offers Move on or Try again. */
notebooksRouter.post('/notebooks/:id/steps/stop', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const out = stopNotebookStep(getContext(req.app.locals), id);
  res.redirect(303, back(id, out.stopped ? 'Stopping the step. It keeps what it found; then you can move on or try again.' : out.reason ?? 'It could not stop.'));
});

/**
 * Move on from the current step short of its goal: it keeps what it found,
 * is marked done, and the next step starts (the header's Move on).
 */
notebooksRouter.post('/notebooks/:id/steps/move-on', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const out = await actOnStep(getContext(req.app.locals), id, 'move', { stepId: str(req.body?.step) || undefined });
  res.redirect(303, back(id, flashWords(out.message)));
});

/** Check (or source) the top N: a step you moved on from short works again on just the best options. */
notebooksRouter.post('/notebooks/:id/steps/:step/top', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const top = Number(req.body?.top);
  const ctx = getContext(req.app.locals);
  const out = focusStepOnTop(ctx, id, String(req.params.step), top);
  reconcileStepCards(ctx, id);
  res.redirect(303, back(id, out.started ? `Working on ${out.step!.title}, for the top ${String(Math.round(top))}.` : out.reason ?? 'It could not start.'));
});

/** Search again: a find step that's done runs once more for new options (sua says how many are new). */
notebooksRouter.post('/notebooks/:id/steps/:step/again', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const out = await actOnStep(getContext(req.app.locals), id, 'again', { stepId: String(req.params.step) });
  res.redirect(303, back(id, flashWords(out.message)));
});

/** Read the page too (ADR-0108): read the page its question named, then write the answer again with both halves. */
notebooksRouter.post('/notebooks/:id/read-page', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const out = readPageToo(getContext(req.app.locals), id);
  res.redirect(303, back(id, out.message));
});

/** Update all: Look, Search and Write again, in order, through the conversation; then what's new. */
notebooksRouter.post('/notebooks/:id/update', async (req: Request, res: Response) => {
  const id = String(req.params.id);
  const out = await actOnStep(getContext(req.app.locals), id, 'update');
  res.redirect(303, back(id, flashWords(out.message)));
});

/**
 * Talk to sua about this notebook: starts its conversation (or continues it)
 * with what you said; sua files it into the notebook as you go.
 */
// Ask a follow-up (the box at the foot of an answer): a new answer, asked in this one's conversation, so each links to the other.
notebooksRouter.post('/notebooks/:id/follow-up', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const nb = store(req).get(String(req.params.id));
  if (!nb) { res.redirect(303, '/notebooks'); return; }
  const question = str(req.body?.question).trim().slice(0, 2000);
  if (!question) { res.redirect(303, back(nb.id, 'Say what you want to find out next.', '#nb-follow')); return; }
  const threadId = notebookThread(ctx, nb);
  startAskedNotebook(ctx, { ask: `${question} (following up on “${nb.title}”)`, ...(threadId ? { threadId } : {}) });
  res.redirect(303, back(nb.id, 'Working out how to answer it (about a minute). It will be listed under Follow-ups here, and in this answer’s conversation.', '#nb-follow'));
});

notebooksRouter.post('/notebooks/:id/ask', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const s = store(req);
  const nb = s.get(String(req.params.id));
  const text = str(req.body?.text).trim().slice(0, 4000);
  if (!nb || !ctx.inboxStore || !text) {
    if (isAjax(req)) { res.status(nb ? 400 : 404).json({ error: nb ? 'Say something first.' : 'No such notebook.' }); return; }
    res.redirect(303, nb ? back(nb.id, 'Say something first.') : '/notebooks');
    return;
  }
  // "Next" from an option's page: go to the next one (the page sends where, after your grid filters).
  const fromOption = str(req.body?.option);
  const step = fromOption ? optionNavIntent(text) : undefined;
  if (step) {
    const entries = s.entries(nb.id, 1000);
    const sent = str(req.body?.[step]);
    const order = navOrder(nb, notebookWidgetData(nb, entries, widgetHistory(ctx, s)).notebook.options, fromOption);
    const to = sent && order.some((o) => o.id === sent && !o.out) ? sent : optionNeighbours(order, fromOption)[step]?.id;
    if (to) {
      const page = optionPage(nb.id, to);
      if (isAjax(req)) { res.setHeader('X-Navigate', page); res.status(204).end(); return; }
      res.redirect(303, page);
      return;
    }
  }
  const threadId = notebookThread(ctx, nb)!;
  const cur = ctx.inboxStore.get(threadId);
  if (cur && (cur.status === 'resolved' || cur.status === 'dismissed')) ctx.inboxStore.updateStatus(threadId, 'open');
  // Asked from an option's page: the message names it, and sua gets that option in focus.
  const optionId = str(req.body?.option);
  const option = optionId ? s.entries(nb.id, 1000).find((e) => e.id === optionId && e.kind === 'option') : undefined;
  setThreadOptionFocus(ctx, threadId, option?.id);
  // From its template page: sua drafts the template (notebook-template).
  // A file attached to it is filed on the notebook before sua's turn.
  const sent = takeAttachments(ctx, threadId, text);
  const said = ctx.inboxStore.addResponse(threadId, 'user', option ? `About “${shortName(option.title)}”: ${sent}` : str(req.body?.template) === '1' ? `About this notebook's template: ${sent}` : sent);
  publishInboxEvent(ctx, threadId, 'message:created', { responseId: said.id, role: 'user', body: said.body, createdAt: said.createdAt });
  inBackground(ctx, 'runTriageAgent', runTriageAgent(ctx, threadId).catch(() => { /* logged in helper */ }));
  publishInboxChanged(ctx, threadId, 'open');
  if (isAjax(req)) { res.setHeader('X-Inbox-Id', threadId); res.status(204).end(); return; }
  res.redirect(303, `/inbox/${encodeURIComponent(threadId)}`);
});

/** The notebook's sections alone, so its page can update as sua files things. */
// The data a notebook's widgets bind to (`/notebook/...`), the same shape for every notebook.
notebooksRouter.get('/notebooks/:id/data.json', (req: Request, res: Response) => {
  const s = store(req);
  const nb = s.get(String(req.params.id));
  if (!nb) { res.status(404).json({ error: 'No such notebook.' }); return; }
  res.json(notebookViewData(nb, s.entries(nb.id, 500), s));
});

// The shortlist as a spreadsheet; ?all=1 adds ruled-out options with why.
/**
 * A notebook's brief as a page of HTML: the shortlist brief, or the page drawn
 * for the notebook (a meeting briefing prints as that page). `embed`: its
 * pictures inside it (a saved file or a PDF can't load them from the
 * dashboard). `print`: it opens the browser's print dialog.
 */
function briefPage(req: Request, s: NotebookStore, nb: Notebook, o: { embed: boolean; print: boolean; mode?: 'light' | 'dark'; charts?: ReadonlyMap<string, string> }): { page: string; full: boolean; latest: boolean; withNew: boolean } {
  const ctx = getContext(req.app.locals);
  // ?full=1: the extended brief, each option in full after the summary.
  const full = req.query.full === '1';
  const entries = s.entries(nb.id, 1000);
  // ?latest=1: only the options the last run found for the first time.
  const latest = req.query.latest === '1';
  // ?new=1: what's new since the last run, at the top. Left out unless asked: the brief is where the notebook stands.
  const withNew = req.query.new === '1';
  // The dashboard's look: its brand theme, in your mode (?theme=light|dark; the share links pass yours).
  const dataDir = (req.app.locals as { dataDir?: string }).dataDir;
  const mode = o.mode ?? (req.query.theme === 'light' || req.query.theme === 'dark' ? req.query.theme : undefined);
  const theme = briefTheme(dataDir ? loadBrandTheme(dataDir) : undefined, mode);
  // Pictures added to it (an agent's artboard): carried in the file when it's a download, linked on screen.
  const added = answerPictures(ctx, s, nb, entries, !!o.embed);
  // A page drawn for the notebook (a meeting briefing) prints as that page; a shortlist, as the shortlist brief.
  const page = briefIsPage(nb) && !latest
    ? renderPageBrief({ nb, entries, history: widgetHistory(ctx, s), theme, ...(withNew ? { whatsNew: true } : {}), ...(o.charts?.size ? { charts: o.charts } : {}), ...(full ? { full: true } : {}), ...(o.print ? { print: true } : {}), ...(o.embed ? { pictures: embeddedPictures(s, nb, entries), aboutPicture: embeddedAboutPicture(s, nb) } : {}), ...(added.length ? { added } : {}) })
    : renderNotebookBrief({ nb, entries, history: widgetHistory(ctx, s), theme, ...(full ? { full: true } : {}), ...(latest ? { latest: true } : {}), ...(o.print ? { print: true } : {}), ...(o.embed ? { pictures: embeddedPictures(s, nb, entries), aboutPicture: embeddedAboutPicture(s, nb) } : {}), ...(added.length ? { added } : {}) });
  return { page, full, latest, withNew };
}

/** A file name from a notebook's title, as you'd name it yourself ("Choose batteries for a 2000 EZGO TXT"), safe on any disk. */
const titleFileName = (title: string): string => title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'Notebook';
/** Content-Disposition for a download: an ASCII name every browser takes, and the real one (RFC 5987) for those that read it. */
const attachment = (name: string): string => `attachment; filename="${name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, "'")}"; filename*=UTF-8''${encodeURIComponent(name)}`;

/**
 * Said at the top of the brief when the PDF couldn't be made (screen only;
 * it never prints). Self-contained: the PDF link saves what it gets, so this
 * page may be opened from a file.
 */
const NO_PDF_NOTE = `<div class="no-pdf" role="status" style="font:14px/1.5 system-ui,sans-serif;margin:0 0 24px;padding:14px 16px;border:1px solid #b45309;border-radius:8px;background:rgba(180,83,9,0.1)">
<style>@media print{.no-pdf{display:none!important}}</style>
<strong>sua couldn't make the PDF here, so this is the print view.</strong>
Its headless browser didn't start, which usually means a new version needs its browser downloaded: run <code>npx playwright install chromium</code> where sua runs, then press PDF again.
To get a PDF now, <button type="button" onclick="print()" style="font:inherit;padding:2px 10px;border:1px solid currentColor;border-radius:6px;background:transparent;color:inherit;cursor:pointer">Print</button> and choose Save as PDF.
</div>`;

/** A notebook as a brief to share: one self-contained page (?download=1 saves it). */
notebooksRouter.get('/notebooks/:id/brief.html', async (req: Request, res: Response) => {
  const s = store(req);
  const nb = s.get(String(req.params.id));
  if (!nb) { res.status(404).type('text/plain').send('No such notebook.'); return; }
  // Opened here, pictures load from the dashboard; a saved file carries its own.
  const download = req.query.download === '1';
  // Sent here because the PDF couldn't be made: it says so (on screen only) in place of opening the print dialog unasked.
  const noPdf = req.query.nopdf === '1' && !download;
  // Its charts drawn as pictures first, so the page, the saved file and the PDF show them (ADR-0091).
  const charts = briefIsPage(nb) ? await briefChartPictures(nb, s.entries(nb.id, 1000), widgetHistory(getContext(req.app.locals), s)).catch(() => new Map<string, string>()) : undefined;
  const made = briefPage(req, s, nb, { embed: download || noPdf, print: req.query.print === '1' && !download && !noPdf, ...(charts ? { charts } : {}) });
  const { full, latest } = made;
  const page = noPdf ? made.page.replace(/<body[^>]*>/, (m) => `${m}${NO_PDF_NOTE}`) : made.page;
  const name = `${nb.id.replace(/[^a-z0-9-]/gi, '').slice(0, 80) || 'notebook'}-brief${latest ? '-new' : ''}${full ? '-extended' : ''}.html`;
  res.set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', ...(download ? { 'Content-Disposition': `attachment; filename="${name}"` } : {}) }).send(page);
});

/**
 * The brief as a PDF file, ready to send: made here with a headless browser,
 * so it has none of what a print dialog adds (the print time, this
 * dashboard's address on every page), its pictures inside it, and a small
 * footer with the title, the date and the page number. Named after the
 * notebook. ?full=1 and ?latest=1 as for the brief; ?paper=a4 for A4
 * (Letter otherwise). No browser here: the brief opens as its print view,
 * saying the PDF couldn't be made and how to get one.
 */
notebooksRouter.get('/notebooks/:id/brief.pdf', async (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const s = store(req);
  const nb = s.get(String(req.params.id));
  if (!nb) { res.status(404).type('text/plain').send('No such notebook.'); return; }
  const charts = briefIsPage(nb) ? await briefChartPictures(nb, s.entries(nb.id, 1000), widgetHistory(getContext(req.app.locals), s)).catch(() => new Map<string, string>()) : undefined;
  const { page, full, latest, withNew } = briefPage(req, s, nb, { embed: true, print: false, mode: 'light', ...(charts ? { charts } : {}) });
  const date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const opts = { footer: `${nb.title} · ${date}`, paper: req.query.paper === 'a4' ? 'A4' as const : 'Letter' as const };
  const out = await (ctx.notebookPdf ?? htmlToPdf)(page, opts);
  if (!out.available) {
    console.warn(`[notebooks] brief PDF not made for ${nb.id}: ${out.reason}`);
    const qs = [full ? 'full=1' : '', latest ? 'latest=1' : '', withNew ? 'new=1' : '', 'nopdf=1', 'theme=light'].filter(Boolean).join('&');
    res.redirect(303, `/notebooks/${encodeURIComponent(nb.id)}/brief.html?${qs}`);
    return;
  }
  const name = `${titleFileName(nb.title)}${latest ? ' (new)' : ''}${full ? ' (extended)' : ''}.pdf`;
  res.set({ 'Content-Type': 'application/pdf', 'Content-Length': String(out.data.length), 'Cache-Control': 'private, no-store', 'Content-Disposition': attachment(name) }).send(out.data);
});

/** TL;DR pictures kept in memory at most (ctx.tldrPngs: by what each was made from, the card's whole page; newest last). */
const TLDR_PNGS_KEPT = 16;

/** The TL;DR card as a page: `embed`, its lead's picture inside it (a picture made from it can't load one from the dashboard). */
function tldrPage(req: Request, s: NotebookStore, nb: Notebook, embed: boolean): { page: string; width: number } {
  const ctx = getContext(req.app.locals);
  const entries = s.entries(nb.id, 1000);
  const dataDir = (req.app.locals as { dataDir?: string }).dataDir;
  const mode = req.query.theme === 'dark' ? 'dark' : 'light';
  // Who it's about, pictured: the person's photo, else their company's logo or photo.
  const kept = nb.about ? s.aboutPhotos(nb.id) : new Set<string>();
  const who = nb.about?.person?.name && kept.has('person') ? 'person' as const : nb.about?.company?.name && !nb.about?.person?.name && kept.has('company') ? 'company' as const : undefined;
  const path = who ? `/notebooks/${encodeURIComponent(nb.id)}/about/${who}/photo` : undefined;
  const src = path ? (embed ? embeddedAboutPicture(s, nb)(path) : path) : undefined;
  const aboutPicture = who && src ? { src, ...(s.aboutPhoto(nb.id, who)?.kind === 'logo' ? { logo: true } : {}) } : undefined;
  // How it's drawn: as asked by address (?size=&tone=&layout=, to try one without keeping it), else the notebook's redraw, else the standard picture (?standard=1 forces that).
  const tried = ['size', 'tone', 'layout', 'parts', 'bars', 'headline', 'takeaway', 'picture'].some((k) => req.query[k] !== undefined);
  const spec = req.query.standard === '1' ? undefined : tried
    ? cleanTldrSpec({ ...(nb.tldr ?? {}), ...Object.fromEntries(['size', 'tone', 'layout', 'picture', 'headline', 'takeaway'].filter((k) => typeof req.query[k] === 'string').map((k) => [k, req.query[k]])), ...(typeof req.query.parts === 'string' ? { parts: req.query.parts.split(',') } : {}), ...(typeof req.query.bars === 'string' ? { bars: Number(req.query.bars) } : {}) })
    : nb.tldr;
  // The picture chosen for the notebook leads its photos (inside the picture when it's made into a file).
  const chosenPath = chosenPhotoPath(nb);
  const chosen = chosenTldrPhoto(nb, chosenPath ? (embed ? embeddedAboutPicture(s, nb)(chosenPath) : chosenPath) : undefined);
  // The newest picture added to the answer (an artboard drawn for it) joins its photos; it leads when it's newer than the chosen one.
  const illustrations = tldrIllustrationsOf(freshPictures(nb, answerPictures(ctx, s, nb, entries, embed)));
  const page = renderNotebookTldr({ nb, entries, history: widgetHistory(ctx, s), theme: briefTheme(dataDir ? loadBrandTheme(dataDir) : undefined, mode), pictures: embed ? embeddedPictures(s, nb, entries) : (o) => o.image, ...(aboutPicture ? { aboutPicture } : {}), ...(chosen ? { chosen } : {}), ...(illustrations.length ? { illustrations } : {}), ...(spec ? { spec } : {}) });
  return { page, width: TLDR_SIZES[spec?.size ?? 'standard'].width };
}

/**
 * What the picture says now, for sua to compose around: its words and
 * numbers, and which pictures there are (their addresses stand in for them,
 * so a card leads with a picture only when there is one).
 */
function redrawCard(ctx: ReturnType<typeof getContext>, s: NotebookStore, nb: Notebook): TldrData {
  const kept = nb.about ? s.aboutPhotos(nb.id) : new Set<string>();
  const who = nb.about?.person?.name && kept.has('person') ? 'person' as const : nb.about?.company?.name && !nb.about?.person?.name && kept.has('company') ? 'company' as const : undefined;
  const entries = s.entries(nb.id, 1000);
  const illustrations = tldrIllustrationsOf(freshPictures(nb, answerPictures(ctx, s, nb, entries, false)));
  return tldrData(nb, entries, widgetHistory(ctx, s), (o) => o.image, who ? { src: 'kept', ...(s.aboutPhoto(nb.id, who)?.kind === 'logo' ? { logo: true } : {}) } : undefined, nb.photo ? { src: 'chosen', credit: 'chosen', name: nb.photo.alt ?? nb.title } : undefined, illustrations);
}

/** The Redraw page: the picture as it is, and a box to say how you'd like it drawn. */
notebooksRouter.get('/notebooks/:id/tldr', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const s = store(req);
  const nb = s.get(String(req.params.id));
  if (!nb) { res.status(404).redirect(303, `/notebooks?flash=${encodeURIComponent('No such notebook.')}`); return; }
  const state = tldrRedrawState(ctx, nb.id);
  const poster = posterState(ctx, nb.id);
  // How the last one ended is said once.
  clearTldrRedraw(ctx, nb.id);
  clearPosterState(ctx, nb.id);
  const prefer = tldrPreferenceWords(tldrPreferenceFor(nb, redrawCard(ctx, s, nb)));
  const can = posterInputs(nb, undefined, s.entries(nb.id, 1000));
  // The poster that's the picture now (the newest picture, leading the card), and when it was drawn.
  const lead = redrawCard(ctx, s, nb).photos?.[0];
  const leads = lead?.poster && lead.at ? new Date(lead.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : undefined;
  // A poster drawn before the answer was rewritten: it's kept under Pictures, but no longer leads.
  const all = answerPictures(ctx, s, nb, s.entries(nb.id, 1000), false);
  const stale = !leads && all.some((p) => p.agentId === ANSWER_POSTER_ID) && freshPictures(nb, all).every((p) => p.agentId !== ANSWER_POSTER_ID);
  res.type('html').send(renderTldrRedraw({ nb, prefer, ...(state && state.status !== 'done' ? { state } : {}), poster: { ...('reason' in can ? { cant: can.reason } : can.page ? { page: can.page } : {}), ...(poster && poster.status !== 'done' ? { state: poster } : {}), ...(leads ? { leads: `on ${leads}` } : {}), ...(stale ? { stale: true } : {}) }, undos: s.tldrUndos(nb.id), flash: parseFlash(req) }));
});

/** Whether a redraw is under way (the Redraw page polls this, and reloads when it's over). */
notebooksRouter.get('/notebooks/:id/tldr/state', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const state = tldrRedrawState(ctx, String(req.params.id));
  const poster = posterState(ctx, String(req.params.id));
  res.json({ status: state?.status === 'working' || poster?.status === 'working' ? 'working' : state?.status ?? poster?.status ?? 'idle' });
});

/** Draw the answer's poster (in the background, within the question's budget); the page shows it working. */
notebooksRouter.post('/notebooks/:id/tldr/poster', (req: Request, res: Response) => {
  const id = String(req.params.id);
  const out = startAnswerPoster(getContext(req.app.locals), id);
  res.redirect(303, `/notebooks/${encodeURIComponent(id)}/tldr${out.started ? '' : `?flash=${encodeURIComponent(out.reason ?? 'sua couldn\'t start a poster.')}`}`);
});

/** Ask sua to redraw the picture (in the background); the page shows it working. */
notebooksRouter.post('/notebooks/:id/tldr/redraw', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const s = store(req);
  const id = String(req.params.id);
  const nb = s.get(id);
  const to = (msg?: string) => `/notebooks/${encodeURIComponent(id)}/tldr${msg ? `?flash=${encodeURIComponent(msg)}` : ''}`;
  if (!nb) { res.redirect(303, `/notebooks?flash=${encodeURIComponent('No such notebook.')}`); return; }
  const ask = str(req.body?.ask).trim();
  if (!ask) { res.redirect(303, to('Say how you want it drawn.')); return; }
  // "Make it an annotated poster": that's the poster (a marked-up page), not a redraw; say why when there can't be one.
  if (asksForPoster(ask)) {
    const out = startAnswerPoster(ctx, nb.id);
    res.redirect(303, to(out.started ? undefined : `${out.reason ?? 'sua couldn\'t start a poster.'}`));
    return;
  }
  const started = startTldrRedraw(ctx, nb.id, redrawCard(ctx, s, nb), ask);
  res.redirect(303, started ? to() : to('sua is already redrawing it. Ask again when it\'s done.'));
});

notebooksRouter.post('/notebooks/:id/tldr/undo', (req: Request, res: Response) => {
  const id = String(req.params.id);
  let done = false;
  try { done = store(req).undoTldr(id); } catch { /* no such notebook */ }
  res.redirect(303, `/notebooks/${encodeURIComponent(id)}/tldr?flash=${encodeURIComponent(done ? 'Put back the picture from before.' : 'Nothing to undo.')}`);
});

notebooksRouter.post('/notebooks/:id/tldr/reset', (req: Request, res: Response) => {
  const id = String(req.params.id);
  try { store(req).setTldr(id, null); } catch { /* no such notebook */ }
  res.redirect(303, `/notebooks/${encodeURIComponent(id)}/tldr?flash=${encodeURIComponent('Back to the standard picture. Undo brings the redrawn one back.')}`);
});

/** A notebook's TL;DR, as a page: the card the picture is made from. */
notebooksRouter.get('/notebooks/:id/tldr.html', (req: Request, res: Response) => {
  const s = store(req);
  const nb = s.get(String(req.params.id));
  if (!nb) { res.status(404).type('text/plain').send('No such notebook.'); return; }
  res.set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store' }).send(tldrPage(req, s, nb, false).page);
});

/**
 * A notebook's TL;DR as a picture to share (a PNG, twice the card's width so
 * it stays sharp): the best lead, the numbers that sum it up and the options
 * as ranked bars, from the notebook's own data. ?download=1 saves it, named
 * after the notebook; ?theme=dark for the dark card. No browser here: the
 * card opens as a page instead.
 */
notebooksRouter.get('/notebooks/:id/tldr.png', async (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const s = store(req);
  const nb = s.get(String(req.params.id));
  if (!nb) { res.status(404).type('text/plain').send('No such notebook.'); return; }
  const { page, width } = tldrPage(req, s, nb, true);
  // The same picture asked for again (a notebook page that leads with it redraws every few seconds) comes from memory, not a new browser.
  const key = createHash('sha1').update(page).digest('hex');
  const tldrPngs = (ctx.tldrPngs ??= new Map());
  const hit = tldrPngs.get(key);
  const out = hit ? { available: true as const, data: hit } : await (ctx.notebookPng ?? htmlToPng)(page, { width, scale: 2, selector: '.tl' });
  if (out.available && !hit) {
    tldrPngs.set(key, out.data); if (tldrPngs.size > TLDR_PNGS_KEPT) tldrPngs.delete(tldrPngs.keys().next().value as string);
    // The standard picture (light, nothing tried by address) is kept, for what can't draw it: sua's MCP App shows it in Claude.
    if (Object.keys(req.query).every((k) => k === 'v' || k === 'download')) { try { s.saveTldrPng(nb.id, out.data); } catch { /* it's drawn again next time */ } }
  }
  // No browser here: the card as a page, drawn the same way (the address's own choices carried over).
  if (!out.available) { const qs = new URLSearchParams(req.query as Record<string, string>); qs.delete('download'); res.redirect(303, `/notebooks/${encodeURIComponent(nb.id)}/tldr.html${qs.toString() ? `?${qs.toString()}` : ''}`); return; }
  // With ?v= (a page's picture, whose address changes when it does) the browser may keep it for a while.
  res.set({ 'Content-Type': 'image/png', 'Content-Length': String(out.data.length), 'Cache-Control': typeof req.query.v === 'string' && req.query.download !== '1' ? 'private, max-age=300' : 'private, no-store', ...(req.query.download === '1' ? { 'Content-Disposition': attachment(`${titleFileName(nb.title)} (TLDR).png`) } : {}) }).send(out.data);
});

notebooksRouter.get('/notebooks/:id/shortlist.csv', (req: Request, res: Response) => {
  const s = store(req);
  const nb = s.get(String(req.params.id));
  if (!nb) { res.status(404).type('text/plain').send('No such notebook.'); return; }
  const options = notebookViewData(nb, s.entries(nb.id, 1000), s).notebook.options;
  // Which rows: ?rows=chosen|running|all (all=1 is the older spelling); else
  // the final set once you've decided, the ones in the running before.
  // ?ids=a,b,c keeps just those: the shortlist as you filtered it.
  // ?rows=new: the ones in the running the last run found for the first time.
  const asked = String(req.query.rows ?? (req.query.all === '1' ? 'all' : ''));
  const fresh = asked === 'new';
  const decidedSet = nb.status === 'decided' && options.some((o) => o.chosen && !o.ruledOut);
  const rows = asked === 'chosen' || asked === 'running' || asked === 'all' ? asked : fresh ? 'running' : decidedSet ? 'chosen' : 'running';
  const ids = fresh ? options.filter((o) => o.added === 'new').map((o) => o.id)
    : typeof req.query.ids === 'string' && req.query.ids ? req.query.ids.split(',').slice(0, 500) : undefined;
  const csv = notebookCsv(nb, options, { rows, ...(ids ? { ids } : {}) });
  const name = `${nb.id.replace(/[^a-z0-9-]/gi, '').slice(0, 80) || 'notebook'}-${fresh ? 'new' : ids ? 'selection' : rows === 'all' ? 'all' : rows === 'chosen' ? 'chosen' : 'shortlist'}.csv`;
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'private, no-store' }).send(csv);
});

notebooksRouter.get('/notebooks/:id/main', (req: Request, res: Response) => {
  const ctx = getContext(req.app.locals);
  const s = store(req);
  const nb = s.get(String(req.params.id));
  if (!nb) { res.status(404).end(); return; }
  const entries = s.entries(nb.id);
  const surface = SurfaceStore.fromHandle(ctx.runStore.databaseHandle()).current(`notebook:${nb.id}`);
  res.setHeader('X-Notebook-Entries', String(entries.length));
  // Changes that don't add an entry (a move, a ruling) still redraw the page.
  // Setup finishing also redraws (the note goes away).
  const settingUp = setupRunning(ctx, nb.id);
  res.setHeader('X-Notebook-Changed', `${(s.get(nb.id) ?? nb).updatedAt}${settingUp ? '+setup' : ''}`);
  // The talk box follows the notebook: its next-step hint and ghost text.
  const step = nextStep(s.get(nb.id) ?? nb, entries);
  res.setHeader('X-Notebook-Hint', encodeURIComponent(step.hint));
  res.setHeader('X-Notebook-Placeholder', encodeURIComponent(step.placeholder));
  // The header's steps (what runs, what waits on you): the page reloads when they change.
  res.setHeader('X-Notebook-Steps', stepsKey(ctx, s.get(nb.id) ?? nb));
  // What's live (waiting on you, sua replying, a step running): the page redraws its bar and Talk card when it changes.
  const running = pipelineRunning(ctx, nb.id);
  const live = notebookLive(ctx, s.get(nb.id) ?? nb, running ? { step: running.step, of: running.of, startedAt: running.startedAt } : undefined, []);
  res.setHeader('X-Notebook-Live', encodeURIComponent(notebookLiveKey(live)));
  res.setHeader('X-Notebook-Waiting', live.talk?.state === 'waiting' ? encodeURIComponent(live.talk.kind === 'step' ? `Your step: ${live.talk.text}` : live.talk.text) : '');
  res.type('html').send(renderNotebookMain(nb, compileSurface(surface.doc, notebookEntryItems(nb, entries)), entries, widgetHistory(ctx, s), settingUp, !!running, s.pictureNoteIds(nb.id)));
});
