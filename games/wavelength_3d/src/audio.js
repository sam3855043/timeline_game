/**
 * Procedural Web Audio synthesizer for mechanical dial clicks, shutter motion, and scoring chimes.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastTickAt = 0;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  ensureCtx() {
    if (!this.enabled) return null;
    try {
      this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  playTone(f1, f2, dur, type = 'sine', peak = 0.09, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, f2), now + dur);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playDialTick() {
    const now = performance.now();
    if (now - this.lastTickAt < 35) return;
    this.lastTickAt = now;
    this.playTone(950, 420, 0.025, 'triangle', 0.045);
  }

  playShutter(opening = true) {
    if (opening) {
      this.playTone(210, 460, 0.16, 'triangle', 0.08);
    } else {
      this.playTone(420, 170, 0.15, 'triangle', 0.08);
    }
  }

  playSpin() {
    for (let i = 0; i < 6; i++) {
      this.playTone(620 - i * 45, 340, 0.04, 'triangle', 0.04, i * 0.055);
    }
  }

  playTokenPlace() {
    this.playTone(320, 520, 0.09, 'sine', 0.09);
  }

  playScore(points) {
    if (points === 4) {
      // Bullseye fanfare!
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playTone(f, f * 1.02, 0.18, 'triangle', 0.11, i * 0.09);
      });
    } else if (points >= 2) {
      [440, 554.37, 659.25].forEach((f, i) => {
        this.playTone(f, f, 0.15, 'sine', 0.09, i * 0.09);
      });
    } else {
      this.playTone(220, 145, 0.24, 'sawtooth', 0.07);
    }
  }
}
