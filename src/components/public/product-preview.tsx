"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  FileText,
  Gauge,
  Globe,
  MonitorSmartphone,
  Plus,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { EASE_PREMIUM } from "@/components/layout/motion-primitives";

type PreviewTab = "overview" | "new-audit" | "monitoring" | "issues";

const TABS: Array<{ id: PreviewTab; label: string; icon: typeof Activity }> = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "new-audit", label: "New Audit", icon: Plus },
  { id: "monitoring", label: "Live Monitoring", icon: Radio },
  { id: "issues", label: "Website Issues", icon: AlertTriangle },
];

export function ProductPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("overview");

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, delay: 0.14, ease: EASE_PREMIUM }}
      className="overflow-hidden rounded-xl border border-[#E3E8F0] bg-white shadow-[0_18px_50px_-24px_rgba(16,24,40,0.18)] dark:border-[#1E2B4A] dark:bg-[#111C35] dark:shadow-[0_24px_60px_-24px_rgba(0,0,0,0.65)]"
    >
      {/* Window Chrome & View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E8F0] bg-[#F5F7FB] px-4 py-2.5 dark:border-[#1E2B4A] dark:bg-[#0B1120]">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1] dark:bg-[#2D3E66]" aria-hidden="true" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1] dark:bg-[#2D3E66]" aria-hidden="true" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#CBD5E1] dark:bg-[#2D3E66]" aria-hidden="true" />
          <span className="ml-2 font-mono text-[11px] font-medium text-[#667085] dark:text-[#98A2B3]">
            sitepilot-ai / workspace
          </span>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 rounded-md border border-[#E3E8F0] bg-white p-0.5 dark:border-[#1E2B4A] dark:bg-[#111C35]"
          role="tablist"
          aria-label="SitePilot AI dashboard preview views"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={[
                  "relative inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  selected
                    ? "text-[#244BC5] dark:text-white"
                    : "text-[#667085] hover:text-[#101828] dark:text-[#98A2B3] dark:hover:text-white",
                ].join(" ")}
              >
                {selected && (
                  <motion.span
                    layoutId="preview-tab-pill"
                    transition={{ type: "spring", stiffness: 440, damping: 34 }}
                    className="absolute inset-0 rounded bg-[#EDF2FF] dark:bg-[#315BDB]"
                    aria-hidden="true"
                  />
                )}
                <Icon className="relative z-10 h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Preview Body */}
      <div className="grid lg:grid-cols-[216px_1fr]">
        {/* Persistent Sidebar Mirror */}
        <div className="hidden border-r border-[#E3E8F0] bg-white p-3.5 lg:block dark:border-[#1E2B4A] dark:bg-[#0E172B]">
          {[
            {
              group: "MAIN",
              items: [
                { id: "overview" as const, label: "Overview", icon: Activity },
                { id: "new-audit" as const, label: "New Audit", icon: Plus },
                { id: "monitoring" as const, label: "Live Monitoring", icon: Radio },
              ],
            },
            {
              group: "QUALITY",
              items: [
                { id: "issues" as const, label: "Website Issues", icon: AlertTriangle },
                { id: null, label: "Performance", icon: Gauge },
                { id: null, label: "Responsive Testing", icon: MonitorSmartphone },
              ],
            },
            {
              group: "MANAGEMENT",
              items: [{ id: null, label: "Reports & Exports", icon: FileText }],
            },
          ].map((sec) => (
            <div key={sec.group} className="mb-4 last:mb-0">
              <p className="px-2 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#667085]">
                {sec.group}
              </p>
              <ul className="space-y-0.5 text-xs">
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const active = item.id === activeTab;
                  return (
                    <li key={item.label}>
                      {item.id ? (
                        <button
                          type="button"
                          onClick={() => setActiveTab(item.id)}
                          className={[
                            "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left font-medium transition-colors cursor-pointer",
                            active
                              ? "bg-[#EDF2FF] text-[#244BC5] dark:bg-[#162447] dark:text-[#93B4FA]"
                              : "text-[#475467] hover:bg-[#F5F7FB] dark:text-[#98A2B3] dark:hover:bg-[#111C35]",
                          ].join(" ")}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </button>
                      ) : (
                        <span className="flex items-center gap-2 rounded-md px-2.5 py-1.5 font-medium text-[#667085] dark:text-[#98A2B3]">
                          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Dynamic Workspace Screen */}
        <div className="min-h-[340px] bg-[#F5F7FB] p-4 sm:p-6 dark:bg-[#0B1120]">
          <AnimatePresence mode="wait">
            {activeTab === "overview" && (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE_PREMIUM }}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
                      Workspace Overview
                    </p>
                    <p className="text-sm font-semibold text-[#101828] dark:text-white">
                      Separated execution steps, telemetry, and quality checks
                    </p>
                  </div>
                  <span className="rounded-md border border-[#E3E8F0] bg-white px-2.5 py-1 font-mono text-[11px] text-[#475467] dark:border-[#1E2B4A] dark:bg-[#111C35] dark:text-[#CBD5E1]">
                    PostgreSQL · Prisma · Private Blob
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {[
                    { vp: "DESKTOP", dim: "1440 × 900", label: "Primary Layout Check" },
                    { vp: "TABLET", dim: "768 × 1024", label: "Breakpoint Sweep" },
                    { vp: "MOBILE", dim: "390 × 844", label: "Overflow & Image Check" },
                  ].map((item) => (
                    <div
                      key={item.vp}
                      className="rounded-lg border border-[#E3E8F0] bg-white p-3.5 dark:border-[#1E2B4A] dark:bg-[#111C35]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#101828] dark:text-white">
                          {item.vp}
                        </span>
                        <span className="rounded border border-[#C7D7FE] bg-[#EDF2FF] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#244BC5] dark:border-[#2B4380] dark:bg-[#162447] dark:text-[#93B4FA]">
                          {item.dim}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-[#667085] dark:text-[#98A2B3]">
                        {item.label}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-[#E3E8F0] bg-white p-4 dark:border-[#1E2B4A] dark:bg-[#111C35]">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#667085]">
                      Signal Separation
                    </p>
                    <ul className="mt-2.5 divide-y divide-[#E3E8F0] text-xs dark:divide-[#1E2B4A]">
                      <li className="flex items-center justify-between py-2">
                        <span className="font-medium text-[#101828] dark:text-white">
                          Automation Steps
                        </span>
                        <span className="text-[#667085] dark:text-[#98A2B3]">
                          Click, Fill, Submit, Links
                        </span>
                      </li>
                      <li className="flex items-center justify-between py-2">
                        <span className="font-medium text-[#101828] dark:text-white">
                          Runtime Errors
                        </span>
                        <span className="text-[#667085] dark:text-[#98A2B3]">
                          Console, Exceptions, HTTP
                        </span>
                      </li>
                      <li className="flex items-center justify-between py-2">
                        <span className="font-medium text-[#101828] dark:text-white">
                          Quality Findings
                        </span>
                        <span className="text-[#667085] dark:text-[#98A2B3]">
                          Overflow, A11y, SEO, LCP/CLS
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-lg border border-[#E3E8F0] bg-white p-4 dark:border-[#1E2B4A] dark:bg-[#111C35]">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#667085]">
                      Built-In Guarantees
                    </p>
                    <ul className="mt-2.5 space-y-2 text-xs text-[#475467] dark:text-[#CBD5E1]">
                      {[
                        "Gemini planning & analysis with deterministic fallback",
                        "Zero fabricated metrics—N/A reported when unavailable",
                        "Synchronized PDF, Markdown, and JSON report exports",
                      ].map((text) => (
                        <li key={text} className="flex items-start gap-2">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                          <span>{text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === "new-audit" && (
              <motion.div
                key="new-audit"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE_PREMIUM }}
                className="grid gap-4 md:grid-cols-[1.35fr_0.9fr]"
              >
                <div className="space-y-3 rounded-lg border border-[#E3E8F0] bg-white p-4 dark:border-[#1E2B4A] dark:bg-[#111C35]">
                  <div className="flex items-center justify-between border-b border-[#E3E8F0] pb-2.5 dark:border-[#1E2B4A]">
                    <span className="text-xs font-semibold text-[#101828] dark:text-white">
                      Audit Configuration
                    </span>
                    <span className="rounded bg-[#EDF2FF] px-2 py-0.5 font-mono text-[10px] font-medium text-[#244BC5] dark:bg-[#162447] dark:text-[#93B4FA]">
                      Gemini Auto-Fallback
                    </span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="rounded-md border border-[#E3E8F0] bg-[#F5F7FB] px-3 py-2 font-mono text-[#172033] dark:border-[#1E2B4A] dark:bg-[#0B1120] dark:text-[#E2E8F4]">
                      <Globe className="mr-2 inline h-3.5 w-3.5 text-[#667085]" aria-hidden="true" />
                      https://your-production-app.com
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-md border border-[#315BDB] bg-[#EDF2FF]/60 px-3 py-2 text-[#244BC5] dark:border-[#4C74F0] dark:bg-[#162447] dark:text-[#93B4FA]">
                        Desktop (1440×900)
                      </div>
                      <div className="rounded-md border border-[#E3E8F0] px-3 py-2 text-[#667085] dark:border-[#1E2B4A] dark:text-[#98A2B3]">
                        Standard + 3 Viewports
                      </div>
                    </div>
                    <div className="rounded-md border border-[#E3E8F0] bg-[#F5F7FB] px-3 py-2 text-[#667085] dark:border-[#1E2B4A] dark:bg-[#0B1120] dark:text-[#98A2B3]">
                      Instructions: Audit SEO, accessibility, Web Vitals, and mobile responsiveness.
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-lg border border-[#E3E8F0] bg-white p-4 text-xs dark:border-[#1E2B4A] dark:bg-[#111C35]">
                  <div className="flex items-center gap-1.5 font-semibold text-[#101828] dark:text-white">
                    <ShieldCheck className="h-4 w-4 text-[#315BDB] dark:text-[#6D8FF5]" aria-hidden="true" />
                    Verification Scope
                  </div>
                  <ul className="space-y-1.5 text-[#475467] dark:text-[#98A2B3]">
                    <li>• SSRF private-IP &amp; credential guard</li>
                    <li>• Console, exception &amp; HTTP errors</li>
                    <li>• Desktop, Tablet &amp; Mobile sweeps</li>
                    <li>• Private Blob step screenshots</li>
                  </ul>
                </div>
              </motion.div>
            )}

            {activeTab === "monitoring" && (
              <motion.div
                key="monitoring"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE_PREMIUM }}
                className="space-y-3"
              >
                <div className="rounded-lg border border-[#E3E8F0] bg-white p-4 dark:border-[#1E2B4A] dark:bg-[#111C35]">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#101828] dark:text-white">
                      6-Stage Execution Pipeline (Live SSE)
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
                      Real-time events
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {["Initialize", "Inspect DOM", "AI Plan", "Run Browser", "AI Analysis", "Report"].map(
                      (stage, idx) => (
                        <div
                          key={stage}
                          className={[
                            "rounded-md border px-2 py-2 text-center font-mono text-[10px] font-medium",
                            idx < 3
                              ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
                              : idx === 3
                                ? "border-[#C7D7FE] bg-[#EDF2FF] text-[#244BC5] dark:border-[#2B4380] dark:bg-[#162447] dark:text-[#93B4FA]"
                                : "border-[#E3E8F0] bg-[#F5F7FB] text-[#667085] dark:border-[#1E2B4A] dark:bg-[#0B1120] dark:text-[#98A2B3]",
                          ].join(" ")}
                        >
                          {stage}
                        </div>
                      )
                    )}
                  </div>
                </div>

                <div className="rounded-lg border border-[#E3E8F0] bg-white p-4 text-xs dark:border-[#1E2B4A] dark:bg-[#111C35]">
                  <p className="font-semibold text-[#101828] dark:text-white">
                    Step-by-step timeline + Private screenshot stream
                  </p>
                  <p className="mt-1 text-[#667085] dark:text-[#98A2B3]">
                    Watch each Playwright action complete, switch screenshots per step, and cancel
                    active worker jobs cleanly without orphaned processes.
                  </p>
                </div>
              </motion.div>
            )}

            {activeTab === "issues" && (
              <motion.div
                key="issues"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE_PREMIUM }}
                className="space-y-3"
              >
                <div className="rounded-lg border border-[#E3E8F0] bg-white p-4 dark:border-[#1E2B4A] dark:bg-[#111C35]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#101828] dark:text-white">
                      Example Finding Structure (Actual vs. Expected Evidence)
                    </span>
                    <div className="flex items-center gap-1.5 font-mono text-[10px]">
                      <span className="rounded border border-[#E3E8F0] bg-[#F5F7FB] px-2 py-0.5 dark:border-[#1E2B4A] dark:bg-[#0B1120]">
                        RESPONSIVE
                      </span>
                      <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
                        HIGH
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1.5 rounded-md border border-[#E3E8F0] bg-[#F5F7FB] p-3 font-mono text-[11px] dark:border-[#1E2B4A] dark:bg-[#0B1120]">
                    <p className="text-rose-700 dark:text-rose-400">
                      Actual: Horizontal overflow measured on Mobile (390×844)
                    </p>
                    <p className="text-[#172033] dark:text-[#E2E8F4]">
                      Expected: 0px horizontal overflow (&lt;= 4px tolerance)
                    </p>
                    <p className="text-[#667085] dark:text-[#98A2B3]">
                      Evidence: Real scrollWidth &gt; innerWidth recorded during viewport sweep
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
