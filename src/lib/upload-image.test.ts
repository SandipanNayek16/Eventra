import { afterEach, describe, expect, it, vi } from "vitest";
import { uploadImageFile } from "./upload-image";

class FakeRequest {
  static latest: FakeRequest;
  upload = { onprogress: undefined as unknown as (event: { lengthComputable: boolean; loaded: number; total: number }) => void };
  onload = () => {};
  onerror = () => {};
  ontimeout = () => {};
  onabort = () => {};
  status = 201;
  responseText = '{"url":"/uploads/example.webp"}';
  timeout = 0;
  open = vi.fn();
  send = vi.fn();
  abort = () => this.onabort();
  constructor() { FakeRequest.latest = this; }
}

afterEach(() => vi.unstubAllGlobals());

describe("image uploads", () => {
  const file = () => new File(["image"], "image.webp", { type: "image/webp" });
  it("reports transport progress and resolves only after storage confirms", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest);
    const progress = vi.fn();
    const pending = uploadImageFile(file(), progress);
    FakeRequest.latest.upload.onprogress({ lengthComputable: true, loaded: 5, total: 10 });
    expect(progress).toHaveBeenLastCalledWith(50);
    FakeRequest.latest.onload();
    await expect(pending).resolves.toBe("/uploads/example.webp");
  });
  it("rejects cancellation and invalid files", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest);
    const controller = new AbortController();
    const pending = uploadImageFile(file(), vi.fn(), controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    await expect(uploadImageFile(new File(["x"], "x.txt", { type: "text/plain" }), vi.fn())).rejects.toThrow("Choose a JPEG");
  });
  it("rejects unsuccessful or malformed responses", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest);
    const pending = uploadImageFile(file(), vi.fn());
    FakeRequest.latest.status = 500;
    FakeRequest.latest.responseText = "null";
    FakeRequest.latest.onload();
    await expect(pending).rejects.toThrow("Image upload failed");
  });
});
