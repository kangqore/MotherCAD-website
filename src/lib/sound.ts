"use client";
// Procedural sound engine (Web Audio). No audio files: every sound is synthesised.
// Browsers only allow audio after a user gesture, so it starts muted until the
// visitor presses the SOUND button.

type Listener = (on: boolean) => void;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private humGain: GainNode | null = null;
  private sizzleGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private listeners = new Set<Listener>();
  private crackleTimer: ReturnType<typeof setInterval> | null = null;
  private level = 0;
  enabled = false;

  subscribe(fn: Listener) {
    this.listeners.add(fn);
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

    // Laser hum: detuned saws + sub square + faint high whine, through a lowpass
    const humGain = ctx.createGain();
    humGain.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1100;
    lp.Q.value = 6;
    lp.connect(humGain).connect(master);
    const voices: [OscillatorType, number, number][] = [
      ["sawtooth", 110, 0.18],
      ["sawtooth", 110.7, 0.18],
      ["square", 55, 0.1],
      ["sine", 3400, 0.025],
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
    lfo.frequency.value = 5.5;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(lp.frequency);
    lfo.start();

    // Sizzle: looping noise through a bandpass; gain is "crackled" randomly
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 5200;
    bp.Q.value = 0.9;
    const sizzleGain = ctx.createGain();
    sizzleGain.gain.value = 0;
    src.connect(bp).connect(sizzleGain).connect(master);
    src.start();

    this.ctx = ctx;
    this.master = master;
    this.humGain = humGain;
    this.sizzleGain = sizzleGain;
    this.noise = buf;

    this.crackleTimer = setInterval(() => {
      if (!this.ctx || !this.sizzleGain) return;
      const now = this.ctx.currentTime;
      const base = this.level * 0.22;
      const spike = this.level > 0.05 && Math.random() < 0.45 ? base * (1.5 + Math.random() * 2.5) : base;
      this.sizzleGain.gain.cancelScheduledValues(now);
      this.sizzleGain.gain.setTargetAtTime(spike, now, 0.008);
      this.sizzleGain.gain.setTargetAtTime(base, now + 0.03, 0.02);
    }, 45);
  }

  async enable() {
    if (!this.ctx) this.build();
    await this.ctx!.resume();
    this.master!.gain.setTargetAtTime(0.55, this.ctx!.currentTime, 0.15);
    this.enabled = true;
    this.listeners.forEach((l) => l(true));
    this.click();
  }

  disable() {
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.1);
    this.enabled = false;
    this.listeners.forEach((l) => l(false));
  }

  toggle() {
    return this.enabled ? this.disable() : this.enable();
  }

  /** 0..1 — how hard the laser is firing right now. Safe to call every frame. */
  laser(level: number) {
    const v = Math.max(0, Math.min(1, level));
    if (Math.abs(v - this.level) < 0.01) return;
    this.level = v;
    if (!this.ctx || !this.humGain || !this.enabled) return;
    this.humGain.gain.setTargetAtTime(v * 0.35, this.ctx.currentTime, 0.06);
  }

  click() {
    if (!this.ctx || !this.master || !this.enabled) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(1900, t);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.05);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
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
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    s.connect(f).connect(g).connect(this.master);
    s.start(t);
    s.stop(t + 0.65);
  }
}

export const sound = typeof window !== "undefined" ? new SoundEngine() : (null as unknown as SoundEngine);
