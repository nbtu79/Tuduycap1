// Lightweight Web Audio API sound synthesizer (no external assets required)
window.SoundFX = {
  enabled: true,
  ctx: null,

  init() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  },

  playTone(freq, duration = 0.12, type = 'sine', delay = 0, gainVal = 0.14) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  },

  click() {
    this.playTone(520, 0.06, 'triangle', 0, 0.08);
  },

  correct() {
    this.playTone(523.25, 0.12, 'sine', 0, 0.14); // C5
    this.playTone(659.25, 0.12, 'sine', 0.09, 0.14); // E5
    this.playTone(783.99, 0.22, 'sine', 0.18, 0.16); // G5
  },

  wrong() {
    this.playTone(300, 0.15, 'triangle', 0, 0.11);
    this.playTone(240, 0.22, 'triangle', 0.12, 0.11);
  },

  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === 3 ? 0.38 : 0.13, 'triangle', idx * 0.1, 0.15);
    });
  },

  chestOpen() {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'sine', idx * 0.08, 0.16);
    });
  }
};
