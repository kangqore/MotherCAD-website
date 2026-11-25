"use client";
// Dotted data globe: lit indigo sphere, glowing rim, morphing land dots, city energy beams, sonar ripples and comet arcs.
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { LAND_DOTS } from "./landDots";
import { MOTHERCAD_DOTS, KANGQORE_DOTS } from "./logoDots";

const R = 1;
const toVec = (lat: number, lng: number, r = R) => {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lng + 180);
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
};

// Maker and manufacturing hubs the arcs fly between.
const CITIES: [number, number][] = [
  [28.6, 77.2], [19.1, 72.9], [12.97, 77.6], [22.5, 114.1], [31.2, 121.5], [35.7, 139.7], [37.6, 127.0], [1.35, 103.8],
  [52.5, 13.4], [51.5, -0.1], [48.9, 2.35], [45.5, 9.2], [40.4, -3.7], [55.8, 37.6], [25.2, 55.3], [30.0, 31.2],
  [40.7, -74.0], [41.9, -87.6], [37.8, -122.4], [34.0, -118.2], [43.7, -79.4], [19.4, -99.1], [-23.5, -46.6], [-33.9, 151.2], [-26.2, 28.0],
];

function Sphere() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { light: { value: new THREE.Vector3(-0.6, 0.7, 0.6).normalize() } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 light; varying vec3 vN; varying vec3 vV;
      void main(){
        float d = clamp(dot(vN, light) * .5 + .5, 0., 1.);
        vec3 c = mix(vec3(.01,.02,.05), vec3(.12,.27,.68), pow(d, 2.2));
        float rim = pow(1. - max(dot(vN, vV), 0.), 3.);
        c += vec3(.5,.58,1.) * rim * d * 1.1;
        gl_FragColor = vec4(c, 1.);
      }`,
  }), []);
  return <mesh material={mat}><sphereGeometry args={[R, 96, 96]} /></mesh>;
}

function Atmosphere() {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec3 vN; void main(){ float i = pow(max(.62 - dot(vN, vec3(0,0,1.)), 0.), 4.); float side = clamp(dot(normalize(vN.xy + 1e-4), normalize(vec2(-.6,.7))) * .5 + .6, 0., 1.); gl_FragColor = vec4(vec3(.4,.5,1.), 1.) * i * side * 3.2; }`,
  }), []);
  return <mesh material={mat} scale={1.1}><sphereGeometry args={[R, 64, 64]} /></mesh>;
}

// Each dot has three homes on the globe's surface: its spot on a continent, in the MotherCAD "C" and in the
// Kangqore head. The logos are drawn on the side of the globe facing the viewer, like continents.
const PHASE = 7; // seconds per shape: hold, then morph into the next
const MORPH = 5; // slow glide into the next form
const LOGO_SCALE = 0.95; // logo size on the globe face
const ease = (x: number) => x * x * (3 - 2 * x);

// Bhagavad Gita 4.7–4.8. Its syllables flow through the dots while they travel between shapes.
const SHLOKA = `यदा यदा हि धर्मस्य ग्लानिर्भवति भारत ।
अभ्युत्थानमधर्मस्य तदात्मानं सृजाम्यहम् ॥ ७ ॥
परित्राणाय साधूनाम् विनाशाय च दुष्कृताम् ।
धर्मसंस्थापनार्थाय सम्भवामि युगे युगे ॥ ८ ॥`;
// Java that streams through the dots and beams alongside the binary and the verse.
const JAVA = `public class MotherCAD{public static void main(String[] args){Laser laser=new Laser();laser.power(80);laser.speed(1200);laser.mark("KANGQORE");System.out.println("done");}}`;
const ATLAS_GRID = 14; // 14×14 glyph cells
const MAX_SEQ = 160;

/** Draws every distinct verse syllable and Java character into one texture; returns both texts as lists of cells. */
function buildGlyphAtlas() {
  const text = SHLOKA.replace(/\s+/g, "");
  const seg = typeof Intl !== "undefined" && "Segmenter" in Intl
    ? Array.from(new Intl.Segmenter("hi", { granularity: "grapheme" }).segment(text), (x) => x.segment)
    : Array.from(text);
  const cells: string[] = [];
  const cellOf = (g: string) => { let k = cells.indexOf(g); if (k < 0) { k = cells.length; cells.push(g); } return k; };
  const seq = seg.slice(0, MAX_SEQ).map(cellOf);
  const firstJava = cells.length;
  const jseq = Array.from(JAVA.replace(/\s+/g, "")).slice(0, MAX_SEQ).map(cellOf);
  const cell = 64, cv = document.createElement("canvas");
  cv.width = cv.height = cell * ATLAS_GRID;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = `700 ${cell * 0.7}px "Noto Sans Devanagari", "Kohinoor Devanagari", "Devanagari Sangam MN", "Nirmala UI", "Mangal", sans-serif`;
  const devanagari = ctx.font;
  const mono = `700 ${cell * 0.72}px "JetBrains Mono", "SF Mono", Menlo, Consolas, "Courier New", monospace`;
  cells.slice(0, ATLAS_GRID * ATLAS_GRID).forEach((g, i) => {
    ctx.font = i >= firstJava ? mono : devanagari;
    ctx.fillText(g, (i % ATLAS_GRID + 0.5) * cell, (Math.floor(i / ATLAS_GRID) + 0.55) * cell);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = false;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  const pad = (a: number[]) => new Array(MAX_SEQ).fill(0).map((_, i) => a[i] ?? 0);
  return { tex, seq: pad(seq), seqLen: seq.length, jseq: pad(jseq), jseqLen: jseq.length };
}

function MorphDots({ globe, shape }: { globe: React.RefObject<THREE.Group | null>; shape?: 0 | 1 | 2 }) {
  const { geo, mat } = useMemo(() => {
    const n = LAND_DOTS.length / 2;
    const land = new Float32Array(n * 3), a = new Float32Array(n * 3), b = new Float32Array(n * 3);
    const idx = new Float32Array(n).map((_, i) => i);
    const seed = new Float32Array(n), showA = new Float32Array(n), showB = new Float32Array(n);
    // logos use fewer spots than the continents; spare dots stack on visible ones, so only show one per spot
    const seenA = new Set<string>(), seenB = new Set<string>();
    const first = (seen: Set<string>, x: number, y: number) => { const k = `${x},${y}`; if (seen.has(k)) return 0; seen.add(k); return 1; };
    // wrap a flat logo point onto the front of the sphere (orthographic, so it reads undistorted)
    const onFace = (x: number, y: number, out: Float32Array, i: number) => {
      x *= LOGO_SCALE; y *= LOGO_SCALE;
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      new THREE.Vector3(x, y, z).setLength(R * 1.003).toArray(out, i * 3);
    };
    for (let i = 0; i < n; i++) {
      toVec(LAND_DOTS[i * 2], LAND_DOTS[i * 2 + 1], R * 1.003).toArray(land, i * 3);
      onFace(MOTHERCAD_DOTS[i * 2], MOTHERCAD_DOTS[i * 2 + 1], a, i);
      onFace(KANGQORE_DOTS[i * 2], KANGQORE_DOTS[i * 2 + 1], b, i);
      seed[i] = Math.random();
      showA[i] = first(seenA, MOTHERCAD_DOTS[i * 2], MOTHERCAD_DOTS[i * 2 + 1]);
      showB[i] = first(seenB, KANGQORE_DOTS[i * 2], KANGQORE_DOTS[i * 2 + 1]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(land, 3));
    geo.setAttribute("aA", new THREE.BufferAttribute(a, 3));
    geo.setAttribute("aB", new THREE.BufferAttribute(b, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    geo.setAttribute("aShowA", new THREE.BufferAttribute(showA, 1));
    geo.setAttribute("aShowB", new THREE.BufferAttribute(showB, 1));
    geo.setAttribute("aIdx", new THREE.BufferAttribute(idx, 1));
    const atlas = buildGlyphAtlas();
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: {
        uGlobe: { value: new THREE.Matrix4() }, uW: { value: new THREE.Vector3(1, 0, 0) }, uTime: { value: 0 }, uPx: { value: 1 },
        uAtlas: { value: atlas.tex }, uSeq: { value: atlas.seq }, uSeqLen: { value: atlas.seqLen },
        uJSeq: { value: atlas.jseq }, uJLen: { value: atlas.jseqLen },
      },
      vertexShader: `
        uniform mat4 uGlobe; uniform vec3 uW; uniform float uTime; uniform float uPx;
        uniform float uSeq[${MAX_SEQ}]; uniform float uSeqLen; uniform float uJSeq[${MAX_SEQ}]; uniform float uJLen;
        attribute vec3 aA; attribute vec3 aB; attribute float aSeed, aShowA, aShowB, aIdx;
        varying float vA; varying float vDigit; varying float vGlow; varying float vSan; varying float vJava; varying float vCell;
        void main(){
          vec3 land = (uGlobe * vec4(position, 1.)).xyz;
          vec3 p = land * uW.x + aA * uW.y + aB * uW.z;
          // stay on the globe's surface while gliding; lift slightly mid-move
          float flux = 1. - max(uW.x, max(uW.y, uW.z));
          float len = length(p);
          p = (len > 1e-4 ? p / len : vec3(0., 0., 1.)) * 1.003 * (1. + flux * (.04 + aSeed * .06));
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          // mid-journey, more and more dots become syllables of the verse, which scroll along the rows
          vSan = step(aSeed, flux * .3);
          // about a fifth of the dots always show Java, scrolling along the rows like source code
          vJava = (1. - vSan) * step(fract(aSeed * 97.31), .2);
          vCell = vSan > .5 ? uSeq[int(mod(aIdx + floor(uTime * 3.), uSeqLen))] : uJSeq[int(mod(aIdx + floor(uTime * 2.), uJLen))];
          gl_PointSize = uPx * (vSan > .5 ? 16. : vJava > .5 ? 8. : 6.5) * (3.1 / -mv.z);
          // far-side dots fade so the globe reads as solid; stacked logo spares stay hidden
          vA = smoothstep(-.15, .2, p.z) * (uW.x + uW.y * aShowA + uW.z * aShowB);
          // each dot flips between 0 and 1 at its own random rhythm, flashing brighter as it flips
          float rate = .25 + aSeed * .9;
          float tick = floor(uTime * rate + aSeed * 50.);
          vDigit = step(.5, fract(sin(tick * 12.9898 + aSeed * 78.233) * 43758.5453));
          vGlow = 1. - smoothstep(0., .25, fract(uTime * rate + aSeed * 50.));
        }`,
      fragmentShader: `
        uniform sampler2D uAtlas;
        varying float vA; varying float vDigit; varying float vGlow; varying float vSan; varying float vJava; varying float vCell;
        void main(){
          vec2 c = gl_PointCoord - .5; c.y = -c.y;
          float ink;
          if (vSan + vJava > .5) {
            vec2 cell = vec2(mod(vCell, ${ATLAS_GRID}.), floor(vCell / ${ATLAS_GRID}.));
            ink = texture2D(uAtlas, (cell + gl_PointCoord) / ${ATLAS_GRID}.).a;
            if (ink < .35) discard;
            vec3 col = vSan > .5 ? vec3(.93, .94, 1.) : vec3(.62, .78, 1.);
            gl_FragColor = vec4(col, smoothstep(.35, .7, ink) * vA);
            return;
          }
          if (vDigit > .5) {
            // "1": stem, flag and foot
            float stem = step(abs(c.x - .02), .06) * step(abs(c.y), .36);
            float flag = step(abs(c.y - .26 + (c.x + .1) * .7), .06) * step(-.17, c.x) * step(c.x, .02);
            float foot = step(abs(c.y + .36), .05) * step(abs(c.x - .02), .17);
            ink = max(stem, max(flag, foot));
          } else {
            // "0": oval ring
            float r = length(c / vec2(.26, .38));
            ink = step(.72, r) * step(r, 1.);
          }
          if (ink < .5) discard;
          vec3 col = mix(vec3(.56, .61, 1.), vec3(.88, .9, 1.), vGlow);
          gl_FragColor = vec4(col, (.85 + vGlow * .15) * vA);
        }`,
    });
    return { geo, mat };
  }, []);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const u = mat.uniforms;
    u.uTime.value = t;
    u.uPx.value = state.gl.getPixelRatio();
    if (globe.current) u.uGlobe.value.copy(globe.current.matrixWorld);
    // land → MotherCAD → Kangqore → land, one shape every PHASE seconds
    const k = Math.floor(t / PHASE) % 3, f = t % PHASE;
    const m = ease(Math.max(0, (f - (PHASE - MORPH)) / MORPH));
    const w = [0, 0, 0];
    if (shape !== undefined) w[shape] = 1;
    else { w[k] = 1 - m; w[(k + 1) % 3] = m; }
    u.uW.value.set(w[0], w[1], w[2]);
  });
  return <points geometry={geo} material={mat} renderOrder={2} />;
}

const rand = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
// Orients an object on the globe: +Y points straight out of the surface at p.
const surfaceQuat = (p: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());

/** Code beams: binary, the verse and Java rise out of each city as a column of glyphs — cyan at the base, a white syllable
 *  at the tip, a pulse of light climbing through, and the column slowly growing and shrinking. */
function Beams() {
  const { geo, mat } = useMemo(() => {
    const rnd = rand(7);
    const STACK = 9; // most syllables a column can hold
    const beams = CITIES.length * 4, n = beams * STACK;
    const base = new Float32Array(n * 3), k = new Float32Array(n), seed = new Float32Array(n), h = new Float32Array(n), off = new Float32Array(n);
    let i = 0;
    for (const [lat, lng] of CITIES) for (let b = 0; b < 4; b++) {
      const p = toVec(lat + (rnd() - .5) * 5, lng + (rnd() - .5) * 7);
      const s = rnd(), height = 0.07 + rnd() * 0.2, o = Math.floor(rnd() * 200);
      for (let j = 0; j < STACK; j++, i++) { p.toArray(base, i * 3); k[i] = j; seed[i] = s; h[i] = height; off[i] = o; }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(base, 3));
    geo.setAttribute("aK", new THREE.BufferAttribute(k, 1));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    geo.setAttribute("aH", new THREE.BufferAttribute(h, 1));
    geo.setAttribute("aOff", new THREE.BufferAttribute(off, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
    const atlas = buildGlyphAtlas();
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uPx: { value: 1 }, uAtlas: { value: atlas.tex },
        uSeq: { value: atlas.seq }, uSeqLen: { value: atlas.seqLen }, uJSeq: { value: atlas.jseq }, uJLen: { value: atlas.jseqLen },
      },
      vertexShader: `
        uniform float uTime; uniform float uPx; uniform float uSeq[${MAX_SEQ}]; uniform float uSeqLen;
        uniform float uJSeq[${MAX_SEQ}]; uniform float uJLen;
        attribute float aK, aSeed, aH, aOff;
        varying float vT; varying float vPulse; varying float vCell; varying float vOn; varying float vBin; varying float vDigit;
        float hash(float x){ return fract(sin(x * 12.9898 + 4.1) * 43758.5453); }
        const float GAP = .028; // spacing between stacked syllables
        void main(){
          // column height breathes; syllables above it switch off, so the column grows and shrinks
          float h = aH * (.6 + .4 * sin(uTime * .9 + aSeed * 6.28));
          float y = aK * GAP;
          vOn = step(y, h);
          vT = y / max(h, GAP);                       // 0 at the city, 1 at the tip
          float head = floor(h / GAP);
          vPulse = smoothstep(.18, 0., abs(vT - fract(uTime * .55 + aSeed)));
          // the verse streams upward through the column
          float step_ = floor(uTime * (1.5 + aSeed * 1.5));
          float stream = aOff + step_ - aK;
          // the stream mixes binary (~40%), the verse (~35%) and Java (~25%); tied to the stream so all rise together
          float pick = hash(stream + aSeed * 97.);
          vBin = step(pick, .4);
          vCell = pick < .75 ? uSeq[int(mod(stream, uSeqLen))] : uJSeq[int(mod(stream, uJLen))];
          vDigit = step(.5, hash(stream * 1.7 + 11.));
          vec3 p = position * (1.006 + y);
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          float isHead = step(head - .5, aK) * step(aK, head + .5);
          gl_PointSize = uPx * (9. + isHead * 2.5) * (3.1 / -mv.z);
          vT = mix(vT, 1., isHead);
        }`,
      fragmentShader: `
        uniform sampler2D uAtlas;
        varying float vT; varying float vPulse; varying float vCell; varying float vOn; varying float vBin; varying float vDigit;
        void main(){
          if (vOn < .5) discard;
          float ink;
          if (vBin > .5) {
            vec2 c = (gl_PointCoord - .5) * vec2(1., -1.) * 1.35;
            if (vDigit > .5) {
              float stem = step(abs(c.x - .02), .06) * step(abs(c.y), .36);
              float flag = step(abs(c.y - .26 + (c.x + .1) * .7), .06) * step(-.17, c.x) * step(c.x, .02);
              float foot = step(abs(c.y + .36), .05) * step(abs(c.x - .02), .17);
              ink = max(stem, max(flag, foot));
            } else {
              float r = length(c / vec2(.26, .38));
              ink = step(.72, r) * step(r, 1.);
            }
          } else {
            vec2 cell = vec2(mod(vCell, ${ATLAS_GRID}.), floor(vCell / ${ATLAS_GRID}.));
            ink = smoothstep(.35, .7, texture2D(uAtlas, (cell + gl_PointCoord) / ${ATLAS_GRID}.).a);
          }
          if (ink < .05) discard;
          float cap = smoothstep(.92, 1., vT);
          vec3 c = mix(vec3(.25, .78, 1.), vec3(.9, .96, 1.), max(cap, vPulse));
          float a = (1. - vT * .65) * .9 + vPulse * .6 + cap;
          gl_FragColor = vec4(c, ink * clamp(a, 0., 1.));
        }`,
    });
    return { geo, mat };
  }, []);
  useFrame((state) => { mat.uniforms.uTime.value = state.clock.elapsedTime; mat.uniforms.uPx.value = state.gl.getPixelRatio(); });
  return <points geometry={geo} material={mat} />;
}

/** Sonar rings rippling out from each city, plus a ripple wherever an arc lands. */
function Ripple({ at, phase, size = 0.07 }: { at: THREE.Vector3; phase: () => number; size?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#8fe0ff", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), []);
  const q = useMemo(() => surfaceQuat(at).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)), [at]);
  useFrame(() => {
    const m = ref.current; if (!m) return;
    const s = phase();
    m.visible = s >= 0 && s <= 1;
    m.scale.setScalar(0.002 + s * size);
    mat.opacity = (1 - s) * 0.8;
  });
  return (
    <mesh ref={ref} position={at.clone().multiplyScalar(1.004)} quaternion={q} material={mat}>
      <ringGeometry args={[0.82, 1, 40]} />
    </mesh>
  );
}

function CityPulses() {
  const clock = useRef(0);
  useFrame((_, dt) => { clock.current += dt; });
  const cities = useMemo(() => CITIES.map(([lat, lng], i) => ({ p: toVec(lat, lng), off: i * 0.37 })), []);
  return <>{cities.map(({ p, off }, i) => <Ripple key={i} at={p} size={0.05} phase={() => ((clock.current * 0.45 + off) % 1)} />)}</>;
}

/** Comet arcs: a white-hot head with a pink→violet→cyan tail over a faint dashed route, ending in an impact ripple. */
const ARC_CYCLE = 4.5;
function Arc({ from, to, delay }: { from: [number, number]; to: [number, number]; delay: number }) {
  const t = useRef(0);
  const { geo, mat, curve, end } = useMemo(() => {
    const a = toVec(...from), b = toVec(...to);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.setLength(R + 0.08 + a.distanceTo(b) * 0.5);
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const geo = new THREE.TubeGeometry(curve, 96, 0.0028, 5, false);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uHead: { value: 0 } },
      vertexShader: `varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `
        uniform float uHead; varying float vU;
        void main(){
          float d = uHead - vU;
          float tail = d >= 0. ? pow(max(0., 1. - d / .45), 2.2) : 0.;
          float route = step(.5, fract(vU * 46.)) * .07;
          vec3 c = mix(vec3(.3,.85,1.), mix(vec3(0.38,0.63,1), vec3(0.42,0.84,1), smoothstep(.25,.75,tail)), smoothstep(0.,.35,tail));
          c = mix(c, vec3(1.), smoothstep(.9, 1., tail));
          gl_FragColor = vec4(c, max(route, tail));
        }`,
    });
    return { geo, mat, curve, end: b };
  }, [from, to]);
  const head = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    t.current += dt;
    const u = ((t.current + delay) % ARC_CYCLE) / ARC_CYCLE * 1.6; // 0..1 flight, then tail drains
    mat.uniforms.uHead.value = u;
    if (head.current) {
      head.current.visible = u <= 1;
      if (u <= 1) head.current.position.copy(curve.getPoint(u));
    }
  });
  const landed = () => (((t.current + delay) % ARC_CYCLE) / ARC_CYCLE * 1.6 - 1) / 0.35;
  return (
    <>
      <mesh geometry={geo} material={mat} />
      <mesh ref={head}>
        <sphereGeometry args={[0.009, 10, 8]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <Ripple at={end} phase={landed} size={0.09} />
    </>
  );
}

function World({ shape }: { shape?: 0 | 1 | 2 }) {
  const g = useRef<THREE.Group>(null);
  const arcs = useMemo(() => {
    const out: { from: [number, number]; to: [number, number]; delay: number }[] = [];
    let seed = 42; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 14; i++) {
      const a = CITIES[Math.floor(rnd() * CITIES.length)];
      let b = CITIES[Math.floor(rnd() * CITIES.length)];
      if (a === b) b = CITIES[(CITIES.indexOf(a) + 5) % CITIES.length];
      out.push({ from: a, to: b, delay: rnd() * ARC_CYCLE });
    }
    return out;
  }, []);
  useFrame((state, dt) => {
    if (!g.current) return;
    g.current.rotation.y += dt * 0.06;
    // gentle tilt toward the pointer
    g.current.rotation.x += (state.pointer.y * 0.15 + 0.25 - g.current.rotation.x) * 0.05;
  });
  return (
    <>
    <group ref={g} rotation={[0.25, -1.9, 0]}>
      <Sphere />
      <Beams />
      <CityPulses />
      {arcs.map((a, i) => <Arc key={i} {...a} />)}
    </group>
    <MorphDots globe={g} shape={shape} />
    </>
  );
}

/** `shape` freezes the dots on one form (0 continents, 1 MotherCAD, 2 Kangqore); omit it to loop. */
export default function Globe({ shape }: { shape?: 0 | 1 | 2 }) {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 3.1], fov: 45 }} gl={{ alpha: true, antialias: true }}>
      <Atmosphere />
      <World shape={shape} />
    </Canvas>
  );
}
