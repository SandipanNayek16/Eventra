"use client";

import Link, { type LinkProps } from "next/link";
import { type AnchorHTMLAttributes, type PointerEvent, type ReactNode } from "react";

type Props = LinkProps & AnchorHTMLAttributes<HTMLAnchorElement>;

export default function MagneticLink({ href, onPointerMove, onPointerLeave, ...props }: Props) {
  function magnet(event: PointerEvent<HTMLAnchorElement>) {
    onPointerMove?.(event);
    if (event.pointerType === "touch") return;
    const target = event.currentTarget;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      target.style.translate = "0 0";
      return;
    }
    const bounds = target.getBoundingClientRect();
    const x = Math.max(-11, Math.min(11, ((event.clientX - bounds.left) / bounds.width - 0.5) * 22));
    const y = Math.max(-7, Math.min(7, ((event.clientY - bounds.top) / bounds.height - 0.5) * 14));
    target.style.translate = `${x}px ${y}px`;
    const inner = target.querySelector<HTMLElement>("[data-magnetic-inner]");
    if (inner) inner.style.translate = `${x * 0.14}px ${y * 0.14}px`;
  }

  function release(event: PointerEvent<HTMLAnchorElement>) {
    onPointerLeave?.(event);
    event.currentTarget.style.translate = "0 0";
    const inner = event.currentTarget.querySelector<HTMLElement>("[data-magnetic-inner]");
    if (inner) inner.style.translate = "0 0";
  }

  const children = props.children as ReactNode;
  return (
    <Link {...props} href={href} data-magnetic onPointerMove={magnet} onPointerLeave={release}>
      <span className="magnetic-link-inner" data-magnetic-inner>{children}</span>
    </Link>
  );
}
