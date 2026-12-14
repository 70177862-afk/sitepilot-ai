import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Check,
  FileText,
  Gauge,
  Globe,
  Layers,
  Lock,
  MonitorSmartphone,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { SitePilotLogo } from "@/components/brand/sitepilot-logo";

const CAPABILITIES = [
  {
    icon: Terminal,
    title: "Real Playwright Execution",
    description:
      "A dedicated headless Chromium worker navigates live pages, clicks controls, fills forms, verifies links, and captures real runtime errors.",
  },
  {
    icon: MonitorSmartphone,
    title: "Multi-Viewport Responsiveness",
    description:
      "Every Standard audit tests Desktop (1440×900), Tablet (768×1024), and Mobile (390×844) to catch horizontal overflow and broken images.",
  },
  {
    icon: Gauge,
    title: "Measured Web Vitals & Timing",
    description:
      "Collects genuine browser Navigation Timing, DOM Content Loaded, transfer size, LCP, and CLS directly from PerformanceObserver.",
  },
  {
    icon: ShieldCheck,
    title: "SEO & Automated Accessibility",
    description:
      "Audits meta descriptions, canonical links, heading hierarchy, HTML lang, missing image alt text, unlabeled controls, and landmarks.",
  },
  {
    icon: Activity,
    title: "Live SSE Execution Monitoring",
    description:
      "Watch each stage stream in real time—from DOM inspection and Gemini planning to step-by-step browser screenshots and cancellation.",
  },
  {
    icon: FileText,
    title: "Consistent Developer Reports",
    description:
      "Export structured PDF, Markdown, and JSON reports with separated runtime errors, quality findings, screenshots, and fix guidance.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Inspect live DOM",
    detail:
      "Playwright loads your URL over SSRF-protected transport, capturing visible interactive controls, links, forms, and initial telemetry.",
  },
  {
    step: "02",
    title: "Generate safe test plan",
    detail:
      "Gemini produces a bounded, selector-grounded execution plan—with automatic deterministic fallback if the AI provider is unavailable.",
  },
  {
    step: "03",
    title: "Execute & capture evidence",
    detail:
      "The worker runs each step, verifies links, sweeps Desktop/Tablet/Mobile viewports, and uploads step screenshots to private Blob storage.",
  },
  {
    step: "04",
    title: "Analyze & export reports",
    detail:
      "Runtime errors and website quality findings are separated, scored transparently, enriched with developer fixes, and ready to export.",
  },
];

export default async function HomePage() {
  const session = await getServerSession();

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8fa] text-slate-950 dark:bg-[#0b0e14] dark:text-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#0b0e14]/90">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="SitePilot AI home">
            <SitePilotLogo size="md" />
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-slate-600 md:flex dark:text-slate-400">
            <a href="#capabilities" className="transition-colors hover:text-slate-950 dark:hover:text-slate-50">
              Capabilities
            </a>
            <a href="#workflow" className="transition-colors hover:text-slate-950 dark:hover:text-slate-50">
              How it works
            </a>
            <a href="#reporting" className="transition-colors hover:text-slate-950 dark:hover:text-slate-50">
              Reporting
            </a>
          </nav>

          <div className="flex items-center gap-2">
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
                  Get started
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#111622]/60">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:py-22">
            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400" aria-hidden="true" />
                Playwright Browser Automation + Gemini AI Analysis
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.1] dark:text-slate-50">
                Autonomous website testing grounded in real browser evidence.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
                Point SitePilot AI at any public web application. An isolated Playwright worker
                executes real browser workflows, measures Web Vitals and multi-viewport layouts,
                captures private screenshot evidence, and produces developer-ready bug reports.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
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
                    className="inline-flex h-11 items-center rounded-md border border-slate-200 bg-white px-5 text-sm font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#111622] dark:text-slate-200 dark:hover:bg-slate-800/70"
                  >
                    Sign in to workspace
                  </Link>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Zero fabricated metrics
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  Private Blob screenshots
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  PDF, Markdown &amp; JSON exports
                </span>
              </div>
            </div>

            {/* Structured Product Inspector Preview */}
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-[#f7f8fa] shadow-sm dark:border-slate-800 dark:bg-[#0b0e14]">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-[#111622]">
                <div className="flex items-center gap-2">
                  <Globe className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span className="font-mono text-xs font-medium text-slate-800 dark:text-slate-200">
                    Audit Inspector Preview
                  </span>
                </div>
                <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-medium text-blue-800 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
                  STANDARD · LIVE SSE
                </span>
              </div>

              <div className="space-y-3 p-4">
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "Desktop", dim: "1440×900", status: "PASS", ok: true },
                    { label: "Tablet", dim: "768×1024", status: "PASS", ok: true },
                    { label: "Mobile", dim: "390×844", status: "CHECKED", ok: true },
                  ].map((vp) => (
                    <div
                      key={vp.label}
                      className="rounded-md border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-[#111622]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                          {vp.label}
                        </span>
                        <span className="font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                          {vp.status}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {vp.dim}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-md border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#111622]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Separated Audit Signals
                  </p>
                  <ul className="mt-2 divide-y divide-slate-100 text-xs dark:divide-slate-800/80">
                    {[
                      { name: "Automation Steps", meta: "Playwright navigation, clicks, forms & link checks" },
                      { name: "Browser & Runtime Errors", meta: "Console errors, uncaught exceptions, HTTP 4xx/5xx" },
                      { name: "Website Quality Findings", meta: "Overflow, missing alt, SEO metadata, LCP/CLS" },
                    ].map((row) => (
                      <li key={row.name} className="flex items-center justify-between gap-3 py-2">
                        <span className="font-medium text-slate-900 dark:text-slate-100">{row.name}</span>
                        <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {row.meta}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-[#111622] dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    <Lock className="h-3 w-3 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                    Private Blob screenshots
                  </span>
                  <span className="font-mono">Export: PDF · MD · JSON</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Matrix */}
        <section id="capabilities" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Capabilities
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-slate-50">
              Built for engineering teams that need verifiable QA signal.
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Every measurement comes directly from headless Chromium execution—never synthetic
              scores or unverified guesses.
            </p>
          </div>

          <div className="mt-10 grid overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-3 lg:gap-px sm:gap-px dark:border-slate-800 dark:bg-slate-800">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="space-y-2.5 bg-white p-6 dark:bg-[#111622]"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-blue-700 dark:border-slate-800 dark:bg-slate-900 dark:text-blue-400">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
                    {cap.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {cap.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Workflow Pipeline */}
        <section
          id="workflow"
          className="border-y border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#111622]/60"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <div className="max-w-2xl space-y-2">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                How It Works
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-slate-50">
                From URL to evidence-backed audit report in four stages.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="space-y-2.5 border-t-2 border-slate-200 pt-4 dark:border-slate-800"
                >
                  <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                    {item.step}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Reporting & Security */}
        <section id="reporting" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
            <div className="space-y-3">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                Reporting &amp; Governance
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-slate-50">
                Clear separation between automation steps and real defects.
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Passing browser actions never hide genuine mobile horizontal overflow, missing alt
                attributes, or slow Web Vitals. Every finding records its category, severity, actual
                measurement, expected baseline, and reproduction evidence consistently across the
                dashboard and exported reports.
              </p>
            </div>

            <div className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#111622]">
              {[
                {
                  icon: Layers,
                  title: "SSRF-Protected Worker Architecture",
                  body: "Blocks private/loopback IP ranges and runs Playwright in a dedicated container separate from your web application.",
                },
                {
                  icon: Lock,
                  title: "User-Scoped Private Evidence",
                  body: "Every test run, screenshot artifact, and report download is strictly authorized to the owning authenticated user.",
                },
                {
                  icon: FileText,
                  title: "PDF, Markdown & JSON Parity",
                  body: "Share executive PDFs with stakeholders, commit Markdown summaries to PRs, or ingest structured JSON into CI pipelines.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex gap-3.5 p-5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {item.body}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="border-t border-slate-200/90 bg-white dark:border-slate-800/90 dark:bg-[#111622]/60">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-14 sm:flex-row sm:items-center sm:px-6">
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
                Ready to run your next autonomous website audit?
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Create an account to launch Playwright audits, monitor live progress, and export
                evidence-backed reports.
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
      <footer className="border-t border-slate-200 bg-[#f7f8fa] dark:border-slate-800 dark:bg-[#0b0e14]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <SitePilotLogo size="sm" />
            <span className="hidden text-slate-300 sm:inline dark:text-slate-700">|</span>
            <span>Autonomous Playwright testing &amp; website quality monitoring.</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#capabilities" className="hover:text-slate-900 dark:hover:text-slate-100">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-slate-900 dark:hover:text-slate-100">
              Workflow
            </a>
            <Link href="/login" className="hover:text-slate-900 dark:hover:text-slate-100">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
