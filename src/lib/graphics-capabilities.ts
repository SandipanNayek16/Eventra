export type GraphicsCapability = "hardware" | "software" | "unavailable";

let cached: GraphicsCapability | undefined;

export function classifyRenderer(renderer: unknown): GraphicsCapability {
  return typeof renderer === "string" && /swiftshader|llvmpipe|software|softpipe|swrast|basic render/i.test(renderer)
    ? "software"
    : "hardware";
}

/** Probe once per document, releasing the temporary context immediately. */
export function graphicsCapability(): GraphicsCapability {
  if (cached) return cached;
  if (typeof document === "undefined") return "unavailable";
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { powerPreference: "low-power" });
    if (!gl) return (cached = "unavailable");
    try {
      const debug = gl.getExtension("WEBGL_debug_renderer_info");
      cached = classifyRenderer(debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : undefined);
    } finally {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    cached = "unavailable";
  }
  return cached;
}
