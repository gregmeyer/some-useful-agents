/**
 * The brief of a notebook whose page was drawn for it (a meeting briefing, a
 * report): its own page, in its order and treatments, as one self-contained
 * file to share or print. Each part of the page prints as plain HTML (no
 * scripts): a cover, ruled facts, the agenda with its numerals, what they
 * said, tables and lists in full where the page cuts them short. The
 * extended brief adds everything behind it: every quote with its source,
 * every fact with its page, each option in full. A shortlist keeps the
 * shortlist brief (notebook-brief.ts).
 */
import { briefTheme, type BriefTheme } from '../lib/brief-theme.js';
import { meetingWhenWords } from '../lib/notebook-edit.js';
import { printValue } from '../lib/a2ui-print-values.js';
import { agentFunctionValue } from '../lib/a2ui-agent-functions.js';
import { kindLine, looksLikeRubric, notebookGivenLinks, resolveNotebookLayout, runbookPhases, resolvePointer, splitNotebookHeader, isRange, type Notebook, type NotebookEntry, type NotebookField, type ViewComponent, type NotebookViewOption, answerCitedIds } from '@some-useful-agents/core';
import { formatFieldValue } from '../lib/field-format.js';
import { html, render, unsafeHtml, type SafeHtml } from './html.js';
import { notebookLayoutFlags, notebookLayoutValues, notebookWidgetData, emptyPartsGo, drawnNotebookLayout, type NotebookWidgetHistory } from '../lib/notebook-widgets.js';
import { optionInFull, type BriefPicture } from './notebook-brief.js';
import { chosenPhotoPath, chosenTldrPhoto, showsTldrCard, tldrCard, tldrData, tldrIllustrationsOf, TLDR_CSS } from './notebook-tldr.js';
import type { NotebookOptionHistory } from '../lib/notebook-option.js';
import { whatsNew, whatsNewLines } from '../lib/notebook-whats-new.js';
import { saidLike } from '../lib/notebook-clean.js';
import { briefColophon, briefHead, briefPage, briefSources, noteMarks, SourceNotes, traceTag, briefPictures, type BriefAddedPicture } from './brief-document.js';

/** Whether a notebook's brief is its drawn page (not the shortlist). */
export function briefIsPage(nb: Pick<Notebook, 'layout'>): boolean {
  return !!nb.layout && nb.layout.preset !== 'shortlist';
}

type Data = ReturnType<typeof notebookWidgetData>;

const isUrl = (u: unknown): u is string => typeof u === 'string' && /^https?:\/\//i.test(u);
const site = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const fmtDate = (d: Date) => d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
const boldOnly = (s: string): SafeHtml => html`${s.split(/\*\*([^*\n]+)\*\*/).map((part, i) => (i % 2 ? html`<strong>${part}</strong>` : html`${part}`)) as unknown as SafeHtml[]}`;
const monogram = (name: string) => name.normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
const text = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const items = (v: unknown): Array<Record<string, unknown> & { text: string }> => list(v)
  .map((x) => (typeof x === 'string' ? { text: x } : x && typeof x === 'object' ? { ...(x as Record<string, unknown>), text: text((x as { text?: unknown; label?: unknown }).text ?? (x as { label?: unknown }).label) } : { text: '' }))
  .filter((x) => x.text);

/** An answer's diagram, as laid out (answer-art.ts), in plain HTML: bars on a month axis, a split bar, numbered boxes. */
function briefDiagram(raw: unknown): SafeHtml {
  const d = (raw ?? {}) as { type?: unknown; rungs?: unknown; axis?: unknown; parts?: unknown; total?: unknown; nodes?: unknown };
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.min(100, x)) : 0);
  if (d.type === 'ladder') {
    return html`<div class="lad">${(list(d.rungs) as Array<{ label?: unknown; left?: unknown; width?: unknown; note?: unknown }>).map((r) => html`<div class="lad-row"><span class="lad-lab">${text(r.label)}</span><span class="lad-track"><i style="left:${String(n(r.left))}%;width:${String(n(r.width))}%"></i></span><span class="fine">${text(r.note)}</span></div>`) as unknown as SafeHtml[]}
      <div class="lad-axis">${(list(d.axis) as Array<{ at?: unknown; label?: unknown }>).map((t) => html`<span style="left:${String(n(t.at))}%">${text(t.label)}</span>`) as unknown as SafeHtml[]}</div></div>`;
  }
  if (d.type === 'split') {
    const parts = list(d.parts) as Array<{ label?: unknown; width?: unknown; amount?: unknown; note?: unknown }>;
    return html`<div class="split"><div class="split-bar">${parts.map((x) => html`<i style="width:${String(n(x.width))}%"></i>`) as unknown as SafeHtml[]}</div>
      <ul class="plain">${parts.map((x) => html`<li><b>${text(x.amount)}</b> ${text(x.label)}${text(x.note) ? html` <span class="muted">${text(x.note)}</span>` : html``}</li>`) as unknown as SafeHtml[]}</ul><p class="fine">Total ${text(d.total)}</p></div>`;
  }
  if (d.type === 'flow') return html`<ol class="steps flow">${(list(d.nodes) as Array<{ label?: unknown; note?: unknown }>).map((x) => html`<li><b>${text(x.label)}</b>${text(x.note) ? html` <span class="muted">${text(x.note)}</span>` : html``}</li>`) as unknown as SafeHtml[]}</ol>`;
  return html``;
}

/** A note that ends with the question to ask, as [the note, the question]; no question, the note alone. Pure. */
export function splitAsk(note: string): [string, string] {
  const m = /^([\s\S]*?)\s*\bAsk:\s+(\S[\s\S]*)$/.exec(note);
  return m ? [m[1].trim(), m[2].trim()] : [note.trim(), ''];
}

/** A link as words: the site and its path ("linkedin.com/in/steven-gelley"). */
const linkWords = (u: string) => { try { const x = new URL(u); return `${x.hostname.replace(/^www\./, '')}${x.pathname.replace(/\/+$/, '')}`; } catch { return u; } };

/** Up to `n` quotes, in their order, one per theme (group) before a second from any. Pure. */
export function briefQuotes<T extends { group?: unknown }>(all: readonly T[], n: number): T[] {
  const picked = new Set<number>();
  for (let round = 0; picked.size < Math.min(n, all.length); round++) {
    const seen = new Map<string, number>();
    all.forEach((q, i) => {
      const g = typeof q.group === 'string' ? q.group : '';
      const k = (seen.get(g) ?? 0) + 1;
      seen.set(g, k);
      if (picked.size < n && k === round + 1) picked.add(i);
    });
  }
  return all.filter((_, i) => picked.has(i));
}

interface Printing {
  byId: Map<string, ViewComponent>;
  data: Data;
  full: boolean;
  /** A kept picture of who it's about, as the file can carry it (embedded when saved). */
  about: (src: string) => string | undefined;
  /** The notebook's TL;DR picture as a card (a Picture part): drawn here, since a saved page can't load the image. */
  tldr: () => SafeHtml;
  /** An option's picture as the file can carry it (embedded when saved); undefined when it has none. */
  pic: (o: NotebookViewOption) => string | undefined;
  /** The brief's numbered sources: what a part cites is listed once at the end. */
  notes: SourceNotes;
  /** An agent function's answer, from this notebook (findOptions, optionFacts; ADR-0088). */
  agent?: (name: string, args: Record<string, unknown>) => unknown;
  /** Its charts drawn as pictures (an SVG image's data: URI), by component id (lib/brief-charts.ts). */
  charts?: ReadonlyMap<string, string>;
}

/**
 * The lead's small picture: the drawing sua made of what it's about, or (a
 * briefing on a subject) a picture from one of its sources, as the file can
 * carry it. Nothing for anything else.
 */
function calloutArt(p: Printing, image: string): SafeHtml {
  if (/^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+$/.test(image)) return html`<img class="art" src="${image}" alt="">`;
  const o = image ? (p.data.notebook.options as unknown as NotebookViewOption[]).find((x) => x.image === image) : undefined;
  const src = o ? p.pic(o) : undefined;
  return src ? html`<img class="art is-photo" src="${src}" alt="">` : html``;
}

/** A prop's value: a literal, or bound to the notebook's data. */
function val(p: Printing, v: unknown): unknown {
  // A binding ({ path } or { "@path" }) or a function call (formatString, join, count, findOptions…), worked out as the page does (ADR-0091).
  return printValue(v, { data: p.data, ...(p.agent ? { agent: p.agent } : {}) });
}

function kids(c: ViewComponent): string[] {
  return [...(Array.isArray(c.children) ? c.children as string[] : []), ...(typeof c.child === 'string' ? [c.child] : [])];
}

export type BriefSection = { key?: unknown; title?: unknown; kind?: unknown; role?: unknown; inStep?: unknown; items?: unknown; columns?: unknown; rows?: unknown; note?: unknown; body?: unknown; label?: unknown; lang?: unknown; diagram?: unknown; caption?: unknown; refs?: unknown };

/** A field's number: a number, a numeric string, or a range's midpoint. */
function briefNumber(v: unknown): number | undefined {
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (isRange(v)) return (v.min + v.max) / 2;
  if (typeof v === 'string' && v.trim()) { const n = Number(v.replace(/[$,%\s]/g, '').replace(/[a-zA-Z]+$/, '')); return Number.isFinite(n) ? n : undefined; }
  return undefined;
}

type Cited = { label: string; url?: string };
/** A ref as a source to cite: its name, and its address when that is a page outside (not the notebook's own page for an option). */
const citedRef = (r: unknown): Cited => { const x = (r ?? {}) as { label?: unknown; href?: unknown }; return { label: text(x.label), ...(isUrl(x.href) ? { url: x.href } : {}) }; };

/** One written part: steps numbered, a table (as a grid, or as ruled decision rows when `rubric`), a diagram, a paragraph; each with where it comes from. The shortlist brief prints a write-up's parts with it too. */
export function briefPart(x: BriefSection, rubricOpt: boolean | 'auto', notes?: SourceNotes, style?: unknown): SafeHtml {
  const rubric = rubricOpt === true || (rubricOpt === 'auto' && looksLikeRubric(list(x.columns).map(text)));
  // What a line rests on: each by name, and by its address when it's a page outside (an option is named; its page is found by its name).
  const from = (y: unknown): Cited[] => list((y as { refs?: unknown })?.refs).map((r) => citedRef(r)).filter((r) => r.label);
  // Where a line comes from: numbered notes in a document, the names in brackets without one.
  const cited = (refs: Cited[]): SafeHtml => (!refs.length ? html`` : notes ? noteMarks(notes, refs) : html` <span class="fine">(${refs.map((r) => r.label).join(', ')})</span>`);
  if (style === 'runbook' && x.kind === 'steps') {
    // A runbook's steps as cards on paper, grouped by phase (ADR-0097): the number large, a box to tick, how, the part to copy where it's used, ✓ what you'll see, and if you're stuck, small; a card never splits across pages.
    const all = items(x.items);
    const card = (it: (typeof all)[number], n: number) => {
      const y = it as Record<string, unknown>;
      const copy = y.copyPart && typeof y.copyPart === 'object' ? briefPart(y.copyPart as BriefSection, false, notes) : html``;
      return html`<li><span class="rb__n">${String(n)}</span><div><p class="rb__t"><span class="rb__box" aria-hidden="true"></span><b>${boldOnly(it.text)}</b>${text(y.time) ? html` <span class="fine">· ${text(y.time)}</span>` : html``}${y.advice ? html` <span class="mark">advice</span>` : html``}${cited(from(it))}</p>${text(it.detail) ? html`<p class="muted">${boldOnly(text(it.detail))}</p>` : html``}${text(y.how) ? html`<p>${boldOnly(text(y.how))}</p>` : html``}${copy}${text(y.see) ? html`<p class="rb__see"><b>\u2713</b> ${boldOnly(text(y.see))}</p>` : html``}${text(y.ifNot) ? html`<p class="rb__stuck"><b>Stuck?</b> ${boldOnly(text(y.ifNot))}</p>` : html``}</div></li>`;
    };
    const groups = runbookPhases(all.map((it) => ({ ...it, phase: text((it as Record<string, unknown>).phase) || undefined })));
    const span = (g: (typeof groups)[number]) => (g.steps.length === 1 ? `step ${String(g.steps[0].n)}` : `steps ${String(g.steps[0].n)}–${String(g.steps[g.steps.length - 1].n)}`);
    return html`<p class="rb__progress"><span class="rb__blank"></span> of ${String(all.length)} done</p>${groups.map((g) => html`${g.phase ? html`<h4 class="rb__phase">${g.phase} <span>· ${span(g)}</span></h4>` : html``}<ol class="rb">${g.steps.map(({ item, n }) => card(item, n)) as unknown as SafeHtml[]}</ol>`) as unknown as SafeHtml[]}`;
  }
  if (style === 'runbook' && x.kind === 'table' && x.role === 'trouble' && list(x.columns).length >= 2) {
    // What goes wrong: what you see, then the fix, the likely cause beneath.
    const cols = list(x.columns).map(text);
    const fi = ((i) => (i > 0 ? i : cols.length - 1))(cols.findIndex((k) => /\b(fix|fixes|what to do|do this|solution|try|remedy)\b/i.test(k)));
    const other = cols.findIndex((_, i) => i !== 0 && i !== fi);
    return html`<div class="rubric">${(list(x.rows) as Array<{ cells?: unknown }>).map((r) => { const cells = list(r.cells).map(text); const cause = cells.filter((c, i) => i !== 0 && i !== fi && c); return html`<div class="rubric__row"><b>${boldOnly(cells[0] ?? '')}</b><div><span class="rubric__then">\u2192 ${boldOnly(cells[fi] ?? '')}</span>${cause.length ? html`<span class="muted"> · ${other >= 0 ? `${cols[other]}: ` : ''}${boldOnly(cause.join(' · '))}</span>` : html``}${cited(from(r))}</div></div>`; }) as unknown as SafeHtml[]}</div>${text(x.note) ? html`<p class="fine">${text(x.note)}</p>` : html``}`;
  }
  if (x.kind === 'steps') {
    // A runbook's step prints in full: how long, advice marked, then how, what you'll see and if not.
    return html`<ol class="steps">${items(x.items).map((it) => {
      const y = it as Record<string, unknown>;
      const run = ([['How', y.how], ['You\u2019ll see', y.see], ['If not', y.ifNot]] as Array<[string, unknown]>).filter(([, v]) => text(v));
      return html`<li><span><b>${boldOnly(it.text)}</b>${text(y.time) ? html` <span class="fine">· ${text(y.time)}</span>` : html``}${y.advice ? html` <span class="mark">advice</span>` : html``}${cited(from(it))}</span>${text(it.detail) ? html` <span class="muted">${boldOnly(text(it.detail))}</span>` : html``}${run.length ? html`<dl class="run">${run.map(([k, v]) => html`<dt>${k}</dt><dd>${boldOnly(text(v))}</dd>`) as unknown as SafeHtml[]}</dl>` : html``}</li>`;
    }) as unknown as SafeHtml[]}</ol>`;
  }
  if (x.kind === 'copy') {
    // Something to copy, printed as written in monospace (a PDF can't copy for you; the text is selectable).
    return html`<figure class="copy">${text(x.label) ? html`<figcaption class="fine">${text(x.label)}</figcaption>` : html``}<pre>${text(x.body)}</pre></figure>`;
  }
  if (x.kind === 'table') {
    const cols = list(x.columns).map(text);
    const rows = list(x.rows) as Array<{ cells?: unknown }>;
    const every = !from(x).length ? html`` : notes ? html`<p class="fine">Every row${noteMarks(notes, from(x))}</p>` : html`<p class="fine">Every row: ${from(x).map((r) => r.label).join(', ')}</p>`;
    if (rubric && cols.length >= 2) {
      return html`<div class="rubric">${rows.map((r) => { const cells = list(r.cells).map(text); return html`<div class="rubric__row"><b>${boldOnly(cells[0] ?? '')}</b><div><span class="rubric__then">${boldOnly(cells[1] ?? '')}</span>${cells.slice(2).filter(Boolean).length ? html`<span class="muted"> · ${boldOnly(cells.slice(2).filter(Boolean).join(' · '))}</span>` : html``}${cited(from(r))}</div></div>`; }) as unknown as SafeHtml[]}</div>${text(x.note) ? html`<p class="fine">${text(x.note)}</p>` : html``}${every}`;
    }
    return html`<div class="tbl"><table><thead><tr>${cols.map((k) => html`<th>${k}</th>`) as unknown as SafeHtml[]}</tr></thead>
      <tbody>${rows.map((r) => html`<tr>${cols.map((_, i) => html`<td>${boldOnly(text(list(r.cells)[i]))}${i === cols.length - 1 ? cited(from(r)) : html``}</td>`) as unknown as SafeHtml[]}</tr>`) as unknown as SafeHtml[]}</tbody></table></div>${text(x.note) ? html`<p class="fine">${text(x.note)}</p>` : html``}${every}`;
  }
  if (x.kind === 'diagram') {
    // A diagram with what-ifs prints as written; the page is where it moves.
    const moves = list((x.diagram as { params?: unknown } | undefined)?.params).map((p) => text((p as { label?: unknown }).label).toLowerCase()).filter(Boolean);
    return html`${briefDiagram(x.diagram)}${text(x.caption) ? html`<p class="fine">${text(x.caption)}</p>` : html``}${moves.length ? html`<p class="fine">Change the ${moves.join(' or ')} on the notebook page.</p>` : html``}`;
  }
  return html`<p>${boldOnly(text(x.body))}${cited(from(x))}</p>`;
}

/** Whether a part drew anything (a stack of parts that each print nothing is nothing). */
const printsSomething = (x: SafeHtml): boolean => render(x).replace(/<div class="(?:stack|row)">\s*<\/div>/g, '').trim() !== '';

function node(p: Printing, id: string | undefined): SafeHtml {
  const c = id ? p.byId.get(id) : undefined;
  if (!c) return html``;
  const v = (k: string) => val(p, c[k]);
  switch (c.component) {
    case 'Column': case 'Card': return html`<div class="stack">${kids(c).map((k) => node(p, k)) as unknown as SafeHtml[]}</div>`;
    case 'Row': return html`<div class="row">${kids(c).map((k) => node(p, k)) as unknown as SafeHtml[]}</div>`;
    case 'Columns': {
      const ks = kids(c);
      const w = ks.map((_, i) => Number((c.widths as number[] | undefined)?.[i] ?? 1));
      // A column that prints nothing (a chart, say) gives its room to the others.
      const cells = ks.map((k, i) => ({ w: w[i], inner: node(p, k) })).filter((x) => printsSomething(x.inner));
      if (!cells.length) return html``;
      return html`<div class="cols" style="grid-template-columns: ${cells.map((x) => `minmax(0, ${String(x.w)}fr)`).join(' ')}">${cells.map((x) => html`<div style="--w: ${String(x.w)}">${x.inner}</div>`) as unknown as SafeHtml[]}</div>`;
    }
    case 'Panel': {
      if (c.pending === true) return html``;
      const t = text(c.treatment) || 'plain';
      // A part whose content doesn't print here (a chart) prints no heading either.
      const inner = node(p, c.child as string);
      if (!printsSomething(inner)) return html``;
      // An untitled part (a photo leading the page) prints no heading, so no empty numbered one either.
      const head = text(v('title')) || text(v('note')) ? html`<div class="part__head">${text(v('title')) ? html`<h2>${text(v('title'))}</h2>` : html``}${text(v('note')) ? html`<span class="part__note">${text(v('note'))}</span>` : html``}</div>` : html``;
      return html`<section class="part part--${t}${c.hero === true ? ' part--hero' : ''}">${head}${inner}</section>`;
    }
    case 'Disclosure': {
      const inner = node(p, c.child as string);
      return printsSomething(inner) ? html`<section class="part part--aside"><div class="part__head"><h2>${text(v('label'))}</h2></div>${inner}</section>` : html``;
    }
    case 'Callout': return html`<div class="callout">${calloutArt(p, text(v('image')))}${text(v('label')) ? html`<div class="eyebrow">${text(v('label'))}</div>` : html``}<p>${boldOnly(text(v('text')))}</p>${text(v('next')) ? html`<p class="muted"><b>${text(v('nextLabel')) || 'Next:'}</b> ${text(v('next'))}</p>` : html``}</div>`;
    case 'Text': return html`<p>${text(v('text'))}</p>`;
    case 'Metric': return html`<p class="metric"><span class="eyebrow">${text(v('label'))}</span> <b>${text(v('value'))}${text(v('unit'))}</b></p>`;
    case 'Badge': return html`<span class="chip">${text(v('text'))}</span>`;
    case 'Link': return isUrl(v('url')) ? html`<a href="${v('url') as string}">${text(v('text')) || site(v('url') as string)}</a>` : html``;
    case 'ChipList': return html`<p class="chips">${items(v('items')).map((x) => html`<span class="chip">${x.text}</span>`) as unknown as SafeHtml[]}</p>`;
    case 'RunbookLesson': {
      // A runbook as a lesson (ADR-0097): on paper the boxes are empty and the self-check's answers are printed.
      const l = (v('lesson') ?? {}) as { goals?: unknown; needs?: unknown; done?: unknown; keyPoints?: unknown; next?: unknown; selfCheck?: unknown; written?: unknown };
      const strs = (x: unknown) => list(x).filter((y): y is string => typeof y === 'string' && !!y);
      if (c.part === 'opening') {
        const all = text(v('outcome'));
        const out = l.written ? (/^.*?[.!?](?:\*\*)?(?=\s|$)/.exec(all)?.[0] ?? all) : all;
        const goals = strs(l.goals);
        return html`<div class="rl">${out ? html`<p class="rl__out">${boldOnly(out)}</p>` : html``}${goals.length ? html`<div class="eyebrow">You’ll be able to</div><ul class="rl__goals">${goals.map((g) => html`<li>${boldOnly(g)}</li>`) as unknown as SafeHtml[]}</ul>` : html``}</div>`;
      }
      if (c.part === 'needs') {
        const needs = strs(l.needs);
        return needs.length ? html`<ul class="rl__needs">${needs.map((n) => html`<li><span class="rb__box" aria-hidden="true"></span>${boldOnly(n)}</li>`) as unknown as SafeHtml[]}</ul>` : html``;
      }
      const keys = strs(l.keyPoints);
      const checks = list(l.selfCheck).map((x) => x as { q?: unknown; a?: unknown }).filter((x) => text(x.q) && text(x.a));
      const done = text(l.done).replace(/^you(’|')re done when\s*/i, '').replace(/^([A-Z])(?=[a-z])/, (m) => m.toLowerCase());
      if (!done && !keys.length && !text(l.next) && !checks.length) return html``;
      return html`<div class="rl">${done ? html`<p class="rl__done"><b>✓</b> You’re done when ${boldOnly(done)}</p>` : html``}${keys.length ? html`<div class="eyebrow">Key points</div><ol class="rl__kp">${keys.map((k) => html`<li>${boldOnly(k)}</li>`) as unknown as SafeHtml[]}</ol>` : html``}${text(l.next) ? html`<div class="eyebrow">What’s next</div><p>${boldOnly(text(l.next))}</p>` : html``}${checks.length ? html`<div class="eyebrow">Check yourself</div><dl class="rl__check">${checks.map((x) => html`<dt>${text(x.q)}</dt><dd>${text(x.a)}</dd>`) as unknown as SafeHtml[]}</dl>` : html``}</div>`;
    }
    case 'KeyValue': return html`<dl class="kv">${list(v('items')).map((x) => { const o = x as { label?: unknown; value?: unknown }; return html`<dt>${text(o.label)}</dt><dd>${text(o.value)}</dd>`; }) as unknown as SafeHtml[]}</dl>`;
    case 'StatStrip': return html`<p class="stats">${list(v('items')).map((x) => { const o = x as { label?: unknown; value?: unknown }; return html`<span><b>${text(o.value)}</b> ${text(o.label)}</span>`; }) as unknown as SafeHtml[]}</p>`;
    case 'ProfileCard': {
      const name = text(v('name'));
      if (!name) return html``;
      const src = text(v('image'));
      const img = src ? p.about(src) : undefined;
      const from = v('imageFrom');
      const links = list(v('links')).map((l) => (typeof l === 'string' ? { url: l, label: '' } : l as { url?: unknown; label?: unknown })).filter((l) => isUrl(l.url));
      const cover = c.variant === 'cover';
      return html`<div class="profile${cover ? ' profile--cover' : ''}">
        ${img ? html`<img class="profile__pic" src="${img}" alt="Photo of ${name}">` : html`<div class="profile__pic profile__mono" aria-hidden="true">${monogram(name)}</div>`}
        <div>
          <div class="profile__name">${name}</div>
          ${text(v('role')) || text(v('org')) ? html`<div class="muted">${text(v('role'))}${text(v('role')) && text(v('org')) ? ' · ' : ''}${text(v('org')) ? html`<b>${text(v('org'))}</b>` : html``}</div>` : html``}
          ${text(v('about')) ? html`<p>${text(v('about'))}</p>` : html``}
          ${links.length ? html`<p class="links">${links.map((l) => html`<a href="${l.url as string}">${text(l.label) || site(l.url as string)}</a>`) as unknown as SafeHtml[]}</p>` : html``}
          ${img && isUrl(from) ? html`<p class="fine">Photo: <a href="${from}">${site(from)}</a></p>` : html``}
        </div>
        ${text(v('quote')) ? html`<blockquote class="pull">${text(v('quote'))}${isUrl(v('quoteFrom')) ? html`<cite>${text(v('quoteBy')) || site(v('quoteFrom') as string)}${noteMarks(p.notes, [{ url: v('quoteFrom') as string, label: text(v('quoteBy')) }])}</cite>` : html``}</blockquote>` : html``}
      </div>`;
    }
    case 'FactSheet': {
      const facts = list(v('facts')) as Array<{ label?: unknown; value?: unknown; url?: unknown; from?: unknown; group?: unknown; mark?: unknown; was?: unknown }>;
      // What the latest run learned or changed: new, or changed with what it was.
      const mark = (f: (typeof facts)[number]) => (f.mark === 'new' ? html` <span class="mark">new</span>` : f.mark === 'changed' ? html` <span class="mark">changed</span>${text(f.was) ? html` <span class="muted">(was ${text(f.was)})</span>` : html``}` : html``);
      const groups: Array<{ g: string; f: typeof facts }> = [];
      for (const f of facts) { const g = text(f.group); const at = groups.find((x) => x.g === g); if (at) at.f.push(f); else groups.push({ g, f: [f] }); }
      // A group of four or more is two lists, about as long as each other, set side by side where there's room and read down.
      const halves = (fs: typeof facts): Array<typeof facts> => {
        if (fs.length < 4) return [fs];
        const size = (f: (typeof facts)[number]) => 40 + text(f.value).length;
        const half = fs.reduce((n, f) => n + size(f), 0) / 2;
        let run = 0;
        let cut = fs.findIndex((f) => { run += size(f); return run >= half; }) + 1;
        if (cut <= 0 || cut >= fs.length) cut = Math.ceil(fs.length / 2);
        return [fs.slice(0, cut), fs.slice(cut)];
      };
      const missing = items(v('missing')).map((x) => x.text);
      return html`<div class="facts">${groups.map((x) => html`${x.g ? html`<div class="eyebrow">${x.g}</div>` : html``}<div class="facts__cols">${halves(x.f).map((fs) => html`<dl>${fs.map((f) => html`<div class="fact"><dt>${text(f.label)}</dt><dd>${text(f.value)}${mark(f)}${noteMarks(p.notes, isUrl(f.url) ? [{ url: f.url }] : text(f.from) ? [{ label: text(f.from) }] : [])}</dd></div>`) as unknown as SafeHtml[]}</dl>`) as unknown as SafeHtml[]}</div>`) as unknown as SafeHtml[]}
        ${missing.length ? html`<p class="fine"><b>Not found:</b> ${missing.join(', ')}</p>` : html``}</div>`;
    }
    case 'Agenda': {
      const points = items(v('points'));
      const qs = items(v('questions'));
      const watch = items(v('watch'));
      return html`<div class="agenda">
        ${points.length ? html`<ol class="${c.variant === 'numerals' ? 'numerals' : ''}">${points.map((x) => {
          // What a point rests on, by name (an answer's findings name their sources).
          const from = list(x.refs).map((r) => citedRef(r)).filter((r) => r.label);
          // A point's note often ends with the question to put ("… Ask: What turns out to matter more?"): the question gets its own line.
          const [why, ask] = splitAsk(text(x.note));
          // Its words, source numbers and trace kept on one line (a grid item each would drop them below).
          return html`<li><span><b>${x.text}</b>${from.length && !text(x.note) ? noteMarks(p.notes, from) : html``}${traceTag(x.trace)}</span>${why ? html`<span class="muted">${why}</span>` : html``}${ask ? html`<span class="ask-line"><b>Ask</b> ${ask}</span>` : html``}</li>`;
        }) as unknown as SafeHtml[]}</ol>` : html``}
        ${qs.length || watch.length ? html`<div class="agenda__pair">
          ${qs.length ? html`<div><div class="eyebrow">${text(v('questionsLabel')) || 'Questions to ask'}</div><ul>${qs.map((x) => html`<li>${x.text}</li>`) as unknown as SafeHtml[]}</ul></div>` : html``}
          ${watch.length ? html`<div><div class="eyebrow">${text(v('watchLabel')) || 'Watch out for'}</div><ul>${watch.map((x) => html`<li>${x.text}</li>`) as unknown as SafeHtml[]}</ul></div>` : html``}
        </div>` : html``}
      </div>`;
    }
    case 'Changes': {
      const groups: Array<[string, string]> = [['new', 'New'], ['price', 'Price changes'], ['changed', 'Changed'], ['gone', 'Gone'], ['missing', 'Not seen lately']];
      const all = list(v('items')) as Array<{ kind?: unknown; title?: unknown; detail?: unknown }>;
      if (!all.length) return html`<p class="muted">${text(v('empty')) || 'Nothing changed since last time.'}</p>`;
      return html`<div class="agenda">${groups.map(([k, label]) => {
        const xs = all.filter((x) => x.kind === k);
        return xs.length ? html`<div class="eyebrow">${label}</div><ul>${xs.map((x) => html`<li><b>${text(x.title)}</b>${text(x.detail) ? html` <span class="muted">${text(x.detail)}</span>` : html``}</li>`) as unknown as SafeHtml[]}</ul>` : html``;
      }) as unknown as SafeHtml[]}</div>`;
    }
    case 'Stories': {
      // What it found as stories: a picture when it has one, the title linked, a line of summary, where it's from.
      const all = list(v('items')) as Array<{ title?: unknown; href?: unknown; summary?: unknown; source?: unknown; image?: unknown }>;
      if (!all.length) return html``;
      const max = typeof c.maxItems === 'number' ? c.maxItems : 8;
      return html`<div class="stories">${all.slice(0, p.full ? 50 : max).map((x) => {
        const o = (p.data.notebook.options as unknown as Array<{ image?: string }>).find((y) => y.image && y.image === x.image) as NotebookViewOption | undefined;
        const src = o ? p.pic(o) : isUrl(x.image) ? x.image as string : undefined;
        return html`<div class="story">${src ? html`<img class="story__pic" src="${src}" alt="">` : html``}<div><b>${isUrl(x.href) ? html`<a href="${x.href as string}">${text(x.title)}</a>` : text(x.title)}</b>${text(x.summary) ? html`<p class="muted">${text(x.summary)}</p>` : html``}${text(x.source) ? html`<span class="fine">${text(x.source)}</span>` : html``}</div></div>`;
      }) as unknown as SafeHtml[]}</div>`;
    }
    case 'Itinerary': {
      const days = list(v('days')).map((d) => ({ when: text((d as { when?: unknown }).when), items: items((d as { items?: unknown }).items) })).filter((d) => d.items.length);
      const before = items(v('before'));
      const open = items(v('open'));
      return html`<div class="agenda">
        ${days.map((d) => html`<div class="eyebrow">${d.when || 'Anytime'}</div><ul>${d.items.map((x) => {
          const from = list(x.refs).map((r) => text((r as { label?: unknown }).label)).filter(Boolean);
          return html`<li><b>${x.text}</b>${text(x.note) ? html` <span class="muted">${text(x.note)}</span>` : html``}${from.length ? html` <span class="muted">(${from.join(', ')})</span>` : html``}</li>`;
        }) as unknown as SafeHtml[]}</ul>`) as unknown as SafeHtml[]}
        ${before.length ? html`<div class="eyebrow">${text(v('beforeLabel')) || 'Before you start'}</div><ul>${before.map((x) => html`<li>${x.text}</li>`) as unknown as SafeHtml[]}</ul>` : html``}
        ${open.length ? html`<div class="eyebrow">${text(v('openLabel')) || 'Still open'}</div><ul>${open.map((x) => html`<li>${x.text}</li>`) as unknown as SafeHtml[]}</ul>` : html``}
      </div>`;
    }
    case 'QuoteList': {
      const all = list(v('items')) as Array<{ quote?: unknown; title?: unknown; source?: unknown; at?: unknown; ask?: unknown; group?: unknown }>;
      // A few, not every one: 3 to 5 (as many as the page shows), one per theme before a second from any; the extended brief has every one (below).
      // Of the ones that read as something said (a profile's stats kept as a quote wait for the extended brief), unless there are no others.
      const real = all.filter((q) => saidLike(text(q.quote)));
      const shown = briefQuotes(real.length ? real : all, Math.min(5, Math.max(3, typeof c.maxItems === 'number' ? c.maxItems : 4)));
      return html`<div class="quotes">${shown.map((q, i) => html`<figure class="${c.lead && i === 0 ? 'lead' : ''}">
          ${text(q.group) ? html`<div class="tag">${text(q.group)}</div>` : html``}
          <blockquote>${text(q.quote)}</blockquote>
          <figcaption>${text(q.title)}${text(q.at) ? html` · ${text(q.at)}` : html``}${isUrl(q.source) ? noteMarks(p.notes, [{ url: q.source, label: text(q.title) }]) : html``}</figcaption>
          ${text(q.ask) ? html`<p class="ask"><b>Ask</b> ${text(q.ask)}</p>` : html``}
        </figure>`) as unknown as SafeHtml[]}
        ${all.length > shown.length ? html`<p class="fine">And ${String(all.length - shown.length)} more${p.full ? ', below' : ' in the extended brief'}.</p>` : html``}</div>`;
    }
    case 'Table': case 'OptionGrid': {
      const rows = list(v(c.component === 'Table' ? 'rows' : 'options')) as Array<Record<string, unknown>>;
      const cols = c.component === 'Table'
        ? (Array.isArray(c.columns) ? c.columns as Array<{ key: string; label: string }> : [])
        : [{ key: 'name', label: 'Option' }, { key: 'stage', label: 'Stage' }, { key: 'link', label: 'Link' }];
      const shown = rows.filter((r) => !r.ruledOut).slice(0, p.full ? 200 : 15);
      // Sources or options with pictures of their own, drawn as cards on the page: cards here too, each with its picture and where it's from.
      const real = (r: Record<string, unknown>) => !!r.image && r.imageKind !== 'illustration';
      if (c.component === 'OptionGrid' && c.layout !== 'table' && shown.some(real)) {
        return html`<div class="cards">${shown.map((r) => {
          const o = r as unknown as NotebookViewOption;
          const src = real(r) ? p.pic(o) : undefined;
          const from = isUrl(r.link) ? site(r.link) : '';
          return html`<figure class="card">${src ? html`<img class="card__pic${r.imageKind === 'logo' ? ' is-logo' : ''}" src="${src}" alt="">` : html`<span class="card__pic is-empty" aria-hidden="true"></span>`}
            <figcaption><b>${text(r.name)}</b>${from ? html` <a class="src" href="${r.link as string}">${from}</a>` : html``}${src && r.imageKind === 'representative' ? html` <span class="fine">example photo</span>` : html``}</figcaption></figure>`;
        }) as unknown as SafeHtml[]}</div>`;
      }
      // A link cell is an address, or {label, url} (a competitor and its site): a link either way, its label as the text.
      const cell = (x: unknown) => {
        if (isUrl(x)) return html`<a href="${x}">${site(x)}</a>`;
        if (x && typeof x === 'object') {
          const { label, url } = x as { label?: unknown; url?: unknown };
          return isUrl(url) ? html`<a href="${url}">${text(label) || site(url)}</a>` : html`${text(label)}`;
        }
        return html`${text(x)}`;
      };
      // A column that only says where a row comes from ("Said on") is the row's source note, set after its last cell.
      const srcOf = (r: Record<string, unknown>) => { const x = r.source as { url?: unknown } | string | undefined; const u = typeof x === 'string' ? x : x?.url; return isUrl(u) ? u : undefined; };
      const noted = cols.some((k) => k.key === 'source') && cols.length > 1;
      const shownCols = noted ? cols.filter((k) => k.key !== 'source') : cols;
      return html`<div class="tbl"><table><thead><tr>${shownCols.map((k) => html`<th>${k.label}</th>`) as unknown as SafeHtml[]}</tr></thead>
        <tbody>${shown.map((r) => html`<tr>${shownCols.map((k, i) => html`<td>${cell(r[k.key])}${noted && i === shownCols.length - 1 && srcOf(r) ? noteMarks(p.notes, [{ url: srcOf(r)! }]) : html``}</td>`) as unknown as SafeHtml[]}</tr>`) as unknown as SafeHtml[]}</tbody></table></div>`;
    }
    case 'AnswerSections': {
      // The parts the answer was asked for: steps numbered, a rubric as a table (or ruled rows), each with where it comes from.
      const given = list(v('sections')) as BriefSection[];
      // Placed by key ("only", in that order), or the parts no other part of the page placed ("skip"); one part on its own takes its panel's title.
      const only = Array.isArray(c.only) ? (c.only as unknown[]).filter((k): k is string => typeof k === 'string') : undefined;
      const skip = Array.isArray(c.skip) ? c.skip as unknown[] : [];
      // …or by what each is for in a runbook (`roles`); a part to copy printed inside its step isn't printed again.
      const roles = Array.isArray(c.roles) ? c.roles as unknown[] : undefined;
      const skipRoles = Array.isArray(c.skipRoles) ? c.skipRoles as unknown[] : [];
      const secs = (only ? only.map((k) => given.find((x) => x.key === k)).filter((x): x is NonNullable<typeof x> => !!x) : given.filter((x) => !skip.includes(x.key)))
        .filter((x) => (!roles || roles.includes(x.role)) && !skipRoles.includes(x.role) && !(c.style === 'runbook' && x.inStep === true));
      const untitled = (!!only && only.length === 1) || (!!roles && secs.length === 1);
      return html`${secs.filter((x) => text(x.title)).map((x) => html`<section class="sec">${untitled ? html`` : html`<div class="eyebrow">${text(x.title)}</div>`}${briefPart(x, c.rubric === 'auto' ? 'auto' : c.rubric === true, p.notes, c.style)}</section>`) as unknown as SafeHtml[]}`;
    }
    case 'Figure': {
      const x = v('section') as BriefSection | undefined;
      if (!x || typeof x !== 'object' || !text(x.kind)) return html``;
      const cap = text(v('caption'));
      return html`<figure class="fig${c.size === 'hero' ? ' fig--hero' : ''}">${briefPart(cap && x.kind === 'diagram' ? { ...x, caption: undefined } : x, c.rubric === 'auto' ? 'auto' : c.rubric === true, p.notes, c.style)}${cap ? html`<figcaption class="fine">${cap}</figcaption>` : html``}</figure>`;
    }
    case 'Lead': {
      const st = (v('stat') ?? {}) as { value?: unknown; label?: unknown; note?: unknown; href?: unknown };
      const value = text(v('value')) || text(st.value);
      if (!value) return html``;
      const label = text(v('label')) || text(st.label);
      const note = text(v('note')) || text(st.note);
      return html`<p class="lead">${label ? html`<span class="eyebrow">${label}</span>` : html``}<b>${value}</b>${note ? html`<span class="muted">${note}</span>` : html``}</p>`;
    }
    case 'Bars': {
      const fields = (list(v('fields')) as NotebookField[]).filter((f) => f && typeof f.key === 'string');
      const by = text(c.by);
      const f = fields.find((x) => x.key === by);
      const rows = (list(v('options')) as Array<{ name?: unknown; title?: unknown; fields?: Record<string, unknown>; ruledOut?: unknown }>).filter((o) => o && !o.ruledOut)
        .map((o) => ({ o, raw: o.fields?.[by], n: briefNumber(o.fields?.[by]) })).filter((r): r is typeof r & { n: number } => r.n !== undefined);
      if (!rows.length) return html``;
      const lower = f?.better === 'lower' || (!f?.better && f?.role === 'price');
      rows.sort((x, y) => (lower ? x.n - y.n : y.n - x.n));
      const shown = rows.slice(0, typeof c.top === 'number' ? c.top : 8);
      const max = Math.max(...rows.map((r) => r.n), 0);
      return html`<div class="bars">${shown.map((r, i) => html`<div class="bar${i === 0 ? ' bar--best' : ''}"><span class="bar__lab">${text(r.o.name ?? r.o.title)}</span><span class="bar__track"><span class="bar__fill" style="width: ${String(max > 0 ? Math.max(2, Math.round((r.n / max) * 100)) : 0)}%"></span></span><span class="bar__val">${f ? formatFieldValue(f, r.raw as Parameters<typeof formatFieldValue>[1]) : text(r.raw)}</span></div>`) as unknown as SafeHtml[]}<p class="fine">${lower ? 'Lowest' : 'Highest'} ${f?.label ?? by} first${rows.length > shown.length ? `, ${String(shown.length)} of ${String(rows.length)}` : ''}.</p></div>`;
    }
    case 'Compare': {
      const fields = (list(v('fields')) as NotebookField[]).filter((f) => f && typeof f.key === 'string');
      let opts = (list(v('options')) as Array<{ name?: unknown; title?: unknown; org?: unknown; place?: unknown; fields?: Record<string, unknown>; ruledOut?: unknown }>).filter((o) => o && !o.ruledOut);
      const by = text(c.by);
      if (by) {
        const f = fields.find((x) => x.key === by);
        const lower = f?.better === 'lower' || (!f?.better && f?.role === 'price');
        opts = opts.map((o) => ({ o, n: briefNumber(o.fields?.[by]) })).filter((r): r is typeof r & { n: number } => r.n !== undefined).sort((x, y) => (lower ? x.n - y.n : y.n - x.n)).map((r) => r.o);
      }
      const shown = opts.slice(0, typeof c.top === 'number' ? c.top : 2);
      if (shown.length < 2) return html``;
      const named = Array.isArray(c.facts) ? (c.facts as unknown[]).filter((k): k is string => typeof k === 'string') : [];
      const keys = (named.length ? named : fields.filter((f) => f.type !== 'url' && f.type !== 'image' && f.role !== 'quote').map((f) => f.key))
        .filter((k) => shown.some((o) => { const x = o.fields?.[k]; return x !== undefined && x !== null && x !== ''; }));
      const fmt = (k: string, x: unknown) => { const f = fields.find((y) => y.key === k); return x === undefined || x === null || x === '' ? '—' : f ? formatFieldValue(f, x as Parameters<typeof formatFieldValue>[1]) : text(x); };
      return html`<div class="tbl"><table class="cmp"><thead><tr><th></th>${shown.map((o) => html`<th>${text(o.name ?? o.title)}${text(o.org ?? o.place) ? html`<span class="fine"> · ${text(o.org ?? o.place)}</span>` : html``}</th>`) as unknown as SafeHtml[]}</tr></thead>
        <tbody>${keys.map((k) => html`<tr><td class="k">${fields.find((f) => f.key === k)?.label ?? k}</td>${shown.map((o) => html`<td>${fmt(k, o.fields?.[k])}</td>`) as unknown as SafeHtml[]}</tr>`) as unknown as SafeHtml[]}</tbody></table></div>`;
    }
    case 'Timeline': {
      // A search that found nothing says nothing to the reader: the brief leaves it out.
      const ev = (list(v('events')) as Array<{ at?: unknown; title?: unknown; body?: unknown; empty?: unknown }>).filter((e) => !e.empty);
      if (!ev.length) return html``;
      return html`<ul class="plain log${p.full ? '' : ' log--short'}">${ev.slice(0, p.full ? 80 : 8).map((e) => html`<li><span class="fine">${text(e.at) ? new Date(text(e.at)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}</span> ${text(e.title)}</li>`) as unknown as SafeHtml[]}</ul>`;
    }
    case 'Coverage': return html`<ul class="plain log log--where">${(list(v('sources')) as Array<{ name?: unknown; found?: unknown; status?: unknown }>).map((s) => html`<li>${text(s.name)} <span class="fine">· ${text(s.status) === 'found' ? `${text(s.found)} found` : text(s.status)}</span></li>`) as unknown as SafeHtml[]}</ul>`;
    case 'Steps': return html`<ul class="plain checks">${(list(v('steps')) as Array<{ text?: unknown; met?: unknown }>).map((s) => html`<li>${s.met ? '✓' : '○'} ${text(s.text)}</li>`) as unknown as SafeHtml[]}</ul>`;
    case 'Funnel': return html`<ul class="plain">${(list(v('stages')) as Array<{ label?: unknown; stage?: unknown; value?: unknown; reached?: unknown }>).map((s) => html`<li>${text(s.label ?? s.stage)} <span class="fine">· ${text(s.value ?? s.reached)}</span></li>`) as unknown as SafeHtml[]}</ul>`;
    case 'Checklist': return html`<div>${(list(v('groups')) as Array<{ title?: unknown; items?: unknown }>).map((g) => html`<div class="eyebrow">${text(g.title)}</div><ul class="plain checks">${(list(g.items) as Array<{ text?: unknown; done?: unknown }>).map((x) => html`<li>${x.done ? '✓' : '○'} ${text(x.text)}</li>`) as unknown as SafeHtml[]}</ul>`) as unknown as SafeHtml[]}</div>`;
    // The TL;DR picture: its card, drawn in place.
    case 'VegaChart': {
      // A chart on paper: its picture, drawn on the server before the brief (lib/brief-charts.ts; ADR-0091).
      const drawn = p.charts?.get(c.id);
      if (drawn) return html`<figure class="chart-pic"><img src="${drawn}" alt="${text((v('spec') as { title?: unknown } | undefined)?.title) || 'Chart'}"></figure>`;
      // Not drawn (it couldn't be): its data as a table under its title. Bindings inside its spec are read first.
      const deep = (x: unknown): unknown => (Array.isArray(x) ? x.map(deep) : x && typeof x === 'object' ? (Object.keys(x).length === 1 && (typeof (x as Record<string, unknown>)['@path'] === 'string' || typeof (x as Record<string, unknown>).path === 'string') ? val(p, x) : Object.fromEntries(Object.entries(x).map(([k, y]) => [k, deep(y)]))) : x);
      const spec = deep(v('spec')) as { title?: unknown; data?: { values?: unknown }; encoding?: Record<string, { field?: unknown; title?: unknown }> } | undefined;
      const rows = Array.isArray(spec?.data?.values) ? (spec!.data!.values as Array<Record<string, unknown>>) : [];
      if (!rows.length) return html``;
      const enc = Object.values(spec?.encoding ?? {}).filter((e) => e && typeof e.field === 'string');
      const keys = enc.length ? [...new Set(enc.map((e) => String(e.field)))] : Object.keys(rows[0]).slice(0, 4);
      const label = (k: string) => text(enc.find((e) => e.field === k)?.title) || k;
      const title = typeof spec?.title === 'string' ? spec.title : (spec?.title as { text?: unknown } | undefined)?.text;
      return html`<figure class="chart-data">${text(title) ? html`<figcaption class="eyebrow">${text(title)}</figcaption>` : html``}<div class="tbl"><table><thead><tr>${keys.map((k) => html`<th>${label(k)}</th>`) as unknown as SafeHtml[]}</tr></thead><tbody>${rows.slice(0, p.full ? 200 : 20).map((r) => html`<tr>${keys.map((k) => html`<td>${text(r[k])}</td>`) as unknown as SafeHtml[]}</tr>`) as unknown as SafeHtml[]}</tbody></table></div></figure>`;
    }
    case 'Picture': {
      // A photo of what it's about: the source's photo, as the file can carry it, credited.
      if ((c.picture as { path?: unknown } | undefined)?.path === '/notebook/photo') {
        const ph = p.data.notebook.photo;
        const o = ph ? (p.data.notebook.options as unknown as NotebookViewOption[]).find((x) => x.id === ph.entry) : undefined;
        // One chosen for the notebook (no source's own; notebook-photo): its kept copy, carried in the file as a person's photo is.
        const src = o ? p.pic(o) : ph && !ph.entry ? p.about(ph.src) : undefined;
        if (!ph || !src) return html``;
        return html`<figure class="photo"><img src="${src}" alt="${ph.alt}"><figcaption class="fine">${ph.caption}</figcaption></figure>`;
      }
      return p.tldr();
    }
    // Charts and agent HTML don't print here; the notebook has them.
    default: return html``;
  }
}

/**
 * A briefing for a meeting is read for what to say: in the brief its talking
 * points come straight after who it's about, ahead of the facts and the
 * company that sat beside them on the page. The rows they shared are taken
 * apart (who, what to talk about, the facts, then the rest in the page's
 * order). A page with no agenda in a row keeps its order. Returns the new
 * order of the page's top parts, or undefined.
 */
export function agendaLeads(byId: ReadonlyMap<string, ViewComponent>): string[] | undefined {
  const root = byId.get('root');
  if (!root || root.component !== 'Column') return undefined;
  const top = kids(root);
  const panelOf = (id: string, component: string) => { const c = byId.get(id); return c?.component === 'Panel' && byId.get(c.child as string)?.component === component; };
  const isRow = (id: string) => byId.get(id)?.component === 'Columns';
  const row = top.find((id) => isRow(id) && kids(byId.get(id)!).some((k) => panelOf(k, 'Agenda')));
  if (!row) return undefined;
  const agenda = kids(byId.get(row)!).find((k) => panelOf(k, 'Agenda'))!;
  const order: string[] = [];
  let placed = false;
  for (const id of top) {
    if (id === row) { order.push(...(placed ? [] : [agenda]), ...kids(byId.get(id)!).filter((k) => k !== agenda)); placed = true; continue; }
    // The row that opens on who it's about: who, then the agenda, then what sat beside them.
    if (!placed && isRow(id) && panelOf(kids(byId.get(id)!)[0] ?? '', 'ProfileCard')) { const [who, ...beside] = kids(byId.get(id)!); order.push(who, agenda, ...beside); placed = true; continue; }
    order.push(id);
  }
  return order;
}

const LOG_PARTS = new Set(['Columns', 'Column', 'Disclosure', 'Panel', 'Timeline', 'Coverage']);
/** Whether a top part of the page is only its research log: the timeline and where it looked, however they're framed. */
export function isLog(byId: ReadonlyMap<string, ViewComponent>, id: string): boolean {
  let found = false;
  const walk = (x: string): boolean => {
    const c = byId.get(x);
    if (!c) return true;
    if (!LOG_PARTS.has(c.component)) return false;
    if (c.component === 'Timeline' || c.component === 'Coverage') found = true;
    return kids(c).every(walk);
  };
  return walk(id) && found;
}

/** Everything behind the page (the extended brief): every quote, every fact with its page, each option in full. */
function behindThePage(nb: Notebook, entries: readonly NotebookEntry[], d: Data['notebook'], history: (NotebookWidgetHistory & Partial<Pick<NotebookOptionHistory, 'sightings'>>) | undefined, pic: BriefPicture | undefined): SafeHtml {
  const active = d.options.filter((o) => !o.ruledOut);
  return html`
    ${d.quotes.length ? html`<section class="part part--feature appendix"><div class="part__head"><h2>Everything they said</h2><span class="part__note">${String(d.quotes.length)}</span></div>
      <div class="quotes">${d.quotes.map((q) => html`<figure><blockquote>${q.quote}</blockquote><figcaption>${q.group ? html`<span class="tag">${q.group}</span> ` : html``}${q.title}${q.source ? html` · <a href="${q.source}">${q.source}</a>` : html``}${q.at ? html` · ${q.at}` : html``}</figcaption>${q.ask ? html`<p class="ask"><b>Ask</b> ${q.ask}</p>` : html``}</figure>`) as unknown as SafeHtml[]}</div></section>` : html``}
    ${d.facts.length ? html`<section class="part part--feature appendix"><div class="part__head"><h2>Every fact, with its page</h2></div>
      <div class="facts"><dl>${d.facts.map((f) => html`<dt>${f.group} · ${f.label}</dt><dd>${f.value}${f.url ? html` <a class="src" href="${f.url}">${f.url}</a>` : html``}</dd>`) as unknown as SafeHtml[]}</dl></div></section>` : html``}
    ${active.length ? html`<section class="fullset appendix"><h2>Each one in full<span class="part__note">${String(active.length)}</span></h2>${active.map((o, i) => optionInFull(nb, o, i + 1, entries, history, pic)) as unknown as SafeHtml[]}</section>` : html``}`;
}

/**
 * The links a brief's head lists: what you gave it. Once an answer is
 * written, only the pages it rests on (that it cites) or the page the
 * question named, never one it looked at and didn't use. Pure.
 */
export function briefLinks(nb: Notebook, entries: readonly NotebookEntry[]): string[] {
  const all = notebookGivenLinks(nb);
  if (!nb.answer?.text) return all;
  const key = (u: string) => u.toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[#?].*$/, '').replace(/\/+$/, '');
  const cited = new Set(answerCitedIds(nb.answer));
  const used = new Set(entries.filter((e) => cited.has(e.id) && e.fingerprint).map((e) => key(e.fingerprint!)));
  const named = new Set((nb.given ?? []).filter((g) => g.label.startsWith('the page you named') && g.text).map((g) => key(g.text!.split('\n')[0])));
  return all.filter((u) => used.has(key(u)) || named.has(key(u)));
}

export function renderPageBrief(args: { nb: Notebook; entries: readonly NotebookEntry[]; charts?: ReadonlyMap<string, string>; whatsNew?: boolean; history?: NotebookWidgetHistory & Partial<Pick<NotebookOptionHistory, 'sightings'>>; now?: Date; print?: boolean; full?: boolean; pictures?: BriefPicture; aboutPicture?: (src: string) => string | undefined; theme?: BriefTheme; /** Pictures added to the notebook (an agent's artboard). */ added?: readonly BriefAddedPicture[] }): string {
  const { nb } = args;
  // The dashboard's look (its tokens and brand theme), in your mode.
  const theme = args.theme ?? briefTheme();
  const now = args.now ?? new Date();
  const data = notebookWidgetData(nb, args.entries, args.history);
  // A notebook that shows an experiment: its brief ends with how the experiment was run.
  const experiment = (data.notebook as { experiment?: import('@some-useful-agents/core').ExperimentPageData }).experiment;
  // As the page draws it: with a place for the TL;DR card when you set it to Always.
  const layout = drawnNotebookLayout(nb);
  const resolved = resolveNotebookLayout(layout.components, notebookLayoutFlags(nb, args.entries.some((e) => e.kind === 'option')), notebookLayoutValues(nb, data), emptyPartsGo(layout, data));
  const { header, side, rest } = splitNotebookHeader(resolved);
  // The side part comes as a small page with its own root: only its parts join the page's (its root would be taken for the page's).
  const byId = new Map([...(side ?? []).slice(1), ...rest].map((c) => [c.id, c]));
  const lead = agendaLeads(byId);
  if (lead) byId.set('root', { ...byId.get('root')!, children: lead });
  // The research log at the foot of a page (what was searched, and where) is one sentence in the brief's colophon; the extended brief keeps it line by line.
  const top = byId.get('root') ? kids(byId.get('root')!) : [];
  const logs = args.full ? [] : top.filter((id) => isLog(byId, id));
  if (logs.length) byId.set('root', { ...byId.get('root')!, children: top.filter((id) => !logs.includes(id)) });
  // A log folded further down (a runbook's "How sua knows this") is the colophon's sentence too.
  let nestedLogs = 0;
  if (!args.full) for (const [cid, comp] of byId) {
    if (cid === 'root' || comp.component !== 'Column') continue;
    const ks = kids(comp);
    const keep = ks.filter((k) => !isLog(byId, k));
    if (keep.length < ks.length) { nestedLogs += ks.length - keep.length; byId.set(cid, { ...comp, children: keep }); }
  }
  const logged = logs.length > 0 || nestedLogs > 0;
  const aboutSrc = args.aboutPicture ?? ((src: string) => src);
  // The TL;DR card only when it adds something, or you said so (showsTldrCard).
  const cardShows = showsTldrCard(nb, args.entries, args.history);
  const tldr = () => {
    if (!cardShows) return html``;
    const who = data.notebook.person?.image ? { src: data.notebook.person.image, logo: false } : data.notebook.company?.image ? { src: data.notebook.company.image, logo: true } : undefined;
    const pictured = who ? aboutSrc(who.src) : undefined;
    // The picture chosen for the notebook leads its photos, as on the PNG (the copy the file carries).
    const chosenPath = chosenPhotoPath(nb);
    const chosen = chosenTldrPhoto(nb, chosenPath ? aboutSrc(chosenPath) : undefined);
    return tldrCard(tldrData(nb, args.entries, args.history, args.pictures ?? ((o) => o.image), who && pictured ? { src: pictured, ...(who.logo ? { logo: true } : {}) } : undefined, chosen, tldrIllustrationsOf(args.added)), { ...(nb.tldr ? { spec: nb.tldr } : {}) });
  };
  // A finding cited by its title is the page it was read on.
  const pageOf = new Map((data.notebook.options as unknown as NotebookViewOption[]).filter((o) => isUrl(o.link)).flatMap((o) => [[o.name, o.link as string], [o.title, o.link as string]] as Array<[string, string]>));
  const notes = new SourceNotes((label) => pageOf.get(label));
  const p: Printing = { byId, data, full: !!args.full, about: aboutSrc, tldr, pic: args.pictures ?? ((o) => o.image), notes,
    agent: (name, fnArgs) => { const r = agentFunctionValue(nb, args.entries, name, fnArgs); return 'value' in r ? r.value : undefined; },
    ...(args.charts ? { charts: args.charts } : {}) };
  // A page that opens on who or what it's about (a cover among its first two parts): the cover is the document's head, not a part under it.
  const opening = (byId.get('root') ? kids(byId.get('root')!) : []).filter((id) => byId.has(id)).slice(0, 2);
  const coverPanel = opening.find((id) => { const c = byId.get(id); const k = c?.component === 'Panel' ? byId.get(c.child as string) : undefined; return k?.component === 'ProfileCard' && k.variant === 'cover'; });
  const cover = coverPanel ? node(p, byId.get(coverPanel)!.child as string) : undefined;
  const covered = !!cover && printsSomething(cover);
  if (covered) byId.set('root', { ...byId.get('root')!, children: kids(byId.get('root')!).filter((id) => id !== coverPanel) });
  const subtitle = header && typeof header.subtitle === 'string' ? kindLine(header.subtitle) : nb.layout?.about?.split(':')[0];
  const sideId = side?.[0]?.children ? (side[0].children as string[])[0] : undefined;
  const pic = args.pictures ?? ((o) => o.image);
  // What the latest run found that the one before didn't (a briefing): only when asked for (?new=1); a brief is the notebook as it stands.
  const fresh = args.whatsNew && args.history?.passes ? whatsNew(nb, args.entries, args.history.passes(nb.id, 60).filter((x): x is typeof x & { startedAt: string } => typeof x.startedAt === 'string')) : undefined;
  const css = `/* A drawn page, printed: its parts in their treatments (DESIGN.md "Notebook pages"). */
${theme.css}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.6 var(--sans); }
a { color: var(--accent); }
.brief { max-width: 62rem; margin: 0 auto; padding-inline: 1rem; padding-block: 2.5rem 3rem; display: grid; gap: 1.75rem; }
.brief > *, .stack > *, .cols > * { min-width: 0; }
.eyebrow { font: 600 0.6875rem/1.2 var(--display); letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); margin: 0.75rem 0 0.35rem; }
h1 { margin: 0.25rem 0 0; font: 700 1.75rem/1.2 var(--display); text-wrap: balance; }
.goal { margin: 0.5rem 0 0; color: var(--muted); max-width: 65ch; }
.stack { display: grid; gap: 1.5rem; }
.row { display: flex; flex-wrap: wrap; gap: 1rem; }
.cols { display: grid; gap: 1.75rem; align-items: start; }
@media (max-width: 760px) { .cols { grid-template-columns: 1fr !important; } }
.part__head { display: flex; align-items: baseline; gap: 0.5rem; margin-bottom: 0.75rem; }
h2 { margin: 0; font: 700 1rem/1.3 var(--display); }
.part__note { margin-left: auto; font-size: 0.75rem; color: var(--muted); }
.part--plain { background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: 1rem; }
.part--lede h2 { font: 600 0.6875rem/1 var(--display); letter-spacing: 0.1em; text-transform: uppercase; color: var(--accent); }
.part--feature { border-top: 2px solid var(--text); padding-top: 0.75rem; }
.part--feature h2 { font-size: 1.0625rem; }
.part--aside { border-left: 1px solid var(--line-strong); padding-left: 1rem; }
.part--aside h2, .part--band h2 { font: 600 0.6875rem/1 var(--display); letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
.part--band { background: var(--raised); border-radius: 10px; padding: 0.75rem 1rem; }
.part--hero h2 { font: 700 1.75rem/1.15 var(--display); letter-spacing: -0.01em; text-transform: none; color: var(--text); }
.part--hero .part__head { margin-bottom: 1rem; }
.fig { margin: 0; } .fig--hero .lad .track { height: 2.25rem; } .fig--hero .split .bars { height: 2.75rem; }
.lead { margin: 0; } .lead .eyebrow { display: block; margin: 0 0 0.25rem; } .lead b { display: block; font: 700 1.75rem/1.1 var(--display); color: var(--accent); } .lead .muted { display: block; margin-top: 0.25rem; }
.rubric__row { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 0.25rem 1rem; padding: 0.6rem 0; border-top: 1px solid var(--line); }
.rubric__row:first-child { border-top: 0; padding-top: 0; } .rubric__then { font-weight: 600; color: var(--accent); }
.bars { display: grid; gap: 0.4rem; } .bar { display: grid; grid-template-columns: minmax(6rem, 30%) minmax(0, 1fr) auto; gap: 0.6rem; align-items: center; font-size: 0.875rem; }
.bar__track { display: block; height: 1.25rem; border-radius: 4px; background: var(--raised); overflow: hidden; } .bar__fill { display: block; height: 100%; background: var(--muted); opacity: 0.55; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.bar--best .bar__fill { background: var(--accent); opacity: 1; } .bar--best .bar__lab { color: var(--accent); font-weight: 600; } .bar__val { font: 600 0.75rem var(--mono); }
.cmp th { border-bottom: 2px solid var(--text); } .cmp td.k { font: 600 0.6875rem/1.4 var(--display); text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
.callout p { margin: 0.25rem 0 0; font-size: 1.0625rem; }
.whatsnew { margin: 1rem 0 0; padding: 0.75rem 1rem; border: 1px solid var(--line); border-left: 3px solid var(--accent); border-radius: 6px; background: var(--surface); }
.whatsnew .eyebrow { margin-top: 0; color: var(--accent); } .whatsnew ul { margin: 0.25rem 0 0; padding-left: 1.1rem; }
.mark { display: inline-block; padding: 0 0.4rem; border-radius: 999px; font: 600 0.625rem/1rem var(--display); text-transform: uppercase; letter-spacing: 0.06em; background: var(--accent-soft); color: var(--accent); vertical-align: 1px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.muted { color: var(--muted); } .fine { font-size: 0.75rem; color: var(--muted); margin: 0.35rem 0 0; }
.chips { display: flex; flex-wrap: wrap; gap: 0.35rem; margin: 0; }
.chip { font: 0.75rem/1.7 var(--mono); padding: 0 0.5rem; border: 1px solid var(--line); border-radius: 6px; }
.stats { display: flex; flex-wrap: wrap; gap: 1rem; margin: 0; } .stats b { font: 700 1.25rem var(--mono); }
.profile { display: grid; grid-template-columns: 4.5rem minmax(0, 1fr); gap: 0.75rem 1rem; align-items: start; }
.profile--cover { grid-template-columns: 9rem minmax(0, 1fr); }
.profile__pic { width: 100%; aspect-ratio: 1; border-radius: 10px; object-fit: contain; background: var(--raised); border: 1px solid var(--line); }
.profile__mono { display: grid; place-items: center; font: 700 1.75rem var(--mono); color: var(--accent); background: var(--accent-soft); border: 0; }
.profile--cover .profile__mono { font-size: 3rem; }
.profile__name { font: 700 1.25rem/1.2 var(--display); }
.profile--cover .profile__name { font-size: 1.75rem; }
.profile p { margin: 0.5rem 0 0; max-width: 65ch; }
.links { display: flex; flex-wrap: wrap; gap: 0.75rem; font-size: 0.8125rem; }
.pull { grid-column: 1 / -1; margin: 0.25rem 0 0; padding-left: 1rem; border-left: 3px solid var(--accent); font-size: 1.1875rem; line-height: 1.45; }
/* Where it was said: named under the quote, like a quote in the list. */
.pull cite { display: block; margin-top: 0.2rem; font-size: 0.75rem; line-height: 1.4; font-style: normal; color: var(--muted); }
.facts dl { margin: 0; }
.facts dt { padding-top: 0.5rem; border-top: 1px solid var(--line); font: 600 0.625rem/1.2 var(--display); letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
.facts dd { margin: 0.2rem 0 0.5rem; overflow-wrap: anywhere; }
.src { font-size: 0.75rem; margin-left: 0.25rem; }
/* Where a fact comes from: its own small line under it, a site or what you gave. */
.facts .src { display: block; margin: 0.1rem 0 0; color: var(--muted); } .facts a.src { color: var(--accent); }
.checks { list-style: none; padding-left: 0; }
/* Facts standing on their own (out of a row): no rail rule, three to a row. */
.brief > .stack > .part--aside:has(.facts) { border-left: 0; padding-left: 0; }
/* ... as a spec sheet: each fact a row, its label in a column at the left and its value beside it, in two columns each read down (not rows across: a one-line fact beside a paragraph leaves a hole). */
@media screen and (min-width: 761px) { .brief > .stack > .part--aside .facts__cols { display: flex; gap: 0 1.75rem; } .brief > .stack > .part--aside .facts__cols > dl { flex: 1 1 0; min-width: 0; } .brief > .stack > .part--aside .facts .fact { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); column-gap: 0.75rem; align-items: start; padding: 0.4rem 0; border-top: 1px solid var(--line); } .brief > .stack > .part--aside .facts .fact dt { padding-top: 0.15rem; border-top: 0; } .brief > .stack > .part--aside .facts .fact dd { margin: 0; } }
.agenda ol li .ask-line { margin-top: 0.3rem; padding-left: 0.6rem; border-left: 2px solid var(--accent); color: var(--text); }
.ask-line b { margin-right: 0.25rem; font: 600 0.625rem var(--display); letter-spacing: 0.08em; text-transform: uppercase; color: var(--accent); }
.agenda ol { margin: 0 0 1rem; padding: 0; list-style: none; counter-reset: pt; display: grid; gap: 0.75rem; }
.agenda ol li { counter-increment: pt; display: grid; grid-template-columns: 2rem minmax(0, 1fr); column-gap: 0.5rem; }
.agenda ol li::before { content: counter(pt); grid-row: span 2; font: 700 0.875rem var(--mono); color: var(--accent); }
.agenda ol.numerals li::before { font-size: 1.75rem; line-height: 1; }
.agenda ol li span { grid-column: 2; font-size: 0.875rem; }
.agenda ul { margin: 0 0 1rem; padding-left: 1.2rem; display: grid; gap: 0.3rem; }
.sec + .sec { margin-top: 1rem; }
.steps { margin: 0 0 0.5rem; padding: 0; list-style: none; counter-reset: st; display: grid; gap: 0.5rem; }
.steps li { counter-increment: st; display: grid; grid-template-columns: 1.75rem minmax(0, 1fr); column-gap: 0.5rem; font-size: 0.875rem; }
.steps li::before { content: counter(st); grid-row: span 3; font: 700 0.875rem var(--mono); color: var(--accent); }
.steps li > * { grid-column: 2; }
.callout .art { float: right; width: 6rem; height: 4.5rem; margin: 0 0 0.5rem 1rem; border-radius: 8px; }
.lad { display: grid; gap: 0.4rem; margin: 0.25rem 0; }
.lad-row { display: grid; grid-template-columns: minmax(7rem, 28%) minmax(0, 1fr) minmax(7rem, 24%); gap: 0.6rem; align-items: center; font-size: 0.875rem; }
.lad-lab { font-weight: 600; }
.lad-track { position: relative; height: 1.1rem; background: var(--raised); border-radius: 3px; }
.lad-track i { position: absolute; top: 0; bottom: 0; background: var(--accent); border-radius: 3px; }
.lad-axis { position: relative; height: 1rem; margin: 0 calc(24% + 0.6rem) 0 calc(28% + 0.6rem); font: 0.6875rem var(--mono); color: var(--muted); }
.lad-axis span { position: absolute; transform: translateX(-50%); white-space: nowrap; }
.lad-axis span:first-child { transform: none; } .lad-axis span:last-child { transform: translateX(-100%); }
.split-bar { display: flex; gap: 2px; height: 1.4rem; border-radius: 3px; overflow: hidden; }
.split-bar i { background: var(--accent); } .split-bar i:nth-child(even) { background: var(--muted); }
.split ul { margin-top: 0.5rem; } .split b { font-family: var(--mono); color: var(--accent); }
.lad, .split, .flow { break-inside: avoid; }
.quotes { display: grid; gap: 1rem; }
.quotes figure { margin: 0; padding-left: 0.75rem; border-left: 2px solid var(--line); }
.quotes figure > .tag { margin-bottom: 0.3rem; }
.quotes figure.lead { border-left: 3px solid var(--accent); } .quotes figure.lead blockquote { font-size: 1.1875rem; }
.quotes blockquote { margin: 0; }
.quotes figcaption { font-size: 0.75rem; color: var(--muted); margin-top: 0.25rem; overflow-wrap: anywhere; }
.tag { font: 600 0.625rem/1 var(--display); letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent); }
.ask { margin: 0.3rem 0 0; font-size: 0.875rem; } .ask b { font: 600 0.625rem var(--display); letter-spacing: 0.06em; text-transform: uppercase; color: var(--accent); }
.plain { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.25rem; font-size: 0.875rem; }
.kv { display: grid; grid-template-columns: max-content 1fr; gap: 0.25rem 1rem; margin: 0; }
.kv dt { color: var(--muted); } .kv dd { margin: 0; }
.tbl { overflow-x: auto; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); }
dl.run { margin: 0.3rem 0 0; display: grid; grid-template-columns: max-content 1fr; gap: 0.15rem 0.6rem; font-size: 0.92em; }
dl.run dt { font-family: var(--mono, ui-monospace, monospace); font-size: 0.78em; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); padding-top: 0.15em; }
dl.run dd { margin: 0; }
ol.rb { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
ol.rb > li { display: grid; grid-template-columns: 2.1rem 1fr; gap: 0 0.7rem; padding: 0.6rem 0.75rem; border: 1px solid var(--line); border-radius: 8px; break-inside: avoid; }
ol.rb .rb__n { font: 700 1.6em/1 var(--mono, ui-monospace, monospace); color: var(--accent, #0f766e); }
ol.rb p { margin: 0.25rem 0 0; }
ol.rb .rb__t { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.35rem; }
ol.rb .rb__box { display: inline-block; width: 0.8em; height: 0.8em; border: 1.5px solid var(--muted); border-radius: 2px; margin-right: 0.2rem; transform: translateY(0.08em); }
ol.rb .rb__see b { color: var(--accent, #0f766e); }
ol.rb .rb__stuck { font-size: 0.9em; color: var(--muted); }
ol.rb .rb__stuck b { font-family: var(--mono, ui-monospace, monospace); font-size: 0.85em; text-transform: uppercase; letter-spacing: 0.06em; color: #b45309; margin-right: 0.3rem; }
.rb__progress { margin: 0 0 0.5rem; font: 600 0.8em/1.2 var(--mono, ui-monospace, monospace); text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
.rb__progress .rb__blank { display: inline-block; width: 1.6rem; border-bottom: 1px solid var(--muted); }
.rb__phase { margin: 0.9rem 0 0.4rem; font: 600 0.8em/1.2 var(--mono, ui-monospace, monospace); text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent, #0f766e); break-after: avoid; }
.rb__phase span { color: var(--muted); }
.rb__progress + .rb__phase { margin-top: 0.3rem; }
ol.rb + .rb__phase { margin-top: 1rem; }
ol.rb figure.copy { margin-top: 0.45rem; }
/* A runbook as a lesson (ADR-0097). */
.rl > .eyebrow { margin-top: 0.7rem; }
.rl__out { margin: 0; font-size: 1.1em; line-height: 1.5; }
.rl__goals, .rl__needs, .rl__kp { list-style: none; margin: 0.25rem 0 0; padding: 0; }
.rl__goals li { padding-left: 1.2rem; text-indent: -1.2rem; margin: 0.15rem 0; }
.rl__goals li::before { content: "→"; color: var(--accent, #0f766e); display: inline-block; width: 1.2rem; text-indent: 0; }
.rl__needs { columns: 2; column-gap: 1.5rem; }
.rl__needs li { break-inside: avoid; margin: 0.15rem 0; }
.rl__needs .rb__box { display: inline-block; width: 0.8em; height: 0.8em; border: 1.5px solid var(--muted); border-radius: 2px; margin-right: 0.45rem; transform: translateY(0.08em); }
.rl__done { margin: 0; padding: 0.4rem 0.6rem; border-left: 3px solid var(--accent, #0f766e); }
.rl__done b { color: var(--accent, #0f766e); margin-right: 0.25rem; }
.rl__kp { counter-reset: kp; }
.rl__kp li { counter-increment: kp; padding-left: 1.6rem; position: relative; margin: 0.2rem 0; }
.rl__kp li::before { content: counter(kp); position: absolute; left: 0; font: 700 1.05em/1.35 var(--mono, ui-monospace, monospace); color: var(--accent, #0f766e); }
.rl__check { margin: 0.25rem 0 0; }
.rl__check dt { font-weight: 600; margin-top: 0.35rem; }
.rl__check dd { margin: 0.1rem 0 0; color: var(--muted); }
figure.copy { margin: 0; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; break-inside: avoid; }
figure.copy figcaption { padding: 0.35rem 0.7rem; border-bottom: 1px solid var(--line); }
figure.copy pre { margin: 0; padding: 0.6rem 0.75rem; font: 0.8em/1.5 var(--mono, ui-monospace, SFMono-Regular, Menlo, monospace); white-space: pre-wrap; overflow-wrap: anywhere; }
.chart-pic { margin: 0; } .chart-pic img { display: block; max-width: 100%; height: auto; border-radius: 8px; border: 1px solid var(--line); background: #fff; }
table { width: 100%; border-collapse: collapse; font-size: 0.8125rem; }
th, td { text-align: left; padding: 0.4rem 0.75rem; border-bottom: 1px solid var(--line); vertical-align: top; }
th { font: 600 0.6875rem var(--display); letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
.fullset { display: grid; gap: 1.5rem; }
.full { border-top: 2px solid var(--line-strong); padding-top: 1rem; display: grid; gap: 0.5rem; }
.full__head { display: flex; gap: 0.75rem; align-items: baseline; } .full__name { margin: 0; font-size: 1rem; }
.full__facts { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 0.3rem 1rem; margin: 0; font-size: 0.875rem; }
.full__facts div { display: contents; } .full__facts dt { color: var(--muted); } .full__facts dd { margin: 0; overflow-wrap: anywhere; }
.full h4 { margin: 0.25rem 0; font: 600 0.6875rem var(--mono); letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); }
.full ul { margin: 0; padding-left: 1.1rem; font-size: 0.875rem; } .full p { margin: 0 0 0.5rem; font-size: 0.875rem; }
/* A picture sits in its frame, whole (never cropped), however big the file. */
.pic { flex: none; display: block; position: relative; overflow: hidden; max-width: 100%; border-radius: 8px; background: var(--raised); }
.pic img { display: block; width: 100%; height: 100%; object-fit: contain; }
.pic.is-tile { background: #fff; border: 1px solid var(--line); }
.pic.is-tile img { padding: 3px; }
.pic.is-logo img { padding: 4px; }
.pic.is-empty { background: transparent; }
.pic--thumb { width: 3rem; height: 2.25rem; }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: 0.75rem; }
.card { margin: 0; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; background: var(--surface); break-inside: avoid; }
.card__pic { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: contain; background: var(--raised); }
.card__pic.is-logo { object-fit: contain; padding: 0.75rem; }
.photo { margin: 0; break-inside: avoid; }
.photo img { display: block; max-width: 100%; max-height: 26rem; border-radius: 8px; background: var(--raised); }
.photo figcaption { margin-top: 0.35rem; }
.card figcaption { padding: 0.5rem 0.625rem 0.625rem; font-size: 0.8125rem; line-height: 1.35; }
.card figcaption b { display: block; font-weight: 600; }
.stories { display: grid; gap: 0.75rem; }
.story { display: flex; gap: 0.75rem; align-items: flex-start; break-inside: avoid; }
.story__pic { flex: none; width: 6rem; aspect-ratio: 4 / 3; object-fit: contain; border-radius: 8px; background: var(--raised); }
.story p { margin: 0.125rem 0; }
.callout .art.is-photo { width: 9rem; height: 6rem; object-fit: contain; background: var(--raised); }
.pic--hero { width: 100%; max-width: 18rem; aspect-ratio: 4 / 3; border-radius: 10px; }
.pic__kind { position: absolute; left: 0.4rem; bottom: 0.4rem; padding: 0.1rem 0.4rem; border-radius: 4px; background: rgba(28, 25, 23, 0.7); color: #fff; font: 500 0.625rem/1.4 var(--mono); letter-spacing: 0.04em; }
/* The TL;DR picture's card (a Picture part), drawn for a 1080px picture, scaled to the column. */
${TLDR_CSS}
.brief .tl { zoom: 0.6; border-radius: 12px; }
@media print {  @page { margin: 16mm 14mm; }
  .brief .tl { zoom: 0.52; break-inside: avoid; }
  body { font-size: 10.5pt; }
  .brief { max-width: none; padding: 0; gap: 1rem; }
  /* Small things stay whole; a part may split across pages (kept whole inside a grid column, Chrome moves it to the next page and prints what follows over it). */
  figure, .profile, .agenda li, .facts dt, .facts dd, .plain li, tr, .full, .steps li { break-inside: avoid; }
  .facts dt { break-after: avoid; }
  /* Columns as flex, not grid: Chrome doesn't grow a grid row when a part in it is pushed to the next page, so what follows prints over it. */
  .cols { display: flex !important; align-items: flex-start; }
  .cols > * { flex: var(--w, 1) 1 0; container-type: inline-size; }
  .brief, .stack { display: block; }
  .brief > * + * { margin-top: 1rem; } .stack > * + * { margin-top: 1.5rem; }
  /* A card in a narrow column: its picture above its words, not squeezing them. */
  @container (max-width: 20rem) { .profile { grid-template-columns: 1fr; } .profile__pic { width: 4.5rem; } }
  .part__head { break-after: avoid; }
  h2 { break-after: avoid; }
  .appendix:first-of-type, .fullset { break-before: page; }
  .profile__mono, .part--band, .tag { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  /* A rail of facts beside a shorter part leaves half a page empty, then runs on alone: on paper the two stack, the facts as a spec sheet in two columns (two lists side by side, which break cleanly between pages; CSS columns split a fact at the foot of a page). */
  .cols:has(.part--aside .facts) { display: block !important; }
  .cols:has(.part--aside .facts) > * + * { margin-top: 1.25rem; }
  .part--aside:has(.facts) { border-left: 0; padding-left: 0; }
  .part--aside .facts__cols { display: flex; gap: 0 1.75rem; } .part--aside .facts__cols > dl { flex: 1 1 0; min-width: 0; }
  .part--aside .facts .fact { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); column-gap: 0.75rem; align-items: start; padding: 0.4rem 0; border-top: 1px solid var(--line); }
  .part--aside .facts .fact dt { padding-top: 0.15rem; border-top: 0; } .part--aside .facts .fact dd { margin: 0; }
  .fact { break-inside: avoid; }
  /* Lists as blocks (a grid's rows don't take break rules): a label stays with its list, and a list never leaves one line alone on a page. */
  .agenda ol, .agenda ul, .plain, .quotes { display: block; }
  .agenda ol > li + li { margin-top: 0.75rem; } .agenda ul > li + li, .plain > li + li { margin-top: 0.3rem; } .quotes > figure + figure, .quotes > p { margin-top: 1rem; }
  .eyebrow { break-after: avoid; }
  .agenda ul > li:first-child, .plain > li:first-child, .agenda ul > li:nth-last-child(2), .plain > li:nth-last-child(2) { break-after: avoid; }
  p, li, dd, blockquote { orphans: 2; widows: 2; }
  /* A table that runs onto the next page: ruled, not boxed (a box breaks open at the foot of the page), its headings again at the top. */
  .tbl { overflow: visible; border: 0; border-top: 1px solid var(--line-strong); border-radius: 0; background: none; }
  thead { display: table-header-group; }
  /* How it was researched: small, its latest three lines (the extended brief has them all) and where it looked in two columns, kept with the page's last line. */
  .log { font-size: 8.5pt; } .log--short > li:nth-child(n+4) { display: none; }
  .log--where { columns: 2; column-gap: 1.5rem; } .log--where > li { break-inside: avoid; }
  .cols:has(.log) { break-inside: avoid; }
  footer { break-before: avoid; }
  /* Paper has less contrast than a screen: a talking point's reasoning in the text colour, not the muted one. */
  .agenda ol li span.muted { color: var(--text); }
  /* A table needs no tinted panel behind it. */
  .part--band:has(.tbl) { background: none; padding: 0; }
}
`;
  const body = html`  ${briefHead({
    line: `${subtitle ?? 'Answer'}${args.full ? ' · extended' : ''} · ${fmtDate(now)}`,
    title: nb.title,
    ...(nb.statement && !(header && header.statement === false) ? { statement: nb.statement } : {}),
    links: briefLinks(nb, args.entries).map((u) => ({ url: u, label: linkWords(u) })),
    ...(nb.meeting?.when || nb.meeting?.goal ? { meeting: { ...(nb.meeting.when ? { when: meetingWhenWords(nb.meeting.when) } : {}), ...(nb.meeting.goal ? { goal: nb.meeting.goal } : {}) } } : {}),
    ...(sideId ? { side: node(p, sideId) } : {}),
    ...(covered ? { cover: cover! } : {}),
  })}
  ${fresh && !fresh.empty ? html`<section class="whatsnew" aria-label="What's new"><div class="eyebrow">What's new since ${fmtDate(new Date(fresh.since))}</div><ul>${whatsNewLines(fresh).map((l) => html`<li>${l}</li>`) as unknown as SafeHtml[]}</ul></section>` : html``}
  ${node(p, 'root')}
  ${args.full ? behindThePage(nb, args.entries, data.notebook, args.history, pic) : html``}
  ${experiment?.setup?.length ? html`<section class="part part--feature appendix"><div class="part__head"><h2>How it was run</h2>${experiment.runs ? html`<span class="part__note">${experiment.runs}</span>` : html``}</div>
    <div class="facts"><dl>${experiment.setup.map((x) => html`<dt>${x.label}</dt><dd>${x.lines.map((l, i) => html`${i ? html`<br>` : html``}${l}`) as unknown as SafeHtml[]}</dd>`) as unknown as SafeHtml[]}</dl></div></section>` : html``}
  ${briefPictures(args.added)}
  ${briefSources(notes)}
  ${briefColophon({
    // The research log is a sentence here; the extended brief and the notebook have it line by line.
    ...(logged ? { places: data.notebook.coverage.sources.map((x) => ({ name: x.name, found: x.status === 'found' ? Number(x.found) || 0 : 0 })) } : {}),
    note: experiment
      ? `From the experiment as it stood on ${fmtDate(now)}: its numbers are counted from its runs, and hold for this ask, when it was run. Made with sua.`
      : `From the notebook as it was on ${fmtDate(now)}: facts as their pages gave them, each with its source. Made with sua.`,
  })}`;
  return briefPage({ title: nb.title, theme, css, body, ...(args.print ? { print: true } : {}) });
}
