// Scroll is already interpolated by Lenis. Geometry and the poster read the
// same absolute position, including keyboard scrolling and history restoration.
export function heroProgress() {
  return Math.min(
    1,
    Math.max(0, window.scrollY / Math.max(1, window.innerHeight * 0.95)),
  );
}

type Frame = (time: number, dt: number, progress: number) => void;
const listeners = new Set<Frame>();
let managed = false,
  frame = 0,
  previous = 0;

export function tickScene() {
  if (
    !listeners.size ||
    document.hidden ||
    document.documentElement.dataset.transitioning
  )
    return;
  const now = performance.now();
  const delta = previous ? Math.min(0.1, (now - previous) / 1000) : 1 / 60;
  previous = now;
  const progress = heroProgress();
  for (const listener of listeners) listener(now, delta, progress);
}

function nativeTick() {
  frame = 0;
  tickScene();
  schedule();
}

function schedule() {
  if (!managed && listeners.size && !frame)
    frame = requestAnimationFrame(nativeTick);
}

export function setExternalClock(enabled: boolean) {
  managed = enabled;
  if (enabled) {
    cancelAnimationFrame(frame);
    frame = 0;
  } else schedule();
}

export function subscribeFrame(listener: Frame) {
  listeners.add(listener);
  schedule();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      cancelAnimationFrame(frame);
      frame = previous = 0;
    }
  };
}

export function afterOpening(action: () => void, idle = false) {
  let frame = 0,
    job = 0,
    deadline = 0,
    started = false;
  function run() {
    if (started) return;
    started = true;
    clearTimeout(deadline);
    window.removeEventListener("eventra:opening-done", run);
    frame = requestAnimationFrame(() => {
      if (idle && typeof window.requestIdleCallback === "function")
        job = requestIdleCallback(action, { timeout: 190 });
      else action();
    });
  }
  if (document.documentElement.dataset.openingDone) run();
  else {
    window.addEventListener("eventra:opening-done", run);
    deadline = window.setTimeout(run, 1650);
  }
  return () => {
    clearTimeout(deadline);
    cancelAnimationFrame(frame);
    if (job) cancelIdleCallback(job);
    window.removeEventListener("eventra:opening-done", run);
  };
}
