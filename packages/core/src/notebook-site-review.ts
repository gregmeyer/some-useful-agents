/**
 * A site review (ADR-0107): the answer to "does my site read well?", drawn
 * from a read step's read (`Notebook.siteRead`). The writer writes the
 * verdict (the answer itself) and up to three changes; code decides what
 * stands:
 * - a change's "before" must be one of the read's quotes, which were found
 *   on the page word for word, so only code can call it the page's words;
 * - a name, number or promise in its "after" that neither the page nor its
 *   owner said is marked as needing proof;
 * - a qualifier the "before" had ("beta", "2.x", "or later") that the
 *   "after" leaves out is named;
 * - a change resting on a buyer the read assumed says so;
 * and the review's parts are laid out in code, in one order, from the read
 * itself (counts, dates and what it couldn't see in full). Pure.
 */
import { firstWords, fitWords, SITE_PLACES } from './notebook-density.js';
import type { NotebookAnswerSection, NotebookSiteChange, NotebookSiteRead, NotebookSiteReview } from './notebooks.js';

/** Quotes and dashes as plain ones, spacing collapsed, capitals aside (the site reader's own rule). */
export function siteNorm(s: string): string {
  let t = String(s ?? '');
  for (const [a, b] of [['“', '"'], ['”', '"'], ['‘', "'"], ['’', "'"], ['–', '-'], ['—', '-'], [' ', ' '], ['…', '...']] as const) t = t.split(a).join(b);
  return t.replace(/\s+/g, ' ').trim().toLowerCase().replace(/^["'.,;:\s]+|["'.,;:\s]+$/g, '');
}

/** Every quote a read keeps, with where it is when the read says: what a "before" may be. */
export function siteReadQuotes(read: NotebookSiteRead): Array<{ quote: string; section?: string; viewport?: 'desktop' | 'phone' }> {
  const out: Array<{ quote: string; section?: string; viewport?: 'desktop' | 'phone' }> = [];
  for (const o of read.observations) out.push({ quote: o.quote, ...(o.section ? { section: o.section } : {}), ...(o.viewport ? { viewport: o.viewport } : {}) });
  for (const w of read.works) out.push({ quote: w.quote });
  if (read.cta?.quote) out.push({ quote: read.cta.quote });
  for (const p of read.proof) { out.push({ quote: p.claim }); if (p.proof) out.push({ quote: p.proof }); }
  for (const o of read.objections) if (o.answer) out.push({ quote: o.answer });
  for (const j of read.jargon) out.push({ quote: j.quote });
  return out.filter((q) => q.quote);
}

/** Qualifiers a line can carry that an "after" mustn't quietly drop. */
const QUALIFIER = /\b(?:\d+(?:\.\d+)*(?:\.x)?(?:\s*(?:or later|or newer|\+))?|beta|alpha|preview|early access|waitlist|in the works|coming soon|limited|invite[- ]only|for now|experimental)\b/gi;

/** Words an "after" may promise that need proof when the page doesn't say them. */
const PROMISE = /\b(?:free|guaranteed?|instant(?:ly)?|secure|private|unlimited|no[- ]code|any|every|all|always|never|fastest|best|first|only|#1)\b/gi;

/** Small words a line in capitals has that are never a name. */
const SMALL = /^(a|an|and|as|at|by|for|from|in|into|is|it|its|of|on|or|the|to|with|your|our|you|we|now|not|no)$/i;

/** What an "after" says that isn't in what the page or its owner said: numbers, names, promises. Pure. */
export function needsProof(after: string, corpus: string): string[] {
  const have = siteNorm(corpus);
  const out = new Set<string>();
  for (const m of after.matchAll(/[$€£]?\d[\d,.]*(?:\s?%|x\b|\+)?/g)) if (!have.includes(siteNorm(m[0]))) out.add(m[0].trim());
  // A capitalized word that isn't a sentence's first (a product, a company, a customer's name).
  // Checked whole, then word by word: a run in capitals ("ON APPLE VISION PRO") is the page's when each word is.
  for (const m of after.matchAll(/(?<![.!?:]\s|^)\b[A-Z][\w-]*(?:\s+[A-Z][\w-]*)*/g)) {
    const w = m[0].trim();
    if (w.length < 2 || /^(I|I'm|I'll|You|Your|We|Our)$/.test(w) || have.includes(siteNorm(w))) continue;
    const missing = w.split(/\s+/).filter((x) => x.length > 1 && !SMALL.test(x) && !new RegExp(`\\b${siteNorm(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(have));
    if (missing.length) out.add(missing.join(' '));
  }
  for (const m of after.matchAll(PROMISE)) if (!have.includes(siteNorm(m[0]))) out.add(m[0].toLowerCase());
  return [...out].slice(0, 6);
}

/** The qualifiers a "before" has that its "after" leaves out. Pure. */
export function droppedQualifiers(before: string, after: string): string[] {
  const kept = siteNorm(after);
  return [...new Set([...before.matchAll(QUALIFIER)].map((m) => m[0]).filter((q) => !kept.includes(siteNorm(q))))].slice(0, 4);
}

/**
 * The writer's changes, kept only as far as code can stand behind them: a
 * "before" that isn't one of the read's quotes goes (counted); the rest get
 * their place on the page, what needs proof, what they drop, and whether
 * they rest on an assumed buyer. `corpus`: the page's text and what its
 * owner said. `evidence`: the read's note for a quote (its entry id). Pure.
 */
export function cleanSiteReview(raw: unknown, read: NotebookSiteRead, corpus: string, evidence: (quote: string) => string | undefined = () => undefined): NotebookSiteReview | undefined {
  const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' && Array.isArray((raw as { changes?: unknown }).changes) ? (raw as { changes: unknown[] }).changes : [];
  const str = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const quotes = siteReadQuotes(read);
  const all = siteNorm(`${corpus}\n${quotes.map((q) => q.quote).join('\n')}`);
  const assumed = !read.buyer?.given;
  const changes: NotebookSiteChange[] = [];
  let dropped = 0;
  for (const x of list) {
    if (!x || typeof x !== 'object') continue;
    const v = x as Record<string, unknown>;
    const before = str(v.before, 400);
    const after = str(v.after, 400);
    const why = str(v.why, 400);
    if (!before || !after) continue;
    const q = quotes.find((c) => siteNorm(c.quote) === siteNorm(before)) ?? quotes.find((c) => siteNorm(before).length >= 12 && siteNorm(c.quote).includes(siteNorm(before)));
    if (!q) { dropped++; continue; }
    if (changes.some((c) => siteNorm(c.before) === siteNorm(before))) continue;
    const proof = needsProof(after, all);
    const drops = droppedQualifiers(before, after);
    const id = evidence(q.quote);
    changes.push({
      before, after, why,
      ...(q.section ? { section: q.section } : {}),
      ...(q.viewport ? { viewport: q.viewport } : {}),
      ...(proof.length ? { needsProof: proof } : {}),
      ...(drops.length ? { drops } : {}),
      ...(assumed && (v.assumes_buyer === true || v.assumesBuyer === true) ? { assumesBuyer: true } : {}),
      ...(id ? { from: [id] } : {}),
    });
    if (changes.length === 3) break;
  }
  if (!changes.length) return undefined;
  return { changes, ...(dropped ? { dropped } : {}) };
}

const yes = (b: boolean | undefined) => (b === undefined ? '' : b ? 'Yes' : 'No');

/** "under "Pricing", on a phone". */
const whereOf = (c: { section?: string; viewport?: string }) => [c.section ? `under "${c.section}"` : '', c.viewport ? `on a ${c.viewport}` : ''].filter(Boolean).join(', ');

/**
 * A site review's parts, in the order every page and brief shows them:
 * who it's for, the changes, the five-second read, what works, the call to
 * action, claims and proof, objections, words a stranger won't know, what
 * the read couldn't see, then every note the changes didn't use. Empty
 * parts are left out. `evidence`: a quote's note (entry id). Pure.
 */
export function siteReviewSections(read: NotebookSiteRead, review: NotebookSiteReview | undefined, evidence: (quote: string) => string | undefined = () => undefined, traffic?: string): NotebookAnswerSection[] {
  const cite = (q: string | undefined) => { const id = q ? evidence(q) : undefined; return id ? [id] : []; };
  const out: NotebookAnswerSection[] = [];
  // The reader may start with its own "Assumed (the owner left it blank):": said once, after it.
  const bare = (t: string) => t.replace(/^assumed\b[^:]{0,60}:\s*/i, '').replace(/^./, (c) => c.toUpperCase());
  const who = [
    read.buyer ? `**Who it's for:** ${bare(read.buyer.who)} (${read.buyer.given ? 'as you said' : 'assumed from the page; tell sua who it is for and it reads the page again'})` : '',
    read.goal ? `**What it must get them to do:** ${bare(read.goal.what)} (${read.goal.given ? 'as you said' : 'assumed'})` : '',
    traffic ? `**Where they come from:** ${traffic}` : '',
  ].filter(Boolean);
  if (who.length) out.push({ kind: 'text', title: "Who it's for", key: 'site-buyer', body: who.join('\n\n') });
  if (review?.changes.length) {
    out.push({
      kind: 'table', title: 'The top changes', key: 'site-changes', shape: 'compare',
      columns: ['Your page says', 'Say instead', 'Why'],
      rows: review.changes.map((c) => ({
        cells: [
          `"${c.before}"${whereOf(c) ? ` (${whereOf(c)})` : ''}`,
          `${c.after}${c.needsProof?.length ? ` (Needs proof: ${c.needsProof.join(', ')}.)` : ''}${c.drops?.length ? ` (Leaves out: ${c.drops.join(', ')}.)` : ''}`,
          `${c.why}${c.assumesBuyer ? ' (Rests on the assumed buyer.)' : ''}`,
        ],
        from: c.from ?? [],
      })),
      note: 'What your page says is in its own words, each found on the page. A change marked as needing proof adds something the page doesn\'t say yet.',
    });
  }
  const screens = (['desktop', 'phone'] as const).map((k) => [k, read.firstScreen[k]] as const).filter(([, s]) => !!s);
  if (screens.length) {
    out.push({
      kind: 'table', title: 'The first five seconds', key: 'site-five-second',
      columns: ['Screen', 'It says it is', 'For', 'What to do', 'A stranger would say', 'What you mean?'],
      rows: screens.map(([k, s]) => ({ cells: [k === 'desktop' ? 'Desktop' : 'Phone', s!.is, s!.for, s!.do, s!.repeatBack, s!.matches ? 'Yes' : 'No'], from: [] })),
    });
  }
  if (read.works.length) out.push({ kind: 'table', title: 'What works', key: 'site-works', columns: ['Your page says', 'Why it works'], rows: read.works.map((w) => ({ cells: [`"${w.quote}"`, w.why], from: cite(w.quote) })) });
  if (read.cta) {
    const c = read.cta;
    const lines = [
      c.quote ? `**The ask:** "${c.quote}"` : '**The ask:** no main call to action was found on the page.',
      c.competing !== undefined ? `**Competing with it on the first screen:** ${String(c.competing)}` : '',
      c.after ? `**After the click:** ${c.after}` : '',
      c.fits !== undefined ? `**Fits where the product is:** ${c.fits ? 'yes' : 'no'}${c.why ? `. ${c.why}` : ''}` : c.why ?? '',
    ].filter(Boolean);
    out.push({ kind: 'text', title: 'The call to action', key: 'site-cta', body: lines.join('\n\n'), ...(cite(c.quote).length ? { from: cite(c.quote) } : {}) });
  }
  // Where something the page doesn't say is on the site, one click away (ADR-0109).
  const onLinked = (url: string | undefined) => { const l = url ? (read.linked ?? []).find((x) => x.url === url) : undefined; return l ? ` (one click away, on ${l.label})` : ''; };
  const hasLine = (what: string, here: boolean | undefined, there: string | undefined) => (here === undefined ? '' : here ? `${what} on the page: yes.` : there ? `${what}: not on the page, but one click away (${(read.linked ?? []).find((x) => x.url === there)?.label ?? there}).` : `${what} on the page: no${(read.linked ?? []).length ? ', nor on the pages it links to that the read glanced at' : ''}.`);
  if (read.proof.length || read.has.pricing !== undefined || read.has.socialProof !== undefined) {
    out.push({
      kind: 'table', title: 'Claims and their proof', key: 'site-proof',
      columns: ['Claim', (read.linked ?? []).length ? 'Proof on the site' : 'Proof on the page', 'Proof that would land'],
      rows: read.proof.map((p) => ({ cells: [`"${p.claim}"`, p.proof ? `"${p.proof}"${onLinked(p.on)}` : 'None', p.wouldLand ?? ''], from: cite(p.claim), mark: p.proof ? (p.on ? 'away' as const : 'own' as const) : 'none' as const })),
      shape: 'checks',
      note: [hasLine('Pricing', read.has.pricing, read.has.foundOn?.pricing), hasLine('Social proof (customers, reviews, logos)', read.has.socialProof, read.has.foundOn?.socialProof)].filter(Boolean).join(' '),
    });
  }
  if (read.objections.length) out.push({ kind: 'table', title: 'What a buyer would ask', key: 'site-objections', shape: 'checks', columns: ['Objection', (read.linked ?? []).length ? 'The site answers' : 'The page answers'], rows: read.objections.map((o) => ({ cells: [o.objection, o.answer ? `"${o.answer}"${onLinked(o.on)}` : 'Not answered'], from: cite(o.answer), mark: o.answer ? (o.on ? 'away' as const : 'own' as const) : 'none' as const })) });
  if (read.jargon.length) out.push({ kind: 'table', title: "Words a stranger won't know", key: 'site-jargon', shape: 'chips', columns: ['Term', 'Explained where it first appears'], rows: read.jargon.map((j) => ({ cells: [`"${j.quote}"`, yes(j.explained)], from: cite(j.quote), mark: j.explained ? 'yes' as const : 'no' as const })) });
  const date = read.at.slice(0, 10);
  const linkedPages = read.linked ?? [];
  const seen = [
    `Read on ${date}, on a desktop and a phone. ${String(read.quotes.checked)} quotes were checked against the page${read.quotes.dropped ? `; ${String(read.quotes.dropped)} weren't on it word for word and were left out` : ', all found on it'}.${review?.dropped ? ` ${String(review.dropped)} suggested change${review.dropped === 1 ? '' : 's'} quoted words not on the page and ${review.dropped === 1 ? 'was' : 'were'} left out.` : ''}`,
    ...(linkedPages.length ? [`Beside it, it glanced at ${String(linkedPages.length)} page${linkedPages.length === 1 ? '' : 's'} it links to, as text only, for what the page doesn't say but the site might: ${linkedPages.map((l) => `${l.label} (${l.url})`).join(', ')}. Nothing further away was read.`] : []),
    ...read.couldntSee.map((c) => `- ${c}`),
    ...read.notes.map((n) => `- ${n}`),
  ];
  out.push({ kind: 'text', title: "What the read couldn't see", key: 'site-unseen', body: read.couldntSee.length || read.notes.length ? seen.join('\n') : [`${seen[0]!} It saw the whole page.`, ...seen.slice(1)].join('\n') });
  const used = new Set((review?.changes ?? []).map((c) => siteNorm(c.before)));
  const rest = read.observations.filter((o) => !used.has(siteNorm(o.quote)));
  if (rest.length) {
    out.push({
      kind: 'table', title: 'Every note on the page', key: 'site-notes',
      columns: ['Your page says', 'Where', 'How it does', 'Why'],
      rows: rest.map((o) => ({ cells: [`"${o.quote}"`, whereOf(o), `${o.verdict === 'works' ? 'Works' : o.verdict === 'broken' ? 'Broken' : 'Weak'}${o.kind === 'opinion' ? ' (an opinion)' : ''}`, o.why], from: cite(o.quote) })),
    });
  }
  // What each part is for and its point in a line, so a page shows the changes and folds the read (ADR-0110).
  const gists = siteGists(read, review);
  return out.map((x) => ({ ...x, place: SITE_PLACE[x.key ?? ''] ?? 'read', ...(gists[x.key ?? ''] ? { gist: gists[x.key ?? '']! } : {}) }));
}

const SITE_PLACE = SITE_PLACES;

/**
 * Each part's closed line: the worst thing in it, in a few words, never only
 * a count ("\"who makes this?\" goes unanswered", not "3 questions"). Pure.
 */
export function siteGists(read: NotebookSiteRead, review?: NotebookSiteReview): Record<string, string> {
  const q = (t: string, n = 6) => `"${firstWords(t.replace(/^"|"$/g, ''), n)}"`;
  const out: Record<string, string> = {};
  if (read.buyer) out['site-buyer'] = `${firstWords(read.buyer.who.replace(/^assumed\b[^:]{0,60}:\s*/i, ''), 8)}${read.buyer.given ? '' : ' (assumed)'}`;
  const first = review?.changes[0];
  if (first) out['site-changes'] = `say ${q(first.after, 8)}`;
  const d = read.firstScreen.desktop ?? read.firstScreen.phone;
  if (d) out['site-five-second'] = `a stranger says ${q(d.repeatBack, 7)}${d.matches ? '' : ', not what it means'}`;
  if (read.works[0]) out['site-works'] = `${q(read.works[0].quote, 8)} works`;
  // What happens after the click, said plainly: the reader's note when it says something, else that nothing says.
  const after = read.cta?.after && !/\b(not (said|stated|shown)|unclear|doesn.t say|nothing)\b/i.test(read.cta.after) ? fitWords(read.cta.after.replace(/\.$/, ''), 7) : 'nothing says what happens next';
  if (read.cta) out['site-cta'] = read.cta.quote ? `${q(read.cta.quote, 5)}: ${after}` : 'no main call to action';
  const unbacked = read.proof.filter((p) => !p.proof);
  const pricing = read.has.pricing === false && !read.has.foundOn?.pricing;
  if (read.proof.length || read.has.pricing !== undefined) out['site-proof'] = pricing ? `no pricing${read.linked?.length ? ' on the page or a click away' : ' on the page'}${unbacked.length ? `; ${String(unbacked.length)} claims unbacked` : ''}` : unbacked[0] ? `${q(unbacked[0].claim, 6)} has no proof` : 'every claim has proof';
  const open = read.objections.find((o) => !o.answer);
  if (read.objections.length) out['site-objections'] = open ? `${q(open.objection, 7)} goes unanswered` : 'each question answered';
  const unexplained = read.jargon.filter((j) => !j.explained);
  if (read.jargon.length) out['site-jargon'] = unexplained.length ? `${unexplained.slice(0, 2).map((j) => `"${j.quote}"`).join(', ')}${unexplained.length > 2 ? ` and ${String(unexplained.length - 2)} more` : ''} unexplained` : 'every term explained';
  out['site-unseen'] = read.couldntSee[0] ? fitWords(read.couldntSee[0].split(/(?<=[.;])\s/)[0]!.replace(/[.;]$/, ''), 12) : 'it saw the whole page';
  const worst = read.observations.find((o) => o.verdict === 'broken') ?? read.observations.find((o) => o.verdict === 'weak');
  if (worst) out['site-notes'] = `${q(worst.quote, 5)}: ${fitWords(worst.why.split(/(?<=[.;])\s/)[0]!.replace(/[.;]$/, ''), 6)}`;
  return out;
}


/**
 * A site part written before tables carried a shape (ADR-0111), with the
 * shape and marks its key and cells say: the changes compare; proof and a
 * buyer's questions check (one click away, the page's own, none); words
 * chip. Any other part as it is. Pure.
 */
export function withSiteShape<T extends NotebookAnswerSection>(x: T): T {
  if (x.kind !== 'table' || x.shape || !x.key?.startsWith('site-')) return x;
  const mark = (cell: string | undefined, none: RegExp) => (!cell || none.test(cell.trim()) ? 'none' as const : /one click away/i.test(cell) ? 'away' as const : 'own' as const);
  if (x.key === 'site-changes') return { ...x, shape: 'compare' };
  if (x.key === 'site-proof') return { ...x, shape: 'checks', rows: x.rows.map((r) => ({ ...r, mark: mark(r.cells[1], /^none$/i) })) };
  if (x.key === 'site-objections') return { ...x, shape: 'checks', rows: x.rows.map((r) => ({ ...r, mark: mark(r.cells[1], /^not answered$/i) })) };
  if (x.key === 'site-jargon') return { ...x, shape: 'chips', rows: x.rows.map((r) => ({ ...r, mark: /^yes$/i.test(r.cells[1]?.trim() ?? '') ? 'yes' as const : 'no' as const })) };
  return x;
}
