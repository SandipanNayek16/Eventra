"use client";

import Link, { type LinkProps } from "next/link";
import { useEffect, useRef, type AnchorHTMLAttributes, type PointerEvent } from "react";

type Props = LinkProps & AnchorHTMLAttributes<HTMLAnchorElement>;
type QuickTo = (value: number) => void;
type MagneticController = {
  outerX: QuickTo;
  outerY: QuickTo;
  innerX: QuickTo;
  innerY: QuickTo;
  destroy: () => void;
};

let gsapPromise: Promise<typeof import("gsap").gsap> | undefined;

function loadGsap() {
  gsapPromise ??= import("gsap").then(({ default: gsap }) => gsap);
  return gsapPromise;
}

export default function MagneticLink({ href, onPointerMove, onPointerLeave, children, ...props }: Props) {
  const controllerRef = useRef<MagneticController | null>(null);
  const activeLinkRef = useRef<HTMLAnchorElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const generationRef = useRef(0);

  useEffect(() => () => {
    generationRef.current += 1;
    controllerRef.current?.destroy();
    controllerRef.current = null;
  }, []);

  function applyPointer(link: HTMLAnchorElement) {
    const controller = controllerRef.current;
    if (!controller || activeLinkRef.current !== link) return;
    const bounds = link.getBoundingClientRect();
    const x = Math.max(-10, Math.min(10, ((pointerRef.current.x - bounds.left) / bounds.width - 0.5) * 20));
    const y = Math.max(-7, Math.min(7, ((pointerRef.current.y - bounds.top) / bounds.height - 0.5) * 14));
    controller.outerX(x);
    controller.outerY(y);
    controller.innerX(x * 0.14);
    controller.innerY(y * 0.14);
  }

  function magnet(event: PointerEvent<HTMLAnchorElement>) {
    onPointerMove?.(event);
    if (event.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const link = event.currentTarget;
    activeLinkRef.current = link;
    pointerRef.current = { x: event.clientX, y: event.clientY };
    if (controllerRef.current) {
      applyPointer(link);
      return;
    }

    const generation = ++generationRef.current;
    void loadGsap().then((gsap) => {
      if (generation !== generationRef.current || activeLinkRef.current !== link || !link.isConnected) return;
      const inner = link.querySelector<HTMLElement>("[data-magnetic-inner]");
      const variables = (target: HTMLElement) => ({
        x: gsap.quickTo(target, "--magnetic-x", { duration: 0.52, ease: "elastic.out(1, 0.46)" }),
        y: gsap.quickTo(target, "--magnetic-y", { duration: 0.52, ease: "elastic.out(1, 0.46)" }),
      });
      const outer = variables(link);
      const innerQuick = inner ? variables(inner) : null;
      const targets = [link, inner].filter((target): target is HTMLElement => target instanceof HTMLElement);
      controllerRef.current = {
        outerX: outer.x,
        outerY: outer.y,
        innerX: innerQuick?.x ?? (() => undefined),
        innerY: innerQuick?.y ?? (() => undefined),
        destroy: () => targets.forEach((target) => gsap.killTweensOf(target)),
      };
      applyPointer(link);
    }).catch(() => undefined);
  }

  function release(event: PointerEvent<HTMLAnchorElement>) {
    onPointerLeave?.(event);
    activeLinkRef.current = null;
    controllerRef.current?.outerX(0);
    controllerRef.current?.outerY(0);
    controllerRef.current?.innerX(0);
    controllerRef.current?.innerY(0);
  }

  return (
    <Link
      {...props}
      href={href}
      data-magnetic
      onPointerMove={magnet}
      onPointerLeave={release}
    >
      <span className="magnetic-link-inner" data-magnetic-inner>{children}</span>
    </Link>
  );
}
