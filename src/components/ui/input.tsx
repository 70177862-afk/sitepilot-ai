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
          className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
        >
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={Boolean(error)}
        className={[
          "flex h-9 w-full rounded-lg border bg-white px-3 text-sm text-zinc-950 transition-colors",
          "placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20",
          "dark:bg-zinc-950 dark:text-zinc-50 dark:placeholder:text-zinc-500",
          error
            ? "border-rose-500 focus:border-rose-500"
            : "border-zinc-200 focus:border-indigo-500 dark:border-zinc-800 dark:focus:border-indigo-400",
          className,
        ].join(" ")}
        {...props}
      />
      {error ? (
        <p className="text-xs text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{helperText}</p>
      ) : null}
    </div>
  );
});
