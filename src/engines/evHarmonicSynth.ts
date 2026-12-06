/**
 * Web Audio API Dual-Motor 800V SiC Harmonic Whine Synthesizer.
 * Produces a refined, Porsche-Taycan / Rimac-inspired electric propulsion harmonic sweep
 * using velocity-tracked sine + triangle oscillators routed through a lowpass filter.
 *
 * Strictly user-gesture gated and safely no-op when AudioContext is unavailable
 * (e.g., headless browsers, SSR, or Vitest Node environments).
 */
export class EvHarmonicSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private fundamentalOsc: OscillatorNode | null = null;
  private harmonicOsc: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private active = false;
  private muted = false;
  private externalPaused = false;
  private lastGainLevel = 0.085;

  public isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    const win = window as Window & { webkitAudioContext?: typeof AudioContext };
    return Boolean(window.AudioContext || win.webkitAudioContext);
  }

  public isActive(): boolean {
    return this.active;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isExternalPaused(): boolean {
    return this.externalPaused;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      const target = muted || this.externalPaused ? 0.0001 : this.lastGainLevel;
      this.masterGain.gain.setTargetAtTime(target, now, 0.05);
    }
  }

  /**
   * Synchronize audio engine with background WebGL pause lifecycle
   * (`tvt:pause-bg-webgl`, `document.hidden`, Docs drawer open, or offscreen viewport).
   */
  public setExternalPaused(paused: boolean): void {
    const next = Boolean(paused);
    if (this.externalPaused === next) return;
    this.externalPaused = next;

    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      if (next) {
        if (this.masterGain) {
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setTargetAtTime(0.0001, now, 0.03);
        }
        if (this.ctx.state === 'running' && typeof this.ctx.suspend === 'function') {
          void this.ctx.suspend().catch(() => {
            // Safe no-op in restricted browser/headless contexts
          });
        }
      } else if (this.active && !this.muted) {
        if (this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
          void this.ctx.resume().catch(() => {
            // Ignore autoplay restriction errors gracefully
          });
        }
        if (this.masterGain) {
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setTargetAtTime(this.lastGainLevel, now, 0.05);
        }
      }
    } catch {
      // Safe no-op
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.isSupported()) return null;
    try {
      if (!this.ctx) {
        const win = window as Window & { webkitAudioContext?: typeof AudioContext };
        const Ctor = window.AudioContext || win.webkitAudioContext;
        if (!Ctor) return null;
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Ignore autoplay restriction errors gracefully
        });
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public start(): void {
    if (this.muted || this.active) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.Q.setValueAtTime(2.6, now);

      const masterGain = ctx.createGain();
      const initialGain = this.externalPaused ? 0.0001 : this.lastGainLevel;
      masterGain.gain.setValueAtTime(0.0001, now);
      if (!this.externalPaused) {
        masterGain.gain.linearRampToValueAtTime(initialGain, now + 0.14);
      }

      const fundamentalOsc = ctx.createOscillator();
      fundamentalOsc.type = 'sine';
      fundamentalOsc.frequency.setValueAtTime(92, now);

      const harmonicOsc = ctx.createOscillator();
      harmonicOsc.type = 'triangle';
      harmonicOsc.frequency.setValueAtTime(230, now);
      const harmonicGain = ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.28, now);

      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(48, now);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.35, now);

      fundamentalOsc.connect(filter);
      harmonicOsc.connect(harmonicGain);
      harmonicGain.connect(filter);
      subOsc.connect(subGain);
      subGain.connect(filter);

      filter.connect(masterGain);
      masterGain.connect(ctx.destination);

      fundamentalOsc.start(now);
      harmonicOsc.start(now);
      subOsc.start(now);

      this.filter = filter;
      this.masterGain = masterGain;
      this.fundamentalOsc = fundamentalOsc;
      this.harmonicOsc = harmonicOsc;
      this.subOsc = subOsc;
      this.active = true;
    } catch {
      this.active = false;
    }
  }

  public updateTelemetry(speedKmh: number, accelerationG: number): void {
    if (!this.active || !this.ctx || !this.fundamentalOsc || !this.harmonicOsc || !this.subOsc || !this.filter) {
      return;
    }
    try {
      const now = this.ctx.currentTime;
      const normSpeed = Math.max(0, Math.min(1, speedKmh / 260));
      const normG = Math.max(0, Math.min(1.5, accelerationG));

      // Smooth dual-motor SiC inverter pitch rise (92 Hz -> 520 Hz fundamental; 2.5x harmonic)
      const baseFreq = 92 + normSpeed * 428 + normG * 46;
      const harmonicFreq = baseFreq * 2.48;
      const subFreq = 46 + normSpeed * 78;
      const cutoffHz = 360 + normSpeed * 2100 + normG * 420;

      this.fundamentalOsc.frequency.setTargetAtTime(baseFreq, now, 0.04);
      this.harmonicOsc.frequency.setTargetAtTime(harmonicFreq, now, 0.04);
      this.subOsc.frequency.setTargetAtTime(subFreq, now, 0.05);
      this.filter.frequency.setTargetAtTime(cutoffHz, now, 0.04);

      if (this.masterGain) {
        const gainLevel = Math.min(0.11, 0.045 + normSpeed * 0.04 + normG * 0.025);
        this.lastGainLevel = gainLevel;
        if (!this.muted && !this.externalPaused) {
          this.masterGain.gain.setTargetAtTime(gainLevel, now, 0.05);
        }
      }
    } catch {
      // Safe no-op
    }
  }

  public stop(): void {
    if (!this.active || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      if (this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.0001, now, 0.06);
      }
      const fOsc = this.fundamentalOsc;
      const hOsc = this.harmonicOsc;
      const sOsc = this.subOsc;

      window.setTimeout(() => {
        try {
          fOsc?.stop();
          hOsc?.stop();
          sOsc?.stop();
          fOsc?.disconnect();
          hOsc?.disconnect();
          sOsc?.disconnect();
        } catch {
          // Ignore already stopped oscillators
        }
      }, 240);
    } catch {
      // Ignore cleanup errors
    } finally {
      this.fundamentalOsc = null;
      this.harmonicOsc = null;
      this.subOsc = null;
      this.filter = null;
      this.masterGain = null;
      this.active = false;
    }
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {
        // Ignore close errors
      });
      this.ctx = null;
    }
  }
}
