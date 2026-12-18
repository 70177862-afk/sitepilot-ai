"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { BarChart3, Globe } from "lucide-react";
import { EASE_PREMIUM } from "@/components/layout/motion-primitives";
import type { DashboardAnalytics, DailyTrendPoint } from "@/lib/analytics";

const SEVERITY_COLORS: Record<"CRITICAL" | "HIGH" | "MEDIUM" | "LOW", string> = {
  CRITICAL: "bg-rose-600 dark:bg-rose-500",
  HIGH: "bg-orange-500",
  MEDIUM: "bg-amber-500",
  LOW: "bg-[#0891B2] dark:bg-[#22D3EE]",
};

export function AnalyticsCharts({ analytics }: { analytics: DashboardAnalytics }) {
  const [hoveredPoint, setHoveredPoint] = useState<DailyTrendPoint | null>(null);

  if (analytics.totalRuns === 0) {
    return null;
  }

  const maxRunsInDay = Math.max(1, ...analytics.dailyTrend.map((d) => d.runs));
  const totalSeverityIssues = Math.max(
    1,
    analytics.issuesBySeverity.reduce((sum, s) => sum + s.count, 0)
  );

  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" aria-label="Analytics">
      {/* 14-Day Activity & Health Trend */}
      <div className="min-w-0 rounded-xl border border-[#DFE6F2] bg-white p-5 shadow-xs dark:border-[#1E2D4D] dark:bg-[#10192E]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#EDF2FF] text-[#315BDB] dark:bg-[#172554] dark:text-[#4F77F2]">
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              14-Day Audit &amp; Health Trend
            </h2>
          </div>

          <div className="min-h-[20px] text-xs text-[#526078] dark:text-[#94A3B3]">
            {hoveredPoint ? (
              <span className="rounded border border-[#DFE6F2] bg-[#F4F7FC] px-2 py-0.5 font-mono text-[11px] text-[#172033] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-white">
                {hoveredPoint.date}: {hoveredPoint.runs} run{hoveredPoint.runs === 1 ? "" : "s"} ·{" "}
                {hoveredPoint.issues} error{hoveredPoint.issues === 1 ? "" : "s"}
                {hoveredPoint.avgHealthScore !== null
                  ? ` · ${hoveredPoint.avgHealthScore}/100 avg`
                  : ""}
              </span>
            ) : (
              <span>Daily audit volume (last 14 days, UTC)</span>
            )}
          </div>
        </div>

        <div className="mt-4 flex gap-3">
          {/* Y-axis ticks */}
          <div className="flex h-36 flex-col justify-between pb-6 text-right font-mono text-[10px] text-[#526078] tabular-nums dark:text-[#94A3B3]">
            <span>{maxRunsInDay}</span>
            {maxRunsInDay > 1 ? <span>{Math.ceil(maxRunsInDay / 2)}</span> : <span aria-hidden="true" />}
            <span>0</span>
          </div>

          <div className="relative flex h-42 flex-1 items-end gap-1.5 border-b border-l border-[#DFE6F2] pl-2 pb-2 dark:border-[#1E2D4D]">
            {/* Horizontal reference lines */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/4 border-t border-dashed border-[#DFE6F2]/70 dark:border-[#1E2D4D]/70"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-2/4 border-t border-dashed border-[#DFE6F2]/70 dark:border-[#1E2D4D]/70"
            />

            {analytics.dailyTrend.map((point, idx) => {
              const heightPct =
                point.runs > 0 ? Math.max(14, Math.round((point.runs / maxRunsInDay) * 100)) : 5;
              const hasFailures = point.failedRuns > 0 || point.issues > 0;
              const showDateLabel = idx === 0 || idx === 6 || idx === analytics.dailyTrend.length - 1;

              return (
                <button
                  key={point.date}
                  type="button"
                  onMouseEnter={() => setHoveredPoint(point)}
                  onFocus={() => setHoveredPoint(point)}
                  onMouseLeave={() => setHoveredPoint(null)}
                  aria-label={`${point.date}: ${point.runs} runs, ${point.issues} issues`}
                  className="group relative z-10 flex h-full flex-1 flex-col items-center justify-end gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#315BDB]"
                >
                  <div className="flex w-full flex-1 items-end">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${heightPct}%` }}
                      transition={{ duration: 0.28, ease: EASE_PREMIUM }}
                      className={[
                        "w-full rounded-t-[4px] transition-colors",
                        point.runs === 0
                          ? "bg-[#EDF2F9] dark:bg-[#15223D]"
                          : hasFailures
                            ? "bg-amber-500/90 group-hover:bg-amber-600"
                            : "bg-[#315BDB] group-hover:bg-[#0891B2] dark:bg-[#4F77F2] dark:group-hover:bg-[#22D3EE]",
                      ].join(" ")}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-[#526078] dark:text-[#94A3B3]">
                    {showDateLabel ? point.date.slice(5) : point.date.slice(8)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#526078] dark:text-[#94A3B3]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#315BDB] dark:bg-[#4F77F2]" aria-hidden="true" />
              Passed runs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
              With failures / errors
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#EDF2F9] dark:bg-[#15223D]" aria-hidden="true" />
              No audits
            </span>
          </div>
          {analytics.dailyTrend.filter((d) => d.runs > 0).length <= 1 && (
            <span className="text-[11px]">Run audits across multiple days to build trend history.</span>
          )}
        </div>
      </div>

      {/* Severity Breakdown & Top Domains */}
      <div className="flex min-w-0 flex-col justify-between gap-5 rounded-xl border border-[#DFE6F2] bg-white p-5 shadow-xs dark:border-[#1E2D4D] dark:bg-[#10192E]">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
            Runtime Errors by Severity
          </h2>
          <div className="space-y-2.5">
            {analytics.issuesBySeverity.map((item) => {
              const pct =
                analytics.totalIssues > 0 ? Math.round((item.count / totalSeverityIssues) * 100) : 0;
              return (
                <div key={item.severity} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#172033] dark:text-[#CBD5E1]">
                      {item.severity}
                    </span>
                    <span className="font-mono tabular-nums text-[#526078] dark:text-[#94A3B3]">
                      {item.count}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EDF2F9] dark:bg-[#15223D]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.32, ease: EASE_PREMIUM }}
                      className={`h-full rounded-full ${SEVERITY_COLORS[item.severity]}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {analytics.topDomains.length > 0 && (
          <div className="space-y-2 border-t border-[#DFE6F2] pt-4 dark:border-[#1E2D4D]">
            <h3 className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#526078] dark:text-[#94A3B3]">
              Top Tested Domains
            </h3>
            <ul className="space-y-1.5 text-xs">
              {analytics.topDomains.slice(0, 3).map((d) => (
                <li key={d.domain} className="flex items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-[#172033] dark:text-[#CBD5E1]">
                    <Globe className="h-3 w-3 shrink-0 text-[#0891B2] dark:text-[#22D3EE]" aria-hidden="true" />
                    <span className="truncate font-medium">{d.domain}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[#526078] dark:text-[#94A3B3]">
                    {d.runs} run{d.runs === 1 ? "" : "s"}
                    {d.latestHealthScore !== null ? ` · ${d.latestHealthScore}/100` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
