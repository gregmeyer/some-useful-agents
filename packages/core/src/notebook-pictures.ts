/**
 * An answer's pictures, for what shows them outside the dashboard (sua's MCP
 * App): the TL;DR picture, then the pictures filed with the answer (a
 * poster, an illustration, an agent's graphic, one you added), newest first.
 *
 * A poster drawn since the answer was last written leads the TL;DR as the
 * whole card, so it stands for the TL;DR picture and the drawn card isn't
 * listed too. One drawn before the answer was rewritten is listed with the
 * rest, as out of date.
 */
import type { Notebook, NotebookStore } from './notebooks.js';

/** The agent that draws an answer's poster. */
export const ANSWER_POSTER_AGENT = 'answer-poster';

export interface AnswerPicture {
  /** `tldr`, or the note holding it. */
  id: string;
  kind: 'tldr' | 'poster' | 'picture';
  title: string;
  /** Who made it: the agent's id, "you", or "sua" for the TL;DR card. */
  by: string;
  at: string;
  contentType: string;
  bytes: number;
  /** A poster drawn before the answer was last rewritten: its lead may not be the answer's any more. */
  stale?: boolean;
}

/** What pictures an answer has, the one that leads first. Reads sizes only, not the images. */
export function answerPictures(store: NotebookStore, nb: Pick<Notebook, 'id' | 'answer'>): AnswerPicture[] {
  const entries = store.entries(nb.id, 100000);
  const written = nb.answer?.at;
  const filed: AnswerPicture[] = [];
  for (const id of store.pictureNoteIds(nb.id)) {
    const e = entries.find((x) => x.id === id);
    const photo = e ? store.photo(id) : undefined;
    if (!e || !photo) continue;
    const agent = e.by.startsWith('agent:') ? e.by.slice('agent:'.length) : undefined;
    const poster = agent === ANSWER_POSTER_AGENT;
    filed.push({
      id, kind: poster ? 'poster' : 'picture', title: e.title, by: agent ?? e.by, at: e.createdAt,
      contentType: photo.contentType, bytes: photo.bytes.length,
      ...(poster && written && e.createdAt < written ? { stale: true } : {}),
    });
  }
  filed.reverse();
  const leadingPoster = filed.find((p) => p.kind === 'poster' && !p.stale);
  const drawn = leadingPoster ? undefined : store.tldrPng(nb.id);
  const tldr: AnswerPicture[] = drawn ? [{ id: 'tldr', kind: 'tldr', title: 'TL;DR picture', by: 'sua', at: drawn.drawnAt, contentType: 'image/png', bytes: drawn.bytes.length }] : [];
  // The leading poster first: it is the TL;DR picture.
  const rest = filed.filter((p) => p !== leadingPoster);
  return [...tldr, ...(leadingPoster ? [leadingPoster] : []), ...rest];
}

/** One picture's image, by the id answerPictures gave; undefined when it's gone. */
export function answerPictureBytes(store: NotebookStore, notebookId: string, pictureId: string): { contentType: string; bytes: Uint8Array } | undefined {
  if (pictureId === 'tldr') { const t = store.tldrPng(notebookId); return t ? { contentType: 'image/png', bytes: t.bytes } : undefined; }
  if (!store.pictureNoteIds(notebookId).includes(pictureId)) return undefined;
  const p = store.photo(pictureId);
  return p ? { contentType: p.contentType, bytes: p.bytes } : undefined;
}
