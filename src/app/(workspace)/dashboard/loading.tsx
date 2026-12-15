export default function DashboardLoading() {
  return (
    <section className="ws-dashboard-loading" role="status" aria-label="Loading dashboard" aria-busy="true">
      <span className="sr-only">Loading dashboard…</span>
      <div className="ws-loading-banner" aria-hidden="true"><i /><i /></div>
      <div className="ws-loading-metrics" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => <div key={index}><i /><i /></div>)}
      </div>
      <div className="ws-loading-chart" aria-hidden="true"><i /><i /></div>
    </section>
  );
}
