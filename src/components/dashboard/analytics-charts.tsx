"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { BarChart3, Globe } from "lucide-react";
import type { DashboardAnalytics, DailyTrendPoint } from "@/lib/analytics";

const SEVERITY_COLORS: Record<"CRITICAL" | "HIGH" | "MEDIUM" | "LOW", string> = {
  CRITICAL: "bg-rose-600",
  HIGH: "bg-orange-500",
  MEDIUM: "bg-amber-500",
  LOW: "bg-indigo-500",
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
      <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold">14-Day Run & Health Trend</h2>
          </div>

          <div className="min-h-[20px] text-xs text-zinc-500 dark:text-zinc-400">
            {hoveredPoint ? (
              <span className="font-mono">
                {hoveredPoint.date}: {hoveredPoint.runs} run{hoveredPoint.runs === 1 ? "" : "s"} ·{" "}
                {hoveredPoint.issues} issue{hoveredPoint.issues === 1 ? "" : "s"}
                {hoveredPoint.avgHealthScore !== null
                  ? ` · ${hoveredPoint.avgHealthScore}/100 avg`
                  : ""}
              </span>
            ) : (
              <span>Hover a bar to inspect daily metrics</span>
            )}
          </div>
        </div>

        <div className="mt-5 flex h-36 items-end gap-1.5">
          {analytics.dailyTrend.map((point) => {
            const heightPct =
              point.runs > 0 ? Math.max(12, Math.round((point.runs / maxRunsInDay) * 100)) : 4;
            const hasFailures = point.failedRuns > 0 || point.issues > 0;

            return (
              <button
                key={point.date}
                type="button"
                onMouseEnter={() => setHoveredPoint(point)}
                onFocus={() => setHoveredPoint(point)}
                onMouseLeave={() => setHoveredPoint(null)}
                aria-label={`${point.date}: ${point.runs} runs, ${point.issues} issues`}
                className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5 cursor-pointer focus:outline-none"
              >
                <div className="flex w-full flex-1 items-end">
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${heightPct}%` }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className={[
                      "w-full rounded-t-sm transition-colors",
                      point.runs === 0
                        ? "bg-zinc-100 dark:bg-zinc-800/60"
                        : hasFailures
                          ? "bg-amber-500/85 group-hover:bg-amber-500"
                          : "bg-indigo-600/85 group-hover:bg-indigo-500",
                    ].join(" ")}
                  />
                </div>
                <span className="font-mono text-[10px] text-zinc-400">
                  {point.date.slice(8)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Severity Breakdown & Top Domains */}
      <div className="flex flex-col justify-between gap-5 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold">Issues by Severity</h2>
          <div className="space-y-2.5">
            {analytics.issuesBySeverity.map((item) => {
              const pct =
                analytics.totalIssues > 0 ? Math.round((item.count / totalSeverityIssues) * 100) : 0;
              return (
                <div key={item.severity} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      {item.severity}
                    </span>
                    <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {item.count}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      className={`h-full rounded-full ${SEVERITY_COLORS[item.severity]}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {analytics.topDomains.length > 0 && (
          <div className="space-y-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Top Tested Domains
            </h3>
            <ul className="space-y-1.5 text-xs">
              {analytics.topDomains.slice(0, 3).map((d) => (
                <li key={d.domain} className="flex items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-zinc-700 dark:text-zinc-300">
                    <Globe className="h-3 w-3 shrink-0 text-zinc-400" aria-hidden="true" />
                    <span className="truncate">{d.domain}</span>
                  </span>
                  <span className="shrink-0 font-mono text-zinc-500 dark:text-zinc-400">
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
