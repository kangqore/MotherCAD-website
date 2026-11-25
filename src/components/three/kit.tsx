"use client";
// Shared 3D building blocks: hologram parts, a self-drawing engraving texture,
// laser beam, sparks and floating embers. Everything is built from code — no model files.
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Edges } from "@react-three/drei";

export const PAL = {
  holo: "#b9c8ff", // hologram edge (hero)
  holoFill: "#4b89ff",
  copper: "#e0955f",
  violet: "#5291ff",
  violetLight: "#7baaff",
  copperDeep: "#b8693c",
  magenta: "#2bc0ff",
  orange: "#ff7a1a",
  yellow: "#ffd23f",
  white: "#fff4ea",
};

/* ------------------------------------------------------------------ */
/* Hologram part: faint translucent fill + bright glowing edges          */
/* ------------------------------------------------------------------ */
export function Holo({
  children,
  edge = PAL.holo,
  fill = PAL.holoFill,
  fillOpacity = 0.08,
  threshold = 20,
  ...props
}: {
  children: React.ReactNode; // a geometry element
  edge?: string;
  fill?: string;
  fillOpacity?: number;
  threshold?: number;
} & React.ComponentProps<"mesh">) {
  return (
    <mesh {...props}>
      {children}
      <meshBasicMaterial color={fill} transparent opacity={fillOpacity} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      <Edges threshold={threshold} color={edge} toneMapped={false} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Engraver: a canvas texture that "marks itself" as progress goes 0→1   */
/* ------------------------------------------------------------------ */
type Pt = [number, number];
export type Op =
  | { kind: "path"; pts: Pt[]; width?: number; color?: string }
  | { kind: "text"; text: string; x: number; y: number; size: number; font?: string; align?: "left" | "center"; color?: string };

export class Engraver {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  ops: Op[] = [];
  private costs: number[] = [];
  private total = 1;
  private last = -1;
  head: Pt = [0.5, 0.5];

  constructor(
    public size = 1024,
    public opts: { bg?: string | null; mark?: string; glow?: string; aspect?: number } = {},
  ) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = size * (opts.aspect ?? 1);
    this.canvas.height = size;
    this.ctx = this.canvas.getContext("2d")!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
  }

  setOps(ops: Op[]) {
    this.ops = ops;
    const W = this.canvas.width;
    this.costs = ops.map((op) => {
      if (op.kind === "path") {
        let l = 0;
        for (let i = 1; i < op.pts.length; i++) l += Math.hypot((op.pts[i][0] - op.pts[i - 1][0]) * W, (op.pts[i][1] - op.pts[i - 1][1]) * this.size);
        return l;
      }
      this.ctx.font = op.font ?? `700 ${op.size * this.size}px Arial`;
      return this.ctx.measureText(op.text).width * 1.6;
    });
    this.total = this.costs.reduce((a, b) => a + b, 0) || 1;
    this.last = -1;
    this.draw(0);
  }

  draw(progress: number) {
    const p = Math.max(0, Math.min(1, progress));
    if (Math.abs(p - this.last) < 0.0015) return;
    this.last = p;
    const { ctx, canvas, size } = this;
    const W = canvas.width;
    const mark = this.opts.mark ?? "#e9e4dc";
    ctx.clearRect(0, 0, W, size);
    if (this.opts.bg) {
      ctx.fillStyle = this.opts.bg;
      ctx.fillRect(0, 0, W, size);
    }
    let budget = p * this.total;
    let head: Pt | null = null;
    ctx.strokeStyle = mark;
    ctx.fillStyle = mark;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let i = 0; i < this.ops.length && budget > 0; i++) {
      const op = this.ops[i];
      const cost = this.costs[i];
      const frac = Math.min(1, budget / cost);
      budget -= cost;
      ctx.strokeStyle = op.color ?? mark;
      ctx.fillStyle = op.color ?? mark;
      if (op.kind === "path") {
        ctx.lineWidth = (op.width ?? 0.004) * size;
        ctx.beginPath();
        let remain = frac * cost;
        ctx.moveTo(op.pts[0][0] * W, op.pts[0][1] * size);
        let hx = op.pts[0][0],
          hy = op.pts[0][1];
        for (let j = 1; j < op.pts.length && remain > 0; j++) {
          const [ax, ay] = op.pts[j - 1];
          const [bx, by] = op.pts[j];
          const seg = Math.hypot((bx - ax) * W, (by - ay) * size);
          const f = Math.min(1, remain / seg);
          hx = ax + (bx - ax) * f;
          hy = ay + (by - ay) * f;
          ctx.lineTo(hx * W, hy * size);
          remain -= seg;
        }
        ctx.stroke();
        if (frac < 1) head = [hx, hy];
      } else {
        ctx.font = op.font ?? `700 ${op.size * size}px Arial`;
        ctx.textBaseline = "middle";
        const w = ctx.measureText(op.text).width;
        const x0 = op.align === "center" ? op.x * W - w / 2 : op.x * W;
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0 - 4, 0, w * frac + 4, size);
        ctx.clip();
        ctx.fillText(op.text, x0, op.y * size);
        ctx.restore();
        if (frac < 1) {
          // galvo hatches up and down while sweeping across the glyphs
          const wob = Math.sin(performance.now() / 18) * op.size * 0.35;
          head = [(x0 + w * frac) / W, op.y + wob];
        }
      }
    }

    if (head) {
      this.head = head;
      const g = ctx.createRadialGradient(head[0] * W, head[1] * size, 0, head[0] * W, head[1] * size, size * 0.05);
      g.addColorStop(0, "rgba(255,250,235,1)");
      g.addColorStop(0.25, this.opts.glow ?? "rgba(255,140,60,.85)");
      g.addColorStop(1, "rgba(255,80,20,0)");
      ctx.fillStyle = g;
      ctx.fillRect(head[0] * W - size * 0.05, head[1] * size - size * 0.05, size * 0.1, size * 0.1);
    }
    this.texture.needsUpdate = true;
    return head;
  }

  get done() {
    return this.last >= 1;
  }
}

/* -------- design helpers ---------------------------------------- */
export function circlePath(cx: number, cy: number, r: number, n = 120, start = -Math.PI / 2): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = start + (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as Pt;
  });
}

/** Deterministic QR-looking matrix rendered as galvo hatch lines (boustrophedon). */
export function qrHatch(x: number, y: number, s: number, n = 21, seed = 7): Op[] {
  let r = seed;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const m: boolean[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => rnd() > 0.52));
  const finder = (ox: number, oy: number) => {
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 7; j++) {
        const edge = i === 0 || i === 6 || j === 0 || j === 6;
        const core = i >= 2 && i <= 4 && j >= 2 && j <= 4;
        m[oy + i][ox + j] = edge || core;
      }
    for (let k = 0; k < 8; k++) {
      if (oy + 7 < n && ox + k < n) m[oy + 7][ox + k] = false;
      if (ox + 7 < n && oy + k < n) m[oy + k][ox + 7] = false;
    }
  };
  finder(0, 0);
  finder(n - 7, 0);
  finder(0, n - 7);
  const cell = s / n;
  const pts: Pt[] = [];
  const lines = 2; // hatch lines per module row
  for (let row = 0; row < n; row++)
    for (let l = 0; l < lines; l++) {
      const yy = y + row * cell + (l + 0.5) * (cell / lines);
      const runs: [number, number][] = [];
      let c = 0;
      while (c < n) {
        if (m[row][c]) {
          const st = c;
          while (c < n && m[row][c]) c++;
          runs.push([st, c]);
        } else c++;
      }
      const rev = (row * lines + l) % 2 === 1;
      (rev ? runs.reverse() : runs).forEach(([a, b]) => {
        const xa = x + a * cell,
          xb = x + b * cell;
        if (rev) pts.push([xb, yy], [xa, yy]);
        else pts.push([xa, yy], [xb, yy]);
      });
    }
  // split into separate short paths so the jumps between runs aren't drawn
  const ops: Op[] = [];
  for (let i = 0; i < pts.length; i += 2) ops.push({ kind: "path", pts: [pts[i], pts[i + 1]], width: (cell / lines) * 0.9 });
  return ops;
}

/* ------------------------------------------------------------------ */
/* Laser beam between two points (updated every frame via getter)        */
/* ------------------------------------------------------------------ */
const UP = new THREE.Vector3(0, 1, 0);
export function Beam({
  get,
  color = PAL.magenta,
}: {
  get: () => { a: THREE.Vector3; b: THREE.Vector3; on: number };
  color?: string;
}) {
  const g = useRef<THREE.Group>(null);
  const core = useRef<THREE.MeshBasicMaterial>(null);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const dir = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const { a, b, on } = get();
    if (!g.current) return;
    dir.subVectors(b, a);
    const len = dir.length();
    g.current.position.copy(a);
    g.current.quaternion.setFromUnitVectors(UP, dir.normalize());
    g.current.scale.set(1, Math.max(len, 0.0001), 1);
    const flicker = 0.75 + Math.random() * 0.25;
    if (core.current) core.current.opacity = on * flicker;
    if (glow.current) glow.current.opacity = on * 0.35 * flicker;
    g.current.visible = on > 0.01;
  });
  return (
    <group ref={g}>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.006, 0.006, 1, 8, 1, true]} />
        <meshBasicMaterial ref={core} color="#fff" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.028, 0.01, 1, 12, 1, true]} />
        <meshBasicMaterial ref={glow} color={color} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Glow sprite texture (radial)                                         */
/* ------------------------------------------------------------------ */
let _glowTex: THREE.Texture | null = null;
export function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.2, "rgba(255,255,255,.6)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  _glowTex = new THREE.CanvasTexture(c);
  return _glowTex;
}

/* ------------------------------------------------------------------ */
/* Sparks: GPU points spawned at an emitter while the laser fires       */
/* ------------------------------------------------------------------ */
export function Sparks({
  get,
  count = 320,
  color = PAL.orange,
  normal = [0, 1, 0],
}: {
  get: () => { p: THREE.Vector3; on: number };
  count?: number;
  color?: string;
  normal?: [number, number, number];
}) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3).fill(-999), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return g;
  }, [count]);
  const vel = useMemo(() => new Float32Array(count * 3), [count]);
  const life = useMemo(() => new Float32Array(count), [count]);
  const head = useRef(0);
  const base = useMemo(() => new THREE.Color(color), [color]);
  const hot = useMemo(() => new THREE.Color("#fff3d6"), []);
  const tmp = useMemo(() => new THREE.Color(), []);
  const light = useRef<THREE.PointLight>(null);
  const spr = useRef<THREE.Sprite>(null);
  const n = useMemo(() => new THREE.Vector3(...normal).normalize(), [normal]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const { p, on } = get();
    const pos = geo.attributes.position.array as Float32Array;
    const col = geo.attributes.color.array as Float32Array;
    const spawn = on > 0.05 ? Math.ceil(7 * on) : 0;
    for (let s = 0; s < spawn; s++) {
      const i = head.current;
      head.current = (head.current + 1) % count;
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = p.z;
      const sp = 0.6 + Math.random() * 1.8;
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).normalize().multiplyScalar(sp);
      v.addScaledVector(n, sp * 0.6);
      vel[i * 3] = v.x;
      vel[i * 3 + 1] = v.y;
      vel[i * 3 + 2] = v.z;
      life[i] = 0.35 + Math.random() * 0.55;
    }
    for (let i = 0; i < count; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      vel[i * 3 + 1] -= 3.2 * dt;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const k = Math.max(0, life[i] / 0.9);
      tmp.copy(base).lerp(hot, k * 0.8).multiplyScalar(k * 1.6);
      col[i * 3] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
      if (life[i] <= 0) pos[i * 3 + 1] = -999;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    if (light.current) {
      light.current.position.copy(p);
      light.current.intensity = on * (2.5 + Math.random() * 2);
    }
    if (spr.current) {
      spr.current.position.copy(p);
      const s = on * (0.22 + Math.random() * 0.08);
      spr.current.scale.set(s, s, s);
    }
  });

  return (
    <>
      <points geometry={geo} frustumCulled={false}>
        <pointsMaterial size={0.028} vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} sizeAttenuation />
      </points>
      <pointLight ref={light} color={color} distance={2.5} decay={2} />
      <sprite ref={spr}>
        <spriteMaterial map={glowTexture()} color="#ffd9b0" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Floating embers filling the background                               */
/* ------------------------------------------------------------------ */
export function Embers({ count = 500, spread = [14, 9, 8], color = PAL.violetLight }: { count?: number; spread?: [number, number, number]; color?: string }) {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      a[i * 3] = (Math.random() - 0.5) * spread[0];
      a[i * 3 + 1] = (Math.random() - 0.5) * spread[1];
      a[i * 3 + 2] = (Math.random() - 0.5) * spread[2] - 2;
    }
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    return g;
  }, [count, spread]);
  useFrame((_, dt) => {
    const a = geo.attributes.position.array as Float32Array;
    for (let i = 0; i < count; i++) {
      a[i * 3 + 1] += dt * (0.05 + (i % 7) * 0.012);
      a[i * 3] += Math.sin(performance.now() / 2000 + i) * dt * 0.02;
      if (a[i * 3 + 1] > spread[1] / 2) a[i * 3 + 1] = -spread[1] / 2;
    }
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial size={0.035} color={color} transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} sizeAttenuation map={glowTexture()} />
    </points>
  );
}

/* ------------------------------------------------------------------ */
/* Text label drawn on a canvas (no DOM overlay needed)                 */
/* ------------------------------------------------------------------ */
export function Label({ text, width = 1.6, color = "#ffd6bb", size = 64, weight = 600, ...props }: { text: string; width?: number; color?: string; size?: number; weight?: number } & React.ComponentProps<"mesh">) {
  const tex = useMemo(() => {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d")!;
    const font = `${weight} ${size}px Arial`;
    ctx.font = font;
    const spaced = text.toUpperCase().split("").join(String.fromCharCode(8202));
    const w = Math.ceil(ctx.measureText(spaced).width) + 20;
    c.width = w;
    c.height = size * 1.5;
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    ctx.fillText(spaced, 10, c.height / 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.userData.aspect = c.height / c.width;
    return t;
  }, [text, color, size, weight]);
  if (!tex) return null;
  return (
    <mesh {...props}>
      <planeGeometry args={[width, width * (tex.userData.aspect as number)]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
