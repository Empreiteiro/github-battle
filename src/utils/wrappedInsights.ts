// Turns WrappedRaw into the stories the slides tell, jokes included.
//
// Pure functions only, so every number on screen can be traced back here.

import type { BadgeDefinition } from '../types';
import type { WrappedBattle, WrappedDay, WrappedRaw, WrappedRepo } from '../types/wrapped';
import { BADGE_MAP } from '../data/badges';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// --- small helpers ---------------------------------------------------------

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Stable pick: the same user always gets the same line. */
function pick<T>(seed: string, options: T[]): T {
  return options[hash(seed) % options.length];
}

export function fmt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function shortDate(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function longDate(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
}

export function hourLabel(h: number): string {
  const suffix = h < 12 ? 'AM' : 'PM';
  const base = h % 12 === 0 ? 12 : h % 12;
  return `${base} ${suffix}`;
}

function pct(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

// --- types -----------------------------------------------------------------

export interface Persona {
  title: string;
  emoji: string;
  comment: string;
}

export interface Archetype {
  title: string;
  emoji: string;
  tagline: string;
  traits: string[];
  colors: [string, string, string];
}

export interface ArenaInsights {
  battles: number;
  finished: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  highestScore: number;
  bestBattle: { id: string; name: string; score: number } | null;
  created: number;
  longestWinStreak: number;
  opponents: number;
  nemesis: { username: string; avatarUrl: string; count: number } | null;
  victim: { username: string; avatarUrl: string; count: number } | null;
  badges: BadgeDefinition[];
  headline: string;
  comment: string;
}

export interface WrappedInsights {
  raw: WrappedRaw;
  year: number;
  limited: boolean;
  user: {
    username: string;
    displayName: string;
    avatarUrl: string;
    joinedYear: number | null;
    yearsOnGitHub: number | null;
    followers: number;
  };
  intro: { kicker: string; comment: string };
  total: { value: number; perDay: number; vsPrev: number | null; headline: string; comment: string; prevComment: string | null };
  calendar: {
    days: WrappedDay[];
    max: number;
    activeDays: number;
    totalDays: number;
    months: number[];
    bestMonth: { name: string; count: number } | null;
    bestDay: { date: string; count: number; comment: string } | null;
  };
  streak: {
    longest: { length: number; start: string; end: string };
    current: number;
    longestBreak: { length: number; start: string; end: string } | null;
    comment: string;
    breakComment: string | null;
  };
  breakdown: {
    items: { key: string; label: string; value: number; color: string; emoji: string }[];
    loveLanguage: string;
    comment: string;
    mergedComment: string | null;
  };
  clock: {
    hours: number[];
    weekdays: number[];
    peakHour: number;
    persona: Persona;
    favoriteWeekday: string;
    weekdayComment: string;
    weekendShare: number;
    sample: number;
  } | null;
  languages: {
    items: { name: string; color: string; pct: number }[];
    top: { name: string; color: string; comment: string };
  } | null;
  repos: { items: WrappedRepo[]; comment: string } | null;
  messages: {
    count: number;
    headline: { big: string; label: string; comment: string };
    topWords: { word: string; count: number }[];
    shortest: string | null;
    fixCount: number;
  } | null;
  lines: { additions: number; deletions: number; comment: string; footnote: string | null } | null;
  popularPR: { title: string; url: string; repo: string; comments: number; comment: string } | null;
  arena: ArenaInsights;
  archetype: Archetype;
}

// --- calendar & streaks ----------------------------------------------------

function elapsedDays(raw: WrappedRaw): WrappedDay[] {
  const end = raw.coverageEnd.slice(0, 10);
  return raw.calendar.filter(d => d.date <= end);
}

function streaks(days: WrappedDay[]) {
  let longest = { length: 0, start: '', end: '' };
  let longestBreak = { length: 0, start: '', end: '' };
  let run = 0, runStart = '';
  let gap = 0, gapStart = '';
  let seenActivity = false;

  for (const d of days) {
    if (d.count > 0) {
      if (run === 0) runStart = d.date;
      run++;
      if (run > longest.length) longest = { length: run, start: runStart, end: d.date };
      if (seenActivity && gap > longestBreak.length) longestBreak = { length: gap, start: gapStart, end: prevDate(d.date) };
      gap = 0;
      seenActivity = true;
    } else {
      run = 0;
      if (gap === 0) gapStart = d.date;
      gap++;
    }
  }
  // A trailing gap counts too (it is still going on).
  if (seenActivity && gap > longestBreak.length && days.length) {
    longestBreak = { length: gap, start: gapStart, end: days[days.length - 1].date };
  }

  // Current streak: count back from the last day; today may still be empty.
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) current++;
    else if (i === days.length - 1) continue;
    else break;
  }
  return { longest, longestBreak: longestBreak.length > 0 ? longestBreak : null, current };
}

function prevDate(iso: string): string {
  return new Date(new Date(`${iso}T00:00:00Z`).getTime() - 86_400_000).toISOString().slice(0, 10);
}

// --- arena -----------------------------------------------------------------

function battleOutcome(b: WrappedBattle, me: string): 'win' | 'loss' | 'draw' | null {
  if (b.status !== 'finished' || b.participants.length < 2) return null;
  const mine = b.participants.find(p => p.username.toLowerCase() === me);
  if (!mine) return null;

  const teams = new Map<string, number>();
  const hasTeams = b.participants.some(p => p.team);
  for (const p of b.participants) {
    const key = hasTeams ? p.team ?? `solo:${p.username}` : p.username.toLowerCase();
    teams.set(key, (teams.get(key) ?? 0) + p.score);
  }
  const myKey = hasTeams ? mine.team ?? `solo:${mine.username}` : me;
  const top = Math.max(...teams.values());
  const leaders = [...teams.entries()].filter(([, s]) => s === top).map(([k]) => k);
  if (!leaders.includes(myKey)) return 'loss';
  return leaders.length > 1 ? 'draw' : 'win';
}

function arenaInsights(raw: WrappedRaw): ArenaInsights {
  const me = raw.username.toLowerCase();
  const battles = [...raw.battles].sort((a, b) => a.endDate.localeCompare(b.endDate));
  let wins = 0, losses = 0, draws = 0, finished = 0, streak = 0, longestWinStreak = 0;
  let highestScore = 0;
  let bestBattle: ArenaInsights['bestBattle'] = null;
  const beatenBy = new Map<string, { username: string; avatarUrl: string; count: number }>();
  const beat = new Map<string, { username: string; avatarUrl: string; count: number }>();
  const opponents = new Set<string>();

  for (const b of battles) {
    const mine = b.participants.find(p => p.username.toLowerCase() === me);
    if (!mine) continue;
    for (const p of b.participants) if (p.username.toLowerCase() !== me) opponents.add(p.username.toLowerCase());
    if (mine.score > highestScore) {
      highestScore = mine.score;
      bestBattle = { id: b.id, name: b.name, score: mine.score };
    }
    const outcome = battleOutcome(b, me);
    if (!outcome) continue;
    finished++;
    const rivals = b.participants.filter(p => p.username.toLowerCase() !== me && (!mine.team || p.team !== mine.team));
    if (outcome === 'win') {
      wins++; streak++; longestWinStreak = Math.max(longestWinStreak, streak);
      for (const r of rivals) {
        const cur = beat.get(r.username.toLowerCase()) ?? { username: r.username, avatarUrl: r.avatarUrl, count: 0 };
        cur.count++; beat.set(r.username.toLowerCase(), cur);
      }
    } else if (outcome === 'loss') {
      losses++; streak = 0;
      const topScore = Math.max(...rivals.map(r => r.score));
      for (const r of rivals.filter(r => r.score === topScore)) {
        const cur = beatenBy.get(r.username.toLowerCase()) ?? { username: r.username, avatarUrl: r.avatarUrl, count: 0 };
        cur.count++; beatenBy.set(r.username.toLowerCase(), cur);
      }
    } else {
      draws++; streak = 0;
    }
  }

  const top = (m: Map<string, { username: string; avatarUrl: string; count: number }>) =>
    [...m.values()].sort((a, b) => b.count - a.count)[0] ?? null;

  const badges = raw.badges
    .filter(b => new Date(b.earnedAt).getUTCFullYear() === raw.year)
    .map(b => BADGE_MAP[b.badgeId as keyof typeof BADGE_MAP])
    .filter((b): b is BadgeDefinition => Boolean(b))
    .filter((b, i, all) => all.findIndex(x => x.id === b.id) === i);

  const winRate = finished > 0 ? wins / finished : 0;
  const created = battles.filter(b => b.createdBy?.toLowerCase() === me).length;
  const seed = raw.username + 'arena';

  let headline: string;
  let comment: string;
  if (battles.length === 0) {
    headline = 'The arena missed you';
    comment = pick(seed, [
      `Zero battles in ${raw.year}. Pacifist? Or just scared? 👀`,
      `No battles fought in ${raw.year}. Your sword is still in its wrapper.`,
      `0 battles. The arena kept a seat warm for you all year.`,
    ]);
  } else if (finished === 0) {
    headline = 'Battle still raging';
    comment = 'You stepped into the arena, but nothing has finished yet. The suspense is unbearable.';
  } else if (winRate >= 0.7) {
    headline = `${wins} ${wins === 1 ? 'victory' : 'victories'}`;
    comment = pick(seed, [
      'Undisputed. Opponents leave your battles needing therapy.',
      'You did not come to participate. You came to conquer.',
      'Your territory map looks like a hostile takeover.',
    ]);
  } else if (winRate >= 0.4) {
    headline = `${wins}W · ${losses}L${draws ? ` · ${draws}D` : ''}`;
    comment = 'A healthy diet of glory with a side of humble pie.';
  } else {
    headline = `${losses} ${losses === 1 ? 'loss' : 'losses'}`;
    comment = pick(seed, [
      'But participation is what matters. (It isn’t. Go win one.)',
      'Every legend starts as somebody’s warm-up. Rematch time.',
      'You lost some battles. The war? Still negotiable.',
    ]);
  }

  return {
    battles: battles.length, finished, wins, losses, draws, winRate, highestScore, bestBattle,
    created, longestWinStreak, opponents: opponents.size,
    nemesis: top(beatenBy), victim: top(beat), badges, headline, comment,
  };
}

// --- languages -------------------------------------------------------------

const LANGUAGE_JOKES: Record<string, string> = {
  TypeScript: 'You like your types like your coffee: strict.',
  JavaScript: 'undefined is not a function — and yet, here you are, thriving.',
  Python: 'Indentation is a lifestyle. You don’t need braces, you have vibes.',
  Rust: 'The borrow checker fought you all year. You won. Mostly.',
  Go: 'if err != nil { return err } — the poetry of your year.',
  Java: 'AbstractSingletonProxyFactoryBean energy. Enterprise-grade feelings.',
  Kotlin: 'Java, but you actually enjoyed it.',
  C: 'Living dangerously. Segfaults are just surprise features.',
  'C++': 'You chose power. You chose templates. You chose 400-line error messages.',
  'C#': 'Semicolons, LINQ and a deep, unspoken love for Visual Studio.',
  Ruby: 'Optimised for developer happiness. Are you happy? Blink twice.',
  PHP: 'PHP? In this economy? Legends never die.',
  Swift: 'Your code is as sleek as the laptop it was written on.',
  Dart: 'Flutter-ing through the year, one widget tree at a time.',
  HTML: 'Is HTML a programming language? Today it is, and you won.',
  CSS: 'You centered a div this year. Probably more than once. Hero.',
  SCSS: 'Nested selectors seven levels deep. You like to live on the edge.',
  Shell: 'Held together with pipes, sed and prayer. Respect.',
  Vue: 'Progressive framework, progressive developer.',
  Svelte: 'Less code, more vibes. The compiler does the heavy lifting.',
  Elixir: 'Let it crash. And it did. Gracefully.',
  Haskell: 'A monad is just a monoid in the category of endofunctors. Obviously.',
  Lua: 'Small language, big main-character energy.',
  Scala: 'Implicits everywhere. Explanations nowhere.',
  R: 'Statistically speaking, you are a data person.',
  'Jupyter Notebook': 'Cells executed out of order: all of them. Results: somehow fine.',
  Zig: 'Too cool for C, too impatient for Rust.',
  Nix: 'Your builds are reproducible. Your explanations of Nix are not.',
  Dockerfile: 'It worked on your machine, so you shipped your machine.',
  'Objective-C': 'Square brackets as a way of life. Respect your elders.',
};

// --- messages --------------------------------------------------------------

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'to', 'of', 'in', 'on', 'for', 'with', 'from', 'by', 'at', 'is', 'it', 'as',
  'be', 'into', 'this', 'that', 'when', 'not', 'no', 'are', 'was', 'via', 'pr', 'merge', 'pull', 'request',
  'branch', 'main', 'master', 'origin', 'into', 'up', 'out', 'use', 'add', 'adds', 'added', 'some', 'more',
  'all', 'so', 'if', 'but', 'its', 'de', 'do', 'da', 'e', 'o', 'para', 'com', 'em', 'no', 'na', 'claude',
  'co', 'authored', 'feat', 'chore', 'refactor', 'docs', 'test', 'tests', 'ci', 'build', 'style', 'perf',
]);

function messageInsights(raw: WrappedRaw): WrappedInsights['messages'] {
  // Merge commits carry branch names ("…from x/fix/y"), not anything the user wrote.
  const msgs = raw.commits.map(c => c.message.trim()).filter(m => m && !/^merge\b/i.test(m));
  if (msgs.length < 5) return null;

  const words = new Map<string, number>();
  for (const m of msgs) {
    for (const w of m.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? []) {
      if (STOPWORDS.has(w)) continue;
      words.set(w, (words.get(w) ?? 0) + 1);
    }
  }
  const topWords = [...words.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([word, count]) => ({ word, count }));

  const count = (re: RegExp) => msgs.filter(m => re.test(m)).length;
  const fixCount = count(/\bfix(e[sd])?\b|\bbug/i);
  const wipCount = count(/\bwip\b/i);
  const typoCount = count(/\btypos?\b/i);
  const updateCount = msgs.filter(m => /^update\b/i.test(m) && m.split(/\s+/).length <= 3).length;
  const shortest = [...msgs].sort((a, b) => a.length - b.length)[0] ?? null;
  const total = msgs.length;

  let headline: { big: string; label: string; comment: string };
  if (fixCount >= 5 && fixCount / total >= 0.15) {
    headline = { big: fmt(fixCount), label: 'commits said “fix”', comment: pick(raw.username + 'fix', [
      'Things were broken a lot. Like, a lot. But you fixed them. Mostly.',
      'You are not a developer. You are a firefighter with a keyboard.',
      'Fix, fix again, fix the fix. The circle of life.',
    ]) };
  } else if (wipCount >= 3) {
    headline = { big: fmt(wipCount), label: 'commits were “WIP”', comment: 'Work In Progress, or Wish It Passed? Either way, it got pushed.' };
  } else if (typoCount >= 3) {
    headline = { big: fmt(typoCount), label: 'commits fixed a typo', comment: 'Your spellchecker is begging for a raise.' };
  } else if (updateCount >= 5) {
    headline = { big: fmt(updateCount), label: 'commits just said “update”', comment: 'The most honest commit message ever written. Update what? Yes.' };
  } else if (topWords[0]) {
    headline = { big: `“${topWords[0].word}”`, label: `your word of the year · ${topWords[0].count} times`, comment: 'If your commit history were a song, this would be the chorus.' };
  } else {
    headline = { big: fmt(total), label: 'commit messages read', comment: 'Clean, varied, professional. Suspiciously professional.' };
  }

  return { count: total, headline, topWords, shortest, fixCount };
}

// --- personas & archetypes -------------------------------------------------

function personaFor(hour: number): Persona {
  if (hour < 5) return { title: 'Vampire Coder', emoji: '🧛', comment: 'Your commits fear sunlight. Your linter has never seen daylight.' };
  if (hour < 9) return { title: 'Early Bird', emoji: '🐓', comment: 'Committing before the coffee is even ready. Who hurt you?' };
  if (hour < 12) return { title: 'Morning Machine', emoji: '☕', comment: 'Peak productivity before lunch. Your standups have never been more prepared.' };
  if (hour < 14) return { title: 'Lunch Break Coder', emoji: '🥪', comment: 'One hand on the sandwich, one on the keyboard. Mind the crumbs.' };
  if (hour < 18) return { title: 'Afternoon Grinder', emoji: '⚙️', comment: 'Post-lunch, post-meeting, peak shipping. The 3 PM push is real.' };
  if (hour < 22) return { title: 'After-Hours Shipper', emoji: '🌆', comment: 'The office closes. Your terminal doesn’t.' };
  return { title: 'Night Owl', emoji: '🦉', comment: 'When the house goes quiet, the commits come out.' };
}

function weekdayComment(day: number, seed: string): string {
  const name = WEEKDAYS[day];
  if (day === 0 || day === 6) {
    return pick(seed, [
      `${name}? Your manager has questions. Your family has more.`,
      `${name} is your power day. Weekends are a social construct anyway.`,
    ]);
  }
  if (day === 1) return 'Monday is your power day. You are the reason the rest of us look bad.';
  if (day === 5) return 'Friday is your big day. Deploying on Fridays? Bold. Very bold.';
  return `${name} is your peak. Mid-week momentum, pure and simple.`;
}

function archetypeFor(i: Omit<WrappedInsights, 'archetype' | 'intro'>): Archetype {
  const t = i.raw.totals;
  const night = i.clock && (i.clock.peakHour >= 22 || i.clock.peakHour < 5);
  const weekend = i.clock ? i.clock.weekendShare >= 35 : false;
  const langs = i.languages?.items.filter(l => l.pct >= 10).length ?? 0;
  const traits: string[] = [];
  if (i.streak.longest.length >= 7) traits.push(`${i.streak.longest.length}-day streak`);
  if (i.clock) traits.push(i.clock.persona.title);
  if (i.languages) traits.push(`${i.languages.top.name} main`);
  if (i.arena.wins > 0) traits.push(`${i.arena.wins} arena ${i.arena.wins === 1 ? 'win' : 'wins'}`);
  if (t.reviews >= 10) traits.push(`${fmt(t.reviews)} reviews`);

  const make = (title: string, emoji: string, tagline: string, colors: [string, string, string]): Archetype =>
    ({ title, emoji, tagline, traits: traits.slice(0, 4), colors });

  if (i.total.value < 40) return make('The Mysterious Lurker', '👻', 'Rarely seen, occasionally committed. A legend whispered about in pull requests.', ['#6e7681', '#bc8cff', '#0d1117']);
  if (i.arena.wins >= 5 && i.arena.winRate >= 0.6) return make('The Arena Gladiator', '🏟️', 'You don’t just write code. You weaponise it. The leaderboard knows your name.', ['#f85149', '#e3b341', '#1a0b0b']);
  if (t.reviews >= 30 && t.reviews >= t.commits * 0.25) return make('The Review Sensei', '🧘', 'You read more code than most people write. “nit:” is basically your signature.', ['#58a6ff', '#bc8cff', '#0b1020']);
  if (t.pullRequests >= 40) return make('The Merge Machine', '🔀', 'Branch, PR, merge, repeat. Your main branch fears and respects you.', ['#bc8cff', '#ff7bd5', '#140b22']);
  if (night) return make('The Midnight Hacker', '🌙', 'Fuelled by darkness and questionable snacks. Your best code ships after 11 PM.', ['#4c3aff', '#00e5ff', '#060818']);
  if (i.streak.longest.length >= 30) return make('The Unstoppable Streaker', '🔥', 'Every. Single. Day. Your contribution graph has no off switch.', ['#ff6b2c', '#ffd23f', '#1a0d05']);
  if (weekend) return make('The Weekend Warrior', '⚔️', 'Monday to Friday is for meetings. Saturday is for shipping.', ['#39d353', '#e3b341', '#07140a']);
  if (t.issues >= 15 && t.issues > t.pullRequests) return make('The Bug Hunter', '🐛', 'You find problems professionally. Every repo is safer with you lurking.', ['#d29922', '#39d353', '#14100a']);
  if (langs >= 4) return make('The Polyglot', '🌍', 'Why master one language when you can be dangerous in all of them?', ['#00e5ff', '#39d353', '#04141a']);
  if (i.total.value >= 2000) return make('The Commit Goblin', '👺', 'You hoard green squares like treasure. Nobody knows when you sleep.', ['#39d353', '#a3ff12', '#051a07']);
  return make('The Steady Shipper', '🚢', 'No drama, just diffs. The quiet backbone every team secretly depends on.', ['#58a6ff', '#39d353', '#07111d']);
}

// --- main ------------------------------------------------------------------

export function buildInsights(raw: WrappedRaw): WrappedInsights {
  const seed = raw.username;
  const t = raw.totals;
  const days = elapsedDays(raw);
  const totalDays = Math.max(1, days.length);
  const value = t.contributions;
  const perDay = value / totalDays;
  const joinedYear = raw.accountCreatedAt ? new Date(raw.accountCreatedAt).getUTCFullYear() : null;

  // Total
  const headline =
    value === 0 ? 'Zero. Zilch. Nada.' :
    value < 50 ? 'Quality over quantity.' :
    value < 200 ? 'Steady and reliable.' :
    value < 500 ? 'Respectable. Very respectable.' :
    value < 1000 ? 'Now we’re talking.' :
    value < 2000 ? 'Absolute unit.' :
    value < 4000 ? 'This is getting ridiculous.' :
    'Are you even human?';
  const comment =
    value === 0 ? 'Your keyboard is in mint condition. Resale value: excellent.' :
    value < 50 ? 'That’s what we’ll tell people, anyway.' :
    value < 200 ? 'Like a cron job that only runs on Tuesdays. But it runs.' :
    value < 500 ? 'Your green squares are doing just fine, thank you.' :
    value < 1000 ? 'Your contribution graph has more green than a salad bar.' :
    value < 2000 ? 'Somewhere, a mechanical keyboard is filing a complaint.' :
    value < 4000 ? 'At this point GitHub should be paying you.' :
    'Blink twice if you are a CI pipeline in disguise.';
  const prev = t.previousYearContributions;
  const vsPrev = prev && prev > 0 ? Math.round(((value - prev) / prev) * 100) : null;
  const prevComment = vsPrev === null ? null
    : vsPrev >= 100 ? `More than double ${raw.year - 1}. Glow-up of the year.`
    : vsPrev >= 10 ? `Up ${vsPrev}% from ${raw.year - 1}. Character development.`
    : vsPrev > -10 ? `Almost exactly ${raw.year - 1} again. Consistency is a personality trait.`
    : `Down ${Math.abs(vsPrev)}% from ${raw.year - 1}. Touched grass? Proud of you.`;

  // Calendar
  const max = days.reduce((m, d) => Math.max(m, d.count), 0);
  const activeDays = days.filter(d => d.count > 0).length;
  const months = Array(12).fill(0) as number[];
  for (const d of days) months[Number(d.date.slice(5, 7)) - 1] += d.count;
  const bestMonthIdx = months.indexOf(Math.max(...months));
  const best = days.reduce<WrappedDay | null>((b, d) => (d.count > (b?.count ?? 0) ? d : b), null);
  const bestDay = best ? {
    date: best.date,
    count: best.count,
    comment: best.count >= 30
      ? pick(seed + 'best', ['Deadline? Hackathon? Caffeine overdose? We’ll never know.', 'What happened that day? Are you okay? Blink twice.', 'Main character day. The keyboard still remembers.'])
      : best.count >= 10
        ? 'A personal best. Somebody was in the zone.'
        : 'Your biggest day. Small but mighty.',
  } : null;

  // Streaks
  const s = streaks(days);
  const L = s.longest.length;
  const streakComment =
    L === 0 ? 'No streaks. You commit like a cat: whenever you feel like it.' :
    L <= 3 ? 'Short, sweet, and immediately followed by a nap.' :
    L <= 13 ? 'Your habit tracker is proud of you.' :
    L <= 59 ? 'Your rubber duck asked for a vacation.' :
    'Please. We are begging you. Go outside.';
  const B = s.longestBreak?.length ?? 0;
  const breakComment = !s.longestBreak || B < 5 ? null
    : B >= 60 ? 'Witness protection? Sabbatical? Lost your SSH key? Welcome back.'
    : B >= 21 ? 'We hope the beach was nice.'
    : 'A well-deserved recharge. Even git needs a break.';

  // Breakdown
  const items = [
    { key: 'commits', label: 'Commits', value: t.commits, color: '#39d353', emoji: '📝' },
    { key: 'prs', label: 'Pull requests', value: t.pullRequests, color: '#bc8cff', emoji: '🔀' },
    { key: 'reviews', label: 'Reviews', value: t.reviews, color: '#58a6ff', emoji: '👀' },
    { key: 'issues', label: 'Issues', value: t.issues, color: '#e3b341', emoji: '🐛' },
  ];
  // PRs and reviews carry more weight than a single commit; weigh them like the battle scoring does.
  const weighted = [t.commits * 5, t.pullRequests * 10, t.reviews * 8, t.issues * 3];
  const loveIdx = weighted.indexOf(Math.max(...weighted));
  const loveLanguage = ['Commits', 'Pull Requests', 'Code Review', 'Issues'][loveIdx];
  const breakdownComment = [
    'You don’t talk about it. You push it.',
    'You don’t just write code — you propose it, with a description and everything.',
    '“nit:” is basically your signature. Teams sleep better because of you.',
    'You find problems. Professionally. Someone has to.',
  ][loveIdx];
  const mergedComment = t.pullRequestsMerged > 0
    ? `${fmt(t.pullRequestsMerged)} PRs merged. That’s ${fmt(t.pullRequestsMerged)} times someone typed “LGTM” because of you.`
    : null;

  // Clock
  const stamps = raw.commits.length >= 20 ? raw.commits.map(c => c.at) : raw.events.map(e => e.at);
  let clock: WrappedInsights['clock'] = null;
  if (stamps.length >= 8) {
    const hours = Array(24).fill(0) as number[];
    const weekdaysByTime = Array(7).fill(0) as number[];
    for (const at of stamps) {
      const d = new Date(at);
      hours[d.getHours()]++;
      weekdaysByTime[d.getDay()]++;
    }
    // Weekday split from the full calendar when we have it, it covers the whole year.
    const weekdays = Array(7).fill(0) as number[];
    if (raw.source === 'graphql') {
      for (const d of days) weekdays[new Date(`${d.date}T00:00:00Z`).getUTCDay()] += d.count;
    } else {
      weekdaysByTime.forEach((v, k) => (weekdays[k] = v));
    }
    // Smooth over neighbours so one odd commit doesn't decide the persona.
    const smooth = hours.map((_, h) => hours[(h + 23) % 24] * 0.5 + hours[h] + hours[(h + 1) % 24] * 0.5);
    const peakHour = smooth.indexOf(Math.max(...smooth));
    const fav = weekdays.indexOf(Math.max(...weekdays));
    const wSum = weekdays.reduce((a, b) => a + b, 0);
    clock = {
      hours, weekdays, peakHour,
      persona: personaFor(peakHour),
      favoriteWeekday: WEEKDAYS[fav],
      weekdayComment: weekdayComment(fav, seed),
      weekendShare: pct(weekdays[0] + weekdays[6], wSum),
      sample: stamps.length,
    };
  }

  // Languages
  const langTotal = raw.languages.reduce((sum, l) => sum + l.weight, 0);
  const languages = langTotal > 0 ? (() => {
    const list = raw.languages.slice(0, 5).map(l => ({ name: l.name, color: l.color ?? '#8b949e', pct: Math.max(1, Math.round((l.weight / langTotal) * 100)) }));
    const top = list[0];
    return {
      items: list,
      top: { ...top, comment: LANGUAGE_JOKES[top.name] || `${top.name} is your main character. Niche? No — curated.` },
    };
  })() : null;

  // Repos
  const repoItems = raw.repos.slice(0, 5);
  const repos = repoItems.length ? {
    items: repoItems,
    comment: repoItems[0].stars >= 100
      ? `${fmt(repoItems[0].stars)} stars, too. The people have spoken.`
      : repoItems.length > 1 && repoItems[0].commits > repoItems[1].commits * 3
        ? 'It’s not favoritism if it’s true love.'
        : 'Your ride-or-die repo. Through merge conflicts and back.',
  } : null;

  // Lines
  // Merge commits repeat the lines of the branch they merge; count the work once.
  const authored = raw.commits.filter(c => !/^merge\b/i.test(c.message));
  const additions = authored.reduce((sum, c) => sum + c.additions, 0);
  const deletions = authored.reduce((sum, c) => sum + c.deletions, 0);
  const lines = additions + deletions > 0 ? {
    additions, deletions,
    comment: deletions > additions
      ? 'You deleted more than you wrote. Marie Kondo would be proud — that code sparked no joy.'
      : additions > 100_000
        ? `That’s roughly ${fmt(additions / 30)} pages of a novel. A thriller, mostly about null pointers.`
        : `That’s about ${fmt(Math.max(1, additions / 30))} printed pages. Your printer is relieved you didn’t.`,
    footnote: additions > 30_000 ? 'We’re not counting package-lock.json against you. (We are.)' : null,
  } : null;

  // Popular PR
  const popularPR = raw.popularPR && raw.popularPR.comments > 0 ? {
    ...raw.popularPR,
    comment: raw.popularPR.comments >= 20
      ? 'Drama? Discourse? Debate club? Either way, everyone had an opinion.'
      : 'The PR that got people talking. Influencer behaviour.',
  } : null;

  const partial = {
    raw,
    year: raw.year,
    limited: raw.source === 'rest',
    user: {
      username: raw.username,
      displayName: (raw.name?.trim().split(/\s+/)[0]) || raw.username,
      avatarUrl: raw.avatarUrl,
      joinedYear,
      yearsOnGitHub: joinedYear ? raw.year - joinedYear : null,
      followers: raw.followers,
    },
    total: { value, perDay, vsPrev, headline, comment, prevComment },
    calendar: {
      days, max, activeDays, totalDays, months,
      bestMonth: max > 0 ? { name: MONTHS[bestMonthIdx], count: months[bestMonthIdx] } : null,
      bestDay,
    },
    streak: { longest: s.longest, current: s.current, longestBreak: s.longestBreak, comment: streakComment, breakComment },
    breakdown: { items, loveLanguage, comment: breakdownComment, mergedComment },
    clock,
    languages,
    repos,
    messages: messageInsights(raw),
    lines,
    popularPR,
    arena: arenaInsights(raw),
  };

  const years = partial.user.yearsOnGitHub;
  const intro = {
    kicker: `${raw.year} Git Wrapped`,
    comment: years === null || years < 1
      ? 'Fresh on GitHub and already getting wrapped. Ambitious.'
      : years >= 10
        ? `${years} years on GitHub. You’ve seen things. Let’s see what you did this year.`
        : `Year ${years + 1} on GitHub. Let’s see what you shipped.`,
  };

  return { ...partial, intro, archetype: archetypeFor(partial) };
}
