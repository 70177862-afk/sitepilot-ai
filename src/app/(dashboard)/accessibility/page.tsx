import Link from "next/link";
import { redirect } from "next/navigation";
import { Accessibility, ExternalLink } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { formatUtcTimestamp } from "@/lib/date-format";
import { getUserWorkspaceRuns } from "@/lib/workspace-data";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTransition } from "@/components/layout/page-transition";

export const dynamic = "force-dynamic";

export default async function AccessibilityPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const runs = await getUserWorkspaceRuns(session.user.id, 50);
  const a11yRuns = runs.filter((r) => Boolean(r.telemetrySummary?.auditMetrics));

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-[#DFE6F2] pb-5 dark:border-[#1E2D4D]">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
          Automated Accessibility Checks
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-slate-50">
          Accessibility
        </h1>
        <p className="text-sm text-[#475467] dark:text-[#98A2B3]">
          Automated DOM checks for missing image alt text, unlabeled buttons and form controls,
          document language, landmarks, and focusable elements.{" "}
          <span className="font-medium text-slate-800 dark:text-slate-200">
            Automated checks only—not a full manual WCAG compliance audit.
          </span>
        </p>
      </div>

      {a11yRuns.length === 0 ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Document Language", detail: "Checks <html lang> attribute" },
              { label: "Landmarks & Focus", detail: "Checks <main> landmark & focusable controls" },
              { label: "Image Alt Text", detail: "Flags <img> missing alt attributes" },
              { label: "Control Labels", detail: "Flags unlabeled buttons and inputs" },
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
            icon={<Accessibility className="h-5 w-5" aria-hidden="true" />}
            title="No accessibility audits yet"
            description="Run an audit to inspect image alt text, control labels, landmarks, and HTML language attributes."
          />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#DFE6F2] bg-[#F4F7FC]/80 font-mono text-[10px] uppercase tracking-wider text-[#526078] dark:border-[#1E2D4D] dark:bg-[#090F1D]/70">
                <th className="px-4 py-3 font-semibold">Website</th>
                <th className="px-4 py-3 font-semibold">HTML Lang</th>
                <th className="px-4 py-3 font-semibold">Main Landmark</th>
                <th className="px-4 py-3 font-semibold">Missing Alt</th>
                <th className="px-4 py-3 font-semibold">Unlabeled Controls</th>
                <th className="px-4 py-3 font-semibold">Focusable</th>
                <th className="px-4 py-3 text-right font-semibold">Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE6F2] dark:divide-[#1E2D4D]">
              {a11yRuns.map((run) => {
                const m = run.telemetrySummary!.auditMetrics!;
                const unlabeledTotal = m.unlabeledButtons + (m.unlabeledInputs ?? 0);
                return (
                  <tr key={run.id} className="hover:bg-[#F4F7FC]/70 dark:hover:bg-[#162447]/50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#172033] dark:text-slate-100">{run.domain}</p>
                      <p className="font-mono text-[10px] text-[#526078]">
                        {formatUtcTimestamp(run.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <Badge tone={m.htmlLang ? "success" : "warning"}>
                        {m.htmlLang ?? "Missing"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={m.hasMainLandmark === false ? "warning" : "success"}>
                        {m.hasMainLandmark === false ? "Missing" : "Present"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <Badge tone={m.imagesMissingAlt > 0 ? "warning" : "success"}>
                        {m.imagesMissingAlt}/{m.totalImages}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono">
                      <Badge tone={unlabeledTotal > 0 ? "warning" : "success"}>
                        {m.unlabeledButtons} btn · {m.unlabeledInputs ?? 0} input
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-700 dark:text-[#CBD5E1]">
                      {m.focusableInteractiveCount ?? "—"}
                    </td>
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
