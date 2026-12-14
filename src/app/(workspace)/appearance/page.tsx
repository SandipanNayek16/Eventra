"use client";
import { useState } from "react";
import {
  useWorkspacePreferences,
  saveWorkspacePreference,
} from "@/components/workspace/preferences";
export default function Appearance() {
  const [notice, setNotice] = useState("");
  const preferences = useWorkspacePreferences();
  function change(key: "theme" | "motion", value: string) {
    saveWorkspacePreference(key, value);
    setNotice(
      `${key === "theme" ? "Theme" : "Motion preference"} saved on this device.`,
    );
  }
  return (
    <main className="ws-page">
      <header>
        <p>YOUR WORKSPACE, YOUR WAY</p>
        <h1>Set the atmosphere.</h1>
        <p>
          Preferences apply to this device. Your operating system’s
          reduced-motion setting always takes priority.
        </p>
      </header>
      <section className="ws-preferences">
        <h2>Color theme</h2>
        <div className="ws-filters">
          {["dark", "light", "system"].map((value) => (
            <button
              key={value}
              aria-pressed={preferences.theme === value}
              onClick={() => change("theme", value)}
            >
              {value}
            </button>
          ))}
        </div>
        <h2>Motion intensity</h2>
        <div className="ws-filters">
          {["full", "subtle", "reduced"].map((value) => (
            <button
              key={value}
              aria-pressed={preferences.motion === value}
              onClick={() => change("motion", value)}
            >
              {value}
            </button>
          ))}
        </div>
        <p>
          Full brings expressive entrances and ambient artwork. Subtle keeps
          short feedback. Reduced removes decorative movement.
        </p>
        <p role="status">{notice}</p>
        <h2>Navigation</h2>
        <label>
          <input
            type="checkbox"
            checked={preferences.collapsed}
            onChange={(event) =>
              saveWorkspacePreference("collapsed", String(event.target.checked))
            }
          />{" "}
          Keep the sidebar collapsed
        </label>
      </section>
    </main>
  );
}
