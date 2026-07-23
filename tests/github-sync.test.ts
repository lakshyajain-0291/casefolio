import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildGithubJson, fetchGitHub, resolveUsername, stableStringify, SyncError } from '../scripts/sync-github.mjs';
import { buildContent } from '../shared/content/build';
import { mergeContentFiles, mergeGithub } from '../shared/content/mergeGithub';
import type { PortfolioJson } from '../shared/content/schema';

const NOW = new Date('2026-12-09T12:00:00Z');

const repo = (name: string, extra: Record<string, unknown> = {}) => ({
  name,
  nameWithOwner: `demo/${name}`,
  url: `https://github.com/demo/${name}`,
  description: `${name} repo`,
  homepageUrl: '',
  isFork: false,
  isArchived: false,
  stargazerCount: 3,
  forkCount: 1,
  createdAt: '2024-01-02T00:00:00Z',
  pushedAt: '2026-11-01T00:00:00Z',
  primaryLanguage: { name: 'Go' },
  repositoryTopics: { nodes: [] as { topic: { name: string } }[] },
  ...extra,
});

/** A fake GitHub: answers each query by its first field. */
function fakeGitHub(status = 200, headers: Record<string, string> = {}) {
  const calls: string[] = [];
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    calls.push(url);
    if (status !== 200) return new Response('{}', { status, headers });
    if (url.includes('/events/public')) {
      return Response.json([
        { type: 'PushEvent', repo: { name: 'demo/alpha' }, created_at: '2026-12-01T10:00:00Z', payload: { ref: 'refs/heads/main', size: 2 } },
        { type: 'WatchEvent', repo: { name: 'other/x' }, created_at: '2026-12-01T09:00:00Z', payload: {} },
      ]);
    }
    const { query, variables } = JSON.parse(String(init?.body));
    if (query.includes('repositories(')) {
      if (variables.login !== 'demo') return Response.json({ data: { user: null }, errors: [{ type: 'NOT_FOUND', message: 'no user' }] });
      return Response.json({
        data: {
          user: {
            id: 'U1', login: 'demo', name: 'Demo', bio: 'Builds things.', company: null, location: null,
            url: 'https://github.com/demo', avatarUrl: 'https://avatars.example/u/1', createdAt: '2025-03-01T00:00:00Z',
            followers: { totalCount: 4 }, following: { totalCount: 2 },
            repositories: {
              totalCount: 4,
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                repo('beta', { primaryLanguage: { name: 'Python' }, repositoryTopics: { nodes: [{ topic: { name: 'featured' } }] } }),
                repo('alpha', { repositoryTopics: { nodes: [{ topic: { name: 'featured' } }] } }),
                repo('forked', { isFork: true, stargazerCount: 100 }),
                repo('dotfiles', { primaryLanguage: null }),
              ],
            },
          },
        },
      });
    }
    if (query.includes('history(')) return Response.json({ data: { repository: { defaultBranchRef: { target: { history: { totalCount: variables.name.length } } } } } });
    if (query.includes('contributionsCollection')) {
      const year = Number(variables.from.slice(0, 4));
      return Response.json({
        data: {
          user: {
            contributionsCollection: {
              totalCommitContributions: year === 2025 ? 10 : 5,
              contributionCalendar: {
                totalContributions: year === 2025 ? 20 : 8,
                weeks: [{ contributionDays: [{ date: '2026-12-08', contributionCount: 2, contributionLevel: 'FIRST_QUARTILE' }, { date: '2026-12-09', contributionCount: 0, contributionLevel: 'NONE' }] }],
              },
            },
          },
        },
      });
    }
    throw new Error(`unexpected request ${url}`);
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

const fetchDemo = (config = {}) => fetchGitHub({ login: 'demo', token: 't', fetchImpl: fakeGitHub().fetchImpl, now: NOW }).then((f) => buildGithubJson(f, config, NOW));

describe('sync-github', () => {
  it('builds the github block, sorted and without forks', async () => {
    const out = await fetchDemo();
    expect(out.repositories.map((r: { name: string }) => r.name)).toEqual(['alpha', 'beta', 'dotfiles']);
    expect(out.stats).toMatchObject({ totalPublicRepos: 3, totalStars: 9, totalCommits: 15, totalContributions: 28, contributionsSince: 2025, contributionsAsOf: '2026-12-09' });
    expect(out.languageStats).toEqual({ Go: 50, Python: 50 });
    expect(out.repositories[0]).toMatchObject({ commits: 5, updated_at: '2026-11-01', html_url: 'https://github.com/demo/alpha' });
    expect(out.contributions).toEqual([{ date: '2026-12-08', count: 2, level: 1 }, { date: '2026-12-09', count: 0, level: 0 }]);
    expect(out.recentActivity).toEqual([{ type: 'PushEvent', repo: 'demo/alpha', created_at: '2026-12-01T10:00:00Z', payload: { ref: 'refs/heads/main' } }]);
  });

  it('writes byte-identical output for identical data', async () => {
    expect(stableStringify(await fetchDemo())).toBe(stableStringify(await fetchDemo()));
  });

  it('applies exclude, topic and pinned', async () => {
    const out = await fetchDemo({ exclude: ['Beta'], topic: 'featured', pinned: ['forked'] });
    expect(out.repositories.map((r: { name: string; pinned?: boolean }) => [r.name, Boolean(r.pinned)])).toEqual([['forked', true], ['alpha', false]]);
    expect(out.stats.totalPublicRepos).toBe(3); // totals still count every own repo
  });

  it.each([
    [401, {}, /refused the token/],
    [403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1800000000' }, /rate limit reached until 2027/],
    [403, {}, /denied the request \(403\)/],
    [500, {}, /answered 500/],
  ])('fails loudly on HTTP %i', async (status, headers, message) => {
    await expect(fetchGitHub({ login: 'demo', token: 't', fetchImpl: fakeGitHub(status, headers).fetchImpl, now: NOW })).rejects.toThrow(message);
  });

  it('names a missing user', async () => {
    await expect(fetchGitHub({ login: 'ghost', token: 't', fetchImpl: fakeGitHub().fetchImpl, now: NOW })).rejects.toThrow('No GitHub user "ghost"');
  });

  it('resolves the username: argument, site.json, env, repository owner', () => {
    const env = { PORTFOLIO_GITHUB_USER: 'from-env', GITHUB_REPOSITORY_OWNER: 'owner' };
    expect(resolveUsername({ arg: 'cli', env, config: { username: 'cfg' } })).toBe('cli');
    expect(resolveUsername({ env, config: { username: 'cfg' } })).toBe('cfg');
    expect(resolveUsername({ env, config: {} })).toBe('from-env');
    expect(resolveUsername({ env: { GITHUB_REPOSITORY_OWNER: 'owner', PORTFOLIO_GITHUB_USER: '' }, config: {} })).toBe('owner');
    expect(() => resolveUsername({ env: {}, config: {} })).toThrow(SyncError);
    expect(() => resolveUsername({ arg: 'not a name', env: {}, config: {} })).toThrow(/not a valid/);
  });
});

describe('merging github.json into portfolio.json', () => {
  const demo = readFileSync(resolve(__dirname, '../content/example/portfolio.json'), 'utf8');

  it('hand-written fields win, field by field', () => {
    const merged = mergeGithub({ stats: { totalStars: 1, totalForks: 2 }, repositories: [{ name: 'synced' }], user: { login: 'a', bio: 'synced' } }, { stats: { totalStars: 99 }, user: { bio: 'mine' } } as never);
    expect(merged.stats).toEqual({ totalStars: 99, totalForks: 2 });
    expect(merged.user).toEqual({ login: 'a', bio: 'mine' });
    expect(merged.repositories).toEqual([{ name: 'synced' }]);
  });

  it('renders stats from github.json when portfolio.json has no github block', async () => {
    const { github, ...rest } = JSON.parse(demo) as PortfolioJson;
    const synced = stableStringify(await fetchDemo());
    const content = buildContent(JSON.parse(mergeContentFiles(JSON.stringify(rest), synced)) as PortfolioJson);
    expect(github).toBeDefined();
    expect(content.code.dataset.hasData).toBe(true);
    expect(content.code.dataset.username).toBe('demo');
    expect(content.code.dataset.totals.repos).toBe(3);
    expect(content.code.contributions?.total).toBe(28);
  });

  it('renders without any github data', () => {
    const { github: _github, ...rest } = JSON.parse(demo) as PortfolioJson;
    const content = buildContent(JSON.parse(mergeContentFiles(JSON.stringify(rest), null)) as PortfolioJson);
    expect(content.code.dataset.hasData).toBe(false);
  });

  it('leaves portfolio.json untouched when there is no github.json', () => {
    expect(mergeContentFiles(demo, null)).toBe(demo);
  });
});
