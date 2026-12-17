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
      <div className="flex flex-col justify-between gap-3 border-b border-[#E3E8F0] pb-5 sm:flex-row sm:items-end dark:border-[#1E2B4A]">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
            Audits
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-slate-50">
            All Audits
          </h1>
          <p className="text-sm text-[#475467] dark:text-[#98A2B3]">
            Sortable table of all website audits with health scores, separated runtime errors and
            quality findings, durations, and quick detail inspection.
          </p>
        </div>

        <Link
          href="/audits/new"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-[#315BDB] px-3.5 text-xs font-medium text-white hover:bg-[#244BC5] dark:bg-[#4C74F0] dark:hover:bg-[#3B63DF]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          New Audit
        </Link>
      </div>

      <AllAuditsClient runs={runs} />
    </PageTransition>
  );
}
