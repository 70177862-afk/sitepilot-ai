import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { getUserWorkspaceIssues } from "@/lib/workspace-data";
import { PageTransition } from "@/components/layout/page-transition";
import { IssuesCenterClient } from "@/components/issues/issues-center-client";

export const dynamic = "force-dynamic";

export default async function WebsiteIssuesPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const { runtimeIssues, qualityIssues } = await getUserWorkspaceIssues(session.user.id);

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-[#E3E8F0] pb-5 dark:border-[#1E2B4A]">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
          Quality Triage
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-slate-50">
          Website Issues
        </h1>
        <p className="text-sm text-[#475467] dark:text-[#98A2B3]">
          Confirmed browser/runtime errors and website quality findings (Responsive, Accessibility,
          SEO, Performance) across your audits.
        </p>
      </div>

      <IssuesCenterClient runtimeIssues={runtimeIssues} qualityIssues={qualityIssues} />
    </PageTransition>
  );
}
