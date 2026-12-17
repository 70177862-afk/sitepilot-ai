import Link from "next/link";
import { redirect } from "next/navigation";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { getServerSession } from "@/lib/auth";
import { SitePilotLogo } from "@/components/brand/sitepilot-logo";
import { ThemeToggle } from "@/components/layout/theme-provider";

export const dynamic = "force-dynamic";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession();
  if (session) {
    redirect("/dashboard");
  }

  return (
    <div className="grid min-h-screen bg-[#F5F7FB] lg:grid-cols-[1fr_1.05fr] dark:bg-[#0B1120]">
      {/* Brand Context Pane (Desktop) */}
      <div className="hidden flex-col justify-between border-r border-[#1E2B4A] bg-[#101828] p-10 text-white lg:flex">
        <Link href="/" aria-label="SitePilot AI home">
          <SitePilotLogo size="md" tone="dark" animated />
        </Link>

        <div className="max-w-md space-y-6">
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Automated browser testing built for engineering teams.
          </h1>
          <p className="text-sm leading-relaxed text-[#98A2B3]">
            Execute Playwright audits against live websites, inspect Desktop, Tablet, and Mobile
            responsiveness, capture real Web Vitals, and export developer-ready reports.
          </p>
          <ul className="space-y-3 border-t border-[#1E2B4A] pt-6 text-xs text-[#CBD5E1]">
            {[
              "Dedicated Playwright worker with SSRF protection and live SSE updates",
              "Gemini AI planning & analysis with automatic deterministic fallback",
              "Private user-scoped screenshot storage and PDF / Markdown / JSON exports",
            ].map((point) => (
              <li key={point} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6D8FF5]" aria-hidden="true" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="font-mono text-[11px] text-[#667085]">
          SitePilot AI · Autonomous Website Testing Platform
        </p>
      </div>

      {/* Form Pane */}
      <div className="relative flex flex-col items-center justify-center px-4 py-12 sm:px-8">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>

        <div className="mb-8 lg:hidden">
          <Link href="/" aria-label="SitePilot AI home">
            <SitePilotLogo size="md" />
          </Link>
        </div>

        <div className="w-full max-w-[404px] rounded-xl border border-[#E3E8F0] bg-white p-7 shadow-xs dark:border-[#1E2B4A] dark:bg-[#111C35]">
          {children}
        </div>
      </div>
    </div>
  );
}
