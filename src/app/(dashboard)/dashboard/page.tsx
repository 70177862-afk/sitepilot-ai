import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Gauge,
  Globe,
  History,
  MonitorSmartphone,
  Plus,
  ShieldAlert,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { getUserDashboardAnalytics } from "@/lib/analytics";
import { getServerSession } from "@/lib/auth";
import { formatUtcTimestamp } from "@/lib/date-format";
import { getUserWorkspaceIssues, getUserWorkspaceRuns } from "@/lib/workspace-data";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTransition } from "@/components/layout/page-transition";
import { StaggerGroup, StaggerItem } from "@/components/layout/stagger";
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
  const completedCount = analytics.completedRuns;
  const failedCount = analytics.failedRuns;
  const otherStatusesCount = analytics.activeRuns + analytics.cancelledRuns;
  const totalQualityFindings = runs.reduce((sum, r) => sum + r.qualityFindings.length, 0);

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
    {
      label: "Total Audits",
      value: String(analytics.totalRuns),
      sub:
        otherStatusesCount > 0
          ? `${completedCount} done · ${failedCount} failed · ${analytics.activeRuns} active · ${analytics.cancelledRuns} cancelled`
          : `${completedCount} completed · ${failedCount} failed`,
      icon: Activity,
      accent: "border-t-[#315BDB]",
      iconColor: "text-[#315BDB] bg-[#EDF2FF] dark:text-[#4F77F2] dark:bg-[#172554]",
    },
    {
      label: "Successful Runs",
      value: String(completedCount),
      sub: "Completed executions",
      icon: CheckCircle2,
      accent: "border-t-emerald-600",
      iconColor: "text-emerald-700 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-950/50",
    },
    {
      label: "Failed Runs",
      value: String(failedCount),
      sub:
        analytics.cancelledRuns > 0
          ? `${analytics.cancelledRuns} cancelled · ${analytics.activeRuns} active`
          : "Failed or timed out",
      icon: XCircle,
      accent: "border-t-rose-600",
      iconColor: "text-rose-700 bg-rose-50 dark:text-rose-400 dark:bg-rose-950/50",
    },
    {
      label: "Open Quality Findings",
      value: String(totalQualityFindings),
      sub: "Recent 20 runs (SEO/A11y/Perf)",
      icon: ShieldAlert,
      accent: "border-t-amber-500",
      iconColor: "text-amber-700 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/50",
    },
    {
      label: "Avg Quality Score",
      value: analytics.avgHealthScore !== null ? `${analytics.avgHealthScore}/100` : "—",
      sub: "Across completed audits",
      icon: TrendingUp,
      accent: "border-t-[#0891B2]",
      iconColor: "text-[#0891B2] bg-cyan-50 dark:text-[#22D3EE] dark:bg-cyan-950/40",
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
      {/* Command Header */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#DFE6F2] bg-white p-6 shadow-xs sm:flex-row sm:items-center dark:border-[#1E2D4D] dark:bg-[#10192E]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0891B2] dark:text-[#22D3EE]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#0891B2] dark:bg-[#22D3EE]" aria-hidden="true" />
            Workspace Overview
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-white">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-[#526078] dark:text-[#94A3B3]">
            Monitor Playwright audit health, Web Vitals, responsive sweeps, and verified issues.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/reports"
            className="inline-flex h-9.5 items-center gap-1.5 rounded-md border border-[#DFE6F2] bg-[#F4F7FC] px-3.5 text-xs font-medium text-[#172033] transition-colors hover:border-[#C5D1E5] hover:bg-white dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-white dark:hover:bg-[#15223D]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Reports &amp; Exports
          </Link>
        </div>
      </div>

      {/* 5-Card Telemetry KPI Grid */}
      <StaggerGroup className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <StaggerItem
              key={stat.label}
              className={`min-w-0 rounded-xl border border-[#DFE6F2] border-t-2 ${stat.accent} bg-white p-4 shadow-xs transition-shadow hover:shadow-sm dark:border-[#1E2D4D] dark:bg-[#10192E]`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium leading-snug text-[#526078] dark:text-[#94A3B3]">
                  {stat.label}
                </p>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${stat.iconColor}`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums text-[#101828] dark:text-white">
                {stat.value}
              </p>
              <p className="mt-1 text-[11px] leading-snug text-[#526078] dark:text-[#94A3B3]">
                {stat.sub}
              </p>
            </StaggerItem>
          );
        })}
      </StaggerGroup>

      {/* Performance & Responsive Snapshots */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFE6F2] bg-white p-5 shadow-xs dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DFE6F2] bg-[#F4F7FC] text-[#0891B2] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#22D3EE]">
              <Gauge className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-semibold text-[#526078] dark:text-[#94A3B3]">
                Performance Telemetry
              </p>
              <p className="font-mono text-lg font-bold text-[#101828] dark:text-white">
                {avgLcp !== null ? `${avgLcp}ms avg LCP` : "No LCP samples yet"}
              </p>
              <p className="text-xs text-[#526078] dark:text-[#94A3B3]">
                Measured via buffered PerformanceObserver across {perfRuns.length} audited run
                {perfRuns.length === 1 ? "" : "s"}.
              </p>
            </div>
          </div>
          <Link
            href="/performance"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#DFE6F2] px-2.5 py-1.5 text-xs font-medium text-[#315BDB] transition-colors hover:bg-[#EDF2FF] dark:border-[#1E2D4D] dark:text-[#4F77F2] dark:hover:bg-[#172554]"
          >
            Inspect
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFE6F2] bg-white p-5 shadow-xs dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="flex min-w-0 flex-1 items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DFE6F2] bg-[#F4F7FC] text-[#315BDB] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#4F77F2]">
              <MonitorSmartphone className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-semibold text-[#526078] dark:text-[#94A3B3]">
                Responsive Testing Overview
              </p>
              <p className="font-mono text-lg font-bold text-[#101828] dark:text-white">
                {responsiveTotal > 0
                  ? `${responsivePasses}/${responsiveTotal} viewports passed`
                  : "No viewport sweeps yet"}
              </p>
              <p className="text-xs text-[#526078] dark:text-[#94A3B3]">
                Desktop (1440×900), Tablet (768×1024), and Mobile (390×844) layout checks.
              </p>
            </div>
          </div>
          <Link
            href="/responsive"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#DFE6F2] px-2.5 py-1.5 text-xs font-medium text-[#315BDB] transition-colors hover:bg-[#EDF2FF] dark:border-[#1E2D4D] dark:text-[#4F77F2] dark:hover:bg-[#172554]"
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
        <section className="min-w-0 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              Recent Audit Activity
            </h2>
            <Link
              href="/audits"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#315BDB] hover:underline dark:text-[#4F77F2]"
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
            <div className="divide-y divide-[#DFE6F2] overflow-hidden rounded-xl border border-[#DFE6F2] bg-white shadow-xs dark:divide-[#1E2D4D] dark:border-[#1E2D4D] dark:bg-[#10192E]">
              {recentRuns.map((run) => (
                <Link
                  key={run.id}
                  href={`/runs/${run.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 transition-colors hover:bg-[#F4F7FC] dark:hover:bg-[#15223D]/70"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Globe className="h-3.5 w-3.5 shrink-0 text-[#526078]" aria-hidden="true" />
                      <span className="truncate text-xs font-semibold text-[#101828] dark:text-white">
                        {run.domain}
                      </span>
                      {/^(www\.)?(saucedemo\.com|example\.com)$/i.test(run.domain) && (
                        <Badge tone="neutral">Test Target</Badge>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-[#526078] dark:text-[#94A3B3]">
                      {formatUtcTimestamp(run.createdAt)} · {run.depth}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {run.healthScore !== null && (
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#172033] dark:text-white">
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

        <section className="min-w-0 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              Recent Detected Issues
            </h2>
            <Link
              href="/issues"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#315BDB] hover:underline dark:text-[#4F77F2]"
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
            <div className="divide-y divide-[#DFE6F2] overflow-hidden rounded-xl border border-[#DFE6F2] bg-white shadow-xs dark:divide-[#1E2D4D] dark:border-[#1E2D4D] dark:bg-[#10192E]">
              {recentCombinedIssues.map((issue) => (
                <Link
                  key={issue.id}
                  href={`/runs/${issue.runId}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 transition-colors hover:bg-[#F4F7FC] dark:hover:bg-[#15223D]/70"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate text-xs font-semibold text-[#101828] dark:text-white">
                      {issue.title}
                    </p>
                    <p className="font-mono text-[11px] text-[#526078] dark:text-[#94A3B3]">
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
