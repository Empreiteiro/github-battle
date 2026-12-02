import type { ReactNode } from 'react';
import type { WrappedInsights } from '../../utils/wrappedInsights';
import type { Palette } from './WrappedBackground';
import { Arena, Archetype, Breakdown, Calendar, Clock, Intro, Languages, Lines, Messages, PopularPR, Repos, Streak, Summary, Total } from './slides';

export interface SlideContext {
  i: WrappedInsights;
  started: boolean;
  onStart: () => void;
  onReplay: () => void;
  onDownload: () => void;
  onShare: () => void;
  shareLabel: string;
  downloading: boolean;
}

export interface SlideDef {
  id: string;
  palette: Palette;
  /** ms; null = stays until the viewer moves on. */
  duration: number | null;
  energy?: number;
  render: (ctx: SlideContext) => ReactNode;
}

// --- deck ---------------------------------------------------------------------

export function buildSlides(i: WrappedInsights): SlideDef[] {
  const slides: SlideDef[] = [
    { id: 'intro', palette: ['#39d353', '#1f6feb', '#04070a'], duration: 6500, render: ctx => <Intro {...ctx} /> },
    { id: 'total', palette: ['#ff3cac', '#784ba0', '#12041a'], duration: 8000, energy: 1.4, render: ctx => <Total {...ctx} /> },
  ];
  if (i.calendar.max > 0) slides.push({ id: 'calendar', palette: ['#1f8a3c', '#0b4d2a', '#020d06'], duration: 9000, render: ctx => <Calendar {...ctx} /> });
  if (i.streak.longest.length > 0) slides.push({ id: 'streak', palette: ['#ff6b2c', '#ff2d55', '#1a0802'], duration: 9000, energy: 1.3, render: ctx => <Streak {...ctx} /> });
  if (i.total.value > 0) slides.push({ id: 'breakdown', palette: ['#00b8d9', '#3b5bff', '#020b1a'], duration: 8500, render: ctx => <Breakdown {...ctx} /> });
  if (i.clock) {
    const night = i.clock.peakHour >= 20 || i.clock.peakHour < 6;
    slides.push({
      id: 'clock',
      palette: night ? ['#4c3aff', '#ff2e97', '#05031a'] : ['#ff9500', '#ff3b6b', '#1a0b02'],
      duration: 10000,
      render: ctx => <Clock {...ctx} />,
    });
  }
  if (i.languages) {
    const c = i.languages.top.color;
    slides.push({ id: 'languages', palette: [c, '#7c3aed', '#07060d'], duration: 8500, render: ctx => <Languages {...ctx} /> });
  }
  if (i.repos) slides.push({ id: 'repos', palette: ['#c026d3', '#ff7a00', '#14031a'], duration: 8500, render: ctx => <Repos {...ctx} /> });
  if (i.messages) slides.push({ id: 'messages', palette: ['#3d8c00', '#007a4d', '#020702'], duration: 11000, render: ctx => <Messages {...ctx} /> });
  if (i.lines) slides.push({ id: 'lines', palette: ['#1f7a33', '#b3261e', '#060606'], duration: 8000, energy: 1.2, render: ctx => <Lines {...ctx} /> });
  if (i.popularPR) slides.push({ id: 'pr', palette: ['#8957e5', '#1f6feb', '#0b0716'], duration: 7500, render: ctx => <PopularPR {...ctx} /> });
  slides.push({ id: 'arena', palette: ['#da3633', '#bb8009', '#160404'], duration: i.arena.battles ? 10000 : 7500, energy: 1.5, render: ctx => <Arena {...ctx} /> });
  slides.push({ id: 'archetype', palette: [i.archetype.colors[0], i.archetype.colors[1], i.archetype.colors[2]], duration: 9500, energy: 1.6, render: ctx => <Archetype {...ctx} /> });
  slides.push({ id: 'summary', palette: [i.archetype.colors[0], i.archetype.colors[1], '#05060a'], duration: null, render: ctx => <Summary {...ctx} /> });
  return slides;
}
