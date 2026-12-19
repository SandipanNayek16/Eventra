import { redirect } from "next/navigation";
import { getOrganization } from "@/lib/session";
import { getWorkspaceDashboard } from "@/lib/workspace-dashboard";
import WorkspaceDashboard from "@/components/workspace/WorkspaceDashboard";

export default async function Dashboard() {
  const org = await getOrganization();
  if (!org) redirect("/login");
  const data = await getWorkspaceDashboard(org.id);
  return <WorkspaceDashboard initial={data} />;
}
