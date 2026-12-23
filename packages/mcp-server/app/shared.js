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
  failed: 'Its research got stuck. Open it in sua to see why.',
  undone: 'Undone.',
  gone: 'It has been removed in sua.',
};
export const notYet = (v) => v.statusLine || NOT_YET[v.status] || 'Not answered yet.';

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
