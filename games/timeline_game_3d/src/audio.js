export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  play(type) {
    if (!this.enabled) return;
    try {
      this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const seq =
        type === 'good'
          ? [523, 659, 784]
          : type === 'bad'
            ? [220, 165]
            : type === 'flip'
              ? [440, 660]
              : type === 'place'
                ? [340, 460]
                : [620];

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.type = 'sine';

      const base = this.ctx.currentTime;
      seq.forEach((freq, i) => {
        const t = base + i * 0.11;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      });

      osc.start(base);
      osc.stop(base + seq.length * 0.12 + 0.02);
    } catch {
      // Ignore audio failures when blocked by browser autoplay policy
    }
  }
}
