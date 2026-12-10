import { del } from "@vercel/blob";

export function isOrganizationBlobPath(pathname: string, organizationId: string) {
  const prefix = `eventra/${organizationId}/`;
  if (!pathname.startsWith(prefix)) return false;
  const filename = pathname.slice(prefix.length);
  return Boolean(filename) && !filename.includes("/") && !filename.includes("\\") && !filename.includes("..");
}

export async function cleanupOrganizationBlob(
  pathname: string,
  organizationId: string,
  remove: (pathname: string) => Promise<unknown> = (path) => del(path),
) {
  if (!isOrganizationBlobPath(pathname, organizationId)) return false;
  try {
    await remove(pathname);
    return true;
  } catch {
    console.error("Orphaned media cleanup failed after organization asset persistence error.");
    return false;
  }
}
