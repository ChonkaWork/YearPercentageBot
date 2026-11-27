/**
 * Procedural audio: every sound effect and music track is synthesized at runtime
 * with the Web Audio API. No external assets, fully original.
 */

export type SfxName =
  | 'click'
  | 'hover'
  | 'draw'
  | 'cardPlay'
  | 'hit'
  | 'hitHeavy'
  | 'blockHit'
  | 'block'
  | 'heal'
  | 'buff'
  | 'debuff'
  | 'poison'
  | 'burn'
  | 'death'
  | 'relic'
  | 'gold'
  | 'turn'
  | 'enemyTurn'
  | 'error'
  | 'upgrade'
  | 'boss'
  | 'victory'
  | 'defeat'
  | 'summon'
  | 'map'
  | 'shuffle';

export type MusicTrack = 'menu' | 'map' | 'combat' | 'boss' | 'camp' | 'none';

interface TrackDef {
  root: number;
  /** Chord progression as semitone offsets from root. */
  chords: number[][];
  chordSeconds: number;
  pulse: number | null; // beats per minute for the low drum
  bellChance: number;
  filter: number;
}

const TRACKS: Record<Exclude<MusicTrack, 'none'>, TrackDef> = {
  menu: { root: 50, chords: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]], chordSeconds: 7, pulse: null, bellChance: 0.55, filter: 900 },
  map: { root: 52, chords: [[0, 3, 7], [5, 8, 12], [-2, 2, 5], [3, 7, 10]], chordSeconds: 6, pulse: null, bellChance: 0.45, filter: 1100 },
  camp: { root: 55, chords: [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [-5, -1, 2]], chordSeconds: 8, pulse: null, bellChance: 0.35, filter: 800 },
  combat: { root: 45, chords: [[0, 3, 7], [1, 5, 8], [0, 3, 7], [-2, 1, 5]], chordSeconds: 4, pulse: 76, bellChance: 0.2, filter: 1400 },
  boss: { root: 41, chords: [[0, 3, 6], [1, 4, 8], [0, 3, 7], [-1, 2, 6]], chordSeconds: 3.5, pulse: 96, bellChance: 0.15, filter: 1700 },
};

const SCALE = [0, 2, 3, 5, 7, 8, 10];
const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sfxVolume = 0.7;
  private musicVolume = 0.45;
  private muted = false;
  private currentTrack: MusicTrack = 'none';
  private wantedTrack: MusicTrack = 'none';
  private musicTimer: number | null = null;
  private musicNodes: { stop: (t: number) => void }[] = [];
  private chordIndex = 0;
  private lastSfx: Partial<Record<SfxName, number>> = {};

  /** Must be called from a user gesture before audio can play. */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
      } catch {
        return;
      }
      const ctx = this.ctx;
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.sfxGain = ctx.createGain();
      this.musicGain = ctx.createGain();
      this.reverb = ctx.createConvolver();
      this.reverb.buffer = this.makeImpulse(2.8, 2.2);
      const reverbReturn = ctx.createGain();
      reverbReturn.gain.value = 0.35;
      this.reverb.connect(reverbReturn).connect(this.master);
      this.sfxGain.connect(this.master);
      this.musicGain.connect(this.master);
      this.noiseBuffer = this.makeNoise();
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.wantedTrack !== this.currentTrack) this.startTrack(this.wantedTrack);
  }

  get ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  setVolumes(sfx: number, music: number, muted: boolean): void {
    this.sfxVolume = sfx;
    this.musicVolume = music;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain || !this.master) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 1, t, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume * 0.9, t, 0.05);
    this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.55, t, 0.3);
  }

  private makeNoise(): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private makeImpulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  // ------------------------------------------------------------------ SFX

  private env(gain: GainNode, t: number, attack: number, peak: number, decay: number): void {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  private tone(opts: {
    freq: number;
    to?: number;
    type?: OscillatorType;
    dur: number;
    peak?: number;
    attack?: number;
    delay?: number;
    reverb?: number;
    detune?: number;
  }): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, t);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t + opts.dur);
    if (opts.detune) osc.detune.value = opts.detune;
    const g = ctx.createGain();
    this.env(g, t, opts.attack ?? 0.005, opts.peak ?? 0.3, opts.dur);
    osc.connect(g).connect(this.sfxGain!);
    if (opts.reverb) {
      const send = ctx.createGain();
      send.gain.value = opts.reverb;
      g.connect(send).connect(this.reverb!);
    }
    osc.start(t);
    osc.stop(t + (opts.attack ?? 0.005) + opts.dur + 0.05);
  }

  private noise(opts: {
    dur: number;
    filter: BiquadFilterType;
    freq: number;
    to?: number;
    q?: number;
    peak?: number;
    delay?: number;
    reverb?: number;
    attack?: number;
  }): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = opts.filter;
    f.frequency.setValueAtTime(opts.freq, t);
    if (opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, t + opts.dur);
    f.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    this.env(g, t, opts.attack ?? 0.003, opts.peak ?? 0.3, opts.dur);
    src.connect(f).connect(g).connect(this.sfxGain!);
    if (opts.reverb) {
      const send = ctx.createGain();
      send.gain.value = opts.reverb;
      g.connect(send).connect(this.reverb!);
    }
    src.start(t, Math.random() * 0.5);
    src.stop(t + opts.dur + 0.1);
  }

  play(name: SfxName): void {
    if (!this.ctx || this.muted || this.sfxVolume <= 0 || this.ctx.state !== 'running') return;
    const now = performance.now();
    const last = this.lastSfx[name] ?? 0;
    if (now - last < 35) return; // de-duplicate bursts
    this.lastSfx[name] = now;
    switch (name) {
      case 'click':
        this.tone({ freq: 520, to: 380, type: 'triangle', dur: 0.06, peak: 0.12 });
        break;
      case 'hover':
        this.tone({ freq: 900, to: 1100, type: 'sine', dur: 0.04, peak: 0.03 });
        break;
      case 'draw':
        this.noise({ dur: 0.09, filter: 'bandpass', freq: 2400, to: 4200, q: 1.2, peak: 0.07 });
        break;
      case 'shuffle':
        for (let i = 0; i < 4; i++) this.noise({ dur: 0.06, filter: 'bandpass', freq: 2000 + i * 400, q: 1.5, peak: 0.05, delay: i * 0.05 });
        break;
      case 'cardPlay':
        this.noise({ dur: 0.16, filter: 'bandpass', freq: 900, to: 3200, q: 0.8, peak: 0.14 });
        this.tone({ freq: 220, to: 330, type: 'triangle', dur: 0.12, peak: 0.06 });
        break;
      case 'hit':
        this.noise({ dur: 0.12, filter: 'lowpass', freq: 2600, to: 400, peak: 0.35 });
        this.tone({ freq: 160, to: 55, type: 'sine', dur: 0.18, peak: 0.5 });
        break;
      case 'hitHeavy':
        this.noise({ dur: 0.3, filter: 'lowpass', freq: 3000, to: 200, peak: 0.45, reverb: 0.4 });
        this.tone({ freq: 120, to: 35, type: 'sine', dur: 0.4, peak: 0.7 });
        this.tone({ freq: 70, to: 40, type: 'square', dur: 0.15, peak: 0.08 });
        break;
      case 'blockHit':
        this.tone({ freq: 680, to: 640, type: 'square', dur: 0.06, peak: 0.06 });
        this.tone({ freq: 1340, type: 'sine', dur: 0.35, peak: 0.08, reverb: 0.3 });
        this.noise({ dur: 0.08, filter: 'highpass', freq: 3000, peak: 0.12 });
        break;
      case 'block':
        this.tone({ freq: 440, to: 660, type: 'triangle', dur: 0.18, peak: 0.12, reverb: 0.25 });
        this.tone({ freq: 880, type: 'sine', dur: 0.3, peak: 0.05, delay: 0.03, reverb: 0.3 });
        break;
      case 'heal':
        [0, 4, 7, 12].forEach((s, i) => this.tone({ freq: midiToHz(72 + s), type: 'sine', dur: 0.4, peak: 0.08, delay: i * 0.06, reverb: 0.5 }));
        break;
      case 'buff':
        this.tone({ freq: 300, to: 600, type: 'sawtooth', dur: 0.25, peak: 0.05, reverb: 0.3 });
        this.tone({ freq: 600, to: 900, type: 'sine', dur: 0.3, peak: 0.07, delay: 0.05, reverb: 0.4 });
        break;
      case 'debuff':
        this.tone({ freq: 420, to: 180, type: 'sawtooth', dur: 0.35, peak: 0.05, reverb: 0.4 });
        this.tone({ freq: 445, to: 190, type: 'sawtooth', dur: 0.35, peak: 0.04 });
        break;
      case 'poison':
        for (let i = 0; i < 3; i++) this.tone({ freq: 300 + Math.random() * 200, to: 900, type: 'sine', dur: 0.08, peak: 0.06, delay: i * 0.07 });
        break;
      case 'burn':
        this.noise({ dur: 0.45, filter: 'bandpass', freq: 1200, to: 600, q: 0.6, peak: 0.14 });
        for (let i = 0; i < 5; i++) this.noise({ dur: 0.02, filter: 'highpass', freq: 4000, peak: 0.12, delay: Math.random() * 0.35 });
        break;
      case 'death':
        this.noise({ dur: 0.9, filter: 'lowpass', freq: 1800, to: 120, peak: 0.3, reverb: 0.6, attack: 0.02 });
        this.tone({ freq: 110, to: 30, type: 'sine', dur: 0.9, peak: 0.45 });
        break;
      case 'relic':
        [0, 7, 12, 19].forEach((s, i) => this.tone({ freq: midiToHz(76 + s), type: 'triangle', dur: 0.6, peak: 0.06, delay: i * 0.05, reverb: 0.6 }));
        break;
      case 'gold':
        for (let i = 0; i < 4; i++) this.tone({ freq: 1800 + i * 240, type: 'triangle', dur: 0.12, peak: 0.05, delay: i * 0.045 });
        break;
      case 'turn':
        this.tone({ freq: 196, type: 'sine', dur: 1.2, peak: 0.12, reverb: 0.7, attack: 0.01 });
        this.tone({ freq: 294, type: 'sine', dur: 1.0, peak: 0.06, reverb: 0.7, delay: 0.02 });
        break;
      case 'enemyTurn':
        this.tone({ freq: 98, type: 'sine', dur: 1.0, peak: 0.16, reverb: 0.6 });
        this.tone({ freq: 104, type: 'sine', dur: 1.0, peak: 0.1, reverb: 0.6 });
        break;
      case 'error':
        this.tone({ freq: 180, type: 'square', dur: 0.12, peak: 0.05 });
        this.tone({ freq: 150, type: 'square', dur: 0.12, peak: 0.05, delay: 0.1 });
        break;
      case 'upgrade':
        [0, 5, 9, 12, 17].forEach((s, i) => this.tone({ freq: midiToHz(69 + s), type: 'triangle', dur: 0.35, peak: 0.06, delay: i * 0.05, reverb: 0.5 }));
        break;
      case 'boss':
        this.tone({ freq: 55, type: 'sawtooth', dur: 2.2, peak: 0.16, reverb: 0.8, attack: 0.3 });
        this.tone({ freq: 58.3, type: 'sawtooth', dur: 2.2, peak: 0.12, reverb: 0.8, attack: 0.3 });
        this.noise({ dur: 1.6, filter: 'lowpass', freq: 400, to: 80, peak: 0.2, reverb: 0.8, attack: 0.2 });
        break;
      case 'victory':
        [0, 4, 7, 12, 16].forEach((s, i) => this.tone({ freq: midiToHz(60 + s), type: 'triangle', dur: 1.6, peak: 0.07, delay: i * 0.12, reverb: 0.7 }));
        break;
      case 'defeat':
        [0, -3, -7, -12].forEach((s, i) => this.tone({ freq: midiToHz(57 + s), type: 'sawtooth', dur: 1.8, peak: 0.05, delay: i * 0.3, reverb: 0.8 }));
        break;
      case 'summon':
        this.tone({ freq: 120, to: 480, type: 'sawtooth', dur: 0.6, peak: 0.06, reverb: 0.6 });
        this.noise({ dur: 0.6, filter: 'bandpass', freq: 400, to: 2400, peak: 0.08, reverb: 0.5 });
        break;
      case 'map':
        this.noise({ dur: 0.25, filter: 'bandpass', freq: 1500, to: 800, q: 0.7, peak: 0.08 });
        this.tone({ freq: 330, type: 'triangle', dur: 0.4, peak: 0.05, reverb: 0.5 });
        break;
    }
  }

  // ---------------------------------------------------------------- music

  setMusic(track: MusicTrack): void {
    this.wantedTrack = track;
    if (!this.ctx) return;
    if (track === this.currentTrack) return;
    this.startTrack(track);
  }

  private stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      const t = this.ctx.currentTime;
      for (const n of this.musicNodes) n.stop(t);
    }
    this.musicNodes = [];
  }

  private startTrack(track: MusicTrack): void {
    this.stopMusic();
    this.currentTrack = track;
    if (track === 'none' || !this.ctx) return;
    const def = TRACKS[track];
    this.chordIndex = 0;
    let nextChordAt = this.ctx.currentTime + 0.1;
    let nextBeatAt = this.ctx.currentTime + 0.4;
    const tick = () => {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const horizon = now + 0.6;
      while (nextChordAt < horizon) {
        this.scheduleChord(def, nextChordAt);
        nextChordAt += def.chordSeconds;
      }
      if (def.pulse) {
        const beat = 60 / def.pulse;
        while (nextBeatAt < horizon) {
          this.scheduleDrum(nextBeatAt, Math.round(nextBeatAt / beat) % 4 === 0);
          nextBeatAt += beat;
        }
      }
    };
    tick();
    this.musicTimer = window.setInterval(tick, 250);
  }

  private scheduleChord(def: TrackDef, t: number): void {
    const ctx = this.ctx!;
    const chord = def.chords[this.chordIndex % def.chords.length];
    this.chordIndex++;
    const dur = def.chordSeconds + 1.5;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(def.filter * 0.5, t);
    filter.frequency.linearRampToValueAtTime(def.filter, t + dur * 0.5);
    filter.frequency.linearRampToValueAtTime(def.filter * 0.4, t + dur);
    filter.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.06, t + 1.6);
    g.gain.setValueAtTime(0.06, t + dur - 1.8);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    filter.connect(g).connect(this.musicGain!);
    const send = ctx.createGain();
    send.gain.value = 0.5;
    g.connect(send).connect(this.reverb!);
    const oscs: OscillatorNode[] = [];
    for (const semi of [...chord, chord[0] - 12]) {
      for (const det of [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = semi === chord[0] - 12 ? 'triangle' : 'sawtooth';
        o.frequency.value = midiToHz(def.root + semi);
        o.detune.value = det;
        o.connect(filter);
        o.start(t);
        o.stop(t + dur + 0.1);
        oscs.push(o);
      }
    }
    this.musicNodes.push({
      stop: (when) => {
        g.gain.cancelScheduledValues(when);
        g.gain.setTargetAtTime(0.0001, when, 0.4);
        for (const o of oscs) {
          try {
            o.stop(when + 2);
          } catch {
            /* already stopped */
          }
        }
      },
    });
    if (this.musicNodes.length > 12) this.musicNodes.splice(0, this.musicNodes.length - 12);
    // sparse bell melody
    const bells = Math.floor(def.chordSeconds / 1.5);
    for (let i = 0; i < bells; i++) {
      if (Math.random() > def.bellChance) continue;
      const deg = SCALE[Math.floor(Math.random() * SCALE.length)];
      const when = t + 0.5 + i * 1.5 + Math.random() * 0.4;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = midiToHz(def.root + 24 + deg);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, when);
      bg.gain.exponentialRampToValueAtTime(0.035, when + 0.01);
      bg.gain.exponentialRampToValueAtTime(0.0001, when + 2.4);
      o.connect(bg).connect(this.musicGain!);
      const s2 = ctx.createGain();
      s2.gain.value = 0.8;
      bg.connect(s2).connect(this.reverb!);
      o.start(when);
      o.stop(when + 2.5);
    }
  }

  private scheduleDrum(t: number, accent: boolean): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(accent ? 90 : 70, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(accent ? 0.22 : 0.11, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g).connect(this.musicGain!);
    o.start(t);
    o.stop(t + 0.6);
  }
}

export const audio = new AudioEngine();
