import Link from "next/link";
import {
  Accessibility,
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Camera,
  Check,
  FileText,
  Gauge,
  Layers,
  Lock,
  MonitorSmartphone,
  Radio,
  SearchCheck,
  Terminal,
} from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { SitePilotLogo } from "@/components/brand/sitepilot-logo";
import { ThemeToggle } from "@/components/layout/theme-provider";

const FEATURE_BLOCKS = [
  {
    icon: Terminal,
    title: "Isolated Playwright Automation",
    description:
      "Headless Chromium runs in a dedicated worker service—clicking interactive controls, submitting forms, verifying links, and recording real console and network failures.",
  },
  {
    icon: MonitorSmartphone,
    title: "Multi-Viewport Responsive Sweeps",
    description:
      "Tests Desktop (1440×900), Tablet (768×1024), and Mobile (390×844) on every Standard audit to detect horizontal overflow and broken visible images.",
  },
  {
    icon: Gauge,
    title: "Real Browser Web Vitals",
    description:
      "Captures genuine Navigation Timing, DOM Content Loaded, transfer size, Largest Contentful Paint (LCP), and Cumulative Layout Shift (CLS) via PerformanceObserver.",
  },
  {
    icon: Accessibility,
    title: "Automated Accessibility Checks",
    description:
      "Detects missing image alt attributes, unlabeled buttons and form controls, missing HTML language tags, and landmarks—clearly distinguished from full manual WCAG audits.",
  },
  {
    icon: SearchCheck,
    title: "SEO & Document Structure",
    description:
      "Audits title length, meta descriptions, canonical links, heading hierarchy, robots directives, and JSON-LD structured data.",
  },
  {
    icon: FileText,
    title: "Unified PDF, Markdown & JSON Reports",
    description:
      "Every export separates automation execution steps from browser runtime errors and website quality findings, backed by private screenshot evidence.",
  },
];

const WORKFLOW_STAGES = [
  {
    step: "01",
    title: "Inspect DOM & Telemetry",
    body: "Playwright navigates your target URL through SSRF-protected checks and captures visible controls, links, forms, and initial browser timing.",
  },
  {
    step: "02",
    title: "Plan with Gemini AI",
    body: "Gemini generates a safe, selector-grounded Playwright plan tailored to your instructions—with automatic deterministic fallback if unavailable.",
  },
  {
    step: "03",
    title: "Execute & Stream Live",
    body: "Each browser action, link check, and multi-viewport sweep streams live over SSE while screenshots upload to private Vercel Blob storage.",
  },
  {
    step: "04",
    title: "Diagnose & Export",
    body: "Runtime errors and website quality findings are scored transparently, enriched with developer fixes, and exported to PDF, Markdown, or JSON.",
  },
];

export default async function HomePage() {
  const session = await getServerSession();

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-slate-950 dark:bg-[#090d16] dark:text-slate-50">
      {/* Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#090d16]/90">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="SitePilot AI home">
            <SitePilotLogo size="md" />
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium text-slate-600 md:flex dark:text-slate-400">
            <a href="#features" className="transition-colors hover:text-slate-950 dark:hover:text-slate-50">
              Platform
            </a>
            <a href="#workflow" className="transition-colors hover:text-slate-950 dark:hover:text-slate-50">
              How it works
            </a>
            <a href="#monitoring" className="transition-colors hover:text-slate-950 dark:hover:text-slate-50">
              Monitoring
            </a>
            <a href="#reporting" className="transition-colors hover:text-slate-950 dark:hover:text-slate-50">
              Reporting
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {session ? (
              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Open Workspace
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex h-9 items-center rounded-md px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-50"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-blue-700 px-3.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  Start auditing
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#0f1624]/60">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-22">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-800 dark:bg-[#090d16] dark:text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400" aria-hidden="true" />
                Autonomous Playwright Testing &amp; Website Quality Platform
              </div>

              <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.08] dark:text-slate-50">
                Test live websites with real browsers, measured vitals, and verified evidence.
              </h1>

              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
                SitePilot AI combines an isolated Playwright worker with Gemini AI planning to
                execute real user flows, inspect Desktop, Tablet, and Mobile layouts, measure Web
                Vitals, and deliver developer-ready bug reports.
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={session ? "/dashboard" : "/signup"}
                  className="inline-flex h-11 items-center gap-2 rounded-md bg-blue-700 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {session ? "Go to Dashboard" : "Create free account"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                {!session && (
                  <Link
                    href="/login"
                    className="inline-flex h-11 items-center rounded-md border border-slate-200 bg-white px-5 text-sm font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0f1624] dark:text-slate-200 dark:hover:bg-slate-800/70"
                  >
                    Sign in to workspace
                  </Link>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Zero fabricated results
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Live SSE execution stream
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Private Blob screenshots &amp; PDF/MD/JSON exports
                </span>
              </div>
            </div>

            {/* Full Workspace Architecture Preview */}
            <div className="mt-12 overflow-hidden rounded-xl border border-slate-200 bg-[#f8fafc] shadow-sm dark:border-slate-800 dark:bg-[#090d16]">
              {/* Top Window Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-[#0f1624]">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
                  <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
                  <span className="ml-2 font-mono text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    sitepilot-ai / workspace preview
                  </span>
                </div>
                <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-medium text-blue-800 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
                  Playwright · Gemini · Private Blob
                </span>
              </div>

              <div className="grid lg:grid-cols-[210px_1fr]">
                {/* Mini Sidebar Preview */}
                <div className="hidden border-r border-slate-200 bg-white p-3 lg:block dark:border-slate-800 dark:bg-[#0f1624]">
                  <p className="px-2 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Workspace Modules
                  </p>
                  <ul className="space-y-1 text-xs">
                    {[
                      { label: "Overview", icon: Activity, active: true },
                      { label: "Live Monitoring", icon: Radio, active: false },
                      { label: "Website Issues", icon: AlertTriangle, active: false },
                      { label: "Performance", icon: Gauge, active: false },
                      { label: "Responsive Testing", icon: MonitorSmartphone, active: false },
                      { label: "Accessibility & SEO", icon: SearchCheck, active: false },
                      { label: "Reports & Evidence", icon: Camera, active: false },
                    ].map((nav) => {
                      const Icon = nav.icon;
                      return (
                        <li
                          key={nav.label}
                          className={[
                            "flex items-center gap-2 rounded-md px-2.5 py-1.5 font-medium",
                            nav.active
                              ? "bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                              : "text-slate-600 dark:text-slate-400",
                          ].join(" ")}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{nav.label}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Main Workspace Preview Content */}
                <div className="space-y-4 p-4 sm:p-5">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {[
                      { label: "Desktop", dim: "1440×900", status: "PASS" },
                      { label: "Tablet", dim: "768×1024", status: "PASS" },
                      { label: "Mobile", dim: "390×844", status: "AUDITED" },
                    ].map((vp) => (
                      <div
                        key={vp.label}
                        className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-[#0f1624]"
                      >
                        <div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {vp.label}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {vp.dim}
                          </p>
                        </div>
                        <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
                          {vp.status}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-md border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#0f1624]">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        Separated Audit Layers
                      </p>
                      <ul className="mt-2.5 divide-y divide-slate-100 text-xs dark:divide-slate-800">
                        {[
                          ["Automation Steps", "Navigation, clicks, forms & link checks"],
                          ["Browser & Runtime Errors", "Console, exceptions & HTTP 4xx/5xx"],
                          ["Website Quality Findings", "Overflow, alt text, SEO & Web Vitals"],
                        ].map(([k, v]) => (
                          <li key={k} className="flex items-center justify-between gap-3 py-2">
                            <span className="font-medium text-slate-900 dark:text-slate-100">{k}</span>
                            <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">{v}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-col justify-between rounded-md border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#0f1624]">
                      <div>
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Evidence &amp; Export Parity
                        </p>
                        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          Every finding records actual vs. expected measurements, source page URL,
                          and private Blob screenshot artifacts—exported identically to PDF,
                          Markdown, and JSON.
                        </p>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 font-mono text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Lock className="h-3 w-3 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                          User-scoped private storage
                        </span>
                        <span>PDF · MD · JSON</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Platform Capabilities */}
        <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Platform Capabilities
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-slate-50">
              Dedicated workspaces for every quality dimension.
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Inspect issues, performance, responsiveness, accessibility, SEO, screenshots, and
              reports in focused views instead of a single crowded screen.
            </p>
          </div>

          <div className="mt-10 grid overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-3 sm:gap-px dark:border-slate-800 dark:bg-slate-800">
            {FEATURE_BLOCKS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="space-y-2.5 bg-white p-6 dark:bg-[#0f1624]">
                  <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-blue-700 dark:border-slate-800 dark:bg-[#090d16] dark:text-blue-400">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Workflow Pipeline */}
        <section
          id="workflow"
          className="border-y border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#0f1624]/60"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <div className="max-w-2xl space-y-2">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                Audit Workflow
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-slate-50">
                Real browser execution from URL to developer report.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STAGES.map((stage) => (
                <div
                  key={stage.step}
                  className="space-y-2.5 border-t-2 border-slate-200 pt-4 dark:border-slate-800"
                >
                  <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                    {stage.step}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
                    {stage.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {stage.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Monitoring & Reporting */}
        <section id="monitoring" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0f1624]">
              <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                Performance &amp; Responsive Monitoring
              </div>
              <h3 className="text-xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
                Catch layout regressions and slow paints before users do.
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Dedicated Performance and Responsive Testing pages track measured LCP, CLS, DOM
                Content Loaded, transfer size, and Desktop/Tablet/Mobile overflow across your audit
                history—without ever fabricating Lighthouse scores.
              </p>
            </div>

            <div
              id="reporting"
              className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0f1624]"
            >
              <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Reporting &amp; Security Architecture
              </div>
              <h3 className="text-xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
                Built on isolated workers, SSRF guards, and private storage.
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Playwright executes in a dedicated container with private IP blocking, authenticated
                worker callbacks, and private Vercel Blob storage—giving every user isolated audit
                history and downloadable PDF, Markdown, and JSON reports.
              </p>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="border-t border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#0f1624]/60">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-14 sm:flex-row sm:items-center sm:px-6">
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
                Start auditing with real browser evidence.
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Sign in or create an account to open your SitePilot AI workspace.
              </p>
            </div>
            <Link
              href={session ? "/dashboard" : "/signup"}
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-md bg-blue-700 px-5 text-sm font-medium text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {session ? "Open Workspace" : "Get started free"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-[#f8fafc] dark:border-slate-800 dark:bg-[#090d16]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <SitePilotLogo size="sm" />
            <span className="hidden text-slate-300 sm:inline dark:text-slate-700">|</span>
            <span>Autonomous Playwright testing &amp; website quality platform.</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#features" className="hover:text-slate-900 dark:hover:text-slate-100">
              Platform
            </a>
            <a href="#workflow" className="hover:text-slate-900 dark:hover:text-slate-100">
              Workflow
            </a>
            <Link href="/login" className="hover:text-slate-900 dark:hover:text-slate-100">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-slate-900 dark:hover:text-slate-100">
              Sign up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
