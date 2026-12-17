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
      <div className="space-y-1 border-b border-[#DFE6F2] pb-5 dark:border-[#1E2D4D]">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
          Document Structure &amp; Metadata
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-slate-50">
          SEO Analysis
        </h1>
        <p className="text-sm text-[#475467] dark:text-[#98A2B3]">
          Title length, meta descriptions, canonical links, H1 and heading hierarchy, robots
          directives, and JSON-LD structured data collected across your audits.
        </p>
      </div>

      {seoRuns.length === 0 ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Title & Meta", detail: "Document title length and meta description" },
              { label: "Canonical URL", detail: "Verifies rel=canonical tag presence" },
              { label: "Heading Hierarchy", detail: "Inspects H1 count and heading order" },
              { label: "Robots & JSON-LD", detail: "Checks robots directives & structured data" },
            ].map((chk) => (
              <div
                key={chk.label}
                className="rounded-lg border border-[#DFE6F2] bg-white p-4 dark:border-[#1E2D4D] dark:bg-[#10192E]"
              >
                <p className="text-xs font-semibold text-[#101828] dark:text-white">{chk.label}</p>
                <p className="mt-1 text-[11px] text-[#526078] dark:text-[#98A2B3]">{chk.detail}</p>
              </div>
            ))}
          </div>
          <EmptyState
            icon={<SearchCheck className="h-5 w-5" aria-hidden="true" />}
            title="No SEO data collected yet"
            description="Run an audit to inspect metadata, canonical URLs, heading hierarchy, and structured data."
          />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#DFE6F2] bg-[#F4F7FC]/80 font-mono text-[10px] uppercase tracking-wider text-[#526078] dark:border-[#1E2D4D] dark:bg-[#090F1D]/70">
                <th className="px-4 py-3 font-semibold">Website</th>
                <th className="px-4 py-3 font-semibold">Title</th>
                <th className="px-4 py-3 font-semibold">Meta Desc</th>
                <th className="px-4 py-3 font-semibold">Canonical</th>
                <th className="px-4 py-3 font-semibold">Headings</th>
                <th className="px-4 py-3 font-semibold">JSON-LD</th>
                <th className="px-4 py-3 text-right font-semibold">Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE6F2] dark:divide-[#1E2D4D]">
              {seoRuns.map((run) => {
                const m = run.telemetrySummary!.auditMetrics!;
                return (
                  <tr key={run.id} className="hover:bg-[#F4F7FC]/70 dark:hover:bg-[#162447]/50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#172033] dark:text-slate-100">{run.domain}</p>
                      <p className="font-mono text-[10px] text-[#526078]">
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
                        H1:{m.h1Count} ·{" "}
                        {m.h1Count === 0
                          ? "Missing"
                          : m.headingOrderValid === false
                            ? "Skipped"
                            : "Valid"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono">{m.structuredDataCount ?? 0}</td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/runs/${run.id}`}
                        className="inline-flex items-center gap-1 font-medium text-[#315BDB] hover:underline dark:text-[#6D8FF5]"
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
