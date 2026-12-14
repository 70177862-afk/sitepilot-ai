import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink, SearchCheck } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { formatUtcTimestamp } from "@/lib/date-format";
import { getUserWorkspaceRuns } from "@/lib/workspace-data";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTransition } from "@/components/layout/page-transition";

export const dynamic = "force-dynamic";

export default async function SeoAnalysisPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const runs = await getUserWorkspaceRuns(session.user.id, 50);
  const seoRuns = runs.filter((r) => Boolean(r.telemetrySummary?.auditMetrics));

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-slate-200 pb-5 dark:border-slate-800">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          Document Structure &amp; Metadata
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
          SEO Analysis
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Title length, meta descriptions, canonical links, H1 and heading hierarchy, robots
          directives, and JSON-LD structured data collected across your audits.
        </p>
      </div>

      {seoRuns.length === 0 ? (
        <EmptyState
          icon={<SearchCheck className="h-5 w-5" aria-hidden="true" />}
          title="No SEO data collected yet"
          description="Run an audit to inspect metadata, canonical URLs, heading hierarchy, and structured data."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0f1624]">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 font-mono text-[10px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-[#090d16]/70">
                <th className="px-4 py-3 font-semibold">Website</th>
                <th className="px-4 py-3 font-semibold">Title</th>
                <th className="px-4 py-3 font-semibold">Meta Desc</th>
                <th className="px-4 py-3 font-semibold">Canonical</th>
                <th className="px-4 py-3 font-semibold">Headings</th>
                <th className="px-4 py-3 font-semibold">JSON-LD</th>
                <th className="px-4 py-3 text-right font-semibold">Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {seoRuns.map((run) => {
                const m = run.telemetrySummary!.auditMetrics!;
                return (
                  <tr key={run.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{run.domain}</p>
                      <p className="font-mono text-[10px] text-slate-500">
                        {formatUtcTimestamp(run.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono">{m.titleLength} chars</td>
                    <td className="px-4 py-3">
                      <Badge tone={m.hasMetaDescription ? "success" : "warning"}>
                        {m.hasMetaDescription ? "Present" : "Missing"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={m.hasCanonical ? "success" : "warning"}>
                        {m.hasCanonical ? "Present" : "Missing"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <Badge
                        tone={m.h1Count > 0 && m.headingOrderValid !== false ? "success" : "warning"}
                      >
                        H1:{m.h1Count} · {m.headingOrderValid === false ? "Skipped" : "Valid"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono">{m.structuredDataCount ?? 0}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/runs/${run.id}`}
                        className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline dark:text-blue-400"
                      >
                        Details
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </PageTransition>
  );
}
