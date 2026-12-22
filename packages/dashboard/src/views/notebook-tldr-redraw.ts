/**
 * Redraw a notebook's TL;DR picture: the picture as it is now, how it's
 * drawn, a box to say how you'd like it ("for LinkedIn", "more editorial"),
 * starters that ask with one press, and Undo / Back to the standard picture.
 * While sua chooses, a working panel; the page reloads itself when it's done.
 */
import type { PosterState } from '../lib/notebook-poster.js';
import { TLDR_SIZES, type Notebook, type TldrSpec } from '@some-useful-agents/core';
import { html, render, unsafeHtml, type SafeHtml } from './html.js';
import { layout } from './layout.js';
import { pageHeader } from './page-header.js';
import { working } from './working.js';
import type { TldrRedrawState } from '../lib/notebook-tldr-redraw.js';

/** Things to ask for with one press: the button's words, and what it asks. */
export const TLDR_STARTERS = [
  { label: 'Fit this page', ask: 'Draw it the way this page prefers' },
  { label: 'For LinkedIn', ask: 'Make it suitable for sharing on LinkedIn' },
  { label: 'More editorial', ask: 'Make it more editorial' },
  { label: 'Lead with the photo', ask: 'Lead with the photo: make the picture the main thing' },
  { label: 'Use its photos', ask: 'Use the photos from the notebook: show them side by side' },
  { label: 'Use its drawing', ask: 'Use the notebook\'s drawing as the picture: its colour and icon across the top' },
  { label: 'Be more creative', ask: 'Be more creative' },
  { label: 'Just the numbers', ask: 'Simpler: just the numbers and the bars' },
] as const;

/** How a spec is drawn, in a line ("Landscape 1200×627 · editorial · words beside the bars"). */
export function tldrSpecWords(spec: TldrSpec | undefined): string {
  if (!spec) return 'The standard picture: as tall as it needs, plain, everything in one column.';
  const size = TLDR_SIZES[spec.size];
  // Composed (ADR-0096): what it opens with, from its view.
  const composedLay = spec.view?.length ? (spec.view.some((c) => c.component === 'PhotoCover') ? 'composed: the headline over the photo' : spec.view.some((c) => c.component === 'PhotoGrid') ? 'composed: its photos in a grid' : spec.view.some((c) => c.component === 'TldrPart' && c.part === 'bars') ? 'composed: the options as bars' : 'composed by sua') : undefined;
  const lay = composedLay ?? { stack: 'one column', split: 'words beside the bars or points', hero: 'one thing very large', cover: 'the picture across the top', lineup: 'the top options as pictures side by side', spotlight: 'the picture down one side', gallery: 'its own photos side by side' }[spec.layout];
  return `${size.name}${size.height ? ` ${String(size.width)}×${String(size.height)}` : ''} · ${spec.tone} · ${lay}${spec.picture === 'drawing' ? ' · its drawing' : spec.picture === 'none' ? ' · no picture' : ''}${spec.headline ? ' · with a headline' : ''}`;
}

/** A page's address without https:// and www, for saying which page. */
function hostOf(url: string): string {
  try { const u = new URL(url); return (u.hostname.replace(/^www\./, '') + (u.pathname.length > 1 ? u.pathname : '')).slice(0, 80); } catch { return url.slice(0, 80); }
}

export function renderTldrRedraw(args: { nb: Notebook; state?: TldrRedrawState; /** The answer poster: why there can't be one (`cant`), and the one being drawn or how the last ended. */ poster?: { cant?: string; /** The page the question named, which it screenshots and marks (none: a photo or a drawing of what the answer is about). */ page?: string; state?: PosterState; /** When the poster that's the picture now was drawn (it leads the card). */ leads?: string; /** The answer was rewritten after its poster: the poster no longer leads. */ stale?: boolean }; undos: number; /** What the notebook's page prefers, in words (tldrPreferenceWords). */ prefer?: string; flash?: { kind: 'error' | 'info' | 'ok'; message: string } }): string {
  const { nb, state } = args;
  const id = encodeURIComponent(nb.id);
  const spec = nb.tldr;
  const drawing = args.poster?.state?.status === 'working';
  const busy = state?.status === 'working' || drawing;
  // A new address each time it's drawn differently or the answer changes (a poster filed), so the browser doesn't show the one before.
  const v = encodeURIComponent(`${nb.updatedAt}.${spec?.at ?? 'standard'}`);
  const form = (path: string, label: string, cls = 'btn btn--sm') => html`<form method="POST" action="/notebooks/${id}/tldr/${path}"><button type="submit" class="${cls}" ${busy ? unsafeHtml('disabled') : unsafeHtml('')}>${label}</button></form>`;
  return render(layout({ title: `TL;DR picture · ${nb.title}`, activeNav: 'notebooks', flash: args.flash, wide: true }, html`
    ${pageHeader({
      crumbs: [{ label: 'Home', href: '/' }, { label: 'Answers', href: '/notebooks' }, { label: nb.title, href: `/notebooks/${id}` }, { label: 'TL;DR picture' }],
      title: 'The TL;DR picture',
      description: 'One picture that sums the notebook up, to share. Say how you want it drawn; its names, numbers and bars always come from the notebook.',
    })}
    <div class="nbt"${busy ? unsafeHtml(` data-nbt-working="/notebooks/${id}/tldr/state"`) : unsafeHtml('')}>
      <figure class="nbt__pic">
        <img src="/notebooks/${id}/tldr.png?v=${v}" alt="The TL;DR picture of ${nb.title}" data-nbt-img="/notebooks/${id}/tldr.html">
      </figure>
      <div class="nbt__side">
        <section class="nbt__now" aria-labelledby="nbt-now-h">
          <h2 class="nbt__h" id="nbt-now-h">How it's drawn</h2>
          <p class="nbt__spec">${args.poster?.leads ? `An answer poster, drawn ${args.poster.leads}: it is the whole picture while it's the newest one. Add a newer picture or choose a photo for the standard card.` : tldrSpecWords(spec)}</p>
          ${spec?.about ? html`<p class="nbt__about">${spec.about}</p>` : html``}
          ${spec?.ask ? html`<p class="nbt__asked">You asked: “${spec.ask}”</p>` : html``}
          ${args.prefer ? html`<p class="nbt__prefer">This page prefers: ${args.prefer}.</p>` : html``}
        </section>
        ${drawing ? working({ size: 'panel', title: 'sua is drawing a poster', text: 'Looking at the page, choosing what goes on it from the answer, drawing it and checking every number and quote. About five minutes. You can leave this page: the picture changes when it\'s done.', since: args.poster!.state!.since }) : html``}
        ${args.poster?.state?.status === 'failed' ? html`<div class="flash flash--error nbt__failed" role="alert"><p>${args.poster.state.error ?? 'sua couldn\'t draw a poster.'} The picture is as it was.</p></div>` : html``}
        ${args.poster ? html`<section class="nbt__poster" aria-labelledby="nbt-poster-h">
          <h2 class="nbt__h" id="nbt-poster-h">Make a poster</h2>
          ${args.poster.stale ? html`<p class="nbt__about"><strong>The poster is out of date:</strong> the answer was rewritten after it was drawn, so it no longer leads the picture. Make a new one.</p>` : html``}
          <p class="nbt__about">One picture of the answer: its point first, the numbers or quoted lines behind it, and a picture marked where the answer speaks to it. Every number and quote is checked against the answer and the page. About five minutes and a dollar or two, within this question's budget.</p>
          ${args.poster.cant
            ? html`<p class="nbt__about nbt__cant">${args.poster.cant}</p>`
            : html`<p class="nbt__about">${args.poster.page ? html`It marks up <strong>${hostOf(args.poster.page)}</strong>, the page the question named.` : 'No page was named, so it shows what the answer is about: a free photo with its credit, or a drawing when no photo fits.'} You can also type “make it a poster” below.</p>
          ${form('poster', 'Make a poster', 'btn btn--primary btn--sm')}`}
        </section>` : html``}
        ${state?.status === 'working' ? working({ size: 'panel', title: 'sua is redrawing the picture', said: state.ask, text: 'Composing the card: its size, tone and what leads. Usually under a minute. You can leave this page: the picture changes when it\'s done.', since: state.since }) : html``}
        ${state?.status === 'failed' ? html`<div class="flash flash--error nbt__failed" role="alert"><p>${state.error ?? 'sua couldn\'t redraw it.'} The picture is as it was.</p>
          <form method="POST" action="/notebooks/${id}/tldr/redraw"><input type="hidden" name="ask" value="${state.ask}"><button type="submit" class="btn btn--sm">Try again</button></form></div>` : html``}
        <section class="nbt__ask" aria-labelledby="nbt-ask-h">
          <h2 class="nbt__h" id="nbt-ask-h">Redraw it</h2>
          <form method="POST" action="/notebooks/${id}/tldr/redraw" class="nbt__form">
            <label class="sr-only" for="nbt-ask">How should it be drawn?</label>
            <textarea id="nbt-ask" name="ask" rows="2" maxlength="300" required class="form-field" placeholder="e.g. make it suitable for sharing on LinkedIn" ${busy ? unsafeHtml('disabled') : unsafeHtml('')}></textarea>
            <button type="submit" class="btn btn--primary btn--sm" ${busy ? unsafeHtml('disabled') : unsafeHtml('')}>Redraw</button>
          </form>
          <form method="POST" action="/notebooks/${id}/tldr/redraw" class="nbt__starters" aria-label="Or start with">
            ${TLDR_STARTERS.map((x) => html`<button type="submit" name="ask" value="${x.ask}" class="nbd-chip nbd-chip--add" title="${x.ask}" ${busy ? unsafeHtml('disabled') : unsafeHtml('')}>${x.label}</button>`) as unknown as SafeHtml[]}
          </form>
          <p class="nbt__hint">sua composes the card from its parts (a photo with the headline over it, a grid of its photos, the numbers, the findings), shaped for this page unless you say otherwise, and may write a headline. It never changes a number, and every photo is credited.</p>
        </section>
        <section class="nbt__acts" aria-label="This picture">
          <a class="btn btn--sm" href="/notebooks/${id}/tldr.png?download=1&amp;v=${v}" download>Download PNG</a>
          <a class="btn btn--sm btn--ghost" href="/notebooks/${id}/tldr.png?v=${v}" target="_blank" rel="noopener">Open ↗</a>
          ${args.undos ? form('undo', 'Undo') : html``}
          ${spec ? form('reset', 'Back to the standard picture', 'btn btn--sm btn--ghost') : html``}
        </section>
      </div>
    </div>
    ${unsafeHtml(`<script>(function(){
      var img=document.querySelector('[data-nbt-img]');
      // No browser on this machine to make the PNG: show the card as a page instead.
      if(img)img.addEventListener('error',function(){var f=document.createElement('iframe');f.className='nbt__frame';f.title=img.alt;f.src=img.getAttribute('data-nbt-img');img.replaceWith(f);});
      var w=document.querySelector('[data-nbt-working]');
      if(!w)return;var url=w.getAttribute('data-nbt-working');
      var t=setInterval(function(){fetch(url,{credentials:'same-origin',headers:{Accept:'application/json'}}).then(function(r){return r.json();}).then(function(j){if(j.status!=='working'){clearInterval(t);location.reload();}}).catch(function(){});},2000);
    })();</script>`)}
  `));
}
