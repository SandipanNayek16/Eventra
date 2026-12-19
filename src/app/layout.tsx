import Monitoring from "@/components/Monitoring";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import CreativeRouteTransition from "@/components/CreativeRouteTransition";
import SurfaceLight from "@/components/SurfaceLight";
import "./selective-motion.css";
import "./selective-motion-v3.css";
import "./product-feedback.css";

export const metadata: Metadata = {
  title: "Eventra — Experiences Start Here",
  description: "Create, publish and manage memorable events with Eventra.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <Monitoring />
        <SurfaceLight />
        <CreativeRouteTransition>{children}</CreativeRouteTransition>
      </body>
    </html>
  );
}
