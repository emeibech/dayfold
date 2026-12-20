"use client";

import { motion, useScroll } from "motion/react";
import { useRef, type ReactNode } from "react";

export function Timeline({ children, height }: { children: ReactNode; height?: number }) {
  const container = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: container,
    offset: ["start center", "end center"],
  });

  return (
    <div ref={container} className="relative">
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-2 w-px -translate-x-1/2 bg-line">
        <motion.div
          className="h-full origin-top bg-timeline-fill motion-reduce:hidden"
          style={{ scaleY: scrollYProgress }}
        />
      </div>
      <ol className={height === undefined ? 'space-y-entry' : 'relative'} style={{ height }}>{children}</ol>
    </div>
  );
}

export function TimelineLabel({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-w-0 self-start pl-7 [grid-area:date] lg:sticky lg:top-[10svh] lg:pl-6">
      <span aria-hidden="true" className="absolute top-2 left-2 size-3 -translate-x-1/2 rounded-full bg-accent ring-4 ring-background" />
      {children}
    </div>
  );
}