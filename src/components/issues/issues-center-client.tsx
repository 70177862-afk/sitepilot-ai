"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { AlertTriangle, ExternalLink, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatUtcTimestamp } from "@/lib/date-format";
import { isBrowserRuntimeCategory } from "@/lib/issue-classification";
import type { WorkspaceQualityIssue, WorkspaceRuntimeIssue } from "@/lib/workspace-data";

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

export function IssuesCenterClient({
  runtimeIssues,
  qualityIssues,
}: {
  runtimeIssues: WorkspaceRuntimeIssue[];
  qualityIssues: WorkspaceQualityIssue[];
}) {
  const [tab, setTab] = useState<"ALL" | "RUNTIME" | "ASSERTION" | "QUALITY">("ALL");
  const [severity, setSeverity] = useState("ALL");
  const [category, setCategory] = useState("ALL");
  const [search, setSearch] = useState("");

  const pureRuntimeCount = useMemo(
    () => runtimeIssues.filter((i) => isBrowserRuntimeCategory(i.category)).length,
    [runtimeIssues]
  );
  const assertionCount = runtimeIssues.length - pureRuntimeCount;

  const filteredRuntime = useMemo(() => {
    if (tab === "QUALITY") return [];
    const q = search.trim().toLowerCase();
    return runtimeIssues.filter((item) => {
      const isRuntime = isBrowserRuntimeCategory(item.category);
      if (tab === "RUNTIME" && !isRuntime) return false;
      if (tab === "ASSERTION" && isRuntime) return false;
      if (severity !== "ALL" && item.severity !== severity) return false;
      if (category !== "ALL" && item.category !== category) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.domain.toLowerCase().includes(q) &&
        !item.explanation.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [runtimeIssues, tab, severity, category, search]);

  const filteredQuality = useMemo(() => {
    if (tab === "RUNTIME") return [];
    const q = search.trim().toLowerCase();
    return qualityIssues.filter((item) => {
      if (severity !== "ALL" && item.severity !== severity) return false;
      if (category !== "ALL" && item.category !== category) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.domain.toLowerCase().includes(q) &&
        !item.actualValue.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [qualityIssues, tab, severity, category, search]);

  const totalShown = filteredRuntime.length + filteredQuality.length;

  return (
    <div className="space-y-5">
      {/* Filter Controls */}
      <div className="space-y-3 rounded-lg border border-[#DFE6F2] bg-white p-4 dark:border-[#1E2D4D] dark:bg-[#10192E]">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Issue type filter">
          {(
            [
              ["ALL", `All Issues (${runtimeIssues.length + qualityIssues.length})`],
              ["RUNTIME", `Browser & Runtime Errors (${pureRuntimeCount})`],
              ["ASSERTION", `Failed Assertions & Interactions (${assertionCount})`],
              ["QUALITY", `Website Quality Findings (${qualityIssues.length})`],
            ] as const
          ).map(([val, label]) => {
            const active = tab === val;
            return (
              <button
                key={val}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(val)}
                className={[
                  "relative rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "border-[#315BDB]/30 text-[#244BC5] dark:border-[#4C74F0]/40 dark:text-white"
                    : "border-[#DFE6F2] bg-white text-[#475467] hover:bg-[#F4F7FC] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#98A2B3] dark:hover:bg-[#162447]/60",
                ].join(" ")}
              >
                {active && (
                  <motion.span
                    layoutId="issues-tab-pill"
                    transition={{ type: "spring", stiffness: 430, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-[#EDF2FF] dark:bg-[#162447]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search issue title, domain, or evidence…"
              aria-label="Search issues"
              className="h-10 w-full rounded-md border border-[#DFE6F2] bg-white pr-3 pl-9 text-sm text-[#101828] placeholder:text-slate-400 focus:border-[#315BDB] focus:outline-none dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-50"
            />
          </div>

          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            aria-label="Filter by severity"
            className="h-10 rounded-md border border-[#DFE6F2] bg-white px-3 py-2 text-xs font-medium leading-normal text-[#172033] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-100"
          >
            <option value="ALL">All severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="h-10 rounded-md border border-[#DFE6F2] bg-white px-3 py-2 text-xs font-medium leading-normal text-[#172033] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-100"
          >
            <option value="ALL">All categories</option>
            <option value="RESPONSIVE">Responsive</option>
            <option value="ACCESSIBILITY">Accessibility</option>
            <option value="SEO">SEO</option>
            <option value="PERFORMANCE">Performance</option>
            <option value="CONSOLE_ERROR">Console Error</option>
            <option value="PAGE_ERROR">Page Error</option>
            <option value="NETWORK_ERROR">Network Error</option>
            <option value="BROKEN_LINK">Broken Link</option>
            <option value="INTERACTION_FAILURE">Interaction Failure</option>
            <option value="FORM_ERROR">Form Error</option>
          </select>
        </div>
      </div>

      {totalShown === 0 ? (
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}
          title="No matching issues"
          description="No confirmed browser errors or website quality findings match your active filters."
        />
      ) : (
        <div className="space-y-6">
          {filteredRuntime.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#526078]">
                Browser &amp; Runtime Errors ({filteredRuntime.length})
              </h2>
              <div className="space-y-3">
                {filteredRuntime.map((issue) => (
                  <article
                    key={issue.id}
                    className="space-y-3 rounded-lg border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <h3 className="text-sm font-semibold text-[#101828] dark:text-slate-50">
                          {issue.title}
                        </h3>
                        <p className="font-mono text-[11px] text-[#526078]">
                          {issue.domain} · {formatUtcTimestamp(issue.runCreatedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge tone="neutral">{issue.category}</Badge>
                        <Badge tone={severityTone(issue.severity)}>{issue.severity}</Badge>
                        <Link
                          href={`/runs/${issue.runId}`}
                          className="inline-flex items-center gap-1 rounded-md border border-[#DFE6F2] px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-400 hover:text-[#315BDB] dark:border-slate-700 dark:text-slate-200"
                        >
                          Open Audit
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed text-[#475467] dark:text-[#98A2B3]">
                      {issue.explanation}
                    </p>
                    <p className="rounded-md border border-[#DFE6F2] bg-[#F4F7FC] px-3 py-2 text-xs text-slate-700 dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#CBD5E1]">
                      <span className="font-semibold">Suggested Fix:</span> {issue.suggestedFix}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {filteredQuality.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#526078]">
                Website Quality Findings ({filteredQuality.length})
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {filteredQuality.map((finding) => (
                  <article
                    key={finding.id}
                    className="flex flex-col justify-between space-y-3 rounded-lg border border-[#DFE6F2] bg-white p-4 dark:border-[#1E2D4D] dark:bg-[#10192E]"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[#101828] dark:text-slate-50">
                            {finding.title}
                          </h3>
                          <p className="font-mono text-[11px] text-[#526078]">
                            {finding.domain} · {formatUtcTimestamp(finding.runCreatedAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Badge tone="neutral">{finding.category}</Badge>
                          <Badge tone={severityTone(finding.severity)}>{finding.severity}</Badge>
                        </div>
                      </div>

                      <dl className="space-y-1.5 rounded-md border border-[#DFE6F2] bg-[#F4F7FC] p-3 text-xs dark:border-[#1E2D4D] dark:bg-[#090F1D]">
                        <div>
                          <dt className="font-mono text-[10px] font-semibold uppercase text-[#526078]">
                            Actual
                          </dt>
                          <dd className="font-mono text-rose-700 dark:text-rose-400">
                            {finding.actualValue}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[10px] font-semibold uppercase text-[#526078]">
                            Expected
                          </dt>
                          <dd className="text-slate-700 dark:text-[#CBD5E1]">
                            {finding.expectedValue}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[10px] font-semibold uppercase text-[#526078]">
                            Evidence
                          </dt>
                          <dd className="break-all font-mono text-[11px] text-[#475467] dark:text-[#98A2B3]">
                            {finding.evidence}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs dark:border-[#1E2D4D]">
                      <span className="line-clamp-1 text-[#475467] dark:text-[#98A2B3]">
                        {finding.suggestedFix}
                      </span>
                      <Link
                        href={`/runs/${finding.runId}`}
                        className="inline-flex shrink-0 items-center gap-1 font-medium text-[#315BDB] hover:underline dark:text-[#6D8FF5]"
                      >
                        Audit
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
