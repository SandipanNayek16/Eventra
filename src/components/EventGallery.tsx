"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { MotionGallery, useCreativeMotion } from "@/components/CreativeEffects";

export type EventGalleryImage = {
  id: string;
  imageUrl?: string;
  altText?: string;
  caption?: string;
};

export default function EventGallery({
  images,
  layout = "masonry",
}: {
  images: EventGalleryImage[];
  layout?: "masonry" | "grid" | "filmstrip";
}) {
  const entries = images.filter((item) => item.imageUrl);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [view, setView] = useState<"grid" | "circular" | "flying">("grid");
  const motion = useCreativeMotion();
  const visibleView = motion ? view : "grid";
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const viewControlsRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setActiveIndex(null);
        requestAnimationFrame(() => triggerRef.current?.focus());
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setActiveIndex((index) => index === null ? null : (index + 1) % entries.length);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setActiveIndex((index) => index === null ? null : (index - 1 + entries.length) % entries.length);
      } else if (event.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled])"));
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable.at(-1)!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeIndex, entries.length]);

  const close = () => {
    setActiveIndex(null);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };
  const move = (amount: -1 | 1) => setActiveIndex((index) =>
    index === null ? null : (index + amount + entries.length) % entries.length,
  );

  return (
    <>
      {entries.length > 1 && motion && <div ref={viewControlsRef} className="gallery-view-controls" role="group" aria-label="Gallery view">
        {(["grid", "circular", "flying"] as const).map((mode) => <button key={mode} type="button"
          aria-pressed={visibleView === mode} onClick={() => setView(mode)}>
          {mode === "grid" ? "Grid" : mode === "circular" ? "Circular gallery" : "Flying posters"}
        </button>)}
      </div>}
      {visibleView !== "grid" && <MotionGallery mode={visibleView}
        items={entries.map((item) => ({ image: item.imageUrl!, alt: item.altText, text: item.caption }))}
        onSelect={(index) => {
          triggerRef.current = viewControlsRef.current?.querySelector<HTMLButtonElement>("button[aria-pressed='true']") ?? null;
          setActiveIndex(index);
        }} />}
      {visibleView !== "grid" && <div className="gallery-view-controls gallery-photo-select">
        {entries.map((item, index) => <button key={item.id} type="button" onClick={(event) => {
          triggerRef.current = event.currentTarget;
          setActiveIndex(index);
        }}>Open photo {index + 1}</button>)}
      </div>}
      {visibleView === "grid" && <div className={`event-gallery event-gallery-${layout}`}>
        {entries.map((item, index) => (
          <button
            key={item.id}
            className="event-gallery-item"
            type="button"
            aria-label={`Open image ${index + 1}${item.altText ? `: ${item.altText}` : ""}`}
            onClick={(event) => {
              triggerRef.current = event.currentTarget;
              setActiveIndex(index);
            }}
          >
            <span className="event-gallery-image-wrap">
              <Image unoptimized loading="lazy" fill sizes="(max-width: 760px) 90vw, 40vw" src={item.imageUrl!} alt={item.altText ?? ""} />
            </span>
            {item.caption && <span className="event-gallery-caption">{item.caption}</span>}
          </button>
        ))}
      </div>}
      {activeIndex !== null && entries[activeIndex] && (
        <dialog
          open
          ref={dialogRef}
          className="event-gallery-lightbox"
          aria-modal="true"
          aria-label="Event photo gallery"
        >
          <div className="event-gallery-lightbox-bar">
            <span className="mono" aria-live="polite">{String(activeIndex + 1).padStart(2, "0")} / {String(entries.length).padStart(2, "0")}</span>
            <button ref={closeRef} type="button" className="event-gallery-close" onClick={close} aria-label="Close gallery">×</button>
          </div>
          <div
            className="event-gallery-lightbox-media"
            onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; }}
            onTouchEnd={(event) => {
              if (touchStart.current === null) return;
              const delta = (event.changedTouches[0]?.clientX ?? touchStart.current) - touchStart.current;
              if (Math.abs(delta) > 48) move(delta < 0 ? 1 : -1);
              touchStart.current = null;
            }}
          >
            <Image key={entries[activeIndex].id} unoptimized fill sizes="100vw" src={entries[activeIndex].imageUrl!} alt={entries[activeIndex].altText ?? "Event photo"} priority />
          </div>
          <div className="event-gallery-lightbox-footer">
            <p>{entries[activeIndex].caption || entries[activeIndex].altText || "Event photograph"}</p>
            {entries.length > 1 && <div className="event-gallery-lightbox-controls">
              <button type="button" onClick={() => move(-1)} aria-label="Previous image">←</button>
              <button type="button" onClick={() => move(1)} aria-label="Next image">→</button>
            </div>}
          </div>
        </dialog>
      )}
    </>
  );
}
