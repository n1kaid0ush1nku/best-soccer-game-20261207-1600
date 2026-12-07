// Synthesised sound, no audio files. One job: every sound the game makes,
// built from WebAudio oscillators and filtered noise so the game ships
// zero audio assets and still kicks, whistles and cheers.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  /** Create the context on first user gesture; safe to call any time. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch { /* sound is decoration; never break the game */ }
  }

  _noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(t);
    } catch { /* sound is decoration; never break the game */ }
  }

  /** Boot thump when a foot meets the ball; louder with more power. */
  kick(power) {
    this.ensure();
    this._tone(150 + power * 60, 0.09, 'sine', 0.35 + power * 0.4, 55);
    this._noise(0.06, 0.12 + power * 0.15, 900);
  }

  /** Short click for menu buttons. */
  click() {
    this.ensure();
    this._tone(660, 0.06, 'triangle', 0.18);
  }

  /** Referee's whistle: one blast, or two for full time. */
  whistle(blasts = 1) {
    this.ensure();
    for (let i = 0; i < blasts; i++) {
      const delay = i * 0.45;
      if (!this.ctx || this.muted) return;
      try {
        const t = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2350, t);
        osc.frequency.setValueAtTime(2650, t + 0.08);
        osc.frequency.setValueAtTime(2350, t + 0.16);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
        g.gain.setValueAtTime(0.16, t + 0.28);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.4);
      } catch { /* never break the game */ }
    }
  }

  /** The crowd roars when the ball crosses the line. */
  cheer() {
    this.ensure();
    this._noise(1.6, 0.5, 700);
    this._noise(1.2, 0.3, 1400);
    this._tone(392, 0.5, 'sawtooth', 0.06, 523);
  }

  /** A soft groan when a shot is saved or flies wide. */
  groan() {
    this.ensure();
    this._noise(0.7, 0.2, 420);
  }
}
