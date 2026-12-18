import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Activity, ArrowRight, Ban, Camera, Plus, Radio, RefreshCw } from "lucide-react";
import { prisma } from "@/db/prisma";
import { getServerSession } from "@/lib/auth";
import { buildPublicMetadata } from "@/lib/seo";
import { runIncludeQuery, serializeTestRun } from "@/lib/run-serializer";
import { AppShell } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { HeroItem, HeroStagger, RevealSection } from "@/components/layout/motion-primitives";
import { PublicShell } from "@/components/public/public-shell";
import { LiveRunView } from "@/components/runner/live-run-view";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPublicMetadata({
  title: "Live Monitoring",
  description:
    "Follow every browser check, live screenshot, and test status update as your automated website audit runs.",
  path: "/monitoring",
});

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
          <div className="flex flex-col justify-between gap-3 border-b border-[#DFE6F2] pb-5 sm:flex-row sm:items-end dark:border-[#1E2D4D]">
            <div className="space-y-1">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
                Real-Time Execution
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-white">
                Live Monitoring
              </h1>
              <p className="text-sm text-[#526078] dark:text-[#98A2B3]">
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
      <section className="relative overflow-hidden border-b border-[#DFE6F2] bg-[#101828] text-white dark:border-[#1E2D4D]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:44px_44px]"
        />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:py-16">
          <HeroStagger className="space-y-4">
            <HeroItem>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#2D426E] bg-[#172554]/80 px-3 py-1 font-mono text-[11px] font-medium text-[#CBD5E1]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE]" aria-hidden="true" />
                Live Browser Execution Monitor
              </span>
            </HeroItem>
            <HeroItem>
              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl sm:leading-[1.12]">
                Watch every browser check and screenshot as it happens.
              </h1>
            </HeroItem>
            <HeroItem>
              <p className="text-base leading-relaxed text-[#CBD5E1]">
                Follow each audit step-by-step from initial page load through DOM inspection,
                interactive checks, and final report generation—with live screenshots and instant
                run controls.
              </p>
            </HeroItem>
            <HeroItem>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href={signedIn ? "/monitoring" : "/signup"}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-[#315BDB] px-4 text-sm font-medium text-white transition-colors hover:bg-[#244BC5]"
                >
                  {signedIn ? "Open Live Monitor" : "Start Free Audit"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/sample-report"
                  className="inline-flex h-10 items-center rounded-md border border-[#2D426E] bg-[#172554]/60 px-4 text-sm font-medium text-white transition-colors hover:border-[#22D3EE]"
                >
                  View Sample Report
                </Link>
              </div>
            </HeroItem>
          </HeroStagger>

          {/* Genuine SitePilot AI Live Audit Screenshot Frame */}
          <div className="overflow-hidden rounded-xl border border-[#2D426E] bg-[#090F1D] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]">
            <div className="flex items-center justify-between border-b border-[#1E2D4D] bg-[#0F172A] px-3.5 py-2">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" aria-hidden="true" />
                <span className="ml-2 font-mono text-[11px] text-[#94A3B3]">
                  sitepilot-ai / runs / completed-audit
                </span>
              </div>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                Real Production Capture
              </span>
            </div>
            <Image
              src="/images/monitoring-live.png"
              alt="SitePilot AI live audit monitor showing completed execution stages, browser screenshot evidence, and verified issues"
              width={1440}
              height={900}
              priority
              className="block h-auto w-full object-cover object-top"
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
        <RevealSection className="grid gap-5 md:grid-cols-2">
          {[
            {
              icon: Radio,
              title: "Step-by-Step Progress Timeline",
              body: "Track Setup, Page Inspection, Test Planning, Browser Execution, Analysis, and Report Generation in real time without refreshing the page.",
            },
            {
              icon: Camera,
              title: "Live Browser Screenshot Evidence",
              body: "Inspect the browser screenshot captured at every step and click any step in the timeline to review the exact selector and page state.",
            },
            {
              icon: RefreshCw,
              title: "Automatic Connection Recovery",
              body: "Live progress automatically reconnects if your network drops, and syncs directly with saved audit state so you never lose track of a run.",
            },
            {
              icon: Ban,
              title: "Stop a Running Audit Anytime",
              body: "Cancel queued or active audits directly from the monitor whenever you need, stopping the browser job cleanly and preserving partial evidence.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="space-y-2.5 rounded-xl border border-[#DFE6F2] bg-white p-6 dark:border-[#1E2D4D] dark:bg-[#10192E]"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DFE6F2] bg-[#F4F7FC] text-[#315BDB] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#6D8FF5]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="text-base font-semibold text-[#101828] dark:text-white">
                  {card.title}
                </h2>
                <p className="text-sm leading-relaxed text-[#475467] dark:text-[#CBD5E1]">
                  {card.body}
                </p>
              </div>
            );
          })}
        </RevealSection>

        <RevealSection className="mt-8 rounded-xl border border-[#DFE6F2] bg-white p-6 dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#101828] dark:text-white">
            <Activity className="h-4 w-4 text-[#0891B2] dark:text-[#22D3EE]" aria-hidden="true" />
            Consistent Progress Indicators
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#475467] dark:text-[#CBD5E1]">
            Progress indicators pulse only while a browser job is actively running, and switch
            immediately to Completed, Failed, or Cancelled when execution finishes.
          </p>
        </RevealSection>
      </section>
    </PublicShell>
  );
}
