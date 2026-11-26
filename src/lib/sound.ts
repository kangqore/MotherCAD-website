"use client";
// Procedural sound engine (Web Audio). No audio files: every sound is synthesised.
// Sound is ON by default. Browsers only allow audio after a user gesture, so it starts at the visitor's
// first click, tap or key press anywhere. The SOUND button turns it off/on; the choice is remembered.

type Listener = (on: boolean) => void;

/**
 * Background music: a licensed track at public/audio/background.mp3 (not committed until it is licensed).
 * Volumes are on one scale where the sound effects are 100: the music plays at 40. If the file is missing,
 * the effects still work and the music is simply silent.
 */
const MUSIC_URL = "/audio/background.mp3";
const MUSIC_VOLUME = 40 / 100;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private humGain: GainNode | null = null;
  private sizzleGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private listeners = new Set<Listener>();
  private crackleTimer: ReturnType<typeof setInterval> | null = null;
  private level = 0;
  private music: HTMLAudioElement | null = null;
  private musicGain: GainNode | null = null;
  enabled = false;
  /** the visitor's choice (on unless they turned it off before) */
  wanted = true;

  constructor() {
    try { this.wanted = localStorage.getItem("mothercad-sound") !== "off"; } catch { /* storage blocked: keep default */ }
    // Every gesture browsers accept as permission (scrolling is not one) starts the sound, synchronously,
    // until it is actually running. Clicks on the SOUND button itself are handled by the button.
    const GESTURES = ["pointerdown", "pointerup", "click", "touchend", "keydown"];
    const unlock = (e: Event) => {
      if ((e.target as Element | null)?.closest?.("[data-sound-toggle]")) return;
      if (!this.wanted) return;
      this.enable();
      if (this.ctx?.state === "running") GESTURES.forEach((ev) => window.removeEventListener(ev, unlock, true));
    };
    GESTURES.forEach((ev) => window.addEventListener(ev, unlock, true));
    // Some browsers allow sound without a gesture (e.g. a site you visit often): try straight away.
    if (this.wanted) setTimeout(() => this.enable(), 0);
  }

  private save() {
    try { localStorage.setItem("mothercad-sound", this.wanted ? "on" : "off"); } catch { /* ignore */ }
  }

  /** subscribers get the visitor's choice right away and on every change */
  subscribe(fn: Listener) {
    this.listeners.add(fn);
    fn(this.wanted);
    return () => this.listeners.delete(fn);
  }

  private build() {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);

    // White-noise buffer shared by sizzle / whoosh
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Laser hum: a soft, rounded tone (sines and a gentle triangle, no buzzy saws or high whine), like the
    // quiet whirr of a galvo head, through a gentle lowpass with no resonance
    const humGain = ctx.createGain();
    humGain.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 700;
    lp.Q.value = 0.5;
    lp.connect(humGain).connect(master);
    const voices: [OscillatorType, number, number][] = [
      ["sine", 196, 0.3],
      ["sine", 196.6, 0.22],
      ["triangle", 98, 0.16],
      ["sine", 392, 0.06],
    ];
    for (const [type, f, g] of voices) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og).connect(lp);
      o.start();
    }
    // slow wobble on the filter for a living, electrical feel
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.8;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain).connect(lp.frequency);
    lfo.start();

    // Sizzle: looping noise through a bandpass; gain is "crackled" randomly
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1800; // soft breathy "air" of the marking plume instead of a sharp hiss
    bp.Q.value = 0.6;
    const sizzleGain = ctx.createGain();
    sizzleGain.gain.value = 0;
    src.connect(bp).connect(sizzleGain).connect(master);
    src.start();

    // music runs beside the effects, not through their master gain, so its level is set on its own
    const musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(ctx.destination);
    const music = new Audio(MUSIC_URL);
    music.loop = true;
    music.preload = "auto";
    music.addEventListener("error", () => { this.music = null; }); // no file yet: effects only
    ctx.createMediaElementSource(music).connect(musicGain);
    this.music = music;
    this.musicGain = musicGain;

    this.ctx = ctx;
    this.master = master;
    this.humGain = humGain;
    this.sizzleGain = sizzleGain;
    this.noise = buf;

    this.crackleTimer = setInterval(() => {
      if (!this.ctx || !this.sizzleGain) return;
      const now = this.ctx.currentTime;
      const base = this.level * 0.07;
      this.sizzleGain.gain.cancelScheduledValues(now);
      this.sizzleGain.gain.setTargetAtTime(base, now, 0.05);
      if (this.level > 0.05 && Math.random() < 0.3) this.tick(0.35 * this.level);
    }, 45);
  }

  /** synchronous on purpose: browsers only allow audio to start inside the gesture's own call */
  enable() {
    this.wanted = true;
    this.save();
    if (!this.ctx) this.build();
    void this.ctx!.resume();
    // effects at 100 → master 0.55; music at 40 on the same scale
    this.master!.gain.setTargetAtTime(0.55, this.ctx!.currentTime, 0.15);
    this.musicGain!.gain.setTargetAtTime(0.55 * MUSIC_VOLUME, this.ctx!.currentTime, 0.6);
    this.music?.play().catch(() => {}); // blocked before a gesture: retried on the next one
    this.enabled = true;
    this.listeners.forEach((l) => l(true));
    this.click();
  }

  disable() {
    this.wanted = false;
    this.save();
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.1);
    if (this.ctx && this.musicGain) this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    const m = this.music;
    if (m) setTimeout(() => { if (!this.enabled) m.pause(); }, 900);
    this.enabled = false;
    this.listeners.forEach((l) => l(false));
  }

  toggle() {
    return this.wanted ? this.disable() : this.enable();
  }

  /** 0..1 — how hard the laser is firing right now. Safe to call every frame. */
  laser(level: number) {
    const v = Math.max(0, Math.min(1, level));
    if (Math.abs(v - this.level) < 0.01) return;
    this.level = v;
    if (!this.ctx || !this.humGain || !this.enabled) return;
    this.humGain.gain.setTargetAtTime(v * 0.28, this.ctx.currentTime, 0.12);
  }

  /** one short crackle tick while marking */
  private tick(vol: number) {
    if (!this.ctx || !this.master || !this.noise) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 2200 + Math.random() * 1800;
    f.Q.value = 2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random() * 1.5);
    s.stop(t + 0.04);
  }

  click() {
    if (!this.ctx || !this.master || !this.enabled) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(1900, t);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.05);
    g.gain.setValueAtTime(0.7, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.08);
  }

  /** soft airy sweep used between chapters */
  whoosh() {
    if (!this.ctx || !this.master || !this.noise || !this.enabled) return;
    const t = this.ctx.currentTime;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(2400, t + 0.45);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.75, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + 0.65);
  }
}

export const sound = typeof window !== "undefined" ? new SoundEngine() : (null as unknown as SoundEngine);
