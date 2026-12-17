"use client";

import { useId } from "react";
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
  const gradId = useId();
  const iconSize = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-9 w-9" : "h-8 w-8";
  const textSize = size === "sm" ? "text-sm" : size === "lg" ? "text-base" : "text-[15px]";

  const bgClass =
    tone === "dark"
      ? "fill-[#172554]"
      : tone === "light"
        ? "fill-[#101828]"
        : "fill-[#101828] dark:fill-[#172554]";
  const wordmarkClass =
    tone === "dark"
      ? "text-white"
      : tone === "light"
        ? "text-[#101828]"
        : "text-[#101828] dark:text-white";
  const aiClass =
    tone === "dark"
      ? "text-[#22D3EE]"
      : tone === "light"
        ? "text-[#0891B2]"
        : "text-[#0891B2] dark:text-[#22D3EE]";

  const Wrapper = animated ? motion.span : "span";
  const wrapperProps = animated
    ? {
        initial: { opacity: 0.92, scale: 0.96 },
        animate: { opacity: 1, scale: 1 },
        transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] as const },
      }
    : {};

  return (
    <Wrapper className="group inline-flex items-center gap-2.5 select-none" {...wrapperProps}>
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className={`${iconSize} shrink-0 transition-transform duration-200 group-hover:scale-[1.04]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="9" y1="9" x2="24" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#315BDB" />
            <stop offset="100%" stopColor="#0891B2" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="8" className={bgClass} />
        <rect x="1" y="1" width="30" height="30" rx="7" stroke="#2D426E" strokeWidth="1" />
        {/* Calibrated viewport reticle corners */}
        <path
          d="M7.5 11.5V8.5C7.5 7.94772 7.94772 7.5 8.5 7.5H11.5"
          stroke="#64748B"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M20.5 7.5H23.5C24.0523 7.5 24.5 7.94772 24.5 8.5V11.5"
          stroke="#0891B2"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M24.5 20.5V23.5C24.5 24.0523 24.0523 24.5 23.5 24.5H20.5"
          stroke="#64748B"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M11.5 24.5H8.5C7.94772 24.5 7.5 24.0523 7.5 23.5V20.5"
          stroke="#64748B"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Dual-tone precision pilot chevron */}
        <path
          d="M10.5 20.8L15.4 10.2L22.6 14.1L16.3 16.5L14.2 22.8L10.5 20.8Z"
          fill={`url(#${gradId})`}
        />
        <circle cx="23.5" cy="8.5" r="1.35" fill="#22D3EE" />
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
