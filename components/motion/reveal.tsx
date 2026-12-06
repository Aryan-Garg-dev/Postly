"use client";

import { motion, useReducedMotion, type HTMLMotionProps } from "motion/react";

type RevealProps = HTMLMotionProps<"div"> & { delay?: number; y?: number; once?: boolean; inView?: boolean };

/** Fade + rise on mount (or when scrolled into view). Disabled for reduced motion. */
export function Reveal({ delay = 0, y = 14, inView = false, once = true, children, ...rest }: RevealProps) {
  const reduce = useReducedMotion();
  const hidden = { opacity: 0, y: reduce ? 0 : y };
  const shown = { opacity: 1, y: 0, transition: { duration: reduce ? 0 : 0.45, delay, ease: [0.22, 1, 0.36, 1] as const } };
  return inView ? (
    <motion.div initial={hidden} whileInView={shown} viewport={{ once, margin: "-60px" }} {...rest}>
      {children}
    </motion.div>
  ) : (
    <motion.div initial={hidden} animate={shown} {...rest}>
      {children}
    </motion.div>
  );
}

/** Staggers its direct <StaggerItem> children. */
export function Stagger({ children, className, gap = 0.06 }: { children: React.ReactNode; className?: string; gap?: number }) {
  return (
    <motion.div className={className} initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: gap } } }}>
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: reduce ? 0 : 18 },
        show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } },
      }}
    >
      {children}
    </motion.div>
  );
}
