import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getOrganization } from "@/lib/session";
import { getWorkspaceDashboard } from "@/lib/workspace-dashboard";
import { defaultWorkspaceTrend } from "@/lib/workspace-trend";
import WorkspaceDashboard from "@/components/workspace/WorkspaceDashboard";
import RegistrationChart from "@/components/workspace/RegistrationChart";

async function DashboardChart({ trend }: { trend: ReturnType<typeof defaultWorkspaceTrend> }) {
  const initial = await trend;
  return <RegistrationChart initial={initial} />;
}

export default async function Dashboard() {
  const org = await getOrganization();
  if (!org) redirect("/login");
  const trend = defaultWorkspaceTrend(org.id);
  const chart = <Suspense fallback={<section className="dash-panel" role="status">Loading registration history…</section>}>
    <DashboardChart trend={trend} />
  </Suspense>;
  const data = await getWorkspaceDashboard(org.id);
  return <WorkspaceDashboard initial={data} chart={chart} />;
}
