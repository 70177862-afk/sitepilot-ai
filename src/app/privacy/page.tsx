import type { Metadata } from "next";
import { getServerSession } from "@/lib/auth";
import { PublicShell } from "@/components/public/public-shell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How SitePilot AI handles account credentials, audit target URLs, Playwright screenshots, and third-party processors.",
  alternates: { canonical: "/privacy" },
};

export default async function PrivacyPage() {
  const session = await getServerSession();
  const signedIn = Boolean(session);

  return (
    <PublicShell signedIn={signedIn}>
      <article className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
        <header className="space-y-2 border-b border-[#DFE6F2] pb-6 dark:border-[#1E2D4D]">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0891B2] dark:text-[#22D3EE]">
            Privacy &amp; Data Handling
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#101828] dark:text-white">
            Privacy Policy
          </h1>
          <p className="text-xs text-[#526078] dark:text-[#98A2B3]">
            Last updated: December 17, 2026 · Controller entity &amp; DPO contact:{" "}
            <span className="font-mono">[Owner confirmation required]</span>
          </p>
        </header>

        <section className="space-y-4 rounded-xl border border-[#DFE6F2] bg-white p-6 text-xs leading-relaxed text-[#475467] dark:border-[#1E2D4D] dark:bg-[#10192E] dark:text-[#CBD5E1]">
          <div>
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              1. Information We Collect
            </h2>
            <p className="mt-1">
              When you register, SitePilot AI stores your name, email address, and a securely hashed
              password via Better Auth in PostgreSQL. When you launch an audit, we store the target
              URL, optional testing instructions, and the resulting execution steps, telemetry, and
              quality findings.
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              2. Screenshots &amp; Private Storage
            </h2>
            <p className="mt-1">
              Browser screenshots captured by the Playwright worker are uploaded to private Vercel
              Blob storage and referenced via authenticated API routes that verify ownership against
              your user session.
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              3. Infrastructure &amp; Third-Party Processors
            </h2>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              <li>Vercel — web application hosting and private Blob artifact storage.</li>
              <li>Neon PostgreSQL — persistent database storage for accounts and audit runs.</li>
              <li>Railway — isolated containerized Playwright browser worker execution.</li>
              <li>
                Google Gemini API — optional AI test-plan generation and run analysis when
                configured (with deterministic local fallback when unavailable).
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
              4. Security Controls &amp; Limitations
            </h2>
            <p className="mt-1">
              Requests are validated against SSRF rules (blocking localhost and private/reserved IP
              ranges), sessions use HTTP-only cookies, and every run/export endpoint enforces strict
              user ownership checks. Formal compliance certifications (such as SOC 2 or ISO 27001)
              are not claimed.
            </p>
          </div>
        </section>
      </article>
    </PublicShell>
  );
}
