export default function RootLoading() {
  return (
    <div className="eventra-initial-loading" role="status" aria-live="polite">
      <span className="eventra-loading-mark" aria-hidden="true">e.</span>
      <span>Loading Eventra…</span>
    </div>
  );
}
