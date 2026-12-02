// GET /api/wrapped-get?username=<login>&year=<yyyy>
//
// Everything a Git Wrapped needs for one user and one calendar year, in the
// WrappedRaw shape (src/types/wrapped.ts). Interpretation happens client-side.
//
// Sources:
//   - GitHub GraphQL (needs GITHUB_TOKEN): profile, the year's contribution
//     calendar and totals, top repositories with languages, and the user's own
//     commits in those repositories (timestamps, messages, line counts).
//   - GitHub REST public events: time-of-day for recent activity.
//   - GitBattle storage: battles the user fought this year, and their badges.
//
// Private repositories never leave this function. The token may belong to an
// account that can see private repos; only public ones are reported, and
// private work shows up only as the aggregate count GitHub already puts on the
// user's public profile.

import type {
  WrappedBattle,
  WrappedBadge,
  WrappedCommit,
  WrappedDay,
  WrappedEvent,
  WrappedLanguage,
  WrappedPopularPR,
  WrappedRaw,
  WrappedRepo,
} from '../../src/types/wrapped.js';

const GITHUB_GRAPHQL = 'https://api.github.com/graphql';
const USERNAME_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const CACHE_TTL_MS = 10 * 60 * 1000;
const HISTORY_REPOS = 6;

const cache = new Map<string, { at: number; body: WrappedRaw }>();

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...extra },
  });
}

// --- GraphQL ---------------------------------------------------------------

interface GQLLanguageEdge { size: number; node: { name: string; color: string | null } }
interface GQLRepo {
  nameWithOwner: string;
  isPrivate: boolean;
  stargazerCount: number;
  primaryLanguage: { name: string; color: string | null } | null;
  languages: { edges: GQLLanguageEdge[] } | null;
}
interface GQLMainResponse {
  errors?: { message: string; type?: string }[];
  data?: {
    user: {
      id: string;
      login: string;
      name: string | null;
      avatarUrl: string;
      createdAt: string;
      followers: { totalCount: number };
      following: { totalCount: number };
      repositories: { totalCount: number };
      year: {
        totalCommitContributions: number;
        totalPullRequestContributions: number;
        totalPullRequestReviewContributions: number;
        totalIssueContributions: number;
        totalRepositoryContributions: number;
        totalRepositoriesWithContributedCommits: number;
        restrictedContributionsCount: number;
        contributionCalendar: {
          totalContributions: number;
          weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
        };
        commitContributionsByRepository: { repository: GQLRepo; contributions: { totalCount: number } }[];
        popularPullRequestContribution: {
          pullRequest: {
            title: string;
            url: string;
            repository: { nameWithOwner: string; isPrivate: boolean };
            comments: { totalCount: number };
          };
        } | null;
      };
      prev: { contributionCalendar: { totalContributions: number } } | null;
    } | null;
    merged: { issueCount: number };
  };
}

interface GQLHistoryNode {
  committedDate: string;
  messageHeadline: string;
  additions: number;
  deletions: number;
}
interface GQLHistoryResponse {
  data?: Record<string, {
    defaultBranchRef: {
      target: { history?: { nodes: GQLHistoryNode[] } } | null;
    } | null;
  } | null>;
}

async function gql<T>(token: string, query: string, variables: Record<string, unknown>): Promise<T> {
  const res = await fetch(GITHUB_GRAPHQL, {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub GraphQL ${res.status}`);
  return (await res.json()) as T;
}

const MAIN_QUERY = `
query($login: String!, $from: DateTime!, $to: DateTime!, $prevFrom: DateTime!, $prevTo: DateTime!, $merged: String!) {
  user(login: $login) {
    id login name avatarUrl createdAt
    followers { totalCount }
    following { totalCount }
    repositories(ownerAffiliations: OWNER, privacy: PUBLIC) { totalCount }
    year: contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalIssueContributions
      totalRepositoryContributions
      totalRepositoriesWithContributedCommits
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
      commitContributionsByRepository(maxRepositories: 25) {
        contributions { totalCount }
        repository {
          nameWithOwner isPrivate stargazerCount
          primaryLanguage { name color }
          languages(first: 6, orderBy: { field: SIZE, direction: DESC }) {
            edges { size node { name color } }
          }
        }
      }
      popularPullRequestContribution {
        pullRequest {
          title url
          repository { nameWithOwner isPrivate }
          comments { totalCount }
        }
      }
    }
    prev: contributionsCollection(from: $prevFrom, to: $prevTo) {
      contributionCalendar { totalContributions }
    }
  }
  merged: search(query: $merged, type: ISSUE) { issueCount }
}`;

// One small query per repository: a single query spanning several histories
// with line counts is heavy enough for GitHub to time it out.
const HISTORY_QUERY = `
query($owner: String!, $name: String!, $author: ID!, $since: GitTimestamp!, $until: GitTimestamp!) {
  r: repository(owner: $owner, name: $name) {
    defaultBranchRef { target { ... on Commit {
      history(first: 100, since: $since, until: $until, author: { id: $author }) {
        nodes { committedDate messageHeadline additions deletions }
      }
    } } }
  }
}`;

function languagesFrom(repos: { repo: GQLRepo; commits: number }[]): WrappedLanguage[] {
  const weights = new Map<string, WrappedLanguage>();
  for (const { repo, commits } of repos) {
    const edges = repo.languages?.edges ?? [];
    const total = edges.reduce((s, e) => s + e.size, 0);
    const parts = total > 0
      ? edges.map(e => ({ name: e.node.name, color: e.node.color, share: e.size / total }))
      : repo.primaryLanguage
        ? [{ name: repo.primaryLanguage.name, color: repo.primaryLanguage.color, share: 1 }]
        : [];
    for (const p of parts) {
      const cur = weights.get(p.name) ?? { name: p.name, color: p.color, weight: 0 };
      cur.weight += commits * p.share;
      weights.set(p.name, cur);
    }
  }
  return [...weights.values()].sort((a, b) => b.weight - a.weight).slice(0, 8);
}

async function fromGraphQL(token: string, username: string, year: number, from: Date, to: Date) {
  const prevFrom = new Date(Date.UTC(year - 1, 0, 1));
  const prevTo = new Date(Date.UTC(year, 0, 1) - 1000);
  const main = await gql<GQLMainResponse>(token, MAIN_QUERY, {
    login: username,
    from: from.toISOString(),
    to: to.toISOString(),
    prevFrom: prevFrom.toISOString(),
    prevTo: prevTo.toISOString(),
    // is:public: the token may see private PRs; keep the count to what anyone can see.
    merged: `author:${username} is:pr is:merged is:public merged:${year}-01-01..${year}-12-31`,
  });

  const user = main.data?.user;
  if (!user) {
    const notFound = main.errors?.some(e => e.type === 'NOT_FOUND');
    if (notFound || main.data?.user === null) return null;
    throw new Error(main.errors?.[0]?.message ?? 'GitHub GraphQL returned no user');
  }

  const y = user.year;
  const calendar: WrappedDay[] = y.contributionCalendar.weeks
    .flatMap(w => w.contributionDays)
    .filter(d => d.date.startsWith(`${year}-`))
    .map(d => ({ date: d.date, count: d.contributionCount }));

  const publicRepos = y.commitContributionsByRepository
    .filter(r => !r.repository.isPrivate)
    .map(r => ({ repo: r.repository, commits: r.contributions.totalCount }));

  const repos: WrappedRepo[] = publicRepos.slice(0, 10).map(({ repo, commits }) => ({
    name: repo.nameWithOwner,
    commits,
    stars: repo.stargazerCount,
    language: repo.primaryLanguage?.name ?? null,
    languageColor: repo.primaryLanguage?.color ?? null,
  }));

  // Second round trip: the user's own commits in their top public repos.
  const histories = await Promise.all(publicRepos.slice(0, HISTORY_REPOS).map(async ({ repo }) => {
    const [owner, name] = repo.nameWithOwner.split('/');
    try {
      const hist = await gql<GQLHistoryResponse>(token, HISTORY_QUERY, {
        owner, name, author: user.id, since: from.toISOString(), until: to.toISOString(),
      });
      const nodes = hist.data?.r?.defaultBranchRef?.target?.history?.nodes ?? [];
      return nodes.map((n): WrappedCommit => ({
        at: n.committedDate,
        message: n.messageHeadline.slice(0, 140),
        additions: n.additions,
        deletions: n.deletions,
        repo: repo.nameWithOwner,
      }));
    } catch (err) {
      console.error(`[wrapped] history for ${repo.nameWithOwner} failed:`, err instanceof Error ? err.message : err);
      return [];
    }
  }));
  const commits = histories.flat();

  const pr = y.popularPullRequestContribution?.pullRequest;
  const popularPR: WrappedPopularPR | null = pr && !pr.repository.isPrivate
    ? { title: pr.title, url: pr.url, repo: pr.repository.nameWithOwner, comments: pr.comments.totalCount }
    : null;

  return {
    username: user.login,
    name: user.name,
    avatarUrl: user.avatarUrl,
    accountCreatedAt: user.createdAt,
    followers: user.followers.totalCount,
    following: user.following.totalCount,
    publicRepos: user.repositories.totalCount,
    totals: {
      contributions: y.contributionCalendar.totalContributions,
      previousYearContributions: user.prev?.contributionCalendar.totalContributions ?? null,
      commits: y.totalCommitContributions,
      pullRequests: y.totalPullRequestContributions,
      pullRequestsMerged: main.data?.merged.issueCount ?? 0,
      reviews: y.totalPullRequestReviewContributions,
      issues: y.totalIssueContributions,
      restricted: y.restrictedContributionsCount,
      reposContributedTo: y.totalRepositoriesWithContributedCommits,
      reposCreated: y.totalRepositoryContributions,
    },
    calendar,
    repos,
    languages: languagesFrom(publicRepos),
    commits,
    popularPR,
  };
}

// --- REST public events ----------------------------------------------------

interface RestEvent { type: string; created_at: string }

async function recentEvents(username: string, token: string | undefined, from: Date, to: Date): Promise<WrappedEvent[]> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (token) headers.Authorization = `token ${token}`;
  const out: WrappedEvent[] = [];
  for (let page = 1; page <= 3; page++) {
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=100&page=${page}`,
      { headers },
    ).catch(() => null);
    if (!res || !res.ok) break;
    const events = (await res.json()) as RestEvent[];
    if (!Array.isArray(events) || events.length === 0) break;
    let older = false;
    for (const e of events) {
      const t = new Date(e.created_at);
      if (t < from) { older = true; break; }
      if (t <= to) out.push({ type: e.type, at: e.created_at });
    }
    if (older) break;
  }
  return out;
}

// --- GitBattle storage -----------------------------------------------------

async function gitBattleData(username: string, from: Date, to: Date): Promise<{ battles: WrappedBattle[]; badges: WrappedBadge[] }> {
  const lower = username.toLowerCase();
  // The store modules need DATABASE_URL at import time. Without it the Wrapped
  // still works, just with no arena chapter.
  try {
    const [{ getAllBattles }, { getPlayerRecord }] = await Promise.all([
      import('./store.js'),
      import('./leaderboard-store.js'),
    ]);
    const [all, record] = await Promise.all([getAllBattles(), getPlayerRecord(lower)]);

    const battles: WrappedBattle[] = all
      .filter(b => b.participants.some(p => p.username.toLowerCase() === lower))
      .filter(b => {
        const start = new Date(b.startDate || b.createdAt);
        return start >= from && start <= to;
      })
      .map(b => {
        const teamOf = new Map<string, string>();
        for (const t of b.teams ?? []) for (const m of t.members) teamOf.set(m.toLowerCase(), t.name);
        return {
          id: b.id,
          name: b.name,
          status: b.status,
          startDate: b.startDate,
          endDate: b.endDate,
          createdBy: b.createdBy,
          participants: b.participants.map(p => ({
            username: p.username,
            avatarUrl: p.avatarUrl,
            score: p.score,
            team: teamOf.get(p.username.toLowerCase()),
          })),
        };
      });

    const badges: WrappedBadge[] = (record?.badges ?? []).map(b => ({ badgeId: b.badgeId, earnedAt: b.earnedAt }));
    return { battles, badges };
  } catch (err) {
    console.error('[wrapped] GitBattle data unavailable:', err instanceof Error ? err.message : err);
    return { battles: [], badges: [] };
  }
}

// --- Handler ---------------------------------------------------------------

function defaultYear(now: Date): number {
  // Wrapped season opens in November; before that, show the year that ended.
  return now.getUTCMonth() >= 10 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}

export default async function handler(request: Request) {
  const url = new URL(request.url);
  const username = (url.searchParams.get('username') ?? '').trim();
  if (!USERNAME_RE.test(username)) return json({ error: 'Invalid GitHub username' }, 400);

  const now = new Date();
  const yearParam = Number(url.searchParams.get('year'));
  const year = Number.isInteger(yearParam) && yearParam >= 2008 && yearParam <= now.getUTCFullYear()
    ? yearParam
    : defaultYear(now);

  const key = `${username.toLowerCase()}:${year}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    return json(hit.body, 200, { 'Cache-Control': 'public, max-age=300' });
  }

  const from = new Date(Date.UTC(year, 0, 1));
  const yearEnd = new Date(Date.UTC(year + 1, 0, 1) - 1000);
  const to = yearEnd < now ? yearEnd : now;

  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    // The client builds a reduced Wrapped from public REST data on its own.
    return json({ error: 'GITHUB_TOKEN not configured', fallback: 'rest' }, 503);
  }

  try {
    const [gh, events, arena] = await Promise.all([
      fromGraphQL(token, username, year, from, to),
      recentEvents(username, token, from, to),
      gitBattleData(username, from, to),
    ]);
    if (!gh) return json({ error: `GitHub user "${username}" not found` }, 404);

    const body: WrappedRaw = {
      ...gh,
      year,
      source: 'graphql',
      coverageEnd: to.toISOString(),
      events,
      battles: arena.battles,
      badges: arena.badges,
      generatedAt: new Date().toISOString(),
    };
    cache.set(key, { at: Date.now(), body });
    if (cache.size > 500) cache.delete(cache.keys().next().value as string);
    return json(body, 200, { 'Cache-Control': 'public, max-age=300' });
  } catch (err) {
    console.error('[wrapped] failed:', err);
    return json({ error: 'Could not build this Wrapped right now', fallback: 'rest' }, 502);
  }
}
