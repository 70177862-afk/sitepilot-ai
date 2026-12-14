import { redirect } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { formatUtcTimestamp } from "@/lib/date-format";
import { Badge } from "@/components/ui/badge";
import { PageTransition } from "@/components/layout/page-transition";

export const dynamic = "force-dynamic";

export default async function AccountSecurityPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-slate-200 pb-5 dark:border-slate-800">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          Workspace
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
          Account &amp; Security
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Active session metadata and platform-level isolation controls protecting your audits and
          artifacts.
        </p>
      </div>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0f1624]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
              Active Session
            </h2>
          </div>
          <Badge tone="success">Authenticated</Badge>
        </div>
        <dl className="divide-y divide-slate-200 text-xs dark:divide-slate-800">
          <div className="flex flex-wrap justify-between gap-2 px-5 py-3.5">
            <dt className="text-slate-500 dark:text-slate-400">Authentication Provider</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100">
              Better Auth (HTTP-only session cookie)
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 px-5 py-3.5">
            <dt className="text-slate-500 dark:text-slate-400">Session Expires</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100">
              {formatUtcTimestamp(session.session.expiresAt)}
            </dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 px-5 py-3.5">
            <dt className="text-slate-500 dark:text-slate-400">Signed-in Account</dt>
            <dd className="font-mono text-slate-900 dark:text-slate-100">{session.user.email}</dd>
          </div>
        </dl>
      </section>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0f1624]">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
            Active Platform Protections
          </h2>
        </div>
        <ul className="divide-y divide-slate-200 text-xs dark:divide-slate-800">
          {[
            ["User-Scoped Isolation", "All runs, screenshots, SSE streams, and report downloads require matching user ownership."],
            ["SSRF & Private Network Blocking", "Target URLs resolve and reject private IPv4/IPv6 ranges, loopback hosts, and embedded credentials."],
            ["Private Artifact Storage", "Screenshots upload to private Vercel Blob storage via OIDC and are served only through authenticated proxy routes."],
            ["Origin Validation", "Dynamic trusted-origin verification protects authentication routes against cross-site request forgery."],
          ].map(([title, desc]) => (
            <li key={title} className="px-5 py-3.5">
              <p className="font-semibold text-slate-900 dark:text-slate-100">{title}</p>
              <p className="mt-0.5 text-slate-600 dark:text-slate-400">{desc}</p>
            </li>
          ))}
        </ul>
      </section>
    </PageTransition>
  );
}
