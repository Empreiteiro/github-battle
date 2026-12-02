// Raw data behind a Git Wrapped.
//
// The server (netlify/functions/wrapped-get.ts) and the client-side fallback
// (src/utils/wrappedData.ts) both produce this shape. Everything derived from
// it (streaks, personas, jokes) is computed on the client in
// src/utils/wrappedInsights.ts, so there is one place that interprets it.
//
// Keep this file type-only: the server build imports it too.

export interface WrappedDay {
  date: string; // YYYY-MM-DD
  count: number;
}

export interface WrappedRepo {
  name: string; // owner/name
  commits: number;
  stars: number;
  language: string | null;
  languageColor: string | null;
}

export interface WrappedLanguage {
  name: string;
  color: string | null;
  weight: number; // relative, only meaningful against the other entries
}

/** One commit, from the history of the user's top repositories. */
export interface WrappedCommit {
  at: string; // ISO timestamp
  message: string; // headline only
  additions: number;
  deletions: number;
  repo: string;
}

/** One public event, used for time-of-day when commit history is thin. */
export interface WrappedEvent {
  type: string;
  at: string; // ISO timestamp
}

export interface WrappedBattleParticipant {
  username: string;
  avatarUrl: string;
  score: number;
  team?: string;
}

/** A GitBattle battle the user took part in during the year. */
export interface WrappedBattle {
  id: string;
  name: string;
  status: 'waiting' | 'active' | 'finished';
  startDate: string;
  endDate: string;
  createdBy?: string;
  participants: WrappedBattleParticipant[];
}

export interface WrappedBadge {
  badgeId: string;
  earnedAt: string;
}

export interface WrappedPopularPR {
  title: string;
  url: string;
  repo: string;
  comments: number;
}

export interface WrappedRaw {
  username: string;
  name: string | null;
  avatarUrl: string;
  accountCreatedAt: string | null;
  followers: number;
  following: number;
  publicRepos: number;

  year: number;
  /** 'graphql' = full year from the server; 'rest' = recent public events only. */
  source: 'graphql' | 'rest';
  /** Last moment the data covers (now, or the end of a past year). */
  coverageEnd: string;

  totals: {
    contributions: number;
    previousYearContributions: number | null;
    commits: number;
    pullRequests: number;
    pullRequestsMerged: number;
    reviews: number;
    issues: number;
    restricted: number; // private contributions, counted but not itemised
    reposContributedTo: number;
    reposCreated: number;
  };

  calendar: WrappedDay[];
  repos: WrappedRepo[];
  languages: WrappedLanguage[];
  commits: WrappedCommit[];
  events: WrappedEvent[];
  popularPR: WrappedPopularPR | null;

  battles: WrappedBattle[];
  badges: WrappedBadge[];

  generatedAt: string;
}
