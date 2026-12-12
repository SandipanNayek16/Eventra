"use client";

import { useEffect, useRef } from "react";
import { getMotionQuality } from "@/lib/motion";

function roundedPassShape(THREE: typeof import("three")) {
  const width = 3.12;
  const height = 1.96;
  const radius = 0.19;
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2 + radius, -height / 2);
  shape.lineTo(width / 2 - radius, -height / 2);
  shape.quadraticCurveTo(width / 2, -height / 2, width / 2, -height / 2 + radius);
  shape.lineTo(width / 2, height / 2 - radius);
  shape.quadraticCurveTo(width / 2, height / 2, width / 2 - radius, height / 2);
  shape.lineTo(-width / 2 + radius, height / 2);
  shape.quadraticCurveTo(-width / 2, height / 2, -width / 2, height / 2 - radius);
  shape.lineTo(-width / 2, -height / 2 + radius);
  shape.quadraticCurveTo(-width / 2, -height / 2, -width / 2 + radius, -height / 2);
  return shape;
}

function createEnvironment(THREE: typeof import("three")) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 384;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, "#ecf6df");
    gradient.addColorStop(0.21, "#485a3c");
    gradient.addColorStop(0.48, "#101611");
    gradient.addColorStop(0.76, "#8ca57b");
    gradient.addColorStop(1, "#222c21");
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (const [x, width, color] of [
      [92, 34, "#f5ffe9"], [238, 20, "#b5f991"], [446, 42, "#c3d9ff"], [650, 24, "#eaffe1"],
    ] as const) {
      context.fillStyle = color;
      context.shadowColor = color;
      context.shadowBlur = 32;
      context.fillRect(x, 0, width, canvas.height);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createPassArtwork(THREE: typeof import("three")) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 720;
  const context = canvas.getContext("2d");
  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "rgba(7, 13, 9, .94)";
    context.fillRect(24, 24, canvas.width - 48, canvas.height - 48);
    context.strokeStyle = "rgba(218, 255, 186, .72)";
    context.lineWidth = 3;
    context.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);
    context.fillStyle = "#d6ffab";
    context.font = "600 27px Arial, sans-serif";
    context.fillText("EVENTRA  /  ALL ACCESS", 72, 104);
    context.fillStyle = "#f4f3e9";
    context.font = "700 72px Arial, sans-serif";
    context.fillText("MAKE A MOMENT", 72, 232);
    context.fillStyle = "rgba(237, 242, 224, .72)";
    context.font = "500 24px Arial, sans-serif";
    context.fillText("LIVE CULTURE     ·     ADMIT ONE     ·     2027", 74, 286);
    context.strokeStyle = "rgba(232, 249, 216, .6)";
    context.lineWidth = 2;
    context.setLineDash([8, 9]);
    context.beginPath();
    context.moveTo(72, 328);
    context.lineTo(1128, 328);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = "#d5e6c8";
    context.font = "500 18px monospace";
    context.fillText("PASS 01     /     MUMBAI     /     NON-TRANSFERABLE", 74, 382);

    const x = 1014;
    const y = 455;
    const cell = 8;
    context.fillStyle = "#eff8df";
    context.fillRect(x - 14, y - 14, 172, 172);
    context.fillStyle = "#17231a";
    let seed = 41;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let row = 0; row < 18; row++) {
      for (let column = 0; column < 18; column++) {
        const finder = (row < 6 && column < 6) || (row < 6 && column > 11) || (row > 11 && column < 6);
        if (finder) {
          const localRow = row < 6 ? row : row - 12;
          const localColumn = column < 6 ? column : column - 12;
          if (localRow === 0 || localRow === 5 || localColumn === 0 || localColumn === 5 || (localRow > 1 && localRow < 4 && localColumn > 1 && localColumn < 4))
            context.fillRect(x + column * cell, y + row * cell, cell - 1, cell - 1);
        } else if (random() > 0.47) context.fillRect(x + column * cell, y + row * cell, cell - 1, cell - 1);
      }
    }
    context.fillStyle = "#d6ffab";
    context.font = "600 18px monospace";
    context.fillText("SCAN AT THE DOOR", 72, 474);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export default function HolographicPassStudy() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let frame = 0;
    let renderer: import("three").WebGLRenderer | undefined;
    let geometry: import("three").ExtrudeGeometry | undefined;
    let passMaterial: import("three").MeshPhysicalMaterial | undefined;
    let panelGeometry: import("three").ShapeGeometry | undefined;
    let foilMaterial: import("three").MeshPhysicalMaterial | undefined;
    let artworkGeometry: import("three").PlaneGeometry | undefined;
    let artworkTexture: import("three").CanvasTexture | undefined;
    let artworkMaterial: import("three").MeshBasicMaterial | undefined;
    let sheenGeometry: import("three").PlaneGeometry | undefined;
    let sheenMaterial: import("three").ShaderMaterial | undefined;
    let environment: import("three").CanvasTexture | undefined;
    let resizeObserver: ResizeObserver | undefined;
    let resourcesDisposed = false;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const compact = window.matchMedia("(max-width: 680px), (pointer: coarse)");
    const setState = (state: "ready" | "fallback" | "unavailable") => {
      canvas.dataset.webglState = state;
      if (rootRef.current) rootRef.current.dataset.webglState = state;
    };

    const dispose = () => {
      if (resourcesDisposed) return;
      resourcesDisposed = true;
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      geometry?.dispose();
      passMaterial?.dispose();
      panelGeometry?.dispose();
      foilMaterial?.dispose();
      artworkGeometry?.dispose();
      artworkTexture?.dispose();
      artworkMaterial?.dispose();
      sheenGeometry?.dispose();
      sheenMaterial?.dispose();
      environment?.dispose();
      renderer?.dispose();
    };

    const init = async () => {
      if (compact.matches || getMotionQuality() === "lite") {
        setState("fallback");
        return;
      }
      try {
        const THREE = await import("three");
        if (disposed || !canvas.isConnected) return;
        const bounds = canvas.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        const quality = getMotionQuality();
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: quality === "high", powerPreference: "low-power" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === "high" ? 1.4 : 1.1));
        renderer.setSize(bounds.width, bounds.height, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;

        const scene = new THREE.Scene();
        const card = new THREE.Group();
        scene.add(card);
        const camera = new THREE.PerspectiveCamera(32, bounds.width / bounds.height, 0.1, 30);
        // Leave room for the bevel and pointer tilt inside the deliberately
        // shallow widescreen stage instead of cropping the lower edge.
        camera.position.set(0, 0.05, 6.15);
        scene.add(new THREE.HemisphereLight(0xf1f8e7, 0x10180f, 1.35));
        const key = new THREE.DirectionalLight(0xfaffee, 5.2);
        key.position.set(-3.5, 4, 5);
        scene.add(key);
        const greenRim = new THREE.PointLight(0x9fff84, 18, 9);
        greenRim.position.set(2.7, -1.1, 2.4);
        scene.add(greenRim);
        const blueRim = new THREE.PointLight(0x82bcff, 13, 8);
        blueRim.position.set(-2.8, -0.7, -1.5);
        scene.add(blueRim);

        environment = createEnvironment(THREE);
        scene.environment = environment;

        const shape = roundedPassShape(THREE);
        geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: true, bevelSegments: 5, steps: 1, bevelSize: 0.075, bevelThickness: 0.065, curveSegments: 12 });
        geometry.center();
        passMaterial = new THREE.MeshPhysicalMaterial({ color: 0xb4d99c, metalness: 0.9, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.11, envMapIntensity: 2.05 });
        const pass = new THREE.Mesh(geometry, passMaterial);
        card.add(pass);

        const panel = new THREE.Shape();
        panel.moveTo(-1.34, -0.79);
        panel.lineTo(1.34, -0.79);
        panel.quadraticCurveTo(1.41, -0.79, 1.41, -0.72);
        panel.lineTo(1.41, 0.72);
        panel.quadraticCurveTo(1.41, 0.79, 1.34, 0.79);
        panel.lineTo(-1.34, 0.79);
        panel.quadraticCurveTo(-1.41, 0.79, -1.41, 0.72);
        panel.lineTo(-1.41, -0.72);
        panel.quadraticCurveTo(-1.41, -0.79, -1.34, -0.79);
        panelGeometry = new THREE.ShapeGeometry(panel, 12);
        foilMaterial = new THREE.MeshPhysicalMaterial({ color: 0x28362b, metalness: 0.46, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.11, envMapIntensity: 0.82, side: THREE.DoubleSide, transparent: true, opacity: 0.22, depthWrite: false });
        const foil = new THREE.Mesh(panelGeometry, foilMaterial);
        foil.position.z = 0.135;
        foil.scale.set(0.98, 0.98, 1);
        foil.renderOrder = 1;
        card.add(foil);

        artworkTexture = createPassArtwork(THREE);
        artworkMaterial = new THREE.MeshBasicMaterial({ map: artworkTexture, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
        artworkGeometry = new THREE.PlaneGeometry(2.83, 1.7);
        const artwork = new THREE.Mesh(artworkGeometry, artworkMaterial);
        artwork.position.z = 0.16;
        artwork.renderOrder = 2;
        card.add(artwork);

        sheenGeometry = new THREE.PlaneGeometry(2.9, 1.78);
        sheenMaterial = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { uTime: { value: 0 }, uPointer: { value: new THREE.Vector2(0.5, 0.5) }, uOpacity: { value: reducedMotion.matches ? 0.13 : 0.28 } },
          vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
          fragmentShader: `
            uniform float uTime; uniform vec2 uPointer; uniform float uOpacity; varying vec2 vUv;
            void main(){
              float sweep = sin((vUv.x * 7.0 + vUv.y * 3.5 - uTime * 0.26 + uPointer.x * 0.8) * 6.28318);
              float band = smoothstep(0.78, 1.0, sweep) * 0.55;
              vec3 green = vec3(0.40, 1.0, 0.48);
              vec3 cyan = vec3(0.30, 0.82, 1.0);
              vec3 violet = vec3(0.78, 0.42, 1.0);
              vec3 hue = mix(mix(green, cyan, smoothstep(0.08,0.92,vUv.x)), violet, smoothstep(0.68,0.98,vUv.y) * 0.34);
              float edge = smoothstep(0.0,0.13,vUv.x)*smoothstep(1.0,0.87,vUv.x)*smoothstep(0.0,0.16,vUv.y)*smoothstep(1.0,0.84,vUv.y);
              gl_FragColor = vec4(hue * (0.1 + band), (0.08 + band * 0.36) * edge * uOpacity * 2.2);
            }
          `,
          side: THREE.DoubleSide,
        });
        const sheen = new THREE.Mesh(sheenGeometry, sheenMaterial);
        sheen.position.z = 0.185;
        sheen.renderOrder = 3;
        card.add(sheen);

        const haloGeometry = new THREE.TorusGeometry(2.12, 0.004, 6, 180);
        const haloMaterial = new THREE.MeshBasicMaterial({ color: 0xb7ee94, transparent: true, opacity: 0.35 });
        const halo = new THREE.Mesh(haloGeometry, haloMaterial);
        halo.rotation.set(0.84, 0.1, -0.28);
        scene.add(halo);

        const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, u: 0.5, v: 0.5 };
        const onPointerMove = (event: PointerEvent) => {
          if (event.pointerType === "touch" || reducedMotion.matches) return;
          const rect = canvas.getBoundingClientRect();
          pointer.targetY = ((event.clientX - rect.left) / rect.width - 0.5) * 0.34;
          pointer.targetX = ((event.clientY - rect.top) / rect.height - 0.5) * -0.28;
          pointer.u = (event.clientX - rect.left) / rect.width;
          pointer.v = 1 - (event.clientY - rect.top) / rect.height;
        };
        const onPointerLeave = () => { pointer.targetX = 0; pointer.targetY = 0; pointer.u = 0.5; pointer.v = 0.5; };
        canvas.addEventListener("pointermove", onPointerMove, { passive: true });
        canvas.addEventListener("pointerleave", onPointerLeave, { passive: true });
        const clock = new THREE.Clock(!reducedMotion.matches);

        const render = () => {
          if (disposed || !renderer) return;
          const isStatic = reducedMotion.matches;
          const time = isStatic ? 0 : clock.getElapsedTime();
          pointer.x += (pointer.targetX - pointer.x) * 0.085;
          pointer.y += (pointer.targetY - pointer.y) * 0.085;
          card.rotation.x = pointer.x + (isStatic ? 0 : Math.sin(time * 0.22) * 0.035);
          card.rotation.y = pointer.y + (isStatic ? 0 : Math.sin(time * 0.18) * 0.065);
          card.position.y = isStatic ? 0 : Math.sin(time * 0.38) * 0.045;
          halo.rotation.z = -0.28 + pointer.y * 0.22;
          if (sheenMaterial) {
            sheenMaterial.uniforms.uTime.value = time;
            sheenMaterial.uniforms.uPointer.value.set(pointer.u, pointer.v);
          }
          renderer.render(scene, camera);
          if (!isStatic) frame = requestAnimationFrame(render);
        };
        render();
        const onMotionChange = () => {
          cancelAnimationFrame(frame);
          if (!reducedMotion.matches) clock.start();
          render();
        };
        reducedMotion.addEventListener("change", onMotionChange);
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

        cleanupListeners = () => {
          canvas.removeEventListener("pointermove", onPointerMove);
          canvas.removeEventListener("pointerleave", onPointerLeave);
          reducedMotion.removeEventListener("change", onMotionChange);
          haloGeometry.dispose();
          haloMaterial.dispose();
        };
        cleanupScene = dispose;
        setState("ready");
      } catch {
        dispose();
        setState("unavailable");
      }
    };

    let cleanupListeners: () => void = () => undefined;
    let cleanupScene: () => void = () => undefined;
    void init();
    return () => {
      disposed = true;
      cleanupListeners();
      cleanupScene();
    };
  }, []);

  return (
    <div className="motion-lab-pass-study" ref={rootRef}>
      <div className="motion-lab-pass-fallback" aria-hidden="true">
        <span>EVENTRA / ALL ACCESS</span><strong>MAKE A MOMENT</strong><small>PASS 01 · ADMIT ONE</small>
      </div>
      <canvas ref={canvasRef} className="motion-lab-pass-canvas" role="img" aria-label="Beveled holographic Eventra pass with pointer-responsive foil" />
    </div>
  );
}
