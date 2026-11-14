"use client";
// The single WebGL stage behind the story. The camera flies between scene stations.
import { useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { Embers, PAL } from "../three/kit";
import { CHAPTERS, STATION_GAP, smooth, type StoryState } from "./store";
import { IndustryScene, MarkScene, PipelineScene, RingScene, RotaryScene, SerialScene } from "./Scenes";
import { sound } from "@/lib/sound";

// text sits left on even chapters → object sits right (and vice versa)
const side = (i: number) => (i % 2 === 0 ? 1.75 : -1.75);
const SCENES = [MarkScene, RotaryScene, RingScene, SerialScene, IndustryScene, PipelineScene];

function CameraRig({ s, active }: { s: StoryState; active: React.RefObject<boolean> }) {
  const look = useRef(new THREE.Vector3());
  const lastChapter = useRef(-1);
  useFrame(({ camera, size, clock }) => {
    // hold at each station for most of the chapter, then glide to the next
    const i = Math.min(CHAPTERS - 1, Math.floor(s.cf));
    const f = s.cf - i;
    const k = i >= CHAPTERS - 1 ? 0 : smooth((f - 0.72) / 0.28);
    const station = i + k;
    const x = station * STATION_GAP;
    const narrow = size.width < 768;
    const t = clock.elapsedTime;
    const tx = x + (narrow ? side(i) * (1 - k) + side(i + 1) * k : 0);
    camera.position.lerp(new THREE.Vector3(tx + Math.sin(t * 0.15) * 0.25, 1.5 + Math.sin(t * 0.2) * 0.08, narrow ? 9 : 7.2), 0.08);
    look.current.lerp(new THREE.Vector3(tx, 0.55, 0), 0.08);
    camera.lookAt(look.current);
    if (i !== lastChapter.current) {
      if (lastChapter.current >= 0) sound?.whoosh();
      lastChapter.current = i;
    }
    // laser loudness = the scene we're looking at
    sound?.laser(active.current ? (s.laser[Math.round(station)] ?? 0) : 0);
  });
  return null;
}

export default function StoryStage({ s, active }: { s: StoryState; active: React.RefObject<boolean> }) {
  return (
    <Canvas
      dpr={[1, 1.6]}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      camera={{ position: [0, 1.3, 6.4], fov: 32 }}
      frameloop="always"
    >
      <color attach="background" args={["#030203"]} />
      <fog attach="fog" args={["#030203", 7, 19]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 5, 4]} intensity={1.4} color="#ffe6d0" />
      <CameraRig s={s} active={active} />
      {SCENES.map((Scene, i) => (
        <group key={i} position={[i * STATION_GAP + side(i), 0, 0]}>
          <pointLight position={[-2, 2, 2.5]} intensity={14} color={PAL.copper} distance={9} />
          <pointLight position={[2.5, -0.5, 2]} intensity={10} color={PAL.magenta} distance={8} />
          <group scale={0.74}>
            <Scene s={s} i={i} />
          </group>
        </group>
      ))}
      <group position={[(CHAPTERS * STATION_GAP) / 2 - 7, 0, 0]}>
        <Embers count={900} spread={[CHAPTERS * STATION_GAP + 14, 9, 10]} />
      </group>
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.78} luminanceSmoothing={0.15} />
        <Vignette offset={0.25} darkness={0.75} />
      </EffectComposer>
    </Canvas>
  );
}
