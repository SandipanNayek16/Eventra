"use client";

import { useEffect, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import {
  graphicsKey,
  modes,
  preference,
  type Mode,
} from "@/lib/graphics-quality";

export default function GraphicsSettings() {
  const [mode, setMode] = useState<Mode>("auto");
  useEffect(() => {
    const sync = () => {
      const value = preference();
      setMode(value);
      document.documentElement.dataset.graphics = value;
      window.dispatchEvent(new Event(graphicsKey));
    };
    const storage = (event: StorageEvent) => {
      if (event.key === graphicsKey || event.key === null) {
        delete document.documentElement.dataset.graphics;
        sync();
      }
    };
    const frame = requestAnimationFrame(sync);
    window.addEventListener("storage", storage);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", storage);
    };
  }, []);
  return (
    <label className="graphics-control">
      <SlidersHorizontal size={14} aria-hidden="true" />
      <select
        aria-label="Graphics quality"
        value={mode}
        onChange={(event) => {
          const value = event.target.value as Mode;
          setMode(value);
          document.documentElement.dataset.graphics = value;
          try {
            localStorage.setItem(graphicsKey, value);
          } catch {
            /* Session only */
          }
          window.dispatchEvent(new Event(graphicsKey));
        }}
      >
        {modes.map((value) => (
          <option key={value} value={value}>
            {value === "reduced"
              ? "Reduced motion"
              : value[0].toUpperCase() + value.slice(1)}
          </option>
        ))}
      </select>
    </label>
  );
}
