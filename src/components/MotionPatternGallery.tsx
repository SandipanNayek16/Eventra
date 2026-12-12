"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Play } from "lucide-react";
import { motionPatterns } from "@/lib/motion-patterns.mjs";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

const categoryCopy: Record<string, string> = {
  Typography: "Letterforms, words and lines move with their own rhythm.",
  Actions: "Controls answer input with tactile, directional feedback.",
  Navigation: "Indicators and panels explain where the next route begins.",
  Data: "Charts, progress and numbers reveal changes in a readable order.",
  Images: "Masks and depth shift focus without permanently warping imagery.",
  Layout: "Panels settle as sections are inserted, reordered or saved.",
  Scroll: "A single visual narrative follows scroll position and velocity.",
  Spatial: "Passes and surfaces use perspective, light and depth as material cues.",
  Feedback: "Success, errors and input states respond with distinct signals.",
  Ambient: "Background motion stays subtle and yields to reduced-motion settings.",
};

const categories = ["All patterns", ...new Set(motionPatterns.map((pattern) => pattern.category))];

function PatternArtwork({ category }: { category: string }) {
  if (category === "Typography")
    return <div className="motion-pattern-target motion-pattern-text" data-motion-target="text">MAKE <em>MOMENTS</em></div>;

  if (category === "Actions")
    return <div className="motion-pattern-target motion-pattern-control" data-motion-target="control"><span>RESERVE A PLACE</span><b>↗</b></div>;

  if (category === "Navigation")
    return <div className="motion-pattern-nav"><span>STORY</span><span>EVENTS</span><span>ABOUT</span><i className="motion-pattern-target" data-motion-target="indicator" /></div>;

  if (category === "Data")
    return <svg className="motion-pattern-chart" viewBox="0 0 180 86" role="img" aria-label="Animated chart sample">
      <path className="motion-pattern-trace motion-pattern-target" data-motion-target="trace" d="M8 67 C28 60 30 48 53 53 S78 20 100 35 S129 48 146 23 S164 22 174 10" />
      <g className="motion-pattern-bars motion-pattern-target" data-motion-target="chart"><rect x="18" y="58" width="14" height="20" rx="3" /><rect x="48" y="43" width="14" height="35" rx="3" /><rect x="78" y="31" width="14" height="47" rx="3" /><rect x="108" y="39" width="14" height="39" rx="3" /><rect x="138" y="17" width="14" height="61" rx="3" /></g>
    </svg>;

  if (category === "Images")
    return <div className="motion-pattern-target motion-pattern-image" data-motion-target="image"><span>FIELD NOTES&nbsp; / &nbsp;01</span><b>AFTER<br />THE LIGHT</b></div>;

  if (category === "Layout")
    return <div className="motion-pattern-target motion-pattern-layout" data-motion-target="layout"><i /><i /><i /></div>;

  if (category === "Scroll")
    return <div className="motion-pattern-scroll"><span>CHAPTER 02</span><i className="motion-pattern-target" data-motion-target="timeline" /></div>;

  if (category === "Spatial")
    return <div className="motion-pattern-target motion-pattern-pass" data-motion-target="pass"><small>EVENTRA / ENTRY PASS</small><b>MAKE A<br />MOMENT</b><span>01 · ADMIT ONE</span></div>;

  if (category === "Feedback")
    return <div className="motion-pattern-target motion-pattern-signal" data-motion-target="signal"><i>✓</i><span>DETAILS SAVED</span></div>;

  return <div className="motion-pattern-ambient-stage"><i className="motion-pattern-target" data-motion-target="ambient" /><span /><b /></div>;
}

export default function MotionPatternGallery() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const animationRef = useRef<Animation | null>(null);
  const [category, setCategory] = useState("All patterns");
  const [search, setSearch] = useState("");
  const [announcement, setAnnouncement] = useState("Choose a replay control to inspect a motion pattern.");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const filteredPatterns = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return motionPatterns.filter((pattern) =>
      (category === "All patterns" || pattern.category === category) &&
      (!normalizedSearch || `${pattern.name} ${pattern.category}`.toLocaleLowerCase().includes(normalizedSearch)),
    );
  }, [category, search]);

  useEffect(() => () => animationRef.current?.cancel(), []);

  function replay(patternId: string, patternName: string, subject: string, frames: Keyframe[], duration: number, button: HTMLButtonElement) {
    animationRef.current?.cancel();
    setPlayingId(patternId);
    if (prefersReducedMotion) {
      setAnnouncement(`${patternName}: static preview shown because reduced motion is enabled.`);
      return;
    }

    const card = button.closest<HTMLElement>("[data-motion-pattern-card]");
    const target = card?.querySelector<HTMLElement | SVGElement>(`[data-motion-target="${subject}"]`);
    if (!target) {
      setAnnouncement(`${patternName}: preview target unavailable.`);
      return;
    }

    const animation = target.animate(frames, {
      duration,
      easing: "cubic-bezier(.2,.78,.2,1)",
      fill: "both",
    });
    animationRef.current = animation;
    animation.onfinish = () => setAnnouncement(`${patternName}: replay complete.`);
    setAnnouncement(`${patternName}: playing.`);
  }

  return (
    <section className="motion-pattern-catalog" aria-labelledby="motion-pattern-heading">
      <header className="motion-pattern-catalog-head">
        <div>
          <span className="motion-lab-number">09 / THE MOTION INDEX</span>
          <h2 id="motion-pattern-heading">One hundred ways to move.</h2>
          <p>Each study has its own preview and replay control. Browse the motion by purpose; the catalog stays lightweight until you ask an effect to play.</p>
        </div>
        <strong className="motion-pattern-count"><b>{filteredPatterns.length}</b><span> / 100<br />PATTERNS</span></strong>
      </header>

      <div className="motion-pattern-filters">
        <label>
          <span>Pattern family</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            {categories.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="motion-pattern-search">
          <span>Find a motion</span>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search patterns" />
        </label>
        <p aria-live="polite">{announcement}</p>
      </div>

      {category === "All patterns" && !search && (
        <div className="motion-pattern-family-index" aria-label="Pattern families">
          {Object.entries(categoryCopy).map(([name, description]) => (
            <button type="button" key={name} onClick={() => setCategory(name)}>
              <b>{name}</b><span>{description}</span>
              <small>{motionPatterns.filter((pattern) => pattern.category === name).length} studies</small>
            </button>
          ))}
        </div>
      )}

      <div className="motion-pattern-grid" data-motion-pattern-count={motionPatterns.length}>
        {filteredPatterns.map((pattern) => (
          <article className="motion-pattern-card" data-motion-pattern-card data-pattern-id={pattern.id} key={pattern.id}>
            <div className="motion-pattern-card-head">
              <span>{pattern.id} / {pattern.category.toUpperCase()}</span>
              <span>{pattern.duration} ms</span>
            </div>
            <div className={`motion-pattern-preview motion-pattern-preview--${pattern.category.toLowerCase()}`} aria-hidden="true">
              <PatternArtwork category={pattern.category} />
            </div>
            <h3>{pattern.name}</h3>
            <p>{categoryCopy[pattern.category]}</p>
            <button
              className="motion-pattern-replay"
              type="button"
              data-pattern-replay={pattern.id}
              aria-pressed={playingId === pattern.id}
              onClick={(event) => replay(pattern.id, pattern.name, pattern.subject, pattern.frames, pattern.duration, event.currentTarget)}
            >
              <Play size={13} fill="currentColor" /> Replay pattern
            </button>
          </article>
        ))}
      </div>
      {filteredPatterns.length === 0 && <p className="motion-pattern-empty">No patterns match those filters.</p>}
      <p className="motion-pattern-note">All 100 previews run on demand with the Web Animations API. Reduced-motion preference keeps every sample still; touch users can replay by tapping. These are motion studies, not hidden components counted as shipped work.</p>
    </section>
  );
}
