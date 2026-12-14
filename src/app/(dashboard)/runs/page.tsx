import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { parseRunFilters, queryUserRuns } from "@/lib/runs-query";
import { PageTransition } from "@/components/layout/page-transition";
import { RunsHistoryClient } from "@/components/runs/runs-history-client";

export const dynamic = "force-dynamic";

export default async function RunsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const rawParams = await searchParams;
  const filters = parseRunFilters(rawParams);
  const { runs, pagination } = await queryUserRuns(session.user.id, filters);

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-slate-200 pb-5 dark:border-slate-800">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          Audit Archive
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
          Audit History
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Search, filter, and inspect every test run with its steps, screenshots, and exported
          reports.
        </p>
      </div>

      <RunsHistoryClient
        initialRuns={runs}
        initialPagination={pagination}
        initialFilters={filters}
      />
    </PageTransition>
  );
}
