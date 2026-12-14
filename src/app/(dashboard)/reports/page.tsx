import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, ExternalLink, FileText, Globe } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { formatUtcTimestamp } from "@/lib/date-format";
import { getUserWorkspaceRuns } from "@/lib/workspace-data";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTransition } from "@/components/layout/page-transition";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const runs = await getUserWorkspaceRuns(session.user.id, 60);
  const exportableRuns = runs.filter(
    (r) => r.status === "COMPLETED" || r.status === "FAILED" || r.status === "CANCELLED"
  );

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-slate-200 pb-5 dark:border-slate-800">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          Report Center
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
          Reports &amp; Exports
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Download consistent PDF, Markdown, and JSON audit reports containing screenshots,
          separated runtime errors, website quality findings, and AI recommendations.
        </p>
      </div>

      {exportableRuns.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" aria-hidden="true" />}
          title="No completed reports yet"
          description="Finish a website audit to download executive PDF, Markdown, and JSON reports here."
        />
      ) : (
        <div className="space-y-3">
          {exportableRuns.map((run) => {
            const totalFindings = run.runtimeIssuesCount + run.qualityFindings.length;
            return (
              <article
                key={run.id}
                className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5 lg:flex-row lg:items-center dark:border-slate-800 dark:bg-[#0f1624]"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Globe className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    <h2 className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">
                      {run.targetUrl}
                    </h2>
                    <Badge tone={run.status === "COMPLETED" ? "success" : "danger"}>
                      {run.status}
                    </Badge>
                    {run.healthScore !== null && (
                      <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                        {run.healthScore}/100
                      </span>
                    )}
                  </div>

                  <p className="font-mono text-[11px] text-slate-500">
                    {formatUtcTimestamp(run.createdAt)} · {run.depth} · {totalFindings} detected
                    issue{totalFindings === 1 ? "" : "s"} ({run.runtimeIssuesCount} runtime,{" "}
                    {run.qualityFindings.length} quality)
                  </p>

                  {run.executiveSummary && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {run.executiveSummary}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <a
                    href={`/api/runs/${run.id}/export?format=pdf`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md bg-blue-700 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    PDF
                  </a>
                  <a
                    href={`/api/runs/${run.id}/export?format=md`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#090d16] dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Markdown
                  </a>
                  <a
                    href={`/api/runs/${run.id}/export?format=json`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#090d16] dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    JSON
                  </a>
                  <Link
                    href={`/runs/${run.id}`}
                    className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    Open
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </PageTransition>
  );
}
