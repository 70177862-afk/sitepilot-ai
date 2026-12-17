"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[#315BDB] text-white hover:bg-[#244BC5] dark:bg-[#4C74F0] dark:hover:bg-[#3B63DF] border border-transparent shadow-xs",
  secondary:
    "bg-white text-[#172033] hover:bg-[#F4F7FC] hover:border-[#CBD5E1] border border-[#DFE6F2] dark:bg-[#10192E] dark:text-[#F4F7FC] dark:border-[#1E2D4D] dark:hover:bg-[#162447] shadow-xs",
  ghost:
    "bg-transparent text-[#475467] hover:bg-[#EEF2F8] hover:text-[#101828] dark:text-[#98A2B3] dark:hover:bg-[#162447] dark:hover:text-white border border-transparent",
  danger:
    "bg-rose-700 text-white hover:bg-rose-800 dark:bg-rose-600 dark:hover:bg-rose-500 border border-transparent shadow-xs",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-9.5 px-4 text-sm gap-2",
  lg: "h-11 px-5 text-sm gap-2",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className = "",
    variant = "primary",
    size = "md",
    loading = false,
    disabled,
    children,
    type = "button",
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={[
        "inline-flex items-center justify-center rounded-md font-medium transition-all duration-150",
        "active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315BDB] dark:focus-visible:outline-[#4C74F0]",
        "cursor-pointer",
        variantClasses[variant],
        sizeClasses[size],
        className,
      ].join(" ")}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});
