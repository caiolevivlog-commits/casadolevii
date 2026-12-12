/**
 * Procedural Web Audio API soundtrack & UI sound effects engine
 * inspired by classic life-simulation Build/Buy Mode music and playful game clicks.
 * Zero external audio dependencies — works reliably offline and across browsers.
 */

export type AudioEngineState = 'playing' | 'awaiting-gesture' | 'paused';

type StateListener = (state: AudioEngineState) => void;

const STORAGE_KEY_PAUSED = 'casadolevi_sound_paused';

// Helper to convert musical note name (e.g. "C5", "Bb4", "F#5") to frequency in Hz
function noteToFreq(note: string): number {
  const match = /^([A-G])(#|b)?(\d)$/.exec(note);
  if (!match) return 440;
  const [, letter, accidental, octaveStr] = match;
  const semitoneMap: Record<string, number> = {
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11,
  };
  let semitone = semitoneMap[letter] ?? 0;
  if (accidental === '#') semitone += 1;
  if (accidental === 'b') semitone -= 1;
  const octave = Number(octaveStr);
  const midi = (octave + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface BarPattern {
  bass: Array<{ step: number; note: string; dur: number }>;
  chords: Array<{ step: number; notes: string[]; dur: number; vel?: number }>;
  melody: Array<{ step: number; note: string; dur: number; vel?: number }>;
}

/**
 * 8-bar (64 eighth-note steps) cheerful Build/Buy Mode lounge-bossa progression in F major.
 * Warm Rhodes/acoustic piano voicings + walking marimba bass + whimsical celesta melody.
 */
const LOOP_BARS: BarPattern[] = [
  // Bar 1: Fmaj9
  {
    bass: [
      { step: 0, note: 'F2', dur: 1.5 },
      { step: 3, note: 'C3', dur: 1 },
      { step: 4, note: 'F2', dur: 1.5 },
      { step: 7, note: 'E2', dur: 0.8 },
    ],
    chords: [
      { step: 0, notes: ['A3', 'C4', 'E4', 'G4'], dur: 1.8, vel: 0.72 },
      { step: 3, notes: ['A3', 'C4', 'E4', 'G4'], dur: 1.2, vel: 0.52 },
      { step: 6, notes: ['A3', 'C4', 'E4', 'G4'], dur: 1.4, vel: 0.58 },
    ],
    melody: [
      { step: 0, note: 'C5', dur: 0.9, vel: 0.65 },
      { step: 2, note: 'A5', dur: 1.1, vel: 0.75 },
      { step: 4, note: 'G5', dur: 0.9, vel: 0.62 },
      { step: 6, note: 'E5', dur: 1.2, vel: 0.68 },
    ],
  },
  // Bar 2: Dm9
  {
    bass: [
      { step: 0, note: 'D2', dur: 1.5 },
      { step: 3, note: 'A2', dur: 1 },
      { step: 4, note: 'D2', dur: 1.5 },
      { step: 7, note: 'F2', dur: 0.8 },
    ],
    chords: [
      { step: 0, notes: ['F3', 'A3', 'C4', 'E4'], dur: 1.8, vel: 0.7 },
      { step: 3, notes: ['F3', 'A3', 'C4', 'E4'], dur: 1.2, vel: 0.5 },
      { step: 6, notes: ['F3', 'A3', 'C4', 'E4'], dur: 1.4, vel: 0.56 },
    ],
    melody: [
      { step: 0, note: 'F5', dur: 0.8, vel: 0.62 },
      { step: 1, note: 'A5', dur: 0.8, vel: 0.68 },
      { step: 3, note: 'C6', dur: 1.4, vel: 0.78 },
      { step: 6, note: 'A5', dur: 1.1, vel: 0.62 },
    ],
  },
  // Bar 3: Gm9
  {
    bass: [
      { step: 0, note: 'G2', dur: 1.5 },
      { step: 3, note: 'D3', dur: 1 },
      { step: 4, note: 'G2', dur: 1.5 },
      { step: 7, note: 'B2', dur: 0.8 },
    ],
    chords: [
      { step: 0, notes: ['F3', 'A3', 'Bb3', 'D4'], dur: 1.8, vel: 0.7 },
      { step: 3, notes: ['F3', 'A3', 'Bb3', 'D4'], dur: 1.2, vel: 0.5 },
      { step: 6, notes: ['F3', 'A3', 'Bb3', 'D4'], dur: 1.4, vel: 0.56 },
    ],
    melody: [
      { step: 0, note: 'Bb5', dur: 1.0, vel: 0.72 },
      { step: 2, note: 'A5', dur: 0.8, vel: 0.62 },
      { step: 3, note: 'G5', dur: 1.2, vel: 0.68 },
      { step: 5, note: 'F5', dur: 0.9, vel: 0.6 },
      { step: 7, note: 'D5', dur: 0.9, vel: 0.58 },
    ],
  },
  // Bar 4: C13
  {
    bass: [
      { step: 0, note: 'C3', dur: 1.5 },
      { step: 3, note: 'G2', dur: 1 },
      { step: 4, note: 'C3', dur: 1.5 },
      { step: 7, note: 'E2', dur: 0.8 },
    ],
    chords: [
      { step: 0, notes: ['E3', 'A3', 'Bb3', 'D4'], dur: 1.8, vel: 0.72 },
      { step: 3, notes: ['E3', 'G3', 'Bb3', 'D4'], dur: 1.2, vel: 0.52 },
      { step: 6, notes: ['E3', 'G3', 'Bb3', 'C4'], dur: 1.4, vel: 0.58 },
    ],
    melody: [
      { step: 0, note: 'E5', dur: 0.8, vel: 0.64 },
      { step: 2, note: 'G5', dur: 0.8, vel: 0.66 },
      { step: 4, note: 'A5', dur: 0.9, vel: 0.7 },
      { step: 6, note: 'Bb5', dur: 0.8, vel: 0.72 },
      { step: 7, note: 'C6', dur: 1.0, vel: 0.76 },
    ],
  },
  // Bar 5: Fmaj9 (bright lift)
  {
    bass: [
      { step: 0, note: 'F2', dur: 1.5 },
      { step: 3, note: 'C3', dur: 1 },
      { step: 4, note: 'F2', dur: 1.5 },
      { step: 7, note: 'G2', dur: 0.8 },
    ],
    chords: [
      { step: 0, notes: ['A3', 'C4', 'E4', 'G4'], dur: 1.8, vel: 0.74 },
      { step: 3, notes: ['A3', 'C4', 'E4', 'G4'], dur: 1.2, vel: 0.54 },
      { step: 6, notes: ['A3', 'C4', 'E4', 'G4'], dur: 1.4, vel: 0.6 },
    ],
    melody: [
      { step: 0, note: 'D6', dur: 1.1, vel: 0.78 },
      { step: 2, note: 'C6', dur: 0.9, vel: 0.72 },
      { step: 4, note: 'A5', dur: 1.0, vel: 0.68 },
      { step: 6, note: 'G5', dur: 1.1, vel: 0.65 },
    ],
  },
  // Bar 6: Am7 -> D9 (playful Sim-style turnaround)
  {
    bass: [
      { step: 0, note: 'A2', dur: 1.6 },
      { step: 3, note: 'E3', dur: 0.9 },
      { step: 4, note: 'D2', dur: 1.6 },
      { step: 7, note: 'F#2', dur: 0.8 },
    ],
    chords: [
      { step: 0, notes: ['G3', 'B3', 'C4', 'E4'], dur: 1.8, vel: 0.68 },
      { step: 4, notes: ['F#3', 'A3', 'C4', 'E4'], dur: 1.8, vel: 0.7 },
      { step: 6, notes: ['F#3', 'A3', 'C4', 'E4'], dur: 1.2, vel: 0.54 },
    ],
    melody: [
      { step: 0, note: 'C6', dur: 0.9, vel: 0.72 },
      { step: 2, note: 'B5', dur: 0.8, vel: 0.66 },
      { step: 4, note: 'A5', dur: 1.0, vel: 0.72 },
      { step: 6, note: 'F#5', dur: 0.8, vel: 0.62 },
      { step: 7, note: 'A5', dur: 0.9, vel: 0.66 },
    ],
  },
  // Bar 7: Gm9 (bouncy marimba figure)
  {
    bass: [
      { step: 0, note: 'G2', dur: 1.5 },
      { step: 3, note: 'D3', dur: 1 },
      { step: 4, note: 'G2', dur: 1.5 },
      { step: 7, note: 'A2', dur: 0.8 },
    ],
    chords: [
      { step: 0, notes: ['F3', 'A3', 'Bb3', 'D4'], dur: 1.8, vel: 0.7 },
      { step: 3, notes: ['F3', 'A3', 'Bb3', 'D4'], dur: 1.2, vel: 0.52 },
      { step: 6, notes: ['F3', 'A3', 'Bb3', 'D4'], dur: 1.4, vel: 0.56 },
    ],
    melody: [
      { step: 0, note: 'D6', dur: 0.8, vel: 0.76 },
      { step: 2, note: 'Bb5', dur: 0.9, vel: 0.7 },
      { step: 4, note: 'A5', dur: 0.8, vel: 0.66 },
      { step: 5, note: 'G5', dur: 0.8, vel: 0.64 },
      { step: 7, note: 'A5', dur: 0.9, vel: 0.68 },
    ],
  },
  // Bar 8: C9sus4 -> C7 (cozy cadence back home)
  {
    bass: [
      { step: 0, note: 'C3', dur: 1.5 },
      { step: 3, note: 'G2', dur: 1 },
      { step: 4, note: 'C3', dur: 1.5 },
      { step: 7, note: 'G2', dur: 0.8 },
    ],
    chords: [
      { step: 0, notes: ['F3', 'G3', 'Bb3', 'D4'], dur: 1.8, vel: 0.7 },
      { step: 4, notes: ['E3', 'G3', 'Bb3', 'D4'], dur: 1.8, vel: 0.68 },
      { step: 6, notes: ['E3', 'G3', 'Bb3', 'C4'], dur: 1.2, vel: 0.54 },
    ],
    melody: [
      { step: 0, note: 'G5', dur: 1.0, vel: 0.7 },
      { step: 2, note: 'F5', dur: 0.9, vel: 0.64 },
      { step: 4, note: 'E5', dur: 1.0, vel: 0.66 },
      { step: 6, note: 'G5', dur: 1.2, vel: 0.7 },
    ],
  },
];

const BPM = 114;
const EIGHTH_SEC = 60 / BPM / 2;
const TOTAL_STEPS = LOOP_BARS.length * 8;
const LOOKAHEAD_MS = 35;
const SCHEDULE_AHEAD_SEC = 0.14;

class SimsAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private schedulerId: number | null = null;
  private currentStep = 0;
  private nextStepTime = 0;

  private isPausedByUser = false;
  private isTabHidden = false;
  private state: AudioEngineState = 'awaiting-gesture';
  private listeners = new Set<StateListener>();

  // Shuffled queue for click SFX so every single click plays a genuinely different sound
  private sfxQueue: number[] = [];
  private lastSfxIndex = -1;

  constructor() {
    this.isPausedByUser = this.readSavedPaused();
    this.state = this.isPausedByUser ? 'paused' : 'awaiting-gesture';
  }

  private readSavedPaused(): boolean {
    try {
      return window.localStorage.getItem(STORAGE_KEY_PAUSED) === 'true';
    } catch {
      return false;
    }
  }

  private savePaused(paused: boolean): void {
    try {
      window.localStorage.setItem(STORAGE_KEY_PAUSED, paused ? 'true' : 'false');
    } catch {
      // Ignore storage quota / private-mode errors
    }
  }

  private setState(next: AudioEngineState): void {
    if (this.state === next) return;
    this.state = next;
    this.listeners.forEach((fn) => fn(next));
  }

  public getState(): AudioEngineState {
    return this.state;
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.15;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.85;

    const musicGain = ctx.createGain();
    musicGain.gain.value = 0.28;

    const sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.55;

    musicGain.connect(compressor);
    sfxGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Pre-generate short white noise buffer for gentle brushed bossa shaker
    const sampleRate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * 0.12), sampleRate);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < channelData.length; i++) {
      channelData[i] = Math.random() * 2 - 1;
    }

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.musicGain = musicGain;
    this.sfxGain = sfxGain;
    this.noiseBuffer = buffer;

    // Automatically start the loop the exact millisecond the browser unlocks audio
    ctx.onstatechange = () => {
      if (ctx.state === 'running' && !this.isPausedByUser && !this.isTabHidden) {
        this.startLoop();
        this.setState('playing');
      }
    };

    return ctx;
  }

  /**
   * Attempt to start playback immediately on page load without blocking.
   * If the browser permits autoplay, playback begins immediately; otherwise
   * ctx.onstatechange + unlockOnGesture starts it on the very first touch/click/key.
   */
  public tryAutoStart(): void {
    if (this.isPausedByUser) {
      this.setState('paused');
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'running') {
      if (!this.isTabHidden) {
        this.startLoop();
        this.setState('playing');
      }
      return;
    }

    // Fire non-blocking resume attempt (resolves immediately when browser allows autoplay)
    try {
      void ctx.resume().then(() => {
        if (ctx.state === 'running' && !this.isPausedByUser && !this.isTabHidden) {
          this.startLoop();
          this.setState('playing');
        }
      }).catch(() => {
        // Browser requires a user gesture to unlock audio
      });
    } catch {
      // Ignore autoplay restriction errors
    }

    if (!this.isPausedByUser) {
      this.setState('awaiting-gesture');
    }
  }

  /**
   * Synchronously invoked inside early user gesture handlers (pointerdown, touchstart, keydown, click).
   * Unlocks the AudioContext immediately on the same frame and starts the background soundtrack.
   */
  public unlockOnGesture(): void {
    if (this.isPausedByUser) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'running') {
      if (!this.isTabHidden) {
        this.startLoop();
      }
      this.setState('playing');
      return;
    }

    try {
      void ctx.resume().then(() => {
        if (ctx.state === 'running' && !this.isPausedByUser && !this.isTabHidden) {
          this.startLoop();
          this.setState('playing');
        }
      }).catch(() => {
        // Ignore if gesture wasn't considered activation by browser
      });
    } catch {
      // Ignore
    }
  }

  public async togglePause(): Promise<void> {
    if (this.state === 'playing') {
      this.pause();
    } else {
      await this.resume();
    }
  }

  public pause(): void {
    this.isPausedByUser = true;
    this.savePaused(true);
    this.stopLoop();
    if (this.ctx && this.musicGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.0001, now, 0.04);
    }
    this.setState('paused');
  }

  public async resume(): Promise<void> {
    this.isPausedByUser = false;
    this.savePaused(false);
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
    } catch {
      // Will retry on next gesture
    }

    if (ctx.state === 'running') {
      if (this.musicGain) {
        const now = ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setValueAtTime(0.001, now);
        this.musicGain.gain.linearRampToValueAtTime(0.28, now + 0.25);
      }
      this.startLoop();
      this.setState('playing');
      // Play a cheerful welcome chime when turning sound back on
      this.playPlumbobChime(ctx.currentTime + 0.02);
    } else {
      this.setState('awaiting-gesture');
    }
  }

  public handleVisibilityChange(hidden: boolean): void {
    this.isTabHidden = hidden;
    if (this.isPausedByUser) return;

    if (hidden) {
      this.stopLoop();
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    } else if (this.state === 'playing') {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().then(() => {
          if (!this.isPausedByUser && !this.isTabHidden) {
            this.startLoop();
          }
        });
      }
    }
  }

  public dispose(): void {
    this.stopLoop();
  }

  private startLoop(): void {
    if (this.schedulerId !== null || !this.ctx) return;

    if (this.musicGain) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setValueAtTime(Math.max(this.musicGain.gain.value, 0.001), now);
      this.musicGain.gain.linearRampToValueAtTime(0.28, now + 0.25);
    }

    this.nextStepTime = this.ctx.currentTime + 0.06;
    this.schedulerId = window.setInterval(() => this.scheduleSteps(), LOOKAHEAD_MS);
  }

  private stopLoop(): void {
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
  }

  private scheduleSteps(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.isPausedByUser || this.isTabHidden) {
      return;
    }

    while (this.nextStepTime < this.ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      this.scheduleSingleStep(this.currentStep, this.nextStepTime);
      this.nextStepTime += EIGHTH_SEC;
      this.currentStep = (this.currentStep + 1) % TOTAL_STEPS;
    }
  }

  private scheduleSingleStep(globalStep: number, time: number): void {
    const barIndex = Math.floor(globalStep / 8);
    const stepInBar = globalStep % 8;
    const bar = LOOP_BARS[barIndex];
    if (!bar) return;

    // 1. Bass notes
    for (const b of bar.bass) {
      if (b.step === stepInBar) {
        this.playBassNote(noteToFreq(b.note), time, b.dur * EIGHTH_SEC);
      }
    }

    // 2. Electric piano / Rhodes warm chords
    for (const c of bar.chords) {
      if (c.step === stepInBar) {
        c.notes.forEach((n, idx) => {
          // Gentle rolled-chord feel (8ms stagger)
          this.playPianoNote(
            noteToFreq(n),
            time + idx * 0.008,
            c.dur * EIGHTH_SEC,
            (c.vel ?? 0.6) * 0.24
          );
        });
      }
    }

    // 3. Playful celesta / marimba lead melody
    for (const m of bar.melody) {
      if (m.step === stepInBar) {
        this.playCelestaNote(
          noteToFreq(m.note),
          time,
          m.dur * EIGHTH_SEC,
          (m.vel ?? 0.65) * 0.26
        );
      }
    }

    // 4. Light bossa-nova brushed shaker & rim click
    if (stepInBar % 2 === 1) {
      this.playShaker(time, 0.055);
    } else if (stepInBar === 0 || stepInBar === 4) {
      this.playShaker(time, 0.032);
    }
    if (stepInBar === 2 || stepInBar === 6) {
      this.playWoodRim(time, stepInBar === 2 ? 0.065 : 0.045);
    }
  }

  private playPianoNote(freq: number, time: number, dur: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2100, time);
    filter.frequency.exponentialRampToValueAtTime(900, time + dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(volume, time + 0.014);
    env.gain.exponentialRampToValueAtTime(volume * 0.42, time + Math.min(dur * 0.45, 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.12);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, time);
    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.value = 0.22;

    osc1.connect(filter);
    osc2.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.16);
    osc2.stop(time + dur + 0.16);
  }

  private playBassNote(freq: number, time: number, dur: number): void {
    if (!this.ctx || !this.musicGain) return;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, time);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.42, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.16, time + dur * 0.6);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.08);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);

    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.12);
    sub.stop(time + dur + 0.12);
  }

  private playCelestaNote(freq: number, time: number, dur: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(volume, time + 0.007);
    env.gain.exponentialRampToValueAtTime(volume * 0.28, time + 0.14);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.16);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    // Subtle bell overtone for cheerful toy-box / Build-Mode sparkle
    const bell = this.ctx.createOscillator();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(freq * 3, time);
    const bellEnv = this.ctx.createGain();
    bellEnv.gain.setValueAtTime(volume * 0.2, time);
    bellEnv.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);

    osc.connect(env);
    bell.connect(bellEnv);
    bellEnv.connect(this.musicGain);
    env.connect(this.musicGain);

    osc.start(time);
    bell.start(time);
    osc.stop(time + dur + 0.2);
    bell.stop(time + 0.09);
  }

  private playShaker(time: number, volume: number): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 6200;
    filter.Q.value = 1.8;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(volume, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.musicGain);

    src.start(time);
    src.stop(time + 0.065);
  }

  private playWoodRim(time: number, volume: number): void {
    if (!this.ctx || !this.musicGain) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, time);
    osc.frequency.exponentialRampToValueAtTime(420, time + 0.025);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(volume, time + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.035);

    osc.connect(env);
    env.connect(this.musicGain);

    osc.start(time);
    osc.stop(time + 0.045);
  }

  // ============================================================================
  // 8 Distinct Playful Life-Sim UI Click Sound Effects (no immediate repeats)
  // ============================================================================

  private nextSfxIndex(): number {
    const count = 8;
    if (this.sfxQueue.length === 0) {
      const indices = Array.from({ length: count }, (_, i) => i);
      // Fisher-Yates shuffle
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      // Guarantee first item of new shuffle is different from the last played SFX
      if (indices[0] === this.lastSfxIndex && indices.length > 1) {
        [indices[0], indices[1]] = [indices[1], indices[0]];
      }
      this.sfxQueue = indices;
    }
    const chosen = this.sfxQueue.shift() ?? 0;
    this.lastSfxIndex = chosen;
    return chosen;
  }

  /**
   * Plays a fresh, different Sims-inspired game sound effect on every click.
   * Respects the user's pause state.
   */
  public playNextClickSound(): void {
    if (this.isPausedByUser) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const trigger = () => {
      if (this.isPausedByUser || ctx.state !== 'running') return;
      const now = ctx.currentTime + 0.004;
      const idx = this.nextSfxIndex();

      switch (idx) {
        case 0:
          this.playPlumbobChime(now);
          break;
        case 1:
          this.playSimoleonCoins(now);
          break;
        case 2:
          this.playBuildPop(now);
          break;
        case 3:
          this.playFurniturePlace(now);
          break;
        case 4:
          this.playBubbleBlip(now);
          break;
        case 5:
          this.playHarpSparkle(now);
          break;
        case 6:
          this.playCatalogTick(now);
          break;
        default:
          this.playMoodletDing(now);
          break;
      }
    };

    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        if (!this.isPausedByUser && !this.isTabHidden) {
          this.startLoop();
          this.setState('playing');
          trigger();
        }
      });
    } else {
      trigger();
    }
  }

  private playToneSfx(
    freqStart: number,
    freqEnd: number | null,
    startTime: number,
    dur: number,
    volume: number,
    type: OscillatorType = 'sine'
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, startTime + dur * 0.85);
    }

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(env);
    env.connect(this.sfxGain);

    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);
  }

  // 1. Classic Plumbob ascending crystal chime
  private playPlumbobChime(t: number): void {
    this.playToneSfx(noteToFreq('F5'), null, t, 0.14, 0.34, 'sine');
    this.playToneSfx(noteToFreq('C6'), null, t + 0.065, 0.24, 0.36, 'sine');
    this.playToneSfx(noteToFreq('C7'), null, t + 0.065, 0.12, 0.1, 'triangle');
  }

  // 2. Simoleon cheerful double coin clink
  private playSimoleonCoins(t: number): void {
    this.playToneSfx(noteToFreq('E6'), null, t, 0.11, 0.26, 'triangle');
    this.playToneSfx(noteToFreq('B6'), null, t + 0.06, 0.22, 0.3, 'sine');
    this.playToneSfx(noteToFreq('E7'), null, t + 0.06, 0.1, 0.1, 'sine');
  }

  // 3. Build Mode bouncy wooden pop
  private playBuildPop(t: number): void {
    this.playToneSfx(330, 740, t, 0.09, 0.36, 'sine');
    this.playToneSfx(660, 990, t + 0.02, 0.07, 0.14, 'triangle');
  }

  // 4. Furniture snap placement (warm thock + happy fifth)
  private playFurniturePlace(t: number): void {
    this.playToneSfx(190, 82, t, 0.08, 0.38, 'triangle');
    this.playToneSfx(noteToFreq('A5'), null, t + 0.03, 0.18, 0.26, 'sine');
    this.playToneSfx(noteToFreq('E6'), null, t + 0.055, 0.2, 0.22, 'sine');
  }

  // 5. Playful Sim pie-menu bubble bloop
  private playBubbleBlip(t: number): void {
    this.playToneSfx(420, 880, t, 0.11, 0.32, 'sine');
    this.playToneSfx(640, 1280, t + 0.05, 0.12, 0.2, 'sine');
  }

  // 6. Celesta / harp 4-note joyful discovery sparkle
  private playHarpSparkle(t: number): void {
    const notes = ['F5', 'A5', 'C6', 'G6'];
    notes.forEach((n, i) => {
      this.playToneSfx(noteToFreq(n), null, t + i * 0.036, 0.18, 0.24, 'sine');
    });
  }

  // 7. Catalog wooden marimba double-tap
  private playCatalogTick(t: number): void {
    this.playToneSfx(noteToFreq('G5'), null, t, 0.075, 0.32, 'triangle');
    this.playToneSfx(noteToFreq('D6'), null, t + 0.055, 0.13, 0.3, 'triangle');
  }

  // 8. Positive moodlet vibraphone bell resonance
  private playMoodletDing(t: number): void {
    this.playToneSfx(noteToFreq('A5'), null, t, 0.26, 0.3, 'sine');
    this.playToneSfx(noteToFreq('D6'), null, t + 0.05, 0.28, 0.28, 'sine');
    this.playToneSfx(noteToFreq('F#6'), null, t + 0.1, 0.3, 0.24, 'sine');
  }
}

export const simsAudio = new SimsAudioEngine();
