import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink, Gauge } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { formatUtcTimestamp } from "@/lib/date-format";
import { getUserWorkspaceRuns } from "@/lib/workspace-data";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTransition } from "@/components/layout/page-transition";

export const dynamic = "force-dynamic";

function lcpTone(lcpMs: number | null | undefined): "neutral" | "success" | "warning" | "danger" {
  if (typeof lcpMs !== "number") return "neutral";
  if (lcpMs <= 2500) return "success";
  if (lcpMs <= 4000) return "warning";
  return "danger";
}

function clsTone(cls: number | null | undefined): "neutral" | "success" | "warning" | "danger" {
  if (typeof cls !== "number") return "neutral";
  if (cls <= 0.1) return "success";
  if (cls <= 0.25) return "warning";
  return "danger";
}

export default async function PerformancePage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const runs = await getUserWorkspaceRuns(session.user.id, 50);
  const perfRuns = runs.filter(
    (r) => r.telemetrySummary && (r.telemetrySummary.loadTimeMs !== null || r.telemetrySummary.auditMetrics)
  );

  const lcpVals = perfRuns
    .map((r) => r.telemetrySummary?.auditMetrics?.lcpMs)
    .filter((v): v is number => typeof v === "number");
  const clsVals = perfRuns
    .map((r) => r.telemetrySummary?.auditMetrics?.clsScore)
    .filter((v): v is number => typeof v === "number");
  const dclVals = perfRuns
    .map((r) => r.telemetrySummary?.auditMetrics?.domContentLoadedMs)
    .filter((v): v is number => typeof v === "number");

  const avgLcp = lcpVals.length ? Math.round(lcpVals.reduce((a, b) => a + b, 0) / lcpVals.length) : null;
  const avgCls = clsVals.length
    ? Number((clsVals.reduce((a, b) => a + b, 0) / clsVals.length).toFixed(3))
    : null;
  const avgDcl = dclVals.length ? Math.round(dclVals.reduce((a, b) => a + b, 0) / dclVals.length) : null;

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-slate-200 pb-5 dark:border-slate-800">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          Web Vitals &amp; Timing
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
          Performance
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Real browser Navigation Timing, DOM Content Loaded, transfer size, LCP, and CLS measured
          directly from Chromium PerformanceObserver.
        </p>
      </div>

      {perfRuns.length === 0 ? (
        <EmptyState
          icon={<Gauge className="h-5 w-5" aria-hidden="true" />}
          title="No performance telemetry recorded"
          description="Run a Standard audit to capture real browser load timing, LCP, and CLS measurements."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Avg LCP", value: avgLcp !== null ? `${avgLcp}ms` : "N/A", hint: "Good <= 2500ms" },
              { label: "Avg CLS", value: avgCls !== null ? String(avgCls) : "N/A", hint: "Good <= 0.10" },
              { label: "Avg DCL", value: avgDcl !== null ? `${avgDcl}ms` : "N/A", hint: "DOM Content Loaded" },
              { label: "Measured Audits", value: String(perfRuns.length), hint: "Real browser samples" },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0f1624]"
              >
                <p className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-950 dark:text-slate-50">
                  {stat.value}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">{stat.hint}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0f1624]">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-[#090d16]/70">
                  <th className="px-4 py-3 font-semibold">Website</th>
                  <th className="px-4 py-3 font-semibold">Initial Load</th>
                  <th className="px-4 py-3 font-semibold">DCL</th>
                  <th className="px-4 py-3 font-semibold">Transfer</th>
                  <th className="px-4 py-3 font-semibold">LCP</th>
                  <th className="px-4 py-3 font-semibold">CLS</th>
                  <th className="px-4 py-3 text-right font-semibold">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {perfRuns.map((run) => {
                  const m = run.telemetrySummary?.auditMetrics;
                  return (
                    <tr key={run.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{run.domain}</p>
                        <p className="font-mono text-[10px] text-slate-500">
                          {formatUtcTimestamp(run.createdAt)}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {run.telemetrySummary?.loadTimeMs != null
                          ? `${run.telemetrySummary.loadTimeMs}ms`
                          : "—"}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {m?.domContentLoadedMs != null ? `${m.domContentLoadedMs}ms` : "N/A"}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {m?.transferSizeKb != null ? `${m.transferSizeKb} KB` : "N/A"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={lcpTone(m?.lcpMs)}>
                          {m?.lcpMs != null ? `${m.lcpMs}ms` : "N/A"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={clsTone(m?.clsScore)}>
                          {m?.clsScore != null ? String(m.clsScore) : "N/A"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/runs/${run.id}`}
                          className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline dark:text-blue-400"
                        >
                          View
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </PageTransition>
  );
}
