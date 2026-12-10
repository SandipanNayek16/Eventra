import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import MarketingCursor from "@/components/MarketingCursor";

export const metadata: Metadata = {
  title: "Eventra — Experiences Start Here",
  description: "Create, publish and manage memorable events with Eventra.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
      data-scroll-behavior="smooth"
    >
      <body className="min-h-full flex flex-col">
        <MarketingCursor />
        {children}
      </body>
    </html>
  );
}
