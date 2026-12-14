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
      <div className="space-y-1 border-b border-slate-200 pb-5 dark:border-slate-800">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          Quality Triage
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
          Website Issues
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Confirmed browser/runtime errors and website quality findings (Responsive, Accessibility,
          SEO, Performance) across your audits.
        </p>
      </div>

      <IssuesCenterClient runtimeIssues={runtimeIssues} qualityIssues={qualityIssues} />
    </PageTransition>
  );
}
