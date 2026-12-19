"use client";
import { report as recordMetric } from "@/lib/metrics";

import * as THREE from "three";
import { useEffect, useRef, useState } from "react";
import { heroProgress, subscribeFrame } from "@/lib/marketing-clock";
import {
  profiles,
  QualityController,
  preference,
  resolution,
} from "@/lib/graphics-quality";
import { foilVertex, foilFragment, lensFragment } from "./foil-shaders";
import { createTicketArtwork, createParticles } from "./foil-textures";

type Props = {
  active: boolean;
  reducedMotion: boolean;
  onReady: () => void;
  onFailure: () => void;
  onContextLost: () => void;
};

export default function HeroScene({
  active,
  reducedMotion,
  onReady,
  onFailure,
  onContextLost,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [generation, setGeneration] = useState(0);
  const callbacks = useRef({ onReady, onFailure, onContextLost });
  const visibility = useRef<(visible: boolean) => void>(() => {});
  useEffect(() => {
    callbacks.current = { onReady, onFailure, onContextLost };
  }, [onReady, onFailure, onContextLost]);
  useEffect(() => {
    const node = host.current;
    if (!node || reducedMotion) return;
    const element = node;
    const canvas = document.createElement("canvas");
    const controller = new AbortController();
    const { signal } = controller;
    let renderer: THREE.WebGLRenderer | undefined;
    let unsubscribe: (() => void) | undefined,
      observer: ResizeObserver | undefined;
    let activeNow = false,
      prepared = false,
      shown = false,
      failed = false;
    let pendingFrame = 0;
    const resources = new Set<{ dispose: () => void }>();
    function keep<T extends { dispose: () => void }>(item: T) {
      resources.add(item);
      return item;
    }
    function fail() {
      if (signal.aborted || failed) return;
      failed = true;
      recordMetric("webgl");
      unsubscribe?.();
      callbacks.current.onFailure();
    }
    const nextFrame = () =>
      new Promise<void>((resolve) => {
        pendingFrame = requestAnimationFrame(() => resolve());
      });
    async function prepare() {
      performance.mark("eventra:webgl:start");
      const context = canvas.getContext("webgl2", {
        alpha: true,
        antialias: preference() === "ultra",
        powerPreference: "default",
      });
      if (!context) throw new Error("WebGL2 context unavailable");
      renderer = new THREE.WebGLRenderer({
        canvas,
        context,
        alpha: true,
        antialias: preference() === "ultra",
        powerPreference: "default",
      });
      const gpu = renderer;
      gpu.debug.onShaderError = () => {
        recordMetric("shader");
        fail();
      };
      canvas.addEventListener("webglcontextlost", (event) => {
        event.preventDefault();
        failed = true;
        unsubscribe?.();
        callbacks.current.onContextLost();
      }, { signal });
      canvas.addEventListener("webglcontextrestored", () => {
        setGeneration((value) => value + 1);
      }, { signal });
      gpu.toneMapping = THREE.ACESFilmicToneMapping;
      gpu.toneMappingExposure = 1.08;
      element.appendChild(canvas);
      await nextFrame();
      if (signal.aborted) return;
      const scene = new THREE.Scene();
      const rig = new THREE.Group();
      scene.add(rig);
      const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 30);
      const quality = new QualityController(preference());
      const pointer = new THREE.Vector2();
      const target = new THREE.Vector2();
      const velocity = new THREE.Vector2();
      const lensPoint = new THREE.Vector2(0.5, 0.5);
      const geometry = keep(new THREE.PlaneGeometry(1, 1, 88, 30));
      const lite = keep(new THREE.PlaneGeometry(1, 1, 56, 20));
      const low = keep(new THREE.PlaneGeometry(1, 1, 36, 14));
      const leaves: THREE.Mesh[] = [];
      const dust = createParticles();
      const particles = new THREE.Points(
        keep(dust.geometry),
        keep(dust.material),
      );
      scene.add(particles);
      await nextFrame();
      if (signal.aborted) return;
      const print = keep(createTicketArtwork());
      const uniforms = {
        uTime: { value: 0 },
        uProgress: { value: heroProgress() },
        uPointer: { value: pointer },
        uDetail: { value: 1 },
        uPrint: { value: print },
        uBend: { value: 1.76 },
      };
      for (let i = 0; i < 3; i++) {
        const material = keep(
          new THREE.ShaderMaterial({
            uniforms: { ...uniforms, uLayer: { value: i } },
            side: THREE.DoubleSide,
            vertexShader: foilVertex,
            fragmentShader: foilFragment,
            alphaToCoverage:
              gpu.getContext().getContextAttributes()?.antialias ?? false,
          }),
        );
        const leaf = new THREE.Mesh(geometry, material);
        leaf.frustumCulled = false;
        leaves.push(leaf);
        rig.add(leaf);
      }
      // A small, independently decoded copy keeps full-resolution photography off the GPU.
      const photo = keep(new THREE.Texture());
      photo.colorSpace = THREE.SRGBColorSpace;
      const lens = keep(
        new THREE.ShaderMaterial({
          uniforms: {
            uPhoto: { value: photo },
            uPoint: { value: lensPoint },
            uVelocity: { value: velocity },
            uTime: uniforms.uTime,
            uAmount: { value: 0 },
          },
          transparent: true,
          depthWrite: false,
          vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy*2.,.999,1.);}`,
          fragmentShader: lensFragment,
        }),
      );
      const plate = new THREE.Mesh(keep(new THREE.PlaneGeometry(1, 1)), lens);
      plate.frustumCulled = false;
      plate.renderOrder = -1;
      scene.add(plate);
      const image = new Image();
      image.src = "/art/concert-sm.webp";
      void image
        .decode()
        .then(() => {
          if (!signal.aborted) {
            photo.image = image;
            photo.needsUpdate = true;
          }
        })
        .catch(() => {
          /* Keep the unwarped HTML photograph. */
        });
      let width = 0,
        height = 0,
        left = 0,
        top = 0,
        inside = false;
      let dirty = true;
      function resize() {
        const rect = element.getBoundingClientRect();
        left = rect.left;
        top = rect.top;
        width = Math.max(1, rect.width);
        height = Math.max(1, rect.height);
        const tier = profiles[quality.tier];
        dirty = true;
        const w = Math.round(width),
          h = Math.round(height);
        const dpr = resolution(quality.tier, w, h, devicePixelRatio);
        if (
          canvas.width !== Math.floor(w * dpr) ||
          canvas.height !== Math.floor(h * dpr)
        )
          gpu.setDrawingBufferSize(w, h, dpr);
        if (camera.aspect !== width / height) {
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
        }
        for (const leaf of leaves)
          leaf.geometry =
            quality.tier === 0 ? low : quality.tier === 1 ? lite : geometry;
        dust.geometry.setDrawRange(0, tier.points);
        uniforms.uDetail.value = tier.detail;
        element.dataset.quality = tier.name;
      }
      function move(event: PointerEvent) {
        if (event.pointerType === "touch") return;
        if (!inside) {
          const bounds = element.getBoundingClientRect();
          top = bounds.top;
          left = bounds.left;
        }
        inside = true;
        target.set(
          (2 * (event.clientX - left)) / width - 1,
          1 - (2 * (event.clientY - top)) / height,
        );
      }
      function reset() {
        inside = false;
        target.set(0, 0);
      }
      element.addEventListener("pointermove", move, { signal, passive: true });
      element.addEventListener("pointerleave", reset, { signal });
      element.addEventListener("pointercancel", reset, { signal });
      window.addEventListener("blur", reset, { signal });
      resize();
      window.addEventListener(
        "eventra:graphics",
        () => {
          quality.select(preference());
          resize();
        },
        { signal },
      );
      observer = new ResizeObserver(resize);
      observer.observe(element);
      await nextFrame();
      if (signal.aborted) return;
      performance.mark("eventra:webgl:compile");
      gpu.initTexture(print);
      await gpu.compileAsync(scene, camera);
      if (signal.aborted || failed) return;
      performance.mark("eventra:webgl:compiled");
      let last = 0,
        elapsed = 0,
        lastProgress = -1,
        amount = 0,
        wasBusy = false,
        frames = 0;
      let samples = 0,
        missed = 0;
      let liteSamples = 0, liteMisses = 0;
      function render(time: number, _dt: number, progress: number) {
        if (!activeNow || signal.aborted || failed) return;
        try {
          const interval = last ? time - last : 0;
          const busy =
            pointer.distanceToSquared(target) > 0.000001 ||
            velocity.lengthSq() > 0.00001 ||
            Math.abs(amount - (inside ? 1 : 0)) > 0.0008 ||
            progress !== lastProgress;
          if (shown && !dirty && !busy) {
            wasBusy = false;
            liteSamples = liteMisses = 0;
            if (progress >= 0.85 || quality.tier === 0 || interval < 80) return;
          }
          dirty = false;
          last = time;
          const dt = Math.min(0.08, interval / 1000);
          // Sample the active cadence only, never penalize the idle frame cap.
          if (wasBusy && busy && interval > 0 && quality.sample(interval))
            resize();
          if (wasBusy && busy && quality.tier === 0 && interval > 0 && interval < 250) {
            liteSamples++;
            if (interval > 32) liteMisses++;
            if (liteSamples >= 48) {
              if (liteMisses >= 24) { fail(); return; }
              liteSamples = liteMisses = 0;
            }
          } else if (quality.tier !== 0) {
            liteSamples = liteMisses = 0;
          }
          if (wasBusy && busy && interval > 0 && samples < 180) {
            if (interval > 25) missed++;
            if (++samples === 180) recordMetric("frameMiss", missed / samples);
          }
          wasBusy = busy;
          elapsed +=
            dt * (1 - THREE.MathUtils.smoothstep(progress, 0.65, 0.85));
          const damp = THREE.MathUtils.damp;
          const x = pointer.x,
            y = pointer.y;
          pointer.lerp(target, 1 - Math.exp(-11 * dt));
          velocity.x = damp(
            velocity.x,
            (pointer.x - x) / Math.max(0.01, dt),
            9,
            dt,
          );
          velocity.y = damp(
            velocity.y,
            (pointer.y - y) / Math.max(0.01, dt),
            9,
            dt,
          );
          lensPoint.set(pointer.x * 0.5 + 0.5, pointer.y * 0.5 + 0.5);
          amount = damp(amount, inside ? 1 : 0, inside ? 10 : 7, dt);
          plate.visible = !!photo.image && amount > 0.001;
          lens.uniforms.uAmount.value = amount;
          uniforms.uTime.value = dust.material.uniforms.uTime.value = elapsed;
          uniforms.uProgress.value = progress;
          const arc = Math.sin(Math.PI * progress);
          const settled = THREE.MathUtils.smoothstep(progress, 0.75, 1);
          const opening = 1 - THREE.MathUtils.smoothstep(progress, 0.16, 0.81);
          rig.rotation.set(
            -0.17 - 0.26 * opening + 0.12 * pointer.y,
            0.14 + 0.32 * arc - 0.33 * opening + 0.2 * pointer.x,
            0.125 - 0.58 * opening + 0.018 * opening * Math.sin(elapsed * 0.45),
          );
          rig.position.y =
            0.019 * opening * Math.sin(elapsed * 0.77) + 0.11 * arc;
          particles.rotation.z = -0.45 * progress + 0.03 * elapsed;
          camera.position.set(
            0.32 * opening - 0.53 * arc + 0.08 * pointer.x,
            0.26 * arc + 0.09 * pointer.y,
            5.56 + 0.85 * arc - 0.1 * settled,
          );
          const fov = 38 + 2.6 * arc - 0.8 * settled;
          if (camera.fov !== fov) {
            camera.fov = fov;
            camera.updateProjectionMatrix();
          }
          camera.lookAt(0, 0.085 * arc, 0);
          gpu.render(scene, camera);
          if (failed || gpu.getContext().isContextLost()) {
            fail();
            return;
          }
          if (lastProgress !== progress)
            element.dataset.portalMorph = progress.toFixed(3);
          lastProgress = progress;
          if (inside || amount > 0) {
            if (amount < 0.001 && !inside) amount = 0;
            const strength = amount.toFixed(3);
            if (element.dataset.distortion !== strength)
              element.dataset.distortion = strength;
          }
          if (!shown && ++frames >= 2) {
            shown = true;
            performance.mark("eventra:webgl:first-frame");
            callbacks.current.onReady();
          }
        } catch {
          fail();
        }
      }
      function sync() {
        unsubscribe?.();
        unsubscribe = undefined;
        last = 0;
        dirty = true;
        if (
          activeNow &&
          prepared &&
          !document.hidden &&
          !failed &&
          !signal.aborted
        )
          unsubscribe = subscribeFrame(render);
      }
      prepared = true;
      visibility.current = (visible) => {
        activeNow = visible;
        sync();
      };
      document.addEventListener("visibilitychange", sync, { signal });
      sync();
    }
    visibility.current = (visible) => {
      activeNow = visible;
    };
    void prepare().catch(fail);
    return () => {
      controller.abort();
      visibility.current = () => {};
      cancelAnimationFrame(pendingFrame);
      unsubscribe?.();
      observer?.disconnect();
      resources.forEach((resource) => resource.dispose());
      renderer?.dispose();
      if (renderer && !renderer.getContext().isContextLost()) renderer.forceContextLoss();
      canvas.remove();
    };
  }, [reducedMotion, generation]);
  useEffect(() => {
    visibility.current(active);
  }, [active, reducedMotion, generation]);
  return <div ref={host} className="hero-scene-canvas" aria-hidden="true" />;
}
