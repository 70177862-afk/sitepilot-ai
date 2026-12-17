"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { formatLinkAuditLabel } from "@/lib/export/markdown";
import { isBrowserRuntimeCategory } from "@/lib/issue-classification";
import { extractQualityFindings } from "@/lib/quality-findings";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  ExternalLink,
  Globe,
  Lightbulb,
  ListChecks,
  Loader2,
  Monitor,
  Radio,
  RefreshCw,
  RotateCw,
  Smartphone,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IssueDetailDrawer } from "@/components/runner/issue-drawer";
import { StagePipeline } from "@/components/runner/stage-pipeline";
import type {
  SerializedDetectedIssue,
  SerializedTestRun,
  SerializedTestStep,
} from "@/lib/run-serializer";

type StreamConnectionState = "connecting" | "live" | "reconnecting" | "closed";

function isTerminalStatus(status: SerializedTestRun["status"]): boolean {
  return status === "COMPLETED" || status === "FAILED" || status === "CANCELLED";
}

function statusTone(status: string): "neutral" | "info" | "success" | "warning" | "danger" {
  switch (status) {
    case "COMPLETED":
    case "PASSED":
      return "success";
    case "RUNNING":
      return "info";
    case "QUEUED":
    case "PENDING":
      return "warning";
    case "FAILED":
      return "danger";
    default:
      return "neutral";
  }
}

function severityTone(severity: string): "neutral" | "info" | "success" | "warning" | "danger" {
  switch (severity) {
    case "CRITICAL":
    case "HIGH":
      return "danger";
    case "MEDIUM":
      return "warning";
    default:
      return "info";
  }
}

function priorityTone(priority: string): "neutral" | "info" | "success" | "warning" | "danger" {
  switch (priority) {
    case "HIGH":
      return "danger";
    case "MEDIUM":
      return "warning";
    default:
      return "info";
  }
}

function StepStatusIcon({ status }: { status: SerializedTestStep["status"] }) {
  switch (status) {
    case "PASSED":
      return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />;
    case "FAILED":
      return <XCircle className="h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />;
    case "RUNNING":
      return (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-600" aria-hidden="true" />
      );
    case "SKIPPED":
      return <Ban className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />;
    default:
      return <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-[#475467]" aria-hidden="true" />;
  }
}

export function LiveRunView({ initialRun }: { initialRun: SerializedTestRun }) {
  const router = useRouter();
  const [run, setRun] = useState<SerializedTestRun>(initialRun);
  const [connectionState, setConnectionState] = useState<StreamConnectionState>(
    isTerminalStatus(initialRun.status) ? "closed" : "connecting"
  );
  const [streamWarning, setStreamWarning] = useState<string | null>(null);
  const [selectedStepNumber, setSelectedStepNumber] = useState<number | null>(null);
  const [autoFollow, setAutoFollow] = useState<boolean>(!isTerminalStatus(initialRun.status));
  const [cancelling, setCancelling] = useState(false);
  const [rerunning, setRerunning] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [inspectedIssue, setInspectedIssue] = useState<SerializedDetectedIssue | null>(null);
  const [brokenArtifactPaths, setBrokenArtifactPaths] = useState<Record<string, true>>({});
  const [elapsedMs, setElapsedMs] = useState<number>(() => {
    if (initialRun.durationMs !== null) return initialRun.durationMs;
    const base = initialRun.startedAt ?? initialRun.createdAt;
    return Math.max(0, Date.now() - new Date(base).getTime());
  });

  const terminal = isTerminalStatus(run.status);

  // Keep client state synchronized when router.refresh() delivers an updated server snapshot
  useEffect(() => {
    setRun((prev) => {
      if (
        prev.id !== initialRun.id ||
        prev.status !== initialRun.status ||
        prev.lastEventAt !== initialRun.lastEventAt ||
        prev.steps.length !== initialRun.steps.length
      ) {
        return initialRun;
      }
      return prev;
    });
  }, [initialRun]);

  // Live elapsed timer while active
  useEffect(() => {
    if (terminal) {
      if (run.durationMs !== null) {
        setElapsedMs(run.durationMs);
      }
      return;
    }

    const baseTime = new Date(run.startedAt ?? run.createdAt).getTime();
    const timer = setInterval(() => {
      setElapsedMs(Math.max(0, Date.now() - baseTime));
    }, 250);

    return () => clearInterval(timer);
  }, [terminal, run.durationMs, run.startedAt, run.createdAt]);

  // SSE subscription with automatic reconnection + REST fallback
  useEffect(() => {
    if (terminal) {
      setConnectionState("closed");
      return;
    }

    let disposed = false;
    let source: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let fallbackSyncTimer: ReturnType<typeof setInterval> | null = null;
    let retryAttempt = 0;

    const stopTimers = () => {
      if (fallbackSyncTimer) {
        clearInterval(fallbackSyncTimer);
        fallbackSyncTimer = null;
      }
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const fetchFallbackSnapshot = async () => {
      try {
        const res = await fetch(`/api/runs/${run.id}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { run?: SerializedTestRun };
        if (data.run && !disposed) {
          setRun(data.run);
          if (isTerminalStatus(data.run.status)) {
            stopTimers();
            setConnectionState("closed");
            source?.close();
            router.refresh();
          }
        }
      } catch {
        // Ignore transient fallback fetch error
      }
    };

    const connect = () => {
      if (disposed) return;
      setConnectionState(retryAttempt === 0 ? "connecting" : "reconnecting");

      source = new EventSource(`/api/runs/${run.id}/stream`);

      source.addEventListener("snapshot", (event) => {
        if (disposed) return;
        try {
          const parsed = JSON.parse((event as MessageEvent).data) as SerializedTestRun;
          retryAttempt = 0;
          setConnectionState("live");
          setStreamWarning(null);
          setRun(parsed);
        } catch {
          // Ignore malformed event
        }
      });

      source.addEventListener("stream_warning", (event) => {
        if (disposed) return;
        try {
          const parsed = JSON.parse((event as MessageEvent).data) as { message?: string };
          setStreamWarning(parsed.message ?? "Temporary telemetry sync delay.");
        } catch {
          // Ignore
        }
      });

      source.addEventListener("done", () => {
        if (disposed) return;
        stopTimers();
        setConnectionState("closed");
        source?.close();
        void fetchFallbackSnapshot();
        router.refresh();
      });

      source.onerror = () => {
        if (disposed) return;
        source?.close();
        source = null;

        retryAttempt += 1;
        setConnectionState("reconnecting");
        if (retryAttempt >= 2) {
          void fetchFallbackSnapshot();
        }

        const backoffMs = Math.min(8000, 1000 * Math.pow(2, retryAttempt - 1));
        reconnectTimer = setTimeout(connect, backoffMs);
      };
    };

    connect();

    // Safety-net periodic sync while active in case an upstream proxy buffers SSE frames
    fallbackSyncTimer = setInterval(() => {
      if (!disposed) {
        void fetchFallbackSnapshot();
      }
    }, 4000);

    return () => {
      disposed = true;
      stopTimers();
      source?.close();
    };
  }, [run.id, terminal, router]);

  async function handleCancelRun() {
    setCancelError(null);
    setCancelling(true);
    try {
      const response = await fetch(`/api/runs/${run.id}/cancel`, {
        method: "POST",
        signal: AbortSignal.timeout(10000),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        status?: SerializedTestRun["status"];
        cancelled?: boolean;
        alreadyFinished?: boolean;
      };
      if (!response.ok) {
        setCancelError(data.error || "Unable to cancel run.");
        return;
      }

      const latestRes = await fetch(`/api/runs/${run.id}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }).catch(() => null);
      if (latestRes?.ok) {
        const latest = (await latestRes.json().catch(() => ({}))) as { run?: SerializedTestRun };
        if (latest.run) {
          setRun(latest.run);
        }
      } else if (data.status) {
        const fallbackStatus = data.status;
        setRun((prev) => ({
          ...prev,
          status: fallbackStatus,
          completedAt: prev.completedAt ?? new Date().toISOString(),
        }));
      }
      router.refresh();
    } catch {
      setCancelError("Network error while cancelling run.");
    } finally {
      setCancelling(false);
    }
  }

  async function handleRerun() {
    setCancelError(null);
    setRerunning(true);
    try {
      const response = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUrl: run.targetUrl,
          instructions: run.instructions ?? undefined,
          viewport: run.viewport,
          depth: run.depth,
          maxSteps: run.maxSteps,
        }),
      });
      const data = (await response.json()) as { run?: { id: string }; error?: string };
      if (!response.ok || !data.run) {
        setCancelError(data.error || "Unable to re-run test.");
        return;
      }
      router.push(`/runs/${data.run.id}`);
      router.refresh();
    } catch {
      setCancelError("Network error while dispatching re-run.");
    } finally {
      setRerunning(false);
    }
  }

  // Determine which step & screenshot to showcase in the Live Browser Viewport
  const activeStep = useMemo(() => {
    if (run.steps.length === 0) return null;

    if (!autoFollow && selectedStepNumber !== null) {
      const found = run.steps.find((s) => s.stepNumber === selectedStepNumber);
      if (found) return found;
    }

    const withScreenshot = [...run.steps].reverse().find((s) => Boolean(s.screenshotPath));
    const runningStep = run.steps.find((s) => s.status === "RUNNING");
    return runningStep ?? withScreenshot ?? run.steps[run.steps.length - 1];
  }, [run.steps, autoFollow, selectedStepNumber]);

  const activeScreenshotStep = useMemo(() => {
    if (activeStep?.screenshotPath) return activeStep;
    return [...run.steps].reverse().find((s) => Boolean(s.screenshotPath)) ?? null;
  }, [activeStep, run.steps]);

  const passedCount = run.steps.filter((s) => s.status === "PASSED").length;
  const failedCount = run.steps.filter((s) => s.status === "FAILED").length;
  const telemetry = run.telemetrySummary;
  const qualityFindings = useMemo(
    () => extractQualityFindings(telemetry, run.targetUrl),
    [telemetry, run.targetUrl]
  );
  const totalDetectedIssues = run.issues.length + qualityFindings.length;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/runs"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526078] hover:text-[#172033] dark:text-[#98A2B3] dark:hover:text-slate-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to test history
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {terminal && (
              <>
                <div className="flex items-center gap-1.5">
                  <a
                    href={`/api/runs/${run.id}/export?format=md`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DFE6F2] bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-[#F4F7FC] dark:border-[#1E2D4D] dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    MD
                  </a>
                  <a
                    href={`/api/runs/${run.id}/export?format=json`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DFE6F2] bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-[#F4F7FC] dark:border-[#1E2D4D] dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    JSON
                  </a>
                  <a
                    href={`/api/runs/${run.id}/export?format=pdf`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DFE6F2] bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-[#F4F7FC] dark:border-[#1E2D4D] dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    PDF
                  </a>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  loading={rerunning}
                  onClick={handleRerun}
                >
                  <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Re-run
                </Button>
              </>
            )}

            {!terminal && (
              <>
                <span
                  className={[
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                    connectionState === "live"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300"
                      : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-300",
                  ].join(" ")}
                >
                  {connectionState === "live" ? (
                    <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
                  )}
                  {connectionState === "live"
                    ? "Live Stream"
                    : connectionState === "reconnecting"
                      ? "Reconnecting…"
                      : "Connecting…"}
                </span>

                <Button
                  variant="danger"
                  size="sm"
                  loading={cancelling}
                  onClick={handleCancelRun}
                >
                  <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  Cancel Run
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-lg border border-[#DFE6F2] bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Globe className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <h1 className="truncate text-base font-semibold tracking-tight">{run.targetUrl}</h1>
              <Badge tone={statusTone(run.status)}>{run.status}</Badge>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[#526078] dark:text-[#98A2B3]">
              <span className="inline-flex items-center gap-1">
                {run.viewport === "MOBILE" ? (
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {run.viewport}
              </span>
              <span>·</span>
              <span>{run.depth}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Clock className="h-3 w-3" aria-hidden="true" />
                {(elapsedMs / 1000).toFixed(1)}s
              </span>
              {run.steps.length > 0 && (
                <>
                  <span>·</span>
                  <span className="font-mono tabular-nums">
                    {passedCount} passed · {failedCount} failed · {run.steps.length} total
                  </span>
                </>
              )}
              {run.aiProvider && (
                <>
                  <span>·</span>
                  <span className="font-mono">
                    AI:{" "}
                    {run.aiAnalysis?.source === "ai"
                      ? `${run.aiProvider}${run.aiModel ? ` (${run.aiModel})` : ""} — live AI`
                      : run.aiAnalysis?.source === "fallback" || run.aiPlan?.source === "fallback"
                        ? `deterministic fallback (${run.aiProvider} unavailable)`
                        : `${run.aiProvider}${run.aiModel ? ` (${run.aiModel})` : ""}`}
                  </span>
                </>
              )}
            </div>

            {run.instructions && (
              <p className="text-xs text-[#475467] dark:text-[#98A2B3]">
                <span className="font-medium text-slate-800 dark:text-slate-200">Instructions:</span>{" "}
                {run.instructions}
              </p>
            )}
          </div>

          {run.healthScore !== null && (
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.25 }}
              className="shrink-0 rounded-lg border border-[#DFE6F2] bg-[#F4F7FC] px-4 py-2.5 text-center dark:border-[#1E2D4D] dark:bg-[#090F1D]"
            >
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#526078]">
                Health Score
              </p>
              <p className="font-mono text-2xl font-semibold tabular-nums">{run.healthScore}</p>
            </motion.div>
          )}
        </div>

        {(cancelError || streamWarning) && (
          <div
            role="alert"
            className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200"
          >
            {cancelError || streamWarning}
          </div>
        )}
      </div>

      {/* Animated Stage Pipeline */}
      <StagePipeline currentStage={run.currentStage} status={run.status} />

      {run.errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/80 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <p className="font-semibold">Run failed</p>
          <p className="mt-1 text-xs">{run.errorMessage}</p>
        </div>
      )}

      {/* Live Telemetry Strip */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold">Live Browser Telemetry</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: "Console errors", value: telemetry?.consoleErrors ?? 0 },
            { label: "Page exceptions", value: telemetry?.pageErrors ?? 0 },
            {
              label: "Network / HTTP errors",
              value: (telemetry?.httpErrors ?? 0) + (telemetry?.failedRequests ?? 0),
            },
            {
              label: "Broken links",
              value: formatLinkAuditLabel(telemetry, true),
            },
            {
              label: "Initial load",
              value: telemetry?.loadTimeMs != null ? `${telemetry.loadTimeMs}ms` : "—",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-[#DFE6F2] bg-white p-3.5 dark:border-[#1E2D4D] dark:bg-[#10192E]"
            >
              <p className="text-xs text-[#526078] dark:text-[#98A2B3]">{item.label}</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums">{item.value}</p>
            </div>
          ))}
        </div>

        {(telemetry?.auditMetrics || telemetry?.auditCoverage) && (
          <div className="grid gap-3 pt-1 md:grid-cols-2">
            {/* Multi-Viewport Responsiveness */}
            {telemetry.auditMetrics && (
              <div className="space-y-2 rounded-lg border border-[#DFE6F2] bg-white p-4 dark:border-[#1E2D4D] dark:bg-[#10192E]">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#172033] dark:text-slate-100">
                    Responsive Viewports
                  </h3>
                  <span className="text-[11px] text-[#526078] dark:text-[#98A2B3]">
                    Viewport meta: {telemetry.auditMetrics.hasViewportMeta ? "Present" : "Missing"}
                  </span>
                </div>
                {telemetry.auditMetrics.responsiveChecks &&
                telemetry.auditMetrics.responsiveChecks.length > 0 ? (
                  <div className="divide-y divide-[#DFE6F2] text-xs dark:divide-[#1E2D4D]">
                    {telemetry.auditMetrics.responsiveChecks.map((vp) => (
                      <div
                        key={vp.preset}
                        className="flex flex-wrap items-center justify-between gap-2 py-1.5"
                      >
                        <span className="font-mono text-slate-700 dark:text-[#CBD5E1]">
                          {vp.preset} ({vp.width}×{vp.height})
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-[#526078] dark:text-[#98A2B3]">
                            Overflow: {vp.horizontalOverflowPx}px · Broken imgs:{" "}
                            {vp.brokenImagesCount}
                          </span>
                          <Badge tone={vp.passed ? "success" : "danger"}>
                            {vp.passed ? "PASS" : "FAIL"}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="font-mono text-xs text-[#475467] dark:text-[#98A2B3]">
                    Viewport: {telemetry.auditMetrics.viewportWidth}px · Horizontal overflow:{" "}
                    {telemetry.auditMetrics.horizontalOverflowPx}px · Broken images:{" "}
                    {telemetry.auditMetrics.brokenImagesCount ?? 0}
                  </p>
                )}
              </div>
            )}

            {/* SEO Metadata */}
            {telemetry.auditMetrics && (
              <div className="space-y-2 rounded-lg border border-[#DFE6F2] bg-white p-4 dark:border-[#1E2D4D] dark:bg-[#10192E]">
                <h3 className="text-xs font-semibold text-[#172033] dark:text-slate-100">
                  SEO Metadata
                </h3>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">Title length</dt>
                    <dd className="font-mono">{telemetry.auditMetrics.titleLength} chars</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">Meta description</dt>
                    <dd className="font-mono">
                      {telemetry.auditMetrics.hasMetaDescription ? "Present" : "Missing"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">Canonical</dt>
                    <dd className="font-mono">
                      {telemetry.auditMetrics.hasCanonical ? "Present" : "Missing"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">Headings</dt>
                    <dd className="font-mono">
                      H1: {telemetry.auditMetrics.h1Count} (
                      {telemetry.auditMetrics.h1Count === 0
                        ? "Missing H1"
                        : telemetry.auditMetrics.headingOrderValid === false
                          ? "Skipped levels"
                          : "Valid"}
                      )
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">Robots</dt>
                    <dd className="truncate font-mono">
                      {telemetry.auditMetrics.robotsMeta ?? "None"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">Structured data</dt>
                    <dd className="font-mono">
                      {telemetry.auditMetrics.structuredDataCount ?? 0} JSON-LD
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            {/* Accessibility Basics */}
            {telemetry.auditMetrics && (
              <div className="space-y-2 rounded-lg border border-[#DFE6F2] bg-white p-4 dark:border-[#1E2D4D] dark:bg-[#10192E]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#172033] dark:text-slate-100">
                    Accessibility Basics
                  </h3>
                  <span className="text-[11px] text-[#526078] dark:text-[#98A2B3]">
                    Automated checks — not full WCAG
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">HTML lang</dt>
                    <dd className="font-mono">{telemetry.auditMetrics.htmlLang ?? "Missing"}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">Main landmark</dt>
                    <dd className="font-mono">
                      {telemetry.auditMetrics.hasMainLandmark === false ? "Missing" : "Present"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">Images missing alt</dt>
                    <dd className="font-mono">
                      {telemetry.auditMetrics.imagesMissingAlt}/{telemetry.auditMetrics.totalImages}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">Unlabeled buttons</dt>
                    <dd className="font-mono">{telemetry.auditMetrics.unlabeledButtons}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">Unlabeled inputs</dt>
                    <dd className="font-mono">{telemetry.auditMetrics.unlabeledInputs ?? 0}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">Focusable controls</dt>
                    <dd className="font-mono">
                      {telemetry.auditMetrics.focusableInteractiveCount ?? "—"}
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            {/* Performance & Audit Coverage */}
            <div className="space-y-2 rounded-lg border border-[#DFE6F2] bg-white p-4 dark:border-[#1E2D4D] dark:bg-[#10192E]">
              <h3 className="text-xs font-semibold text-[#172033] dark:text-slate-100">
                Performance &amp; Audit Coverage
              </h3>
              {telemetry.auditMetrics && (
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">DOM Content Loaded</dt>
                    <dd className="font-mono">
                      {telemetry.auditMetrics.domContentLoadedMs != null
                        ? `${telemetry.auditMetrics.domContentLoadedMs}ms`
                        : "N/A"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">Transfer size</dt>
                    <dd className="font-mono">
                      {telemetry.auditMetrics.transferSizeKb != null
                        ? `${telemetry.auditMetrics.transferSizeKb} KB`
                        : "N/A"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">LCP</dt>
                    <dd className="font-mono">
                      {telemetry.auditMetrics.lcpMs != null
                        ? `${telemetry.auditMetrics.lcpMs}ms`
                        : "N/A"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#526078] dark:text-[#98A2B3]">CLS</dt>
                    <dd className="font-mono">
                      {telemetry.auditMetrics.clsScore != null
                        ? telemetry.auditMetrics.clsScore
                        : "N/A"}
                    </dd>
                  </div>
                </dl>
              )}
              {telemetry.auditCoverage && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#DFE6F2] pt-2 font-mono text-[11px] text-[#475467] dark:border-[#1E2D4D] dark:text-[#98A2B3]">
                  <span>Passed: {telemetry.auditCoverage.passedChecks}</span>
                  <span>Failed: {telemetry.auditCoverage.failedChecks}</span>
                  <span>Skipped: {telemetry.auditCoverage.skippedChecks}</span>
                  <span>Unavailable: {telemetry.auditCoverage.unavailableChecks}</span>
                  <span>N/A: {telemetry.auditCoverage.notApplicableChecks ?? 0}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Interactive Split Workspace: Timeline + Live Browser Frame */}
      <section className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        {/* Left: Interactive Execution Timeline */}
        <div className="flex min-w-0 flex-col rounded-lg border border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="flex items-center justify-between border-b border-[#DFE6F2] px-4 py-3 dark:border-[#1E2D4D]">
            <h2 className="text-sm font-semibold">Execution Timeline ({run.steps.length})</h2>
            {!terminal && (
              <span className="text-[11px] text-[#526078] dark:text-[#98A2B3]">
                Click any step to inspect
              </span>
            )}
          </div>

          {run.steps.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-12 text-center">
              <Loader2 className="h-5 w-5 animate-spin text-blue-600" aria-hidden="true" />
              <p className="text-xs text-[#526078] dark:text-[#98A2B3]">
                Waiting for Playwright worker to begin navigation…
              </p>
            </div>
          ) : (
            <div className="max-h-[480px] divide-y divide-[#DFE6F2] overflow-y-auto dark:divide-[#1E2D4D]">
              <AnimatePresence initial={false}>
                {run.steps.map((step) => {
                  const isSelected = activeStep?.stepNumber === step.stepNumber;
                  return (
                    <motion.button
                      key={step.stepNumber}
                      type="button"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      onClick={() => {
                        setAutoFollow(false);
                        setSelectedStepNumber(step.stepNumber);
                      }}
                      className={[
                        "flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer",
                        isSelected
                          ? "bg-blue-50/80 dark:bg-blue-950/40"
                          : "hover:bg-[#F4F7FC] dark:hover:bg-slate-900/70",
                      ].join(" ")}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <div className="mt-0.5 shrink-0">
                          <StepStatusIcon status={step.status} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span className="shrink-0 font-mono text-[11px] text-slate-400">
                              #{step.stepNumber}
                            </span>
                            <span className="min-w-0 break-words text-xs font-medium text-[#172033] dark:text-slate-100">
                              {step.description}
                            </span>
                          </div>
                          {step.errorDetail && (
                            <p className="line-clamp-2 font-mono text-[11px] text-rose-600 dark:text-rose-400">
                              {step.errorDetail}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <Badge tone={statusTone(step.status)}>{step.status}</Badge>
                        {step.durationMs !== null && (
                          <span className="font-mono text-[11px] text-slate-400">
                            {step.durationMs}ms
                          </span>
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Right: Live Browser Frame & Selected Step Inspector */}
        <div className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="flex items-center justify-between gap-2 border-b border-[#DFE6F2] bg-[#F4F7FC] px-3.5 py-2.5 dark:border-[#1E2D4D] dark:bg-[#090F1D]">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex items-center gap-1" aria-hidden="true">
                <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-700" />
                <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-700" />
                <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-700" />
              </div>
              <span className="truncate rounded-md border border-[#DFE6F2] bg-white px-2.5 py-0.5 font-mono text-[11px] text-[#475467] dark:border-[#1E2D4D] dark:bg-slate-900 dark:text-[#CBD5E1]">
                {activeStep?.url || run.targetUrl}
              </span>
            </div>

            {!autoFollow && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setAutoFollow(true);
                  setSelectedStepNumber(null);
                }}
              >
                Follow Live
              </Button>
            )}
          </div>

          <div className="relative flex min-h-[300px] flex-1 items-center justify-center bg-[#F4F7FC] p-3 dark:bg-[#090F1D]">
            {activeScreenshotStep?.screenshotPath &&
            !brokenArtifactPaths[activeScreenshotStep.screenshotPath] ? (
              <motion.div
                key={activeScreenshotStep.screenshotPath}
                initial={{ opacity: 0.35 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.18 }}
                className="w-full"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/artifacts/${activeScreenshotStep.screenshotPath}?t=${encodeURIComponent(
                    run.lastEventAt ?? String(activeScreenshotStep.stepNumber)
                  )}`}
                  alt={`Browser preview for step ${activeScreenshotStep.stepNumber}`}
                  onError={() => {
                    const failedPath = activeScreenshotStep.screenshotPath;
                    if (!failedPath) return;
                    setBrokenArtifactPaths((prev) =>
                      prev[failedPath] ? prev : { ...prev, [failedPath]: true }
                    );
                  }}
                  className="max-h-[390px] w-full rounded-md border border-[#DFE6F2] object-contain shadow-xs dark:border-[#1E2D4D]"
                />
              </motion.div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-center text-xs text-[#526078] dark:text-[#98A2B3]">
                <Monitor className="h-6 w-6 opacity-50" aria-hidden="true" />
                <span>
                  {terminal
                    ? "No screenshot captured for this run."
                    : "Waiting for browser screenshot…"}
                </span>
              </div>
            )}
          </div>

          {activeStep && (
            <div className="border-t border-[#DFE6F2] px-4 py-3 text-xs dark:border-[#1E2D4D]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-[#172033] dark:text-slate-100">
                  Step #{activeStep.stepNumber}: {activeStep.description}
                </span>
                <Badge tone="neutral">{activeStep.actionType}</Badge>
              </div>
              {activeStep.selector && (
                <p className="mt-1 break-all font-mono text-[11px] text-[#526078] dark:text-[#98A2B3]">
                  Selector: {activeStep.selector}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* AI Executive Summary & Recommendations */}
      <AnimatePresence>
        {(run.executiveSummary || run.aiAnalysis) && (
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="space-y-4"
          >
            <div className="space-y-3 rounded-lg border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles
                    className="h-4 w-4 text-[#315BDB] dark:text-[#6D8FF5]"
                    aria-hidden="true"
                  />
                  <h2 className="text-sm font-semibold">AI Analysis & Executive Summary</h2>
                </div>
                {run.aiAnalysis && (
                  <Badge tone={run.aiAnalysis.source === "ai" ? "info" : "warning"}>
                    {run.aiAnalysis.source === "ai"
                      ? `Generated by ${run.aiAnalysis.provider}`
                      : "Deterministic Telemetry Fallback"}
                  </Badge>
                )}
              </div>

              {run.executiveSummary && (
                <p className="text-sm leading-relaxed text-slate-700 dark:text-[#CBD5E1]">
                  {run.executiveSummary}
                </p>
              )}

              {run.aiAnalysis?.overallAssessment &&
                run.aiAnalysis.overallAssessment !== run.executiveSummary && (
                  <p className="border-t border-[#DFE6F2] pt-3 text-xs leading-relaxed text-[#475467] dark:border-[#1E2D4D] dark:text-[#98A2B3]">
                    {run.aiAnalysis.overallAssessment}
                  </p>
                )}

              {run.aiAnalysis?.degradedReason && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                  Note: {run.aiAnalysis.degradedReason}
                </p>
              )}
            </div>

            {run.aiAnalysis && run.aiAnalysis.recommendations.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-amber-500" aria-hidden="true" />
                  <h2 className="text-sm font-semibold">Actionable Recommendations</h2>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {run.aiAnalysis.recommendations.map((rec, idx) => (
                    <div
                      key={`${rec.area}-${idx}`}
                      className="space-y-2 rounded-lg border border-[#DFE6F2] bg-white p-4 dark:border-[#1E2D4D] dark:bg-[#10192E]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#172033] dark:text-slate-100">
                          {rec.area}
                        </span>
                        <Badge tone={priorityTone(rec.priority)}>{rec.priority}</Badge>
                      </div>
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                        {rec.recommendation}
                      </p>
                      <p className="text-xs leading-relaxed text-[#526078] dark:text-[#98A2B3]">
                        {rec.rationale}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Detected Issues: Separated Browser/Runtime Errors + Website Quality Findings */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[#101828] dark:text-slate-50">
              Detected Issues ({totalDetectedIssues})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#526078] dark:text-[#98A2B3]">
            <span>{run.issues.length} browser/runtime</span>
            <span>·</span>
            <span>{qualityFindings.length} quality findings</span>
          </div>
        </div>

        {totalDetectedIssues === 0 ? (
          <div className="rounded-lg border border-[#DFE6F2] bg-white p-5 text-sm text-[#475467] dark:border-[#1E2D4D] dark:bg-[#10192E] dark:text-[#98A2B3]">
            {!terminal
              ? "Monitoring browser telemetry for errors, broken links, and quality issues…"
              : "No browser errors, failed requests, broken links, or website quality issues were detected during this run."}
          </div>
        ) : (
          <div className="space-y-5">
            {/* Browser & Runtime Errors vs Failed Assertions/Interactions */}
            {run.issues.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#526078] dark:text-[#98A2B3]">
                  Browser &amp; Runtime Errors (
                  {run.issues.filter((i) => isBrowserRuntimeCategory(i.category)).length}) · Failed
                  Assertions &amp; Interactions (
                  {run.issues.filter((i) => !isBrowserRuntimeCategory(i.category)).length})
                </h3>
                {run.issues.map((issue) => (
                  <motion.article
                    key={issue.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-3 rounded-lg border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="text-sm font-semibold text-[#101828] dark:text-slate-50">
                        {issue.title}
                      </h4>
                      <div className="flex items-center gap-1.5">
                        <Badge tone="neutral">{issue.category}</Badge>
                        <Badge tone={severityTone(issue.severity)}>{issue.severity}</Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setInspectedIssue(issue)}
                          aria-label={`Inspect details for ${issue.title}`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          Details
                        </Button>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-700 dark:text-[#CBD5E1]">
                      {issue.explanation}
                    </p>

                    <div className="grid gap-4 border-t border-[#DFE6F2] pt-3 md:grid-cols-2 dark:border-[#1E2D4D]">
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          Reproduction Steps
                        </p>
                        <ol className="list-inside list-decimal space-y-1 text-xs text-[#475467] dark:text-[#98A2B3]">
                          {issue.reproductionSteps.map((step, idx) => (
                            <li key={idx}>{step}</li>
                          ))}
                        </ol>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          Suggested Developer Fix
                        </p>
                        <p className="text-xs leading-relaxed text-[#475467] dark:text-[#98A2B3]">
                          {issue.suggestedFix}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-md border border-[#DFE6F2] bg-[#F4F7FC] p-3 font-mono text-[11px] text-slate-700 dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#CBD5E1]">
                      <div>Page: {issue.evidence.pageUrl}</div>
                      {issue.evidence.requestUrl && <div>Request: {issue.evidence.requestUrl}</div>}
                      {issue.evidence.httpStatus && (
                        <div>HTTP Status: {issue.evidence.httpStatus}</div>
                      )}
                      {issue.evidence.selector && <div>Selector: {issue.evidence.selector}</div>}
                      {issue.evidence.consoleMessage && (
                        <div className="mt-1 break-all text-rose-700 dark:text-rose-400">
                          {issue.evidence.consoleMessage}
                        </div>
                      )}
                    </div>

                    {issue.evidence.screenshotPath && (
                      <div className="overflow-hidden rounded-md border border-[#DFE6F2] dark:border-[#1E2D4D]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={`/api/artifacts/${issue.evidence.screenshotPath}`}
                          alt={`Evidence screenshot for ${issue.title}`}
                          className="max-h-72 w-full bg-slate-100 object-contain dark:bg-[#090F1D]"
                        />
                      </div>
                    )}
                  </motion.article>
                ))}
              </div>
            )}

            {/* Website Quality Findings (Responsive, Accessibility, SEO, Performance) */}
            {qualityFindings.length > 0 && (
              <div className="space-y-3">
                <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#526078] dark:text-[#98A2B3]">
                  Website Quality Findings ({qualityFindings.length})
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {qualityFindings.map((finding) => (
                    <article
                      key={finding.id}
                      className="space-y-3 rounded-lg border border-[#DFE6F2] bg-white p-4 dark:border-[#1E2D4D] dark:bg-[#10192E]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h4 className="text-sm font-semibold text-[#101828] dark:text-slate-50">
                          {finding.title}
                        </h4>
                        <div className="flex items-center gap-1.5">
                          <Badge tone="neutral">{finding.category}</Badge>
                          <Badge tone={severityTone(finding.severity)}>{finding.severity}</Badge>
                        </div>
                      </div>

                      <dl className="space-y-1.5 rounded-md border border-[#DFE6F2] bg-[#F4F7FC] p-3 text-xs dark:border-[#1E2D4D] dark:bg-[#090F1D]">
                        <div>
                          <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#526078]">
                            Actual
                          </dt>
                          <dd className="mt-0.5 font-mono text-rose-700 dark:text-rose-400">
                            {finding.actualValue}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#526078]">
                            Expected
                          </dt>
                          <dd className="mt-0.5 text-slate-700 dark:text-[#CBD5E1]">
                            {finding.expectedValue}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#526078]">
                            Evidence
                          </dt>
                          <dd className="mt-0.5 break-all font-mono text-[11px] text-[#475467] dark:text-[#98A2B3]">
                            {finding.evidence}
                          </dd>
                        </div>
                      </dl>

                      <p className="text-xs leading-relaxed text-[#475467] dark:text-[#98A2B3]">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Suggested Fix:
                        </span>{" "}
                        {finding.suggestedFix}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Validated Test Plan */}
      {run.aiPlan && (
        <section className="space-y-3 rounded-lg border border-[#DFE6F2] bg-white p-5 dark:border-[#1E2D4D] dark:bg-[#10192E]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ListChecks
                className="h-4 w-4 text-[#315BDB] dark:text-[#6D8FF5]"
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold">Validated Test Plan</h2>
            </div>
            <Badge tone={run.aiPlan.source === "ai" ? "info" : "neutral"}>
              {run.aiPlan.source === "ai" ? "AI Planned" : "Deterministic Fallback"}
            </Badge>
          </div>
          <p className="text-xs text-[#475467] dark:text-[#98A2B3]">{run.aiPlan.objective}</p>
          <ul className="divide-y divide-[#DFE6F2] text-xs dark:divide-[#1E2D4D]">
            {run.aiPlan.steps.map((step) => (
              <li key={step.stepNumber} className="flex items-center justify-between gap-3 py-2">
                <span className="text-slate-700 dark:text-[#CBD5E1]">
                  <span className="font-mono text-slate-400">#{step.stepNumber}</span>{" "}
                  {step.description}
                </span>
                <Badge tone="neutral">{step.actionType}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      <IssueDetailDrawer issue={inspectedIssue} onClose={() => setInspectedIssue(null)} />
    </div>
  );
}
