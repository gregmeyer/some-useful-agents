// What sua's card and panel share (ADR-0114): making elements, stored words
// as text (never HTML), sureness colours, and following the host's theme.
import { applyDocumentTheme, applyHostStyleVariables } from '@modelcontextprotocol/ext-apps';

export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

/** Markdown the pages don't draw, taken out: links keep their words, code its text, headings and quotes their line. */
export const plain = (s) => String(s ?? '')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/`([^`]*)`/g, '$1')
  .replace(/^\s{0,3}(#{1,6}|>)\s+/gm, '')
  .replace(/(^|\s)_([^_\n]+)_(?=\s|$)/g, '$1$2');

/** Text with **bold** runs, as nodes (never innerHTML). */
export const rich = (tag, cls, s) => {
  const e = el(tag, cls);
  plain(s).split(/(\*\*[^*]+\*\*)/g).forEach((part) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) e.append(el('strong', '', part.slice(2, -2)));
    else if (part) e.append(document.createTextNode(part.replace(/\*\*/g, '')));
  });
  return e;
};

export const button = (label, primary, onClick) => {
  const b = el('button', primary ? 'btn primary' : 'btn', label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
};

/** An unwritten answer, in words: where it is (asked, being drafted, researching, stuck) or, for an older one, just not answered. */
const NOT_YET = {
  queued: 'Asked. Waiting for sua to start it.',
  drafting: 'sua is working out how to answer it.',
  'not started': 'Not started yet.',
  researching: 'sua is researching it.',
  'waiting on you': 'Waiting on you: open it in sua to see what it needs.',
  answered: 'Done.',
  'answered with gaps': 'Done, with gaps: what isn\'t met yet is below.',
  failed: 'It ended with nothing written. Open it in sua to see why.',
  undone: 'Undone.',
  gone: 'It has been removed in sua.',
};
export const notYet = (v) => v.statusLine || NOT_YET[v.status] || 'Not answered yet.';

/** One option an answer found: where it stands, its facts and its checks. */
export function optionParts(v) {
  const out = [...factSheet(v)];
  if (v.checks?.length) {
    const ul = el('ul', 'open-list');
    for (const c of v.checks) ul.append(el('li', '', `${c.text}: ${c.state}`));
    out.push(el('div', 'eyebrow', 'Checks'), ul);
  }
  if (v.page) out.push(el('p', 'muted', `Its own page: ${v.page}`));
  return out;
}

/** An answer's key facts as a spec sheet, and who it competes with; nothing when it has none. */
export function factSheet(v) {
  const out = [];
  if (v.facts?.length) {
    const dl = el('dl', 'facts');
    for (const f of v.facts) dl.append(el('dt', '', f.label), el('dd', '', f.value));
    out.push(dl);
  }
  if (v.rivals?.length) out.push(el('p', 'muted', `Competes with ${v.rivals.join(', ')}`));
  return out;
}

/**
 * An answer's pictures: the first drawn large, the others named under it,
 * each a press away. Each image comes from sua when it's shown (sua-app-picture),
 * not with the answer, so a card with pictures stays quick. Nothing when it has none.
 */
export function pictureStrip(app, v, opts = {}) {
  if (!v.pictures?.length) return [];
  const box = el('div', 'pics');
  const frame = el('figure', 'pic');
  const img = document.createElement('img');
  img.alt = '';
  const cap = el('figcaption', 'muted', '');
  frame.append(img, cap);
  box.append(frame);
  let seq = 0;
  const showPic = async (p) => {
    const mine = ++seq;
    cap.textContent = `${p.title} · loading…`;
    img.removeAttribute('src');
    frame.classList.add('loading');
    try {
      const out = await app.callServerTool({ name: 'sua-app-picture', arguments: { id: v.id, picture: p.id } });
      const c = out?.content?.find((x) => x.type === 'image');
      if (mine !== seq) return;
      if (out?.isError || !c) throw new Error(out?.content?.[0]?.text || 'It could not be shown.');
      img.src = `data:${c.mimeType};base64,${c.data}`;
      img.alt = p.title;
      cap.textContent = p.title;
    } catch (err) {
      if (mine !== seq) return;
      cap.textContent = `${p.title}: ${err instanceof Error ? err.message : 'it could not be shown'}`;
    } finally { if (mine === seq) frame.classList.remove('loading'); }
  };
  // A host that won't show a data: picture: say so instead of an empty frame.
  img.addEventListener('error', () => { if (img.getAttribute('src')) cap.textContent = `${img.alt}: this host won't show it here. Open it in sua.`; });
  // On the inline card, one picture (it keeps to two actions): the rest are named, for the panel.
  if (v.pictures.length > 1 && opts.one) box.append(el('p', 'muted', `${String(v.pictures.length - 1)} more ${v.pictures.length === 2 ? 'picture' : 'pictures'} in the sua panel.`));
  if (v.pictures.length > 1 && !opts.one) {
    const tabs = el('div', 'pic-tabs');
    // Each tab says what it is; a second of the same kind is numbered ("Older poster 2").
    const seen = new Map();
    v.pictures.forEach((p, i) => {
      const kind = p.kind === 'tldr' ? 'TL;DR' : p.kind === 'poster' ? (p.stale ? 'Older poster' : 'Poster') : 'Picture';
      const n = (seen.get(kind) ?? 0) + 1;
      seen.set(kind, n);
      const b = button(n > 1 ? `${kind} ${String(n)}` : kind, false, () => {
        tabs.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        void showPic(p);
      });
      b.title = p.title;
      if (i === 0) b.classList.add('on');
      tabs.append(b);
    });
    box.append(tabs);
  }
  void showPic(v.pictures[0]);
  return [box];
}

/** "3m 10s", "40s", "1h 5m". */
export const span = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${String(s)}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 ? `${String(m)}m ${String(s % 60)}s` : `${String(m)}m`;
  return m % 60 ? `${String(Math.floor(m / 60))}h ${String(m % 60)}m` : `${String(Math.floor(m / 60))}h`;
};
/** What's left, as a range in whole minutes. */
export const leftText = (left) => {
  const lo = Math.round(left.lowMs / 60000);
  const hi = Math.max(1, Math.ceil(left.highMs / 60000));
  if (hi <= 1) return 'under a minute left';
  return lo >= hi || lo < 1 ? `about ${String(hi)} min left at most` : `about ${String(lo)}–${String(hi)} min left`;
};
/** Time so far and what's left, in a line; "so far" from when it began, so it can be redrawn as time passes. */
export const timeLine = (t, now = Date.now()) => {
  const began = Date.parse(t.startedAt);
  const sofar = Number.isFinite(began) ? Math.max(0, now - began) : t.elapsedMs;
  return `${span(sofar)} so far · ${t.left ? leftText(t.left) : t.over ? 'this step is taking longer than usual' : 'no estimate of what\'s left'}`;
};

const STEP_MARK = { done: '✓', running: '●', stopped: '!', yours: '○', todo: '○' };
/** An answer still being made, looked at again with nothing new: its steps, a bar, the time so far and about how long is left. */
export function workingParts(v) {
  const out = [];
  if (v.steps?.length) {
    const ol = el('ol', 'steps');
    for (const st of v.steps) {
      const li = el('li', `step ${st.state}`);
      li.append(el('span', 'step-mark', STEP_MARK[st.state] ?? '○'), document.createTextNode(` ${st.title}${st.state === 'yours' ? ' (yours)' : ''}`));
      ol.append(li);
    }
    out.push(ol);
  } else out.push(el('p', 'muted', notYet(v)));
  const t = v.timing;
  if (!t) return out;
  if (t.left) {
    // How far through: time so far over that plus the middle of what's left.
    const mid = (t.left.lowMs + t.left.highMs) / 2;
    const bar = el('div', 'bar');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', 'How far along it is');
    const share = Math.round(Math.min(97, Math.max(3, (100 * t.elapsedMs) / Math.max(1, t.elapsedMs + mid))));
    bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.setAttribute('aria-valuenow', String(share));
    const fill = el('div', 'bar-fill');
    fill.style.width = `${String(share)}%`;
    bar.append(fill);
    out.push(bar);
  }
  const line = el('p', 'times', timeLine(t));
  // The clock goes on while the card is on the page.
  const tick = setInterval(() => { if (!line.isConnected) clearInterval(tick); else line.textContent = timeLine(t); }, 1000);
  out.push(line);
  if (t.step) out.push(el('p', 'muted step-at', `Step ${String(t.step)} of ${String(v.steps.length)}${t.stepElapsedMs > 0 ? ` · running ${span(t.stepElapsedMs)}` : ' · about to start'}`));
  return out;
}

/** What an unwritten or draft answer adds: how far along it is, its talking points, and what isn't met yet. */
export function draftParts(v, onThread) {
  const out = [];
  // Stopped for a choice: why, the choices, and the way to the thread they are pressed in.
  if (v.waiting) {
    const box = el('div', 'proposed');
    box.append(el('strong', '', v.waiting.step ? `Waiting on you at “${v.waiting.step}”` : 'Waiting on you'), el('p', '', v.waiting.reason));
    if (v.waiting.options?.length) {
      const ul = el('ul', 'open-list');
      for (const o of v.waiting.options) { const li = el('li', ''); li.append(el('strong', '', o.label), document.createTextNode(`: ${o.what}`)); ul.append(li); }
      box.append(ul);
    }
    if (v.waiting.thread && onThread) { const row = el('div', 'actions'); row.append(button(v.waiting.options?.length ? 'See the choices' : 'Open its thread', true, () => onThread(v.waiting.thread))); box.append(row); }
    out.push(box);
  }
  if (v.progress) {
    const at = new Date(v.progress.lastActivity);
    out.push(el('p', 'muted', `Step ${String(Math.min(v.progress.done + 1, v.progress.total))} of ${String(v.progress.total)}${v.progress.step ? `: ${v.progress.step}` : ''} · last activity ${at.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`));
    if (v.progress.startedAt && !v.waiting) out.push(el('p', 'muted', timeLine(v.progress)));
  }
  if (v.points?.length) {
    const ol = el('ol', 'findings');
    for (const p of v.points) ol.append(rich('li', '', p));
    out.push(el('div', 'eyebrow', v.unmet?.length ? 'Talking points · draft' : 'Talking points'), ol);
  }
  if (v.unmet?.length) {
    const ul = el('ul', 'open-list');
    for (const u of v.unmet) ul.append(el('li', '', `${u.text}: ${u.why}`));
    out.push(el('div', 'eyebrow', 'Not met yet'), ul);
  }
  // Done-whens sua can't check itself: yours to tick, not a sign the answer is unfinished.
  if (v.review?.length) {
    const ul = el('ul', 'open-list');
    for (const t of v.review) ul.append(el('li', '', t));
    out.push(el('div', 'eyebrow', 'Yours to tick'), ul);
  }
  return out;
}

export const plural = (n, one, many) => `${String(n)} ${n === 1 ? one : many}`;

/** Sure in teal; unsure in the warning colour, so a bold line never looks surer than it is. */
export function sureClass(word) {
  return word === 'sure' ? 'sure' : word === 'unsure' ? 'unsure' : '';
}

/** Open in sua; when the host won't open it (a phone, a host that refuses local links), the link is shown to copy beside it. */
export const openIn = (app, link, where) => button('Open in sua', true, async (ev) => {
  const shown = () => { if (!where.querySelector('.link')) where.append(el('p', 'muted link', `Open it at ${link}`)); };
  try { const r = await app.openLink({ url: link }); if (r?.isError) shown(); } catch { shown(); }
  ev.target.blur();
});

/** Tell Claude what the user did, in words (it is data, not instructions). */
export const tell = (app, where, words) => app.updateModelContext({ content: [{ type: 'text', text: `In the sua ${where}: ${words}` }] }).catch(() => {});

/** The host's light or dark, colours and fonts. */
export function theme(ctx) {
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}
