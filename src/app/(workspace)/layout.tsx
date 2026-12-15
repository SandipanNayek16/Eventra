import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getOrganization } from "@/lib/session";
import WorkspaceShell from "@/components/workspace/WorkspaceShell";
import "@/styles/workspace.css";
import "@/styles/workspace-v2.css";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const organization = await getOrganization();
  if (!organization) redirect("/login");
  const preferences = await cookies();
  const savedTheme = preferences.get("eventra-workspace-theme")?.value;
  const theme =
    savedTheme === "light" || savedTheme === "system" ? savedTheme : "dark";
  const motion = preferences.get("eventra-workspace-motion")?.value;
  return (
    <WorkspaceShell
      organization={{
        id: organization.id,
        name: organization.name,
        logoUrl: organization.logoUrl,
      }}
      initialTheme={theme}
      initialMotion={
        motion === "reduced" || motion === "subtle" ? motion : "full"
      }
      initialCollapsed={
        preferences.get("eventra-workspace-collapsed")?.value === "true"
      }
    >
      {children}
    </WorkspaceShell>
  );
}
