import type { Metadata } from "next";
import Link from "next/link";
import { Mail, ShieldAlert } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { buildPublicMetadata } from "@/lib/seo";
import { PublicShell } from "@/components/public/public-shell";

export const metadata: Metadata = buildPublicMetadata({
  title: "Contact",
  description:
    "Support, security reporting, and repository channels for SitePilot AI.",
  path: "/contact",
});

export default async function ContactPage() {
  const session = await getServerSession();
  const signedIn = Boolean(session);

  return (
    <PublicShell signedIn={signedIn}>
      <section className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
        <div className="space-y-2 border-b border-[#DFE6F2] pb-6 dark:border-[#1E2D4D]">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#0891B2] dark:text-[#22D3EE]">
            Contact &amp; Support
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#101828] dark:text-white">
            Reach the SitePilot AI maintainer
          </h1>
          <p className="text-sm text-[#526078] dark:text-[#98A2B3]">
            Use our public project repository for bug reports or await owner-confirmed support
            contact details below.
          </p>
        </div>

        <div className="space-y-4 rounded-xl border border-[#DFE6F2] bg-white p-6 dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-4 w-4 text-[#315BDB]" aria-hidden="true" />
            <div className="space-y-1 text-xs">
              <h2 className="font-semibold text-[#101828] dark:text-white">
                Support &amp; Issue Reporting
              </h2>
              <p className="text-[#526078] dark:text-[#98A2B3]">
                Direct email support is not configured for this environment. For bug reports,
                feature feedback, or operational inquiries, please open an issue on the project
                repository:
              </p>
              <p className="text-[#526078] dark:text-[#98A2B3]">
                <a
                  href="https://github.com/70177862-afk/sitepilot-ai/issues"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[#315BDB] underline-offset-4 hover:underline dark:text-[#6D8FF5]"
                >
                  github.com/70177862-afk/sitepilot-ai/issues
                </a>
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 border-t border-[#DFE6F2] pt-4 dark:border-[#1E2D4D]">
            <ShieldAlert className="mt-0.5 h-4 w-4 text-[#0891B2]" aria-hidden="true" />
            <div className="space-y-1 text-xs">
              <h2 className="font-semibold text-[#101828] dark:text-white">
                Account &amp; Password Assistance
              </h2>
              <p className="text-[#526078] dark:text-[#98A2B3]">
                Automated transactional email delivery (SMTP/Resend) is not enabled in this
                environment. If you lose access to a test account, please create a new workspace
                account or request manual assistance from the project owner.
              </p>
              <Link
                href="/login"
                className="inline-block pt-1 font-medium text-[#315BDB] hover:underline dark:text-[#6D8FF5]"
              >
                Return to Sign in
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
