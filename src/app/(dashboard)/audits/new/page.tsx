import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Gauge,
  Globe,
  History,
  MonitorSmartphone,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { formatUtcTimestamp } from "@/lib/date-format";
import { getUserWorkspaceRuns } from "@/lib/workspace-data";
import { Badge } from "@/components/ui/badge";
import { PageTransition } from "@/components/layout/page-transition";
import { RunLauncher } from "@/components/runner/run-launcher";

export const dynamic = "force-dynamic";

const VERIFICATION_GROUPS = [
  {
    icon: Terminal,
    title: "Functional & Runtime Signals",
    items: [
      "Real browser clicks, form inputs, and visible link checks",
      "Console errors, uncaught exceptions, and failed network responses",
    ],
  },
  {
    icon: MonitorSmartphone,
    title: "Multi-Viewport Layout Sweep",
    items: [
      "Desktop (1440×900), Tablet (768×1024), and Mobile (390×844)",
      "Horizontal overflow (px) and broken visible images",
    ],
  },
  {
    icon: Gauge,
    title: "Performance, SEO & Accessibility",
    items: [
      "DOM Content Loaded, transfer size, LCP, and CLS Web Vitals",
      "Title, canonical, headings, alt attributes, and control labels",
    ],
  },
];

function computeEstimatedDuration(durationsMs: number[]): string {
  if (durationsMs.length < 3) {
    return "Most audits take around 30–60 seconds";
  }
  const sorted = [...durationsMs].sort((a, b) => a - b);
  const lowSec = Math.max(5, Math.round(sorted[Math.floor(sorted.length * 0.25)] / 1000));
  const highSec = Math.max(lowSec + 5, Math.round(sorted[Math.floor(sorted.length * 0.75)] / 1000));
  return `Typical duration: ~${lowSec}–${highSec}s (from your ${durationsMs.length} completed runs)`;
}

function statusTone(status: string): "neutral" | "info" | "success" | "warning" | "danger" {
  switch (status) {
    case "COMPLETED":
      return "success";
    case "RUNNING":
      return "info";
    case "QUEUED":
      return "warning";
    case "FAILED":
      return "danger";
    default:
      return "neutral";
  }
}

export default async function NewAuditPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const recentRuns = await getUserWorkspaceRuns(session.user.id, 12);
  const completedDurations = recentRuns
    .filter((r) => r.status === "COMPLETED" && typeof r.durationMs === "number" && r.durationMs > 0)
    .map((r) => r.durationMs as number);
  const estimatedDurationText = computeEstimatedDuration(completedDurations);
  const previewRuns = recentRuns.slice(0, 5);

  return (
    <PageTransition className="mx-auto max-w-5xl space-y-8">
      <div className="space-y-1.5 border-b border-[#DFE6F2] pb-5 dark:border-[#1E2D4D]">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
          Audit Configuration
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-white">
          New Website Audit
        </h1>
        <p className="text-sm text-[#526078] dark:text-[#98A2B3]">
          Enter a target URL, choose your primary viewport and audit depth, and launch a real
          browser audit with live progress tracking.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,0.85fr)] lg:items-start">
        <RunLauncher estimatedDurationText={estimatedDurationText} />

        <aside className="space-y-5 rounded-xl border border-[#DFE6F2] bg-white p-6 shadow-xs dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="flex items-center gap-2 border-b border-[#DFE6F2] pb-4 dark:border-[#1E2D4D]">
            <ShieldCheck
              className="h-4 w-4 text-[#315BDB] dark:text-[#6D8FF5]"
              aria-hidden="true"
            />
            <h2 className="text-xs font-semibold text-[#101828] dark:text-white">
              What Each Audit Checks
            </h2>
          </div>

          <div className="space-y-4">
            {VERIFICATION_GROUPS.map((group) => {
              const Icon = group.icon;
              return (
                <div key={group.title} className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#172033] dark:text-[#E2E8F4]">
                    <Icon
                      className="h-3.5 w-3.5 text-[#315BDB] dark:text-[#6D8FF5]"
                      aria-hidden="true"
                    />
                    <span>{group.title}</span>
                  </div>
                  <ul className="space-y-1.5 pl-5 text-xs text-[#526078] dark:text-[#98A2B3]">
                    {group.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      {/* Recent Audits Preview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#315BDB] dark:text-[#6D8FF5]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              Your Recent Audits
            </h2>
          </div>
          <Link
            href="/audits"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#315BDB] hover:underline dark:text-[#4F77F2]"
          >
            View all audits
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>

        {previewRuns.length === 0 ? (
          <div className="rounded-xl border border-[#DFE6F2] bg-white p-5 text-xs text-[#526078] dark:border-[#1E2D4D] dark:bg-[#10192E] dark:text-[#98A2B3]">
            You haven&apos;t run any audits yet. Enter a public website URL above to generate your
            first report.
          </div>
        ) : (
          <div className="divide-y divide-[#DFE6F2] overflow-hidden rounded-xl border border-[#DFE6F2] bg-white shadow-xs dark:divide-[#1E2D4D] dark:border-[#1E2D4D] dark:bg-[#10192E]">
            {previewRuns.map((run) => (
              <Link
                key={run.id}
                href={`/runs/${run.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs transition-colors hover:bg-[#F4F7FC] dark:hover:bg-[#15223D]/70"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Globe className="h-3.5 w-3.5 shrink-0 text-[#526078]" aria-hidden="true" />
                  <span className="truncate font-semibold text-[#101828] dark:text-white">
                    {run.domain}
                  </span>
                  <span className="font-mono text-[11px] text-[#526078] dark:text-[#94A3B3]">
                    {formatUtcTimestamp(run.createdAt)}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  {run.healthScore !== null && (
                    <span className="font-mono font-semibold tabular-nums text-[#101828] dark:text-white">
                      {run.healthScore}/100
                    </span>
                  )}
                  <Badge tone={statusTone(run.status)}>{run.status}</Badge>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </PageTransition>
  );
}
