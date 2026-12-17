"use client";

import { motion } from "motion/react";

export function SitePilotLogo({
  compact = false,
  size = "md",
  tone = "auto",
  animated = false,
}: {
  compact?: boolean;
  size?: "sm" | "md" | "lg";
  tone?: "auto" | "light" | "dark";
  animated?: boolean;
}) {
  const iconSize = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-9 w-9" : "h-8 w-8";
  const textSize = size === "sm" ? "text-sm" : size === "lg" ? "text-base" : "text-[15px]";

  const bgClass =
    tone === "dark"
      ? "fill-[#101828]"
      : tone === "light"
        ? "fill-white"
        : "fill-[#101828] dark:fill-white";
  const bracketClass =
    tone === "dark"
      ? "stroke-[#475467]"
      : tone === "light"
        ? "stroke-[#98A2B3]"
        : "stroke-[#667085] dark:stroke-[#98A2B3]";
  const wordmarkClass =
    tone === "dark"
      ? "text-white"
      : tone === "light"
        ? "text-[#101828]"
        : "text-[#101828] dark:text-white";
  const aiClass =
    tone === "dark"
      ? "text-[#6D8FF5]"
      : tone === "light"
        ? "text-[#315BDB]"
        : "text-[#315BDB] dark:text-[#6D8FF5]";

  const Wrapper = animated ? motion.span : "span";
  const wrapperProps = animated
    ? {
        initial: { opacity: 0, scale: 0.94 },
        animate: { opacity: 1, scale: 1 },
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
      }
    : {};

  return (
    <Wrapper className="group inline-flex items-center gap-2.5 select-none" {...wrapperProps}>
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className={`${iconSize} shrink-0 transition-transform duration-200 group-hover:scale-[1.03]`}
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="8" className={bgClass} />
        {/* Calibrated viewport reticle corners */}
        <path
          d="M7.5 11.5V8.5C7.5 7.94772 7.94772 7.5 8.5 7.5H11.5"
          className={bracketClass}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M20.5 7.5H23.5C24.0523 7.5 24.5 7.94772 24.5 8.5V11.5"
          className={bracketClass}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M24.5 20.5V23.5C24.5 24.0523 24.0523 24.5 23.5 24.5H20.5"
          className={bracketClass}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M11.5 24.5H8.5C7.94772 24.5 7.5 24.0523 7.5 23.5V20.5"
          className={bracketClass}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Dual-facet precision pilot chevron */}
        <path d="M10.5 20.5L15.2 10.5L22.5 14.2L16.2 16.4L14.2 22.5L10.5 20.5Z" fill="#315BDB" />
        <path d="M15.2 10.5L22.5 14.2L16.2 16.4L15.2 10.5Z" fill="#6D8FF5" />
      </svg>

      {!compact && (
        <span className={`inline-flex items-baseline gap-1 font-semibold tracking-tight ${textSize}`}>
          <span className={wordmarkClass}>SitePilot</span>
          <span className={`font-mono text-[11px] font-semibold uppercase tracking-wider ${aiClass}`}>
            AI
          </span>
        </span>
      )}
    </Wrapper>
  );
}
