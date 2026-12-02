import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import '../components/wrapped/wrapped.css';
import WrappedBackground, { type Palette } from '../components/wrapped/WrappedBackground';
import { buildSlides, type SlideContext } from '../components/wrapped/deck';
import { createSoundtrack, type Soundtrack } from '../components/wrapped/wrappedAudio';
import { renderShareCard } from '../components/wrapped/shareCard';
import { buildInsights, type WrappedInsights } from '../utils/wrappedInsights';
import { defaultWrappedYear, fetchWrapped, WrappedNotFoundError } from '../utils/wrappedData';

const FONT_HREF = 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Space+Grotesk:wght@400;500;600;700&display=swap';
const LOADING_PALETTE: Palette = ['#39d353', '#1f6feb', '#04070a'];
const ERROR_PALETTE: Palette = ['#f85149', '#6e40c9', '#0d0507'];
const MUTE_KEY = 'git-wrapped-muted';

function useWrappedFonts() {
  useEffect(() => {
    if (document.querySelector(`link[href="${FONT_HREF}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONT_HREF;
    document.head.appendChild(link);
  }, []);
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string; notFound: boolean }
  | { status: 'ready'; insights: WrappedInsights };

/** Route element: remount per user/year so state never leaks between Wrappeds. */
export default function WrappedStoryRoute() {
  const { username = '' } = useParams();
  const [search] = useSearchParams();
  const yearParam = Number(search.get('year'));
  const year = Number.isInteger(yearParam) && yearParam > 2007 ? yearParam : defaultWrappedYear();
  return <WrappedStory key={`${username}:${year}`} username={username} year={year} />;
}

const LOADING_LINES = [
  'Counting your green squares…',
  'Reading your commit messages (sorry)…',
  'Judging your 3 AM pushes…',
  'Counting how many times you typed “fix”…',
  'Asking your rubber duck for a quote…',
  'Checking the arena records…',
  'Polishing the confetti…',
];

function WrappedStory({ username, year }: { username: string; year: number }) {
  useWrappedFonts();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [line, setLine] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchWrapped(username, year)
      .then(raw => { if (!cancelled) setState({ status: 'ready', insights: buildInsights(raw) }); })
      .catch((err: unknown) => {
        if (cancelled) return;
        setState({
          status: 'error',
          message: err instanceof Error ? err.message : 'Something went wrong',
          notFound: err instanceof WrappedNotFoundError,
        });
      });
    return () => { cancelled = true; };
  }, [username, year]);

  useEffect(() => {
    if (state.status !== 'loading') return;
    const t = window.setInterval(() => setLine(l => (l + 1) % LOADING_LINES.length), 1500);
    return () => clearInterval(t);
  }, [state.status]);

  useEffect(() => {
    const prev = document.title;
    document.title = `@${username} · ${year} Git Wrapped`;
    return () => { document.title = prev; };
  }, [username, year]);

  if (state.status === 'ready') return <Player insights={state.insights} />;

  return (
    <div className="wr-root">
      <WrappedBackground palette={state.status === 'error' ? ERROR_PALETTE : LOADING_PALETTE} />
      <div className="wr-grain" />
      <div style={{ position: 'relative', textAlign: 'center', padding: 24, maxWidth: 460 }}>
        {state.status === 'loading' ? (
          <>
            <div className="wr-loader-grid" style={{ margin: '0 auto 28px', width: 'max-content' }}>
              {Array.from({ length: 28 }, (_, k) => <span key={k} style={{ ['--d' as string]: `${(k % 7) * 90 + Math.floor(k / 7) * 140}ms` }} />)}
            </div>
            <div style={{ fontSize: 13, letterSpacing: '0.24em', textTransform: 'uppercase', opacity: 0.6 }}>Unwrapping @{username}</div>
            <div key={line} className="animate-slide-up" style={{ fontSize: 22, fontWeight: 600, marginTop: 10 }}>{LOADING_LINES[line]}</div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 64 }}>{state.notFound ? '🕵️' : '💥'}</div>
            <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-0.03em', marginTop: 12 }}>
              {state.notFound ? 'Who dis?' : 'That didn’t compile.'}
            </div>
            <p style={{ opacity: 0.8, fontSize: 17 }}>{state.message}</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 24, flexWrap: 'wrap' }}>
              <Link to="/wrapped" className="wr-btn" style={{ fontSize: 16, padding: '12px 22px' }}>Try another username</Link>
              {!state.notFound && (
                <button className="wr-btn is-ghost" style={{ fontSize: 16, padding: '12px 22px' }} onClick={() => window.location.reload()}>Retry</button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

interface Mounted {
  index: number;
  key: number;
  exiting: boolean;
}

function Player({ insights }: { insights: WrappedInsights }) {
  const navigate = useNavigate();
  const slides = useMemo(() => buildSlides(insights), [insights]);
  const [index, setIndex] = useState(0);
  const [mounted, setMounted] = useState<Mounted[]>([{ index: 0, key: 0, exiting: false }]);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTE_KEY) === '1');
  const [wipe, setWipe] = useState<{ key: number; color: string; x: number; y: number } | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [shareLabel, setShareLabel] = useState('Share');
  const keyRef = useRef(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<Soundtrack | null>(null);
  const holdTimer = useRef(0);
  const holdingRef = useRef(false);

  const slide = slides[index];

  const audio = useCallback(() => {
    if (!audioRef.current) audioRef.current = createSoundtrack();
    return audioRef.current;
  }, []);

  useEffect(() => () => audioRef.current?.dispose(), []);

  useEffect(() => {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    audioRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    audioRef.current?.setIntensity(Math.min(1, (slide.energy ?? 1) / 1.6));
  }, [slide]);

  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const goTo = useCallback((next: number, origin?: { x: number; y: number }) => {
    if (next < 0 || next >= slides.length || next === index) return;
    const key = ++keyRef.current;
    setMounted(m => [
      ...m.filter(s => !s.exiting).map(s => ({ ...s, exiting: true })),
      { index: next, key, exiting: false },
    ]);
    window.setTimeout(() => setMounted(m => m.filter(s => !s.exiting || s.key > key)), 700);
    setIndex(next);
    setWipe({ key, color: slides[next].palette[0], x: origin?.x ?? (next > index ? 85 : 15), y: origin?.y ?? 50 });
    audioRef.current?.whoosh();
  }, [index, slides]);

  const next = useCallback((origin?: { x: number; y: number }) => goTo(index + 1, origin), [goTo, index]);
  const prev = useCallback((origin?: { x: number; y: number }) => goTo(index - 1, origin), [goTo, index]);

  const start = useCallback(() => {
    if (started) return;
    setStarted(true);
    const a = audio();
    a.setMuted(muted);
    a.start();
  }, [audio, muted, started]);

  const togglePause = useCallback(() => {
    setPaused(p => {
      const nextPaused = !p;
      if (audioRef.current) {
        if (nextPaused) audioRef.current.stop();
        else if (started) audioRef.current.start();
      }
      return nextPaused;
    });
  }, [started]);

  const replay = useCallback(() => {
    const key = ++keyRef.current;
    setMounted([{ index: 1, key, exiting: false }]);
    setIndex(1);
    setPaused(false);
    setWipe({ key, color: slides[1].palette[0], x: 50, y: 50 });
  }, [slides]);

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight') { if (!started) start(); else next(); }
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === ' ') { e.preventDefault(); if (!started) start(); else togglePause(); }
      else if (e.key.toLowerCase() === 'm') setMuted(m => !m);
      else if (e.key === 'Escape') navigate('/wrapped');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, start, togglePause, navigate, started]);

  // Tap left/right, hold to pause.
  const isControl = (target: EventTarget | null) =>
    target instanceof Element && Boolean(target.closest('button, a, .wr-interactive'));

  const onPointerDown = (e: ReactPointerEvent) => {
    if (isControl(e.target) || !started) return;
    holdTimer.current = window.setTimeout(() => {
      holdingRef.current = true;
      setHolding(true);
    }, 220);
  };

  const onPointerUp = (e: ReactPointerEvent) => {
    clearTimeout(holdTimer.current);
    if (holdingRef.current) {
      holdingRef.current = false;
      setHolding(false);
      return;
    }
    if (isControl(e.target)) return;
    if (!started) { start(); return; }
    const rect = stageRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const origin = { x: (x / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 };
    if (x < rect.width * 0.3) prev(origin);
    else next(origin);
  };

  const onPointerCancel = () => {
    clearTimeout(holdTimer.current);
    if (holdingRef.current) {
      holdingRef.current = false;
      setHolding(false);
    }
  };

  const download = useCallback(async () => {
    setDownloading(true);
    try {
      const blob = await renderShareCard(insights);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `git-wrapped-${insights.year}-${insights.user.username}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } finally {
      setDownloading(false);
    }
  }, [insights]);

  const share = useCallback(async () => {
    const url = `${window.location.origin}/wrapped/${insights.user.username}?year=${insights.year}`;
    const text = `My ${insights.year} Git Wrapped: ${insights.archetype.emoji} ${insights.archetype.title}. What’s yours?`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${insights.year} Git Wrapped`, text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setShareLabel('Link copied!');
    } catch {
      setShareLabel('Copy failed');
    }
    window.setTimeout(() => setShareLabel('Share'), 2200);
  }, [insights]);

  const running = started && !paused && !holding && !hidden;
  const ctx: SlideContext = {
    i: insights, started, onStart: start, onReplay: replay,
    onDownload: download, onShare: share, shareLabel, downloading,
  };

  return (
    <div className="wr-root">
      <WrappedBackground palette={slide.palette} energy={slide.energy} />
      <div className="wr-grain" />

      <button className="wr-icon-btn wr-side-nav" onClick={() => prev()} aria-label="Previous"
        style={{ position: 'absolute', left: 'calc(50% - min(calc(100dvh - 40px), 920px) * 9 / 32 - 70px)', top: '50%', width: 48, height: 48, opacity: index > 0 ? 1 : 0.3 }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <button className="wr-icon-btn wr-side-nav" onClick={() => (started ? next() : start())} aria-label="Next"
        style={{ position: 'absolute', right: 'calc(50% - min(calc(100dvh - 40px), 920px) * 9 / 32 - 70px)', top: '50%', width: 48, height: 48, opacity: index < slides.length - 1 ? 1 : 0.3 }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
      </button>

      <div
        ref={stageRef}
        className="wr-stage"
        style={{ ['--wr-glow' as string]: `${slide.palette[0]}88` }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerCancel}
        onContextMenu={e => e.preventDefault()}
      >
        <div className="wr-chrome">
          <div className="wr-progress">
            {slides.map((s, k) => (
              <div key={s.id} className="wr-progress-seg">
                {k < index && <div className="wr-progress-fill is-done" />}
                {k === index && (s.duration === null
                  ? <div className="wr-progress-fill is-done" />
                  : (
                    <div
                      key={mounted[mounted.length - 1].key}
                      className="wr-progress-fill is-active"
                      style={{ ['--dur' as string]: `${s.duration}ms`, animationPlayState: running ? 'running' : 'paused' }}
                      onAnimationEnd={() => next()}
                    />
                  ))}
              </div>
            ))}
          </div>
          <div className="wr-topbar">
            <img src={insights.user.avatarUrl} alt="" />
            <div className="wr-topbar-title">
              <b>Git Wrapped {insights.year}</b>
              <span>@{insights.user.username}</span>
            </div>
            {started && (
              <button className="wr-icon-btn" onClick={togglePause} aria-label={paused ? 'Play' : 'Pause'}>
                {paused
                  ? <svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12-7.5z" /></svg>
                  : <svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1" /><rect x="14" y="4.5" width="4" height="15" rx="1" /></svg>}
              </button>
            )}
            <button className="wr-icon-btn" onClick={() => setMuted(m => !m)} aria-label={muted ? 'Unmute' : 'Mute'}>
              {muted
                ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" /></svg>
                : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /></svg>}
            </button>
            <Link to="/wrapped" className="wr-icon-btn" aria-label="Close">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </Link>
          </div>
        </div>

        {mounted.map(m => (
          <div
            key={m.key}
            className={`wr-slide is-active ${m.exiting ? 'is-exit' : ''}`}
            aria-hidden={m.exiting}
            style={{ textShadow: '0 0.4cqw 4cqw rgba(0,0,0,0.25)' }}
          >
            {slides[m.index].render(ctx)}
          </div>
        ))}

        {wipe && (
          <div
            key={wipe.key}
            className="wr-wipe"
            style={{ background: wipe.color, ['--x' as string]: `${wipe.x}%`, ['--y' as string]: `${wipe.y}%` }}
            onAnimationEnd={() => setWipe(w => (w?.key === wipe.key ? null : w))}
          />
        )}

        {started && index === 1 && !paused && !holding && <div className="wr-tap-hint">Tap to continue →</div>}
        {(paused || holding) && started && slide.duration !== null && (
          <div className="wr-tap-hint" style={{ animation: 'none', opacity: 0.85 }}>❚❚ Paused</div>
        )}
      </div>
    </div>
  );
}
