import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { getUserWorkspaceRuns } from "@/lib/workspace-data";
import { PageTransition } from "@/components/layout/page-transition";
import { AllAuditsClient } from "@/components/audits/all-audits-client";

export const dynamic = "force-dynamic";

export default async function AllAuditsPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const runs = await getUserWorkspaceRuns(session.user.id, 100);

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            Audits
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
            All Audits
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Sortable table of all website audits with health scores, separated runtime errors and
            quality findings, durations, and quick detail inspection.
          </p>
        </div>

        <Link
          href="/audits/new"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-blue-700 px-3.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New Audit
        </Link>
      </div>

      <AllAuditsClient runs={runs} />
    </PageTransition>
  );
}
