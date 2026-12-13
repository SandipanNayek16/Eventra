import * as THREE from "three";

export function createTicketArtwork() {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Ticket texture unavailable");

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
  context.font = "800 108px Arial, sans-serif";
  context.fillStyle = "rgba(11, 29, 22, .94)";
  context.save();
  context.fillStyle="rgba(244,255,252,.62)";
  context.fillText("ALL ACCESS", 73, 352);
  context.restore();
  context.fillText("ALL ACCESS", 72, 350);
  context.save();
  context.font="700 12px monospace";
  context.fillText("E V E N T R A    /    0 2 7    ".repeat(5),74,578);
  context.restore();
  context.font = "500 24px Arial, sans-serif";
  context.fillStyle = "rgba(20, 48, 34, .8)";
  context.fillText("THE NIGHT SERIES    /    MUMBAI", 78, 405);
  context.font = "600 18px Arial, sans-serif";
  context.fillText("DOORS  /  19:30     ·     DEC 17     ·     2027", 78, 542);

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
      if (
        seed < 5 ||
        (x < 3 && y < 3) ||
        (x > 8 && y < 3) ||
        (x < 3 && y > 8)
      ) {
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

export function createParticles() {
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
