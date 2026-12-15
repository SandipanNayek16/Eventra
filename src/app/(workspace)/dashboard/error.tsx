"use client";
import WorkspaceIllustration from "@/components/workspace/WorkspaceIllustration";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="ws-page">
    <section className="ws-empty" role="alert">
      <WorkspaceIllustration kind="error" />
      <h1>Workspace unavailable.</h1>
      <p>We couldn’t load your dashboard. Your event data has not been changed.</p>
      <button onClick={reset}>Try again</button>
    </section>
  </main>;
}
