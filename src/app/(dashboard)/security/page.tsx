import { redirect } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { formatUtcTimestamp } from "@/lib/date-format";
import { Badge } from "@/components/ui/badge";
import { PageTransition } from "@/components/layout/page-transition";
import { ChangePasswordCard } from "@/components/security/change-password-card";

export const dynamic = "force-dynamic";

export default async function AccountSecurityPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-[#DFE6F2] pb-5 dark:border-[#1E2D4D]">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
          Workspace
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-slate-50">
          Account &amp; Security
        </h1>
        <p className="text-sm text-[#475467] dark:text-[#98A2B3]">
          Active session metadata and platform-level isolation controls protecting your audits and
          artifacts.
        </p>
      </div>

      <section className="overflow-hidden rounded-lg border border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#10192E]">
        <div className="flex items-center justify-between border-b border-[#DFE6F2] px-5 py-3.5 dark:border-[#1E2D4D]">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#315BDB] dark:text-[#6D8FF5]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#101828] dark:text-slate-50">
              Active Session
            </h2>
          </div>
          <Badge tone="success">Authenticated</Badge>
        </div>
        <dl className="divide-y divide-[#DFE6F2] text-xs dark:divide-[#1E2D4D]">
          <div className="flex flex-wrap justify-between gap-2 px-5 py-3.5">
            <dt className="text-[#526078] dark:text-[#98A2B3]">Authentication Provider</dt>
            <dd className="font-mono text-[#172033] dark:text-slate-100">
              Better Auth (HTTP-only session cookie)
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 px-5 py-3.5">
            <dt className="text-[#526078] dark:text-[#98A2B3]">Session Expires</dt>
            <dd className="font-mono text-[#172033] dark:text-slate-100">
              {formatUtcTimestamp(session.session.expiresAt)}
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 px-5 py-3.5">
            <dt className="text-[#526078] dark:text-[#98A2B3]">Signed-in Account</dt>
            <dd className="font-mono text-[#172033] dark:text-slate-100">{session.user.email}</dd>
          </div>
        </dl>
      </section>

      <ChangePasswordCard />

      <section className="overflow-hidden rounded-lg border border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#10192E]">
        <div className="flex items-center gap-2 border-b border-[#DFE6F2] px-5 py-3.5 dark:border-[#1E2D4D]">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-[#101828] dark:text-slate-50">
            Active Platform Protections
          </h2>
        </div>
        <ul className="divide-y divide-[#DFE6F2] text-xs dark:divide-[#1E2D4D]">
          {[
            ["User-Scoped Isolation", "All runs, screenshots, SSE streams, and report downloads require matching user ownership."],
            ["SSRF & Private Network Blocking", "Target URLs resolve and reject private IPv4/IPv6 ranges, loopback hosts, and embedded credentials."],
            ["Private Artifact Storage", "Screenshots upload to private Vercel Blob storage via OIDC and are served only through authenticated proxy routes."],
            ["Origin Validation", "Dynamic trusted-origin verification protects authentication routes against cross-site request forgery."],
          ].map(([title, desc]) => (
            <li key={title} className="px-5 py-3.5">
              <p className="font-semibold text-[#172033] dark:text-slate-100">{title}</p>
              <p className="mt-0.5 text-[#475467] dark:text-[#98A2B3]">{desc}</p>
            </li>
          ))}
        </ul>
      </section>
    </PageTransition>
  );
}
