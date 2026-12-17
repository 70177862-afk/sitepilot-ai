import Link from "next/link";
import { Activity, ArrowRight, Ban, Camera, Plus, Radio, RefreshCw } from "lucide-react";
import { prisma } from "@/db/prisma";
import { getServerSession } from "@/lib/auth";
import { runIncludeQuery, serializeTestRun } from "@/lib/run-serializer";
import { AppShell } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { HeroItem, HeroStagger, RevealSection } from "@/components/layout/motion-primitives";
import { PublicShell } from "@/components/public/public-shell";
import { LiveRunView } from "@/components/runner/live-run-view";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function MonitoringPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [session, sp] = await Promise.all([getServerSession(), searchParams]);
  const forcePublic = sp.public === "1";

  // Authenticated workspace Live Monitoring view
  if (session && !forcePublic) {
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
      <AppShell
        user={{
          id: session.user.id,
          name: session.user.name,
          email: session.user.email,
        }}
      >
        <PageTransition className="space-y-6">
          <div className="flex flex-col justify-between gap-3 border-b border-[#E3E8F0] pb-5 sm:flex-row sm:items-end dark:border-[#1E2B4A]">
            <div className="space-y-1">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
                Real-Time Execution
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-white">
                Live Monitoring
              </h1>
              <p className="text-sm text-[#667085] dark:text-[#98A2B3]">
                {isLive
                  ? "Streaming live Playwright execution stages, telemetry, and browser screenshots over SSE."
                  : "No active run right now—showing your most recent audit execution below."}
              </p>
            </div>

            <Link
              href="/audits/new"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-[#315BDB] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#244BC5] dark:bg-[#4C74F0] dark:hover:bg-[#3B63DF]"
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
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#315BDB] px-3.5 text-xs font-medium text-white hover:bg-[#244BC5]"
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
      </AppShell>
    );
  }

  // Public Monitoring product page
  const signedIn = Boolean(session);
  return (
    <PublicShell signedIn={signedIn}>
      <section className="border-b border-[#E3E8F0] bg-white dark:border-[#1E2B4A] dark:bg-[#111C35]/40">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-18">
          <HeroStagger className="max-w-2xl space-y-4">
            <HeroItem>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
                Live SSE Telemetry
              </p>
            </HeroItem>
            <HeroItem>
              <h1 className="text-3xl font-bold tracking-tight text-[#101828] sm:text-4xl dark:text-white">
                Watch every Playwright step and screenshot stream in real time.
              </h1>
            </HeroItem>
            <HeroItem>
              <p className="text-base leading-relaxed text-[#475467] dark:text-[#98A2B3]">
                Server-Sent Events deliver stage transitions, live step progress, browser telemetry,
                and private Blob screenshots without manual page refreshes.
              </p>
            </HeroItem>
            <HeroItem>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href={signedIn ? "/monitoring" : "/signup"}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-[#315BDB] px-4 text-sm font-medium text-white hover:bg-[#244BC5] dark:bg-[#4C74F0] dark:hover:bg-[#3B63DF]"
                >
                  {signedIn ? "Open Live Monitor" : "Get Started"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </HeroItem>
          </HeroStagger>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
        <RevealSection className="grid gap-5 md:grid-cols-2">
          {[
            {
              icon: Radio,
              title: "True State-Backed Stage Pipeline",
              body: "Track Initialize, Inspect DOM, AI Plan, Run Browser, AI Analysis, and Report stages strictly tied to persisted database transitions.",
            },
            {
              icon: Camera,
              title: "Step-by-Step Screenshot Switching",
              body: "Follow live screenshots automatically or click any timeline step to inspect its captured private Blob screenshot and selector details.",
            },
            {
              icon: RefreshCw,
              title: "Automatic SSE Reconnect + Fallback Sync",
              body: "Built-in exponential backoff reconnection and REST fallback sync prevent stale UI states across serverless edge connections.",
            },
            {
              icon: Ban,
              title: "Idempotent Worker Cancellation",
              body: "Cancel active queued or running audits directly from the monitor, propagating abort signals cleanly to the Railway Playwright worker.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="space-y-2.5 rounded-lg border border-[#E3E8F0] bg-white p-6 dark:border-[#1E2B4A] dark:bg-[#111C35]"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#E3E8F0] bg-[#F5F7FB] text-[#315BDB] dark:border-[#1E2B4A] dark:bg-[#0B1120] dark:text-[#6D8FF5]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
                  {card.title}
                </h2>
                <p className="text-xs leading-relaxed text-[#667085] dark:text-[#98A2B3]">
                  {card.body}
                </p>
              </div>
            );
          })}
        </RevealSection>

        <RevealSection className="mt-8 rounded-lg border border-[#E3E8F0] bg-white p-5 dark:border-[#1E2B4A] dark:bg-[#111C35]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#101828] dark:text-white">
            <Activity className="h-4 w-4 text-[#315BDB] dark:text-[#6D8FF5]" aria-hidden="true" />
            Zero Fake Progress Rule
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#667085] dark:text-[#98A2B3]">
            Indicators pulse only when a run is genuinely active (`RUNNING` or `QUEUED`) and switch
            immediately to terminal `COMPLETED`, `FAILED`, or `CANCELLED` states when the worker
            completes.
          </p>
        </RevealSection>
      </section>
    </PublicShell>
  );
}
