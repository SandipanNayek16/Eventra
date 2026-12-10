"use client";

import * as THREE from "three";
import { useEffect, useRef } from "react";

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPointer;
  uniform float uScroll;
  uniform float uMorph;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec2 vUv;
  varying float vRipple;
  varying float vMorph;

  void main() {
    vec3 p = position;
    float broadWave = sin(p.x * 2.8 + uTime * 0.48) * cos(p.y * 3.1 - uTime * 0.36);
    float fineWave = sin((p.x + p.y) * 7.4 + uTime * 0.72) * 0.22;
    float pointerDistance = distance(p.xy, uPointer * vec2(1.25, 0.9));
    float pointerRipple = exp(-pointerDistance * 2.15) * sin(pointerDistance * 9.0 - uTime * 1.8);
    float displacement = broadWave * 0.037 + fineWave * 0.012 + pointerRipple * 0.07;
    displacement += sin(p.x * 1.8 + uScroll * 2.6) * 0.026;
    p += normal * displacement * (1.0 - uMorph * 0.82);
    vec3 passPosition = vec3(
      (uv.x - 0.5) * 2.15,
      (uv.y - 0.5) * 1.14,
      0.018 + sin(uv.x * 3.14159) * sin(uv.y * 3.14159) * 0.06
    );
    p = mix(p, passPosition, uMorph);
    vec4 viewPosition = modelViewMatrix * vec4(p, 1.0);
    vNormal = normalize(normalMatrix * normalize(mix(normal, vec3(0.0, 0.0, 1.0), uMorph)));
    vViewPosition = -viewPosition.xyz;
    vUv = uv;
    vRipple = pointerRipple;
    vMorph = uMorph;
    gl_Position = projectionMatrix * viewPosition;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uPointer;
  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying vec2 vUv;
  varying float vRipple;
  varying float vMorph;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDirection = normalize(vViewPosition);
    float facing = max(dot(normal, viewDirection), 0.0);
    float fresnel = pow(1.0 - facing, 2.7);
    float sheen = 0.5 + 0.5 * sin(vUv.x * 17.0 + vUv.y * 8.0 + uTime * 0.18);
    float edgeBand = pow(max(0.0, dot(reflect(vec3(-0.35, 0.5, -0.8), normal), viewDirection)), 20.0);

    vec3 reflected = reflect(-viewDirection, normal);
    float softboxA = exp(-pow((reflected.x + 0.46) * 5.2, 2.0) - pow((reflected.y - 0.42) * 4.4, 2.0));
    float softboxB = exp(-pow((reflected.x - 0.72) * 7.0, 2.0) - pow((reflected.y + 0.05) * 3.2, 2.0));
    float softboxC = exp(-pow((reflected.x + 0.02) * 4.5, 2.0) - pow((reflected.y + 0.68) * 7.0, 2.0));
    float darkCard = exp(-pow((reflected.x - 0.02) * 4.8, 2.0) - pow((reflected.y - 0.02) * 4.0, 2.0));
    vec3 studio = mix(vec3(0.018, 0.026, 0.023), vec3(0.92, 0.97, 0.88), clamp(softboxA * 0.92 + softboxB * 0.72 + softboxC * 0.54, 0.0, 1.0));
    studio = mix(studio, vec3(0.018, 0.038, 0.032), darkCard * 0.68);
    float passMix = smoothstep(0.2, 0.84, vMorph);
    float foilWave = 0.5 + 0.5 * sin(vUv.x * 12.0 - vUv.y * 5.0 + uTime * 0.42 + uPointer.x * 1.6);
    float spectral = smoothstep(0.18, 0.86, foilWave + fresnel * 0.28);
    vec3 graphite = vec3(0.035, 0.055, 0.05);
    vec3 silver = vec3(0.43, 0.49, 0.45);
    vec3 chrome = mix(vec3(0.12, 0.18, 0.17), vec3(0.82, 0.88, 0.77), smoothstep(0.34, 0.95, facing + edgeBand * 0.68));
    vec3 metal = mix(graphite, studio, clamp(0.34 + softboxA * 0.48 + softboxB * 0.3 + edgeBand * 0.22, 0.0, 1.0));
    metal = mix(metal, vec3(0.04, 0.28, 0.23), clamp(fresnel * 0.32 + abs(vRipple) * 0.18, 0.0, 0.42));
    metal += silver * edgeBand * 0.3;
    vec3 spectrum = mix(vec3(0.035, 0.4, 0.45), vec3(0.74, 0.92, 0.59), spectral);
    float violetBand = pow(max(0.0, 1.0 - abs(foilWave - 0.54) * 3.2), 5.0);
    spectrum = mix(spectrum, vec3(0.42, 0.38, 0.72), violetBand * 0.24);
    spectrum = mix(spectrum, vec3(0.45, 0.78, 0.27), smoothstep(0.78, 0.99, foilWave) * 0.38);
    vec3 color = mix(metal, mix(chrome, spectrum, 0.76), passMix);

    float rule = 1.0 - smoothstep(0.0, 0.008, abs(vUv.y - 0.73));
    float perforation = (1.0 - smoothstep(0.0, 0.004, abs(vUv.x - 0.765))) * step(0.62, fract(vUv.y * 31.0));
    vec2 codeCell = floor((vUv - vec2(0.815, 0.27)) * vec2(76.0, 36.0));
    float codeZone = step(0.815, vUv.x) * step(vUv.x, 0.955) * step(0.27, vUv.y) * step(vUv.y, 0.71);
    float codeInk = step(0.58, hash(codeCell));
    float finePrint = step(0.06, vUv.x) * step(vUv.x, 0.69) * step(0.18, vUv.y) * step(vUv.y, 0.21);
    float printInk = max(rule, max(perforation, max(codeZone * codeInk, finePrint * step(0.72, fract(vUv.x * 83.0)))));
    color = mix(color, vec3(0.025, 0.045, 0.04), printInk * passMix * 0.76);
    color *= 0.72 + sheen * 0.15;

    if (vMorph > 0.94) {
      float radius = 0.035;
      vec2 corner = abs(vUv - 0.5) - (vec2(0.5) - vec2(radius));
      float roundedRect = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - radius;
      bool leftNotch = vUv.x < 0.065 && length((vUv - vec2(0.0, 0.5)) * vec2(1.1, 1.0)) < 0.058;
      bool rightNotch = vUv.x > 0.935 && length((vUv - vec2(1.0, 0.5)) * vec2(1.1, 1.0)) < 0.058;
      if (roundedRect > 0.0 || leftNotch || rightNotch) discard;
    }

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const posterVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const posterFragmentShader = /* glsl */ `
  uniform sampler2D uPhoto;
  uniform vec2 uPointer;
  uniform float uPointerActive;
  uniform float uTime;
  uniform float uReady;
  varying vec2 vUv;

  void main() {
    vec2 delta = vUv - uPointer;
    float distanceToPointer = length(delta);
    float ripple = exp(-distanceToPointer * 15.0) * sin(distanceToPointer * 48.0 - uTime * 4.2) * uPointerActive;
    vec2 warpedUv = clamp(vUv + normalize(delta + vec2(0.0001)) * ripple * 0.024, 0.002, 0.998);
    float split = ripple * 0.006;
    vec3 color = vec3(
      texture2D(uPhoto, clamp(warpedUv + vec2(split, 0.0), 0.002, 0.998)).r,
      texture2D(uPhoto, warpedUv).g,
      texture2D(uPhoto, clamp(warpedUv - vec2(split, 0.0), 0.002, 0.998)).b
    );
    float edge = smoothstep(0.0, 0.055, vUv.x) * smoothstep(0.0, 0.055, vUv.y) *
      smoothstep(0.0, 0.055, 1.0 - vUv.x) * smoothstep(0.0, 0.055, 1.0 - vUv.y);
    float sheen = 0.5 + 0.5 * sin(vUv.x * 15.0 + vUv.y * 9.0 + uTime * 0.18);
    color = mix(color, vec3(0.74, 0.93, 0.59), 0.12 + sheen * 0.08);
    gl_FragColor = vec4(color, edge * (0.16 + abs(ripple) * 0.16) * uReady);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function createRibbonGeometry() {
  const pathSegments = 280;
  const widthSegments = 12;
  const positions = new Float32Array((pathSegments + 1) * (widthSegments + 1) * 3);
  const uvs = new Float32Array((pathSegments + 1) * (widthSegments + 1) * 2);
  const indices: number[] = [];

  for (let i = 0; i <= pathSegments; i += 1) {
    const t = (i / pathSegments) * Math.PI * 2;
    const center = new THREE.Vector3(
      1.02 * Math.cos(t) + 0.18 * Math.cos(t * 3 + 0.4),
      0.64 * Math.sin(t) + 0.18 * Math.sin(t * 3),
      0.32 * Math.sin(t * 2) + 0.16 * Math.cos(t * 3),
    );
    const tangent = new THREE.Vector3(
      -1.02 * Math.sin(t) - 0.54 * Math.sin(t * 3 + 0.4),
      0.64 * Math.cos(t) + 0.54 * Math.cos(t * 3),
      0.64 * Math.cos(t * 2) - 0.48 * Math.sin(t * 3),
    ).normalize();
    const widthAxis = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 0, 1)).normalize();
    if (widthAxis.lengthSq() < 0.01) widthAxis.set(1, 0, 0);
    widthAxis.applyAxisAngle(tangent, t);
    const halfWidth = 0.145 + (0.5 + 0.5 * Math.sin(t * 2.6 + 0.9)) * 0.11;

    for (let j = 0; j <= widthSegments; j += 1) {
      const v = j / widthSegments;
      const offset = (v - 0.5) * halfWidth * 2;
      const point = center.clone().addScaledVector(widthAxis, offset);
      const index = (i * (widthSegments + 1) + j) * 3;
      positions[index] = point.x;
      positions[index + 1] = point.y;
      positions[index + 2] = point.z;
      const uvIndex = (i * (widthSegments + 1) + j) * 2;
      uvs[uvIndex] = i / pathSegments;
      uvs[uvIndex + 1] = v;

      if (i < pathSegments && j < widthSegments) {
        const a = i * (widthSegments + 1) + j;
        const b = a + widthSegments + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createTicketGeometry() {
  const shape = new THREE.Shape();
  const width = 1.42;
  const height = 0.76;
  const notch = 0.105;
  shape.moveTo(-width / 2, -height / 2);
  shape.lineTo(width / 2, -height / 2);
  shape.lineTo(width / 2, -notch);
  shape.absarc(width / 2, 0, notch, -Math.PI / 2, Math.PI / 2, true);
  shape.lineTo(width / 2, height / 2);
  shape.lineTo(-width / 2, height / 2);
  shape.lineTo(-width / 2, notch);
  shape.absarc(-width / 2, 0, notch, Math.PI / 2, -Math.PI / 2, true);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    curveSegments: 12,
  });
}

function createTicketArtwork() {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) return null;

  context.scale(0.8, 0.8);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = "rgba(18, 45, 33, .72)";
  context.lineWidth = 2;
  context.strokeRect(34, 34, 1132, 572);
  context.font = "600 26px Arial, sans-serif";
  context.fillStyle = "rgba(16, 39, 29, .88)";
  context.fillText("EVENTRA  /  EXPERIENCE PORTAL", 72, 100);
  context.font = "500 20px Arial, sans-serif";
  context.fillStyle = "rgba(22, 51, 37, .72)";
  context.fillText("ADMIT ONE     ·     SERIES 027", 72, 144);
  context.font = "700 94px Arial, sans-serif";
  context.fillStyle = "rgba(11, 29, 22, .94)";
  context.fillText("ALL ACCESS", 72, 350);
  context.font = "500 24px Arial, sans-serif";
  context.fillStyle = "rgba(20, 48, 34, .8)";
  context.fillText("A night made for being there.", 78, 405);
  context.font = "600 18px Arial, sans-serif";
  context.fillText("DOORS  /  19:30     ·     MUMBAI     ·     2027", 78, 542);

  context.setLineDash([8, 10]);
  context.strokeStyle = "rgba(240, 255, 229, .54)";
  context.beginPath();
  context.moveTo(916, 62);
  context.lineTo(916, 578);
  context.stroke();
  context.setLineDash([]);
  context.strokeStyle = "rgba(226, 255, 215, .8)";
  context.lineWidth = 3;
  for (let y = 0; y < 12; y += 1) {
    for (let x = 0; x < 12; x += 1) {
      const seed = (x * 17 + y * 29 + x * y * 7) % 11;
      if (seed < 5 || (x < 3 && y < 3) || (x > 8 && y < 3) || (x < 3 && y > 8)) {
        context.fillRect(958 + x * 12, 188 + y * 12, 7, 7);
      }
    }
  }
  context.font = "600 15px Arial, sans-serif";
  context.fillStyle = "rgba(14, 36, 27, .78)";
  context.fillText("VISUAL PASS / 027", 958, 378);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function createStudioEnvironment() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const background = context.createLinearGradient(0, 0, 0, canvas.height);
  background.addColorStop(0, "#18221e");
  background.addColorStop(0.48, "#050807");
  background.addColorStop(1, "#101714");
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const panels = [
    { x: 86, width: 116, color: "#e9f1e4" },
    { x: 318, width: 44, color: "#91b8a1" },
    { x: 566, width: 90, color: "#eff4e9" },
    { x: 832, width: 68, color: "#b4cc9b" },
  ];
  for (const panel of panels) {
    const gradient = context.createLinearGradient(panel.x - 50, 0, panel.x + panel.width + 50, 0);
    gradient.addColorStop(0, "rgba(255,255,255,0)");
    gradient.addColorStop(0.24, "rgba(255,255,255,.08)");
    gradient.addColorStop(0.5, panel.color);
    gradient.addColorStop(0.76, "rgba(255,255,255,.12)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(panel.x - 50, 42, panel.width + 100, 428);
  }

  context.fillStyle = "rgba(5, 10, 8, .82)";
  context.fillRect(188, 128, 74, 252);
  context.fillRect(688, 86, 90, 340);
  context.fillStyle = "rgba(195, 244, 130, .36)";
  context.fillRect(0, 458, canvas.width, 3);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function addPass(scene: THREE.Scene, geometry: THREE.ExtrudeGeometry, material: THREE.Material, uniforms: { uTime: { value: number }; uPointer: { value: THREE.Vector2 } }, x: number, y: number, z: number, angle: number, scale: number) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.set(angle * 0.44, -angle * 0.32, angle);
  group.scale.setScalar(scale);
  const ticket = new THREE.Mesh(geometry, material);
  ticket.castShadow = false;
  ticket.receiveShadow = false;
  group.add(ticket);

  const foilGeometry = new THREE.PlaneGeometry(1.28, 0.6, 28, 16);
  const foilMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uPointer: uniforms.uPointer },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uPointer;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float edge = abs(uv.x - 0.5) * 2.0;
        p.z += edge * edge * 0.034;
        p.z += sin(uv.x * 5.6 + uTime * 0.48 + uPointer.x * 1.6) * 0.012;
        p.z += (uv.x - 0.5) * uPointer.x * 0.045;
        p.z += (uv.y - 0.5) * uPointer.y * 0.028;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uPointer;
      varying vec2 vUv;
      void main() {
        float wave = 0.5 + 0.5 * sin(vUv.x * 10.0 + vUv.y * 3.0 + uTime * 0.34 + uPointer.x * 2.0);
        float edge = pow(abs(vUv.x - 0.5) * 2.0, 1.7) * 0.7 + pow(abs(vUv.y - 0.5) * 2.0, 2.0) * 0.3;
        vec3 seaGlass = vec3(0.13, 0.55, 0.51);
        vec3 pearl = vec3(0.78, 0.91, 0.73);
        vec3 lime = vec3(0.63, 0.87, 0.34);
        vec3 spectrum = mix(seaGlass, pearl, smoothstep(0.08, 0.88, wave));
        spectrum = mix(spectrum, lime, smoothstep(0.75, 1.0, wave) * 0.42);
        float sheen = 0.12 + edge * 0.18 + pow(wave, 10.0) * 0.12;
        gl_FragColor = vec4(spectrum, sheen);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const foilPanel = new THREE.Mesh(foilGeometry, foilMaterial);
  foilPanel.position.z = 0.081;
  foilPanel.renderOrder = 1;
  group.add(foilPanel);

  const ink = new THREE.MeshBasicMaterial({ color: "#25342c" });
  const foilInk = new THREE.MeshBasicMaterial({ color: "#baf878" });
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.018, 0.01), ink);
  line.position.set(-0.13, 0.14, 0.106);
  group.add(line);
  const shortLine = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.018, 0.01), foilInk);
  shortLine.position.set(-0.22, 0.06, 0.107);
  group.add(shortLine);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.065, 28), foilInk);
  dot.position.set(0.47, -0.16, 0.107);
  group.add(dot);
  scene.add(group);
  return { group, extraMaterials: [ink, foilInk, foilMaterial] };
}

function createParticles() {
  const count = 360;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  let seed = 82491;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 1.15 + random() * 1.25;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = (random() - 0.5) * 3.1;
    positions[i * 3 + 2] = -0.75 - random() * 1.7;
    sizes[i] = 0.7 + random() * 1.8;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute float aSize;
      varying float vFade;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.12 + position.x * 3.0) * 0.08;
        vec4 viewPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * viewPosition;
        gl_PointSize = aSize * (8.0 / max(1.0, -viewPosition.z));
        vFade = 0.25 + 0.4 * (0.5 + 0.5 * sin(uTime * 0.3 + position.y * 5.0));
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vFade;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float alpha = (1.0 - smoothstep(0.12, 0.5, d)) * vFade;
        gl_FragColor = vec4(0.76, 0.94, 0.66, alpha);
      }
    `,
  });
  return { geometry, material };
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
  const host = useRef<HTMLDivElement>(null);
  const activeRef = useRef(active);
  const onReadyRef = useRef(onReady);
  const onFailureRef = useRef(onFailure);
  const startRef = useRef<(() => void) | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    onReadyRef.current = onReady;
    onFailureRef.current = onFailure;
  }, [onReady, onFailure]);

  useEffect(() => {
    const container = host.current;
    if (!container || reducedMotion) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        powerPreference: "high-performance",
        failIfMajorPerformanceCaveat: true,
      });
    } catch {
      onFailureRef.current();
      return;
    }

    const scene = new THREE.Scene();
    const studioEnvironment = createStudioEnvironment();
    if (studioEnvironment) scene.environment = studioEnvironment;
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
    camera.position.set(0, 0, 5.55);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%;pointer-events:auto";
    container.appendChild(renderer.domElement);

    let disposed = false;
    const pointerSurface = container.parentElement ?? container;
    const posterGeometry = new THREE.PlaneGeometry(2.8, 1.72, 1, 1);
    const posterUniforms = {
      uPhoto: { value: new THREE.Texture() },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uPointerActive: { value: 0 },
      uTime: { value: 0 },
      uReady: { value: 0 },
    };
    const posterMaterial = new THREE.ShaderMaterial({
      uniforms: posterUniforms,
      vertexShader: posterVertexShader,
      fragmentShader: posterFragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const poster = new THREE.Mesh(posterGeometry, posterMaterial);
    poster.position.set(0, -0.02, -1.38);
    poster.rotation.set(-0.035, -0.08, 0.015);
    poster.renderOrder = -1;
    poster.visible = false;
    scene.add(poster);
    const posterPlaceholder = posterUniforms.uPhoto.value;
    let posterTexture: THREE.Texture | undefined;
    const heroImage = document.querySelector<HTMLImageElement>(".hero-image img");
    const attachPosterImage = () => {
      if (!heroImage || disposed || posterTexture || !heroImage.naturalWidth) return;
      const texture = new THREE.Texture(heroImage);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      texture.needsUpdate = true;
      posterTexture = texture;
      posterUniforms.uPhoto.value = texture;
      posterUniforms.uReady.value = 1;
      poster.visible = true;
    };
    if (heroImage?.complete && heroImage.naturalWidth) attachPosterImage();
    else heroImage?.addEventListener("load", attachPosterImage, { once: true });

    const uniforms = {
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uScroll: { value: 0 },
      uMorph: { value: 0 },
    };
    const sculpture = new THREE.Group();
    sculpture.position.set(0.1, 0.02, 0.05);
    sculpture.scale.setScalar(0.52);
    scene.add(sculpture);
    const ribbonGeometry = createRibbonGeometry();
    const ribbonMaterial = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      side: THREE.DoubleSide,
    });
    const ribbon = new THREE.Mesh(ribbonGeometry, ribbonMaterial);
    sculpture.add(ribbon);

    scene.add(new THREE.AmbientLight(0xd7eedc, 0.8));
    const key = new THREE.DirectionalLight(0xe7ffd5, 3.4);
    key.position.set(2.8, 3.4, 5);
    scene.add(key);
    const fill = new THREE.PointLight(0x50cbbb, 24, 8);
    fill.position.set(-2.3, -0.5, 2.4);
    scene.add(fill);
    const rim = new THREE.PointLight(0xb6fd6d, 20, 8);
    rim.position.set(1.5, -1.6, -0.5);
    scene.add(rim);

    const ticketGeometry = createTicketGeometry();
    const ticketMaterial = new THREE.MeshPhysicalMaterial({
      color: "#e7e7dc",
      metalness: 0.32,
      roughness: 0.24,
      clearcoat: 1,
      clearcoatRoughness: 0.18,
      envMapIntensity: 1.25,
      iridescence: 0.78,
      iridescenceIOR: 1.25,
      iridescenceThicknessRange: [180, 520],
    });
    const ticketArtwork = createTicketArtwork();
    const ticketAssembly = new THREE.Group();
    ticketAssembly.position.set(0, 0, 0.015);
    ticketAssembly.scale.setScalar(1.48);
    sculpture.add(ticketAssembly);
    const ticketShellMaterial = new THREE.MeshPhysicalMaterial({
      color: "#16221d",
      metalness: 0.82,
      roughness: 0.18,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.55,
      iridescence: 0.9,
      iridescenceIOR: 1.32,
      iridescenceThicknessRange: [240, 640],
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const ticketShell = new THREE.Mesh(ticketGeometry, ticketShellMaterial);
    ticketShell.position.z = -0.075;
    ticketAssembly.add(ticketShell);
    const ticketArtGeometry = new THREE.PlaneGeometry(1.42, 0.76);
    const ticketArtMaterial = new THREE.MeshBasicMaterial({
      map: ticketArtwork ?? undefined,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const ticketArt = new THREE.Mesh(ticketArtGeometry, ticketArtMaterial);
    ticketArt.position.z = 0.105;
    ticketArt.renderOrder = 2;
    ticketAssembly.add(ticketArt);
    const passA = addPass(scene, ticketGeometry, ticketMaterial, uniforms, -0.82, 0.85, 0.7, -0.32, 0.36);
    const passB = addPass(scene, ticketGeometry, ticketMaterial, uniforms, 0.9, -0.78, -0.18, 0.4, 0.36);
    const particles = createParticles();
    const particleField = new THREE.Points(particles.geometry, particles.material);
    scene.add(particleField);

    const pointer = new THREE.Vector2(0, 0);
    const pointerTarget = new THREE.Vector2(0, 0);
    const scrollTarget = { value: 0 };
    let frameId = 0;
    let previousFrame = 0;
    let visible = true;
    let failed = false;
    let lastReportedMorph = -1;

    const resize = () => {
      const { width, height } = container.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const onPointerMove = (event: PointerEvent) => {
      const bounds = pointerSurface.getBoundingClientRect();
      pointerTarget.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
      pointerTarget.y = -(((event.clientY - bounds.top) / bounds.height) * 2 - 1);
      posterUniforms.uPointer.value.set(
        (event.clientX - bounds.left) / Math.max(1, bounds.width),
        1 - (event.clientY - bounds.top) / Math.max(1, bounds.height),
      );
      posterUniforms.uPointerActive.value = 1;
    };
    const onPointerLeave = () => {
      pointerTarget.set(0, 0);
      posterUniforms.uPointerActive.value = 0;
    };
    const onScroll = () => {
      const hero = container.closest<HTMLElement>(".hero");
      const bounds = (hero ?? container).getBoundingClientRect();
      const span = Math.max(1, bounds.height * 0.36);
      scrollTarget.value = THREE.MathUtils.clamp(-bounds.top / span, 0, 1);
    };
    const onContextLost = (event: Event) => {
      event.preventDefault();
      if (failed) return;
      failed = true;
      onFailureRef.current();
    };

    const render = (now: number) => {
      frameId = 0;
      if (!activeRef.current || !visible || document.visibilityState === "hidden" || failed) return;
      const elapsed = now / 1000;
      const delta = previousFrame ? Math.min((now - previousFrame) / 1000, 0.05) : 1 / 60;
      previousFrame = now;
      pointer.lerp(pointerTarget, 1 - Math.exp(-delta * 4.2));
      uniforms.uTime.value = elapsed;
      uniforms.uPointer.value.copy(pointer);
      posterUniforms.uTime.value = elapsed;
      uniforms.uScroll.value = THREE.MathUtils.damp(uniforms.uScroll.value, scrollTarget.value, 2.4, delta);
      uniforms.uMorph.value = uniforms.uScroll.value * uniforms.uScroll.value * (3 - 2 * uniforms.uScroll.value);
      const morph = uniforms.uMorph.value;
      if (Math.abs(morph - lastReportedMorph) > 0.015) {
        container.dataset.portalMorph = morph.toFixed(2);
        lastReportedMorph = morph;
      }
      const reveal = THREE.MathUtils.smoothstep(morph, 0.6, 0.9);
      ticketShellMaterial.opacity = reveal;
      ticketArtMaterial.opacity = reveal;
      sculpture.rotation.x = THREE.MathUtils.damp(sculpture.rotation.x, -pointer.y * 0.19 * (1 - morph * 0.72) + morph * -0.035, 2.8, delta);
      sculpture.rotation.y = THREE.MathUtils.damp(sculpture.rotation.y, pointer.x * 0.24 * (1 - morph * 0.7) + morph * 0.1 + Math.sin(elapsed * 0.18) * 0.025, 2.8, delta);
      sculpture.rotation.z = THREE.MathUtils.damp(sculpture.rotation.z, pointer.x * -0.09 * (1 - morph * 0.8) + morph * 0.025, 2.8, delta);
      sculpture.position.y = Math.sin(elapsed * 0.36) * 0.035 * (1 - morph * 0.8);
      passA.group.position.y = 0.85 + Math.sin(elapsed * 0.42 + 1) * 0.055;
      passB.group.position.y = -0.78 + Math.sin(elapsed * 0.34 + 2.5) * 0.06;
      passA.group.rotation.y = -0.32 + Math.sin(elapsed * 0.28) * 0.06 + pointer.x * 0.05;
      passB.group.rotation.x = -0.18 + Math.cos(elapsed * 0.26) * 0.05 + pointer.y * 0.06;
      passA.group.scale.setScalar(0.36 * (1 - morph * 0.76));
      passB.group.scale.setScalar(0.36 * (1 - morph * 0.76));
      ticketAssembly.rotation.y = pointer.x * 0.025 * (1 - morph);
      ticketAssembly.rotation.x = -pointer.y * 0.018 * (1 - morph);
      particles.material.uniforms.uTime.value = elapsed;
      renderer.render(scene, camera);
      frameId = window.requestAnimationFrame(render);
    };
    const start = () => {
      if (frameId || !activeRef.current || !visible || document.visibilityState === "hidden" || failed) return;
      previousFrame = 0;
      frameId = window.requestAnimationFrame(render);
    };
    const stop = () => {
      if (frameId) window.cancelAnimationFrame(frameId);
      frameId = 0;
      previousFrame = 0;
    };
    startRef.current = start;
    stopRef.current = stop;
    const observer = "IntersectionObserver" in window
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          if (visible) start();
          else stop();
        }, { rootMargin: "120px 0px" })
      : undefined;
    observer?.observe(container);
    const onVisibility = () => document.visibilityState === "hidden" ? stop() : start();
    const resizeObserver = "ResizeObserver" in window ? new ResizeObserver(resize) : undefined;
    resizeObserver?.observe(container);
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    pointerSurface.addEventListener("pointermove", onPointerMove, { passive: true });
    pointerSurface.addEventListener("pointerleave", onPointerLeave, { passive: true });
    renderer.domElement.addEventListener("webglcontextlost", onContextLost, { once: true });
    resize();
    onScroll();
    renderer.render(scene, camera);
    onReadyRef.current();
    start();

    return () => {
      disposed = true;
      stop();
      startRef.current = null;
      stopRef.current = null;
      observer?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      heroImage?.removeEventListener("load", attachPosterImage);
      pointerSurface.removeEventListener("pointermove", onPointerMove);
      pointerSurface.removeEventListener("pointerleave", onPointerLeave);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      delete container.dataset.portalMorph;
      ribbonGeometry.dispose();
      ribbonMaterial.dispose();
      posterGeometry.dispose();
      posterMaterial.dispose();
      posterTexture?.dispose();
      posterPlaceholder.dispose();
      ticketGeometry.dispose();
      ticketMaterial.dispose();
      ticketShellMaterial.dispose();
      ticketArtGeometry.dispose();
      ticketArtMaterial.dispose();
      ticketArtwork?.dispose();
      studioEnvironment?.dispose();
      passA.extraMaterials.forEach((material) => material.dispose());
      passB.extraMaterials.forEach((material) => material.dispose());
      for (const child of [...passA.group.children, ...passB.group.children]) {
        if (child instanceof THREE.Mesh && child !== passA.group.children[0]) child.geometry.dispose();
      }
      particles.geometry.dispose();
      particles.material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [reducedMotion]);

  useEffect(() => {
    activeRef.current = active;
    if (active) startRef.current?.();
    else stopRef.current?.();
  }, [active]);

  return <div ref={host} className="hero-scene-canvas" aria-hidden="true" />;
}
