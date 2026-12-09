export async function cleanupOrganizationAsset(
  publicId: string,
  organizationId: string,
  destroy: (publicId: string) => Promise<unknown>,
) {
  if (!publicId.startsWith(`eventra/${organizationId}/`)) return false;
  try {
    await destroy(publicId);
    return true;
  } catch {
    console.error("Orphaned media cleanup failed after organization asset persistence error.");
    return false;
  }
}
