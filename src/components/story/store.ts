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
  /** laser loudness reported by each scene, 0..1 */
  laser: number[];
};

export const CHAPTERS = 8;
export const STATION_GAP = 14; // world units between scene stations

export function createStore(): StoryState {
  return { cf: 0, name: "Aanya", nameStamp: 0, industry: 0, industryStamp: 0, product: 0, jewel: 0, machine: 0, laser: new Array(CHAPTERS).fill(0) };
}

/** local progress of chapter i (0..1) */
export const local = (s: StoryState, i: number) => Math.max(0, Math.min(1, s.cf - i));
export const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
