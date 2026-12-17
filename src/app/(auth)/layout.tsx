import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, Lock, MonitorSmartphone, ShieldCheck } from "lucide-react";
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
    <div className="grid min-h-screen bg-[#F4F7FC] lg:grid-cols-[1.05fr_1fr] dark:bg-[#090F1D]">
      {/* Brand Architecture Panel (Desktop) */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[#1E2D4D] bg-[#101828] p-10 text-white lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:40px_40px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(49,91,219,0.28),rgba(8,145,178,0.12)_50%,transparent_75%)]"
        />

        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" aria-label="SitePilot AI home">
            <SitePilotLogo size="md" tone="dark" animated />
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2D426E] bg-[#172554]/80 px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#22D3EE]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE]" aria-hidden="true" />
            Playwright + Gemini
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="space-y-3">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#22D3EE]">
              Quality Engineering Workspace
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Verify live web applications with real browser telemetry.
            </h1>
            <p className="text-sm leading-relaxed text-[#CBD5E1]">
              Dispatch isolated Chromium audits, monitor live SSE execution, separate runtime errors
              from quality findings, and export PDF, Markdown, and JSON reports.
            </p>
          </div>

          {/* Architectural Summary Card */}
          <div className="space-y-3 rounded-xl border border-[#2D426E]/80 bg-[#172554]/55 p-5 backdrop-blur-xs">
            <div className="grid grid-cols-3 gap-2 text-center font-mono text-[11px]">
              {[
                { label: "Desktop", dim: "1440×900" },
                { label: "Tablet", dim: "768×1024" },
                { label: "Mobile", dim: "390×844" },
              ].map((vp) => (
                <div
                  key={vp.label}
                  className="rounded-md border border-[#2D426E] bg-[#101828]/80 px-2 py-2"
                >
                  <p className="font-semibold text-white">{vp.label}</p>
                  <p className="text-[10px] text-[#94A3B3]">{vp.dim}</p>
                </div>
              ))}
            </div>

            <ul className="space-y-2 border-t border-[#2D426E]/70 pt-3 text-xs text-[#CBD5E1]">
              <li className="flex items-center gap-2">
                <MonitorSmartphone className="h-3.5 w-3.5 shrink-0 text-[#22D3EE]" aria-hidden="true" />
                <span>Multi-viewport overflow, Web Vitals (LCP/CLS), SEO &amp; A11y</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#22D3EE]" aria-hidden="true" />
                <span>SSRF private-network guards &amp; isolated Railway worker</span>
              </li>
              <li className="flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 shrink-0 text-[#22D3EE]" aria-hidden="true" />
                <span>Private OIDC Vercel Blob screenshot artifacts</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-[#1E2D4D] pt-4 text-[11px] text-[#94A3B3]">
          <span className="font-mono">SitePilot AI</span>
          <span className="inline-flex items-center gap-1.5">
            <Check className="h-3 w-3 text-[#22D3EE]" aria-hidden="true" />
            Better Auth Session Security
          </span>
        </div>
      </div>

      {/* Form Pane */}
      <div className="relative flex flex-col items-center justify-center px-4 py-12 sm:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(49,91,219,0.06),transparent_55%)] dark:bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.05),transparent_55%)]"
        />
        <div className="absolute top-4 right-4 z-10">
          <ThemeToggle />
        </div>

        <div className="relative z-10 mb-8 lg:hidden">
          <Link href="/" aria-label="SitePilot AI home">
            <SitePilotLogo size="md" />
          </Link>
        </div>

        <div className="relative z-10 w-full max-w-[420px] rounded-xl border border-[#DFE6F2] bg-white p-8 shadow-[0_14px_40px_-24px_rgba(16,24,40,0.22)] dark:border-[#1E2D4D] dark:bg-[#10192E]">
          {children}
        </div>
      </div>
    </div>
  );
}
