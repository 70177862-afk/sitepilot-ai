import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink, MonitorSmartphone } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { formatUtcTimestamp } from "@/lib/date-format";
import { getUserWorkspaceRuns } from "@/lib/workspace-data";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTransition } from "@/components/layout/page-transition";

export const dynamic = "force-dynamic";

export default async function ResponsiveTestingPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const runs = await getUserWorkspaceRuns(session.user.id, 50);
  const respRuns = runs.filter((r) => Boolean(r.telemetrySummary?.auditMetrics));

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-[#DFE6F2] pb-5 dark:border-[#1E2D4D]">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
          Layout &amp; Breakpoints
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-slate-50">
          Responsive Testing
        </h1>
        <p className="text-sm text-[#475467] dark:text-[#98A2B3]">
          Desktop (1440×900), Tablet (768×1024), and Mobile (390×844) horizontal overflow and broken
          image verification across your audits.
        </p>
      </div>

      {respRuns.length === 0 ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { name: "Desktop", size: "1440 × 900", check: "Horizontal overflow & nav layout" },
              { name: "Tablet", size: "768 × 1024", check: "Grid wrapping & touch spacing" },
              { name: "Mobile", size: "390 × 844", check: "Viewport meta, overflow & broken images" },
            ].map((vp) => (
              <div
                key={vp.name}
                className="rounded-lg border border-[#DFE6F2] bg-white p-4 dark:border-[#1E2D4D] dark:bg-[#10192E]"
              >
                <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
                  {vp.name}
                </p>
                <p className="mt-1 font-mono text-base font-semibold text-[#101828] dark:text-white">
                  {vp.size}
                </p>
                <p className="mt-0.5 text-[11px] text-[#526078] dark:text-[#98A2B3]">{vp.check}</p>
              </div>
            ))}
          </div>
          <EmptyState
            icon={<MonitorSmartphone className="h-5 w-5" aria-hidden="true" />}
            title="No responsive sweep data yet"
            description="Run a Standard audit to test Desktop, Tablet, and Mobile viewports."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {respRuns.map((run) => {
            const m = run.telemetrySummary!.auditMetrics!;
            const checks = m.responsiveChecks ?? [];
            const respFindings = run.qualityFindings.filter((f) => f.category === "RESPONSIVE");

            return (
              <section
                key={run.id}
                className="space-y-4 rounded-lg border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[#101828] dark:text-slate-50">
                      {run.targetUrl}
                    </h2>
                    <p className="font-mono text-[11px] text-[#526078]">
                      {formatUtcTimestamp(run.createdAt)} · Viewport meta:{" "}
                      {m.hasViewportMeta ? "Present" : "Missing"}
                    </p>
                  </div>
                  <Link
                    href={`/runs/${run.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#315BDB] hover:underline dark:text-[#6D8FF5]"
                  >
                    Open Audit
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {checks.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-3">
                    {checks.map((vp) => (
                      <div
                        key={vp.preset}
                        className="rounded-md border border-[#DFE6F2] bg-[#F4F7FC]/70 p-3.5 dark:border-[#1E2D4D] dark:bg-[#090F1D]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#172033] dark:text-slate-100">
                            {vp.preset} ({vp.width}×{vp.height})
                          </span>
                          <Badge tone={vp.passed ? "success" : "danger"}>
                            {vp.passed ? "PASS" : "FAIL"}
                          </Badge>
                        </div>
                        <p className="mt-2 font-mono text-[11px] text-[#475467] dark:text-[#98A2B3]">
                          Overflow: {vp.horizontalOverflowPx}px · Broken imgs: {vp.brokenImagesCount}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="font-mono text-xs text-[#475467] dark:text-[#98A2B3]">
                    Single viewport ({m.viewportWidth}px): Overflow {m.horizontalOverflowPx}px ·
                    Broken images {m.brokenImagesCount ?? 0}
                  </p>
                )}

                {respFindings.length > 0 && (
                  <div className="space-y-2 border-t border-[#DFE6F2] pt-3 dark:border-[#1E2D4D]">
                    {respFindings.map((f) => (
                      <div
                        key={f.id}
                        className="rounded-md border border-rose-200 bg-rose-50/60 px-3 py-2 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
                      >
                        <span className="font-semibold">{f.title}:</span> {f.actualValue} (Expected:{" "}
                        {f.expectedValue})
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </PageTransition>
  );
}
