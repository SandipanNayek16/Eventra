"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

const FluidGlass = dynamic(() => import("./react-bits/FluidGlass"), { ssr: false });
const Ferrofluid = dynamic(() => import("./react-bits/Ferrofluid"), { ssr: false });
const TextPressure = dynamic(() => import("./react-bits/TextPressure"), {
  ssr: false, loading: () => <h2><em>One shared feeling.</em></h2>,
});
const SloshGauge = dynamic(() => import("./react-bits/SloshGauge"), { ssr: false });
const CircularGallery = dynamic(() => import("./react-bits/CircularGallery"), { ssr: false });
const FlyingPosters = dynamic(() => import("./react-bits/FlyingPosters"), { ssr: false });
const Lanyard = dynamic(() => import("./react-bits/Lanyard"), { ssr: false });
const TearTicket = dynamic(() => import("./react-bits/TearTicket"), { ssr: false });

function subscribe(callback: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", callback);
  window.addEventListener("eventra:graphics", callback);
  return () => {
    media.removeEventListener("change", callback);
    window.removeEventListener("eventra:graphics", callback);
  };
}

export function useCreativeMotion() {
  return useSyncExternalStore(subscribe, () =>
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    document.documentElement.dataset.graphics !== "reduced", () => false);
}

const subscribeToHydration = () => () => {};
export function useHydrated() {
  return useSyncExternalStore(subscribeToHydration, () => true, () => false);
}

let webglAvailable: boolean | undefined;
export function useCreativeWebGL(active = true) {
  const motion = useCreativeMotion();
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    if (!motion || !active) return;
    const frame = requestAnimationFrame(() => {
      if (webglAvailable === undefined) {
        try {
          const context = document.createElement("canvas").getContext("webgl2");
          const debug = context?.getExtension("WEBGL_debug_renderer_info");
          const renderer = debug && context?.getParameter(debug.UNMASKED_RENDERER_WEBGL);
          // Software rendering can block interaction while compiling the shaders.
          webglAvailable = !!context && !(typeof renderer === "string" && /swiftshader|llvmpipe|software/i.test(renderer));
          context?.getExtension("WEBGL_lose_context")?.loseContext();
        } catch {
          webglAvailable = false;
        }
      }
      setSupported(webglAvailable);
    });
    return () => cancelAnimationFrame(frame);
  }, [motion, active]);
  return motion && active && supported;
}

class EffectBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export function AuthAtmosphere({ variant }: { variant: "glass" | "ferrofluid" }) {
  const [desktop, setDesktop] = useState(false);
  const enabled = useCreativeWebGL(desktop);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 960px) and (pointer: fine)");
    const update = () => setDesktop(media.matches);
    const frame = requestAnimationFrame(update);
    media.addEventListener("change", update);
    return () => { cancelAnimationFrame(frame); media.removeEventListener("change", update); };
  }, []);
  if (!enabled || !desktop) return null;
  return <div className="auth-atmosphere" aria-hidden="true">
    <EffectBoundary fallback={null}>
      {variant === "glass"
        ? <FluidGlass src="/art/auth.webp" text="" shape="lens" size={190} interaction="follow"
            idle={false} intro={false} maxDevicePixelRatio={1} />
        : <Ferrofluid colors={["#111713", "#779581", "#c4ff70"]} dpr={1}
            transparent intro={false} clickPulse={false} />}
    </EffectBoundary>
  </div>;
}

export function PressureHeading() {
  const enabled = useCreativeMotion();
  return enabled
    ? <div className="pressure-heading"><EffectBoundary fallback={<h2><em>One shared feeling.</em></h2>}>
        <TextPressure as="h2" text="One shared feeling." fontUrl="" fontFamily='"Roboto Flex Variable", sans-serif'
          italic={false} clickRipple={false} minFontSize={24} />
      </EffectBoundary></div>
    : <h2><em>One shared feeling.</em></h2>;
}

export function CapacityGauge({ used, capacity }: { used: number; capacity: number }) {
  const enabled = useCreativeWebGL();
  const percent = capacity ? Math.min(100, used / capacity * 100) : 0;
  const fallback = <div className="ws-capacity-ring" style={{
    background: `conic-gradient(var(--ws-accent) ${percent}%, var(--ws-line) 0)`,
  }}><span>{Math.round(percent)}%</span></div>;
  return <div className="capacity-gauge" role="meter" aria-label="Organization capacity used"
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
    <div aria-hidden="true">{enabled
      ? <EffectBoundary fallback={fallback}><SloshGauge value={percent} width={92} height={100}
          radius={22} liquidColor="#a6d865" glassColor="#1a221d" interactive={false} /></EffectBoundary>
      : fallback}</div>
  </div>;
}

export function MotionGallery({ mode, items, onSelect }: {
  mode: "circular" | "flying";
  items: { image: string; alt?: string; text?: string }[];
  onSelect: (index: number) => void;
}) {
  const enabled = useCreativeWebGL();
  const fallback = <div className="motion-gallery-fallback">This view needs WebGL and motion enabled. Choose Grid to browse the photos.</div>;
  if (!enabled) return fallback;
  return <div className="motion-gallery">
    <EffectBoundary fallback={fallback}>
      {mode === "circular"
        ? <CircularGallery items={items} font="bold 24px sans-serif" dpr={1} autoScroll={0}
            openOnClick={false} onItemClick={(_, index) => onSelect(index)} />
        : <FlyingPosters items={items} planeWidth={220} planeHeight={280}
            onItemClick={(_, index) => onSelect(index)} />}
    </EffectBoundary>
  </div>;
}

export function TicketExperience() {
  const [open, setOpen] = useState(false);
  const [torn, setTorn] = useState(false);
  const enabled = useCreativeWebGL(open);
  const motion = useCreativeMotion();
  return <details className="ticket-experience" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Explore the interactive pass</summary>
    {open && <div className="ticket-experience-content">
      <p className="help">Decorative preview. Your admission details and download remain above.</p>
      {enabled && <EffectBoundary fallback={null}>
        <Lanyard frontImage="/art/eventra-pass.svg" finish="holographic" size={0.55}
          interactive className="ticket-lanyard" />
      </EffectBoundary>}
      {motion && <EffectBoundary fallback={null}>
        <TearTicket width={320} height={130} stubSize={76} torn={torn} onTear={() => setTorn(true)}
          ariaLabel="Tear decorative ticket stub" background="#1a221d" color="#f1f3eb"
          stubBackground="#35452d" borderColor="#779581" recenter stub={<span>TEAR ↗</span>}>
          <strong>EVENTRA</strong><br />Admission pass
        </TearTicket>
      </EffectBoundary>}
      {torn && <button type="button" className="button-secondary" onClick={() => setTorn(false)}>Reset preview</button>}
    </div>}
  </details>;
}
