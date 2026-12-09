import { describe, expect, it, vi } from "vitest";
import { cleanupOrganizationAsset } from "./cloudinary-cleanup";

describe("Cloudinary orphan cleanup", () => {
  it("only destroys assets in the uploading organization's folder", async () => {
    const destroy = vi.fn().mockResolvedValue({ result: "ok" });
    await expect(
      cleanupOrganizationAsset("eventra/org-a/asset", "org-a", destroy),
    ).resolves.toBe(true);
    await expect(
      cleanupOrganizationAsset("eventra/org-b/asset", "org-a", destroy),
    ).resolves.toBe(false);
    expect(destroy).toHaveBeenCalledOnce();
  });

  it("redacts provider errors and returns a controlled failure", async () => {
    const error = new Error("private provider response including credentials");
    const destroy = vi.fn().mockRejectedValue(error);
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(
      cleanupOrganizationAsset("eventra/org-a/asset", "org-a", destroy),
    ).resolves.toBe(false);
    expect(log).toHaveBeenCalledWith(
      "Orphaned media cleanup failed after organization asset persistence error.",
    );
    log.mockRestore();
  });
});
