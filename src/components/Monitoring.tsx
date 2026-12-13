"use client";
import { useEffect } from "react";
import { useReportWebVitals } from "next/web-vitals";
import { report } from "@/lib/metrics";

const vital: Parameters<typeof useReportWebVitals>[0] = ({ name, value }) => {
  if (
    name === "LCP" ||
    name === "CLS" ||
    name === "INP" ||
    name === "FCP" ||
    name === "TTFB"
  )
    report(name, value);
};
export default function Monitoring() {
  useReportWebVitals(vital);
  useEffect(() => {
    const error = () => report("runtime");
    window.addEventListener("error", error);
    window.addEventListener("unhandledrejection", error);
    const observer =
      typeof PerformanceObserver !== "undefined"
        ? new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (
                entry.name.startsWith(location.origin + "/api/") &&
                !entry.name.startsWith(location.origin + "/api/metrics")
              ) {
                report("api", entry.duration);
                observer?.disconnect();
                break;
              }
            }
          })
        : null;
    observer?.observe({ type: "resource", buffered: true });
    return () => {
      window.removeEventListener("error", error);
      window.removeEventListener("unhandledrejection", error);
      observer?.disconnect();
    };
  }, []);
  return null;
}
