import { redirect } from "next/navigation";
import { CheckCircle2, Gauge, MonitorSmartphone, ShieldCheck, Terminal } from "lucide-react";
import { getAIProvider } from "@/ai";
import { getServerSession } from "@/lib/auth";
import { PageTransition } from "@/components/layout/page-transition";
import { RunLauncher } from "@/components/runner/run-launcher";

export const dynamic = "force-dynamic";

const VERIFICATION_GROUPS = [
  {
    icon: Terminal,
    title: "Functional & Runtime Signals",
    items: [
      "Playwright clicks, form inputs, and visible link audits",
      "Console errors, uncaught exceptions, and HTTP >= 400 responses",
    ],
  },
  {
    icon: MonitorSmartphone,
    title: "Multi-Viewport Layout Sweep",
    items: [
      "Desktop (1440×900), Tablet (768×1024), and Mobile (390×844)",
      "Horizontal overflow (px) and broken visible images",
    ],
  },
  {
    icon: Gauge,
    title: "Performance, SEO & Accessibility",
    items: [
      "DOM Content Loaded, transfer size, LCP, and CLS Web Vitals",
      "Title, canonical, headings, alt attributes, and control labels",
    ],
  },
];

export default async function NewAuditPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const aiProvider = getAIProvider();

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-[#DFE6F2] pb-5 dark:border-[#1E2D4D]">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
          Audit Configuration
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-white">
          New Website Audit
        </h1>
        <p className="text-sm text-[#526078] dark:text-[#98A2B3]">
          Configure target URL, primary viewport, audit depth, and optional instructions to
          dispatch a live Playwright worker execution.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)] lg:items-start">
        <RunLauncher aiConfigured={aiProvider.isConfigured()} />

        <aside className="space-y-5 rounded-xl border border-[#DFE6F2] bg-white p-6 shadow-xs dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="flex items-center gap-2 border-b border-[#DFE6F2] pb-4 dark:border-[#1E2D4D]">
            <ShieldCheck
              className="h-4 w-4 text-[#315BDB] dark:text-[#6D8FF5]"
              aria-hidden="true"
            />
            <h2 className="text-xs font-semibold text-[#101828] dark:text-white">
              Standard Audit Verification Scope
            </h2>
          </div>

          <div className="space-y-4">
            {VERIFICATION_GROUPS.map((group) => {
              const Icon = group.icon;
              return (
                <div key={group.title} className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#172033] dark:text-[#E2E8F4]">
                    <Icon
                      className="h-3.5 w-3.5 text-[#315BDB] dark:text-[#6D8FF5]"
                      aria-hidden="true"
                    />
                    <span>{group.title}</span>
                  </div>
                  <ul className="space-y-1.5 pl-5 text-xs text-[#526078] dark:text-[#98A2B3]">
                    {group.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          <div className="rounded-md border border-[#DFE6F2] bg-[#F4F7FC] p-3 text-[11px] leading-relaxed text-[#475467] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#98A2B3]">
            Step screenshots upload to private Vercel Blob storage and remain exportable in PDF,
            Markdown, and JSON reports.
          </div>
        </aside>
      </div>
    </PageTransition>
  );
}
