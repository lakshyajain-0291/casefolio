#!/usr/bin/env node
/**
 * Fetches a GitHub user's public numbers and writes content/github.json.
 *
 *   GITHUB_TOKEN=... node scripts/sync-github.mjs [username] [--content <dir>] [--dry-run]
 *
 * Node 20+, no dependencies. The output has the shape of portfolio.json's
 * `github` block; the site merges the two at build time, and anything written
 * by hand in portfolio.json wins. Keys are sorted and nothing time-stamped is
 * written except the contribution date, so a re-run with no changes on GitHub
 * gives a byte-identical file.
 *
 * Username, first match wins: the argument, content/site.json
 * `github.username`, PORTFOLIO_GITHUB_USER, GITHUB_REPOSITORY_OWNER (set in
 * Actions). So a repo made from the template needs no configuration.
 * content/site.json may also hold `github.exclude` (repo names), `github.pinned`
 * (kept even when they are forks or lack the topic) and `github.topic` (keep only
 * repos with this topic).
 *
 * On any error nothing is written: the last good file stays.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://api.github.com';

export class SyncError extends Error {}

/* ── configuration ─────────────────────────────────────────────────────── */

export function readSiteConfig(contentDir) {
  const file = path.join(contentDir, 'site.json');
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, 'utf8')).github ?? {};
  } catch (e) {
    throw new SyncError(`${file} is not valid JSON: ${e.message}`);
  }
}

export function resolveUsername({ arg, env, config }) {
  const candidates = [
    [arg, 'the command line'],
    [config.username, 'content/site.json'],
    [env.PORTFOLIO_GITHUB_USER, 'PORTFOLIO_GITHUB_USER'],
    [env.GITHUB_REPOSITORY_OWNER, 'the repository owner'],
  ];
  const hit = candidates.find(([v]) => typeof v === 'string' && v.trim());
  if (!hit) {
    throw new SyncError(
      'No GitHub username: pass one as an argument, add {"github": {"username": "..."}} to content/site.json, or set PORTFOLIO_GITHUB_USER.',
    );
  }
  const name = hit[0].trim();
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(name)) throw new SyncError(`"${name}" (from ${hit[1]}) is not a valid GitHub username.`);
  return name;
}

/* ── GitHub requests ───────────────────────────────────────────────────── */

async function request(fetchImpl, token, url, init = {}) {
  let res;
  try {
    res = await fetchImpl(url, {
      ...init,
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'casefolio-sync',
        'X-GitHub-Api-Version': '2022-11-28',
        Authorization: `Bearer ${token}`,
        ...(init.headers ?? {}),
      },
    });
  } catch (e) {
    throw new SyncError(`Could not reach GitHub: ${e.message}`);
  }
  if (res.status === 401) throw new SyncError('GitHub refused the token (401). Check GITHUB_TOKEN.');
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get('x-ratelimit-reset'));
    const when = reset ? ` until ${new Date(reset * 1000).toISOString()}` : '';
    const limited = res.headers.get('x-ratelimit-remaining') === '0' || res.status === 429;
    throw new SyncError(limited ? `GitHub rate limit reached${when}.` : `GitHub denied the request (${res.status}).`);
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new SyncError(`GitHub answered ${res.status} for ${url.replace(API, '')}.`);
  return res.json();
}

async function graphql(fetchImpl, token, query, variables) {
  const body = await request(fetchImpl, token, `${API}/graphql`, { method: 'POST', body: JSON.stringify({ query, variables }) });
  if (body?.errors?.length) {
    const notFound = body.errors.find((e) => e.type === 'NOT_FOUND');
    if (notFound) throw new SyncError(`No GitHub user "${variables.login}".`);
    throw new SyncError(`GitHub GraphQL error: ${body.errors.map((e) => e.message).join('; ')}`);
  }
  return body.data;
}

const USER_QUERY = `query($login: String!, $cursor: String) {
  user(login: $login) {
    id login name bio company location url avatarUrl createdAt
    followers { totalCount } following { totalCount }
    repositories(first: 100, after: $cursor, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: { field: NAME, direction: ASC }) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        name nameWithOwner url description homepageUrl isFork isArchived
        stargazerCount forkCount createdAt pushedAt
        primaryLanguage { name }
        repositoryTopics(first: 20) { nodes { topic { name } } }
      }
    }
  }
}`;

const COMMITS_QUERY = `query($owner: String!, $name: String!, $author: ID!) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef { target { ... on Commit { history(author: { id: $author }) { totalCount } } } }
  }
}`;

const YEAR_QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } }
    }
  }
}`;

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

/** Everything the output is built from, fetched. `now` fixes "today" for tests. */
export async function fetchGitHub({ login, token, fetchImpl = fetch, now = new Date() }) {
  let user;
  const repos = [];
  let cursor = null;
  do {
    const data = await graphql(fetchImpl, token, USER_QUERY, { login, cursor });
    if (!data?.user) throw new SyncError(`No GitHub user "${login}".`);
    user = data.user;
    repos.push(...user.repositories.nodes);
    cursor = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
  } while (cursor);

  const commits = {};
  for (const r of repos.filter((x) => !x.isFork)) {
    const [owner, name] = r.nameWithOwner.split('/');
    const data = await graphql(fetchImpl, token, COMMITS_QUERY, { owner, name, author: user.id });
    commits[r.name] = data?.repository?.defaultBranchRef?.target?.history?.totalCount ?? 0;
  }

  // contributionsCollection spans at most a year: one query per calendar year since the account was made.
  const years = [];
  const firstYear = new Date(user.createdAt).getUTCFullYear();
  for (let y = firstYear; y <= now.getUTCFullYear(); y++) {
    const from = new Date(Date.UTC(y, 0, 1)).toISOString();
    const to = y === now.getUTCFullYear() ? now.toISOString() : new Date(Date.UTC(y, 11, 31, 23, 59, 59)).toISOString();
    const data = await graphql(fetchImpl, token, YEAR_QUERY, { login, from, to });
    years.push({ year: y, ...data.user.contributionsCollection });
  }

  // The last year of days, for the calendar.
  const lastYear = await graphql(fetchImpl, token, YEAR_QUERY, {
    login,
    from: new Date(now.getTime() - 364 * 86_400_000).toISOString(),
    to: now.toISOString(),
  });

  const events = (await request(fetchImpl, token, `${API}/users/${login}/events/public?per_page=30`)) ?? [];
  return { user, repos, commits, years, calendar: lastYear.user.contributionsCollection.contributionCalendar, events };
}

/* ── output ────────────────────────────────────────────────────────────── */

const day = (iso) => (iso ? iso.slice(0, 10) : null);

/** Pure: fetched data + config → the github.json object. */
export function buildGithubJson(fetched, config = {}, now = new Date()) {
  const exclude = new Set((config.exclude ?? []).map((n) => n.toLowerCase()));
  const pinned = new Set((config.pinned ?? []).map((n) => n.toLowerCase()));
  const topic = config.topic?.toLowerCase();

  const all = fetched.repos.map((r) => ({
    name: r.name,
    full_name: r.nameWithOwner,
    html_url: r.url,
    description: r.description ?? '',
    homepage: r.homepageUrl || null,
    language: r.primaryLanguage?.name ?? null,
    stargazers_count: r.stargazerCount,
    forks_count: r.forkCount,
    topics: r.repositoryTopics.nodes.map((t) => t.topic.name).sort(),
    commits: fetched.commits[r.name] ?? 0,
    created_at: day(r.createdAt),
    updated_at: day(r.pushedAt),
    archived: r.isArchived || undefined,
    pinned: pinned.has(r.name.toLowerCase()) || undefined,
    fork: r.isFork,
  }));
  const own = all.filter((r) => !r.fork);
  const kept = all
    .filter((r) => !exclude.has(r.name.toLowerCase()))
    .filter((r) => r.pinned || (!r.fork && (!topic || r.topics.includes(topic))))
    .map(({ fork, ...r }) => r)
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || a.name.localeCompare(b.name));

  // Language share by repository count, over the repos shown.
  const counts = {};
  kept.forEach((r) => r.language && (counts[r.language] = (counts[r.language] ?? 0) + 1));
  const withLanguage = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const languageStats = Object.fromEntries(Object.entries(counts).map(([k, n]) => [k, Math.round((n / withLanguage) * 1000) / 10]));

  const contributions = fetched.calendar.weeks
    .flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 }));

  const recentActivity = fetched.events
    .filter((e) => ['PushEvent', 'CreateEvent', 'PullRequestEvent', 'ReleaseEvent'].includes(e.type))
    .slice(0, 10)
    .map((e) => ({ type: e.type, repo: e.repo?.name ?? '', created_at: e.created_at, payload: e.payload?.ref ? { ref: e.payload.ref } : {} }));

  const u = fetched.user;
  return {
    stats: {
      totalPublicRepos: own.length,
      totalStars: own.reduce((a, r) => a + r.stargazers_count, 0),
      totalForks: own.reduce((a, r) => a + r.forks_count, 0),
      totalCommits: fetched.years.reduce((a, y) => a + y.totalCommitContributions, 0),
      totalContributions: fetched.years.reduce((a, y) => a + y.contributionCalendar.totalContributions, 0),
      contributionsSince: fetched.years[0]?.year ?? now.getUTCFullYear(),
      contributionsAsOf: day(now.toISOString()),
      featuredRepos: kept.length,
    },
    user: {
      login: u.login,
      name: u.name ?? null,
      html_url: u.url,
      avatar_url: u.avatarUrl,
      bio: u.bio ?? '',
      company: u.company ?? null,
      location: u.location ?? null,
      followers: u.followers.totalCount,
      following: u.following.totalCount,
      public_repos: own.length,
      created_at: day(u.createdAt),
    },
    repositories: kept,
    languageStats,
    contributions,
    recentActivity,
  };
}

/** JSON with object keys sorted at every level and undefined dropped, so diffs stay small. */
export function stableStringify(value) {
  const sort = (v) =>
    Array.isArray(v)
      ? v.map(sort)
      : v && typeof v === 'object'
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .filter((k) => v[k] !== undefined)
              .map((k) => [k, sort(v[k])]),
          )
        : v;
  return `${JSON.stringify(sort(value), null, 2)}\n`;
}

/* ── CLI ───────────────────────────────────────────────────────────────── */

function parseArgs(argv) {
  const out = { dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--dry-run') out.dryRun = true;
    else if (argv[i] === '--content') out.content = argv[++i];
    else if (!argv[i].startsWith('-')) out.user = argv[i];
    else throw new SyncError(`Unknown option ${argv[i]}`);
  }
  return out;
}

export async function main(argv = process.argv.slice(2), env = process.env, fetchImpl = fetch) {
  const args = parseArgs(argv);
  const siteRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const which = args.content ?? (env.VITE_CONTENT && env.VITE_CONTENT !== 'default' ? env.VITE_CONTENT : '.');
  const contentDir = path.resolve(siteRoot, 'content', which);
  if (!existsSync(contentDir)) throw new SyncError(`No content directory at ${contentDir}.`);

  const config = readSiteConfig(contentDir);
  const login = resolveUsername({ arg: args.user, env, config });
  const token = env.GITHUB_TOKEN || env.GH_TOKEN;
  if (!token) throw new SyncError('GITHUB_TOKEN is not set (the GraphQL API needs one; in Actions use secrets.GITHUB_TOKEN).');

  const json = stableStringify(buildGithubJson(await fetchGitHub({ login, token, fetchImpl }), config));
  const target = path.join(contentDir, 'github.json');
  if (args.dryRun) {
    process.stdout.write(json);
    return;
  }
  const previous = existsSync(target) ? readFileSync(target, 'utf8') : null;
  if (previous === json) {
    console.log(`${path.relative(siteRoot, target)} is already up to date for ${login}.`);
    return;
  }
  writeFileSync(`${target}.tmp`, json);
  renameSync(`${target}.tmp`, target);
  console.log(`Wrote ${path.relative(siteRoot, target)} for ${login}.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((e) => {
    console.error(e instanceof SyncError ? `sync-github: ${e.message}` : e);
    process.exit(1);
  });
}
