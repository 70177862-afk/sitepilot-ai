import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Download,
  Gauge,
  Globe,
  History,
  MonitorSmartphone,
  Plus,
} from "lucide-react";
import { getUserDashboardAnalytics } from "@/lib/analytics";
import { getServerSession } from "@/lib/auth";
import { formatUtcTimestamp } from "@/lib/date-format";
import { getUserWorkspaceIssues, getUserWorkspaceRuns } from "@/lib/workspace-data";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTransition } from "@/components/layout/page-transition";
import { AnalyticsCharts } from "@/components/dashboard/analytics-charts";

export const dynamic = "force-dynamic";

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

export default async function DashboardPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  const userId = session.user.id;

  const [analytics, runs, { runtimeIssues, qualityIssues }] = await Promise.all([
    getUserDashboardAnalytics(userId),
    getUserWorkspaceRuns(userId, 20),
    getUserWorkspaceIssues(userId),
  ]);

  const firstName = session.user.name.split(" ")[0] || session.user.name;
  const completedCount = runs.filter((r) => r.status === "COMPLETED").length;
  const failedCount = runs.filter((r) => r.status === "FAILED").length;
  const totalQualityFindings = runs.reduce((sum, r) => sum + r.qualityFindings.length, 0);

  // Real performance & responsive summaries from latest runs with metrics
  const perfRuns = runs.filter((r) => r.telemetrySummary?.auditMetrics);
  const lcpValues = perfRuns
    .map((r) => r.telemetrySummary?.auditMetrics?.lcpMs)
    .filter((v): v is number => typeof v === "number");
  const avgLcp =
    lcpValues.length > 0
      ? Math.round(lcpValues.reduce((a, b) => a + b, 0) / lcpValues.length)
      : null;

  const responsivePasses = perfRuns.reduce(
    (sum, r) =>
      sum + (r.telemetrySummary?.auditMetrics?.responsiveChecks?.filter((c) => c.passed).length ?? 0),
    0
  );
  const responsiveTotal = perfRuns.reduce(
    (sum, r) => sum + (r.telemetrySummary?.auditMetrics?.responsiveChecks?.length ?? 0),
    0
  );

  const stats = [
    { label: "Total audits", value: String(analytics.totalRuns), sub: "Recorded runs" },
    { label: "Successful runs", value: String(completedCount), sub: "Completed executions" },
    { label: "Failed runs", value: String(failedCount), sub: "Failed or timed out" },
    {
      label: "Open quality findings",
      value: String(totalQualityFindings),
      sub: "Responsive, A11y, SEO, Perf",
    },
    {
      label: "Avg quality score",
      value: analytics.avgHealthScore !== null ? `${analytics.avgHealthScore}/100` : "—",
      sub: "Across scored audits",
    },
  ];

  const recentRuns = runs.slice(0, 5);
  const recentCombinedIssues = [
    ...runtimeIssues.slice(0, 3).map((item) => ({
      id: item.id,
      runId: item.runId,
      title: item.title,
      category: item.category,
      severity: item.severity,
      domain: item.domain,
      kind: "Runtime",
    })),
    ...qualityIssues.slice(0, 3).map((item) => ({
      id: item.id,
      runId: item.runId,
      title: item.title,
      category: item.category,
      severity: item.severity,
      domain: item.domain,
      kind: "Quality",
    })),
  ].slice(0, 5);

  return (
    <PageTransition className="space-y-7">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E3E8F0] pb-5 sm:flex-row sm:items-end dark:border-[#1E2B4A]">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
            Overview
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-slate-50">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-[#475467] dark:text-[#98A2B3]">
            Real-time operational overview of your automated website audits, quality findings, and
            reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/reports"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#E3E8F0] bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-[#F5F7FB] dark:border-[#1E2B4A] dark:bg-[#111C35] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Reports
          </Link>
          <Link
            href="/audits/new"
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#315BDB] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#244BC5] dark:bg-[#4C74F0] dark:hover:bg-[#3B63DF]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Audit
          </Link>
        </div>
      </div>

      {/* 5-Column KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-[#E3E8F0] overflow-hidden rounded-lg border border-[#E3E8F0] bg-white sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0 dark:divide-[#1E2B4A] dark:border-[#1E2B4A] dark:bg-[#111C35]">
        {stats.map((stat) => (
          <div key={stat.label} className="p-4">
            <p className="text-xs font-medium text-[#667085] dark:text-[#98A2B3]">{stat.label}</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight tabular-nums text-[#101828] dark:text-slate-50">
              {stat.value}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400 dark:text-[#667085]">{stat.sub}</p>
          </div>
        ))}
      </div>

      {/* Performance & Responsive Snapshots */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E3E8F0] bg-white p-5 dark:border-[#1E2B4A] dark:bg-[#111C35]">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#172033] dark:text-slate-100">
              <Gauge className="h-4 w-4 shrink-0 text-[#315BDB] dark:text-[#6D8FF5]" aria-hidden="true" />
              Performance Telemetry
            </div>
            <p className="font-mono text-lg font-semibold text-[#101828] dark:text-slate-50">
              {avgLcp !== null ? `${avgLcp}ms avg LCP` : "No LCP samples yet"}
            </p>
            <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
              Measured via buffered PerformanceObserver across {perfRuns.length} audited run
              {perfRuns.length === 1 ? "" : "s"}.
            </p>
          </div>
          <Link
            href="/performance"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#315BDB] hover:underline dark:text-[#6D8FF5]"
          >
            Inspect
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E3E8F0] bg-white p-5 dark:border-[#1E2B4A] dark:bg-[#111C35]">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#172033] dark:text-slate-100">
              <MonitorSmartphone className="h-4 w-4 shrink-0 text-[#315BDB] dark:text-[#6D8FF5]" aria-hidden="true" />
              Responsive Testing Overview
            </div>
            <p className="font-mono text-lg font-semibold text-[#101828] dark:text-slate-50">
              {responsiveTotal > 0
                ? `${responsivePasses}/${responsiveTotal} viewports passed`
                : "No viewport sweeps yet"}
            </p>
            <p className="text-xs text-[#667085] dark:text-[#98A2B3]">
              Desktop (1440×900), Tablet (768×1024), and Mobile (390×844) layout checks.
            </p>
          </div>
          <Link
            href="/responsive"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#315BDB] hover:underline dark:text-[#6D8FF5]"
          >
            Details
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Analytics Charts */}
      <AnalyticsCharts analytics={analytics} />

      {/* Recent Activity & Recent Issues */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Audits */}
        <section className="min-w-0 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#101828] dark:text-slate-50">
              Recent Audit Activity
            </h2>
            <Link
              href="/audits"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#315BDB] hover:underline dark:text-[#6D8FF5]"
            >
              All audits
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>

          {recentRuns.length === 0 ? (
            <EmptyState
              icon={<History className="h-5 w-5" aria-hidden="true" />}
              title="No audits yet"
              description="Start your first automated Playwright audit to see live telemetry and reports here."
              action={
                <Link
                  href="/audits/new"
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#315BDB] px-3.5 text-xs font-medium text-white hover:bg-[#244BC5]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  New Audit
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-[#E3E8F0] overflow-hidden rounded-lg border border-[#E3E8F0] bg-white dark:divide-[#1E2B4A] dark:border-[#1E2B4A] dark:bg-[#111C35]">
              {recentRuns.map((run) => (
                <Link
                  key={run.id}
                  href={`/runs/${run.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-[#F5F7FB] dark:hover:bg-[#162447]/60"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span className="truncate text-xs font-semibold text-[#172033] dark:text-slate-100">
                        {run.domain}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-[#667085] dark:text-[#98A2B3]">
                      {formatUtcTimestamp(run.createdAt)} · {run.depth}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {run.healthScore !== null && (
                      <span className="font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                        {run.healthScore}/100
                      </span>
                    )}
                    <Badge tone={statusTone(run.status)}>{run.status}</Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Recent Detected Issues */}
        <section className="min-w-0 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#101828] dark:text-slate-50">
              Recent Detected Issues
            </h2>
            <Link
              href="/issues"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#315BDB] hover:underline dark:text-[#6D8FF5]"
            >
              All issues
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </div>

          {recentCombinedIssues.length === 0 ? (
            <EmptyState
              icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}
              title="No issues detected"
              description="Browser errors and website quality findings discovered across your audits will appear here."
            />
          ) : (
            <div className="divide-y divide-[#E3E8F0] overflow-hidden rounded-lg border border-[#E3E8F0] bg-white dark:divide-[#1E2B4A] dark:border-[#1E2B4A] dark:bg-[#111C35]">
              {recentCombinedIssues.map((issue) => (
                <Link
                  key={issue.id}
                  href={`/runs/${issue.runId}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-[#F5F7FB] dark:hover:bg-[#162447]/60"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-xs font-semibold text-[#172033] dark:text-slate-100">
                      {issue.title}
                    </p>
                    <p className="font-mono text-[11px] text-[#667085] dark:text-[#98A2B3]">
                      {issue.domain} · {issue.kind}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge tone="neutral">{issue.category}</Badge>
                    <Badge
                      tone={
                        issue.severity === "CRITICAL" || issue.severity === "HIGH"
                          ? "danger"
                          : issue.severity === "MEDIUM"
                            ? "warning"
                            : "info"
                      }
                    >
                      {issue.severity}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </PageTransition>
  );
}
