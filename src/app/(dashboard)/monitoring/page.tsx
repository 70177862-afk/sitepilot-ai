import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus, Radio } from "lucide-react";
import { prisma } from "@/db/prisma";
import { getServerSession } from "@/lib/auth";
import { runIncludeQuery, serializeTestRun } from "@/lib/run-serializer";
import { EmptyState } from "@/components/ui/empty-state";
import { PageTransition } from "@/components/layout/page-transition";
import { LiveRunView } from "@/components/runner/live-run-view";

export const dynamic = "force-dynamic";

export default async function LiveMonitoringPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  // Prefer currently RUNNING or QUEUED run; otherwise display the most recent run for inspection
  const activeRun =
    (await prisma.testRun.findFirst({
      where: { userId: session.user.id, status: { in: ["RUNNING", "QUEUED"] } },
      orderBy: { createdAt: "desc" },
      include: runIncludeQuery,
    })) ??
    (await prisma.testRun.findFirst({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      include: runIncludeQuery,
    }));

  const isLive = activeRun?.status === "RUNNING" || activeRun?.status === "QUEUED";

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            Real-Time Execution
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
            Live Monitoring
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {isLive
              ? "Streaming live Playwright execution stages, telemetry, and browser screenshots over SSE."
              : "No active run right now—showing your most recent audit execution below."}
          </p>
        </div>

        <Link
          href="/audits/new"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-blue-700 px-3.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Start Live Audit
        </Link>
      </div>

      {!activeRun ? (
        <EmptyState
          icon={<Radio className="h-5 w-5" aria-hidden="true" />}
          title="No audits to monitor"
          description="Launch a new audit to watch real-time SSE stages, browser steps, screenshots, and cancellation controls here."
          action={
            <Link
              href="/audits/new"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-3.5 text-xs font-medium text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Start Live Audit
            </Link>
          }
        />
      ) : (
        <LiveRunView initialRun={serializeTestRun(activeRun)} />
      )}
    </PageTransition>
  );
}
