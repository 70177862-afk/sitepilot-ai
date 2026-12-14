import { redirect } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { getUserDashboardAnalytics } from "@/lib/analytics";
import { getServerSession } from "@/lib/auth";
import { getUserWorkspaceRuns } from "@/lib/workspace-data";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTransition } from "@/components/layout/page-transition";
import { AnalyticsCharts } from "@/components/dashboard/analytics-charts";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const [analytics, runs] = await Promise.all([
    getUserDashboardAnalytics(session.user.id),
    getUserWorkspaceRuns(session.user.id, 60),
  ]);

  const qualityByCategory = {
    RESPONSIVE: 0,
    ACCESSIBILITY: 0,
    SEO: 0,
    PERFORMANCE: 0,
  };
  for (const run of runs) {
    for (const f of run.qualityFindings) {
      qualityByCategory[f.category] += 1;
    }
  }

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-slate-200 pb-5 dark:border-slate-800">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          Telemetry &amp; Trends
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
          Analytics
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Historical audit trends, runtime severity distribution, quality finding categories, and
          domain health metrics.
        </p>
      </div>

      {analytics.totalRuns === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          title="No analytics data yet"
          description="Complete at least one website audit to populate 14-day health trends and issue breakdowns."
        />
      ) : (
        <>
          <AnalyticsCharts analytics={analytics} />

          <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0f1624]">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
              Website Quality Findings by Category
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(Object.entries(qualityByCategory) as Array<[string, number]>).map(
                ([category, count]) => (
                  <div
                    key={category}
                    className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-[#090d16]"
                  >
                    <p className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {category}
                    </p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-950 dark:text-slate-50">
                      {count}
                    </p>
                  </div>
                )
              )}
            </div>
          </section>
        </>
      )}
    </PageTransition>
  );
}
