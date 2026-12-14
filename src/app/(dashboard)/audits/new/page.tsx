import { redirect } from "next/navigation";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { getAIProvider } from "@/ai";
import { getServerSession } from "@/lib/auth";
import { PageTransition } from "@/components/layout/page-transition";
import { RunLauncher } from "@/components/runner/run-launcher";

export const dynamic = "force-dynamic";

export default async function NewAuditPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const aiProvider = getAIProvider();

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-slate-200 pb-5 dark:border-slate-800">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          Audit Configuration
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
          New Website Audit
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Configure your target URL, viewport, depth, and optional natural-language instructions to
          dispatch a live Playwright worker run.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)] lg:items-start">
        <RunLauncher aiConfigured={aiProvider.isConfigured()} />

        <aside className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0f1624]">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
            <ShieldCheck className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
            What Standard Audits Verify
          </div>
          <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-400">
            {[
              "Real Playwright navigation, interactive controls, forms, and link verification",
              "Console errors, uncaught page exceptions, and HTTP 4xx/5xx network failures",
              "Multi-viewport layout sweeps across Desktop (1440×900), Tablet (768×1024), and Mobile (390×844)",
              "Real browser Web Vitals (LCP, CLS, DOM Content Loaded, transfer size)",
              "Automated accessibility checks and SEO metadata verification",
              "Private Vercel Blob screenshots and downloadable PDF, Markdown, and JSON reports",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </PageTransition>
  );
}
