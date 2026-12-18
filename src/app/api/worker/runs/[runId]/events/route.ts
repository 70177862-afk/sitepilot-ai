import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { analyzeCompletedRunWithAI, type ScreenshotAttachment } from "@/ai";
import { prisma } from "@/db/prisma";
import { notifyRunUpdated } from "@/lib/run-events";
import { getStorageProvider } from "@/lib/storage";
import { verifyWorkerSecret } from "@/lib/worker-auth";
import type { DomSnapshot, TelemetrySummary } from "@/types/testing";

export const dynamic = "force-dynamic";

const runStageEnum = z.enum(["INIT", "INSPECT", "PLAN", "EXECUTE", "ANALYZE", "REPORT"]);
const stepActionEnum = z.enum([
  "NAVIGATE",
  "INSPECT",
  "CLICK",
  "FILL",
  "SUBMIT",
  "CHECK_LINKS",
  "ASSERT",
  "WAIT",
]);
const stepStatusEnum = z.enum(["PENDING", "RUNNING", "PASSED", "FAILED", "SKIPPED"]);
const issueCategoryEnum = z.enum([
  "CONSOLE_ERROR",
  "PAGE_ERROR",
  "NETWORK_ERROR",
  "BROKEN_LINK",
  "INTERACTION_FAILURE",
  "FORM_ERROR",
]);
const issueSeverityEnum = z.enum(["CRITICAL", "HIGH", "MEDIUM", "LOW"]);

const workerEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("run:started"),
    runId: z.string().uuid(),
    workerJobId: z.string().min(1),
    timestamp: z.string(),
  }),
  z.object({
    type: z.literal("run:stage"),
    runId: z.string().uuid(),
    stage: runStageEnum,
    domSnapshot: z.record(z.unknown()).optional(),
    timestamp: z.string(),
  }),
  z.object({
    type: z.literal("step:update"),
    runId: z.string().uuid(),
    stepNumber: z.number().int().min(1),
    actionType: stepActionEnum,
    description: z.string().min(1),
    selector: z.string().optional(),
    url: z.string().optional(),
    status: stepStatusEnum,
    durationMs: z.number().int().min(0).optional(),
    errorDetail: z.string().optional(),
    screenshotBase64: z.string().max(8_000_000).optional(),
    telemetrySummary: z.record(z.unknown()).optional(),
    timestamp: z.string(),
  }),
  z.object({
    type: z.literal("run:completed"),
    runId: z.string().uuid(),
    healthScore: z.number().int().min(0).max(100),
    executiveSummary: z.string().min(1),
    telemetrySummary: z.record(z.unknown()),
    issues: z.array(
      z.object({
        stepNumber: z.number().int().min(1).optional(),
        category: issueCategoryEnum,
        severity: issueSeverityEnum,
        title: z.string().min(1),
        explanation: z.string().min(1),
        reproductionSteps: z.array(z.string()),
        suggestedFix: z.string().min(1),
        evidence: z
          .object({
            pageUrl: z.string(),
            selector: z.string().optional(),
            httpStatus: z.number().int().optional(),
            requestUrl: z.string().optional(),
            consoleMessage: z.string().optional(),
            stackTrace: z.string().optional(),
            screenshotBase64: z.string().optional(),
            observedAt: z.string(),
          })
          .passthrough(),
      })
    ),
    incompleteFlows: z.array(z.string()).optional(),
    durationMs: z.number().int().min(0),
    timestamp: z.string(),
  }),
  z.object({
    type: z.literal("run:failed"),
    runId: z.string().uuid(),
    errorMessage: z.string().min(1),
    durationMs: z.number().int().min(0),
    timestamp: z.string(),
  }),
  z.object({
    type: z.literal("run:cancelled"),
    runId: z.string().uuid(),
    durationMs: z.number().int().min(0),
    timestamp: z.string(),
  }),
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ runId: string }> }
) {
  if (!verifyWorkerSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { runId } = await context.params;
  if (!z.string().uuid().safeParse(runId).success) {
    return NextResponse.json({ error: "Invalid runId" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = workerEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid worker event payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const event = parsed.data;
  if (event.runId !== runId) {
    return NextResponse.json({ error: "Mismatched runId in payload" }, { status: 400 });
  }

  const existingRun = await prisma.testRun.findUnique({
    where: { id: runId },
    select: {
      id: true,
      userId: true,
      targetUrl: true,
      instructions: true,
      viewport: true,
      depth: true,
      domSnapshot: true,
      status: true,
    },
  });

  if (!existingRun) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  if (
    existingRun.status === "CANCELLED" ||
    existingRun.status === "COMPLETED" ||
    existingRun.status === "FAILED"
  ) {
    return NextResponse.json({
      ok: true,
      ignored: true,
      status: existingRun.status,
    });
  }

  const now = new Date();
  const storage = getStorageProvider();

  switch (event.type) {
    case "run:started": {
      await prisma.testRun.update({
        where: { id: runId },
        data: {
          status: "RUNNING",
          workerJobId: event.workerJobId,
          startedAt: now,
          lastEventAt: now,
        },
      });
      break;
    }

    case "run:stage": {
      await prisma.testRun.update({
        where: { id: runId },
        data: {
          currentStage: event.stage,
          lastEventAt: now,
          ...(event.domSnapshot
            ? { domSnapshot: event.domSnapshot as Prisma.InputJsonValue }
            : {}),
        },
      });
      break;
    }

    case "step:update": {
      let screenshotPath: string | undefined;
      if (event.screenshotBase64) {
        try {
          const buffer = Buffer.from(event.screenshotBase64, "base64");
          screenshotPath = await storage.saveArtifact(
            `runs/${runId}/step-${event.stepNumber}.png`,
            buffer
          );
          console.info(
            `[events] Saved step screenshot run=${runId} step=${event.stepNumber} driver=${storage.driver} bytes=${buffer.length} path=${screenshotPath}`
          );
        } catch (err) {
          console.error(
            `[events] Failed saving step screenshot run=${runId} step=${event.stepNumber} driver=${storage.driver}:`,
            err instanceof Error ? err.message : String(err)
          );
        }
      } else if (event.status === "PASSED" || event.status === "FAILED") {
        console.warn(
          `[events] No screenshotBase64 received for run=${runId} step=${event.stepNumber} status=${event.status}`
        );
      }

      const existingStep = await prisma.testStep.findUnique({
        where: { runId_stepNumber: { runId, stepNumber: event.stepNumber } },
        select: { status: true },
      });
      const existingIsTerminal =
        existingStep?.status === "PASSED" ||
        existingStep?.status === "FAILED" ||
        existingStep?.status === "SKIPPED";
      const incomingIsNonTerminal = event.status === "PENDING" || event.status === "RUNNING";

      if (existingIsTerminal && incomingIsNonTerminal) {
        // Ignore out-of-order late RUNNING/PENDING callback after step already finalized
        break;
      }

      await prisma.$transaction([
        prisma.testStep.upsert({
          where: {
            runId_stepNumber: {
              runId,
              stepNumber: event.stepNumber,
            },
          },
          create: {
            runId,
            stepNumber: event.stepNumber,
            actionType: event.actionType,
            description: event.description,
            selector: event.selector,
            url: event.url,
            status: event.status,
            durationMs: event.durationMs,
            errorDetail: event.errorDetail,
            screenshotPath,
          },
          update: {
            actionType: event.actionType,
            description: event.description,
            selector: event.selector,
            url: event.url,
            // Never allow a late/concurrent RUNNING or PENDING event to overwrite an existing step status
            ...(incomingIsNonTerminal ? {} : { status: event.status }),
            durationMs: event.durationMs,
            errorDetail: event.errorDetail,
            ...(screenshotPath ? { screenshotPath } : {}),
          },
        }),
        prisma.testRun.update({
          where: { id: runId },
          data: {
            lastEventAt: now,
            ...(event.telemetrySummary
              ? { telemetrySummary: event.telemetrySummary as Prisma.InputJsonValue }
              : {}),
          },
        }),
      ]);
      break;
    }

    case "run:completed": {
      await prisma.$transaction([
        prisma.testStep.updateMany({
          where: { runId, status: "RUNNING" },
          data: {
            status: "FAILED",
            errorDetail: "Step did not report completion before the run finalized.",
          },
        }),
        prisma.testStep.updateMany({
          where: { runId, status: "PENDING" },
          data: { status: "SKIPPED" },
        }),
        prisma.testRun.update({
          where: { id: runId },
          data: { currentStage: "ANALYZE", lastEventAt: now },
        }),
      ]);

      const steps = await prisma.testStep.findMany({
        where: { runId },
        orderBy: { stepNumber: "asc" },
        select: {
          id: true,
          stepNumber: true,
          actionType: true,
          description: true,
          status: true,
          screenshotPath: true,
          errorDetail: true,
        },
      });
      const stepByNumber = new Map(steps.map((s) => [s.stepNumber, s]));

      const screenshots: ScreenshotAttachment[] = [];
      for (const step of steps) {
        if (screenshots.length >= 2) break;
        if (!step.screenshotPath) continue;
        try {
          const buf = await storage.readArtifact(step.screenshotPath);
          screenshots.push({
            label: `Step ${step.stepNumber}: ${step.description}`,
            base64Png: buf.toString("base64"),
          });
        } catch {
          // Ignore missing local screenshot
        }
      }

      const passedSteps = steps.filter((s) => s.status === "PASSED").length;
      const failedSteps = steps.filter((s) => s.status === "FAILED").length;
      const stepSummaries = steps.map(
        (s) =>
          `Step ${s.stepNumber} [${s.actionType}] ${s.description} -> ${s.status}${
            s.errorDetail ? ` (${s.errorDetail.slice(0, 120)})` : ""
          }`
      );

      const aiAnalysisResult = await analyzeCompletedRunWithAI({
        userId: existingRun.userId,
        targetUrl: existingRun.targetUrl,
        instructions: existingRun.instructions ?? undefined,
        viewport: existingRun.viewport,
        depth: existingRun.depth,
        passedSteps,
        failedSteps,
        stepSummaries,
        domSnapshot: (existingRun.domSnapshot as DomSnapshot | null) ?? undefined,
        telemetrySummary: event.telemetrySummary as unknown as TelemetrySummary,
        observedIssues: event.issues,
        fallbackSummary: event.executiveSummary,
        screenshots,
      });

      const preparedIssues = await Promise.all(
        aiAnalysisResult.enrichedIssues.map(async (issue, index) => {
          const matchedStep = issue.stepNumber ? stepByNumber.get(issue.stepNumber) : undefined;
          let screenshotPath = matchedStep?.screenshotPath ?? undefined;

          if (issue.evidence.screenshotBase64) {
            try {
              const buffer = Buffer.from(issue.evidence.screenshotBase64, "base64");
              screenshotPath = await storage.saveArtifact(
                `runs/${runId}/issue-${index + 1}.png`,
                buffer
              );
            } catch (err) {
              console.warn("[events] Failed saving issue screenshot artifact:", err);
            }
          }

          const { screenshotBase64: _discardBase64, ...restEvidence } = issue.evidence;
          void _discardBase64;

          return {
            runId,
            stepId: matchedStep?.id ?? null,
            category: issue.category,
            severity: issue.severity,
            title: issue.title,
            explanation: issue.explanation,
            reproductionSteps: issue.reproductionSteps as Prisma.InputJsonValue,
            suggestedFix: issue.suggestedFix,
            evidence: {
              ...restEvidence,
              ...(screenshotPath ? { screenshotPath } : {}),
            } as Prisma.InputJsonValue,
          };
        })
      );

      const hasIncompleteFlows = Boolean(
        event.incompleteFlows && event.incompleteFlows.length > 0
      );
      const finalRunStatus = hasIncompleteFlows ? "FAILED" : "COMPLETED";
      const incompleteMessage = hasIncompleteFlows
        ? `Incomplete test coverage — requested flow(s) not completed: ${event.incompleteFlows!.join("; ")}`
        : null;

      await prisma.$transaction(async (tx) => {
        await tx.testStep.updateMany({
          where: { runId, status: "RUNNING" },
          data: {
            status: "FAILED",
            errorDetail: "Step did not report completion before the run finalized.",
          },
        });
        await tx.testStep.updateMany({
          where: { runId, status: "PENDING" },
          data: { status: "SKIPPED" },
        });
        await tx.detectedIssue.deleteMany({ where: { runId } });
        if (preparedIssues.length > 0) {
          await tx.detectedIssue.createMany({ data: preparedIssues });
        }
        await tx.testRun.update({
          where: { id: runId },
          data: {
            status: finalRunStatus,
            currentStage: "REPORT",
            healthScore: event.healthScore,
            executiveSummary: aiAnalysisResult.executiveSummary,
            telemetrySummary: event.telemetrySummary as Prisma.InputJsonValue,
            errorMessage: incompleteMessage,
            aiProvider: aiAnalysisResult.storedAnalysis.provider,
            aiModel: aiAnalysisResult.storedAnalysis.model,
            aiAnalysis: aiAnalysisResult.storedAnalysis as unknown as Prisma.InputJsonValue,
            completedAt: now,
            durationMs: event.durationMs,
            lastEventAt: now,
          },
        });
      });
      console.info(
        `[events] Persisted final run run=${runId} status=${finalRunStatus} healthScore=${event.healthScore} incompleteFlows=${event.incompleteFlows?.length ?? 0} issues=${preparedIssues.length}`
      );
      break;
    }

    case "run:failed": {
      await prisma.$transaction([
        prisma.testStep.updateMany({
          where: { runId, status: "RUNNING" },
          data: { status: "FAILED", errorDetail: event.errorMessage },
        }),
        prisma.testStep.updateMany({
          where: { runId, status: "PENDING" },
          data: { status: "SKIPPED" },
        }),
        prisma.testRun.update({
          where: { id: runId },
          data: {
            status: "FAILED",
            errorMessage: event.errorMessage,
            completedAt: now,
            durationMs: event.durationMs,
            lastEventAt: now,
          },
        }),
      ]);
      break;
    }

    case "run:cancelled": {
      await prisma.$transaction([
        prisma.testStep.updateMany({
          where: { runId, status: { in: ["PENDING", "RUNNING"] } },
          data: { status: "SKIPPED" },
        }),
        prisma.testRun.update({
          where: { id: runId },
          data: {
            status: "CANCELLED",
            completedAt: now,
            durationMs: event.durationMs,
            lastEventAt: now,
          },
        }),
      ]);
      break;
    }
  }

  notifyRunUpdated(runId);

  return NextResponse.json({ ok: true });
}
