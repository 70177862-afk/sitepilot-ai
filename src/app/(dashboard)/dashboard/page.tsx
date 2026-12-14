import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Globe, History } from "lucide-react";
import { getAIProvider } from "@/ai";
import { prisma } from "@/db/prisma";
import { getUserDashboardAnalytics } from "@/lib/analytics";
import { getServerSession } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTransition } from "@/components/layout/page-transition";
import { StaggerGroup, StaggerItem } from "@/components/layout/stagger";
import { AnalyticsCharts } from "@/components/dashboard/analytics-charts";
import { RunLauncher } from "@/components/runner/run-launcher";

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
  const aiProvider = getAIProvider();

  const [analytics, recentRuns] = await Promise.all([
    getUserDashboardAnalytics(userId),
    prisma.testRun.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        _count: {
          select: { issues: true, steps: true },
        },
      },
    }),
  ]);

  const firstName = session.user.name.split(" ")[0] || session.user.name;

  const stats = [
    { label: "Total audits", value: String(analytics.totalRuns), sub: "All recorded runs" },
    {
      label: "Avg health score",
      value: analytics.avgHealthScore !== null ? `${analytics.avgHealthScore}/100` : "—",
      sub: "Across completed runs",
    },
    {
      label: "Pass rate",
      value: analytics.passRate !== null ? `${analytics.passRate}%` : "—",
      sub: "Completed without failure",
    },
    { label: "Runtime issues", value: String(analytics.totalIssues), sub: "Verified browser errors" },
  ];

  return (
    <PageTransition className="space-y-8">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            Workspace Overview
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Launch autonomous Playwright audits, monitor live telemetry, and review evidence-backed
            reports.
          </p>
        </div>

        {analytics.totalRuns > 0 && (
          <Link
            href="/runs"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#111622] dark:text-slate-200 dark:hover:bg-slate-800/70"
          >
            View all history
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>

      {/* KPI Telemetry Bar */}
      <StaggerGroup className="grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0 dark:divide-slate-800 dark:border-slate-800 dark:bg-[#111622]">
        {stats.map((stat) => (
          <StaggerItem key={stat.label} className="p-4.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{stat.label}</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-950 dark:text-slate-50">
              {stat.value}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">{stat.sub}</p>
          </StaggerItem>
        ))}
      </StaggerGroup>

      {/* Start New Audit */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
            New Website Audit
          </h2>
        </div>
        <RunLauncher aiConfigured={aiProvider.isConfigured()} />
      </section>

      {/* Analytics */}
      <AnalyticsCharts analytics={analytics} />

      {/* Recent Runs */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-slate-50">Recent Audits</h2>
          {analytics.totalRuns > 0 && (
            <Link
              href="/runs"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
            >
              All audits
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          )}
        </div>
        {recentRuns.length === 0 ? (
          <EmptyState
            icon={<History className="h-5 w-5" aria-hidden="true" />}
            title="No audits recorded yet"
            description="Launch your first audit above to capture live Playwright telemetry, responsive checks, Web Vitals, and AI analysis."
          />
        ) : (
          <div className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#111622]">
            {recentRuns.map((run) => (
              <Link
                key={run.id}
                href={`/runs/${run.id}`}
                className="flex flex-col gap-2.5 px-4 py-3.5 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="truncate text-sm font-medium text-slate-950 dark:text-slate-50">
                      {run.targetUrl}
                    </span>
                  </div>
                  {run.executiveSummary && (
                    <p className="line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                      {run.executiveSummary}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {run.healthScore !== null && (
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                      {run.healthScore}/100
                    </span>
                  )}
                  <Badge tone={run._count.issues > 0 ? "danger" : "neutral"}>
                    {run._count.issues} runtime {run._count.issues === 1 ? "error" : "errors"}
                  </Badge>
                  <Badge tone={statusTone(run.status)}>{run.status}</Badge>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </PageTransition>
  );
}
