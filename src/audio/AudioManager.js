// All audio here is synthesized at runtime with the Web Audio API - no
// external/commercial audio files are used anywhere in the project.
const MUSIC_PATTERNS = {
  menu: { notes: [196, 220, 246, 220, 261, 220, 246, 196], tempo: 220, wave: 'triangle' },
  fight: { notes: [110, 110, 146, 110, 164, 146, 110, 98, 110, 110, 146, 174, 164, 146, 130, 98], tempo: 130, wave: 'square' },
  select: { notes: [220, 246, 261, 293, 261, 246], tempo: 190, wave: 'triangle' }
};

export class AudioManager {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicPlaying = false;
    this.musicTimer = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.settings.musicVolume;
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.settings.sfxVolume;
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setMusicVolume(v) {
    this.settings.musicVolume = v;
    if (this.musicGain) this.musicGain.gain.value = v;
  }

  setSfxVolume(v) {
    this.settings.sfxVolume = v;
    if (this.sfxGain) this.sfxGain.gain.value = v;
  }

  tone({ freq, duration, type = 'sine', gain = 0.3, slideTo = null, delay = 0 }) {
    this.ensureContext();
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(slideTo, 1), t0 + duration);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  noise({ duration = 0.15, gain = 0.3 }) {
    this.ensureContext();
    const size = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start();
  }

  sfx(name) {
    switch (name) {
      case 'punch':
        this.noise({ duration: 0.05, gain: 0.16 });
        this.tone({ freq: 420, slideTo: 180, duration: 0.06, type: 'triangle', gain: 0.12 });
        break;
      case 'kick':
        this.noise({ duration: 0.09, gain: 0.2 });
        this.tone({ freq: 300, slideTo: 120, duration: 0.11, type: 'triangle', gain: 0.15 });
        break;
      case 'heavy':
        this.noise({ duration: 0.14, gain: 0.26 });
        this.tone({ freq: 200, slideTo: 70, duration: 0.18, type: 'sawtooth', gain: 0.16 });
        break;
      case 'whiff':
        this.noise({ duration: 0.08, gain: 0.14 });
        break;
      case 'jump':
        this.tone({ freq: 260, slideTo: 520, duration: 0.08, type: 'sine', gain: 0.1 });
        break;
      case 'dash':
        this.noise({ duration: 0.12, gain: 0.16 });
        break;
      case 'special':
        this.tone({ freq: 380, slideTo: 1100, duration: 0.18, type: 'sawtooth', gain: 0.18 });
        break;
      case 'projectile':
        this.tone({ freq: 900, slideTo: 260, duration: 0.3, type: 'sawtooth', gain: 0.18 });
        this.tone({ freq: 1400, slideTo: 500, duration: 0.2, type: 'square', gain: 0.08 });
        break;
      case 'super':
        this.tone({ freq: 120, slideTo: 960, duration: 0.55, type: 'sawtooth', gain: 0.3 });
        this.tone({ freq: 240, slideTo: 1920, duration: 0.5, type: 'square', gain: 0.12 });
        break;
      case 'grab':
        this.noise({ duration: 0.08, gain: 0.3 });
        this.tone({ freq: 160, duration: 0.1, type: 'square', gain: 0.18 });
        break;
      case 'slam':
        this.noise({ duration: 0.35, gain: 0.55 });
        this.tone({ freq: 110, slideTo: 35, duration: 0.4, type: 'sine', gain: 0.5 });
        break;
      case 'fall':
        this.noise({ duration: 0.14, gain: 0.25 });
        this.tone({ freq: 90, slideTo: 45, duration: 0.15, type: 'sine', gain: 0.3 });
        break;
      case 'tag':
        this.tone({ freq: 520, slideTo: 1040, duration: 0.14, type: 'square', gain: 0.18 });
        this.noise({ duration: 0.1, gain: 0.18 });
        break;
      case 'taunt':
        this.tone({ freq: 196, duration: 0.18, type: 'sawtooth', gain: 0.2 });
        this.tone({ freq: 294, duration: 0.28, type: 'sawtooth', gain: 0.2, delay: 0.14 });
        break;
      case 'roar':
        this.noise({ duration: 0.5, gain: 0.45 });
        this.tone({ freq: 160, slideTo: 60, duration: 0.55, type: 'sawtooth', gain: 0.35 });
        break;
      case 'armor':
        this.tone({ freq: 220, slideTo: 180, duration: 0.12, type: 'square', gain: 0.22 });
        break;
      case 'block':
        this.tone({ freq: 650, slideTo: 420, duration: 0.08, type: 'triangle', gain: 0.25 });
        break;
      case 'hit':
        this.noise({ duration: 0.18, gain: 0.5 });
        break;
      case 'select':
        this.tone({ freq: 440, duration: 0.07, type: 'square', gain: 0.25 });
        break;
      case 'confirm':
        this.tone({ freq: 660, slideTo: 880, duration: 0.15, type: 'square', gain: 0.3 });
        break;
      case 'back':
        this.tone({ freq: 320, slideTo: 200, duration: 0.1, type: 'square', gain: 0.22 });
        break;
      case 'ko':
        this.tone({ freq: 220, slideTo: 40, duration: 0.8, type: 'sawtooth', gain: 0.4 });
        break;
      case 'round':
        this.tone({ freq: 523, duration: 0.18, type: 'square', gain: 0.3 });
        break;
      default:
        break;
    }
  }

  startMusic(pattern = 'menu') {
    this.ensureContext();
    this.stopMusic();
    this.musicPlaying = true;
    this.musicStep = 0;
    this.currentPattern = pattern;
    this.scheduleMusicStep();
  }

  scheduleMusicStep() {
    if (!this.musicPlaying) return;
    const def = MUSIC_PATTERNS[this.currentPattern] || MUSIC_PATTERNS.menu;
    const note = def.notes[this.musicStep % def.notes.length];
    this.tone({ freq: note, duration: def.tempo / 1000 + 0.05, type: def.wave, gain: 0.08 });
    if (this.musicStep % 4 === 0) {
      this.tone({ freq: note / 2, duration: def.tempo / 500, type: 'sine', gain: 0.07 });
    }
    this.musicStep += 1;
    this.musicTimer = setTimeout(() => this.scheduleMusicStep(), def.tempo);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.musicTimer) clearTimeout(this.musicTimer);
    this.musicTimer = null;
  }
}
