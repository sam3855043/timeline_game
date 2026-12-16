/**
 * Procedural Web Audio synthesizer for arcade sound effects.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
  }

  playTone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.14) {
    if (this.muted || !this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playLaneSwitch() {
    this.playTone(260, 410, 0.08, 'triangle', 0.08);
  }

  playJump() {
    this.playTone(240, 620, 0.16, 'sine', 0.13);
  }

  playDuck() {
    this.playTone(340, 140, 0.11, 'triangle', 0.09);
  }

  playOrb(combo = 1) {
    const pitchBoost = Math.min(combo, 10) * 45;
    this.playTone(540 + pitchBoost, 960 + pitchBoost, 0.13, 'sine', 0.14);
  }

  playShieldPickup() {
    this.playTone(360, 720, 0.14, 'triangle', 0.14);
    setTimeout(() => this.playTone(540, 1080, 0.2, 'sine', 0.13), 70);
  }

  playShieldBreak() {
    this.playTone(620, 110, 0.28, 'sawtooth', 0.15);
  }

  playCrash() {
    this.playTone(180, 35, 0.42, 'sawtooth', 0.2);
    this.playTone(110, 28, 0.5, 'square', 0.12);
  }

  playMilestone() {
    this.playTone(523.25, 659.25, 0.12, 'triangle', 0.12);
    setTimeout(() => this.playTone(659.25, 1046.5, 0.22, 'triangle', 0.12), 110);
  }
}
