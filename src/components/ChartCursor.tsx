"use client";

import { motion, useSpring, useTransform } from "motion/react";
import { useEffect, useRef } from "react";

export function chartPointerX(svg: SVGSVGElement, clientX: number, clientY: number) {
  const transform = svg.getScreenCTM();
  if (!transform) return null;
  const point = svg.createSVGPoint();
  point.x = clientX;
  point.y = clientY;
  return point.matrixTransform(transform.inverse()).x;
}

export function useChartCursor(x: number, y: number, visible: boolean, reduced: boolean, width: number) {
  const cursorX = useSpring(x, { stiffness: 380, damping: 36, mass: .7 });
  const cursorY = useSpring(y, { stiffness: 380, damping: 36, mass: .7 });
  const wasVisible = useRef(false);
  useEffect(() => {
    if (reduced || !wasVisible.current) {
      cursorX.jump(x);
      cursorY.jump(y);
    } else {
      cursorX.set(x);
      cursorY.set(y);
    }
    wasVisible.current = visible;
  }, [x, y, visible, reduced, cursorX, cursorY]);
  const tooltipLeft = useTransform(cursorX, (position) => `${Math.min(85, Math.max(15, position / width * 100))}%`);
  return { cursorX, cursorY, tooltipLeft };
}

export function ChartCrosshair({ cursor, top, bottom }: {
  cursor: ReturnType<typeof useChartCursor>;
  top: number;
  bottom: number;
}) {
  return <g aria-hidden="true" pointerEvents="none">
    <motion.line x1={cursor.cursorX} x2={cursor.cursorX} y1={top} y2={bottom}
      stroke="var(--ws-accent)" strokeDasharray="3 3" />
    <motion.circle cx={cursor.cursorX} cy={cursor.cursorY} r="5" fill="var(--ws-accent)" />
  </g>;
}
