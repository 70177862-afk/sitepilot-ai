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
      <div className="space-y-1 border-b border-[#DFE6F2] pb-5 dark:border-[#1E2D4D]">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
          Audit Archive
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-slate-50">
          Audit History
        </h1>
        <p className="text-sm text-[#475467] dark:text-[#98A2B3]">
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
