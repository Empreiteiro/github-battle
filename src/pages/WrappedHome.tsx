import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { defaultWrappedYear } from '../utils/wrappedData';

const SUGGESTIONS = ['torvalds', 'gaearon', 'sindresorhus', 'yyx990803'];
const USERNAME_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export default function WrappedHome() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const thisYear = defaultWrappedYear();
  const [username, setUsername] = useState(user?.username ?? '');
  const [year, setYear] = useState(thisYear);
  const [error, setError] = useState('');

  const years = useMemo(() => Array.from({ length: 6 }, (_, k) => thisYear - k), [thisYear]);
  const grid = useMemo(
    () => Array.from({ length: 7 * 26 }, (_, k) => {
      const r = Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1;
      return r > 0.82 ? 4 : r > 0.62 ? 3 : r > 0.42 ? 2 : r > 0.25 ? 1 : 0;
    }),
    [],
  );

  const go = (name: string) => {
    const clean = name.trim().replace(/^@/, '');
    if (!USERNAME_RE.test(clean)) {
      setError('That doesn’t look like a GitHub username.');
      return;
    }
    navigate(`/wrapped/${clean}${year !== thisYear ? `?year=${year}` : ''}`);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    go(username);
  };

  return (
    <div className="py-6 md:py-10">
      <div
        className="relative overflow-hidden rounded-3xl border border-white/10 p-6 md:p-12"
        style={{
          background:
            'radial-gradient(120% 90% at 0% 0%, rgba(57,211,83,0.35), transparent 55%),' +
            'radial-gradient(120% 90% at 100% 100%, rgba(188,140,255,0.35), transparent 55%),' +
            'radial-gradient(80% 60% at 90% 10%, rgba(255,60,172,0.25), transparent 60%), #0b0f14',
        }}
      >
        {/* Decorative contribution grid */}
        <div
          className="absolute -right-10 top-6 hidden md:grid gap-[5px] opacity-90 rotate-[-8deg]"
          style={{ gridTemplateRows: 'repeat(7, 14px)', gridAutoFlow: 'column', gridAutoColumns: '14px' }}
          aria-hidden="true"
        >
          {grid.map((lvl, k) => (
            <span
              key={k}
              className="rounded-[3px] animate-slide-up"
              style={{
                background: ['rgba(255,255,255,0.08)', '#196c2e', '#2ea043', '#39d353', '#7ee787'][lvl],
                animationDelay: `${(k % 26) * 25}ms`,
                animationFillMode: 'both',
              }}
            />
          ))}
        </div>

        <div className="relative max-w-xl">
          <p className="pixel-font text-[10px] text-accent-green mb-4">NEW · {thisYear} EDITION</p>
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight leading-[0.9] text-white m-0" style={{ letterSpacing: '-0.05em' }}>
            Your year in <span className="bg-gradient-to-r from-accent-green via-accent-blue to-accent-purple bg-clip-text text-transparent">git</span>, wrapped.
          </h1>
          <p className="text-dark-text/90 text-lg mt-5 mb-8 max-w-md">
            Contributions, streaks, your 3 AM commits, your arena nemesis and a developer
            archetype you didn’t ask for. Animated, soundtracked, and only slightly judgmental.
          </p>

          <form onSubmit={onSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 flex items-center bg-black/40 border border-white/15 rounded-full px-5 focus-within:border-accent-green transition-colors">
              <span className="text-dark-muted mr-1">@</span>
              <input
                value={username}
                onChange={e => { setUsername(e.target.value); setError(''); }}
                placeholder="github-username"
                aria-label="GitHub username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="flex-1 bg-transparent py-3.5 text-white outline-none placeholder:text-dark-muted min-w-0"
              />
              <select
                value={year}
                onChange={e => setYear(Number(e.target.value))}
                aria-label="Year"
                className="bg-transparent text-dark-muted text-sm outline-none cursor-pointer"
              >
                {years.map(y => <option key={y} value={y} className="bg-dark-card">{y}</option>)}
              </select>
            </div>
            <button
              type="submit"
              className="rounded-full bg-white text-black font-bold px-7 py-3.5 hover:scale-[1.03] active:scale-[0.98] transition-transform cursor-pointer"
            >
              Unwrap ▶
            </button>
          </form>
          {error && <p className="text-accent-red text-sm mt-3">{error}</p>}

          <div className="flex flex-wrap items-center gap-2 mt-6 text-sm text-dark-muted">
            <span>Or snoop on:</span>
            {SUGGESTIONS.map(s => (
              <button
                key={s}
                onClick={() => go(s)}
                className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-dark-text hover:bg-white/15 transition-colors cursor-pointer"
              >
                @{s}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-4 mt-6">
        {[
          { icon: '📊', title: 'Real data', text: 'Your full contribution calendar, top repos, languages and commit history from GitHub.' },
          { icon: '⚔️', title: 'Arena stats', text: 'Every GitBattle you fought this year: wins, losses, badges and your nemesis.' },
          { icon: '🎴', title: 'Shareable card', text: 'Save a story-sized card of your year and flex it wherever you like.' },
        ].map(f => (
          <div key={f.title} className="pixel-border bg-dark-card rounded-lg p-5">
            <div className="text-2xl mb-2">{f.icon}</div>
            <h3 className="pixel-font text-[10px] text-accent-yellow mb-2">{f.title.toUpperCase()}</h3>
            <p className="text-sm text-dark-muted m-0">{f.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
