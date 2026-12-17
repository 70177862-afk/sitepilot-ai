import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileCode2, FileSpreadsheet, FileText, ShieldAlert } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { buildPublicMetadata } from "@/lib/seo";
import { PublicShell } from "@/components/public/public-shell";
import { HeroItem, HeroStagger, RevealSection } from "@/components/layout/motion-primitives";

export const metadata: Metadata = buildPublicMetadata({
  title: "Reporting & Exports",
  description:
    "Executive PDF reports, developer Markdown summaries, and structured JSON telemetry exports with private Vercel Blob screenshot evidence.",
  path: "/reporting",
});

export default async function ReportingPage() {
  const session = await getServerSession();
  const signedIn = Boolean(session);

  return (
    <PublicShell signedIn={signedIn}>
      <section className="border-b border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#10192E]/40">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-18">
          <HeroStagger className="max-w-2xl space-y-4">
            <HeroItem>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
                Reporting &amp; Exports
              </p>
            </HeroItem>
            <HeroItem>
              <h1 className="text-3xl font-bold tracking-tight text-[#101828] sm:text-4xl dark:text-white">
                Consistent evidence across dashboard, PDF, Markdown, and JSON.
              </h1>
            </HeroItem>
            <HeroItem>
              <p className="text-base leading-relaxed text-[#475467] dark:text-[#98A2B3]">
                Passing automation steps never obscure layout overflow, accessibility gaps, or slow
                Web Vitals. Every report separates runtime errors from quality findings.
              </p>
            </HeroItem>
          </HeroStagger>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
        <RevealSection className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: FileText,
              title: "Executive PDF Reports",
              body: "Includes health score, coverage breakdown (Passed / Failed / Skipped / Unavailable / N/A), AI provider status, runtime errors, quality findings, and embedded step screenshots.",
            },
            {
              icon: FileSpreadsheet,
              title: "Developer Markdown",
              body: "Clean structured tables ready for GitHub pull requests, issue trackers, and engineering post-mortems with full reproduction steps.",
            },
            {
              icon: FileCode2,
              title: "Programmatic JSON",
              body: "Complete structured schema containing issueCounts, qualityFindings, telemetrySummary, aiStatus, and step artifact references.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="space-y-2.5 rounded-lg border border-[#DFE6F2] bg-white p-6 dark:border-[#1E2D4D] dark:bg-[#10192E]"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#DFE6F2] bg-[#F4F7FC] text-[#315BDB] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#6D8FF5]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
                  {item.title}
                </h2>
                <p className="text-xs leading-relaxed text-[#526078] dark:text-[#98A2B3]">
                  {item.body}
                </p>
              </div>
            );
          })}
        </RevealSection>

        <RevealSection className="mt-8 grid gap-5 rounded-lg border border-[#DFE6F2] bg-white p-6 md:grid-cols-2 dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#101828] dark:text-white">
              <ShieldAlert className="h-4 w-4 text-[#315BDB] dark:text-[#6D8FF5]" aria-hidden="true" />
              Honest Scoring &amp; AI Attribution
            </div>
            <p className="text-xs leading-relaxed text-[#526078] dark:text-[#98A2B3]">
              Incomplete workflows, skipped checks, unchecked links, responsive overflow, and missing
              alt text all penalize the health score accurately. Every report also states whether
              Gemini generated the analysis live or deterministic fallback ran.
            </p>
          </div>
          <div className="flex flex-col justify-between gap-4 border-t border-[#DFE6F2] pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6 dark:border-[#1E2D4D]">
            <ul className="space-y-1.5 text-xs text-[#475467] dark:text-[#CBD5E1]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Actual vs. Expected values on every quality finding
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                User-authenticated downloads only
              </li>
            </ul>
            <div>
              <Link
                href={signedIn ? "/reports" : "/signup"}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#315BDB] px-4 text-xs font-medium text-white hover:bg-[#244BC5] dark:bg-[#4C74F0] dark:hover:bg-[#3B63DF]"
              >
                {signedIn ? "Open Reports Center" : "Get Started"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </RevealSection>
      </section>
    </PublicShell>
  );
}
