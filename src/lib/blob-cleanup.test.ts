import { describe, expect, it, vi } from "vitest";
import { cleanupOrganizationBlob, isOrganizationBlobPath } from "./blob-cleanup";

describe("private Blob organization paths", () => {
  it("accepts a single file inside the organization's media folder", () => {
    expect(isOrganizationBlobPath("eventra/org-a/8f0f.webp", "org-a")).toBe(true);
  });

  it("rejects another organization's assets and path traversal", () => {
    expect(isOrganizationBlobPath("eventra/org-b/8f0f.webp", "org-a")).toBe(false);
    expect(isOrganizationBlobPath("eventra/org-a/../org-b/file.webp", "org-a")).toBe(false);
    expect(isOrganizationBlobPath("eventra/org-a/nested/file.webp", "org-a")).toBe(false);
  });

  it("only deletes assets in the uploading organization's folder", async () => {
    const remove = vi.fn().mockResolvedValue(undefined);
    await expect(cleanupOrganizationBlob("eventra/org-a/asset.webp", "org-a", remove)).resolves.toBe(true);
    await expect(cleanupOrganizationBlob("eventra/org-b/asset.webp", "org-a", remove)).resolves.toBe(false);
    expect(remove).toHaveBeenCalledOnce();
  });

  it("redacts provider errors and returns a controlled failure", async () => {
    const remove = vi.fn().mockRejectedValue(new Error("provider token leaked"));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(cleanupOrganizationBlob("eventra/org-a/asset.webp", "org-a", remove)).resolves.toBe(false);
    expect(log).toHaveBeenCalledWith(
      "Orphaned media cleanup failed after organization asset persistence error.",
    );
    log.mockRestore();
  });
});
