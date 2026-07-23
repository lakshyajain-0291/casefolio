import type { JsonGitHub } from './schema';

type Block = Partial<JsonGitHub> & Record<string, unknown>;

/**
 * content/github.json (written by scripts/sync-github.mjs) under the `github`
 * block of portfolio.json: a field written by hand wins. `stats` and `user`
 * merge field by field; lists (repositories, contributions, ...) are taken
 * whole from whichever side has them, the hand-written side first.
 */
export function mergeGithub(synced: Block | null | undefined, handWritten: Block | null | undefined): JsonGitHub {
  const a: Block = synced ?? {};
  const b: Block = handWritten ?? {};
  const merged: Block = { ...a, ...b };
  merged.stats = { ...(a.stats ?? {}), ...(b.stats ?? {}) };
  if (a.user || b.user) merged.user = { ...(a.user ?? {}), ...(b.user ?? {}) };
  merged.repositories = b.repositories ?? a.repositories ?? [];
  return merged as JsonGitHub;
}

/** portfolio.json text + optional github.json text → the JSON the site loads. */
export function mergeContentFiles(portfolioText: string, githubText: string | null): string {
  const portfolio = JSON.parse(portfolioText) as { github?: Block | JsonGitHub };
  if (githubText === null && portfolio.github) return portfolioText;
  portfolio.github = mergeGithub(githubText === null ? null : (JSON.parse(githubText) as Block), portfolio.github as Block | undefined);
  return JSON.stringify(portfolio, null, 2);
}
