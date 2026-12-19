export function uploadImageFile(file: File, onProgress: (percent: number) => void, signal?: AbortSignal): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 4 * 1024 * 1024)
    return Promise.reject(new Error("Choose a JPEG, PNG or WebP image up to 4 MB."));
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    const cleanup = () => signal?.removeEventListener("abort", abort);
    xhr.open("POST", "/api/uploads");
    xhr.timeout = 60000;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100));
    };
    xhr.onload = () => {
      cleanup();
      let result: { url?: unknown; error?: string } = {};
      try {
        const parsed: unknown = JSON.parse(xhr.responseText);
        if (parsed && typeof parsed === "object") result = parsed as typeof result;
      } catch { /* Report an invalid response below. */ }
      if (xhr.status >= 200 && xhr.status < 300 && typeof result.url === "string") resolve(result.url);
      else reject(new Error(result.error ?? "Image upload failed. Try again."));
    };
    xhr.onerror = xhr.ontimeout = () => { cleanup(); reject(new Error("Image upload could not reach storage. Try again.")); };
    xhr.onabort = () => { cleanup(); reject(new DOMException("Upload cancelled", "AbortError")); };
    if (signal?.aborted) { reject(new DOMException("Upload cancelled", "AbortError")); return; }
    signal?.addEventListener("abort", abort, { once: true });
    const body = new FormData();
    body.set("file", file);
    onProgress(0);
    xhr.send(body);
  });
}
