/**
 * The .mcpb bundle's manifest and the check that keeps personal data out of
 * it (ADR-0114). Pure, so tests cover them without building a bundle.
 * Manifest spec: github.com/modelcontextprotocol/mcpb (MANIFEST.md, 0.3).
 */

/** The tools Claude sees, as the manifest lists them (sua-app-apply is the card's own, so it isn't one). */
export const MANIFEST_TOOLS = [
  { name: 'sua-find', description: 'Find your answers or the inbox threads waiting on you, with their IDs.' },
  { name: 'sua-show', description: 'Show one answer (how sure, findings, sources) or thread (its ask, what sua proposes).' },
  { name: 'sua-open', description: 'Open a panel on all your answers or threads, with one in full beside them.' },
  { name: 'sua-suggest-tags', description: 'Suggest tags for answers, each with a reason; nothing saves until you press Apply.' },
  { name: 'sua-ask', description: 'Start a new answer: sua researches your question and writes a checked answer (needs sua running).' },
  { name: 'sua-refresh', description: 'Bring one of your answers up to date in place, and say what changed (needs sua running).' },
  { name: 'sua-reply', description: 'Reply to an inbox thread in your words; sua answers in the thread (needs sua running).' },
  { name: 'sua-add-note', description: 'Add your note to an answer, one undo away.' },
  { name: 'sua-undo', description: 'Undo one change made from Claude by its undo ID.' },
];

/** The manifest for a version of the package. */
export function mcpbManifest(version) {
  return {
    manifest_version: '0.3',
    name: 'sua',
    display_name: 'sua',
    version,
    description: 'Your sua answers and inbox in Claude: find and read them, tag them with your OK, add notes.',
    long_description:
      'Shows the answers sua researched for you and the inbox threads waiting on you, as cards and a panel in Claude. ' +
      'Claude can suggest tags, which save only when you press Apply on the card, and add your notes; each change is one undo away. ' +
      'Claude can also start a new answer when you ask: sua (which must be running) researches it. ' +
      'It reads and writes your sua data folder on this computer and sends nothing anywhere itself.',
    author: { name: 'some-useful-agents contributors' },
    license: 'MIT',
    repository: { type: 'git', url: 'https://github.com/gregmeyer/some-useful-agents' },
    homepage: 'https://github.com/gregmeyer/some-useful-agents/blob/main/docs/mcp.md',
    keywords: ['sua', 'answers', 'inbox', 'notes'],
    server: {
      type: 'node',
      entry_point: 'server/index.js',
      mcp_config: { command: 'node', args: ['${__dirname}/server/index.js', '--data-dir', '${user_config.data_dir}'], env: {} },
    },
    user_config: {
      data_dir: {
        type: 'directory',
        title: 'sua data folder',
        description: 'The folder sua keeps its data in, the one holding runs.db (its "data" folder). Nothing outside it is read.',
        required: true,
      },
    },
    tools: MANIFEST_TOOLS,
    tools_generated: false,
    compatibility: { platforms: ['darwin', 'win32', 'linux'], runtimes: { node: '>=22.5.0' } },
  };
}

/** Files a bundle must never carry: databases, tokens, secrets, sua's config, env files. */
const NEVER = [/\.db(-wal|-shm)?$/i, /\.sqlite\d?$/i, /(^|\/)mcp-token$/i, /token/i, /secrets?\.enc$/i, /(^|\/)sua\.config\.json/i, /(^|\/)\.env(\.|$)/i, /(^|\/)\.sua\//i, /variables\.json$/i];

/**
 * Why a bundle can't ship, or [] when it can: a file it must never carry, or
 * a file naming this computer (its home folder or user name) or anything
 * else in `secrets` (strings that must not appear, e.g. the person's email).
 */
export function privacyProblems(files, { home, user, secrets = [] } = {}) {
  const out = [];
  const needles = [home, user && user.length >= 3 ? `/${user}/` : undefined, ...secrets].filter((s) => typeof s === 'string' && s.length >= 3);
  for (const f of files) {
    if (NEVER.some((re) => re.test(f.path))) out.push(`${f.path}: a file a bundle must never carry`);
    const text = typeof f.content === 'string' ? f.content : f.content?.toString('utf-8') ?? '';
    for (const n of needles) if (text.includes(n)) out.push(`${f.path}: names this computer or a private value ("${n.slice(0, 3)}…")`);
  }
  return out;
}
