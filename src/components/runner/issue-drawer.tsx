"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { SerializedDetectedIssue } from "@/lib/run-serializer";

function severityTone(severity: string): "neutral" | "info" | "success" | "warning" | "danger" {
  switch (severity) {
    case "CRITICAL":
    case "HIGH":
      return "danger";
    case "MEDIUM":
      return "warning";
    default:
      return "info";
  }
}

export function IssueDetailDrawer({
  issue,
  onClose,
}: {
  issue: SerializedDetectedIssue | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!issue) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [issue, onClose]);

  return (
    <AnimatePresence>
      {issue && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`Issue details: ${issue.title}`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#111622]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="neutral">{issue.category}</Badge>
                  <Badge tone={severityTone(issue.severity)}>{issue.severity}</Badge>
                </div>
                <h2 className="text-base font-semibold text-slate-950 dark:text-slate-50">
                  {issue.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close issue details"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-sm">
              <section className="space-y-1.5">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Explanation
                </h3>
                <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                  {issue.explanation}
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Suggested Developer Fix
                </h3>
                <div className="rounded-md border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs leading-relaxed text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100">
                  {issue.suggestedFix}
                </div>
              </section>

              {issue.reproductionSteps.length > 0 && (
                <section className="space-y-1.5">
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Reproduction Steps
                  </h3>
                  <ol className="list-inside list-decimal space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {issue.reproductionSteps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                </section>
              )}

              <section className="space-y-1.5">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Captured Technical Evidence
                </h3>
                <div className="space-y-1 rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-[#0b0e14] dark:text-slate-300">
                  <div>Page URL: {issue.evidence.pageUrl}</div>
                  {issue.evidence.requestUrl && <div>Request URL: {issue.evidence.requestUrl}</div>}
                  {issue.evidence.httpStatus && (
                    <div>HTTP Status: {issue.evidence.httpStatus}</div>
                  )}
                  {issue.evidence.selector && <div>Selector: {issue.evidence.selector}</div>}
                  <div>Observed At: {issue.evidence.observedAt}</div>
                  {issue.evidence.consoleMessage && (
                    <div className="pt-1.5 break-all text-rose-700 dark:text-rose-400">
                      {issue.evidence.consoleMessage}
                    </div>
                  )}
                  {issue.evidence.stackTrace && (
                    <pre className="mt-1.5 max-h-40 overflow-auto whitespace-pre-wrap text-[10px] text-slate-600 dark:text-slate-400">
                      {issue.evidence.stackTrace}
                    </pre>
                  )}
                </div>
              </section>

              {issue.evidence.screenshotPath && (
                <section className="space-y-1.5">
                  <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Screenshot Evidence
                  </h3>
                  <div className="overflow-hidden rounded-md border border-slate-200 dark:border-slate-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/artifacts/${issue.evidence.screenshotPath}`}
                      alt={`Evidence screenshot for ${issue.title}`}
                      className="w-full bg-slate-100 object-contain dark:bg-[#0b0e14]"
                    />
                  </div>
                </section>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
