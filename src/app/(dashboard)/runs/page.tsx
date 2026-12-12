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
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">Test history</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Search, filter, and inspect every test run with its steps, screenshots, and reports.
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
