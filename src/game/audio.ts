type BgmMode = 'none' | 'title' | 'race';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private bgmMode: BgmMode = 'none';
  private bgmStep = 0;
  private bgmTimer: number | null = null;
  private muted = false;
  private lastDriftSfx = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.32, this.ctx.currentTime, 0.03);
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.32;
      this.masterGain.connect(this.ctx.destination);
      this.initEngineSound();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private initEngineSound(): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.value = 62;
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    gain.gain.value = 0;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start();

    this.engineOsc = osc;
    this.engineGain = gain;
  }

  public updateEngine(speed: number, active: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }
    const ratio = Math.min(1, speed / 270);
    const freq = 58 + ratio * 115;
    const vol = 0.035 + ratio * 0.03;
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.06);
  }

  public playClick(): void {
    this.playTone(660, 0.055, 'square', 0.14, 880);
  }

  public playSignal(high: boolean): void {
    if (high) {
      this.playTone(880, 0.28, 'square', 0.22, 1046);
    } else {
      this.playTone(440, 0.14, 'square', 0.18);
    }
  }

  public playBump(intensity = 0.6): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);
    gain.gain.setValueAtTime(0.18 * Math.min(1, intensity), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playDrift(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastDriftSfx < 110) return;
    this.lastDriftSfx = nowMs;
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.07);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.07);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();
  }

  public playLap(): void {
    this.playTone(587.33, 0.08, 'triangle', 0.18);
    setTimeout(() => this.playTone(880, 0.14, 'triangle', 0.18), 75);
  }

  public playFinalLap(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.13, 'square', 0.16), idx * 80);
    });
  }

  public playGoal(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.18, 'triangle', 0.2), idx * 95);
    });
  }

  public startBgm(mode: BgmMode): void {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    this.bgmStep = 0;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (mode === 'none') return;

    const tempoMs = mode === 'title' ? 190 : 145;
    this.bgmTimer = window.setInterval(() => {
      this.tickBgm();
    }, tempoMs);
  }

  private tickBgm(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running' || this.muted) return;

    const titleMelody = [
      523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 523.25,
      587.33, 0, 698.46, 880.0, 783.99, 0, 659.25, 587.33,
    ];
    const titleBass = [
      130.81, 130.81, 196.0, 196.0, 174.61, 174.61, 196.0, 196.0,
      146.83, 146.83, 196.0, 196.0, 130.81, 130.81, 196.0, 130.81,
    ];

    const raceMelody = [
      659.25, 659.25, 0, 659.25, 0, 523.25, 659.25, 0,
      783.99, 0, 0, 0, 392.0, 0, 0, 0,
      523.25, 0, 0, 392.0, 0, 0, 329.63, 0,
      440.0, 0, 493.88, 0, 466.16, 440.0, 0, 0,
    ];
    const raceBass = [
      164.81, 164.81, 196.0, 164.81, 130.81, 130.81, 196.0, 130.81,
      196.0, 196.0, 246.94, 196.0, 146.83, 146.83, 196.0, 146.83,
    ];

    if (this.bgmMode === 'title') {
      const idx = this.bgmStep % titleMelody.length;
      const mel = titleMelody[idx];
      const bass = titleBass[idx];
      if (mel > 0) this.playTone(mel, 0.14, 'square', 0.055);
      if (bass > 0) this.playTone(bass, 0.14, 'triangle', 0.075);
    } else if (this.bgmMode === 'race') {
      const mel = raceMelody[this.bgmStep % raceMelody.length];
      const bass = raceBass[this.bgmStep % raceBass.length];
      if (mel > 0) this.playTone(mel, 0.11, 'square', 0.05);
      if (bass > 0) this.playTone(bass, 0.11, 'triangle', 0.07);
    }
    this.bgmStep++;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    endFreq?: number,
  ): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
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
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }
}
