import type { ReactNode } from "react";
import CreativeRouteTransition from "@/components/CreativeRouteTransition";

export default function Template({ children }: { children: ReactNode }) {
  return <CreativeRouteTransition>{children}</CreativeRouteTransition>;
}
