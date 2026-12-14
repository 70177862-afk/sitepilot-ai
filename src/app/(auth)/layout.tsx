import Link from "next/link";
import { redirect } from "next/navigation";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { getServerSession } from "@/lib/auth";
import { SitePilotLogo } from "@/components/brand/sitepilot-logo";

export const dynamic = "force-dynamic";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession();
  if (session) {
    redirect("/dashboard");
  }

  return (
    <div className="grid min-h-screen bg-[#f7f8fa] lg:grid-cols-[1fr_1.05fr] dark:bg-[#0b0e14]">
      {/* Brand Context Pane (Desktop) */}
      <div className="hidden flex-col justify-between border-r border-slate-800 bg-slate-950 p-10 text-slate-50 lg:flex">
        <Link href="/" aria-label="SitePilot AI home">
          <span className="inline-flex items-center gap-2.5 select-none">
            <svg viewBox="0 0 32 32" fill="none" className="h-8 w-8 shrink-0" aria-hidden="true">
              <rect width="32" height="32" rx="7" fill="#F8FAFC" />
              <rect
                x="4.75"
                y="5.75"
                width="22.5"
                height="20.5"
                rx="3.25"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <line x1="5.5" y1="10.5" x2="26.5" y2="10.5" stroke="#CBD5E1" strokeWidth="1.25" />
              <circle cx="8" cy="8.1" r="1" fill="#94A3B8" />
              <circle cx="11" cy="8.1" r="1" fill="#94A3B8" />
              <path d="M11 21.5L15.4 13.8L21.5 16.5L16.3 18.2L14.3 22.8L11 21.5Z" fill="#2563EB" />
            </svg>
            <span className="inline-flex items-baseline gap-1 text-[15px] font-semibold tracking-tight">
              <span className="text-white">SitePilot</span>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-400">
                AI
              </span>
            </span>
          </span>
        </Link>

        <div className="max-w-md space-y-6">
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Automated browser testing built for real engineering teams.
          </h1>
          <p className="text-sm leading-relaxed text-slate-400">
            Execute Playwright audits against live websites, inspect Desktop, Tablet, and Mobile
            responsiveness, capture real Web Vitals, and export developer-ready reports.
          </p>
          <ul className="space-y-3 border-t border-slate-800 pt-6 text-xs text-slate-300">
            {[
              "Dedicated Playwright worker with SSRF protection and live SSE updates",
              "Gemini AI planning & analysis with automatic deterministic fallback",
              "Private user-scoped screenshot storage and PDF / Markdown / JSON exports",
            ].map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="font-mono text-[11px] text-slate-500">
          SitePilot AI · Autonomous Website Testing Platform
        </p>
      </div>

      {/* Form Pane */}
      <div className="flex flex-col items-center justify-center px-4 py-12 sm:px-8">
        <div className="mb-8 lg:hidden">
          <Link href="/" aria-label="SitePilot AI home">
            <SitePilotLogo size="md" />
          </Link>
        </div>

        <div className="w-full max-w-[400px] rounded-lg border border-slate-200 bg-white p-7 shadow-xs dark:border-slate-800 dark:bg-[#111622]">
          {children}
        </div>
      </div>
    </div>
  );
}
