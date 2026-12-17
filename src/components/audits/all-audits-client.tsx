"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, ExternalLink, Globe, ListChecks, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatUtcTimestamp } from "@/lib/date-format";
import type { WorkspaceRunSummary } from "@/lib/workspace-data";

type SortKey = "date" | "score" | "duration" | "issues";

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

export function AllAuditsClient({ runs }: { runs: WorkspaceRunSummary[] }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  function toggleSort(key: SortKey) {
    if (sortBy === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(key);
      setSortDir("desc");
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = runs.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (
        q &&
        !r.targetUrl.toLowerCase().includes(q) &&
        !r.domain.toLowerCase().includes(q) &&
        !(r.instructions ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const mult = sortDir === "desc" ? -1 : 1;
    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "score":
          return ((a.healthScore ?? -1) - (b.healthScore ?? -1)) * mult;
        case "duration":
          return ((a.durationMs ?? 0) - (b.durationMs ?? 0)) * mult;
        case "issues":
          return (
            (a.runtimeIssuesCount +
              a.qualityFindings.length -
              (b.runtimeIssuesCount + b.qualityFindings.length)) *
            mult
          );
        case "date":
        default:
          return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * mult;
      }
    });
  }, [runs, search, statusFilter, sortBy, sortDir]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-[#DFE6F2] bg-white p-4 sm:flex-row sm:items-center dark:border-[#1E2D4D] dark:bg-[#10192E]">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by website URL, domain, or instructions…"
            aria-label="Filter audits"
            className="h-10 w-full rounded-md border border-[#DFE6F2] bg-white pr-3 pl-9 text-sm text-[#101828] placeholder:text-slate-400 focus:border-[#315BDB] focus:outline-none dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-50"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="h-10 rounded-md border border-[#DFE6F2] bg-white px-3 py-2 text-xs font-medium leading-normal text-[#172033] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-100"
        >
          <option value="ALL">All statuses ({runs.length})</option>
          <option value="COMPLETED">Completed</option>
          <option value="RUNNING">Running</option>
          <option value="QUEUED">Queued</option>
          <option value="FAILED">Failed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-5 w-5" aria-hidden="true" />}
          title="No audits match your filter"
          description="Try clearing your search filter or launch a new website audit."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#DFE6F2] bg-[#F4F7FC]/80 font-mono text-[10px] uppercase tracking-wider text-[#526078] dark:border-[#1E2D4D] dark:bg-[#090F1D]/70 dark:text-[#98A2B3]">
                <th className="px-4 py-3 font-semibold">Website</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort("score")}
                    className="inline-flex items-center gap-1 hover:text-[#172033] dark:hover:text-slate-100 cursor-pointer"
                  >
                    Health
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort("issues")}
                    className="inline-flex items-center gap-1 hover:text-[#172033] dark:hover:text-slate-100 cursor-pointer"
                  >
                    Findings
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort("duration")}
                    className="inline-flex items-center gap-1 hover:text-[#172033] dark:hover:text-slate-100 cursor-pointer"
                  >
                    Duration
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort("date")}
                    className="inline-flex items-center gap-1 hover:text-[#172033] dark:hover:text-slate-100 cursor-pointer"
                  >
                    Date (UTC)
                    <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE6F2] dark:divide-[#1E2D4D]">
              {filtered.map((run) => {
                const totalFindings = run.runtimeIssuesCount + run.qualityFindings.length;
                return (
                  <tr
                    key={run.id}
                    className="transition-colors hover:bg-[#F4F7FC]/70 dark:hover:bg-[#162447]/50"
                  >
                    <td className="max-w-[260px] px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span className="truncate font-medium text-[#172033] dark:text-slate-100">
                          {run.targetUrl}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[10px] text-[#526078]">
                        {run.viewport} · {run.depth} ·{" "}
                        {run.aiSource === "ai"
                          ? `${run.aiProvider ?? "gemini"} (live AI)`
                          : run.aiSource === "fallback"
                            ? "deterministic fallback"
                            : run.aiProvider ?? "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(run.status)}>{run.status}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold tabular-nums text-[#172033] dark:text-slate-100">
                      {run.healthScore !== null ? `${run.healthScore}/100` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge tone={totalFindings > 0 ? "warning" : "success"}>
                          {totalFindings} total
                        </Badge>
                        <span className="font-mono text-[10px] text-[#526078]">
                          ({run.runtimeIssuesCount} err · {run.qualityFindings.length} qual)
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#475467] dark:text-[#98A2B3]">
                      {run.durationMs !== null ? `${(run.durationMs / 1000).toFixed(1)}s` : "—"}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#475467] dark:text-[#98A2B3]">
                      {formatUtcTimestamp(run.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/runs/${run.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-[#DFE6F2] bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-blue-300 hover:text-[#315BDB] dark:border-slate-700 dark:bg-[#090F1D] dark:text-slate-200 dark:hover:border-blue-500 dark:hover:text-blue-400"
                      >
                        Details
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
