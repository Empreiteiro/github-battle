import { useMemo, type CSSProperties } from 'react';
import type { WrappedInsights } from '../../utils/wrappedInsights';
import { fmt, hourLabel, longDate, shortDate } from '../../utils/wrappedInsights';
import type { SlideContext } from './deck';
import { useCountUp, useTypewriter } from './hooks';

// --- shared bits -------------------------------------------------------------

const d = (ms: number, extra: CSSProperties = {}): CSSProperties => ({ ['--d' as string]: `${ms}ms`, ...extra });

function numSize(text: string): string {
  const n = text.length;
  const size = n <= 2 ? 40 : n <= 3 ? 34 : n <= 4 ? 28 : n <= 5 ? 24 : n <= 6 ? 20 : n <= 7 ? 17 : 14;
  return `${size}cqw`;
}

/** Lift very dark language colours so they still read on a dark background. */
function readable(hex: string): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum < 0.45) {
    const k = (0.45 - lum) * 1.6;
    r = Math.round(r + (255 - r) * k); g = Math.round(g + (255 - g) * k); b = Math.round(b + (255 - b) * k);
  }
  return `rgb(${r},${g},${b})`;
}

function Marquee({ text, top, size, speed = 24, reverse = false, outline = true, opacity = 1 }: {
  text: string; top: string; size: string; speed?: number; reverse?: boolean; outline?: boolean; opacity?: number;
}) {
  const unit = text + String.fromCharCode(160);
  const row = unit.repeat(6);
  return (
    <div className={`wr-marquee ${outline ? 'wr-outline-text' : ''}`} style={{ top, fontSize: size, opacity }} aria-hidden="true">
      <span className={`wr-marquee-track ${reverse ? 'is-reverse' : ''}`} style={{ ['--speed' as string]: `${speed}s` }}>
        {row}{row}
      </span>
    </div>
  );
}

function Confetti({ colors, count = 36, delay = 0 }: { colors: string[]; count?: number; delay?: number }) {
  const pieces = useMemo(() => Array.from({ length: count }, (_, k) => {
    const seed = Math.sin(k * 999.13) * 10000;
    const r = seed - Math.floor(seed);
    const r2 = (Math.sin(k * 311.7) * 10000) % 1;
    return {
      left: `${(k * 37 + r * 30) % 100}%`,
      color: colors[k % colors.length],
      d: delay + Math.round(r * 1600),
      dur: 2.8 + Math.abs(r2) * 2.2,
      dx: `${(r - 0.5) * 30}cqw`,
      rot: `${360 + Math.round(r * 900)}deg`,
    };
  }), [colors, count, delay]);
  return (
    <>
      {pieces.map((p, k) => (
        <span key={k} className="wr-confetti" style={{
          left: p.left, background: p.color,
          ['--d' as string]: `${p.d}ms`, ['--dur' as string]: `${p.dur}s`,
          ['--dx' as string]: p.dx, ['--rot' as string]: p.rot,
        }} />
      ))}
    </>
  );
}

function Count({ value, delay = 0, duration = 1800, decimals = 0 }: { value: number; delay?: number; duration?: number; decimals?: number }) {
  const v = useCountUp(value, duration, delay);
  return <>{decimals ? v.toFixed(decimals) : fmt(v)}</>;
}

const col: CSSProperties = { display: 'flex', flexDirection: 'column' };

// --- slides ---------------------------------------------------------------

export function Intro({ i, started, onStart }: SlideContext) {
  const year = String(i.year);
  return (
    <>
      <Marquee text={`${year} · WRAPPED ·`} top="9cqh" size="22cqw" speed={30} />
      <Marquee text={`git push · git commit · git merge ·`} top="80cqh" size="12cqw" speed={26} reverse />
      <div style={{ ...col, alignItems: 'center', justifyContent: 'center', flex: 1, textAlign: 'center', gap: '4cqw' }}>
        <div className="wr-pop" style={d(100, { position: 'relative', width: '34cqw', height: '34cqw' })}>
          <div className="wr-spin" style={{
            position: 'absolute', inset: '-2cqw', borderRadius: '50%',
            background: 'conic-gradient(from 0deg, #39d353, #58a6ff, #bc8cff, #ff3cac, #e3b341, #39d353)',
          }} />
          <img src={i.user.avatarUrl} alt="" crossOrigin="anonymous" style={{
            position: 'relative', width: '100%', height: '100%', borderRadius: '50%',
            border: '1.4cqw solid #04070a', objectFit: 'cover',
          }} />
        </div>
        <div className="wr-eyebrow wr-in" style={d(450)}>GitBattle presents</div>
        <div className="wr-display" style={{ fontSize: '15cqw', lineHeight: 0.86 }}>
          <div style={{ overflow: 'hidden' }}><div className="wr-mask" style={d(650)}>{i.user.displayName},</div></div>
          <div style={{ overflow: 'hidden' }}><div className="wr-mask" style={d(850)}>this was</div></div>
          <div style={{ overflow: 'hidden' }}>
            <div className="wr-mask wr-gradient-text" style={d(1050, { ['--c1' as string]: '#39d353', ['--c2' as string]: '#58a6ff', fontSize: '26cqw' })}>{year}</div>
          </div>
        </div>
        <p className="wr-comment wr-in" style={d(1500, { maxWidth: '78cqw', margin: 0, opacity: 0.85 })}>{i.intro.comment}</p>
        {!started && (
          <div className="wr-pop" style={d(1900, { ...col, alignItems: 'center', gap: '3cqw', marginTop: '2cqw' })}>
            <button className="wr-play-btn wr-interactive" onClick={onStart} aria-label="Play your Git Wrapped">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L7.5 3.64A1 1 0 0 0 6 4.5z" /></svg>
            </button>
            <span className="wr-tiny">Sound on 🔊 · Tap to skip · Hold to pause</span>
          </div>
        )}
        {i.limited && !started && (
          <span className="wr-tiny wr-in" style={d(2200, { maxWidth: '70cqw' })}>
            Running in lite mode: built from your recent public activity only.
          </span>
        )}
      </div>
    </>
  );
}

export function Total({ i }: SlideContext) {
  const t = i.total;
  const text = fmt(t.value);
  return (
    <>
      <Confetti colors={['#ff3cac', '#bc8cff', '#ffffff', '#784ba0']} count={22} delay={1400} />
      <div style={{ ...col, flex: 1, justifyContent: 'center', gap: '3cqw' }}>
        <p className="wr-kicker wr-in" style={d(100, { margin: 0 })}>Let’s start with the big one.</p>
        <div className="wr-eyebrow wr-in" style={d(500)}>In {i.year} you made</div>
        <div className="wr-display wr-slam wr-gradient-text" style={d(800, {
          fontSize: numSize(text), ['--c1' as string]: '#ffffff', ['--c2' as string]: '#ffb3e6',
          filter: 'drop-shadow(0 1cqw 6cqw rgba(255,60,172,0.45))',
        })}>
          <Count value={t.value} delay={800} duration={2200} />
        </div>
        <div className="wr-title wr-in" style={d(1300)}>contributions</div>
        <div className="wr-in" style={d(2000, { display: 'flex', flexWrap: 'wrap', gap: '2cqw', marginTop: '2cqw' })}>
          <span className="wr-chip">≈ {t.perDay.toFixed(1)} per day</span>
          {t.vsPrev !== null && (
            <span className="wr-chip" style={{ background: t.vsPrev >= 0 ? 'rgba(57,211,83,0.25)' : 'rgba(248,81,73,0.25)' }}>
              {t.vsPrev >= 0 ? '▲' : '▼'} {fmt(Math.abs(t.vsPrev))}% vs {i.year - 1}
            </span>
          )}
          {i.raw.totals.restricted > 0 && <span className="wr-chip">🔒 {fmt(i.raw.totals.restricted)} private</span>}
        </div>
        <div className="wr-in" style={d(2600, { marginTop: '5cqw' })}>
          <div className="wr-title" style={{ fontSize: '6.4cqw' }}>{t.headline}</div>
          <p className="wr-comment" style={{ margin: '1.5cqw 0 0', opacity: 0.85 }}>{t.comment}</p>
        </div>
        {t.prevComment && <p className="wr-small wr-in" style={d(3600, { margin: '2cqw 0 0', opacity: 0.7 })}>{t.prevComment}</p>}
      </div>
    </>
  );
}

const LEVELS = ['rgba(255,255,255,0.07)', '#0e4429', '#006d32', '#26a641', '#39d353'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function Calendar({ i }: SlideContext) {
  const c = i.calendar;
  const months = useMemo(() => {
    const out: { month: number; cells: ({ date: string; count: number; idx: number } | null)[] }[] = [];
    // Index every day of the year, including future ones, so the grid is complete.
    const byDate = new Map(c.days.map(x => [x.date, x.count]));
    let idx = 0;
    for (let m = 0; m < 12; m++) {
      const first = new Date(Date.UTC(i.year, m, 1));
      const daysIn = new Date(Date.UTC(i.year, m + 1, 0)).getUTCDate();
      const cells: ({ date: string; count: number; idx: number } | null)[] = Array(first.getUTCDay()).fill(null);
      for (let dd = 1; dd <= daysIn; dd++) {
        const date = `${i.year}-${String(m + 1).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
        cells.push({ date, count: byDate.get(date) ?? -1, idx: idx++ });
      }
      out.push({ month: m, cells });
    }
    return out;
  }, [c.days, i.year]);

  const level = (n: number) => {
    if (n <= 0 || c.max === 0) return 0;
    const r = n / c.max;
    return r > 0.6 ? 4 : r > 0.3 ? 3 : r > 0.12 ? 2 : 1;
  };

  return (
    <div style={{ ...col, flex: 1, justifyContent: 'center', gap: '3.4cqw' }}>
      <div>
        <p className="wr-kicker wr-in" style={d(100, { margin: 0 })}>Every square tells a story.</p>
        <div className="wr-title wr-in" style={d(400, { marginTop: '1.6cqw' })}>
          <span style={{ color: '#39d353' }}><Count value={c.activeDays} delay={500} /></span> active days
        </div>
        <div className="wr-small wr-in" style={d(600, { opacity: 0.75 })}>
          out of {c.totalDays} so far{c.bestMonth ? ` · ${c.bestMonth.name} was your month` : ''}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '2.4cqw 2.6cqw' }}>
        {months.map(m => (
          <div key={m.month}>
            <div className="wr-tiny wr-in" style={d(700 + m.month * 40, { marginBottom: '0.6cqw', fontWeight: 600 })}>{MONTH_SHORT[m.month]}</div>
            <div style={{ display: 'grid', gridTemplateRows: 'repeat(7, 2.15cqw)', gridAutoFlow: 'column', gridAutoColumns: '2.15cqw', gap: '0.5cqw' }}>
              {m.cells.map((cell, k) => cell === null ? <span key={k} /> : (
                <span
                  key={k}
                  className={`wr-cell ${c.bestDay?.date === cell.date ? 'wr-pulse' : ''}`}
                  style={{
                    background: cell.count < 0 ? 'rgba(255,255,255,0.03)' : c.bestDay?.date === cell.date ? '#fff' : LEVELS[level(cell.count)],
                    ['--d' as string]: `${800 + cell.idx * 4}ms`,
                    ['--pulse' as string]: 'rgba(57,211,83,0.9)',
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {c.bestDay && (
        <div className="wr-glass wr-in" style={d(2600, { padding: '3.4cqw 4cqw' })}>
          <div className="wr-eyebrow" style={{ color: '#39d353', opacity: 1 }}>Your biggest day · the white square</div>
          <div className="wr-title" style={{ fontSize: '5.6cqw', marginTop: '1cqw' }}>
            {longDate(c.bestDay.date)}: {fmt(c.bestDay.count)} contributions
          </div>
          <p className="wr-small" style={{ margin: '1cqw 0 0', opacity: 0.85 }}>{c.bestDay.comment}</p>
        </div>
      )}
    </div>
  );
}

export function Streak({ i }: SlideContext) {
  const s = i.streak;
  const days = i.calendar.days;
  return (
    <>
      <div style={{ ...col, flex: 1, justifyContent: 'center', gap: '3cqw' }}>
        <p className="wr-kicker wr-in" style={d(100, { margin: 0 })}>Consistency check.</p>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '3cqw' }}>
          <div className="wr-display wr-slam" style={d(500, { fontSize: numSize(String(s.longest.length)) })}>
            <Count value={s.longest.length} delay={500} duration={1500} />
          </div>
          <div className="wr-pop wr-float" style={d(1300, { fontSize: '20cqw', lineHeight: 1, marginBottom: '2cqw' })}>🔥</div>
        </div>
        <div className="wr-title wr-in" style={d(900)}>day streak</div>
        <div className="wr-small wr-in wr-mono" style={d(1100, { opacity: 0.75 })}>
          {shortDate(s.longest.start)} → {shortDate(s.longest.end)}
        </div>
        <p className="wr-comment wr-in" style={d(1700, { margin: 0 })}>{s.comment}</p>

        {/* The whole year as a strip, streak lit up, longest break marked. */}
        <div className="wr-in" style={d(2300, { marginTop: '4cqw' })}>
          <div className="wr-bar-x" style={d(2400, { display: 'flex', height: '7cqw', borderRadius: '1.5cqw', overflow: 'hidden', background: 'rgba(0,0,0,0.25)' })}>
            {days.map(day => {
              const inStreak = day.date >= s.longest.start && day.date <= s.longest.end;
              const inBreak = s.longestBreak && day.date >= s.longestBreak.start && day.date <= s.longestBreak.end;
              return (
                <span key={day.date} style={{
                  flex: 1,
                  background: inStreak ? '#ffcc00' : inBreak ? 'repeating-linear-gradient(45deg, rgba(255,255,255,0.08) 0 3px, transparent 3px 6px)' : day.count > 0 ? 'rgba(255,140,60,0.75)' : 'transparent',
                  boxShadow: inStreak ? '0 0 12px #ffcc00' : undefined,
                }} />
              );
            })}
          </div>
          <div className="wr-tiny" style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.2cqw' }}>
            <span>Jan</span><span>Apr</span><span>Jul</span><span>Oct</span><span>Dec</span>
          </div>
        </div>

        {s.longestBreak && s.breakComment && (
          <div className="wr-glass wr-in" style={d(3200, { padding: '4cqw', marginTop: '2cqw' })}>
            <div className="wr-eyebrow">Longest break</div>
            <div className="wr-title" style={{ fontSize: '6cqw', marginTop: '1cqw' }}>
              {s.longestBreak.length} days off <span style={{ opacity: 0.6, fontSize: '4cqw' }}>({shortDate(s.longestBreak.start)} – {shortDate(s.longestBreak.end)})</span>
            </div>
            <p className="wr-small" style={{ margin: '1cqw 0 0', opacity: 0.85 }}>{s.breakComment}</p>
          </div>
        )}
        {s.current > 1 && (
          <div className="wr-in" style={d(3800)}>
            <span className="wr-chip">⚡ Current streak: {s.current} days. Don’t break it now 👀</span>
          </div>
        )}
      </div>
    </>
  );
}

export function Breakdown({ i }: SlideContext) {
  const b = i.breakdown;
  const max = Math.max(1, ...b.items.map(x => Math.sqrt(x.value)));
  return (
    <div style={{ ...col, flex: 1, justifyContent: 'center', gap: '4cqw' }}>
      <p className="wr-kicker wr-in" style={d(100, { margin: 0 })}>How you showed up.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '3cqw', alignItems: 'end', height: '52cqw' }}>
        {b.items.map((x, k) => (
          <div key={x.key} style={{ ...col, alignItems: 'center', justifyContent: 'flex-end', height: '100%', gap: '1.6cqw' }}>
            <div className="wr-display wr-in" style={d(700 + k * 180, { fontSize: '6.4cqw', letterSpacing: '-0.03em' })}>
              <Count value={x.value} delay={700 + k * 180} />
            </div>
            <div className="wr-bar-y" style={d(500 + k * 180, {
              width: '100%',
              height: `${Math.max(4, (Math.sqrt(x.value) / max) * 70)}%`,
              borderRadius: '2.5cqw 2.5cqw 1cqw 1cqw',
              background: `linear-gradient(to top, ${x.color}55, ${x.color})`,
              boxShadow: `0 0 6cqw -1cqw ${x.color}`,
            })} />
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '3cqw', marginTop: '-2cqw' }}>
        {b.items.map((x, k) => (
          <div key={x.key} className="wr-tiny wr-in" style={d(900 + k * 180, { textAlign: 'center', opacity: 0.9, fontWeight: 600 })}>
            <div style={{ fontSize: '5cqw' }}>{x.emoji}</div>{x.label}
          </div>
        ))}
      </div>
      <div style={{ marginTop: '3cqw' }}>
        <div className="wr-eyebrow wr-in" style={d(2200)}>Your love language is</div>
        <div style={{ overflow: 'hidden' }}>
          <div className="wr-display wr-mask wr-gradient-text" style={d(2500, { fontSize: '12cqw', ['--c1' as string]: '#00e5ff', ['--c2' as string]: '#ffffff', paddingBottom: '1cqw' })}>
            {b.loveLanguage}
          </div>
        </div>
        <p className="wr-comment wr-in" style={d(3100, { margin: '1.5cqw 0 0' })}>{b.comment}</p>
        {b.mergedComment && <p className="wr-small wr-in" style={d(3900, { margin: '2.5cqw 0 0', opacity: 0.75 })}>{b.mergedComment}</p>}
      </div>
    </div>
  );
}

export function Clock({ i }: SlideContext) {
  const c = i.clock!;
  const max = Math.max(1, ...c.hours);
  const R0 = 26, R1 = 46;
  return (
    <div style={{ ...col, flex: 1, justifyContent: 'center', gap: '3cqw' }}>
      <p className="wr-kicker wr-in" style={d(100, { margin: 0 })}>When do you actually code?</p>
      <div className="wr-zoom" style={d(300, { position: 'relative', width: '74cqw', height: '74cqw', alignSelf: 'center' })}>
        <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
          <circle cx="50" cy="50" r={R0 - 2} fill="rgba(0,0,0,0.25)" stroke="rgba(255,255,255,0.15)" strokeWidth="0.4" />
          {c.hours.map((v, h) => {
            const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
            const len = (v / max) * (R1 - R0);
            const peak = h === c.peakHour;
            return (
              <line
                key={h}
                x1={50 + Math.cos(a) * R0} y1={50 + Math.sin(a) * R0}
                x2={50 + Math.cos(a) * (R0 + Math.max(0.8, len))} y2={50 + Math.sin(a) * (R0 + Math.max(0.8, len))}
                stroke={peak ? '#fff' : 'rgba(255,255,255,0.55)'}
                strokeWidth={peak ? 3.4 : 2.6}
                strokeLinecap="round"
                className="wr-in"
                style={d(500 + h * 45, { filter: peak ? 'drop-shadow(0 0 2px #fff)' : undefined })}
              />
            );
          })}
          {[0, 6, 12, 18].map(h => {
            const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
            return (
              <text key={h} x={50 + Math.cos(a) * (R1 + 4.5)} y={50 + Math.sin(a) * (R1 + 4.5) + 1.2}
                fill="rgba(255,255,255,0.6)" fontSize="3.2" textAnchor="middle" fontWeight="600">{hourLabel(h)}</text>
            );
          })}
          <g className="wr-hand" style={d(900, { ['--angle' as string]: `${(c.peakHour / 24) * 360}deg`, transformBox: 'view-box', transformOrigin: '50px 50px' })}>
            <line x1="50" y1={50 - 13} x2="50" y2={50 - R0 + 3} stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
            <circle cx="50" cy={50 - R0 + 3} r="1.3" fill="#fff" />
          </g>
        </svg>
        <div className="wr-pop" style={d(2600, { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: '11cqw', pointerEvents: 'none' })}>
          <span>{c.persona.emoji}</span>
        </div>
      </div>
      <div className="wr-eyebrow wr-in" style={d(2400)}>Peak hour · {hourLabel(c.peakHour)}</div>
      <div style={{ overflow: 'hidden' }}>
        <div className="wr-display wr-mask" style={d(2700, { fontSize: '11cqw' })}>{c.persona.title}</div>
      </div>
      <p className="wr-comment wr-in" style={d(3200, { margin: 0 })}>{c.persona.comment}</p>
      <p className="wr-small wr-in" style={d(4400, { margin: '2cqw 0 0', opacity: 0.8 })}>
        {c.weekdayComment} <span style={{ opacity: 0.7 }}>({c.weekendShare}% of your activity landed on weekends.)</span>
      </p>
    </div>
  );
}

export function Languages({ i }: SlideContext) {
  const l = i.languages!;
  const top = l.items[0].pct;
  const topColor = readable(l.top.color);
  const nameSize = l.top.name.length > 12 ? '11cqw' : l.top.name.length > 8 ? '14cqw' : '19cqw';
  return (
    <>
      <Marquee text={`${l.top.name} ·`} top="14cqh" size="30cqw" speed={34} opacity={0.6} />
      <div style={{ ...col, flex: 1, justifyContent: 'center', gap: '3cqw' }}>
        <p className="wr-kicker wr-in" style={d(100, { margin: 0 })}>Your stack, decoded.</p>
        <div className="wr-eyebrow wr-in" style={d(400)}>Top language</div>
        <div className="wr-display wr-zoom" style={d(600, { fontSize: nameSize, color: '#fff', textShadow: `0 0 8cqw ${topColor}, 0 0 2cqw ${topColor}` })}>
          {l.top.name}
        </div>
        <p className="wr-comment wr-in" style={d(1400, { margin: 0 })}>{l.top.comment}</p>
        <div style={{ ...col, gap: '2.6cqw', marginTop: '4cqw' }}>
          {l.items.map((x, k) => (
            <div key={x.name} className="wr-in" style={d(1900 + k * 160)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '3.6cqw', fontWeight: 600, marginBottom: '1cqw' }}>
                <span>{k + 1}. {x.name}</span>
                <span className="wr-mono" style={{ opacity: 0.8 }}>{x.pct}%</span>
              </div>
              <div style={{ height: '2.4cqw', borderRadius: '99px', background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                <div className="wr-bar-x" style={d(2000 + k * 160, {
                  height: '100%', width: `${(x.pct / top) * 100}%`, borderRadius: '99px',
                  background: readable(x.color), boxShadow: `0 0 3cqw ${readable(x.color)}`,
                })} />
              </div>
            </div>
          ))}
        </div>
        {i.limited && <span className="wr-tiny wr-in" style={d(3000)}>Weighted by repos you pushed to this year.</span>}
      </div>
    </>
  );
}

export function Repos({ i }: SlideContext) {
  const r = i.repos!;
  const [first, ...rest] = r.items;
  const [owner, name] = first.name.split('/');
  return (
    <div style={{ ...col, flex: 1, justifyContent: 'center', gap: '3cqw' }}>
      <p className="wr-kicker wr-in" style={d(100, { margin: 0 })}>Where your heart was.</p>
      <div className="wr-glass wr-zoom" style={d(400, { padding: '5cqw', position: 'relative', overflow: 'hidden' })}>
        <div className="wr-display wr-outline-text" style={{ position: 'absolute', right: '-2cqw', top: '-6cqw', fontSize: '42cqw', WebkitTextStroke: '0.3cqw rgba(255,255,255,0.25)' }}>01</div>
        <div className="wr-eyebrow">Your #1 repo</div>
        <div className="wr-small" style={{ marginTop: '3cqw', opacity: 0.7 }}>{owner} /</div>
        <div className="wr-display" style={{ fontSize: name.length > 16 ? '8cqw' : '11cqw', wordBreak: 'break-word', position: 'relative' }}>{name}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2cqw', marginTop: '4cqw', position: 'relative' }}>
          <span className="wr-chip">📝 <Count value={first.commits} delay={900} /> commits</span>
          {first.stars > 0 && <span className="wr-chip">⭐ {fmt(first.stars)}</span>}
          {first.language && <span className="wr-chip"><span style={{ width: '2.4cqw', height: '2.4cqw', borderRadius: '50%', background: readable(first.languageColor ?? '#8b949e') }} />{first.language}</span>}
        </div>
      </div>
      <p className="wr-comment wr-in" style={d(1300, { margin: 0 })}>{r.comment}</p>
      <div style={{ ...col, gap: '2cqw', marginTop: '2cqw' }}>
        {rest.map((x, k) => (
          <div key={x.name} className="wr-right" style={d(1900 + k * 160, { display: 'flex', alignItems: 'center', gap: '3cqw', fontSize: '3.8cqw' })}>
            <span className="wr-mono" style={{ opacity: 0.5, width: '6cqw' }}>0{k + 2}</span>
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>{x.name.split('/')[1]}</span>
            <span className="wr-mono" style={{ opacity: 0.75 }}>{fmt(x.commits)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function pickSamples(i: WrappedInsights): string[] {
  const msgs = [...new Set(i.raw.commits.map(c => c.message.trim()).filter(m => m && !/^merge/i.test(m)))];
  const funny = msgs.filter(m => /\b(fix|wip|typo|oops|again|final|asdf|test|please|why|revert|hotfix|temp)\b/i.test(m));
  const short = [...msgs].sort((a, b) => a.length - b.length);
  const picks: string[] = [];
  for (const m of [...funny, ...short, ...msgs]) {
    if (!picks.includes(m)) picks.push(m);
    if (picks.length === 5) break;
  }
  return picks.map(m => (m.length > 44 ? `${m.slice(0, 43)}…` : m));
}

export function Messages({ i }: SlideContext) {
  const m = i.messages!;
  const cmd = `git log --author=${i.user.username} --format=%s`;
  const typed = useTypewriter(cmd, 32, 700);
  const samples = useMemo(() => pickSamples(i), [i]);
  const typingDone = 700 + cmd.length * 32;
  return (
    <div style={{ ...col, flex: 1, justifyContent: 'center', gap: '4cqw' }}>
      <p className="wr-kicker wr-in" style={d(100, { margin: 0 })}>We read your commit messages. 👀</p>
      <div className="wr-zoom wr-mono" style={d(300, {
        background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(163,255,18,0.3)', borderRadius: '3cqw',
        overflow: 'hidden', boxShadow: '0 0 10cqw -4cqw rgba(163,255,18,0.6)',
      })}>
        <div style={{ display: 'flex', gap: '1.4cqw', padding: '2.4cqw 3cqw', background: 'rgba(255,255,255,0.06)' }}>
          {['#ff5f57', '#febc2e', '#28c840'].map(c => <span key={c} style={{ width: '2.4cqw', height: '2.4cqw', borderRadius: '50%', background: c }} />)}
        </div>
        <div style={{ padding: '3.5cqw', fontSize: '3.2cqw', lineHeight: 1.6, color: '#c8ffb0', minHeight: '46cqw' }}>
          <div className={typed.length < cmd.length ? 'wr-caret' : ''}><span style={{ color: '#a3ff12' }}>$</span> {typed}</div>
          {samples.map((s, k) => (
            <div key={k} className="wr-in" style={d(typingDone + 200 + k * 260, { opacity: 0.9, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' })}>
              <span style={{ color: '#6e7681' }}>›</span> {s}
            </div>
          ))}
          <div className="wr-in" style={d(typingDone + 200 + samples.length * 260, { color: '#6e7681' })}>… and {fmt(Math.max(0, m.count - samples.length))} more</div>
        </div>
      </div>
      <div className="wr-in" style={d(typingDone + 1900)}>
        <div className="wr-display" style={{ fontSize: m.headline.big.length > 8 ? '12cqw' : '20cqw', color: '#a3ff12', textShadow: '0 0 6cqw rgba(163,255,18,0.6)' }}>
          {m.headline.big}
        </div>
        <div className="wr-title" style={{ fontSize: '5.6cqw', marginTop: '1cqw' }}>{m.headline.label}</div>
        <p className="wr-comment" style={{ margin: '1.6cqw 0 0', opacity: 0.85 }}>{m.headline.comment}</p>
      </div>
      {m.topWords.length > 2 && (
        <div className="wr-in" style={d(typingDone + 3000, { display: 'flex', flexWrap: 'wrap', gap: '1.6cqw' })}>
          {m.topWords.map(w => <span key={w.word} className="wr-chip wr-mono" style={{ fontSize: '2.8cqw' }}>{w.word} ×{w.count}</span>)}
        </div>
      )}
    </div>
  );
}

export function Lines({ i }: SlideContext) {
  const l = i.lines!;
  const net = l.additions - l.deletions;
  return (
    <>
      <Marquee text="+ + + − + + − + + + −" top="6cqh" size="18cqw" speed={18} opacity={0.35} />
      <Marquee text="− − + − − + − − −" top="84cqh" size="18cqw" speed={22} reverse opacity={0.35} />
      <div style={{ ...col, flex: 1, justifyContent: 'center', gap: '3cqw' }}>
        <p className="wr-kicker wr-in" style={d(100, { margin: 0 })}>Lines of code, the honest version.</p>
        <div className="wr-left wr-display wr-mono" style={d(500, { fontSize: numSize(`+${fmt(l.additions)}`), color: '#3fb950', textShadow: '0 0 6cqw rgba(63,185,80,0.7)' })}>
          +<Count value={l.additions} delay={500} />
        </div>
        <div className="wr-small wr-in" style={d(800, { opacity: 0.75 })}>lines added</div>
        <div className="wr-right wr-display wr-mono" style={d(1300, { fontSize: numSize(`-${fmt(l.deletions)}`), color: '#ff6b62', textShadow: '0 0 6cqw rgba(248,81,73,0.7)', marginTop: '3cqw' })}>
          −<Count value={l.deletions} delay={1300} />
        </div>
        <div className="wr-small wr-in" style={d(1600, { opacity: 0.75 })}>lines deleted</div>
        <div className="wr-in" style={d(2600, { marginTop: '4cqw' })}>
          <span className="wr-chip wr-mono">net {net >= 0 ? '+' : '−'}{fmt(Math.abs(net))}</span>
        </div>
        <p className="wr-comment wr-in" style={d(3000, { margin: '2cqw 0 0' })}>{l.comment}</p>
        {l.footnote && <p className="wr-tiny wr-in" style={d(4200, { margin: 0 })}>{l.footnote}</p>}
        <p className="wr-tiny wr-in" style={d(4400, { margin: 0 })}>From your commits in your top public repos.</p>
      </div>
    </>
  );
}

export function PopularPR({ i }: SlideContext) {
  const p = i.popularPR!;
  const bubbles = Math.min(9, Math.max(3, Math.round(Math.log2(p.comments + 1) * 2)));
  return (
    <div style={{ ...col, flex: 1, justifyContent: 'center', gap: '4cqw', position: 'relative' }}>
      <p className="wr-kicker wr-in" style={d(100, { margin: 0 })}>The PR everyone had opinions about.</p>
      <div className="wr-glass wr-swing" style={d(400, { padding: '5cqw', position: 'relative' })}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '2cqw', color: '#a371f7' }}>
          <svg viewBox="0 0 16 16" width="20" height="20" fill="currentColor" style={{ width: '5cqw', height: '5cqw' }}><path d="M5 3.254V3.25v.005a.75.75 0 1 1 0-.005v.004zm.45 1.9a2.25 2.25 0 1 0-1.95.218v5.256a2.25 2.25 0 1 0 1.5 0V7.123A5.735 5.735 0 0 0 9.25 9h1.378a2.251 2.251 0 1 0 0-1.5H9.25a4.25 4.25 0 0 1-3.8-2.346zM12.75 9a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5zm-8.5 4.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5z" /></svg>
          <span className="wr-small" style={{ fontWeight: 600 }}>{p.repo}</span>
        </div>
        <div className="wr-title" style={{ marginTop: '3cqw', fontSize: p.title.length > 60 ? '5.4cqw' : '7cqw' }}>“{p.title}”</div>
        <div className="wr-display wr-slam" style={d(1300, { fontSize: '18cqw', marginTop: '4cqw' })}>
          <Count value={p.comments} delay={1300} /> <span style={{ fontSize: '6cqw', letterSpacing: '-0.02em' }}>comments</span>
        </div>
        {Array.from({ length: bubbles }, (_, k) => (
          <span key={k} className="wr-pop" style={d(1600 + k * 180, {
            position: 'absolute', fontSize: `${6 + (k % 3) * 2}cqw`,
            right: `${-3 + ((k * 17) % 42)}cqw`, top: `${-9 + ((k * 7) % 5)}cqw`,
          })}>
            <span className="wr-float" style={{ display: 'inline-block', animationDelay: `${k * 0.4}s` }}>💬</span>
          </span>
        ))}
      </div>
      <p className="wr-comment wr-in" style={d(2600, { margin: 0 })}>{p.comment}</p>
    </div>
  );
}

export function Arena({ i }: SlideContext) {
  const a = i.arena;
  const none = a.battles === 0;
  return (
    <>
      <Marquee text="⚔ GITBATTLE ⚔ ARENA" top="88cqh" size="10cqw" speed={20} outline={false} opacity={0.08} />
      <div style={{ ...col, flex: 1, justifyContent: 'center', gap: '3.4cqw' }}>
        <div className="wr-pixel wr-in" style={d(100, { fontSize: '3cqw', color: '#e3b341', lineHeight: 1.6 })}>⚔️ GITBATTLE ARENA</div>
        <p className="wr-kicker wr-in" style={d(300, { margin: 0 })}>Now, the real question: can you fight?</p>
        {none ? (
          <>
            <div className="wr-display wr-slam" style={d(700, { fontSize: '40cqw' })}>0</div>
            <div className="wr-title wr-in" style={d(1200)}>battles fought</div>
            <p className="wr-comment wr-in" style={d(1700, { margin: 0 })}>{a.comment}</p>
            <div className="wr-in" style={d(2400, { marginTop: '4cqw' })}>
              <a className="wr-btn wr-interactive" href="/create">⚔️ Challenge someone</a>
            </div>
          </>
        ) : (
          <>
            <div className="wr-display wr-slam" style={d(700, { fontSize: '13cqw' })}>{a.headline}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2.6cqw', marginTop: '2cqw' }}>
              {[
                { label: 'Battles', value: a.battles },
                { label: 'Win rate', value: Math.round(a.winRate * 100), suffix: '%' },
                { label: 'Best score', value: a.highestScore },
                { label: 'Rivals faced', value: a.opponents },
              ].map((s, k) => (
                <div key={s.label} className="wr-glass wr-pop" style={d(1200 + k * 150, { padding: '3.4cqw' })}>
                  <div className="wr-display" style={{ fontSize: '9cqw' }}><Count value={s.value} delay={1200 + k * 150} />{s.suffix}</div>
                  <div className="wr-tiny" style={{ marginTop: '0.6cqw', fontWeight: 600 }}>{s.label}</div>
                </div>
              ))}
            </div>
            {(a.nemesis || a.victim) && (
              <div style={{ display: 'grid', gridTemplateColumns: a.nemesis && a.victim ? '1fr 1fr' : '1fr', gap: '2.6cqw' }}>
                {a.nemesis && (
                  <div className="wr-glass wr-left" style={d(2200, { padding: '3.4cqw', display: 'flex', alignItems: 'center', gap: '2.4cqw', borderColor: 'rgba(248,81,73,0.5)' })}>
                    <img src={a.nemesis.avatarUrl} alt="" style={{ width: '10cqw', height: '10cqw', borderRadius: '50%' }} />
                    <div style={{ minWidth: 0 }}>
                      <div className="wr-eyebrow" style={{ color: '#ff7b72', opacity: 1, fontSize: '2.4cqw' }}>Nemesis</div>
                      <div style={{ fontWeight: 700, fontSize: '3.6cqw', overflow: 'hidden', textOverflow: 'ellipsis' }}>@{a.nemesis.username}</div>
                      <div className="wr-tiny">beat you {a.nemesis.count}×</div>
                    </div>
                  </div>
                )}
                {a.victim && (
                  <div className="wr-glass wr-right" style={d(2400, { padding: '3.4cqw', display: 'flex', alignItems: 'center', gap: '2.4cqw', borderColor: 'rgba(227,179,65,0.5)' })}>
                    <img src={a.victim.avatarUrl} alt="" style={{ width: '10cqw', height: '10cqw', borderRadius: '50%' }} />
                    <div style={{ minWidth: 0 }}>
                      <div className="wr-eyebrow" style={{ color: '#e3b341', opacity: 1, fontSize: '2.4cqw' }}>Favourite victim</div>
                      <div style={{ fontWeight: 700, fontSize: '3.6cqw', overflow: 'hidden', textOverflow: 'ellipsis' }}>@{a.victim.username}</div>
                      <div className="wr-tiny">you beat them {a.victim.count}×</div>
                    </div>
                  </div>
                )}
              </div>
            )}
            {a.badges.length > 0 && (
              <div className="wr-in" style={d(2900)}>
                <div className="wr-eyebrow" style={{ marginBottom: '1.6cqw' }}>Badges unlocked in {i.year}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2cqw' }}>
                  {a.badges.map((b, k) => (
                    <span key={b.id} className="wr-chip wr-pop" style={d(3000 + k * 140)} title={b.description}>{b.icon} {b.name}</span>
                  ))}
                </div>
              </div>
            )}
            <p className="wr-comment wr-in" style={d(3400, { margin: '1cqw 0 0' })}>{a.comment}</p>
          </>
        )}
      </div>
    </>
  );
}

export function Archetype({ i }: SlideContext) {
  const a = i.archetype;
  const [c1, c2] = a.colors;
  return (
    <>
      <Confetti colors={[c1, c2, '#ffffff', '#e3b341']} count={44} delay={2700} />
      <div style={{ ...col, flex: 1, justifyContent: 'center', alignItems: 'center', gap: '4cqw', textAlign: 'center' }}>
        <p className="wr-kicker wr-in" style={d(100, { margin: 0 })}>We crunched it all. You are…</p>
        <div className="wr-flip wr-zoom" style={d(400, { width: '74cqw', height: '100cqw' })}>
          <div className="wr-flip-inner" style={{ width: '100%', height: '100%', ['--d' as string]: '1500ms' }}>
            <div className="wr-flip-face" style={{ background: `linear-gradient(145deg, ${c1}, ${c2})`, display: 'grid', placeItems: 'center', boxShadow: `0 4cqw 14cqw -4cqw ${c1}` }}>
              <div className="wr-holo" />
              <div className="wr-display" style={{ fontSize: '40cqw', color: 'rgba(255,255,255,0.9)' }}>?</div>
            </div>
            <div className="wr-flip-face wr-flip-back" style={{
              background: `radial-gradient(120% 80% at 30% 0%, ${c1}cc, transparent 60%), radial-gradient(120% 80% at 80% 100%, ${c2}cc, transparent 60%), #0b0b12`,
              border: '1px solid rgba(255,255,255,0.3)', boxShadow: `0 4cqw 14cqw -4cqw ${c1}`,
              ...col, alignItems: 'center', justifyContent: 'center', padding: '6cqw', gap: '3cqw',
            }}>
              <div className="wr-holo" />
              <div style={{ fontSize: '24cqw', lineHeight: 1 }}>{a.emoji}</div>
              <div className="wr-display" style={{ fontSize: '9.4cqw', lineHeight: 0.95 }}>{a.title}</div>
              <p className="wr-small" style={{ margin: 0, opacity: 0.92 }}>{a.tagline}</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '1.4cqw', marginTop: '1cqw' }}>
                {a.traits.map(t => <span key={t} className="wr-chip" style={{ fontSize: '2.6cqw', padding: '1.2cqw 2.4cqw' }}>{t}</span>)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export function Summary({ i, onReplay, onDownload, onShare, shareLabel, downloading }: SlideContext) {
  const a = i.archetype;
  const stats: { label: string; value: string }[] = [
    { label: 'Contributions', value: fmt(i.total.value) },
    { label: 'Longest streak', value: `${i.streak.longest.length} days` },
    { label: 'Top language', value: i.languages?.top.name ?? '—' },
    { label: 'Peak hour', value: i.clock ? hourLabel(i.clock.peakHour) : '—' },
    { label: 'Top repo', value: i.repos?.items[0].name.split('/')[1] ?? '—' },
    { label: 'Arena', value: i.arena.battles ? `${i.arena.wins}W · ${i.arena.losses}L` : 'Not yet ⚔️' },
  ];
  return (
    <div style={{ ...col, flex: 1, justifyContent: 'center', gap: '3.4cqw', marginTop: '-6cqw' }}>
      <div className="wr-glass wr-zoom" style={d(100, { padding: '5cqw', position: 'relative', overflow: 'hidden' })}>
        <div className="wr-holo" style={{ opacity: 0.4 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: '3cqw', position: 'relative' }}>
          <img src={i.user.avatarUrl} alt="" style={{ width: '15cqw', height: '15cqw', borderRadius: '50%', border: `0.8cqw solid ${a.colors[0]}` }} />
          <div style={{ minWidth: 0 }}>
            <div className="wr-eyebrow">{i.year} Git Wrapped</div>
            <div className="wr-display" style={{ fontSize: '7.4cqw', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>@{i.user.username}</div>
          </div>
        </div>
        <div style={{ marginTop: '4cqw', position: 'relative' }}>
          <div className="wr-tiny" style={{ fontWeight: 600 }}>ARCHETYPE</div>
          <div className="wr-title" style={{ fontSize: '6.8cqw' }}>{a.emoji} {a.title}</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3.6cqw 3cqw', marginTop: '4.5cqw', position: 'relative' }}>
          {stats.map((s, k) => (
            <div key={s.label} className="wr-in" style={d(500 + k * 110)}>
              <div className="wr-tiny" style={{ fontWeight: 600 }}>{s.label}</div>
              <div style={{ fontSize: '5.4cqw', fontWeight: 700, letterSpacing: '-0.02em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.value}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="wr-in" style={d(1300, { display: 'flex', flexWrap: 'wrap', gap: '2.4cqw', justifyContent: 'center' })}>
        <button className="wr-btn wr-interactive" onClick={onDownload} disabled={downloading}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0-5-5m5 5 5-5M4 21h16" /></svg>
          {downloading ? 'Rendering…' : 'Save card'}
        </button>
        <button className="wr-btn is-ghost wr-interactive" onClick={onShare}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13" /></svg>
          {shareLabel}
        </button>
      </div>
      <div className="wr-in" style={d(1500, { display: 'flex', gap: '4cqw', justifyContent: 'center' })}>
        <button className="wr-btn is-ghost wr-interactive" onClick={onReplay} style={{ fontSize: '3.2cqw', padding: '2.4cqw 4.4cqw' }}>↺ Replay</button>
        <a className="wr-btn is-ghost wr-interactive" href="/wrapped" style={{ fontSize: '3.2cqw', padding: '2.4cqw 4.4cqw' }}>Wrap a friend →</a>
      </div>
    </div>
  );
}

