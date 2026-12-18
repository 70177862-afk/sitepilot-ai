import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Layers, ShieldCheck, Terminal } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { buildPublicMetadata } from "@/lib/seo";
import { PublicShell } from "@/components/public/public-shell";

export const metadata: Metadata = buildPublicMetadata({
  title: "About",
  description:
    "How SitePilot AI executes real Playwright browser audits, separates runtime errors from quality findings, and preserves evidence integrity.",
  path: "/about",
});

export default async function AboutPage() {
  const session = await getServerSession();
  const signedIn = Boolean(session);

  return (
    <PublicShell signedIn={signedIn}>
      <section className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
        <div className="space-y-3 border-b border-[#DFE6F2] pb-6 dark:border-[#1E2D4D]">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0891B2] dark:text-[#22D3EE]">
            About SitePilot AI
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#101828] dark:text-white">
            Browser testing built on verifiable evidence
          </h1>
          <p className="text-sm leading-relaxed text-[#526078] dark:text-[#98A2B3]">
            SitePilot AI combines Playwright browser automation, structured AI planning, and real
            Chromium telemetry so engineering teams never have to rely on fabricated audit scores.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Terminal,
              title: "Isolated Worker Execution",
              body: "Audits run inside a dedicated containerized Playwright service on Railway rather than serverless request handlers.",
            },
            {
              icon: Layers,
              title: "Evidence-Backed Reporting",
              body: "Every reported issue, timing measurement, and responsive defect corresponds directly to captured browser telemetry or DOM checks.",
            },
            {
              icon: ShieldCheck,
              title: "Private Artifact Storage",
              body: "Step screenshots are persisted to private Vercel Blob storage and served strictly to the authenticated run owner.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]"
              >
                <Icon className="h-5 w-5 text-[#315BDB]" aria-hidden="true" />
                <h2 className="mt-3 text-sm font-semibold text-[#101828] dark:text-white">
                  {item.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#526078] dark:text-[#98A2B3]">
                  {item.body}
                </p>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-[#DFE6F2] bg-white p-6 dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
            Project Attribution &amp; Architecture
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#526078] dark:text-[#98A2B3]">
            Created and engineered by <strong className="font-semibold text-[#101828] dark:text-white">Ahmad Raza</strong>{" "}
            as a full-stack web quality engineering project. Every test score, console error, and
            responsive measurement comes directly from live Chromium execution without simulated
            telemetry.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/sample-report"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#315BDB] px-4 text-xs font-semibold text-white hover:bg-[#244BC5]"
            >
              Inspect Sample Report
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-9 items-center rounded-md border border-[#DFE6F2] px-4 text-xs font-medium text-[#101828] hover:bg-[#F4F7FC] dark:border-[#1E2D4D] dark:text-white dark:hover:bg-[#172554]"
            >
              Contact
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
