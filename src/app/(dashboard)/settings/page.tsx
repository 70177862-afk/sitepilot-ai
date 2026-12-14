import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getAIProvider } from "@/ai";
import { getServerSession } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { PageTransition } from "@/components/layout/page-transition";
import { ThemeSelector } from "@/components/layout/theme-provider";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const aiProvider = getAIProvider();

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-slate-200 pb-5 dark:border-slate-800">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          Workspace
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
          Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Manage appearance preferences, workspace configuration, and account shortcuts.
        </p>
      </div>

      {/* Appearance & Theme */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0f1624]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
              Color Theme
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Choose Light, Dark, or follow your operating system preference. Saved locally in your
              browser.
            </p>
          </div>
          <ThemeSelector />
        </div>
      </section>

      {/* Workspace Engine Status */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0f1624]">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
            Execution &amp; AI Configuration
          </h2>
        </div>
        <dl className="divide-y divide-slate-200 text-xs dark:divide-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
            <dt className="text-slate-500 dark:text-slate-400">AI Provider</dt>
            <dd className="flex items-center gap-2 font-mono">
              <span>
                {aiProvider.name} ({aiProvider.model})
              </span>
              <Badge tone={aiProvider.isConfigured() ? "success" : "warning"}>
                {aiProvider.isConfigured() ? "Configured" : "Fallback Only"}
              </Badge>
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
            <dt className="text-slate-500 dark:text-slate-400">Browser Automation</dt>
            <dd className="font-mono text-slate-800 dark:text-slate-200">
              Dedicated Playwright Worker (Desktop / Tablet / Mobile)
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
            <dt className="text-slate-500 dark:text-slate-400">Artifact Storage</dt>
            <dd className="font-mono text-slate-800 dark:text-slate-200">
              Private User-Scoped Storage (OIDC)
            </dd>
          </div>
        </dl>
      </section>

      {/* Quick Links */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/profile"
          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300 dark:border-slate-800 dark:bg-[#0f1624] dark:hover:border-blue-600"
        >
          <div>
            <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">Profile</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              View your name, email, and workspace activity summary.
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
        </Link>
        <Link
          href="/security"
          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-4 transition-colors hover:border-blue-300 dark:border-slate-800 dark:bg-[#0f1624] dark:hover:border-blue-600"
        >
          <div>
            <p className="text-sm font-semibold text-slate-950 dark:text-slate-50">
              Account &amp; Security
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Inspect active session protection, SSRF guards, and private artifact controls.
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
        </Link>
      </div>
    </PageTransition>
  );
}
