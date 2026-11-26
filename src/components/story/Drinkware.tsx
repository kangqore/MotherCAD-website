"use client";
// Realistic drinkware library: lathe-turned products with PBR materials (powder coat,
// stainless, glass, enamel), a mirrored studio floor and a wrap-around laser engraving.
// The engraving artwork is an original MotherCAD design.
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Beam, Engraver, PAL, Sparks, type Op } from "../three/kit";
import LaserMachine, { LENS_Y } from "../three/LaserMachine";
import { sound } from "@/lib/sound";
import { damp, FireMeter, itemPresence, local, MarkPace, markTarget, type StoryState } from "./store";

type V2 = [number, number];
type Spec = {
  outer: V2[]; // silhouette from bottom-centre up to the rim (radius, y)
  inner?: V2[]; // inside wall from rim down to inner bottom-centre
  kind: "powder" | "glass" | "enamel";
  band: [number, number];
  rim?: boolean;
  handle?: "mug" | "travel";
  cap?: boolean;
};

export const PRODUCTS: Spec[] = [
  // 20 oz tumbler
  {
    outer: [[0, 0], [0.5, 0], [0.535, 0.03], [0.545, 0.1], [0.665, 1.98], [0.67, 2.0]],
    inner: [[0.64, 2.0], [0.53, 0.16], [0, 0.16]],
    kind: "powder", band: [0.32, 1.78], rim: true,
  },
  // 40 oz travel tumbler with handle
  {
    outer: [[0, 0], [0.42, 0], [0.445, 0.04], [0.45, 0.75], [0.5, 0.92], [0.6, 1.02], [0.615, 1.1], [0.66, 2.48], [0.665, 2.5]],
    inner: [[0.635, 2.5], [0.59, 1.15], [0, 1.15]],
    kind: "powder", band: [1.22, 2.36], rim: true, handle: "travel",
  },
  // wine glass
  {
    outer: [[0, 0], [0.42, 0], [0.43, 0.02], [0.38, 0.04], [0.07, 0.07], [0.035, 0.16], [0.03, 0.75], [0.07, 0.86], [0.3, 0.98], [0.45, 1.15], [0.5, 1.45], [0.485, 1.8], [0.445, 2.05]],
    inner: [[0.432, 2.05], [0.472, 1.8], [0.487, 1.45], [0.437, 1.16], [0.29, 1.0], [0.05, 0.89], [0, 0.89]],
    kind: "glass", band: [1.12, 1.86],
  },
  // rocks glass
  {
    outer: [[0, 0], [0.6, 0], [0.62, 0.03], [0.665, 1.25]],
    inner: [[0.635, 1.25], [0.585, 0.26], [0, 0.26]],
    kind: "glass", band: [0.34, 1.16],
  },
  // camp mug
  {
    outer: [[0, 0], [0.66, 0], [0.69, 0.03], [0.7, 1.24], [0.72, 1.29]],
    inner: [[0.69, 1.29], [0.67, 0.06], [0, 0.06]],
    kind: "enamel", band: [0.14, 1.14], rim: true, handle: "mug",
  },
  // water bottle
  {
    outer: [[0, 0], [0.48, 0], [0.505, 0.04], [0.515, 0.6], [0.49, 1.25], [0.5, 1.75], [0.52, 2.05], [0.49, 2.32], [0.37, 2.5], [0.3, 2.56]],
    kind: "powder", band: [0.14, 1.12], cap: true,
  },
];

/* ---------- original engraving artwork: lighthouse, laser beam, sun & waves ---------- */
function designOps(): Op[] {
  const A = 4; // canvas aspect (width / height)
  const ops: Op[] = [];
  const line = (pts: V2[], width = 0.004) => ops.push({ kind: "path", pts, width });
  const circ = (cx: number, cy: number, R: number, a0 = 0, a1 = Math.PI * 2, n = 90): V2[] =>
    Array.from({ length: n + 1 }, (_, k) => {
      const a = a0 + ((a1 - a0) * k) / n;
      return [cx + (Math.cos(a) * R) / A, cy + Math.sin(a) * R];
    });

  line([[0, 0.045], [1, 0.045]], 0.006);
  line([[0, 0.19], [1, 0.19]], 0.004);
  ops.push({ kind: "text", text: "MOTHERCAD · FIBER · CO₂ · UV · MOPA · GALVO · ROTARY · ".repeat(2), x: 0.006, y: 0.118, size: 0.058 });

  let r = 11;
  const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (let k = 0; k < 50; k++) {
    const x = rnd(), y = 0.24 + rnd() * 0.24, s = 0.004 + rnd() * 0.01;
    line([[x - s / A, y], [x + s / A, y]], 0.003);
    if (s > 0.01) line([[x, y - s], [x, y + s]], 0.003);
  }

  // hatched sun with halo arcs
  const cx = 0.66, cy = 0.5, R = 0.19;
  line(circ(cx, cy, R * 1.34, Math.PI, Math.PI * 2), 0.004);
  line(circ(cx, cy, R * 1.19, Math.PI, Math.PI * 2), 0.003);
  for (let y = cy - R + 0.02; y < 0.6; y += 0.027) {
    const h = Math.sqrt(Math.max(0, R * R - (y - cy) ** 2)) / A;
    line([[cx - h, y], [cx + h, y]], 0.009);
  }

  // lighthouse on a rock, its lamp throwing a laser beam toward the sun
  const lx = 0.2, by = 0.76, ty = 0.36, bw = 0.055, tw = 0.034;
  line([[lx - 0.13 / A, 0.86], [lx - 0.07 / A, by], [lx + 0.08 / A, by], [lx + 0.14 / A, 0.86]], 0.005);
  line([[lx - bw / A, by], [lx - tw / A, ty], [lx + tw / A, ty], [lx + bw / A, by]], 0.005);
  for (const f of [0.22, 0.48, 0.74]) {
    const y = by + (ty - by) * f, w = (bw + (tw - bw) * f) / A;
    line([[lx - w, y], [lx + w, y]], 0.014);
  }
  line([[lx - 0.03 / A, ty], [lx - 0.03 / A, ty - 0.07], [lx + 0.03 / A, ty - 0.07], [lx + 0.03 / A, ty]], 0.004);
  line([[lx - 0.046 / A, ty - 0.07], [lx, ty - 0.125], [lx + 0.046 / A, ty - 0.07]], 0.004);
  const ly = ty - 0.035;
  for (let k = 0; k <= 9; k++) line([[lx + 0.035 / A, ly], [cx - 0.06, ly - 0.07 + k * 0.016]], 0.0024);

  // seabirds
  for (const [x, y] of [[0.42, 0.3], [0.45, 0.27], [0.47, 0.32], [0.88, 0.29], [0.91, 0.33]] as V2[])
    line([[x - 0.007, y - 0.012], [x, y], [x + 0.007, y - 0.012]], 0.003);

  // layered waves (seamless: whole number of periods around the product)
  ([[0.62, 5, 0.022], [0.7, 7, 0.018], [0.78, 9, 0.015], [0.86, 12, 0.012]] as [number, number, number][]).forEach(([base, n, amp], li) => {
    for (let j = 0; j < 4; j++) {
      const pts: V2[] = [];
      for (let k = 0; k <= 160; k++) {
        const u = k / 160;
        pts.push([u, base + j * 0.014 + amp * Math.sin(2 * Math.PI * n * u + li * 1.7)]);
      }
      line(pts, j === 0 ? 0.005 : 0.0028);
    }
  });

  line([[0, 0.95], [1, 0.95]], 0.004);
  line([[0, 0.98], [1, 0.98]], 0.006);
  return ops;
}

/* ---------- geometry helpers ---------- */
const lathe = (pts: V2[], seg = 128) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function radiusAt(outer: V2[], y: number) {
  for (let k = 1; k < outer.length; k++) {
    const [r0, y0] = outer[k - 1], [r1, y1] = outer[k];
    if (y >= y0 && y <= y1 && y1 > y0) return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
  }
  return outer[outer.length - 1][0];
}

function buildGeos(p: Spec) {
  const top = p.outer[p.outer.length - 1];
  const g: Record<string, THREE.BufferGeometry> = {};
  if (p.kind === "glass") g.body = lathe([...p.outer, ...(p.inner ?? [])], 160);
  else {
    g.body = lathe(p.outer);
    if (p.inner) g.inner = lathe(p.inner);
  }
  const bandPts: V2[] = Array.from({ length: 32 }, (_, k) => {
    const y = p.band[0] + ((p.band[1] - p.band[0]) * k) / 31;
    return [radiusAt(p.outer, y) + 0.004, y];
  });
  g.band = lathe(bandPts, 160);
  if (p.kind === "glass" && p.inner) {
    const lipR = (top[0] + p.inner[0][0]) / 2;
    const lip = new THREE.TorusGeometry(lipR, Math.max(0.008, (top[0] - p.inner[0][0]) / 2 + 0.004), 10, 160);
    lip.rotateX(Math.PI / 2);
    lip.translate(0, top[1], 0);
    g.lip = lip;
    const innerBottom = p.inner[p.inner.length - 1][1];
    if (innerBottom > 0.15 && innerBottom < 0.6) {
      // thick, slightly green glass base (rocks glass)
      const r0 = p.outer[1][0];
      const base = new THREE.CylinderGeometry(r0 * 0.98, r0 * 0.96, innerBottom - 0.02, 96);
      base.translate(0, innerBottom / 2, 0);
      g.base = base;
    }
  }
  if (p.rim && p.inner) {
    const wall = top[0] - p.inner[0][0];
    const t = new THREE.TorusGeometry(top[0] - wall / 2, wall / 2 + 0.008, 12, 128);
    t.rotateX(Math.PI / 2);
    t.translate(0, top[1], 0);
    g.rim = t;
  }
  if (p.handle === "mug") {
    const c = new THREE.CatmullRomCurve3([[0.68, 1.02], [0.98, 1.0], [1.06, 0.72], [0.98, 0.42], [0.68, 0.38]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    g.handle = new THREE.TubeGeometry(c, 48, 0.055, 14, false);
  }
  if (p.handle === "travel") {
    const c = new THREE.CatmullRomCurve3([[-0.62, 2.28], [-0.98, 2.24], [-1.04, 1.8], [-0.98, 1.36], [-0.6, 1.3]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    g.handle = new THREE.TubeGeometry(c, 48, 0.075, 16, false);
  }
  if (p.cap) {
    const c = new THREE.CylinderGeometry(0.3, 0.3, 0.3, 64);
    c.translate(0, top[1] + 0.15, 0);
    g.cap = c;
    const ring = new THREE.CylinderGeometry(0.305, 0.305, 0.03, 64);
    ring.translate(0, top[1] + 0.015, 0);
    g.capRing = ring;
  }
  return g;
}

type Mats = Record<"powder" | "enamel" | "steel" | "brushed" | "glass" | "glassEdge" | "glassBase" | "white", THREE.Material> & { etch: THREE.Material[]; frost: THREE.Material[]; frostBack: THREE.Material[] };

function Product({ spec, mats, geos, k }: { spec: Spec; mats: Mats; geos: Record<string, THREE.BufferGeometry>; k: number }) {
  const bodyMat = spec.kind === "glass" ? mats.glass : spec.kind === "enamel" ? mats.enamel : mats.powder;
  return (
    <>
      <mesh geometry={geos.body} material={bodyMat} renderOrder={spec.kind === "glass" ? 1 : 0} />
      {geos.inner && <mesh geometry={geos.inner} material={mats.steel} />}
      {geos.rim && <mesh geometry={geos.rim} material={mats.steel} />}
      {spec.kind === "glass" ? (
        <>
          {/* etch seen through the glass from behind: faint, like real frosted glass */}
          <mesh geometry={geos.band} material={mats.frostBack[k]} renderOrder={2} />
          <mesh geometry={geos.band} material={mats.frost[k]} renderOrder={4} />
        </>
      ) : (
        <mesh geometry={geos.band} material={mats.etch[k]} renderOrder={2} />
      )}
      {geos.lip && <mesh geometry={geos.lip} material={mats.glassEdge} renderOrder={3} />}
      {geos.base && <mesh geometry={geos.base} material={mats.glassBase} renderOrder={1} />}
      {geos.handle && <mesh geometry={geos.handle} material={bodyMat} />}
      {geos.cap && <mesh geometry={geos.cap} material={mats.brushed} />}
      {geos.capRing && <mesh geometry={geos.capRing} material={mats.white} />}
    </>
  );
}

// Real sizes: each product at its true length, on one scale with the scan head (MM millimetres per unit).
// They lie on a chuck rotary with the axis horizontal, the engraving band centred under the lens, and are
// marked on top as they turn — the way tumblers, glasses and bottles are really marked.
const MM = 180;
const LENGTH_MM = [190, 280, 220, 90, 95, 260];
const FLOOR = -0.62;
const AXIS_Y = 0.12; // rotary axis height: clears the handles as they turn
const HEAD = { x: 0, y: 2.0, scale: 1.33 }; // scan head (head width ≈ 120 mm)
const WORK_MM = 190; // lens-to-surface distance of a 160 mm F-theta lens
// product axis → world −x, product front (+z, where the column being marked faces) → world up
const ORIENT: [number, number, number] = [-Math.PI / 2, 0, Math.PI / 2];

const heightOf = (p: Spec) => p.outer[p.outer.length - 1][1] + (p.cap ? 0.3 : 0);
const scaleOf = (k: number) => LENGTH_MM[k] / MM / heightOf(PRODUCTS[k]);
const bandMid = (p: Spec) => (p.band[0] + p.band[1]) / 2;

/** chuck jaws, body and motor pedestal holding product k at its base (base end at local y = 0) */
function Rotary({ spec, sc, mats }: { spec: Spec; sc: number; mats: Mats }) {
  const rb = spec.outer[1][0]; // base radius (lathe units)
  const u = 1 / sc; // one world unit in lathe units
  return (
    <>
      {/* chuck body and three jaws gripping the base: they turn with the product */}
      <mesh material={mats.brushed} position={[0, -0.07 * u, 0]}><cylinderGeometry args={[rb + 0.05 * u, rb + 0.05 * u, 0.1 * u, 48]} /></mesh>
      {[0, 1, 2].map((j) => {
        const a = (j / 3) * Math.PI * 2;
        return (
          <mesh key={j} material={mats.steel} position={[Math.sin(a) * (rb + 0.012 * u), 0.01 * u, Math.cos(a) * (rb + 0.012 * u)]} rotation={[0, a, 0]}>
            <boxGeometry args={[0.035 * u, 0.12 * u, 0.03 * u]} />
          </mesh>
        );
      })}
    </>
  );
}

export function DrinkwareScene({ s, i }: { s: StoryState; i: number }) {
  const engs = useMemo(() => {
    if (typeof document === "undefined") return [];
    const ops = designOps();
    return PRODUCTS.map(() => {
      const e = new Engraver(512, { bg: null, mark: "#dedfe4", aspect: 4 });
      e.setOps(ops);
      return e;
    });
  }, []);
  const eng = engs[0] ?? null;

  const mats = useMemo<Mats | null>(() => {
    if (!eng) return null;
    const D = THREE.DoubleSide;
    return {
      powder: new THREE.MeshPhysicalMaterial({ color: "#09090a", roughness: 0.62, metalness: 0.05, clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.8, side: D }),
      enamel: new THREE.MeshPhysicalMaterial({ color: "#0a0a0b", roughness: 0.35, metalness: 0.02, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1, side: D }),
      steel: new THREE.MeshStandardMaterial({ color: "#d2d5da", metalness: 1, roughness: 0.2, side: D }),
      brushed: new THREE.MeshStandardMaterial({ color: "#9a9ea6", metalness: 1, roughness: 0.38, side: D }),
      white: new THREE.MeshStandardMaterial({ color: "#e9e9ec", roughness: 0.5, side: D }),
      // clear glass: almost no body colour, strong reflections; edges and base carry the "glass" read
      glass: new THREE.MeshPhysicalMaterial({ color: "#0c1012", roughness: 0.0, metalness: 0.2, ior: 1.5, envMapIntensity: 1.6, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.FrontSide }),
      glassEdge: new THREE.MeshPhysicalMaterial({ color: "#dfeef0", roughness: 0.02, envMapIntensity: 3, clearcoat: 1, transparent: true, opacity: 0.55, depthWrite: false }),
      glassBase: new THREE.MeshPhysicalMaterial({ color: "#bcd9d6", roughness: 0.04, envMapIntensity: 2, clearcoat: 1, transparent: true, opacity: 0.16, depthWrite: false }),
      etch: engs.map((e) => new THREE.MeshStandardMaterial({ map: e.texture, metalness: 0.55, roughness: 0.42, emissive: "#ffffff", emissiveMap: e.heat, emissiveIntensity: 2.6, transparent: true, alphaTest: 0.25, side: D, polygonOffset: true, polygonOffsetFactor: -2 })),
      // frosted etch: matte white, no glow; crisp on the near side, faint on the far side
      frost: engs.map((e) => new THREE.MeshStandardMaterial({ map: e.texture, color: "#f4f6f7", roughness: 0.95, metalness: 0, transparent: true, opacity: 0.92, alphaTest: 0.15, side: THREE.FrontSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })),
      frostBack: engs.map((e) => new THREE.MeshStandardMaterial({ map: e.texture, color: "#c9d1d4", roughness: 0.95, metalness: 0, transparent: true, opacity: 0.18, alphaTest: 0.15, side: THREE.BackSide, depthWrite: false })),
    };
  }, [eng, engs]);
  const geos = useMemo(() => PRODUCTS.map(buildGeos), []);
  useEffect(
    () => () => {
      engs.forEach((e) => e.dispose());
      if (mats) Object.values(mats).flat().forEach((m) => m.dispose());
      geos.forEach((g) => Object.values(g).forEach((x) => x.dispose()));
    },
    [engs, mats, geos],
  );

  const root = useRef<THREE.Group>(null);
  const items = useRef<(THREE.Group | null)[]>([]);
  const spinners = useRef<(THREE.Group | null)[]>([]);
  const carriage = useRef<THREE.Group>(null);
  const lift = useRef(0);
  const angle = useRef(0);
  const sm = useRef(0.2);
  const lastK = useRef(-1);
  const fire = useMemo(() => new FireMeter(), []);
  const paces = useMemo(() => PRODUCTS.map(() => new MarkPace()), []);
  const on = useRef(0);
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const R = 3.1; // turntable radius

  useFrame((_, dtRaw) => {
    if (!eng || !root.current) return;
    const dt = Math.min(dtRaw, 0.05);
    const t = local(s, i);
    const inView = t > 0 && t < 1;
    sm.current = damp(sm.current, s.lib.product, 10, Math.min(dtRaw, 0.25));
    const f = sm.current;
    const kc = Math.max(0, Math.min(PRODUCTS.length - 1, Math.floor(f)));
    if (inView && kc !== lastK.current) {
      if (lastK.current >= 0) sound?.whoosh();
      lastK.current = kc;
    }

    // engraving for every product near the centre, synced to scroll
    let head: [number, number] | null = null;
    PRODUCTS.forEach((_, k) => {
      if (Math.abs(k + 0.5 - f) > 1.3) return;
      const h = engs[k].draw(paces[k].update(markTarget(f, k), dt));
      if (k === kc) head = h ?? null;
    });
    const prog = paces[kc].value;
    on.current = fire.update(prog, dt);
    s.laser[i] = inView ? on.current : 0;

    // the rotary turns the column being marked to the top, under the lens; idles slowly otherwise
    const hd = head as [number, number] | null;
    if (hd && prog > 0.001 && prog < 0.999) {
      let target = -hd[0] * Math.PI * 2;
      while (target - angle.current > Math.PI) target -= Math.PI * 2;
      while (target - angle.current < -Math.PI) target += Math.PI * 2;
      angle.current = damp(angle.current, target, 28, dt);
    } else angle.current += dt * 0.3;

    // turntable: next product glides in from the left, previous one recedes to the right
    items.current.forEach((g, k) => {
      if (!g) return;
      const off = k + 0.5 - f;
      const pres = itemPresence(off);
      g.visible = pres > 0.002;
      if (!g.visible) return;
      const th = off * 0.85;
      g.position.set(-Math.sin(th) * R, 0, (Math.cos(th) - 1) * R);
      g.scale.setScalar(Math.max(0.0001, pres));
      const sp = spinners.current[k];
      if (sp) sp.rotation.y = k === kc ? angle.current : angle.current + off * 2.2;
    });

    // focus: the head rides the Z column so the lens stays one working distance above this product
    const spec = PRODUCTS[kc];
    const sc = scaleOf(kc);
    const top = AXIS_Y + (radiusAt(spec.outer, bandMid(spec)) + 0.004) * sc;
    const lensY = top + WORK_MM / MM;
    lift.current = damp(lift.current, (lensY - HEAD.y) / HEAD.scale - LENS_Y, 6, dt);
    if (carriage.current) carriage.current.position.y = lift.current;
    a.set(HEAD.x, HEAD.y + (LENS_Y + lift.current) * HEAD.scale, 0);

    // the spot: exactly where the engraving is being drawn, from the product's actual rotation
    const sp = spinners.current[kc];
    if (hd && sp) {
      const yy = spec.band[1] - hd[1] * (spec.band[1] - spec.band[0]);
      const rr = radiusAt(spec.outer, yy) + 0.006;
      const phi = hd[0] * Math.PI * 2;
      sp.updateWorldMatrix(true, false);
      b.copy(root.current.worldToLocal(sp.localToWorld(tmp.set(Math.sin(phi) * rr, yy, Math.cos(phi) * rr))));
    }
  });

  if (!mats) return null;
  const mount = (k: number, p: Spec, real: boolean) => {
    const sc = scaleOf(k);
    const xb = bandMid(p) * sc; // base end sits right of the lens so the band centre is under it
    return (
      <>
        <group position={[xb, AXIS_Y, 0]} rotation={ORIENT}>
          <group scale={sc}>
            {real ? (
              <group ref={(g) => { spinners.current[k] = g; }}>
                <Product spec={p} mats={mats} geos={geos[k]} k={k} />
                <Rotary spec={p} sc={sc} mats={mats} />
              </group>
            ) : (
              <MirrorSpin follow={spinners} k={k}>
                <Product spec={p} mats={mats} geos={geos[k]} k={k} />
                <Rotary spec={p} sc={sc} mats={mats} />
              </MirrorSpin>
            )}
          </group>
        </group>
        {/* rotary pedestal with the drive motor, beside the chuck */}
        <mesh material={mats.powder} position={[xb + 0.24, (AXIS_Y + FLOOR) / 2, 0]}><boxGeometry args={[0.26, AXIS_Y - FLOOR + 0.18, 0.34]} /></mesh>
        <mesh material={mats.brushed} position={[xb + 0.24, AXIS_Y, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.11, 0.11, 0.3, 32]} /></mesh>
        <mesh material={mats.powder} position={[xb + 0.24, FLOOR + 0.02, 0]}><boxGeometry args={[0.5, 0.04, 0.5]} /></mesh>
      </>
    );
  };
  return (
    // a little larger in frame; the floor stays below the camera line
    <group ref={root} position={[0, -0.28, 0]} scale={1.2}>
      {PRODUCTS.map((p, k) => (
        <group key={k} ref={(g) => { items.current[k] = g; }}>
          {mount(k, p, true)}
          {/* mirrored reflection under the glossy floor */}
          <group position={[0, 2 * FLOOR, 0]} scale={[1, -1, 1]}>{mount(k, p, false)}</group>
        </group>
      ))}
      {/* glossy black floor that dims the reflection */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR + 0.001, 0]} renderOrder={3}>
        <circleGeometry args={[6, 64]} />
        <meshBasicMaterial color="#040305" transparent opacity={0.8} depthWrite={false} />
      </mesh>
      <LaserMachine
        carriageRef={carriage}
        position={[HEAD.x, HEAD.y, 0]}
        scale={HEAD.scale}
        reach={1.4}
        drop={0.43 + (HEAD.y - FLOOR) / HEAD.scale}
        armAngle={i % 2 ? 0.28 : -0.28} // column behind the head, as on a real machine
      />
      <pointLight position={[2.2, 2.4, 2.6]} intensity={6} color="#ffffff" distance={9} />
      <pointLight position={[0.4, 1.4, 3.2]} intensity={8} color="#ffffff" distance={9} /> {/* front fill so black products read */}
      <pointLight position={[-2.4, 1.2, -1.5]} intensity={10} color={PAL.violet} distance={8} />
      <pointLight position={[2.4, 0.4, -2]} intensity={6} color={PAL.magenta} distance={7} />
      <Beam get={() => ({ a, b, on: on.current })} color={PAL.magenta} />
      <Sparks get={() => ({ p: b, on: on.current })} color={PAL.orange} normal={[0, 1, 0]} count={200} />
    </group>
  );
}

// keeps the mirrored copy rotating in sync with the real product
function MirrorSpin({ follow, k, children }: { follow: React.RefObject<(THREE.Group | null)[]>; k: number; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const src = follow.current?.[k];
    if (g.current && src) g.current.rotation.y = src.rotation.y;
  });
  return <group ref={g}>{children}</group>;
}
