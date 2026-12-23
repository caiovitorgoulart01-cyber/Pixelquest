// Retro Game Boy / chiptune sound effects using Web Audio API

class RetroSoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.08,
    delay = 0,
    slideTo?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  step() {
    this.tone(150, 0.04, 'triangle', 0.04, 0, 95);
  }

  click() {
    this.tone(520, 0.045, 'square', 0.05, 0, 680);
  }

  dice() {
    this.tone(320, 0.04, 'square', 0.05, 0);
    this.tone(440, 0.04, 'square', 0.05, 0.045);
    this.tone(580, 0.05, 'triangle', 0.06, 0.09);
  }

  slash() {
    this.tone(360, 0.09, 'sawtooth', 0.08, 0, 90);
    this.tone(240, 0.06, 'square', 0.05, 0.03, 70);
  }

  spell() {
    this.tone(420, 0.08, 'triangle', 0.07, 0, 780);
    this.tone(620, 0.14, 'square', 0.06, 0.06, 980);
  }

  crit() {
    this.tone(523, 0.07, 'square', 0.08, 0);
    this.tone(659, 0.07, 'square', 0.08, 0.06);
    this.tone(1046, 0.16, 'square', 0.09, 0.12);
  }

  miss() {
    this.tone(210, 0.1, 'triangle', 0.06, 0, 110);
  }

  enemyHit() {
    this.tone(160, 0.11, 'sawtooth', 0.09, 0, 62);
  }

  heal() {
    this.tone(440, 0.07, 'triangle', 0.07, 0);
    this.tone(554, 0.07, 'triangle', 0.07, 0.07);
    this.tone(659, 0.14, 'triangle', 0.08, 0.14);
  }

  loot() {
    this.tone(587, 0.06, 'square', 0.07, 0);
    this.tone(880, 0.14, 'square', 0.08, 0.065);
  }

  encounter() {
    const notes = [260, 310, 260, 390, 520];
    notes.forEach((n, i) => {
      this.tone(n, 0.065, 'square', 0.07, i * 0.065);
    });
  }

  levelUp() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      this.tone(n, i === 3 ? 0.25 : 0.09, 'square', 0.08, i * 0.09);
    });
  }

  defeat() {
    const notes = [330, 294, 247, 196];
    notes.forEach((n, i) => {
      this.tone(n, 0.16, 'sawtooth', 0.07, i * 0.15);
    });
  }
}

export const sound = new RetroSoundEngine();
