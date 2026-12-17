"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

export const EASE_PREMIUM = [0.22, 1, 0.36, 1] as const;

export function RevealSection({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0.92, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.32, delay, ease: EASE_PREMIUM }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function HeroStagger({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.04 } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function HeroItem({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0.9, y: 8 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE_PREMIUM } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      className={[
        "animate-pulse rounded-md bg-[#DFE6F2]/70 dark:bg-[#1E2D4D]/70",
        className,
      ].join(" ")}
      aria-hidden="true"
    />
  );
}
