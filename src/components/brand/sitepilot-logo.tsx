export function SitePilotLogo({
  compact = false,
  size = "md",
}: {
  compact?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const iconSize = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-9 w-9" : "h-8 w-8";
  const textSize = size === "sm" ? "text-sm" : size === "lg" ? "text-base" : "text-[15px]";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="7" className="fill-slate-950 dark:fill-slate-100" />
        <rect
          x="4.75"
          y="5.75"
          width="22.5"
          height="20.5"
          rx="3.25"
          className="stroke-slate-700 dark:stroke-slate-300"
          strokeWidth="1.5"
        />
        <line
          x1="5.5"
          y1="10.5"
          x2="26.5"
          y2="10.5"
          className="stroke-slate-700 dark:stroke-slate-300"
          strokeWidth="1.25"
        />
        <circle cx="8" cy="8.1" r="1" className="fill-slate-500 dark:fill-slate-400" />
        <circle cx="11" cy="8.1" r="1" className="fill-slate-500 dark:fill-slate-400" />
        <path
          d="M11 21.5L15.4 13.8L21.5 16.5L16.3 18.2L14.3 22.8L11 21.5Z"
          className="fill-blue-500 dark:fill-blue-600"
        />
      </svg>
      {!compact && (
        <span className={`inline-flex items-baseline gap-1 font-semibold tracking-tight ${textSize}`}>
          <span className="text-slate-950 dark:text-slate-50">SitePilot</span>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            AI
          </span>
        </span>
      )}
    </span>
  );
}
