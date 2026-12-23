#!/usr/bin/env node
// Invented answers and inbox threads in a throwaway sua data folder, for
// trying sua's MCP App (ADR-0114) without any real data:
//
//   node packages/mcp-server/scripts/mcp-sample-data.mjs /tmp/sua-sample
//   sua mcp stdio --data-dir /tmp/sua-sample
//
// Refuses a folder that already holds a database, so it can never write into
// a real one. Every name, company and link below is made up.
import { existsSync, mkdirSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const SAMPLE = {
  answers: [
    {
      title: 'Pick a note-taking app for a five-person team',
      asked: 'Which note-taking app should a five-person design team use, given we live in shared docs and need offline?',
      answer: { text: 'Use **Quillpad**: it is the only one of the three with full offline editing and shared spaces under $10 a seat.', confidence: 'medium', findings: ['Quillpad edits offline and syncs when back online.', 'Leafnote has no offline editing on phones.', 'Inkwell costs $14 a seat for shared spaces.'], open: ['How Quillpad handles two people editing the same note offline.'] },
      sources: ['https://quillpad.example/pricing', 'https://leafnote.example/help/offline', 'https://inkwell.example/plans'],
    },
    {
      title: 'Is the Harbor Street bakery open on Mondays',
      asked: 'Is the Harbor Street bakery open on Mondays?',
      answer: { text: 'No. It is closed on Mondays and opens 7am to 3pm Tuesday to Sunday.', confidence: 'high', findings: ['Its own page lists Tuesday to Sunday, 7am to 3pm.', 'A local listing says closed Mondays.'], open: [] },
      sources: ['https://harborstreetbakery.example/hours', 'https://citylistings.example/harbor-street-bakery'],
    },
    {
      title: 'Why and why now for the Brightline rebrand',
      asked: 'What "why" and "why now" should lead a rebrand of brightline.example?',
      answer: { text: 'Lead with **"See every delivery before your customer asks."** Late-delivery calls are the top support cost in two surveys this year.', confidence: 'low', findings: ['One survey puts late-delivery calls at 31% of support volume.', 'The page never says who it is for.', 'No customer is named on the page.'], open: ['Whether the 31% figure holds for small shops.', 'Who the buyer is: ops or support.'] },
      sources: ['https://surveys.example/support-2026'],
    },
    {
      title: 'Find a quiet campground near the lake for August',
      asked: 'Find a quiet campground within two hours of the lake for a weekend in August.',
      sources: [],
    },
  ],
  inbox: [
    { title: 'Answer: Pick a note-taking app — check the offline claim?', body: 'Quillpad says it edits offline, but only its own page says so. Want me to look for a review that tested it?', priority: 'medium', status: 'awaiting_user', proposed: { ctaLabel: 'Look for a review', rationale: 'Find one outside review that tested offline editing.' } },
    { title: 'A source for "31% of support volume" could not be read', body: 'The survey page asks for a sign-in. Move on without it, or give me another copy?', priority: 'high', status: 'awaiting_user', proposed: { ctaLabel: 'Move on', rationale: 'Keep what was found and write the answer without it.' } },
    { title: 'Weekly digest ran', body: 'Nothing new this week.', priority: 'low', status: 'resolved' },
  ],
};

export async function writeSample(dir, core) {
  if (!isAbsolute(dir)) dir = resolve(dir);
  if (existsSync(join(dir, 'runs.db'))) throw new Error(`${dir} already holds a database; pick an empty folder.`);
  mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(join(dir, 'runs.db'));
  const notebooks = core.NotebookStore.fromHandle(db);
  const inbox = core.InboxStore.fromHandle(db);
  const ids = [];
  for (const a of SAMPLE.answers) {
    const nb = notebooks.create({ title: a.title, statement: a.asked, asked: a.asked });
    const from = a.sources.map((url, i) => notebooks.addEntry(nb.id, { kind: 'evidence', title: `Source ${String(i + 1)} for ${a.title}`, body: `"A quote from ${url}."`, by: 'agent:sample', source: url }).id);
    if (a.answer) {
      notebooks.setAnswer(nb.id, {
        question: a.asked, text: a.answer.text, confidence: a.answer.confidence, open: a.answer.open, at: new Date().toISOString(), by: 'agent:sample',
        findings: a.answer.findings.map((text, i) => ({ text, from: from.length ? [from[i % from.length]] : [], kind: 'fact' })),
      });
    }
    ids.push(nb.id);
  }
  for (const m of SAMPLE.inbox) {
    const msg = inbox.add({ title: m.title, body: m.body, priority: m.priority, source: 'manual' });
    if (m.status !== 'open') inbox.updateStatus(msg.id, m.status);
    if (m.proposed) inbox.addResponse(msg.id, 'action', m.proposed.rationale, JSON.stringify({ kind: 'action', status: 'proposed', agentId: 'notebook-step', effect: 'write', inputs: {}, ...m.proposed }));
  }
  db.close();
  return { dir, notebooks: ids };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2];
  if (!dir) { console.error('Usage: mcp-sample-data.mjs <empty folder>'); process.exit(1); }
  const core = await import(new URL('../../core/dist/index.js', import.meta.url).href);
  const out = await writeSample(dir, core);
  console.log(`Invented sample data in ${out.dir} (${String(out.notebooks.length)} answers, ${String(SAMPLE.inbox.length)} inbox threads).`);
  console.log(`Try it: sua mcp stdio --data-dir ${out.dir}`);
}
