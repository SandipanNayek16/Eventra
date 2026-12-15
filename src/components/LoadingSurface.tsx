import "./loading-surface.css";
import StatusMark from "./StatusMark";

const labels = {
  dashboard: "Loading your workspace…",
  editor: "Loading event settings…",
  attendees: "Loading registrations…",
  event: "Finding your gathering…",
};

export default function LoadingSurface({
  kind,
}: {
  kind: keyof typeof labels;
}) {
  return (
    <div
      className={"loading-surface loading-" + kind}
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">{labels[kind]}</span>
      <div className="loading-status" aria-hidden="true"><StatusMark /> {labels[kind]}</div>
      {kind === "dashboard" && (
        <div className="loading-welcome" aria-hidden="true"><i/><i/><i/></div>
      )}
      {kind === "dashboard" && (
        <div className="metric-grid" aria-hidden="true">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="metric-card">
              <i />
              <i />
            </div>
          ))}
        </div>
      )}
      <div className="loading-body" aria-hidden="true">
        {kind === "editor" && (
          <div className="loading-rail">
            <i />
            <i />
            <i />
            <i />
          </div>
        )}
        <div className="loading-main">
          <i />
          <i />
          <i />
          <i />
        </div>
        {kind === "editor" && (
          <div className="loading-rail">
            <i />
            <i />
            <i />
          </div>
        )}
      </div>
    </div>
  );
}
