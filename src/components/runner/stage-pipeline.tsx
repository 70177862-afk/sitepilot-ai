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
      className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111622]"
      aria-label="Execution stage pipeline"
    >
      <div className="mb-3 hidden h-1 w-full overflow-hidden rounded-full bg-slate-100 sm:block dark:bg-slate-800">
        <motion.div
          className={[
            "h-full rounded-full",
            isFailed
              ? "bg-rose-600"
              : isCancelled
                ? "bg-slate-400"
                : isCompleted
                  ? "bg-emerald-600"
                  : "bg-blue-700 dark:bg-blue-500",
          ].join(" ")}
          initial={false}
          animate={{ width: `${Math.min(100, Math.max(6, progressRatio * 100))}%` }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-6">
        {STAGES.map((stage, index) => {
          const done = isCompleted || index < activeIndex;
          const current = !isCompleted && index === activeIndex;
          const failedHere = current && isFailed;
          const cancelledHere = current && isCancelled;

          return (
            <li
              key={stage.key}
              className={[
                "flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs transition-colors",
                done
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
                  : failedHere
                    ? "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
                    : cancelledHere
                      ? "border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300"
                      : current
                        ? "border-blue-200 bg-blue-50/80 text-blue-950 dark:border-blue-900/70 dark:bg-blue-950/40 dark:text-blue-100"
                        : "border-slate-200/70 bg-slate-50/50 text-slate-400 dark:border-slate-800/60 dark:bg-[#0b0e14]/40 dark:text-slate-500",
              ].join(" ")}
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                {done ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                ) : failedHere || cancelledHere ? (
                  <X className="h-3.5 w-3.5 text-rose-700 dark:text-rose-400" aria-hidden="true" />
                ) : current ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-blue-700 dark:text-blue-400"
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
