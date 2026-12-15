"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { Component, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useWorkspacePreferences } from "@/components/workspace/preferences";
import { pageAllowsGraphics, systemAllowsMotion } from "@/lib/creative-motion";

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
  const { motion } = useWorkspacePreferences();
  const system = useSyncExternalStore(subscribe, systemAllowsMotion, () => false);
  return system && motion !== "reduced";
}

const subscribeToHydration = () => () => {};
export function useHydrated() {
  return useSyncExternalStore(subscribeToHydration, () => true, () => false);
}

let webglAvailable: boolean | undefined;
export function useCreativeWebGL(active = true) {
  const motion = useCreativeMotion();
  const workspace = useWorkspacePreferences();
  const graphics = useSyncExternalStore(subscribe, pageAllowsGraphics, () => false);
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    if (!motion || !graphics || workspace.motion === "subtle" || !active) return;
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
  }, [motion, graphics, workspace.motion, active]);
  return motion && graphics && workspace.motion !== "subtle" && active && supported;
}

function GraphicsSurface({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const fail = () => setFailed(true);
    let frame = 0;
    let last = 0;
    let samples = 0;
    let slow = 0;
    let visible = false;
    const tick = (now: number) => {
      if (!visible || document.hidden) { frame = 0; last = 0; return; }
      if (last) {
        samples++;
        if (now - last > 32 && now - last < 250) slow++;
      }
      last = now;
      if (samples >= 48) {
        frame = 0;
        if (slow >= 12) fail();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (visible && !document.hidden && samples < 48) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(node);
    document.addEventListener("visibilitychange", update);
    node.addEventListener("webglcontextlost", fail, true);
    node.addEventListener("eventra:graphics-failure", fail);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      node.removeEventListener("webglcontextlost", fail, true);
      node.removeEventListener("eventra:graphics-failure", fail);
    };
  }, []);
  return <div ref={root} className="creative-graphics-surface">
    {failed ? fallback : <EffectBoundary fallback={fallback}>{children}</EffectBoundary>}
  </div>;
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
    <GraphicsSurface fallback={null}>
      {variant === "glass"
        ? <FluidGlass src="/art/auth.webp" text="" shape="lens" size={190} interaction="follow"
            idle={false} intro={false} maxDevicePixelRatio={1} />
        : <Ferrofluid colors={["#111713", "#779581", "#c4ff70"]} dpr={1}
            transparent intro={false} clickPulse={false} />}
    </GraphicsSurface>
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
  const clipId = useId();
  const percent = capacity > 0 ? Math.max(0, Math.min(100, used / capacity * 100)) : 0;
  const level = 88 - percent * .76;
  const fallback = <div className="ws-capacity-liquid">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <defs><clipPath id={clipId}><circle cx="50" cy="50" r="38" /></clipPath></defs>
      <circle cx="50" cy="50" r="44" fill="var(--ws-panel)" stroke="var(--ws-line)" strokeWidth="3" />
      <g clipPath={`url(#${clipId})`}>
        {percent > 0 && <path d={percent >= 100 ? "M0 0H100V100H0Z" :
          `M0 ${level} Q25 ${level - 5} 50 ${level} T100 ${level} V100H0Z`}
          fill="#a6d865" />}
      </g>
    </svg>
    <span>{Math.round(percent)}%</span>
  </div>;
  return <div className="capacity-gauge" role="meter" aria-label="Organization capacity used"
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
    <div aria-hidden="true">{enabled
      ? <GraphicsSurface fallback={fallback}><SloshGauge value={percent} width={92} height={100}
          radius={22} liquidColor="#a6d865" glassColor="#1a221d" interactive={false} /></GraphicsSurface>
      : fallback}</div>
  </div>;
}

export function MotionGallery({ mode, items, onSelect }: {
  mode: "circular" | "flying";
  items: { image: string; alt?: string; text?: string }[];
  onSelect: (index: number) => void;
}) {
  const enabled = useCreativeWebGL();
  const fallback = <div className="motion-gallery-fallback" aria-label="Photo strip">
    {items.map((item, index) => <button key={item.image + index} type="button"
      onClick={() => onSelect(index)} aria-label={`View photo ${index + 1} in strip`}>
      <Image src={item.image} alt={item.alt ?? ""} width={220} height={160} unoptimized />
      {item.text && <span>{item.text}</span>}
    </button>)}
  </div>;
  if (!enabled) return fallback;
  return <div className="motion-gallery">
    <GraphicsSurface fallback={fallback}>
      {mode === "circular"
        ? <CircularGallery items={items} font="bold 24px sans-serif" dpr={1} autoScroll={0}
            openOnClick={false} onItemClick={(_, index) => onSelect(index)} />
        : <FlyingPosters items={items} planeWidth={220} planeHeight={280}
            onItemClick={(_, index) => onSelect(index)} />}
    </GraphicsSurface>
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
      {!enabled && <div className="ticket-preview-foil" aria-hidden="true">
        <small>EVENTRA / COLLECTOR SERIES</small>
        <strong>All access</strong>
        <span>Decorative pass · Sample</span>
      </div>}
      {enabled && <GraphicsSurface fallback={null}>
        <Lanyard frontImage="/art/eventra-pass.svg" finish="holographic" size={0.55}
          interactive className="ticket-lanyard" />
      </GraphicsSurface>}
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
