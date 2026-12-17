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
      <div className="space-y-1 border-b border-[#DFE6F2] pb-5 dark:border-[#1E2D4D]">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
          Telemetry &amp; Trends
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-slate-50">
          Analytics
        </h1>
        <p className="text-sm text-[#475467] dark:text-[#98A2B3]">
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

          <section className="rounded-lg border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]">
            <h2 className="text-sm font-semibold text-[#101828] dark:text-slate-50">
              Website Quality Findings by Category
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(Object.entries(qualityByCategory) as Array<[string, number]>).map(
                ([category, count]) => (
                  <div
                    key={category}
                    className="rounded-md border border-[#DFE6F2] bg-[#F4F7FC]/70 p-3.5 dark:border-[#1E2D4D] dark:bg-[#090F1D]"
                  >
                    <p className="font-mono text-[11px] font-semibold text-[#526078] dark:text-[#98A2B3]">
                      {category}
                    </p>
                    <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#101828] dark:text-slate-50">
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
