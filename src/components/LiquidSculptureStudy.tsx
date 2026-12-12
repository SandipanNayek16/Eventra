"use client";

import { useEffect, useRef } from "react";
import { getMotionQuality } from "@/lib/motion";

export default function LiquidSculptureStudy() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let frame = 0;
    let renderer: import("three").WebGLRenderer | undefined;
    let geometry: import("three").BufferGeometry | undefined;
    let material: import("three").MeshPhysicalMaterial | undefined;
    let environment: import("three").CanvasTexture | undefined;
    let haloGeometry: import("three").TorusGeometry | undefined;
    let haloMaterial: import("three").MeshBasicMaterial | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let removePointerListeners: (() => void) | undefined;
    let removeMotionListener: (() => void) | undefined;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileOrCoarse = window.matchMedia("(max-width: 680px), (pointer: coarse)");

    const init = async () => {
      if (mobileOrCoarse.matches || getMotionQuality() === "lite") {
        canvas.dataset.webglState = "fallback";
        return;
      }
      try {
        const THREE = await import("three");
        if (disposed || !canvas.isConnected) return;

        const bounds = canvas.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        const quality = getMotionQuality();
        const staticMotion = reducedMotion.matches;
        renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: quality === "high",
          powerPreference: "low-power",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === "high" ? 1.5 : 1.15));
        renderer.setSize(bounds.width, bounds.height, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(33, bounds.width / bounds.height, 0.1, 40);
        camera.position.set(0, 0.06, 4.25);
        const ambient = new THREE.HemisphereLight(0xe7f5d7, 0x192013, 1.5);
        scene.add(ambient);
        const key = new THREE.DirectionalLight(0xf6ffe8, 5.4);
        key.position.set(-3.2, 4.2, 4.8);
        scene.add(key);
        const rim = new THREE.PointLight(0x93fa91, 18, 8);
        rim.position.set(2.6, -0.6, 2.2);
        scene.add(rim);
        const coolRim = new THREE.PointLight(0x8cc7f1, 12, 8);
        coolRim.position.set(-2.3, -1.4, -1.8);
        scene.add(coolRim);

        const envCanvas = document.createElement("canvas");
        envCanvas.width = 512;
        envCanvas.height = 256;
        const context = envCanvas.getContext("2d");
        if (context) {
          const gradient = context.createLinearGradient(0, 0, 0, envCanvas.height);
          gradient.addColorStop(0, "#d9e4d1");
          gradient.addColorStop(0.24, "#303a2d");
          gradient.addColorStop(0.53, "#111611");
          gradient.addColorStop(0.75, "#77916d");
          gradient.addColorStop(1, "#20291e");
          context.fillStyle = gradient;
          context.fillRect(0, 0, envCanvas.width, envCanvas.height);
          const strips = [
            [48, 0, 20, 256, "#f4ffe5"],
            [142, 18, 16, 176, "#96e77f"],
            [294, 0, 34, 256, "#e9f7df"],
            [430, 28, 13, 188, "#a7d9f8"],
          ] as const;
          for (const [x, y, width, height, color] of strips) {
            context.shadowColor = color;
            context.shadowBlur = 20;
            context.fillStyle = color;
            context.fillRect(x, y, width, height);
          }
        }
        environment = new THREE.CanvasTexture(envCanvas);
        environment.mapping = THREE.EquirectangularReflectionMapping;
        environment.colorSpace = THREE.SRGBColorSpace;
        scene.environment = environment;

        geometry = new THREE.IcosahedronGeometry(0.96, quality === "lite" ? 3 : 4);
        material = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#a6c58c"),
          metalness: 0.96,
          roughness: 0.16,
          clearcoat: 1,
          clearcoatRoughness: 0.09,
          envMapIntensity: 1.8,
        });
        material.onBeforeCompile = (shader) => {
          shader.uniforms.uTime = { value: 0 };
          shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`;
          shader.vertexShader = shader.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
             float swellA = sin(position.x * 4.2 + uTime * 0.72) * cos(position.y * 3.3 - uTime * 0.48);
             float swellB = sin(position.z * 5.4 - uTime * 0.58 + position.y * 2.0);
             transformed += normal * (swellA * 0.045 + swellB * 0.028);`,
          );
          material!.userData.shader = shader;
        };
        const sculpture = new THREE.Mesh(geometry, material);
        sculpture.rotation.set(-0.18, -0.36, 0.12);
        scene.add(sculpture);

        haloGeometry = new THREE.TorusGeometry(1.27, 0.003, 6, 160);
        haloMaterial = new THREE.MeshBasicMaterial({ color: 0xc7f99d, transparent: true, opacity: 0.48 });
        const halo = new THREE.Mesh(haloGeometry, haloMaterial);
        halo.rotation.set(0.84, 0.1, -0.38);
        scene.add(halo);

        const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
        const onPointerMove = (event: PointerEvent) => {
          if (event.pointerType === "touch" || reducedMotion.matches) return;
          const rect = canvas.getBoundingClientRect();
          pointer.targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.42;
          pointer.targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 0.34;
        };
        const onPointerLeave = () => { pointer.targetX = 0; pointer.targetY = 0; };
        canvas.addEventListener("pointermove", onPointerMove, { passive: true });
        canvas.addEventListener("pointerleave", onPointerLeave, { passive: true });
        removePointerListeners = () => {
          canvas.removeEventListener("pointermove", onPointerMove);
          canvas.removeEventListener("pointerleave", onPointerLeave);
        };

        const clock = new THREE.Clock(!staticMotion);
        const render = () => {
          if (disposed || !renderer) return;
          const isStatic = reducedMotion.matches;
          const time = isStatic ? 0 : clock.getElapsedTime();
          const shader = material?.userData.shader as { uniforms: { uTime: { value: number } } } | undefined;
          if (shader) shader.uniforms.uTime.value = time;
          pointer.x += (pointer.targetX - pointer.x) * 0.075;
          pointer.y += (pointer.targetY - pointer.y) * 0.075;
          sculpture.rotation.y = -0.36 + pointer.x + Math.sin(time * 0.24) * 0.08;
          sculpture.rotation.x = -0.18 + pointer.y + Math.cos(time * 0.19) * 0.045;
          halo.rotation.z = -0.38 + pointer.x * 0.24;
          renderer.render(scene, camera);
          if (!isStatic) frame = window.requestAnimationFrame(render);
        };
        render();
        const onMotionPreferenceChange = () => {
          window.cancelAnimationFrame(frame);
          if (reducedMotion.matches) render();
          else {
            clock.start();
            render();
          }
        };
        reducedMotion.addEventListener("change", onMotionPreferenceChange);
        removeMotionListener = () => reducedMotion.removeEventListener("change", onMotionPreferenceChange);

        resizeObserver = new ResizeObserver(() => {
          if (!renderer || !canvas.isConnected) return;
          const next = canvas.getBoundingClientRect();
          if (!next.width || !next.height) return;
          camera.aspect = next.width / next.height;
          camera.updateProjectionMatrix();
          renderer.setSize(next.width, next.height, false);
          if (reducedMotion.matches) renderer.render(scene, camera);
        });
        resizeObserver.observe(canvas);

        const removeResources = () => {
          cancelAnimationFrame(frame);
          resizeObserver?.disconnect();
          removePointerListeners?.();
          removeMotionListener?.();
          haloGeometry?.dispose();
          haloMaterial?.dispose();
          geometry?.dispose();
          material?.dispose();
          environment?.dispose();
          renderer?.dispose();
        };
        cleanup = removeResources;
      } catch {
        cancelAnimationFrame(frame);
        resizeObserver?.disconnect();
        removePointerListeners?.();
        removeMotionListener?.();
        haloGeometry?.dispose();
        haloMaterial?.dispose();
        geometry?.dispose();
        material?.dispose();
        environment?.dispose();
        renderer?.dispose();
        canvas.dataset.webglState = "unavailable";
      }
    };

    let cleanup: () => void = () => undefined;
    void init();
    return () => {
      disposed = true;
      cleanup();
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      removePointerListeners?.();
      removeMotionListener?.();
    };
  }, []);

  return (
    <div className="motion-lab-liquid-study">
      <div className="motion-lab-liquid-fallback" aria-hidden="true" />
      <canvas ref={canvasRef} className="motion-lab-liquid-canvas" aria-label="Interactive liquid metal sculpture study" role="img" />
    </div>
  );
}
