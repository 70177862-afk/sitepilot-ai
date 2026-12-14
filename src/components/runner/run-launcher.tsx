"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Play, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export function RunLauncher({ aiConfigured }: { aiConfigured: boolean }) {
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
      className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111622]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800/80">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
          <span>Playwright headless Chromium + Gemini AI planning &amp; analysis</span>
        </div>
        <Badge tone={aiConfigured ? "info" : "warning"}>
          {aiConfigured
            ? "Gemini Configured (Auto-Fallback)"
            : "Gemini Key Unset (Deterministic Fallback)"}
        </Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <Input
          label="Target URL"
          name="targetUrl"
          type="url"
          placeholder="https://example.com"
          value={targetUrl}
          onChange={(e) => setTargetUrl(e.target.value)}
          required
        />

        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label
              htmlFor="viewport-select"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Primary Viewport
            </label>
            <select
              id="viewport-select"
              value={viewport}
              onChange={(e) => setViewport(e.target.value as "DESKTOP" | "MOBILE")}
              className="h-9.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20 dark:border-slate-800 dark:bg-[#0b0e14] dark:text-slate-100"
            >
              <option value="DESKTOP">Desktop (1440×900)</option>
              <option value="MOBILE">Mobile (390×844)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="depth-select"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Audit Depth
            </label>
            <select
              id="depth-select"
              value={depth}
              onChange={(e) => setDepth(e.target.value as "STANDARD" | "SMOKE")}
              className="h-9.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20 dark:border-slate-800 dark:bg-[#0b0e14] dark:text-slate-100"
            >
              <option value="STANDARD">Standard (Full + 3 Viewports)</option>
              <option value="SMOKE">Quick Smoke</option>
            </select>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="test-instructions"
          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          Testing instructions (optional)
        </label>
        <textarea
          id="test-instructions"
          rows={2}
          placeholder="e.g., Audit homepage SEO, accessibility, Web Vitals, navigation links, and desktop/tablet/mobile responsiveness."
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/20 dark:border-slate-800 dark:bg-[#0b0e14] dark:text-slate-50 dark:placeholder:text-slate-500"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/80 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      <div className="flex justify-end">
        <Button type="submit" loading={submitting}>
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          Run Audit
        </Button>
      </div>
    </form>
  );
}
