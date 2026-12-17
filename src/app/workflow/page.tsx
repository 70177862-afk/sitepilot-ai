import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Cpu, Play, ShieldCheck, Sparkles } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { buildPublicMetadata } from "@/lib/seo";
import { PublicShell } from "@/components/public/public-shell";
import { HeroItem, HeroStagger, RevealSection } from "@/components/layout/motion-primitives";

export const metadata: Metadata = buildPublicMetadata({
  title: "Execution Workflow",
  description:
    "See how SitePilot AI validates target URLs, inspects live DOMs, plans with Gemini or deterministic fallback, and executes real Playwright steps.",
  path: "/workflow",
});

const STAGES = [
  {
    step: "01",
    title: "Initialize & SSRF Validation",
    description:
      "Every target URL is validated against private IPv4/IPv6 ranges, loopback addresses, and embedded credentials before job dispatch to the Railway Playwright worker.",
    icon: ShieldCheck,
  },
  {
    step: "02",
    title: "Live DOM & Telemetry Inspection",
    description:
      "Headless Chromium loads the page, attaches listeners for console errors, uncaught exceptions, and HTTP >= 400 responses, and extracts visible interactive elements.",
    icon: Cpu,
  },
  {
    step: "03",
    title: "Gemini AI Planning (With Deterministic Fallback)",
    description:
      "Gemini produces a bounded, selector-grounded Playwright plan tailored to your prompt. If the AI provider is unavailable or rate-limited, deterministic planning steps in automatically.",
    icon: Sparkles,
  },
  {
    step: "04",
    title: "Browser Execution, Responsive Sweeps & Export",
    description:
      "The worker executes each step, checks links, runs Desktop/Tablet/Mobile viewport sweeps, uploads screenshots to private Blob storage, and compiles PDF, Markdown, and JSON reports.",
    icon: Play,
  },
];

export default async function WorkflowPage() {
  const session = await getServerSession();
  const signedIn = Boolean(session);

  return (
    <PublicShell signedIn={signedIn}>
      <section className="border-b border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#10192E]/40">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-18">
          <HeroStagger className="max-w-2xl space-y-4">
            <HeroItem>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
                Execution Architecture
              </p>
            </HeroItem>
            <HeroItem>
              <h1 className="text-3xl font-bold tracking-tight text-[#101828] sm:text-4xl dark:text-white">
                How an audit runs from URL submission to verified report.
              </h1>
            </HeroItem>
            <HeroItem>
              <p className="text-base leading-relaxed text-[#475467] dark:text-[#98A2B3]">
                Every stage runs in an isolated container and persists real step outcomes,
                screenshots, and telemetry directly to PostgreSQL.
              </p>
            </HeroItem>
          </HeroStagger>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
        <RevealSection className="grid gap-5 md:grid-cols-2">
          {STAGES.map((stage) => {
            const Icon = stage.icon;
            return (
              <div
                key={stage.step}
                className="flex flex-col justify-between rounded-lg border border-[#DFE6F2] bg-white p-6 dark:border-[#1E2D4D] dark:bg-[#10192E]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#315BDB] dark:text-[#6D8FF5]">
                      STAGE {stage.step}
                    </span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#DFE6F2] bg-[#F4F7FC] text-[#315BDB] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#6D8FF5]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </div>
                  <h2 className="text-base font-semibold text-[#101828] dark:text-white">
                    {stage.title}
                  </h2>
                  <p className="text-xs leading-relaxed text-[#526078] dark:text-[#98A2B3]">
                    {stage.description}
                  </p>
                </div>
              </div>
            );
          })}
        </RevealSection>

        <RevealSection className="mt-10 flex flex-col items-start justify-between gap-4 rounded-lg border border-[#DFE6F2] bg-white p-6 sm:flex-row sm:items-center dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Zero arbitrary code execution
            </div>
            <p className="text-xs text-[#526078] dark:text-[#98A2B3]">
              AI-generated plans are schema-validated and bounded strictly to safe Playwright
              actions on the target origin.
            </p>
          </div>
          <Link
            href={signedIn ? "/audits/new" : "/signup"}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-md bg-[#315BDB] px-4 text-xs font-medium text-white hover:bg-[#244BC5] dark:bg-[#4C74F0] dark:hover:bg-[#3B63DF]"
          >
            {signedIn ? "Configure New Audit" : "Start Free Audit"}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </RevealSection>
      </section>
    </PublicShell>
  );
}
