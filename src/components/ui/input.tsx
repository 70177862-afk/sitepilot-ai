"use client";

import { forwardRef, type InputHTMLAttributes } from "react";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { id, label, error, helperText, className = "", ...props },
  ref
) {
  const inputId = id ?? props.name;

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-medium text-[#172033] dark:text-[#CBD5E1]"
        >
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        className={[
          "flex h-10 w-full rounded-md border bg-white px-3 text-sm text-[#172033] transition-colors",
          "placeholder:text-[#526078] focus:outline-none focus:ring-2 focus:ring-[#315BDB]/20",
          "dark:bg-[#090F1D] dark:text-[#F4F7FC] dark:placeholder:text-[#526078] dark:focus:ring-[#4C74F0]/25",
          error
            ? "border-rose-600 focus:border-rose-600"
            : "border-[#DFE6F2] focus:border-[#315BDB] dark:border-[#1E2D4D] dark:focus:border-[#4C74F0]",
          className,
        ].join(" ")}
        {...props}
      />
      {error ? (
        <p className="text-xs text-rose-700 dark:text-rose-400" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-xs text-[#526078] dark:text-[#98A2B3]">{helperText}</p>
      ) : null}
    </div>
  );
});
