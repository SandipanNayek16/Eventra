"use client";

import Link, { type LinkProps } from "next/link";
import { type AnchorHTMLAttributes, type PointerEvent } from "react";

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
    const x = Math.max(-9, Math.min(9, event.clientX - bounds.left - bounds.width / 2));
    const y = Math.max(-6, Math.min(6, event.clientY - bounds.top - bounds.height / 2));
    target.style.translate = `${x * 0.08}px ${y * 0.1}px`;
  }

  function release(event: PointerEvent<HTMLAnchorElement>) {
    onPointerLeave?.(event);
    event.currentTarget.style.translate = "0 0";
  }

  return <Link {...props} href={href} data-magnetic onPointerMove={magnet} onPointerLeave={release} />;
}
