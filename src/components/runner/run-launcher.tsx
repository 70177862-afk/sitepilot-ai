"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Clock, Globe, Layers, Monitor, Play, Smartphone, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";

const INSTRUCTION_TEMPLATES = [
  {
    label: "Full Quality + Responsive",
    value:
      "Audit homepage SEO, accessibility, Web Vitals, navigation links, and desktop/tablet/mobile responsiveness.",
  },
  {
    label: "Forms & Interactive Controls",
    value:
      "Test visible interactive controls, form validation, navigation links, and verify zero console or HTTP errors.",
  },
  {
    label: "Links & Runtime Stability",
    value:
      "Check visible internal and external links, capture console exceptions, and verify failed network responses.",
  },
];

export function RunLauncher({
  estimatedDurationText,
}: {
  estimatedDurationText?: string;
}) {
  const router = useRouter();
  const [targetUrl, setTargetUrl] = useState("");
  const [instructions, setInstructions] = useState("");
  const [viewport, setViewport] = useState<"DESKTOP" | "MOBILE">("DESKTOP");
  const [depth, setDepth] = useState<"STANDARD" | "SMOKE">("STANDARD");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!targetUrl.trim()) {
      setError("Enter a valid website URL (including https:// or http://).");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUrl: targetUrl.trim(),
          instructions: instructions.trim() || undefined,
          viewport,
          depth,
          maxSteps: depth === "SMOKE" ? 6 : 25,
        }),
      });

      const data = (await response.json()) as { run?: { id: string }; error?: string };
      if (!response.ok || !data.run) {
        setError(data.error || "Unable to start test run.");
        return;
      }

      router.push(`/runs/${data.run.id}`);
      router.refresh();
    } catch {
      setError("Network error while dispatching test run.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-xl border border-[#DFE6F2] bg-white p-6 shadow-xs dark:border-[#1E2D4D] dark:bg-[#10192E]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE6F2] pb-4 dark:border-[#1E2D4D]">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#101828] dark:text-white">
          <Globe className="h-4 w-4 text-[#315BDB] dark:text-[#6D8FF5]" aria-hidden="true" />
          <span>Configure Automated Browser Audit</span>
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#526078] dark:text-[#98A2B3]">
          <Clock className="h-3.5 w-3.5 text-[#0891B2] dark:text-[#22D3EE]" aria-hidden="true" />
          {estimatedDurationText ?? "Most audits take 30–60 seconds"}
        </span>
      </div>

      {/* Target URL */}
      <div className="space-y-1.5">
        <label
          htmlFor="target-url-input"
          className="block text-xs font-semibold text-[#101828] dark:text-white"
        >
          Target URL
        </label>
        <div className="relative flex items-center">
          <Globe
            className="pointer-events-none absolute left-3 h-4 w-4 text-[#526078]"
            aria-hidden="true"
          />
          <input
            id="target-url-input"
            name="targetUrl"
            type="url"
            placeholder="https://example.com"
            value={targetUrl}
            onChange={(e) => setTargetUrl(e.target.value)}
            required
            className="h-10.5 w-full rounded-md border border-[#DFE6F2] bg-[#F4F7FC]/50 pr-3 pl-9 font-mono text-sm text-[#101828] transition-colors placeholder:text-[#526078] focus:border-[#315BDB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#315BDB]/20 dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-white dark:focus:border-[#4C74F0]"
          />
        </div>
        <p className="text-xs text-[#526078] dark:text-[#98A2B3]">
          Enter any public <code className="font-mono">http://</code> or{" "}
          <code className="font-mono">https://</code> website URL. Private or internal network
          addresses are automatically blocked.
        </p>
      </div>

      {/* Segmented Configuration Grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Primary Viewport */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#101828] dark:text-white">
            Primary Viewport
          </span>
          <div
            role="radiogroup"
            aria-label="Primary Viewport"
            className="grid grid-cols-2 gap-2"
          >
            {[
              { value: "DESKTOP" as const, label: "Desktop", meta: "1440×900", icon: Monitor },
              { value: "MOBILE" as const, label: "Mobile", meta: "390×844", icon: Smartphone },
            ].map((opt) => {
              const Icon = opt.icon;
              const selected = viewport === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setViewport(opt.value)}
                  className={[
                    "flex flex-col items-start rounded-md border p-2.5 text-left transition-all cursor-pointer",
                    selected
                      ? "border-[#315BDB] bg-[#EDF2FF]/70 text-[#244BC5] dark:border-[#4C74F0] dark:bg-[#162447] dark:text-white"
                      : "border-[#DFE6F2] bg-white text-[#475467] hover:bg-[#F4F7FC] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#98A2B3] dark:hover:bg-[#0E172B]",
                  ].join(" ")}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {opt.label}
                  </span>
                  <span className="mt-0.5 font-mono text-[10px] opacity-80">{opt.meta}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Audit Depth */}
        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#101828] dark:text-white">
            Audit Depth
          </span>
          <div role="radiogroup" aria-label="Audit Depth" className="grid grid-cols-2 gap-2">
            {[
              {
                value: "STANDARD" as const,
                label: "Standard",
                meta: "Full + 3 viewports",
                icon: Layers,
              },
              {
                value: "SMOKE" as const,
                label: "Quick Smoke",
                meta: "Up to 6 steps",
                icon: Zap,
              },
            ].map((opt) => {
              const Icon = opt.icon;
              const selected = depth === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setDepth(opt.value)}
                  className={[
                    "flex flex-col items-start rounded-md border p-2.5 text-left transition-all cursor-pointer",
                    selected
                      ? "border-[#315BDB] bg-[#EDF2FF]/70 text-[#244BC5] dark:border-[#4C74F0] dark:bg-[#162447] dark:text-white"
                      : "border-[#DFE6F2] bg-white text-[#475467] hover:bg-[#F4F7FC] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#98A2B3] dark:hover:bg-[#0E172B]",
                  ].join(" ")}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {opt.label}
                  </span>
                  <span className="mt-0.5 font-mono text-[10px] opacity-80">{opt.meta}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Testing Instructions + Quick Presets */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="test-instructions"
            className="block text-xs font-semibold text-[#101828] dark:text-white"
          >
            Testing instructions (optional)
          </label>
          <span
            className="text-xs text-[#526078] dark:text-[#98A2B3]"
            title="Controls how many browser actions and checks the audit can perform."
          >
            Maximum checks: <strong className="font-mono text-[#101828] dark:text-white">{depth === "SMOKE" ? 6 : 25}</strong>{" "}
            — controls how many browser actions and checks the audit can perform.
          </span>
        </div>

        <textarea
          id="test-instructions"
          rows={3}
          placeholder="Describe user journeys, forms, links, or quality checks for the Playwright agent to verify…"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          className="w-full rounded-md border border-[#DFE6F2] bg-[#F4F7FC]/50 px-3 py-2.5 text-sm text-[#101828] placeholder:text-[#526078] focus:border-[#315BDB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#315BDB]/20 dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-white dark:placeholder:text-[#526078]"
        />

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#526078] dark:text-[#98A2B3]">Presets:</span>
          {INSTRUCTION_TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => setInstructions(tpl.value)}
              className="rounded border border-[#DFE6F2] bg-[#F4F7FC] px-2 py-0.5 text-[11px] font-medium text-[#475467] transition-colors hover:border-[#CBD5E1] hover:text-[#101828] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#98A2B3] dark:hover:text-white cursor-pointer"
            >
              {tpl.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/80 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DFE6F2] pt-4 dark:border-[#1E2D4D]">
        <span className="text-xs text-[#526078] dark:text-[#98A2B3]">
          Actual duration depends on the website size and selected audit depth.
        </span>
        <Button type="submit" size="md" loading={submitting}>
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          Start Audit
        </Button>
      </div>
    </form>
  );
}
