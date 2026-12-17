"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Globe, History, RotateCcw, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatUtcTimestamp } from "@/lib/date-format";
import type { RunFilterParams } from "@/lib/runs-query";

export interface RunListItem {
  id: string;
  targetUrl: string;
  domain: string;
  instructions: string | null;
  viewport: string;
  depth: string;
  status: string;
  healthScore: number | null;
  executiveSummary: string | null;
  aiProvider: string | null;
  aiSource?: "ai" | "fallback" | null;
  durationMs: number | null;
  createdAt: string;
  _count: {
    steps: number;
    issues: number;
  };
}

export interface RunPagination {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

function statusTone(status: string): "neutral" | "info" | "success" | "warning" | "danger" {
  switch (status) {
    case "COMPLETED":
      return "success";
    case "RUNNING":
      return "info";
    case "QUEUED":
      return "warning";
    case "FAILED":
      return "danger";
    default:
      return "neutral";
  }
}

export function RunsHistoryClient({
  initialRuns,
  initialPagination,
  initialFilters,
}: {
  initialRuns: RunListItem[];
  initialPagination: RunPagination;
  initialFilters: RunFilterParams;
}) {
  const router = useRouter();
  const [q, setQ] = useState(initialFilters.q ?? "");
  const [status, setStatus] = useState(initialFilters.status);
  const [issues, setIssues] = useState(initialFilters.issues);
  const [from, setFrom] = useState(initialFilters.from ?? "");
  const [to, setTo] = useState(initialFilters.to ?? "");
  const [minHealth, setMinHealth] = useState(
    initialFilters.minHealth !== undefined ? String(initialFilters.minHealth) : ""
  );
  const [maxHealth, setMaxHealth] = useState(
    initialFilters.maxHealth !== undefined ? String(initialFilters.maxHealth) : ""
  );

  function pushFilters(overrides?: Partial<{ page: number }>) {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (status !== "ALL") params.set("status", status);
    if (issues !== "ALL") params.set("issues", issues);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (minHealth !== "") params.set("minHealth", minHealth);
    if (maxHealth !== "") params.set("maxHealth", maxHealth);
    const targetPage = overrides?.page ?? 1;
    if (targetPage > 1) params.set("page", String(targetPage));

    const qs = params.toString();
    router.push(qs ? `/runs?${qs}` : "/runs");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    pushFilters({ page: 1 });
  }

  function handleReset() {
    setQ("");
    setStatus("ALL");
    setIssues("ALL");
    setFrom("");
    setTo("");
    setMinHealth("");
    setMaxHealth("");
    router.push("/runs");
  }

  const hasActiveFilters =
    Boolean(initialFilters.q) ||
    initialFilters.status !== "ALL" ||
    initialFilters.issues !== "ALL" ||
    Boolean(initialFilters.from) ||
    Boolean(initialFilters.to) ||
    initialFilters.minHealth !== undefined ||
    initialFilters.maxHealth !== undefined;

  return (
    <div className="space-y-5">
      {/* Search & Filter Bar */}
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-lg border border-[#DFE6F2] bg-white p-4 dark:border-[#1E2D4D] dark:bg-[#10192E]"
      >
        <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search runs by URL, domain, or instructions"
              placeholder="Search URL, domain, or instructions…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-10 w-full rounded-md border border-[#DFE6F2] bg-white pr-3 pl-9 text-sm text-[#101828] placeholder:text-slate-400 focus:border-[#315BDB] focus:outline-none focus:ring-2 focus:ring-[#315BDB]/20 dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-50"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => setStatus(e.target.value as RunFilterParams["status"])}
            className="h-10 rounded-md border border-[#DFE6F2] bg-white px-3 py-2 text-xs font-medium leading-normal text-[#172033] focus:border-[#315BDB] focus:outline-none dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-100"
          >
            <option value="ALL">All statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="RUNNING">Running</option>
            <option value="QUEUED">Queued</option>
            <option value="FAILED">Failed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            aria-label="Filter by issues"
            value={issues}
            onChange={(e) => setIssues(e.target.value as RunFilterParams["issues"])}
            className="h-10 rounded-md border border-[#DFE6F2] bg-white px-3 py-2 text-xs font-medium leading-normal text-[#172033] focus:border-[#315BDB] focus:outline-none dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-100"
          >
            <option value="ALL">All error counts</option>
            <option value="WITH_ISSUES">With runtime errors</option>
            <option value="CRITICAL_OR_HIGH">Critical / High severity</option>
            <option value="NO_ISSUES">Zero runtime errors</option>
          </select>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <label className="flex items-center gap-1.5 text-[#526078] dark:text-[#98A2B3]">
              <span>From</span>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-8 rounded-md border border-[#DFE6F2] bg-white px-2 text-xs text-[#172033] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-100"
              />
            </label>
            <label className="flex items-center gap-1.5 text-[#526078] dark:text-[#98A2B3]">
              <span>To</span>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-8 rounded-md border border-[#DFE6F2] bg-white px-2 text-xs text-[#172033] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-100"
              />
            </label>
            <label className="flex items-center gap-1.5 text-[#526078] dark:text-[#98A2B3]">
              <span>Health</span>
              <input
                type="number"
                min={0}
                max={100}
                placeholder="Min"
                value={minHealth}
                onChange={(e) => setMinHealth(e.target.value)}
                className="h-8 w-16 rounded-md border border-[#DFE6F2] bg-white px-2 text-xs text-[#172033] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-100"
              />
              <span>–</span>
              <input
                type="number"
                min={0}
                max={100}
                placeholder="Max"
                value={maxHealth}
                onChange={(e) => setMaxHealth(e.target.value)}
                className="h-8 w-16 rounded-md border border-[#DFE6F2] bg-white px-2 text-xs text-[#172033] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-100"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </Button>
            )}
            <Button type="submit" size="sm">
              Apply filters
            </Button>
          </div>
        </div>
      </form>

      {/* Runs List */}
      {initialRuns.length === 0 ? (
        <EmptyState
          icon={<History className="h-5 w-5" aria-hidden="true" />}
          title={hasActiveFilters ? "No matching test runs" : "No runs to show"}
          description={
            hasActiveFilters
              ? "Try adjusting your search query, date range, health score, or status filters."
              : "Launch a test from the Overview dashboard to see real browser telemetry and AI insights here."
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" size="sm" onClick={handleReset}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="divide-y divide-[#DFE6F2] overflow-hidden rounded-lg border border-[#DFE6F2] bg-white dark:divide-[#1E2D4D] dark:border-[#1E2D4D] dark:bg-[#10192E]">
            {initialRuns.map((run) => (
              <Link
                key={run.id}
                href={`/runs/${run.id}`}
                className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-[#F4F7FC] sm:flex-row sm:items-center sm:justify-between dark:hover:bg-[#162447]/50"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="truncate text-sm font-medium text-[#101828] dark:text-slate-50">
                      {run.targetUrl}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#526078] dark:text-[#98A2B3]">
                    <span>{run.viewport}</span>
                    <span>·</span>
                    <span>{run.depth}</span>
                    <span>·</span>
                    <span>{formatUtcTimestamp(run.createdAt)}</span>
                    {run.durationMs !== null && (
                      <>
                        <span>·</span>
                        <span className="font-mono">{(run.durationMs / 1000).toFixed(1)}s</span>
                      </>
                    )}
                    {run.aiProvider && (
                      <>
                        <span>·</span>
                        <span className="font-mono">
                          {run.aiSource === "fallback"
                            ? `deterministic fallback (${run.aiProvider} unavailable)`
                            : run.aiProvider}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {run.healthScore !== null && (
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                      {run.healthScore}/100
                    </span>
                  )}
                  <Badge tone={run._count.issues > 0 ? "danger" : "neutral"}>
                    {run._count.issues} issue{run._count.issues === 1 ? "" : "s"}
                  </Badge>
                  <Badge tone={statusTone(run.status)}>{run.status}</Badge>
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between text-xs text-[#526078] dark:text-[#98A2B3]">
            <span>
              Page {initialPagination.page} of {initialPagination.totalPages} ·{" "}
              {initialPagination.totalCount} total run
              {initialPagination.totalCount === 1 ? "" : "s"}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={!initialPagination.hasPrevPage}
                onClick={() => pushFilters({ page: initialPagination.page - 1 })}
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={!initialPagination.hasNextPage}
                onClick={() => pushFilters({ page: initialPagination.page + 1 })}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
