// A small generative soundtrack for Git Wrapped, synthesised with Web Audio:
// pad chords, a plucked arpeggio, kick and hats at 104 BPM over a vi–IV–I–V
// loop. No audio files, nothing to license, nothing to download.

const BPM = 104;
const STEP = 60 / BPM / 4; // sixteenth note, seconds
const LOOKAHEAD = 0.12;
const MASTER = 0.2;

// A minor: Am – F – C – G (MIDI note numbers).
const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [48, 52, 55],
  [55, 59, 62],
];
const BASS = [45, 41, 48, 43];
const ARP = [0, 1, 2, 1, 2, 0, 2, 1];

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

class WrappedSoundtrack {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer = 0;
  private step = 0;
  private nextTime = 0;
  private muted = false;
  playing = false;

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    this.ctx = ctx;

    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 2400;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.filter.connect(this.master).connect(ctx.destination);

    const len = ctx.sampleRate * 0.5;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(muted || !this.playing ? 0 : MASTER, t, 0.25);
  }

  /** Must be called from a user gesture the first time. */
  start() {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    if (ctx.state === 'suspended') void ctx.resume();
    if (this.playing) return;
    this.playing = true;
    this.step = 0;
    this.nextTime = ctx.currentTime + 0.05;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(this.muted ? 0 : MASTER, ctx.currentTime, 0.8);
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  stop() {
    if (!this.ctx || !this.master) return;
    this.playing = false;
    clearInterval(this.timer);
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
  }

  dispose() {
    this.stop();
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) window.setTimeout(() => void ctx.close(), 1500);
  }

  /** Brighten or darken the mix; 0..1. Used to make big reveals hit harder. */
  setIntensity(x: number) {
    if (!this.ctx || !this.filter) return;
    this.filter.frequency.setTargetAtTime(900 + x * 4200, this.ctx.currentTime, 0.6);
  }

  /** Filtered-noise sweep for slide transitions. */
  whoosh() {
    const ctx = this.ctx;
    if (!ctx || !this.noise || this.muted || !this.playing) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(400, t);
    bp.frequency.exponentialRampToValueAtTime(5000, t + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(t);
    src.stop(t + 0.5);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      this.playStep(this.step, this.nextTime);
      this.nextTime += STEP;
      this.step = (this.step + 1) % 64;
    }
  }

  private playStep(step: number, t: number) {
    const bar = Math.floor(step / 16);
    const s = step % 16;
    const chord = CHORDS[bar];

    if (s === 0) this.pad(chord, t, STEP * 16);
    if (s % 4 === 0) this.kick(t, s === 0 ? 1 : 0.7);
    if (s % 4 === 2) this.hat(t, 0.05);
    if (s % 2 === 1) this.hat(t, 0.018);
    if (s === 0 || s === 6 || s === 10) this.bass(BASS[bar], t, STEP * 3);
    if (s % 2 === 0) {
      const note = chord[ARP[(s / 2) % ARP.length]] + 12 + (s >= 8 ? 12 : 0);
      this.pluck(note, t);
    }
  }

  private pad(notes: number[], t: number, dur: number) {
    const ctx = this.ctx!;
    for (const n of notes) {
      for (const detune of [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = midi(n);
        o.detune.value = detune;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.022, t + 0.6);
        g.gain.setValueAtTime(0.022, t + dur - 0.4);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(this.filter!);
        o.start(t);
        o.stop(t + dur + 0.05);
      }
    }
  }

  private pluck(n: number, t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = midi(n);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g).connect(this.filter!);
    o.start(t);
    o.stop(t + 0.3);
  }

  private bass(n: number, t: number, dur: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = midi(n);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private kick(t: number, vel: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.42 * vel, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + 0.35);
  }

  private hat(t: number, vel: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(hp).connect(g).connect(this.master!);
    src.start(t);
    src.stop(t + 0.06);
  }
}

export function createSoundtrack() {
  return new WrappedSoundtrack();
}
export type Soundtrack = WrappedSoundtrack;
