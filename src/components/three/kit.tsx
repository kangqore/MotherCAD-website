"use client";
// Shared 3D building blocks: hologram parts, a self-drawing engraving texture,
// laser beam, sparks and floating embers. Everything is built from code — no model files.
import { useEffect, useMemo, useRef } from "react";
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
  /**
   * Heat map for emissiveMap: black, except a short trail behind the laser head that cools within a
   * fraction of a second. Finished marks don't glow (on steel they're dark, on anodised aluminium bright,
   * on wood brown) — only the spot the laser is on right now is hot.
   */
  heat: THREE.CanvasTexture;
  private heatCanvas: HTMLCanvasElement;
  private heatCtx: CanvasRenderingContext2D;
  private hot = 0;
  ops: Op[] = [];
  private costs: number[] = [];
  private total = 1;
  private last = -1;
  head: Pt = [0.5, 0.5];

  constructor(
    public size = 1024,
    /** paintGlow: also paint the hot spot into the mark texture itself (for scenes without a heat map). */
    public opts: { bg?: string | null; mark?: string; glow?: string; aspect?: number; paintGlow?: boolean } = {},
  ) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = size * (opts.aspect ?? 1);
    this.canvas.height = size;
    this.ctx = this.canvas.getContext("2d")!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    // the heat map can be coarse: it only ever holds a soft glow
    this.heatCanvas = document.createElement("canvas");
    this.heatCanvas.width = Math.max(32, Math.round(this.canvas.width / 4));
    this.heatCanvas.height = Math.max(32, Math.round(size / 4));
    this.heatCtx = this.heatCanvas.getContext("2d")!;
    this.heatCtx.fillStyle = "#000";
    this.heatCtx.fillRect(0, 0, this.heatCanvas.width, this.heatCanvas.height);
    this.heat = new THREE.CanvasTexture(this.heatCanvas);
    this.heat.colorSpace = THREE.SRGBColorSpace;
  }

  /** Let the trail behind the laser cool. Runs on every draw() call, so it fades even when the mark pauses. */
  private cool() {
    if (this.hot <= 0) return;
    const { heatCtx: c, heatCanvas: hc } = this;
    this.hot *= 0.78;
    c.globalCompositeOperation = "source-over";
    c.fillStyle = this.hot < 0.03 ? "#000" : "rgba(0,0,0,0.22)";
    c.fillRect(0, 0, hc.width, hc.height);
    if (this.hot < 0.03) this.hot = 0;
    this.heat.needsUpdate = true;
  }

  /** The laser is at h: white-hot centre, orange rim. */
  private heatAt(h: Pt) {
    const { heatCtx: c, heatCanvas: hc } = this;
    const x = h[0] * hc.width, y = h[1] * hc.height, r = Math.max(2.5, hc.height * 0.028);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,250,240,1)");
    g.addColorStop(0.35, "rgba(255,176,96,.9)");
    g.addColorStop(1, "rgba(255,90,20,0)");
    c.globalCompositeOperation = "lighter";
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.globalCompositeOperation = "source-over";
    this.hot = 1;
    this.heat.needsUpdate = true;
  }

  /** Shrink a text line that would run past the edge of the part (keeps a 5% margin each side). */
  private fit(op: Op): Op {
    if (op.kind !== "text" || !op.text) return op;
    const W = this.canvas.width;
    const font = op.font ?? `700 ${op.size * this.size}px Arial`;
    this.ctx.font = font;
    const w = this.ctx.measureText(op.text).width;
    const room = (op.align === "center" ? 2 * Math.min(op.x, 1 - op.x) : 1 - op.x) * W * 0.9;
    if (w <= room || w <= 0) return op;
    const k = room / w;
    return { ...op, size: op.size * k, font: font.replace(/(\d+(?:\.\d+)?)px/, (_, n) => `${(parseFloat(n) * k).toFixed(1)}px`) };
  }

  setOps(ops: Op[]) {
    this.ops = ops.map((op) => this.fit(op));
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
    this.hot = 0;
    this.heatCtx.fillStyle = "#000";
    this.heatCtx.fillRect(0, 0, this.heatCanvas.width, this.heatCanvas.height);
    this.heat.needsUpdate = true;
    this.draw(0);
  }

  draw(progress: number) {
    const p = Math.max(0, Math.min(1, progress));
    if (Math.abs(p - this.last) < 0.0005) { // a 12 s mark moves ~0.0014 per frame at 60 fps
      this.cool();
      return;
    }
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

    this.cool();
    if (head) {
      this.head = head;
      this.heatAt(head);
      if (this.opts.paintGlow) {
        const g = ctx.createRadialGradient(head[0] * W, head[1] * size, 0, head[0] * W, head[1] * size, size * 0.05);
        g.addColorStop(0, "rgba(255,250,235,1)");
        g.addColorStop(0.25, this.opts.glow ?? "rgba(255,140,60,.85)");
        g.addColorStop(1, "rgba(255,80,20,0)");
        ctx.fillStyle = g;
        ctx.fillRect(head[0] * W - size * 0.05, head[1] * size - size * 0.05, size * 0.1, size * 0.1);
      }
    }
    this.texture.needsUpdate = true;
    return head;
  }

  get done() {
    return this.last >= 1;
  }

  dispose() {
    this.texture.dispose();
    this.heat.dispose();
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
// The laser shot: a beam from the lens exit (a) to the point being marked (b). An F-theta lens focuses a
// ~10 mm beam down to a ~30 µm spot, so the beam narrows towards the part: a white-hot core inside a soft
// coloured glow. It is drawn as a ribbon that always faces the camera with a minimum on-screen width, so it
// stays crisp and never breaks up into pixels however far away the machine is.
const BEAM_SEGMENTS = 8;
function beamGeometry() {
  const g = new THREE.BufferGeometry();
  const seg: number[] = [], idx: number[] = [];
  for (let k = 0; k <= BEAM_SEGMENTS; k++) {
    const t = k / BEAM_SEGMENTS;
    seg.push(t, -1, t, 1);
    if (k < BEAM_SEGMENTS) { const v = k * 2; idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); }
  }
  g.setAttribute("seg", new THREE.Float32BufferAttribute(seg, 2));
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Array((BEAM_SEGMENTS + 1) * 6).fill(0), 3));
  g.setIndex(idx);
  return g;
}

function beamMaterial(color: string) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() },
      uRes: { value: new THREE.Vector2(1, 1) }, uWidthA: { value: 0.03 }, uWidthB: { value: 0.01 }, uMinPx: { value: 4 },
      uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 },
    },
    vertexShader: `uniform vec3 uA; uniform vec3 uB; uniform vec2 uRes; uniform float uWidthA; uniform float uWidthB; uniform float uMinPx;
      attribute vec2 seg; varying vec2 vSeg;
      void main(){
        vSeg = seg;
        vec4 cB = projectionMatrix * modelViewMatrix * vec4(uB, 1.);
        vec4 cA = projectionMatrix * modelViewMatrix * vec4(uA, 1.);
        vec4 c = mix(cB, cA, seg.x); // seg.x: 0 at the spot, 1 at the lens
        vec2 d = (cA.xy / cA.w - cB.xy / cB.w) * uRes;
        float L = length(d);
        vec2 n = L > 1e-4 ? vec2(-d.y, d.x) / L : vec2(1., 0.);
        float px = max(uMinPx, mix(uWidthB, uWidthA, seg.x) * projectionMatrix[1][1] * uRes.y * .5 / c.w);
        c.xy += n * seg.y * px * 2. / uRes * c.w;
        gl_Position = c;
      }`,
    // white-hot core inside a soft coloured glow, a little brighter towards the focus. Alpha follows the light:
    // on a transparent canvas a constant alpha would write "dark" into the page behind the beam's edges.
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec2 vSeg;
      void main(){
        float r = abs(vSeg.y);
        float core = exp(-r * r * 22.);
        float glow = exp(-r * r * 3.4) * .6;
        float k = (core + glow) * mix(1., .7, vSeg.x) * uOpacity;
        vec3 tint = (vec3(1.) * core + uColor * glow) / max(core + glow, 1e-4);
        gl_FragColor = vec4(tint, min(k, 1.));
        #include <colorspace_fragment>
      }`,
    // depth-tested, so a handle or bracket passing in front of the beam hides it as it should
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
}

const _res = new THREE.Vector2();
export function Beam({
  get,
  color = PAL.magenta,
  width = 1,
}: {
  get: () => { a: THREE.Vector3; b: THREE.Vector3; on: number };
  color?: string;
  /** thickness multiplier: scenes seen from further away or close up can tune how bold the beam reads */
  width?: number;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const geo = useMemo(beamGeometry, []);
  const mat = useMemo(() => beamMaterial(color), [color]);
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);
  useFrame((state) => {
    const { a, b, on } = get();
    if (!mesh.current) return;
    mesh.current.visible = on > 0.01 && a.distanceToSquared(b) > 1e-8;
    if (!mesh.current.visible) return;
    const u = mat.uniforms;
    u.uA.value.copy(a);
    u.uB.value.copy(b);
    state.gl.getDrawingBufferSize(_res);
    u.uRes.value.copy(_res);
    const dpr = state.gl.getPixelRatio();
    u.uWidthA.value = 0.03 * width;
    u.uWidthB.value = 0.011 * width;
    u.uMinPx.value = 3.2 * dpr * Math.min(1.6, width);
    u.uOpacity.value = on * (0.86 + Math.random() * 0.14);
  });
  // the ribbon is built in the vertex shader from uA/uB (in this group's space), so it has no transform of its own
  return <mesh ref={mesh} geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />;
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
  size = 1,
}: {
  get: () => { p: THREE.Vector3; on: number };
  count?: number;
  color?: string;
  normal?: [number, number, number];
  /** scales the hot spot and sparks: scenes seen from further away need a bigger spot to read */
  size?: number;
}) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3).fill(-999), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return g;
  }, [count]);
  const vel = useMemo(() => new Float32Array(count * 3), [count]);
  const life = useMemo(() => new Float32Array(count), [count]);
  const origin = useMemo(() => new Float32Array(count * 3), [count]);
  const head = useRef(0);
  const base = useMemo(() => new THREE.Color(color), [color]);
  const hot = useMemo(() => new THREE.Color("#fff3d6"), []);
  const tmp = useMemo(() => new THREE.Color(), []);
  const light = useRef<THREE.PointLight>(null);
  const spr = useRef<THREE.Sprite>(null);
  const core = useRef<THREE.Sprite>(null);
  const n = useMemo(() => new THREE.Vector3(...normal).normalize(), [normal]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const { p, on } = get();
    const pos = geo.attributes.position.array as Float32Array;
    const col = geo.attributes.color.array as Float32Array;
    // Real marking sparks are tiny and short-lived: a few centimetres at most (1 unit ≈ 100 mm).
    // They leave the surface along its normal, fall under gravity, and die when they reach the
    // surface again instead of dropping through the part or the bed.
    const spawn = on > 0.05 && Math.random() < 0.55 + 0.45 * on ? 1 + Math.floor(Math.random() * 2.2 * on) : 0;
    for (let s = 0; s < spawn; s++) {
      const i = head.current;
      head.current = (head.current + 1) % count;
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = p.z;
      const sp = (0.25 + Math.random() * 0.85) * size;
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      if (v.dot(n) < 0) v.addScaledVector(n, -2 * v.dot(n)); // reflect into the half-space above the surface
      v.addScaledVector(n, 0.35).normalize().multiplyScalar(sp);
      vel[i * 3] = v.x;
      vel[i * 3 + 1] = v.y;
      vel[i * 3 + 2] = v.z;
      life[i] = 0.08 + Math.random() * 0.22;
      origin[i * 3] = p.x;
      origin[i * 3 + 1] = p.y;
      origin[i * 3 + 2] = p.z;
    }
    for (let i = 0; i < count; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      vel[i * 3 + 1] -= 2.2 * size * dt;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      // back below the surface it left → it has landed
      const below = (pos[i * 3] - origin[i * 3]) * n.x + (pos[i * 3 + 1] - origin[i * 3 + 1]) * n.y + (pos[i * 3 + 2] - origin[i * 3 + 2]) * n.z;
      if (below < -0.004 * size) life[i] = 0;
      const k = Math.max(0, life[i] / 0.3);
      tmp.copy(base).lerp(hot, 0.35 + k * 0.6).multiplyScalar(0.4 + k * 1.4);
      col[i * 3] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
      if (life[i] <= 0) pos[i * 3 + 1] = -999;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    // the hot spot: a small, intense point with a tight bloom and a little light on the part
    if (light.current) {
      light.current.position.copy(p).addScaledVector(n, 0.03 * size);
      light.current.intensity = on * (0.5 + Math.random() * 0.35);
    }
    if (spr.current) {
      spr.current.position.copy(p);
      const s = on * (0.055 + Math.random() * 0.025) * size;
      spr.current.scale.set(s, s, s);
    }
    if (core.current) {
      core.current.position.copy(p);
      const s = on * (0.016 + Math.random() * 0.006) * size;
      core.current.scale.set(s, s, s);
    }
  });

  return (
    <>
      <points geometry={geo} frustumCulled={false}>
        <pointsMaterial size={0.012 * size} vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} sizeAttenuation />
      </points>
      <pointLight ref={light} color="#fff1dd" distance={0.7 * size} decay={2} />
      <sprite ref={spr}>
        <spriteMaterial map={glowTexture()} color={color} transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </sprite>
      <sprite ref={core}>
        <spriteMaterial map={glowTexture()} color="#ffffff" transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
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
