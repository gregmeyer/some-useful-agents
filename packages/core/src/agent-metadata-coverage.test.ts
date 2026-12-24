/**
 * Routing-metadata COVERAGE GATE for the agents we actually ship.
 *
 * Why this exists: `agents/examples/` shipped 43 agents of which 8 declared any
 * routing metadata and ZERO declared tags, and nothing noticed for months. Two
 * things hid it. The routing eval was 100% synthetic, so it scored a perfect
 * recall on agents it invented. And CI's "validate all agent YAML" step called
 * `loadAgents`, the V1 loader, which silently skips every file with `id` +
 * `nodes[]` — i.e. all of them — and then printed "0 agent(s) validated
 * successfully" in green.
 *
 * So this gate deliberately:
 *   - uses `parseAgent` (the v2 parser), not `loadAgents`
 *   - asserts the catalog is non-empty before asserting anything about it, so a
 *     future loader change can never turn this file into a silent no-op the way
 *     it turned CI's step into one
 *   - ties its quality checks to `catalogTokens`, the ranker's own tokenizer,
 *     rather than to prose length — a field only helps routing if it survives
 *     tokenization
 *
 * Paired with `routing-eval-catalog.test.ts` in the dashboard, which measures
 * whether the metadata actually ROUTES. This file only measures that it EXISTS
 * and is well-formed. Both are needed: perfect coverage of useless phrases would
 * pass this gate and fail that eval.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseAgent } from './agent-yaml.js';
import { catalogTokens } from './agent-relevance.js';
import type { Agent } from './agent-v2-types.js';

const EXAMPLES_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'agents', 'examples');

/**
 * Agents exempt from the routing-metadata requirement, each with the reason.
 *
 * Two families qualify, and nothing else should:
 *   1. META / INFRASTRUCTURE — dispatched programmatically by the product
 *      (triage, the build orchestrator, the improve-layout wizard). A human
 *      never routes to these by typing a request, so routing metadata would be
 *      dead weight that also pollutes the ranker for real queries.
 *   2. TRIVIAL DEMOS — teaching fixtures that exist to show one mechanic. They
 *      have no real-world job to be routed to.
 *
 * This list is checked in BOTH directions (see the tests below). An id that
 * stops existing must be removed from here, or the list slowly becomes a
 * graveyard that silently exempts agents nobody meant to exempt — exactly how
 * the original coverage gap went unnoticed.
 */
export const METADATA_EXEMPT_AGENT_IDS: Readonly<Record<string, string>> = {
  // 1. meta / infrastructure
  'agent-analyzer': 'dispatched by "Suggest improvements", never routed to by a request',
  'agent-builder': 'goal-driven wizard, invoked by the build flow',
  'agent-catalog-search': 'the search backend itself; routing to it would be circular',
  'agent-catalog-sorter': 'agents page only: sorts the catalog into groups, never proposed',
  'agent-drafter': 'invoked per-fragment by the build orchestrator',
  'agent-editor': 'apply-the-fix step dispatched by triage',
  'build-planner': 'stage 2 of the build orchestrator',
  'conditional-router': 'control-flow teaching fixture wired into other DAGs',
  'dashboard-designer': 'stage 3 of the build orchestrator',
  'goal-surveyor': 'stage 1 of the build orchestrator',
  'inbox-learning-extractor': 'post-resolution distillation, runs unattended',
  'notebook-keeper': 'notebook pipeline only: turns a run into notebook entries, never proposed',
  'brand-maker': 'Settings → Appearance only: proposes a brand theme, never proposed',
  'view-designer': 'View editor only: proposes a better view for one agent, never proposed',
  'tool-drafter': 'New tool only: drafts a tool from a description, never proposed',
  'skill-drafter': 'skill-draft only: writes a skill from a conversation, never proposed',
  'template-drafter': 'template-draft only: drafts a template from skills, never proposed',
  'software-scorer': "a template's source step: scores a notebook's options, never proposed",
  'tool-suggester': 'New tool only: suggests tools to make from an agent, an input or an outcome, never proposed',
  'tool-refactorer': "sua's tool-refactor only: drafts the tool several agents share, never proposed",
  'agent-retooler': "sua's tool-refactor only: rewrites one agent to call the shared tool, never proposed",
  'notebook-drafter': 'New notebook only: drafts a notebook from a sentence, never proposed',
  'answer-poster': "an answer's TL;DR only: drawn from that answer's own data, never proposed",
  'site-reader': 'a site review only: reads the page its question names, never proposed',
  'notebook-suggester': 'New notebook only: suggests notebooks from recent conversations, never proposed',
  'edition-editor': "Pulse's edition only: turns an ask about Today's edition into the changes it takes, never proposed",
  'board-reviewer': "a board's Improve button only: suggests agents to add or leave out for its goal, never proposed",
  'home-next': "Home only: orders Next up and writes each item's line of why from given facts, never proposed",
  'notebook-picture': 'notebook only: finds or draws pictures for options without one, never proposed',
  'notebook-facets': 'notebook only: groups long facts into short filter labels, never proposed',
  'notebook-tagger': 'notebooks list only: gives notebooks topic tags, never proposed',
  'notebook-page': 'notebook only: decides a new notebook\'s page from what it\'s for, never proposed',
  'notebook-tldr': 'notebook only: chooses how its TL;DR picture is redrawn from an ask, never proposed',
  'notebook-given-reader': 'notebook only: reads what you pasted for it into a short profile, never proposed',
  'experiment-judge': 'experiments only: scores one run\'s results against a rubric, never proposed',
  'board-page': 'boards only: composes a board\'s page from its agents\' results, never proposed',
  'notebook-writer': 'notebook only: a write step\'s talking points, run by the step runner, never proposed',
  'notebook-correction': 'notebook only: works out what a correction in a notebook\'s conversation changes, from triage\'s notebook-correct, never proposed',
  'notebook-reconciler': 'notebook only: checks who it\'s about against what was found, run after steps, never proposed',
  'notebook-checker': 'notebook only: checks options against the notebook\'s checks in a check step, never proposed',
  'notebook-finder': 'notebook only: a find step without its own agent, several narrow searches at once, never proposed',
  'notebook-find-one': 'notebook-finder only: one of its searches, never proposed',
  'notebook-look-one': 'notebook-checker only: its second look at one page, never proposed',
  'research-one': 'research-fanout only: researches one item of its list, never proposed',
  'research-fanout': 'the shared research-many-things agent others call (agent-invoke); per-item findings, never an answer',
  'web-search-links': 'the shared web search other agents call (agent-invoke); returns links, never an answer',
  'inbox-triage': 'the router itself',
  'layout-planner': 'invoked by the improve-layout wizard',
  'board-builder': 'invoked by New board from a request (/boards/new)',

  // 2. trivial demos
  'apple-foundationmodels-prompt': 'provider smoke test, not a user-facing job',
  'hello': 'first-run teaching fixture',
  'parameterised-greet': 'teaching fixture for agent inputs',
  'parameterised-greet-claude': 'teaching fixture for inputs via Claude Code',
  'weather-stub': 'mock data generator; weather-forecast is the real one',
};

const MIN_TAGS = 2;
const MIN_ENTRY_CONDITIONS = 2;
const MIN_SAMPLE_QUESTIONS = 3;
const MIN_SAMPLE_QUESTION_CHARS = 20;
/** A tag shared by more than this many agents has stopped discriminating. */
const MAX_AGENTS_PER_TAG = 6;

function loadExamples(): Agent[] {
  return readdirSync(EXAMPLES_DIR)
    .filter((f) => extname(f) === '.yaml')
    .map((f) => {
      try {
        return parseAgent(readFileSync(join(EXAMPLES_DIR, f), 'utf-8'));
      } catch (err) {
        throw new Error(`agents/examples/${f} failed to parse: ${(err as Error).message}`);
      }
    });
}

const ALL = loadExamples();
const COVERED = ALL.filter((a) => !(a.id in METADATA_EXEMPT_AGENT_IDS));

describe('shipped agent routing-metadata coverage', () => {
  it('actually loaded the shipped catalog (guards against a silent no-op)', () => {
    // The failure this file was written to prevent looked exactly like success.
    expect(ALL.length).toBeGreaterThan(30);
    expect(COVERED.length).toBeGreaterThan(20);
  });

  it('every exempt id still exists on disk (the list is not a graveyard)', () => {
    const ids = new Set(ALL.map((a) => a.id));
    const stale = Object.keys(METADATA_EXEMPT_AGENT_IDS).filter((id) => !ids.has(id));
    expect(stale, `exempt ids no longer in agents/examples (remove them): ${stale.join(', ')}`).toEqual([]);
  });

  it('declares tags, entryConditions and sampleQuestions on every non-exempt agent', () => {
    const bad: string[] = [];
    for (const a of COVERED) {
      const tags = a.tags ?? [];
      const entry = a.entryConditions ?? [];
      const samples = a.sampleQuestions ?? [];
      if (tags.length < MIN_TAGS) bad.push(`${a.id}: ${tags.length} tags (need ${MIN_TAGS})`);
      if (entry.length < MIN_ENTRY_CONDITIONS) bad.push(`${a.id}: ${entry.length} entryConditions (need ${MIN_ENTRY_CONDITIONS})`);
      if (samples.length < MIN_SAMPLE_QUESTIONS) bad.push(`${a.id}: ${samples.length} sampleQuestions (need ${MIN_SAMPLE_QUESTIONS})`);
    }
    expect(bad, `under-specified agents:\n  ${bad.join('\n  ')}`).toEqual([]);
  });

  it('writes sample questions a person would actually type', () => {
    const bad: string[] = [];
    for (const a of COVERED) {
      for (const q of a.sampleQuestions ?? []) {
        if (q.trim().length < MIN_SAMPLE_QUESTION_CHARS) {
          bad.push(`${a.id}: too short (${q.trim().length} < ${MIN_SAMPLE_QUESTION_CHARS}): "${q}"`);
        }
      }
    }
    expect(bad, `weak sample questions:\n  ${bad.join('\n  ')}`).toEqual([]);
  });

  it('never repeats a sample question across two agents', () => {
    // The characteristic failure of a bulk LLM backfill is copy-paste. A shared
    // question is worse than a missing one: it scores BOTH agents equally and
    // destroys the margin the reuse hint depends on.
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const a of COVERED) {
      for (const q of a.sampleQuestions ?? []) {
        const key = q.trim().toLowerCase();
        const prev = seen.get(key);
        if (prev) dupes.push(`"${q}" shared by ${prev} and ${a.id}`);
        else seen.set(key, a.id);
      }
    }
    expect(dupes, `duplicated sample questions:\n  ${dupes.join('\n  ')}`).toEqual([]);
  });

  it('writes routing fields that survive the ranker\'s own tokenizer', () => {
    // Ties the gate to `catalogRelevance`'s real matching rule instead of to
    // prose length: an entry made only of stopwords and 2-char words scores
    // nothing, however long it reads.
    const bad: string[] = [];
    for (const a of COVERED) {
      for (const [field, values] of [
        ['tags', a.tags ?? []],
        ['entryConditions', a.entryConditions ?? []],
        ['sampleQuestions', a.sampleQuestions ?? []],
      ] as const) {
        for (const v of values) {
          if (catalogTokens(v).length === 0) bad.push(`${a.id}.${field}: no scorable token in "${v}"`);
        }
      }
    }
    expect(bad, `unscorable routing entries:\n  ${bad.join('\n  ')}`).toEqual([]);
  });

  it('keeps tags discriminating rather than generic', () => {
    const counts = new Map<string, string[]>();
    for (const a of COVERED) {
      for (const t of a.tags ?? []) {
        const key = t.trim().toLowerCase();
        counts.set(key, [...(counts.get(key) ?? []), a.id]);
      }
    }
    const generic = Array.from(counts.entries())
      .filter(([, ids]) => ids.length > MAX_AGENTS_PER_TAG)
      .map(([t, ids]) => `"${t}" on ${ids.length} agents (${ids.join(', ')})`);
    expect(generic, `over-broad tags:\n  ${generic.join('\n  ')}`).toEqual([]);
  });
});

/**
 * Web search lives in one place: `web-search-links` (the CLI's own live
 * search). A shell node that scrapes a search engine gets blocked and finds
 * nothing (DuckDuckGo did, in about half the discover runs), so no shipped
 * agent does it, and the job-board discover agents go through the shared one.
 */
describe('web search goes through web-search-links', () => {
  const agents = readdirSync(EXAMPLES_DIR)
    .filter((f) => extname(f) === '.yaml')
    .map((f) => parseAgent(readFileSync(join(EXAMPLES_DIR, f), 'utf8')));

  it('no shipped agent scrapes a search engine from a shell node', () => {
    expect(agents.length).toBeGreaterThan(0);
    const scraping = agents.flatMap((a) => a.nodes
      .filter((n) => n.type === 'shell' && /duckduckgo\.com|google\.com\/search|bing\.com\/search/i.test(n.command ?? ''))
      .map((n) => `${a.id}/${n.id}`));
    expect(scraping).toEqual([]);
  });

  it('the job-board discover agents search with it, and lever-job-agent finds boards with lever-discover', () => {
    for (const id of ['ashby-discover', 'greenhouse-discover', 'lever-discover']) {
      const a = agents.find((x) => x.id === id)!;
      expect(a.nodes.find((n) => n.type === 'agent-invoke')?.agentInvokeConfig?.agentId, id).toBe('web-search-links');
    }
    const lever = agents.find((x) => x.id === 'lever-job-agent')!;
    const discover = lever.nodes.find((n) => n.id === 'discover')!;
    expect(discover).toMatchObject({ type: 'agent-invoke', optional: true, onlyIf: { upstream: 'boards', field: 'discover', equals: true } });
    expect(discover.agentInvokeConfig?.agentId).toBe('lever-discover');
  });
});

/**
 * Research over a list lives in one place: `research-fanout`, which runs each
 * item as its own small `research-one` run, five at a time. One llm node over
 * ten companies timed out and returned nothing; copies of one gather node run
 * one after another.
 */
describe('research over a list goes through research-fanout', () => {
  const agents = readdirSync(EXAMPLES_DIR)
    .filter((f) => extname(f) === '.yaml')
    .map((f) => parseAgent(readFileSync(join(EXAMPLES_DIR, f), 'utf8')));
  const byId = (id: string) => agents.find((x) => x.id === id)!;

  it('fans out to research-one, five at a time, and research-one stays small', () => {
    const loop = byId('research-fanout').nodes.find((n) => n.type === 'loop')!;
    expect(loop.loopConfig).toMatchObject({ agentId: 'research-one', concurrency: 5, over: 'items' });
    const one = byId('research-one').nodes.find((n) => n.type === 'llm-prompt')!;
    expect(one.tools).toEqual(['web-search', 'web-fetch']);
    expect(one.maxTurns).toBeLessThanOrEqual(6);
    expect(one.timeout).toBeLessThanOrEqual(180);
  });

  it('no shipped agent repeats one gather node as gather-1, gather-2, …', () => {
    const copies = agents.filter((a) => a.nodes.filter((n) => /^[a-z-]+-\d+$/.test(n.id) && n.type === 'llm-prompt').length >= 3).map((a) => a.id);
    expect(copies).toEqual([]);
  });
});
