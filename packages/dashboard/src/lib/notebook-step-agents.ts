/**
 * sua's own agents for a notebook step that has none of its own. A leaf
 * module: the step runner, the conversation and the views all name them.
 */
import type { NotebookStep } from '@some-useful-agents/core';

/** sua's checker: a check step without an agent of its own uses it. */
export const NOTEBOOK_CHECKER_ID = 'notebook-checker';
/** sua's finder: a find step without an agent of its own uses it (several narrow searches at once). */
export const NOTEBOOK_FINDER_ID = 'notebook-finder';
/** The finder's helper: one of its searches. */
export const NOTEBOOK_FIND_ONE_ID = 'notebook-find-one';
/** sua's researcher: a profile step (learn about who the notebook is about) uses it. */
export const NOTEBOOK_RESEARCHER_ID = 'research-one';
/** sua's site reader: a read step (read a page as a first-time visitor does) uses it. */
export const SITE_READER_ID = 'site-reader';
/** sua's writer: a write step (for a meeting, the talking points) uses it. */
export const NOTEBOOK_WRITER_ID = 'notebook-writer';
/** The checker's helpers: research-fanout researches the checks an option's own facts left open, through research-one; notebook-look-one takes the second look at one page. */
export const CHECKER_HELPER_IDS = ['research-fanout', 'research-one', 'notebook-look-one'] as const;

/** The agents sua's step agent calls, installed or updated with it. */
export function stepAgentHelpers(agentId: string): readonly string[] {
  return agentId === NOTEBOOK_FINDER_ID ? [NOTEBOOK_FIND_ONE_ID] : agentId === NOTEBOOK_CHECKER_ID ? CHECKER_HELPER_IDS : [];
}

/** sua's own agent for a step that has none: the checker for a check, the finder for a find, the researcher for a profile, the site reader for a read, the writer for a write. */
export function suaStepAgent(kind: NotebookStep['kind']): string | undefined {
  return kind === 'check' ? NOTEBOOK_CHECKER_ID : kind === 'find' ? NOTEBOOK_FINDER_ID : kind === 'profile' ? NOTEBOOK_RESEARCHER_ID : kind === 'read' ? SITE_READER_ID : kind === 'write' ? NOTEBOOK_WRITER_ID : undefined;
}

/** "sua’s checker" / "sua’s finder": who does a step that has no agent of its own (undefined: it needs one). */
export function suaStepAgentName(kind: NotebookStep['kind']): string | undefined {
  return kind === 'check' ? 'sua’s checker' : kind === 'find' ? 'sua’s finder' : kind === 'profile' ? 'sua’s researcher' : kind === 'read' ? 'sua’s site reader' : kind === 'write' ? 'sua’s writer' : undefined;
}
