import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { normalizeUploadedImage } from "./image-upload";

describe("uploaded image decoding", () => {
  it("rejects invalid signatures and malformed image data", async () => {
    await expect(normalizeUploadedImage(Buffer.from("not an image"))).rejects.toThrow();
    await expect(normalizeUploadedImage(Buffer.from([0xff, 0xd8, 0xff, 0x00]))).rejects.toThrow();
  });

  it("rejects dimensions above the supported bound", async () => {
    const oversized = await sharp({
      create: { width: 10_001, height: 1, channels: 3, background: "white" },
    }).png().toBuffer();
    await expect(normalizeUploadedImage(oversized)).rejects.toThrow("unsupported-image");
  });

  it("re-encodes supported images as metadata-free webp", async () => {
    const original = await sharp({
      create: { width: 80, height: 60, channels: 3, background: "#c3a1ff" },
    }).jpeg().toBuffer();
    const normalized = await normalizeUploadedImage(original);
    const metadata = await sharp(normalized).metadata();
    expect(metadata.format).toBe("webp");
    expect(metadata.width).toBe(80);
    expect(metadata.height).toBe(60);
    expect(metadata.exif).toBeUndefined();
  });
});
