"use client";
// The single WebGL stage behind the story. The camera flies between scene stations.
import { useEffect, useRef, useState } from "react";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { Embers, PAL } from "../three/kit";
import { CHAPTERS, STATION_GAP, type StoryState } from "./store";
import { DrinkwareScene } from "./Drinkware";
import { JewelleryScene } from "./Jewellery";
import { IndustrialScene } from "./Industrial";
import { FeaturesScene } from "./Features";
import { AutomationScene } from "./Automation";
import { LasersScene } from "./Lasers";
import { InterfaceScene } from "./Interface";
import { IndustriesScene } from "./Industries";
import { FlatWorkScene } from "./FlatWork";
import { RotaryScene, SerialScene } from "./Scenes";
import { sound } from "@/lib/sound";

// text sits left on even chapters → object sits right (and vice versa)
const side = (i: number) => (i % 2 === 0 ? 1.75 : -1.75);
// Phones: scenes taller than the space above the story text get their own framing (look height, distance).
// Mark → Label → Log runs from the platform (y 0) up to the status pills (y ≈ 2.95).
const PHONE_FRAME: Partial<Record<number, { y: number; z: number }>> = { 9: { y: 1.79, z: 11 } };
const SCENES = [IndustrialScene, LasersScene, FeaturesScene, InterfaceScene, RotaryScene, DrinkwareScene, JewelleryScene, FlatWorkScene, SerialScene, AutomationScene, IndustriesScene];

// Dark photo studio for reflections: black room with a few softboxes and a violet
// kicker, prefiltered locally (no HDR download). Gives deep blacks + crisp highlights.
function studioScene() {
  const sc = new THREE.Scene();
  sc.background = new THREE.Color("#000000");
  const box = (w: number, h: number, color: string, intensity: number, pos: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    sc.add(m);
  };
  box(6, 1.2, "#ffffff", 5, [0, 6, 2]); // top strip
  box(1.4, 5, "#ffffff", 3.2, [-6, 1, 3]); // left strip
  box(1.4, 5, "#ffffff", 2.2, [6, 1, 1]); // right strip
  box(3, 3, "#5291ff", 1.4, [-3, 0.5, -6]); // violet rim light
  box(2.5, 2.5, "#2bc0ff", 0.8, [4, -1, -5]); // magenta accent
  return sc;
}

function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const src = studioScene();
    const tex = pm.fromScene(src, 0.02).texture;
    scene.environment = tex;
    scene.environmentIntensity = 1;
    return () => {
      scene.environment = null;
      tex.dispose();
      pm.dispose();
      src.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (m.material as THREE.Material | undefined)?.dispose();
      });
    };
  }, [gl, scene]);
  return null;
}

function CameraRig({ s, active, stations }: { s: StoryState; active: React.RefObject<boolean>; stations: React.RefObject<(THREE.Group | null)[]> }) {
  const look = useRef(new THREE.Vector3());
  const lastChapter = useRef(-1);
  const viewKey = useRef("");
  useFrame(({ camera, size, clock }, delta) => {
    // hold at each station for most of the chapter, then glide to the next
    const i = Math.min(CHAPTERS - 1, Math.floor(s.cf));
    const f = s.cf - i;
    const g = Math.max(0, Math.min(1, (f - 0.68) / 0.32));
    const k = i >= CHAPTERS - 1 ? 0 : g < 0.5 ? 4 * g * g * g : 1 - Math.pow(-2 * g + 2, 3) / 2; // easeInOutCubic
    const station = i + k;
    const x = station * STATION_GAP;
    const narrow = size.width < 768;
    const t = clock.elapsedTime;
    const tx = x + (narrow ? side(i) * (1 - k) + side(i + 1) * k : 0);
    const pull = Math.sin(k * Math.PI) * 1.6; // dolly back mid-glide
    // cull scenes that are off-screen: only the current and neighbouring stations render
    stations.current?.forEach((g, j) => { if (g) g.visible = Math.abs(j - station) < 1.05; });
    const ease = 1 - Math.exp(-Math.min(delta, 0.1) * 10);
    const frame = (j: number) => (narrow && PHONE_FRAME[j]) || { y: 0.72, z: narrow ? 9 : 7.2 };
    const fa = frame(i), fb = frame(Math.min(CHAPTERS - 1, i + 1));
    const lookY = fa.y + (fb.y - fa.y) * k, camZ = fa.z + (fb.z - fa.z) * k;
    // the camera rises with the look point, so the viewing angle stays the same
    camera.position.lerp(new THREE.Vector3(tx + Math.sin(t * 0.15) * 0.2, 1.75 + (lookY - 0.72) + Math.sin(t * 0.2) * 0.06 + pull * 0.25, camZ + pull), ease);
    look.current.lerp(new THREE.Vector3(tx, lookY, 0), ease);
    camera.lookAt(look.current);
    // phones: the story text sits in the lower half of the screen, so draw the subject higher up.
    // A view offset shifts the picture without changing the perspective.
    const shift = narrow ? Math.round(size.height * 0.22) : 0;
    const key = `${size.width}x${size.height}:${shift}`;
    if (key !== viewKey.current) {
      viewKey.current = key;
      const cam = camera as THREE.PerspectiveCamera;
      if (shift) cam.setViewOffset(size.width, size.height, 0, shift, size.width, size.height);
      else cam.clearViewOffset();
    }
    if (i !== lastChapter.current) {
      if (lastChapter.current >= 0) sound?.whoosh();
      lastChapter.current = i;
    }
    // laser loudness = the scene we're looking at
    sound?.laser(active.current ? (s.laser[Math.round(station)] ?? 0) : 0);
  });
  return null;
}

export default function StoryStage({ s, active, running }: { s: StoryState; active: React.RefObject<boolean>; running: boolean }) {
  const stations = useRef<(THREE.Group | null)[]>([]);
  const [dpr, setDpr] = useState(1.5);
  return (
    <Canvas
      dpr={dpr}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      camera={{ position: [0, 1.3, 6.4], fov: 32 }}
      frameloop={running ? "always" : "never"}
    >
      <color attach="background" args={["#030203"]} />
      <fog attach="fog" args={["#030203", 7, 19]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 5, 4]} intensity={1.4} color="#ffe6d0" />
      <StudioEnvironment />
      <CameraRig s={s} active={active} stations={stations} />
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.5)} />
      {SCENES.map((Scene, i) => (
        <group key={i} ref={(g) => { stations.current[i] = g; }} position={[i * STATION_GAP + side(i), 0, 0]}>
          <pointLight position={[-2, 2, 2.5]} intensity={10} color="#ffffff" distance={9} />
          <pointLight position={[2.5, -0.5, -1.5]} intensity={4} color={PAL.violet} distance={8} />
          <group scale={0.74}>
            <Scene s={s} i={i} />
          </group>
        </group>
      ))}
      <group position={[(CHAPTERS * STATION_GAP) / 2 - 7, 0, 0]}>
        <Embers count={500} spread={[CHAPTERS * STATION_GAP + 14, 9, 10]} />
      </group>
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.78} luminanceSmoothing={0.15} />
        <Vignette offset={0.25} darkness={0.75} />
      </EffectComposer>
    </Canvas>
  );
}
