import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Gauge,
  MonitorSmartphone,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { prisma } from "@/db/prisma";
import { getServerSession } from "@/lib/auth";
import { buildPublicMetadata } from "@/lib/seo";
import { formatUtcTimestamp } from "@/lib/date-format";
import { computeHealthScore } from "@/lib/health-score";
import { isBrowserRuntimeCategory } from "@/lib/issue-classification";
import { extractQualityFindings } from "@/lib/quality-findings";
import { runIncludeQuery, serializeTestRun } from "@/lib/run-serializer";
import { sanitizeExecutiveSummary } from "@/ai/service";
import { PublicShell } from "@/components/public/public-shell";
import { Badge } from "@/components/ui/badge";
import { HeroItem, HeroStagger, RevealSection } from "@/components/layout/motion-primitives";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPublicMetadata({
  title: "Sample Audit Report",
  description:
    "Inspect an anonymized, real-world Playwright website audit report showing live runtime checks, quality findings, Web Vitals, and multi-viewport responsiveness.",
  path: "/sample-report",
});

const SAMPLE_DOMAIN = "example.com";
const FALLBACK_DOMAINS = ["wikipedia.org", "developer.mozilla.org", "saucedemo.com"];

async function getAnonymizedSampleRun() {
  const exampleRun = await prisma.testRun.findFirst({
    where: {
      status: "COMPLETED",
      targetUrl: { contains: SAMPLE_DOMAIN },
    },
    orderBy: { createdAt: "desc" },
    include: runIncludeQuery,
  });

  const referenceRun =
    exampleRun ??
    (await prisma.testRun.findFirst({
      where: {
        status: "COMPLETED",
        OR: FALLBACK_DOMAINS.map((domain) => ({ targetUrl: { contains: domain } })),
      },
      orderBy: { createdAt: "desc" },
      include: runIncludeQuery,
    }));

  const run =
    referenceRun ??
    (await prisma.testRun.findFirst({
      where: { status: "COMPLETED" },
      orderBy: { createdAt: "desc" },
      include: runIncludeQuery,
    }));

  if (!run) return null;
  return serializeTestRun(run);
}

export default async function SampleReportPage() {
  const [session, sample] = await Promise.all([getServerSession(), getAnonymizedSampleRun()]);
  const signedIn = Boolean(session);

  if (!sample) {
    return (
      <PublicShell signedIn={signedIn}>
        <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
          <div className="rounded-xl border border-[#DFE6F2] bg-white p-8 text-center dark:border-[#1E2D4D] dark:bg-[#10192E]">
            <FileText className="mx-auto h-8 w-8 text-[#315BDB]" aria-hidden="true" />
            <h1 className="mt-4 text-xl font-bold text-[#101828] dark:text-white">
              Sample Audit Report
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#526078] dark:text-[#98A2B3]">
              No completed public audit run is currently available in this database. SitePilot AI
              never fabricates sample metrics—sign in to execute a real Playwright audit.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href={signedIn ? "/audits/new" : "/signup"}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-[#315BDB] px-4 text-xs font-semibold text-white hover:bg-[#244BC5]"
              >
                {signedIn ? "Start New Audit" : "Create Free Account"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </PublicShell>
    );
  }

  const telemetry = sample.telemetrySummary;
  const metrics = telemetry?.auditMetrics;
  const responsiveChecks = metrics?.responsiveChecks ?? [];
  const runtimeIssues = sample.issues.filter((issue) => isBrowserRuntimeCategory(issue.category));
  const assertionIssues = sample.issues.filter((issue) => !isBrowserRuntimeCategory(issue.category));
  const qualityFindings = extractQualityFindings(telemetry, sample.targetUrl);
  const passedSteps = sample.steps.filter((s) => s.status === "PASSED").length;
  const failedSteps = sample.steps.filter((s) => s.status === "FAILED").length;
  const skippedSteps = sample.steps.filter((s) => s.status === "SKIPPED").length;
  const computedHealthScore = telemetry
    ? computeHealthScore({
        passedSteps,
        failedSteps,
        issues: sample.issues,
        uncheckedDiscoveredLinks:
          (telemetry.linksSkipped ?? 0) > 0 && telemetry.linksChecked === 0,
        auditMetrics: telemetry.auditMetrics,
      })
    : sample.healthScore;
  const rawSummary =
    sample.executiveSummary ??
    "Completed real Playwright browser verification and telemetry capture.";
  const displaySummary = telemetry
    ? sanitizeExecutiveSummary({
        rawSummary,
        targetUrl: sample.targetUrl,
        telemetrySummary: telemetry,
        issuesCount: sample.issues.length,
        passedSteps,
        failedSteps,
        skippedSteps,
      })
    : rawSummary;
  const aiLabel =
    sample.aiProvider === "gemini"
      ? `Gemini (${sample.aiModel ?? "active"})`
      : "Deterministic Planner";

  return (
    <PublicShell signedIn={signedIn}>
      <section className="border-b border-[#DFE6F2] bg-[#101828] py-12 text-white dark:border-[#1E2D4D]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <HeroStagger className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <HeroItem className="space-y-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#2D426E] bg-[#172554]/80 px-3 py-1 font-mono text-[11px] font-medium text-[#CBD5E1]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE]" aria-hidden="true" />
                Read-Only Anonymized Sample · Real Playwright Telemetry
              </span>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Sample Audit Report
              </h1>
              <p className="font-mono text-xs text-[#94A3B3]">
                Target: <span className="text-white">{sample.targetUrl}</span> · Mode:{" "}
                {sample.depth} · Executed {formatUtcTimestamp(sample.createdAt)} · Engine:{" "}
                {aiLabel}
              </p>
            </HeroItem>

            <HeroItem className="flex flex-wrap items-center gap-3">
              <div className="rounded-lg border border-[#2D426E] bg-[#172554]/60 px-4 py-2.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B3]">
                  Health Score
                </p>
                <p className="font-mono text-2xl font-bold text-white tabular-nums">
                  {computedHealthScore ?? "—"}/100
                </p>
              </div>
              <Link
                href={signedIn ? "/audits/new" : "/signup"}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-[#315BDB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#244BC5]"
              >
                {signedIn ? "Run Your Own Audit" : "Sign Up to Run Audits"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </HeroItem>
          </HeroStagger>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <RevealSection className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-[#DFE6F2] bg-white p-5 lg:col-span-2 dark:border-[#1E2D4D] dark:bg-[#10192E]">
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              Executive Summary
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475467] dark:text-[#98A2B3]">
              {displaySummary}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone="success">Status: {sample.status}</Badge>
              <Badge tone="neutral">Steps: {sample.steps.length}</Badge>
              <Badge tone={runtimeIssues.length > 0 ? "danger" : "success"}>
                Runtime Errors: {runtimeIssues.length}
              </Badge>
              <Badge tone={assertionIssues.length > 0 ? "warning" : "success"}>
                Failed Assertions: {assertionIssues.length}
              </Badge>
              <Badge tone={qualityFindings.length > 0 ? "warning" : "success"}>
                Quality Findings: {qualityFindings.length}
              </Badge>
            </div>
          </div>

          <div className="rounded-xl border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#101828] dark:text-white">
              <FileText className="h-4 w-4 text-[#0891B2]" aria-hidden="true" />
              Authenticated Export Formats
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#526078] dark:text-[#98A2B3]">
              Signed-in workspaces export full private reports including step screenshots stored in
              private Vercel Blob:
            </p>
            <ul className="mt-3 space-y-1.5 font-mono text-[11px] text-[#172033] dark:text-slate-200">
              <li>• PDF Executive Report (PDFKit)</li>
              <li>• Markdown Summary (.md)</li>
              <li>• Machine-Readable JSON (.json)</li>
            </ul>
          </div>
        </RevealSection>

        <RevealSection className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]">
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-[#315BDB]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
                Measured Web Vitals &amp; Timing
              </h2>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                {
                  label: "Initial Load",
                  val: telemetry?.loadTimeMs != null ? `${telemetry.loadTimeMs} ms` : "Not measured",
                },
                {
                  label: "LCP",
                  val: metrics?.lcpMs != null ? `${metrics.lcpMs} ms` : "Not emitted",
                },
                {
                  label: "CLS",
                  val: metrics?.clsScore != null ? String(metrics.clsScore) : "Not emitted",
                },
                {
                  label: "Transfer Size",
                  val:
                    metrics?.transferSizeKb != null
                      ? `${metrics.transferSizeKb} KB`
                      : "Not measured",
                },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-lg border border-[#DFE6F2] bg-[#F4F7FC] p-3 dark:border-[#1E2D4D] dark:bg-[#090F1D]"
                >
                  <p className="font-mono text-[10px] uppercase text-[#526078]">{m.label}</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#101828] tabular-nums dark:text-white">
                    {m.val}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]">
            <div className="flex items-center gap-2">
              <MonitorSmartphone className="h-4 w-4 text-[#0891B2]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
                Multi-Viewport Responsiveness
              </h2>
            </div>
            {responsiveChecks.length === 0 ? (
              <p className="mt-3 text-xs text-[#526078] dark:text-[#98A2B3]">
                Responsive viewport sweeps run in Standard and Deep audit modes.
              </p>
            ) : (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                {responsiveChecks.map((vp) => (
                  <div
                    key={vp.preset}
                    className="rounded-lg border border-[#DFE6F2] bg-[#F4F7FC] p-3 dark:border-[#1E2D4D] dark:bg-[#090F1D]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-semibold uppercase text-[#101828] dark:text-white">
                        {vp.preset}
                      </span>
                      <Badge tone={vp.passed ? "success" : "danger"}>
                        {vp.passed ? "Pass" : "Fail"}
                      </Badge>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#526078]">
                      {vp.width}×{vp.height} · Overflow {vp.horizontalOverflowPx}px
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </RevealSection>

        <RevealSection className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-rose-600" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
                Browser &amp; Runtime Errors ({runtimeIssues.length})
              </h2>
            </div>
            {runtimeIssues.length === 0 ? (
              <p className="mt-3 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Zero uncaught exceptions, console errors, or failing network requests recorded.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {runtimeIssues.slice(0, 6).map((issue) => (
                  <li
                    key={issue.id}
                    className="rounded-lg border border-[#DFE6F2] bg-[#F4F7FC] p-3 text-xs dark:border-[#1E2D4D] dark:bg-[#090F1D]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#101828] dark:text-white">
                        {issue.title}
                      </span>
                      <Badge tone="danger">{issue.severity}</Badge>
                    </div>
                    <p className="mt-1 text-[#526078] dark:text-[#98A2B3]">{issue.explanation}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
                Website Quality Findings ({qualityFindings.length})
              </h2>
            </div>
            {qualityFindings.length === 0 ? (
              <p className="mt-3 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                No SEO, accessibility, or responsive layout defects flagged in this run.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {qualityFindings.slice(0, 6).map((finding) => (
                  <li
                    key={finding.id}
                    className="rounded-lg border border-[#DFE6F2] bg-[#F4F7FC] p-3 text-xs dark:border-[#1E2D4D] dark:bg-[#090F1D]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#101828] dark:text-white">
                        {finding.title}
                      </span>
                      <Badge tone="warning">{finding.category}</Badge>
                    </div>
                    <p className="mt-1 text-[#526078] dark:text-[#98A2B3]">
                      {finding.suggestedFix}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </RevealSection>

        <RevealSection className="rounded-xl border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              Ordered Playwright Execution Steps ({sample.steps.length})
            </h2>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#526078] dark:text-[#98A2B3]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0891B2]" aria-hidden="true" />
              User identity &amp; private screenshot blobs omitted on public sample
            </span>
          </div>
          <ol className="mt-4 space-y-2">
            {sample.steps.map((step) => (
              <li
                key={step.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-[#DFE6F2] bg-[#F4F7FC] px-3.5 py-2.5 text-xs dark:border-[#1E2D4D] dark:bg-[#090F1D]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="font-mono text-[11px] font-semibold text-[#315BDB] tabular-nums">
                    #{step.stepNumber}
                  </span>
                  <span className="truncate font-medium text-[#101828] dark:text-white">
                    {step.description}
                  </span>
                </div>
                <Badge tone={step.status === "PASSED" ? "success" : "danger"}>
                  {step.status}
                </Badge>
              </li>
            ))}
          </ol>
        </RevealSection>
      </div>
    </PublicShell>
  );
}
