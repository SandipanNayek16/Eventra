import { preference } from "@/lib/graphics-quality";

export function systemAllowsMotion() {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    preference() !== "reduced";
}

export function pageAllowsMotion() {
  return systemAllowsMotion() &&
    document.querySelector<HTMLElement>(".ws-shell")?.dataset.motion !== "reduced";
}

export function pageAllowsGraphics() {
  const motion = document.querySelector<HTMLElement>(".ws-shell")?.dataset.motion;
  return pageAllowsMotion() && motion !== "subtle" && preference() !== "lite";
}

export function reportGraphicsFailure(canvas: HTMLCanvasElement) {
  canvas.dispatchEvent(new Event("eventra:graphics-failure", { bubbles: true }));
}
