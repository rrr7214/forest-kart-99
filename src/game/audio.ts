export type BgmMode = 'none' | 'title' | 'race' | 'results';

// MIDI note to Hz helper
function mtof(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface SongStep {
  lead?: number; // MIDI note
  leadLen?: number; // in 16th steps
  chord?: number[]; // MIDI triad/tetrad
  bass?: number; // MIDI note
  kick?: boolean;
  snare?: boolean;
  hat?: 'c' | 'o';
}

// Original 64-step (4-bar) Sunny 90s Arcade Pop Title Theme (Key: F Major / D Minor)
const TITLE_STEPS: SongStep[] = (() => {
  const steps: SongStep[] = Array.from({ length: 64 }, () => ({}));
  // Chords: Fmaj7 | G7 | Em7 | Am7 - C7
  const chordProg: { step: number; notes: number[] }[] = [
    { step: 0, notes: [60, 64, 69] },
    { step: 6, notes: [60, 64, 69] },
    { step: 12, notes: [60, 65, 69] },
    { step: 16, notes: [62, 65, 71] },
    { step: 22, notes: [62, 65, 71] },
    { step: 28, notes: [62, 67, 71] },
    { step: 32, notes: [59, 64, 67] },
    { step: 38, notes: [59, 64, 67] },
    { step: 44, notes: [62, 64, 67] },
    { step: 48, notes: [60, 64, 69] },
    { step: 56, notes: [60, 64, 70] },
  ];
  for (const c of chordProg) steps[c.step].chord = c.notes;

  // Bouncy Lead Melody (Original)
  const leadNotes: [number, number, number][] = [
    [0, 77, 3], [4, 76, 2], [6, 72, 4], [12, 74, 3],
    [16, 76, 3], [20, 74, 2], [22, 71, 4], [28, 72, 3],
    [32, 74, 3], [36, 76, 2], [38, 79, 4], [44, 76, 3],
    [48, 81, 4], [52, 79, 3], [56, 76, 3], [60, 74, 3],
  ];
  for (const [st, note, len] of leadNotes) {
    steps[st].lead = note;
    steps[st].leadLen = len;
  }

  // Groovy Bassline
  const roots = [41, 43, 40, 45];
  for (let bar = 0; bar < 4; bar++) {
    const r = roots[bar];
    const b = bar * 16;
    steps[b + 0].bass = r;
    steps[b + 3].bass = r;
    steps[b + 6].bass = r + 12;
    steps[b + 8].bass = r;
    steps[b + 10].bass = r + 7;
    steps[b + 12].bass = bar === 3 ? 48 : r + 12;
    steps[b + 14].bass = bar === 3 ? 55 : r + 7;
  }

  // Drums
  for (let i = 0; i < 64; i++) {
    if (i % 4 === 0) steps[i].kick = true;
    if (i % 16 === 10) steps[i].kick = true;
    if (i % 8 === 4) steps[i].snare = true;
    if (i === 62 || i === 63) steps[i].snare = true;
    if (i % 2 === 0) steps[i].hat = i % 8 === 6 ? 'o' : 'c';
  }
  return steps;
})();

// Original 128-step (8-bar) High-Energy 90s Kart Fusion Race Theme (Key: C Major / A Minor)
const RACE_STEPS: SongStep[] = (() => {
  const steps: SongStep[] = Array.from({ length: 128 }, () => ({}));

  // 8-bar progression: C | G/B | Am7 | F - G | Fmaj7 | Em7 - Am7 | Dm7 | G7sus4 - G7
  const barChords: number[][][] = [
    [[60, 64, 67], [60, 64, 67]],
    [[59, 62, 67], [59, 62, 67]],
    [[60, 64, 69], [60, 64, 69]],
    [[60, 65, 69], [62, 67, 71]],
    [[60, 65, 69], [60, 65, 69]],
    [[59, 64, 67], [60, 64, 69]],
    [[62, 65, 69], [62, 65, 69]],
    [[62, 65, 67, 72], [62, 65, 71]],
  ];
  const barRoots: [number, number][] = [
    [36, 36],
    [35, 35],
    [33, 33],
    [41, 43],
    [41, 41],
    [40, 33],
    [38, 38],
    [43, 43],
  ];

  for (let bar = 0; bar < 8; bar++) {
    const b = bar * 16;
    steps[b + 0].chord = barChords[bar][0];
    steps[b + 6].chord = barChords[bar][0];
    steps[b + 8].chord = barChords[bar][1];
    steps[b + 14].chord = barChords[bar][1];

    // 16th octave-pumping euro-fusion bass
    for (let s = 0; s < 16; s += 2) {
      const root = s < 8 ? barRoots[bar][0] : barRoots[bar][1];
      steps[b + s].bass = root;
      steps[b + s + 1].bass = root + 12;
    }

    // Driving 4-on-the-floor arcade drums
    for (let s = 0; s < 16; s++) {
      if (s % 4 === 0) steps[b + s].kick = true;
      if (s === 14 && bar % 2 === 1) steps[b + s].kick = true;
      if (s === 4 || s === 12) steps[b + s].snare = true;
      if (bar % 4 === 3 && (s === 13 || s === 15)) steps[b + s].snare = true;
      steps[b + s].hat = s % 4 === 2 ? 'o' : 'c';
    }
  }

  // Original soaring 8-bar fusion melody
  const raceLead: [number, number, number][] = [
    // Bars 1-2 (A theme)
    [0, 72, 3], [3, 74, 3], [6, 76, 4], [12, 79, 3],
    [16, 78, 2], [18, 79, 4], [24, 74, 4], [28, 71, 3],
    // Bars 3-4
    [32, 72, 3], [35, 76, 3], [38, 81, 4], [44, 79, 3],
    [48, 77, 3], [51, 76, 3], [54, 74, 3], [58, 79, 5],
    // Bars 5-6 (Soaring Chorus!)
    [64, 81, 4], [68, 84, 3], [72, 81, 4], [76, 77, 3],
    [80, 79, 4], [84, 76, 3], [88, 72, 4], [92, 76, 3],
    // Bars 7-8 (Turnaround climax)
    [96, 74, 3], [99, 77, 3], [102, 81, 4], [108, 83, 3],
    [112, 84, 3], [115, 83, 3], [118, 79, 4], [124, 74, 3],
  ];
  for (const [st, note, len] of raceLead) {
    steps[st].lead = note;
    steps[st].leadLen = len;
  }

  return steps;
})();

// Original 32-step Cheerful Victory Loop for Results / Podium
const RESULTS_STEPS: SongStep[] = (() => {
  const steps: SongStep[] = Array.from({ length: 32 }, () => ({}));
  steps[0].chord = [60, 64, 67];
  steps[8].chord = [65, 69, 72];
  steps[16].chord = [67, 71, 74];
  steps[24].chord = [60, 64, 67, 72];

  const mel: [number, number, number][] = [
    [0, 72, 2], [2, 76, 2], [4, 79, 3], [8, 81, 3], [12, 77, 3],
    [16, 79, 2], [18, 83, 2], [20, 86, 3], [24, 84, 6],
  ];
  for (const [st, n, l] of mel) {
    steps[st].lead = n;
    steps[st].leadLen = l;
  }
  const bass = [36, 41, 43, 36];
  for (let i = 0; i < 4; i++) {
    steps[i * 8].bass = bass[i];
    steps[i * 8 + 4].bass = bass[i] + 12;
  }
  for (let i = 0; i < 32; i++) {
    if (i % 4 === 0) steps[i].kick = true;
    if (i % 8 === 4) steps[i].snare = true;
    if (i % 2 === 0) steps[i].hat = i % 4 === 2 ? 'o' : 'c';
  }
  return steps;
})();

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private delayNode: DelayNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous engine & drift nodes
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;

  // Lookahead sequencer state
  private bgmMode: BgmMode = 'none';
  private bgmStep = 0;
  private nextNoteTime = 0;
  private schedulerId: number | null = null;
  private finalLapFast = false;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
  }

  public setFinalLapMode(fast: boolean): void {
    this.finalLapFast = fast;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Stereo-style slapback echo bus for lead synth
      this.delayNode = this.ctx.createDelay(0.5);
      this.delayNode.delayTime.value = 0.19;
      const delayFb = this.ctx.createGain();
      delayFb.gain.value = 0.24;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2300;
      const delayOut = this.ctx.createGain();
      delayOut.gain.value = 0.22;

      this.delayNode.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(this.delayNode);
      delayFilter.connect(delayOut);
      delayOut.connect(this.compressor);

      this.noiseBuffer = this.createWhiteNoiseBuffer(1.0);
      this.initContinuousNodes();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createWhiteNoiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private initContinuousNodes(): void {
    if (!this.ctx || !this.compressor || !this.noiseBuffer) return;

    // Warm dual-oscillator kart engine
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.value = 60;
    osc2.type = 'triangle';
    osc2.frequency.value = 30;

    filter.type = 'lowpass';
    filter.frequency.value = 260;
    filter.Q.value = 1.8;
    gain.gain.value = 0;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    osc1.start();
    osc2.start();

    this.engineOsc1 = osc1;
    this.engineOsc2 = osc2;
    this.engineFilter = filter;
    this.engineGain = gain;

    // Continuous smooth tire drift screech loop
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;
    noiseSrc.loop = true;

    const dFilter = this.ctx.createBiquadFilter();
    dFilter.type = 'bandpass';
    dFilter.frequency.value = 1650;
    dFilter.Q.value = 4.2;

    const dGain = this.ctx.createGain();
    dGain.gain.value = 0;

    noiseSrc.connect(dFilter);
    dFilter.connect(dGain);
    dGain.connect(this.compressor);
    noiseSrc.start();

    this.driftFilter = dFilter;
    this.driftGain = dGain;
  }

  public updateEngine(speed: number, active: boolean, boosting = false): void {
    if (!this.ctx || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.engineGain) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      if (this.driftGain) this.driftGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }
    const ratio = Math.min(1.25, speed / 260);
    const baseFreq = 52 + ratio * 112 + (boosting ? 26 : 0);
    const cutoff = 220 + ratio * 480 + (boosting ? 280 : 0);
    const vol = 0.032 + Math.min(1, ratio) * 0.03 + (boosting ? 0.015 : 0);

    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.045);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.045);
    this.engineFilter.frequency.setTargetAtTime(cutoff, now, 0.05);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.05);
  }

  public updateDrift(skidIntensity: number, active: boolean): void {
    if (!this.ctx || !this.driftGain || !this.driftFilter) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted || skidIntensity < 0.32) {
      this.driftGain.gain.setTargetAtTime(0, now, 0.04);
      return;
    }
    const norm = Math.min(1, (skidIntensity - 0.32) / 0.68);
    this.driftFilter.frequency.setTargetAtTime(1450 + norm * 650, now, 0.05);
    this.driftGain.gain.setTargetAtTime(norm * 0.055, now, 0.04);
  }

  public playHover(): void {
    this.playQuickNote(980, 0.028, 'sine', 0.05, 1180);
  }

  public playClick(): void {
    this.playQuickNote(660, 0.06, 'triangle', 0.16, 990);
  }

  public playHop(): void {
    this.playQuickNote(220, 0.08, 'sine', 0.15, 420);
  }

  public playBoost(level: 1 | 2): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;

    // Turbo whoosh filtered noise
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.8;
      filter.frequency.setValueAtTime(500, now);
      filter.frequency.exponentialRampToValueAtTime(level === 2 ? 2800 : 2100, now + 0.25);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(level === 2 ? 0.2 : 0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);
      src.start(now);
      src.stop(now + 0.34);
    }

    // Sparkle power chord chime
    const notes = level === 2 ? [587.33, 880, 1174.66, 1760] : [523.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.scheduleLeadNote(freq, now + i * 0.035, 0.16, 0.09);
    });
  }

  public playSignal(high: boolean): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (high) {
      this.scheduleLeadNote(880, now, 0.34, 0.18);
      this.scheduleLeadNote(1318.5, now, 0.34, 0.12);
    } else {
      this.scheduleLeadNote(440, now, 0.14, 0.15);
    }
  }

  public playBump(intensity = 0.6): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    gain.gain.setValueAtTime(0.24 * Math.min(1, intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playLap(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.scheduleLeadNote(587.33, now, 0.09, 0.14);
    this.scheduleLeadNote(880.0, now + 0.075, 0.18, 0.15);
  }

  public playFinalLap(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.scheduleLeadNote(n, now + idx * 0.07, 0.18, 0.16);
    });
  }

  public playGoal(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((n, idx) => {
      this.scheduleLeadNote(n, now + idx * 0.085, 0.26, 0.17);
    });
  }

  public startBgm(mode: BgmMode): void {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    this.bgmStep = 0;
    if (mode !== 'race') {
      this.finalLapFast = false;
    }

    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    if (mode === 'none') return;

    if (this.ctx) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    }
    this.schedulerId = window.setInterval(() => {
      this.runSequencer();
    }, 25);
  }

  private getStepDurationSec(): number {
    let bpm = 126;
    if (this.bgmMode === 'race') {
      bpm = this.finalLapFast ? 162 : 148;
    } else if (this.bgmMode === 'results') {
      bpm = 132;
    }
    return 60 / bpm / 4; // 16th note duration
  }

  private runSequencer(): void {
    if (!this.ctx || !this.compressor || this.ctx.state !== 'running') return;

    // Catch up cleanly if tab was backgrounded
    if (this.nextNoteTime < this.ctx.currentTime - 0.15) {
      this.nextNoteTime = this.ctx.currentTime + 0.02;
    }

    const scheduleAhead = 0.12;
    while (this.nextNoteTime < this.ctx.currentTime + scheduleAhead) {
      this.scheduleStep(this.bgmStep, this.nextNoteTime);
      this.nextNoteTime += this.getStepDurationSec();
      this.bgmStep++;
    }
  }

  private scheduleStep(stepIndex: number, time: number): void {
    if (this.muted) return;
    const pattern =
      this.bgmMode === 'title'
        ? TITLE_STEPS
        : this.bgmMode === 'results'
          ? RESULTS_STEPS
          : RACE_STEPS;
    const step = pattern[stepIndex % pattern.length];
    const stepDur = this.getStepDurationSec();
    const transpose = this.bgmMode === 'race' && this.finalLapFast ? 2 : 0;

    if (step.lead !== undefined) {
      const dur = (step.leadLen ?? 2) * stepDur * 0.92;
      this.scheduleLeadNote(mtof(step.lead + transpose), time, dur, 0.085);
    }

    if (step.chord !== undefined) {
      const freqs = step.chord.map((n) => mtof(n + transpose));
      this.scheduleChordStab(freqs, time, stepDur * 3.2, 0.036);
    }

    if (step.bass !== undefined) {
      this.scheduleBassNote(mtof(step.bass + transpose), time, stepDur * 1.65, 0.11);
    }

    if (step.kick) {
      this.scheduleKick(time, 0.22);
    }
    if (step.snare) {
      this.scheduleSnare(time, 0.13);
    }
    if (step.hat) {
      this.scheduleHiHat(time, step.hat === 'o', step.hat === 'o' ? 0.055 : 0.035);
    }
  }

  private scheduleLeadNote(freq: number, time: number, duration: number, volume: number): void {
    if (!this.ctx || !this.compressor) return;
    // Dual detuned oscillators for lush 90s arcade synth lead
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, time);
    osc1.detune.value = -6;

    osc2.type = 'square';
    osc2.frequency.setValueAtTime(freq, time);
    osc2.detune.value = 6;

    filter.type = 'lowpass';
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(Math.min(5200, freq * 5.5), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(600, freq * 2.0), time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(volume * 0.62, time + duration * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    if (this.delayNode) {
      gain.connect(this.delayNode);
    }

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.02);
    osc2.stop(time + duration + 0.02);
  }

  private scheduleChordStab(freqs: number[], time: number, duration: number, perVoiceVol: number): void {
    if (!this.ctx || !this.compressor) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, time);
    filter.frequency.exponentialRampToValueAtTime(950, time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(perVoiceVol, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    filter.connect(gain);
    gain.connect(this.compressor);

    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.02);
    }
  }

  private scheduleBassNote(freq: number, time: number, duration: number, volume: number): void {
    if (!this.ctx || !this.compressor) return;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.Q.value = 2.5;
    filter.frequency.setValueAtTime(1100, time);
    filter.frequency.exponentialRampToValueAtTime(210, time + Math.min(0.14, duration));

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);

    osc.start(time);
    sub.start(time);
    osc.stop(time + duration + 0.01);
    sub.stop(time + duration + 0.01);
  }

  private scheduleKick(time: number, volume: number): void {
    if (!this.ctx || !this.compressor) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.09);

    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  private scheduleSnare(time: number, volume: number): void {
    if (!this.ctx || !this.compressor) return;

    // Noise snap
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1850;
      filter.Q.value = 0.9;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.compressor);
      src.start(time);
      src.stop(time + 0.14);
    }

    // Body punch
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, time);
    osc.frequency.exponentialRampToValueAtTime(105, time + 0.06);
    oscGain.gain.setValueAtTime(volume * 0.7, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);
    osc.connect(oscGain);
    oscGain.connect(this.compressor);
    osc.start(time);
    osc.stop(time + 0.08);
  }

  private scheduleHiHat(time: number, open: boolean, volume: number): void {
    if (!this.ctx || !this.compressor || !this.noiseBuffer) return;
    const dur = open ? 0.13 : 0.038;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6800;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.compressor);
    src.start(time);
    src.stop(time + dur + 0.01);
  }

  private playQuickNote(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    endFreq?: number,
  ): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    if (this.ctx.state === 'suspended') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.compressor);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }
}
