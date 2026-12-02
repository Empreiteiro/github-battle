import type { Battle } from '../types';
import type {
  WrappedBattle,
  WrappedCommit,
  WrappedDay,
  WrappedEvent,
  WrappedLanguage,
  WrappedRaw,
  WrappedRepo,
} from '../types/wrapped';
import { api } from './api';

export class WrappedNotFoundError extends Error {}

/** Wrapped season opens in November; before that, show the year that ended. */
export function defaultWrappedYear(now = new Date()): number {
  return now.getMonth() >= 10 ? now.getFullYear() : now.getFullYear() - 1;
}

function yearBounds(year: number) {
  const from = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year + 1, 0, 1) - 1000);
  const now = new Date();
  return { from, to: end < now ? end : now };
}

/**
 * Full-year data from the server when it is available; otherwise a reduced
 * Wrapped built in the browser from GitHub's public REST API (recent events
 * only) and whatever battles this client can see.
 */
export async function fetchWrapped(username: string, year: number): Promise<WrappedRaw> {
  try {
    const res = await fetch(`/api/wrapped-get?username=${encodeURIComponent(username)}&year=${year}`);
    const type = res.headers.get('content-type') ?? '';
    if (type.includes('application/json')) {
      if (res.ok) return (await res.json()) as WrappedRaw;
      if (res.status === 404) throw new WrappedNotFoundError(`GitHub user "${username}" not found`);
      if (res.status === 400) throw new WrappedNotFoundError('That does not look like a GitHub username');
    }
  } catch (err) {
    if (err instanceof WrappedNotFoundError) throw err;
  }
  return buildFromRest(username, year);
}

// --- REST fallback ---------------------------------------------------------

interface RestUser {
  login: string;
  name: string | null;
  avatar_url: string;
  created_at: string;
  followers: number;
  following: number;
  public_repos: number;
}
interface RestRepo {
  full_name: string;
  fork: boolean;
  language: string | null;
  stargazers_count: number;
  pushed_at: string;
}
interface RestEvent {
  type: string;
  created_at: string;
  repo?: { name?: string };
  payload?: {
    action?: string;
    size?: number;
    commits?: { message?: string }[];
    pull_request?: { merged?: boolean };
  };
}

// The handful of colours GitHub's linguist uses for the languages people
// actually write; REST does not send them.
const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572A5', Go: '#00ADD8',
  Rust: '#dea584', Java: '#b07219', Kotlin: '#A97BFF', Swift: '#F05138', 'C#': '#178600',
  'C++': '#f34b7d', C: '#555555', Ruby: '#701516', PHP: '#4F5D95', Dart: '#00B4AB',
  HTML: '#e34c26', CSS: '#563d7c', Shell: '#89e051', Vue: '#41b883', Elixir: '#6e4a7e',
  Haskell: '#5e5086', Lua: '#000080', Scala: '#c22d40', R: '#198CE7', 'Jupyter Notebook': '#DA5B0B',
  Svelte: '#ff3e00', Zig: '#ec915c', Nix: '#7e7eff', Dockerfile: '#384d54', 'Objective-C': '#438eff',
};

const GH = 'https://api.github.com';
const HEADERS = { Accept: 'application/vnd.github.v3+json' };

async function buildFromRest(username: string, year: number): Promise<WrappedRaw> {
  const { from, to } = yearBounds(year);

  const userRes = await fetch(`${GH}/users/${encodeURIComponent(username)}`, { headers: HEADERS });
  if (userRes.status === 404) throw new WrappedNotFoundError(`GitHub user "${username}" not found`);
  if (!userRes.ok) {
    throw new Error(userRes.status === 403
      ? 'GitHub rate limit reached. Give it a minute and try again.'
      : 'Could not reach GitHub right now.');
  }
  const user = (await userRes.json()) as RestUser;

  const [reposRes, events, arena] = await Promise.all([
    fetch(`${GH}/users/${encodeURIComponent(username)}/repos?per_page=100&sort=pushed`, { headers: HEADERS })
      .then(r => (r.ok ? (r.json() as Promise<RestRepo[]>) : []))
      .catch(() => [] as RestRepo[]),
    fetchEvents(username, from, to),
    battlesFor(user.login, from, to),
  ]);

  const totals = {
    contributions: 0, previousYearContributions: null, commits: 0, pullRequests: 0,
    pullRequestsMerged: 0, reviews: 0, issues: 0, restricted: 0, reposContributedTo: 0, reposCreated: 0,
  };
  const perDay = new Map<string, number>();
  const perRepo = new Map<string, number>();
  const commits: WrappedCommit[] = [];
  const slim: WrappedEvent[] = [];

  for (const e of events) {
    slim.push({ type: e.type, at: e.created_at });
    let n = 0;
    switch (e.type) {
      case 'PushEvent': {
        const list = e.payload?.commits ?? [];
        n = list.length || e.payload?.size || 1;
        totals.commits += n;
        for (const c of list) {
          if (c.message) {
            commits.push({ at: e.created_at, message: c.message.split('\n')[0].slice(0, 140), additions: 0, deletions: 0, repo: e.repo?.name ?? '' });
          }
        }
        break;
      }
      case 'PullRequestEvent':
        if (e.payload?.action === 'opened') { totals.pullRequests++; n = 1; }
        if (e.payload?.pull_request?.merged) totals.pullRequestsMerged++;
        break;
      case 'IssuesEvent':
        if (e.payload?.action === 'opened') { totals.issues++; n = 1; }
        break;
      case 'PullRequestReviewEvent':
        totals.reviews++; n = 1;
        break;
      case 'CreateEvent':
        if ((e.payload as { ref_type?: string } | undefined)?.ref_type === 'repository') { totals.reposCreated++; n = 1; }
        break;
    }
    if (n > 0) {
      const day = e.created_at.slice(0, 10);
      perDay.set(day, (perDay.get(day) ?? 0) + n);
      if (e.repo?.name) perRepo.set(e.repo.name, (perRepo.get(e.repo.name) ?? 0) + n);
    }
  }
  totals.reposContributedTo = perRepo.size;

  const calendar: WrappedDay[] = [];
  for (let d = new Date(from); d <= to; d = new Date(d.getTime() + 86_400_000)) {
    const date = d.toISOString().slice(0, 10);
    calendar.push({ date, count: perDay.get(date) ?? 0 });
  }
  totals.contributions = calendar.reduce((s, d) => s + d.count, 0);

  const repoMeta = new Map(reposRes.map(r => [r.full_name, r]));
  const repos: WrappedRepo[] = [...perRepo.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, n]) => {
      const meta = repoMeta.get(name);
      const language = meta?.language ?? null;
      return {
        name,
        commits: n,
        stars: meta?.stargazers_count ?? 0,
        language,
        languageColor: language ? LANGUAGE_COLORS[language] ?? null : null,
      };
    });

  const langWeights = new Map<string, number>();
  for (const r of reposRes) {
    if (r.fork || !r.language) continue;
    const pushed = new Date(r.pushed_at);
    if (pushed < from || pushed > to) continue;
    langWeights.set(r.language, (langWeights.get(r.language) ?? 0) + 1 + (perRepo.get(r.full_name) ?? 0));
  }
  const languages: WrappedLanguage[] = [...langWeights.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, weight]) => ({ name, weight, color: LANGUAGE_COLORS[name] ?? null }));

  return {
    username: user.login,
    name: user.name,
    avatarUrl: user.avatar_url,
    accountCreatedAt: user.created_at,
    followers: user.followers,
    following: user.following,
    publicRepos: user.public_repos,
    year,
    source: 'rest',
    coverageEnd: to.toISOString(),
    totals,
    calendar,
    repos,
    languages,
    commits,
    events: slim,
    popularPR: null,
    battles: arena.battles,
    badges: arena.badges,
    generatedAt: new Date().toISOString(),
  };
}

async function fetchEvents(username: string, from: Date, to: Date): Promise<RestEvent[]> {
  const out: RestEvent[] = [];
  for (let page = 1; page <= 3; page++) {
    const res = await fetch(
      `${GH}/users/${encodeURIComponent(username)}/events/public?per_page=100&page=${page}`,
      { headers: HEADERS },
    ).catch(() => null);
    if (!res || !res.ok) break;
    const batch = (await res.json()) as RestEvent[];
    if (!Array.isArray(batch) || batch.length === 0) break;
    let older = false;
    for (const e of batch) {
      const t = new Date(e.created_at);
      if (t < from) { older = true; break; }
      if (t <= to) out.push(e);
    }
    if (older) break;
  }
  return out;
}

function toWrappedBattle(b: Battle): WrappedBattle {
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
}

async function battlesFor(username: string, from: Date, to: Date) {
  const lower = username.toLowerCase();
  const [all, badges] = await Promise.all([
    api.listBattles().catch(() => [] as Battle[]),
    api.getPlayerBadges(username).then(r => r.badges).catch(() => []),
  ]);
  const battles = all
    .filter(b => b.participants.some(p => p.username.toLowerCase() === lower))
    .filter(b => {
      const start = new Date(b.startDate || b.createdAt);
      return start >= from && start <= to;
    })
    .map(toWrappedBattle);
  return { battles, badges: badges.map(b => ({ badgeId: b.badgeId, earnedAt: b.earnedAt })) };
}
