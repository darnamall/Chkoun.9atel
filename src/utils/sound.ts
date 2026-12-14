class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  playTurnStart() {
    this.tone(440, 0.14, 'triangle', 0.07, 0);
    this.tone(587.33, 0.18, 'triangle', 0.07, 0.08);
  }

  playObjectionBuzzer() {
    this.tone(330, 0.12, 'sawtooth', 0.06, 0);
    this.tone(493.88, 0.24, 'triangle', 0.09, 0.07);
  }

  playClueReveal() {
    this.tone(523.25, 0.12, 'sine', 0.07, 0);
    this.tone(659.25, 0.18, 'sine', 0.07, 0.09);
  }

  playElimination() {
    this.tone(220, 0.22, 'sawtooth', 0.07, 0);
    this.tone(146.83, 0.35, 'sawtooth', 0.07, 0.14);
  }

  playVictory() {
    this.tone(523.25, 0.14, 'triangle', 0.08, 0);
    this.tone(659.25, 0.14, 'triangle', 0.08, 0.1);
    this.tone(783.99, 0.16, 'triangle', 0.08, 0.2);
    this.tone(1046.5, 0.38, 'triangle', 0.09, 0.32);
  }
}

export const soundEngine = new SoundEngine();
