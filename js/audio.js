// Exciting Web Audio API synthesizer + Bilingual Speech Synthesis for Kids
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

  playTone(freq, duration = 0.12, type = 'sine', delay = 0, gainVal = 0.15) {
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
    this.playTone(540, 0.055, 'triangle', 0, 0.09);
  },

  correct(combo = 1) {
    // Pitch rises with combo streak to excite kids!
    const boost = Math.min(combo - 1, 5) * 45;
    this.playTone(523.25 + boost, 0.11, 'sine', 0, 0.15);
    this.playTone(659.25 + boost, 0.11, 'sine', 0.08, 0.15);
    this.playTone(783.99 + boost, 0.22, 'triangle', 0.16, 0.18);
    if (combo >= 2) {
      this.playTone(1046.5 + boost, 0.26, 'sine', 0.24, 0.16);
    }
  },

  wrong() {
    this.playTone(310, 0.13, 'triangle', 0, 0.1);
    this.playTone(245, 0.2, 'triangle', 0.11, 0.1);
  },

  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === 4 ? 0.42 : 0.12, 'triangle', idx * 0.09, 0.16);
    });
  },

  chestOpen() {
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.2, 'sine', idx * 0.07, 0.17);
    });
  },

  currentAudio: null,

  speak(viText, enText, lang = 'bi') {
    if (!this.enabled) return;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio = null;
    }

    const clean = (s) => String(s || '').replace(/[^\p{L}\p{N}\s.,?!+\-×÷=<>%:/()]/gu, ' ').trim();
    const viClean = clean(viText);
    const enClean = clean(enText);

    const speakEn = () => {
      if (!enClean || !('speechSynthesis' in window)) return;
      const uEn = new SpeechSynthesisUtterance(enClean);
      uEn.lang = 'en-US';
      uEn.rate = 0.92;
      window.speechSynthesis.speak(uEn);
    };

    const needVi = (lang === 'vi' || lang === 'bi') && viClean;
    const needEn = (lang === 'en' || lang === 'bi') && enClean;

    if (!needVi) {
      if (needEn) speakEn();
      return;
    }

    // Check if browser/OS has a Vietnamese voice installed (e.g. Edge Natural, Android, macOS)
    const voices = ('speechSynthesis' in window) ? window.speechSynthesis.getVoices() : [];
    const viVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('vi'));

    if (viVoice) {
      const uVi = new SpeechSynthesisUtterance(viClean);
      uVi.voice = viVoice;
      uVi.lang = viVoice.lang;
      uVi.rate = 0.95;
      if (needEn) uVi.onend = speakEn;
      window.speechSynthesis.speak(uVi);
    } else {
      // Fallback for Windows browsers without local vi-VN voice pack
      const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=vi&q=${encodeURIComponent(viClean.slice(0, 180))}`;
      const audio = new Audio(ttsUrl);
      this.currentAudio = audio;
      if (needEn) {
        audio.onended = speakEn;
        audio.onerror = speakEn;
      }
      audio.play().catch(() => {
        if (needEn) speakEn();
      });
    }
  }
};
