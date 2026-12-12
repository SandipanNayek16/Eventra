"use client";

import Link, { type LinkProps } from "next/link";
import { useRef, type ComponentProps } from "react";
import { useRouteNavigation } from "./CreativeRouteTransition";

export type { LinkProps };

export default function AppLink({
  onNavigate,
  ...props
}: ComponentProps<typeof Link>) {
  const ref = useRef<HTMLAnchorElement>(null);
  const navigate = useRouteNavigation();
  return (
    <Link
      {...props}
      ref={ref}
      onNavigate={(event) => {
        let prevented = false;
        onNavigate?.({
          preventDefault() {
            prevented = true;
            event.preventDefault();
          },
        });
        const link = ref.current;
        if (!link || prevented || props.transitionTypes) return;
        const target = new URL(link.href);
        if (
          target.origin !== location.origin ||
          target.pathname === location.pathname ||
          !/^\/(?!\/)/.test(target.pathname) ||
          matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          return;
        event.preventDefault();
        navigate(target.pathname + target.search + target.hash, {
          source: link,
          replace: props.replace,
          scroll: props.scroll,
        });
      }}
    />
  );
}
