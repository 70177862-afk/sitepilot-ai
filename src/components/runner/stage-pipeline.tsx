"use client";

import { motion } from "motion/react";
import { Check, Loader2, X } from "lucide-react";
import { EASE_PREMIUM } from "@/components/layout/motion-primitives";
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
  const isActive = status === "RUNNING" || status === "QUEUED";

  const progressRatio = isCompleted
    ? 1
    : (activeIndex + (status === "RUNNING" ? 0.5 : 0)) / (STAGES.length - 1);
  const progressPct = Math.round(Math.min(100, Math.max(6, progressRatio * 100)));

  return (
    <div
      className="rounded-xl border border-[#DFE6F2] bg-white p-4.5 shadow-xs dark:border-[#1E2D4D] dark:bg-[#10192E]"
      aria-label="Execution stage pipeline"
    >
      <div className="mb-3 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-medium text-[#101828] dark:text-white">
          <span
            className={[
              "h-2 w-2 rounded-full",
              isActive
                ? "animate-pulse bg-[#315BDB] dark:bg-[#6D8FF5]"
                : isCompleted
                  ? "bg-emerald-600 dark:bg-emerald-400"
                  : isFailed
                    ? "bg-rose-600 dark:bg-rose-400"
                    : "bg-[#526078]",
            ].join(" ")}
            aria-hidden="true"
          />
          <span>
            {isActive
              ? `Executing: ${STAGES[activeIndex]?.label ?? currentStage}`
              : isCompleted
                ? "All execution stages completed"
                : isFailed
                  ? `Stopped at ${STAGES[activeIndex]?.label ?? currentStage}`
                  : "Execution cancelled"}
          </span>
        </div>
        <span className="font-mono text-[11px] font-semibold tabular-nums text-[#526078] dark:text-[#98A2B3]">
          {progressPct}%
        </span>
      </div>

      <div className="mb-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EEF2F8] dark:bg-[#090F1D]">
        <motion.div
          className={[
            "h-full rounded-full",
            isFailed
              ? "bg-rose-600"
              : isCancelled
                ? "bg-[#526078]"
                : isCompleted
                  ? "bg-emerald-600 dark:bg-emerald-500"
                  : "bg-[#315BDB] dark:bg-[#4C74F0]",
          ].join(" ")}
          initial={false}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.35, ease: EASE_PREMIUM }}
        />
      </div>

      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {STAGES.map((stage, index) => {
          const done = isCompleted || index < activeIndex;
          const current = !isCompleted && index === activeIndex;
          const failedHere = current && isFailed;
          const cancelledHere = current && isCancelled;

          return (
            <motion.li
              key={stage.key}
              layout
              transition={{ duration: 0.2, ease: EASE_PREMIUM }}
              className={[
                "flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs transition-colors",
                done
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200"
                  : failedHere
                    ? "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
                    : cancelledHere
                      ? "border-[#CBD5E1] bg-[#EEF2F8] text-[#475467] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#98A2B3]"
                      : current
                        ? "border-[#315BDB]/50 bg-[#EDF2FF] text-[#244BC5] ring-1 ring-[#315BDB]/20 dark:border-[#4C74F0]/60 dark:bg-[#162447] dark:text-white"
                        : "border-[#DFE6F2] bg-[#F4F7FC]/70 text-[#526078] dark:border-[#1E2D4D] dark:bg-[#090F1D]/60 dark:text-[#526078]",
              ].join(" ")}
            >
              <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                {done ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                ) : failedHere || cancelledHere ? (
                  <X className="h-3.5 w-3.5 text-rose-700 dark:text-rose-400" aria-hidden="true" />
                ) : current ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-[#315BDB] dark:text-[#6D8FF5]"
                    aria-hidden="true"
                  />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-current opacity-50" aria-hidden="true" />
                )}
              </span>
              <span className="font-medium leading-tight">{stage.label}</span>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
