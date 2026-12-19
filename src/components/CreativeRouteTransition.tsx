"use client";
import { report as recordMetric } from "@/lib/metrics";
import { pageAllowsMotion } from "@/lib/creative-motion";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import "./route-motion.css";

type Options = {
  source?: HTMLElement;
  replace?: boolean;
  scroll?: boolean;
  refresh?: boolean;
};
type Navigate = (url: string, options?: Options) => void;
const Navigation = createContext<Navigate | null>(null);

export function useRouteNavigation() {
  const navigate = useContext(Navigation);
  if (!navigate) throw new Error("Missing route coordinator");
  return navigate;
}

function styleFor(path: string) {
  if (/^\/templates\/(editorial|poster|minimal|obsidian|pulse)$/.test(path)) return "template";
  if (/^\/(login|signup)$/.test(path)) return "liquid";
  if (path.startsWith("/event/")) return "pixel";
  if (path.startsWith("/confirmation/")) return "event";
  if (path === "/events/new" || path.endsWith("/preview")) return "dashboard";
  if (/\/(analytics|participants)$/.test(path)) return "editorial";
  if (
    /^\/(dashboard|organization|events|calendar|analytics|attendees|templates|appearance|help)(\/|$)/.test(
      path,
    )
  )
    return "dashboard";
  return "panels";
}

function createSurface(
  host: HTMLElement,
  kind: ReturnType<typeof styleFor>,
  source?: HTMLElement,
) {
  if (kind === "template") {
    const artwork = source?.closest(".ws-template")?.querySelector<HTMLElement>("[data-template-art]");
    const image = artwork?.querySelector("img");
    const bounds = artwork?.getBoundingClientRect();
    if (artwork && image && bounds?.width && bounds.height) {
      const id = artwork.dataset.templateArt;
      const layer = document.createElement("div");
      layer.className = "route-template-art";
      Object.assign(layer.style, {
        left: `${bounds.left}px`, top: `${bounds.top}px`,
        width: `${bounds.width}px`, height: `${bounds.height}px`,
        backgroundImage: `url("${image.currentSrc.replace(/["\\]/g, "")}")`,
      });
      host.dataset.style = "template";
      host.classList.add("is-live");
      host.replaceChildren(layer);
      return (out: boolean) => {
        if (out) return Promise.resolve();
        const destination = Array.from(document.querySelectorAll<HTMLElement>("[data-template-preview-art]"))
          .find((element) => element.dataset.templatePreviewArt === id)?.getBoundingClientRect();
        if (!destination?.width || !destination.height) return Promise.resolve();
        const transform = `translate(${destination.left - bounds.left}px, ${destination.top - bounds.top}px) scale(${destination.width / bounds.width}, ${destination.height / bounds.height})`;
        return layer.animate([
          { transform: "none", opacity: 1 },
          { transform, opacity: 1, offset: .8 },
          { transform, opacity: 0 },
        ], { duration: 260, easing: "cubic-bezier(.2,.7,.2,1)", fill: "both" }).finished;
      };
    }
    kind = "dashboard";
  }
  const card =
    kind === "pixel"
      ? (source?.querySelector("[data-card-art], img") ??
        source?.closest(".ws-event-card")?.querySelector("[data-card-art]"))
      : null;
  if (card) kind = "event";
  const layer = document.createElement("div");
  layer.className = "route-layer route-" + kind;
  const parts = kind === "panels" ? 5 : kind === "pixel" ? 48 : 1;
  const origin = source?.getBoundingClientRect();
  const point = origin
    ? origin.left +
      origin.width / 2 +
      "px " +
      (origin.top + origin.height / 2) +
      "px"
    : "50% 50%";
  const image =
    kind === "event"
      ? (card ?? document.querySelector("[data-event-transition-image]"))
      : kind === "liquid"
        ? (document.querySelector(".auth-visual img,.hero-image img") ??
          document.querySelector(".auth-visual"))
        : null;
  const rect = image?.getBoundingClientRect();
  if (image && rect) {
    layer.style.backgroundImage =
      image instanceof HTMLImageElement
        ? 'url("' + image.currentSrc.replace(/["\\]/g, "") + '")'
        : getComputedStyle(image).backgroundImage;
  }
  for (let i = 0; i < parts; i++) layer.append(document.createElement("span"));
  host.dataset.style = kind;
  host.classList.add("is-live");
  host.replaceChildren(layer);
  const fast = kind === "dashboard" || kind === "editorial";
  function play(out: boolean) {
    const destination =
      !out && (card || kind === "liquid")
        ? document
            .querySelector(
              card ? "[data-event-transition-image]" : ".auth-visual",
            )
            ?.getBoundingClientRect()
        : null;
    const toBounds = destination?.width
      ? `translate3d(${destination.left}px,${destination.top}px,0) scale(${destination.width / innerWidth},${destination.height / innerHeight})`
      : undefined;
    const items = parts === 1 ? [layer] : Array.from(layer.children);
    const fromImage =
      (kind === "event" || kind === "liquid") && rect && rect.width > 0;
    const imageTransform = fromImage
      ? `translate3d(${rect.left}px,${Math.max(-rect.height * 0.7, rect.top)}px,0) scale(${rect.width / innerWidth},${rect.height / innerHeight})`
      : "scale(.84)";
    return Promise.all(
      items.map((item, i) => {
        const frames: Keyframe[] = {
          liquid: [
            {
              transform: out ? imageTransform : (toBounds ?? "scale(1.09)"),
              opacity: 0,
              clipPath: out
                ? "ellipse(80% 0% at 50% 100%)"
                : "ellipse(80% 0% at 50% 0%)",
              filter: "saturate(.55)",
            },
            {
              offset: .55,
              clipPath: "ellipse(105% 75% at 50% 45%)",
              transform: "scale(1.025)",
              opacity: .92,
              filter: "saturate(.85)",
            },
            {
              clipPath: "ellipse(120% 130% at 50% 50%)",
              filter: "saturate(1)",
              transform: "none",
              opacity: 1,
            },
          ],
          panels: [
            { transform: out ? "translateY(101%)" : "translateY(-101%)", clipPath: "polygon(0 0, 100% 8%, 100% 100%, 0 92%)" },
            { transform: "none", clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)" },
          ],
          pixel: [
            { opacity: 0, clipPath: "inset(45% 45% 45% 45%)" },
            { opacity: 1, clipPath: "inset(0)" },
          ],
          portal: [
            { clipPath: "circle(0 at " + point + ")" },
            { clipPath: "circle(150vmax at " + point + ")" },
          ],
          event: [
            {
              transform: out
                ? imageTransform
                : (toBounds ?? "translate(44vw,28vh) scale(.15)"),
              opacity: out && card ? 1 : 0,
              borderRadius: card ? "6px" : "46px",
              clipPath: card ? "inset(0 round 6px)" : "inset(0 round 46px)",
            },
            { transform: "none", opacity: 1, borderRadius: "0px", clipPath: "inset(0 round 0px)" },
          ],
          editorial: [
            { clipPath: out ? "inset(0 100% 0 0)" : "inset(0 0 0 100%)" },
            { clipPath: "inset(0 0 0 0)" },
          ],
          dashboard: [
            {
              opacity: 0,
              transform: out ? "translateX(18px)" : "translateX(-18px)",
            },
            { opacity: 1, transform: "none" },
          ],
        }[kind as Exclude<ReturnType<typeof styleFor>, "template">];
        const delay =
          parts === 1 ? 0 : kind === "panels" ? i * 16 : ((i * 13) % 47) * 2;
        const animation = item.animate(out ? frames : frames.reverse(), {
          duration: fast ? (out ? 80 : 130) : out ? 175 : 265,
          delay,
          fill: "both",
          easing: "cubic-bezier(.4,0,.2,1)",
        });
        return animation.finished;
      }),
    );
  }
  return play;
}

type Run = {
  play: ReturnType<typeof createSurface>;
  commit: () => void;
  committed: boolean;
  refresh: boolean;
  timer: number;
};

export default function CreativeRouteTransition({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const host = useRef<HTMLDivElement>(null);
  const current = useRef<Run | null>(null);
  const clear = useCallback(() => {
    const node = host.current;
    if (current.current) clearTimeout(current.current.timer);
    current.current = null;
    delete document.documentElement.dataset.transitioning;
    if (!node) return;
    node.getAnimations?.({ subtree: true }).forEach((a) => a.cancel());
    node.replaceChildren();
    node.classList.remove("is-live");
    node.dataset.phase = "idle";
    delete node.dataset.style;
    node.style.removeProperty("--route-workspace-bg");
  }, []);
  const navigate = useCallback<Navigate>(
    (url, options = {}) => {
      const target = new URL(url, location.href);
      if (
        target.origin !== location.origin ||
        !/^\/(?!\/)/.test(target.pathname)
      )
        return;
      const commit = () => {
        const method = options.replace ? router.replace : router.push;
        method(target.pathname + target.search + target.hash, {
          scroll: options.scroll,
        });
      };
      clear();
      const node = host.current;
      if (
        !node ||
        !pageAllowsMotion() ||
        document.querySelector(".ws-shell")?.getAttribute("data-motion") === "reduced" ||
        (styleFor(target.pathname) === "template" && document.querySelector(".ws-shell")?.getAttribute("data-motion") === "subtle") ||
        !Element.prototype.animate ||
        target.pathname === location.pathname ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        commit();
        if (options.refresh) router.refresh();
        return;
      }
      node.dataset.phase = "preparing";
      const workspace = document.querySelector(".ws-shell");
      if (workspace) {
        node.style.setProperty("--route-workspace-bg", getComputedStyle(workspace).getPropertyValue("--ws-bg").trim());
      }
      document.documentElement.dataset.transitioning = "true";
      try {
        const play = createSurface(
          node,
          styleFor(target.pathname),
          options.source,
        );
        const run: Run = {
          play,
          commit,
          committed: false,
          refresh: !!options.refresh,
          timer: 0,
        };
        current.current = run;
        const proceed = () => {
          if (current.current !== run || run.committed) return;
          run.committed = true;
          clearTimeout(run.timer);
          node.dataset.phase = "navigating";
          run.timer = window.setTimeout(() => {
            recordMetric("transition");
            clear();
          }, 2500);
          run.commit();
        };
        node.dataset.phase = "exiting";
        run.timer = window.setTimeout(proceed, 400);
        void play(true).then(proceed, proceed);
      } catch {
        clear();
        commit();
      }
    },
    [clear, router],
  );
  useLayoutEffect(() => {
    const run = current.current;
    const node = host.current;
    if (!node || !run) return;
    if (!run.committed) {
      clear();
      return;
    }
    node.dataset.phase = "ready";
    const finish = () => {
      if (current.current === run) clear();
    };
    if (run.refresh) {
      run.refresh = false;
      router.refresh();
    }
    const frame = requestAnimationFrame(() => {
      if (current.current !== run) return;
      node.dataset.phase = "entering";
      try {
        void run.play(false).then(finish, finish);
      } catch {
        finish();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, clear, router]);
  useLayoutEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const skip = () => {
      const run = current.current;
      clear();
      if (run && !run.committed) run.commit();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
    };
    window.addEventListener("popstate", clear);
    window.addEventListener("pagehide", clear);
    window.addEventListener("keydown", key);
    motion.addEventListener("change", skip);
    return () => {
      window.removeEventListener("popstate", clear);
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("keydown", key);
      motion.removeEventListener("change", skip);
      clear();
    };
  }, [clear]);
  return (
    <Navigation.Provider value={navigate}>
      {children}
      <div ref={host} className="route-curtain" aria-hidden="true" />
    </Navigation.Provider>
  );
}
