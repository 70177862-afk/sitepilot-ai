import type { Metadata } from "next";
import { getServerSession } from "@/lib/auth";
import { PublicShell } from "@/components/public/public-shell";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Acceptable use rules, authorization requirements for target URLs, and service scope for SitePilot AI.",
  alternates: { canonical: "/terms" },
};

export default async function TermsPage() {
  const session = await getServerSession();
  const signedIn = Boolean(session);

  return (
    <PublicShell signedIn={signedIn}>
      <article className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
        <header className="space-y-2 border-b border-[#DFE6F2] pb-6 dark:border-[#1E2D4D]">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0891B2] dark:text-[#22D3EE]">
            Acceptable Use &amp; Scope
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#101828] dark:text-white">
            Terms of Service
          </h1>
          <p className="text-xs text-[#526078] dark:text-[#98A2B3]">
            Last updated: December 17, 2026 · Governing entity &amp; jurisdiction:{" "}
            <span className="font-mono">[Owner confirmation required]</span>
          </p>
        </header>

        <section className="space-y-4 rounded-xl border border-[#DFE6F2] bg-white p-6 text-xs leading-relaxed text-[#475467] dark:border-[#1E2D4D] dark:bg-[#10192E] dark:text-[#CBD5E1]">
          <div>
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              1. Authorized Testing Only
            </h2>
            <p className="mt-1">
              You may only run SitePilot AI audits against websites and web applications you own or
              have explicit permission to test. Automated load abuse, credential stuffing, or
              attempting to probe private/internal networks is prohibited and blocked by SSRF
              controls.
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              2. Accuracy &amp; Automated Audit Scope
            </h2>
            <p className="mt-1">
              SitePilot AI reports real browser observations from Chromium. Automated accessibility
              and SEO checks identify common machine-detectable issues and do not replace a complete
              manual WCAG audit or legal compliance review.
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              3. Availability
            </h2>
            <p className="mt-1">
              The service is provided on an &ldquo;as-is&rdquo; basis subject to worker concurrency
              and target site availability. Sites protected by CAPTCHAs or anti-bot walls may block
              automated Playwright inspection.
            </p>
          </div>
        </section>
      </article>
    </PublicShell>
  );
}
