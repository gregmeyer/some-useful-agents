import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { Client } from '@modelcontextprotocol/client';
import * as core from '@some-useful-agents/core';
import { createAppServer } from './stdio.js';
import { DATA_FENCE } from './app-ids.js';
import { waitStamp } from './app-tools.js';
// @ts-expect-error: a plain .mjs fixture script, no types.
import { writeSample } from '../scripts/mcp-sample-data.mjs';

type Out = { content: Array<{ type: string; text: string }>; structuredContent?: Record<string, any>; isError?: boolean };
const UI = { extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } } };
const Q = 'What do people who switched from Notion to Obsidian say about sync?';

describe('sua-ask: a new answer from Claude (ADR-0115)', () => {
  let dir: string;
  let db: DatabaseSync;
  let notebooks: core.NotebookStore;
  let requests: core.NotebookRequestStore;
  let client: Client;
  const call = async (name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as unknown as Out;
  const rqOf = (out: Out) => String(out.structuredContent?.id).slice(3);
  /** What the dashboard does when it makes the answer: the notebook, its first step running, and how it was when made. */
  const make = (requestId: string, opts: { running?: boolean } = {}) => {
    requests.claim(requestId);
    const nb = notebooks.create({ title: 'Notion to Obsidian sync', statement: Q, asked: Q });
    notebooks.setSteps(nb.id, [{ id: 'find', title: 'Find what people say', kind: 'find' }]);
    if (opts.running !== false) notebooks.updateStep(nb.id, 'find', { status: 'running' });
    requests.update(requestId, { phase: 'ready', detail: 'Made it.', notebookId: nb.id });
    requests.setMade(requestId, core.askMadeOf(notebooks.get(nb.id)!));
    return nb.id;
  };

  beforeEach(async () => {
    dir = join(mkdtempSync(join(tmpdir(), 'sua-ask-')), 'data');
    await writeSample(dir, core);
    db = new DatabaseSync(join(dir, 'runs.db'));
    notebooks = core.NotebookStore.fromHandle(db);
    requests = new core.NotebookRequestStore(db);
    const server = createAppServer({ notebooks, inbox: core.InboxStore.fromHandle(db), batches: core.McpBatchStore.fromHandle(db), requests });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    client = new Client({ name: 't', version: '0' }, { capabilities: UI });
    await client.connect(b);
  });
  afterEach(async () => { await client.close(); db.close(); rmSync(join(dir, '..'), { recursive: true, force: true }); });

  it('tells Claude how to treat a broad request: list once, ask which one, offer all', () => {
    expect(client.getInstructions()).toContain('call sua-find once, then ask which one they want to hear about');
    expect(client.getInstructions()).toContain('offer "all of them"');
  });

  it('queues the question for sua to draft and research, with its tags, and returns at once with an rq: ID and an undo ID', async () => {
    requests.beat();
    const out = await call('sua-ask', { question: `  ${Q}  `, tags: ['Note apps', 'note apps', 'sync'] });
    expect(out.isError).toBeFalsy();
    expect(out.content[0]!.text).toMatch(/^Started a new answer: rq:\S+ \(undo b_\w+\)\. sua will draft it and start researching within a minute/);
    expect(out.content[0]!.text).toContain(`${DATA_FENCE}\nAsked:\n> ${Q}`);
    expect(out.structuredContent).toMatchObject({ view: 'answer', status: 'queued', batchId: expect.stringMatching(/^b_/) });
    const req = requests.get(rqOf(out))!;
    expect(req).toMatchObject({ phase: 'queued', input: { ask: Q, start: true, origin: 'mcp', tags: ['note apps', 'sync'], key: core.askKey(Q) } });
  });

  it('says plainly when sua is not running: it is saved and starts when sua opens', async () => {
    const out = await call('sua-ask', { question: Q });
    expect(out.content[0]!.text).toContain("Saved, but sua isn't running: it starts when sua opens");
  });

  it('refuses a missing, too short or overlong question, and a bad tag, saving nothing', async () => {
    for (const [question, said] of [['', 'No question to research'], ['  ?  ', 'No question to research'], ['x'.repeat(1001), 'the most is 1000']] as const) {
      const out = await call('sua-ask', { question });
      expect(out.isError).toBe(true);
      expect(out.content[0]!.text).toContain(said);
      expect(out.content[0]!.text).toContain('Nothing was saved.');
    }
    expect((await call('sua-ask', { question: Q, tags: ['this is far too many words for a tag'] })).content[0]!.text).toContain("isn't a tag");
    expect(requests.queued()).toHaveLength(0);
  });

  it('a question an answer already covers starts nothing and names it; anyway: true starts it', async () => {
    const held = await call('sua-ask', { question: 'Is the Harbor Street bakery open on Mondays?' });
    expect(held.isError).toBeFalsy();
    expect(held.content[0]!.text).toMatch(/^Nothing started: an answer already covers this question/);
    expect(held.content[0]!.text).toContain('nb:is-the-harbor-street-bakery-open-on-mondays — answered');
    expect(held.structuredContent).toMatchObject({ view: 'list', kind: 'answers' });
    expect(requests.queued()).toHaveLength(0);
    const anyway = await call('sua-ask', { question: 'Is the Harbor Street bakery open on Mondays?', anyway: true });
    expect(anyway.content[0]!.text).toMatch(/^Started a new answer/);
    expect(requests.queued()).toHaveLength(1);
  });

  it('asking the same again (a retry) returns the first request, never a second answer', async () => {
    const first = await call('sua-ask', { question: Q });
    const again = await call('sua-ask', { question: Q.toUpperCase().replace('?', ' ??') });
    expect(again.content[0]!.text).toMatch(new RegExp(`^Already asked: rq:${rqOf(first)} \\(queued\\)`));
    expect(again.content[0]!.text).toContain(`Undo ID: ${String(first.structuredContent?.batchId)}`);
    expect(requests.queued()).toHaveLength(1);
    // Made a while ago: still the same one (not a second answer from a slow retry).
    make(rqOf(first));
    expect((await call('sua-ask', { question: Q })).content[0]!.text).toMatch(/^Already asked: .*\(researching\)/);
  });

  it('sua-find lists an asked-for answer while sua makes it; sua-show follows it to researching, then to its own answer', async () => {
    const asked = await call('sua-ask', { question: Q });
    const rq = String(asked.structuredContent?.id);
    const listed = await call('sua-find', { kind: 'answers' });
    expect(listed.structuredContent?.items[0]).toMatchObject({ id: rq, line: 'queued' });
    expect((await call('sua-show', { id: rq })).content[0]!.text).toMatch(new RegExp(`^Asked ${rq}: queued\\.`));
    const nbId = make(rqOf(asked));
    const shown = await call('sua-show', { id: rq });
    expect(shown.content[0]!.text).toContain(`Asked ${rq}: researching. Made as nb:${nbId}: researching. Read it with sua-show nb:${nbId}.`);
    expect(shown.structuredContent).toMatchObject({ view: 'answer', status: 'researching', link: expect.stringContaining(`/notebooks/${nbId}`) });
    // Made: it's an answer now, listed by its own ID with where it is.
    const found = await call('sua-find', { kind: 'answers', q: 'obsidian' });
    expect(found.structuredContent?.items).toEqual([expect.objectContaining({ id: `nb:${nbId}`, line: 'researching' })]);
    expect((await call('sua-show', { id: `nb:${nbId}` })).content[0]!.text).toMatch(new RegExp(`^Answer nb:${nbId} isn't written yet: researching \\(step 1 of 1: Find what people say; last activity [^)]+\\)\\.`));
  });

  it('research that never starts says so, and that nothing was saved', async () => {
    const asked = await call('sua-ask', { question: Q });
    requests.claim(rqOf(asked));
    requests.update(rqOf(asked), { phase: 'failed', detail: 'The answer wasn’t made.', error: 'sua couldn’t draft it.' });
    const shown = await call('sua-show', { id: String(asked.structuredContent?.id) });
    expect(shown.content[0]!.text).toMatch(/: failed\. sua couldn’t draft it\. Nothing was saved\./);
    expect(core.answerStatus({ steps: [{ id: 's', title: 's', kind: 'find', status: 'stuck', tries: 1 }] } as never)).toBe('waiting on you');
    expect(core.answerStatus({ status: 'stopped', steps: [{ id: 's', title: 's', kind: 'find', status: 'stuck', tries: 1 }] } as never)).toBe('failed');
    expect(core.answerStatus({ steps: [{ id: 's', title: 's', kind: 'find', status: 'todo', tries: 0 }] } as never)).toBe('not started');
  });

  it('undo while queued cancels it there and then: nothing is made', async () => {
    const asked = await call('sua-ask', { question: Q });
    const undone = await call('sua-undo', { undoId: asked.structuredContent?.batchId });
    expect(undone.content[0]!.text).toMatch(/cancelled before sua started it\. Nothing was made\./);
    expect(requests.get(rqOf(asked))).toMatchObject({ phase: 'cancelled' });
    expect(requests.queued()).toHaveLength(0);
    expect((await call('sua-undo', { undoId: asked.structuredContent?.batchId })).content[0]!.text).toContain('already undone');
  });

  it('undo during research asks sua to stop it and remove it; sua-show says how it went', async () => {
    requests.beat();
    const asked = await call('sua-ask', { question: Q });
    make(rqOf(asked));
    const undone = await call('sua-undo', { undoId: asked.structuredContent?.batchId });
    expect(undone.isError).toBeFalsy();
    expect(undone.content[0]!.text).toContain('sua is stopping its research and removing it');
    expect(requests.cancelsToHandle().map((r) => r.id)).toEqual([rqOf(asked)]);
    // The dashboard carries it out.
    requests.finishCancel(rqOf(asked), 'removed', 'Undone: stopped its research and removed it.');
    expect((await call('sua-show', { id: String(asked.structuredContent?.id) })).content[0]!.text).toMatch(/: undone\. Undone: stopped its research/);
  });

  it('undo after the user added a note to it is refused, and says why; so is undo of an answered one', async () => {
    const asked = await call('sua-ask', { question: Q });
    const nbId = make(rqOf(asked));
    await call('sua-add-note', { id: `nb:${nbId}`, note: 'Ask about the mobile app too.' });
    const refused = await call('sua-undo', { undoId: asked.structuredContent?.batchId });
    expect(refused.isError).toBe(true);
    expect(refused.content[0]!.text).toContain("You've added a note or a decision to it since it was made");
    expect(requests.get(rqOf(asked))!.cancel).toBeUndefined();
    expect(notebooks.get(nbId)).toBeDefined();

    const nb = notebooks.get(nbId)!;
    expect(core.askUndoBlocked({ ...nb, answer: { text: 'Done.' } } as never, [], undefined)).toContain('already answered');
    expect(core.askUndoBlocked({ ...nb, title: 'Renamed' }, [], core.askMadeOf(nb))).toContain('its title');
  });
  it('sua-show with wait follows an asked-for answer: it returns when it is made, as the answer itself, with what it has so far', async () => {
    requests.beat();
    const asked = await call('sua-ask', { question: Q });
    expect(asked.content[0]!.text).toContain('Follow it now: call sua-show');
    const rq = String(asked.structuredContent?.id);
    const t0 = Date.now();
    setTimeout(() => {
      const id = make(rqOf(asked));
      notebooks.addEntry(id, { kind: 'evidence', title: 'Obsidian forum: sync after Notion', body: 'Most report sync works once set up.', by: 'agent:notebook-finder', source: 'https://forum.example/sync' });
      notebooks.updateStep(id, 'find', { note: '1 of 5 found' });
    }, 300);
    const out = await call('sua-show', { id: rq, wait: 20 });
    expect(Date.now() - t0).toBeLessThan(8000);
    const said = out.content[0]!.text;
    expect(said).toMatch(/^Asked rq:\S+ was made as nb:\S+\. Answer nb:\S+ isn't written yet: researching/);
    expect(said).toContain('again with wait: 45 for the next news');
    expect(said).toContain('Steps:');
    expect(said).toContain('Found so far (the latest 1; not checked yet;');
    expect(said).toContain('Obsidian forum: sync after Notion (https://forum.example/sync)');
    expect(said.indexOf(DATA_FENCE)).toBeLessThan(said.indexOf('Found so far'));
    expect(String(out.structuredContent?.id)).toMatch(/^nb:/);
  }, 15000);

  it('wait replies at once when nothing more is coming: an answer that has ended, or an ask with sua not running', async () => {
    const t0 = Date.now();
    await call('sua-show', { id: 'nb:pick-a-note-taking-app-for-a-five-person-team', wait: 30 });
    const asked = await call('sua-ask', { question: Q });
    const out = await call('sua-show', { id: String(asked.structuredContent?.id), wait: 30 });
    expect(Date.now() - t0).toBeLessThan(3000);
    expect(out.structuredContent?.status).toBe('queued');
  });
  it('wait returns when the first facts about its subject land, before the step that learns them ends', async () => {
    requests.beat();
    const asked = await call('sua-ask', { question: Q });
    const id = make(rqOf(asked));
    const t0 = Date.now();
    setTimeout(() => notebooks.setAbout(id, 'company', { name: 'Obsidian', facts: [{ key: 'what_they_do', label: 'What they do', value: 'A notes app that keeps files on your device.', source: 'https://obsidian.example/about' }] }), 300);
    const out = await call('sua-show', { id: `nb:${id}`, wait: 20 });
    expect(Date.now() - t0).toBeLessThan(8000);
    expect(out.content[0]!.text).toContain('What they do: A notes app that keeps files on your device.');
  }, 15000);

  // A client that keeps contacts has a name, a LinkedIn address and a company. It wrote them into the
  // question, and a briefing on the same person was found only if the question's words matched.
  describe('asking about a person', () => {
    const LINKEDIN = 'https://www.linkedin.com/in/dana-reyes-example/';

    it('queues a briefing from a name, a LinkedIn profile and a company, with what the user wants to know', async () => {
      const out = await call('sua-ask', { person: { name: 'Dana Reyes', linkedin: 'linkedin.com/in/Dana-Reyes-Example?utm=x', company: 'Northwind Ops' }, question: 'What has she shipped lately?' });
      expect(out.isError).toBeFalsy();
      const req = requests.get(rqOf(out))!;
      expect(req.input.ask).toBe(`Person briefing: Dana Reyes, Northwind Ops. LinkedIn: ${LINKEDIN} What has she shipped lately?`);
      expect(req.input.title).toBe('Briefing: Dana Reyes');
      // No question: a standard briefing.
      const plain = await call('sua-ask', { person: { name: 'Sam Ortiz' } });
      expect(requests.get(rqOf(plain))!.input.ask).toBe('Person briefing: Sam Ortiz. What are they working on now, what have they said recently, and what should I talk to them about?');
    });

    it('a briefing already on that LinkedIn profile is found by the profile, however the address is written; nothing starts', async () => {
      const named = notebooks.create({ title: 'Briefing: D. Reyes', statement: 'Brief me.', asked: 'Brief me on our ops contact', given: [{ key: 'page', label: 'the page you named, linkedin.com', state: 'given', optional: true, text: `${LINKEDIN}\nDana Reyes` }] });
      const found = notebooks.create({ title: 'Meeting prep', statement: 'Prepare.', asked: 'Prepare me for Thursday' });
      notebooks.setAbout(found.id, 'person', { name: 'Dana Reyes', facts: [{ key: 'linkedin', label: 'LinkedIn', value: 'https://linkedin.com/in/dana-reyes-example', source: 'https://northwind.example/about' }] });
      const other = notebooks.create({ title: 'Briefing: Someone else', statement: 'Brief me.', asked: 'Brief me on https://www.linkedin.com/in/someone-else/' });
      const out = await call('sua-ask', { person: { name: 'Dana Reyes', linkedin: 'http://uk.linkedin.com/in/DANA-REYES-EXAMPLE/' } });
      expect(out.content[0]!.text).toMatch(/^Nothing started: briefings on that LinkedIn profile already exist\./);
      expect(out.content[0]!.text).toContain('call sua-refresh with its ID');
      const ids = (out.structuredContent!.items as Array<{ id: string }>).map((i) => i.id);
      expect(ids.sort()).toEqual([`nb:${found.id}`, `nb:${named.id}`].sort());
      expect(ids).not.toContain(`nb:${other.id}`);
      expect(requests.queued()).toHaveLength(0);
      // The user wants a second one anyway.
      expect((await call('sua-ask', { person: { name: 'Dana Reyes', linkedin: LINKEDIN }, anyway: true })).content[0]!.text).toMatch(/^Started a new answer/);
      // No profile given: nothing to look up by, so it starts.
      expect((await call('sua-ask', { person: { name: 'Dana Reyes', company: 'Another Co' } })).content[0]!.text).toMatch(/^Started a new answer/);
    });

    it('takes only a name, a LinkedIn profile and a company: anything else, or an email address, is refused and nothing is saved', async () => {
      for (const [person, why] of [
        [{ name: 'Dana Reyes', email: 'dana@northwind.example' }, /takes only name, linkedin and company; not "email"/],
        [{ name: 'Dana Reyes', notes: 'met at a conference' }, /not "notes"/],
        [{ name: 'Dana Reyes dana@northwind.example' }, /has an email address in it/],
        [{ name: 'Dana Reyes', linkedin: 'https://northwind.example/dana' }, /isn't a LinkedIn profile address/],
        [{ name: 'D' }, /needs a name/],
      ] as const) {
        const out = await call('sua-ask', { person });
        expect(out.isError, JSON.stringify(person)).toBe(true);
        expect(out.content[0]!.text).toMatch(why);
        expect(out.content[0]!.text).toContain('Nothing was saved.');
      }
      expect(requests.queued()).toHaveLength(0);
      // Neither a question nor a person.
      expect((await call('sua-ask', {})).isError).toBe(true);
    });
  });

  // Preparing for a week of meetings is several people at once. Asked one by one, nothing said what
  // it would cost in all, and there were five IDs to follow (ADR-0128).
  describe('several people in one request', () => {
    const li = (slug: string) => `https://www.linkedin.com/in/${slug}/`;
    const people = [{ name: 'Dana Reyes', linkedin: li('dana-reyes-example'), company: 'Northwind Ops' }, { name: 'Sam Ortiz', linkedin: li('sam-ortiz-example') }, { name: 'Ada Lin', company: 'Harbor Labs' }];
    const existing = () => {
      const nb = notebooks.create({ title: 'Briefing: Sam Ortiz', statement: 'Brief me.', asked: `Brief me on ${li('sam-ortiz-example')}` });
      notebooks.setSteps(nb.id, [{ id: 'find', title: 'Find', kind: 'find' }, { id: 'write', title: 'Write', kind: 'write' }]);
      notebooks.updateStep(nb.id, 'find', { status: 'done', tries: 1 });
      notebooks.updateStep(nb.id, 'write', { status: 'met', tries: 1 });
      notebooks.setBriefing(nb.id, { points: [{ text: 'Ask about Harbor.', why: 'It is his company.', ask: 'How is it going?', from: [] }], questions: [], watch: [], at: '2026-12-20T10:00:00.000Z', by: 'agent:notebook-writer' });
      return nb.id;
    };

    it('the first call starts nothing: it says who, what would happen for each, and the most it could spend in all', async () => {
      const sam = existing();
      const out = await call('sua-ask', { people });
      expect(out.isError).toBeFalsy();
      expect(out.content[0]!.text).toMatch(/^Nothing started yet\. 3 people; 3 to run \(2 new, 1 refreshed\)\. Each may spend up to \$8 \(the per-question budget in sua's Settings, Usage\), so up to \$24 in all\./);
      expect(out.content[0]!.text).toContain('call sua-ask again with the same people and start: true');
      expect(out.content[0]!.text).toContain(`> Sam Ortiz: refresh nb:${sam}`);
      expect(out.content[0]!.text).toContain('> Dana Reyes, Northwind Ops: a new briefing');
      expect(out.structuredContent).toMatchObject({ view: 'plan', budget: 'Up to $24 in all ($8 each, 3 to run)', items: [{ line: 'would be a new briefing' }, { id: `nb:${sam}`, line: 'would be refreshed' }, { line: 'would be a new briefing' }] });
      expect(requests.queued()).toHaveLength(0);
      expect(requests.pendingAsks()).toHaveLength(0);
    });

    it('start: true queues each (a new briefing, or a refresh of the one that exists) and returns one ID that follows them all', async () => {
      const sam = existing();
      requests.beat();
      const out = await call('sua-ask', { people, start: true, question: 'What is new since October?' });
      expect(out.content[0]!.text).toMatch(/^Started 3: rq:\S+ follows them all\. 3 to run \(2 new, 1 refreshed\)\. Each may spend up to \$8 .* so up to \$24 in all\. Follow them now: call sua-show rq:\S+ with wait: 45/);
      expect(out.content[0]!.text).toMatch(/To undo a new one, sua-undo its ID: Dana Reyes b_\w+; Ada Lin b_\w+\. A refresh can't be undone\./);
      const group = requests.get(rqOf(out))!;
      expect(group.phase).toBe('ready');
      expect(group.input.group).toHaveLength(3);
      const kids = group.input.group!.map((id) => requests.get(id)!);
      expect(kids.map((k) => k.input.refresh ?? k.input.ask)).toEqual([`Person briefing: Dana Reyes, Northwind Ops. LinkedIn: ${li('dana-reyes-example')} What is new since October?`, sam, 'Person briefing: Ada Lin, Harbor Labs. What is new since October?']);
      // The group itself is never made into anything: only its three are queued.
      expect(requests.queued().map((r) => r.id).sort()).toEqual(group.input.group!.slice().sort());
      // The same again (a retry) is the same three, not three more.
      await call('sua-ask', { people, start: true, question: 'What is new since October?' });
      expect(requests.queued()).toHaveLength(3);
      // One look says where each is; it is followed until none has more coming.
      const shown = await call('sua-show', { id: `rq:${group.id}` });
      expect(shown.content[0]!.text).toMatch(/^rq:\S+: 3 briefings, 3 still under way\./);
      expect((shown.structuredContent!.items as Array<{ line: string }>).map((i) => i.line)).toEqual(['queued', 'refresh: queued', 'queued']);
      expect(waitStamp({ kind: 'request', id: group.id }, { notebooks, requests })).toMatch(/^gr:/);
      // Made and written (here: failed, cancelled, and one made): nothing more is coming.
      requests.claim(kids[0]!.id); requests.update(kids[0]!.id, { phase: 'failed', detail: 'x', error: 'no' });
      requests.claim(kids[1]!.id); requests.update(kids[1]!.id, { phase: 'failed', detail: 'x', error: 'no' });
      const made = make(kids[2]!.id, { running: false });
      notebooks.setBriefing(made, { points: [{ text: 'Ask.', why: 'Why.', ask: 'How?', from: [] }], questions: [], watch: [], at: '2026-12-29T10:00:00.000Z', by: 'agent:notebook-writer' });
      notebooks.updateStep(made, 'find', { status: 'done' });
      expect(waitStamp({ kind: 'request', id: group.id }, { notebooks, requests })).toBeUndefined();
      const ended = await call('sua-show', { id: `rq:${group.id}`, wait: 30 });
      expect(ended.content[0]!.text).toMatch(/3 briefings, all have ended\./);
      expect((ended.structuredContent!.items as Array<{ id: string }>)[2]!.id).toBe(`nb:${made}`);
    });

    it('refuses more than five, a person twice, and anything that isn\'t a name, a profile or a company; nothing is saved', async () => {
      const six = Array.from({ length: 6 }, (_, i) => ({ name: `Person ${String(i)}` }));
      expect((await call('sua-ask', { people: six })).content[0]!.text).toMatch(/That is 6 people; one request takes at most 5\./);
      expect((await call('sua-ask', { people: [people[0], people[0]] })).content[0]!.text).toMatch(/Person 2 \(Dana Reyes\) is in the list twice/);
      expect((await call('sua-ask', { people: [{ name: 'Dana Reyes', email: 'dana@northwind.example' }] })).content[0]!.text).toMatch(/Person 1: A person takes only name, linkedin and company/);
      expect((await call('sua-ask', { people: [] })).isError).toBe(true);
      expect(requests.queued()).toHaveLength(0);
    });
  });
});
