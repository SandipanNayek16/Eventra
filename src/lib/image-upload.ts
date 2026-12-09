import sharp from "sharp";

const maxDecodedPixels = 40_000_000;

export async function normalizeUploadedImage(bytes: Uint8Array) {
  const options = {
    limitInputPixels: maxDecodedPixels,
    animated: false,
    failOn: "warning" as const,
  };
  const metadata = await sharp(bytes, options).metadata();
  if (
    !["jpeg", "png", "webp"].includes(metadata.format ?? "") ||
    !metadata.width || !metadata.height ||
    metadata.width > 10_000 || metadata.height > 10_000 ||
    metadata.width * metadata.height > maxDecodedPixels ||
    (metadata.pages ?? 1) > 1
  ) throw new Error("unsupported-image");
  return sharp(bytes, options)
    .rotate()
    .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toBuffer();
}
