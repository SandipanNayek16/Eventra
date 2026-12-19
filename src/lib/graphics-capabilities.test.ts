import { afterEach, expect, it, vi } from "vitest";
import { classifyRenderer } from "./graphics-capabilities";

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

it("recognizes software renderers without rejecting unknown hardware", () => {
  expect(classifyRenderer("ANGLE SwiftShader")).toBe("software");
  expect(classifyRenderer("llvmpipe (LLVM)")).toBe("software");
  expect(classifyRenderer("Apple GPU")).toBe("hardware");
  expect(classifyRenderer(undefined)).toBe("hardware");
});

it("caches failed probes", async () => {
  const getContext = vi.fn(() => null);
  vi.stubGlobal("document", { createElement: () => ({ getContext }) });
  const { graphicsCapability } = await import("./graphics-capabilities");
  expect(graphicsCapability()).toBe("unavailable");
  expect(graphicsCapability()).toBe("unavailable");
  expect(getContext).toHaveBeenCalledTimes(1);
});

it("releases the probe context", async () => {
  const loseContext = vi.fn();
  const gl = { getExtension: (name: string) => name === "WEBGL_lose_context" ? { loseContext } : { UNMASKED_RENDERER_WEBGL: 1 }, getParameter: () => "GPU" };
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => gl }) });
  const { graphicsCapability } = await import("./graphics-capabilities");
  expect(graphicsCapability()).toBe("hardware");
  expect(loseContext).toHaveBeenCalledTimes(1);
});
