// Shared, mutable story state — written by scroll/UI, read every frame by the 3D scenes.
export type StoryState = {
  /** chapter float: 0..N (chapter i spans i..i+1) */
  cf: number;
  name: string;
  nameStamp: number; // performance.now() when a new name was submitted
  industry: number;
  industryStamp: number;
  product: number;
  jewel: number;
  machine: number;
  feature: number;
  source: number;
  ui: number;
  flat: number;
  /** continuous item position per library (item k is centred at k + 0.5) */
  lib: Record<Lib, number>;
  /** laser loudness reported by each scene, 0..1 */
  laser: number[];
};

export type Lib = "machine" | "product" | "jewel" | "feature" | "source" | "ui" | "industry" | "flat";
export const CHAPTERS = 11;
export const STATION_GAP = 14; // world units between scene stations

export function createStore(): StoryState {
  return { cf: 0, name: "MotherCAD", nameStamp: 0, industry: 0, industryStamp: 0, product: 0, jewel: 0, machine: 0, feature: 0, source: 0, ui: 0, flat: 0, lib: { machine: 0.2, product: 0.2, jewel: 0.2, feature: 0.2, source: 0.2, ui: 0.2, industry: 0.2, flat: 0.2 }, laser: new Array(CHAPTERS).fill(0) };
}

/** local progress of chapter i (0..1) */
export const local = (s: StoryState, i: number) => Math.max(0, Math.min(1, s.cf - i));
export const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

/** frame-rate independent smoothing */
export const damp = (cur: number, target: number, lambda: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));
/** engraving progress of item k for a continuous library position f */
export const itemProgress = (f: number, k: number) => smooth((f - k - 0.18) / 0.4);
/** fade-out factor for an item at signed offset `off` from centre */
export const itemPresence = (off: number) => 1 - smooth((Math.abs(off) - 0.48) / 0.42);

/**
 * A mark's progress. Story marks are synced to scroll: the value follows its target exactly, so the laser
 * moves only while you scroll (each chapter is twice as long as before, so marks run at half speed).
 * With `seconds` > 0 the value may rise at most one full mark per `seconds` (used for a typed-name replay).
 */
export class MarkPace {
  value = 0;
  constructor(public seconds = 0) {}
  update(target: number, dt: number) {
    const t = Math.max(0, Math.min(1, target));
    this.value = this.seconds <= 0 || t <= this.value ? t : Math.min(t, this.value + dt / this.seconds);
    return this.value;
  }
}

/** Library item k's mark at library position f, synced to scroll. */
export const markTarget = (f: number, k: number) => itemProgress(f, k);

/** laser is "on" only while the engraving is actually advancing */
export class FireMeter {
  private last = -1;
  level = 0;
  update(prog: number, dt: number) {
    const moving = prog > 0.001 && prog < 0.999 && Math.abs(prog - this.last) > 0.0004;
    this.last = prog;
    this.level = moving ? Math.min(1, this.level + dt * 12) : this.level * Math.exp(-dt * 5);
    return this.level;
  }
}
