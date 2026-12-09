"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

function Ticket({
  position,
  rotation,
  scale = 1,
  phase,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: number;
  phase: number;
}) {
  const group = useRef<THREE.Group>(null);
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#eeeee5";
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = "#6a853b";
    ctx.fillRect(28, 28, 456, 4);
    ctx.fillStyle = "#1b2a22";
    ctx.font = "600 22px Arial";
    ctx.fillText("EVENTRA  /  ADMIT ONE", 30, 72);
    ctx.font = "italic 48px Georgia";
    ctx.fillText("A night to remember", 30, 150);
    ctx.font = "600 16px Arial";
    ctx.fillText("OPEN DOOR · GOOD COMPANY · LIVE MUSIC", 30, 204);
    ctx.fillStyle = "#b9f17a";
    ctx.beginPath();
    ctx.arc(448, 184, 22, 0, Math.PI * 2);
    ctx.fill();
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, []);
  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    const w = 1.56;
    const h = 0.78;
    const notch = 0.13;
    shape.moveTo(-w / 2, -h / 2);
    shape.lineTo(w / 2, -h / 2);
    shape.lineTo(w / 2, -notch);
    shape.absarc(w / 2, 0, notch, -Math.PI / 2, Math.PI / 2, true);
    shape.lineTo(w / 2, h / 2);
    shape.lineTo(-w / 2, h / 2);
    shape.lineTo(-w / 2, notch);
    shape.absarc(-w / 2, 0, notch, Math.PI / 2, -Math.PI / 2, true);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.025,
      bevelThickness: 0.025,
      curveSegments: 12,
    });
  }, []);
  useEffect(() => () => texture?.dispose(), [texture]);

  useFrame(({ clock }, delta) => {
    if (!group.current) return;
    const t = clock.elapsedTime + phase;
    group.current.position.y = position[1] + Math.sin(t * 0.72) * 0.075;
    group.current.rotation.x = rotation[0] + Math.sin(t * 0.48) * 0.06;
    group.current.rotation.z = rotation[2] + Math.cos(t * 0.4) * 0.05;
    group.current.rotation.y += delta * 0.055;
  });

  if (!texture) return null;
  return (
    <group ref={group} position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial color="#eeeee5" roughness={0.42} metalness={0.08} clearcoat={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.084]}>
        <planeGeometry args={[1.46, 0.68]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      <mesh position={[0.27, 0, 0.065]}>
        <torusGeometry args={[0.085, 0.009, 8, 32]} />
        <meshStandardMaterial color="#6a853b" roughness={0.38} />
      </mesh>
    </group>
  );
}

function EventObject() {
  const object = useRef<THREE.Group>(null);
  const keyLight = useRef<THREE.PointLight>(null);
  const { pointer } = useThree();

  useFrame(({ clock }, delta) => {
    const group = object.current;
    if (!group) return;
    const t = clock.elapsedTime;
    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, -pointer.y * 0.22 + Math.sin(t * 0.2) * 0.018, 2.4, delta);
    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, pointer.x * 0.3 + t * 0.035, 2.4, delta);
    group.rotation.z = THREE.MathUtils.damp(group.rotation.z, pointer.x * -0.07, 2.4, delta);
    group.position.y = Math.sin(t * 0.36) * 0.045;
    group.position.x = 0.18;
    if (keyLight.current) {
      keyLight.current.position.x = THREE.MathUtils.damp(keyLight.current.position.x, 1.3 + pointer.x * 1.1, 2.2, delta);
      keyLight.current.position.y = THREE.MathUtils.damp(keyLight.current.position.y, 1.8 + pointer.y * 0.7, 2.2, delta);
    }
  });

  return (
    <>
      <ambientLight intensity={0.56} />
      <pointLight ref={keyLight} position={[1.3, 1.8, 3]} intensity={25} distance={9} color="#c9ff87" />
      <pointLight position={[-2.4, -0.5, 1.8]} intensity={12} distance={8} color="#47c6bc" />
      <group ref={object} scale={0.8}>
        <mesh>
          <torusKnotGeometry args={[0.74, 0.245, 220, 20, 2, 3]} />
          <meshPhysicalMaterial color="#baf878" metalness={0.56} roughness={0.23} clearcoat={1} clearcoatRoughness={0.16} emissive="#37604b" emissiveIntensity={0.45} />
        </mesh>
        <mesh rotation={[Math.PI / 2.2, 0.2, -0.24]} scale={1.31}>
          <torusGeometry args={[0.8, 0.012, 8, 160]} />
          <meshStandardMaterial color="#e9e6d6" metalness={0.72} roughness={0.3} transparent opacity={0.62} />
        </mesh>
        <mesh rotation={[0.16, -0.6, 0.5]} scale={1.48}>
          <torusGeometry args={[0.8, 0.006, 6, 160]} />
          <meshStandardMaterial color="#78cfc1" metalness={0.6} roughness={0.38} transparent opacity={0.44} />
        </mesh>
      </group>
      <Ticket position={[-0.26, 0.95, 0.35]} rotation={[0.42, -0.52, -0.2]} scale={0.56} phase={0.7} />
      <Ticket position={[1.14, -0.68, -0.24]} rotation={[-0.3, 0.46, 0.22]} scale={0.56} phase={2.1} />
    </>
  );
}

function AmbientLoop({ active }: { active: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (!active) return;
    let timer: number | undefined;
    let frame = 0;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      invalidate();
      timer = window.setTimeout(tick, 1000 / 30);
    };
    frame = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [active, invalidate]);
  return null;
}

export default function HeroScene({
  active,
  reducedMotion,
  onReady,
  onFailure,
}: {
  active: boolean;
  reducedMotion: boolean;
  onReady: () => void;
  onFailure: () => void;
}) {
  return (
    <Canvas
      camera={{ position: [0, 0, 4.6], fov: 37 }}
      dpr={[1, 1.25]}
      frameloop="demand"
      gl={{ alpha: true, antialias: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        gl.domElement.addEventListener("webglcontextlost", onFailure, { once: true });
        onReady();
      }}
      aria-hidden="true"
    >
      <EventObject />
      <AmbientLoop active={active && !reducedMotion} />
    </Canvas>
  );
}
