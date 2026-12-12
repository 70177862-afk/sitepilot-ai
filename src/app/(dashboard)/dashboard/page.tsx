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

  // All metrics come from the user's real records. No sample data.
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
    { label: "Total runs", value: String(analytics.totalRuns) },
    {
      label: "Avg health score",
      value: analytics.avgHealthScore !== null ? `${analytics.avgHealthScore}/100` : "—",
    },
    {
      label: "Pass rate",
      value: analytics.passRate !== null ? `${analytics.passRate}%` : "—",
    },
    { label: "Detected issues", value: String(analytics.totalIssues) },
  ];

  return (
    <PageTransition className="space-y-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">Welcome back, {firstName}</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Launch autonomous Playwright tests, inspect live telemetry, and export bug reports.
        </p>
      </div>

      <StaggerGroup className="grid grid-cols-2 divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white lg:grid-cols-4 lg:divide-x dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/40">
        {stats.map((stat) => (
          <StaggerItem key={stat.label} className="border-zinc-200 p-4 dark:border-zinc-800">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{stat.label}</p>
            <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">{stat.value}</p>
          </StaggerItem>
        ))}
      </StaggerGroup>

      <AnalyticsCharts analytics={analytics} />

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Start a test</h2>
        <RunLauncher aiConfigured={aiProvider.isConfigured()} />
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Recent runs</h2>
          {analytics.totalRuns > 0 && (
            <Link
              href="/runs"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
            >
              View all
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          )}
        </div>
        {recentRuns.length === 0 ? (
          <EmptyState
            icon={<History className="h-5 w-5" aria-hidden="true" />}
            title="No test runs yet"
            description="Your real test runs will appear here with status, AI analysis, issue counts, and duration."
          />
        ) : (
          <div className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/40">
            {recentRuns.map((run) => (
              <Link
                key={run.id}
                href={`/runs/${run.id}`}
                className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-zinc-50 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-zinc-900/70"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <Globe className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
                    <span className="truncate text-sm font-medium">{run.targetUrl}</span>
                  </div>
                  {run.executiveSummary && (
                    <p className="line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {run.executiveSummary}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {run.healthScore !== null && (
                    <span className="font-mono text-xs font-medium text-zinc-700 dark:text-zinc-300">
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
        )}
      </section>
    </PageTransition>
  );
}
