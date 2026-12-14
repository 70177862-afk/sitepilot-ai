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
          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        className={[
          "flex h-9.5 w-full rounded-md border bg-white px-3 text-sm text-slate-950 transition-colors",
          "placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20",
          "dark:bg-[#0b0e14] dark:text-slate-50 dark:placeholder:text-slate-500 dark:focus:ring-blue-500/25",
          error
            ? "border-rose-600 focus:border-rose-600"
            : "border-slate-200 focus:border-blue-700 dark:border-slate-800 dark:focus:border-blue-500",
          className,
        ].join(" ")}
        {...props}
      />
      {error ? (
        <p className="text-xs text-rose-700 dark:text-rose-400" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">{helperText}</p>
      ) : null}
    </div>
  );
});
