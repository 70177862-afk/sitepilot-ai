"use client";

import { motion } from "motion/react";
import { Check, Loader2, X } from "lucide-react";
import type { RunStage, RunStatus } from "@/types/testing";

const STAGES: Array<{ key: RunStage; label: string }> = [
  { key: "INIT", label: "Initialize" },
  { key: "INSPECT", label: "Inspect DOM" },
  { key: "PLAN", label: "AI Plan" },
  { key: "EXECUTE", label: "Run Browser" },
  { key: "ANALYZE", label: "AI Analysis" },
  { key: "REPORT", label: "Report" },
];

export function StagePipeline({
  currentStage,
  status,
}: {
  currentStage: RunStage;
  status: RunStatus;
}) {
  const activeIndex = Math.max(
    0,
    STAGES.findIndex((stage) => stage.key === currentStage)
  );
  const isCompleted = status === "COMPLETED";
  const isFailed = status === "FAILED";
  const isCancelled = status === "CANCELLED";
  const progressRatio = isCompleted
    ? 1
    : (activeIndex + (status === "RUNNING" ? 0.5 : 0)) / (STAGES.length - 1);

  return (
    <div
      className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/40"
      aria-label="Execution stage pipeline"
    >
      <div className="mb-3 hidden h-1 w-full overflow-hidden rounded-full bg-zinc-100 sm:block dark:bg-zinc-800">
        <motion.div
          className={[
            "h-full rounded-full",
            isFailed
              ? "bg-rose-500"
              : isCancelled
                ? "bg-zinc-400"
                : isCompleted
                  ? "bg-emerald-500"
                  : "bg-indigo-600",
          ].join(" ")}
          initial={false}
          animate={{ width: `${Math.min(100, Math.max(6, progressRatio * 100))}%` }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <ol className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
        {STAGES.map((stage, index) => {
          const done = isCompleted || index < activeIndex;
          const current = !isCompleted && index === activeIndex;
          const failedHere = current && isFailed;
          const cancelledHere = current && isCancelled;

          return (
            <li
              key={stage.key}
              className={[
                "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors",
                done
                  ? "border-emerald-200/80 bg-emerald-50/50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200"
                  : failedHere
                    ? "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
                    : cancelledHere
                      ? "border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300"
                      : current
                        ? "border-indigo-200 bg-indigo-50/70 text-indigo-950 dark:border-indigo-900/70 dark:bg-indigo-950/40 dark:text-indigo-100"
                        : "border-zinc-200/70 bg-zinc-50/40 text-zinc-400 dark:border-zinc-800/60 dark:bg-zinc-950/30 dark:text-zinc-500",
              ].join(" ")}
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                {done ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : failedHere || cancelledHere ? (
                  <X className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                ) : current ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-indigo-600 dark:text-indigo-400"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60" aria-hidden="true" />
                )}
              </span>
              <span className="truncate font-medium">{stage.label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
