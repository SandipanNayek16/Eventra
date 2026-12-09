import { describe, expect, it, vi } from "vitest";
import { readBoundedResponse } from "./bounded-response";

describe("bounded response streaming", () => {
  it("accepts a body without a content-length header within the limit", async () => {
    const response = new Response(new Uint8Array([1, 2, 3]));
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    const noLength = new Response(response.body, { headers });
    await expect(readBoundedResponse(noLength, 3)).resolves.toEqual(
      new Uint8Array([1, 2, 3]),
    );
  });

  it("cancels a streamed body as soon as the actual size exceeds the limit", async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2]));
      },
      pull(controller) {
        controller.enqueue(new Uint8Array([3, 4]));
      },
      cancel() {
        cancelled = true;
      },
    });
    const headers = new Headers();
    headers.set("content-type", "image/webp");
    const response = new Response(body, { headers });
    await expect(readBoundedResponse(response, 3)).resolves.toBeNull();
    expect(cancelled).toBe(true);
  });

  it("rejects an oversized declared body before reading", async () => {
    const cancel = vi.fn();
    const response = new Response(
      new ReadableStream({ cancel }),
      { headers: { "content-length": "9" } },
    );
    await expect(readBoundedResponse(response, 8)).resolves.toBeNull();
    expect(cancel).toHaveBeenCalledOnce();
  });
});
