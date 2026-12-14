import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { generateValidatedPlanForRun } from "@/ai";
import { prisma } from "@/db/prisma";
import { notifyRunUpdated } from "@/lib/run-events";
import { verifyWorkerSecret } from "@/lib/worker-auth";
import type { DomSnapshot } from "@/types/testing";

export const dynamic = "force-dynamic";

const domSnapshotSchema = z.object({
  url: z.string(),
  title: z.string(),
  headings: z.array(z.string()),
  links: z.array(z.record(z.unknown())),
  buttons: z.array(z.record(z.unknown())),
  inputs: z.array(z.record(z.unknown())),
  formsCount: z.number().int().min(0),
  visibleTextExcerpt: z.string().optional(),
  auditMetrics: z.record(z.unknown()).optional(),
  capturedAt: z.string(),
});

const planRequestSchema = z.object({
  domSnapshot: domSnapshotSchema,
});

export async function POST(
  request: Request,
  context: { params: Promise<{ runId: string }> }
) {
  const reqStart = Date.now();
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

  const parsed = planRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid DOM snapshot payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const run = await prisma.testRun.findUnique({
      where: { id: runId },
      select: {
        id: true,
        userId: true,
        targetUrl: true,
        instructions: true,
        viewport: true,
        depth: true,
        maxSteps: true,
        status: true,
        currentStage: true,
      },
    });

    if (!run) {
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }

    if (run.status === "CANCELLED" || run.status === "COMPLETED" || run.status === "FAILED") {
      console.info(`[plan] Ignoring plan request for terminal run=${runId} status=${run.status}`);
      return NextResponse.json({
        plannedSteps: [],
        ignored: true,
        status: run.status,
      });
    }

    const domSnapshot = parsed.data.domSnapshot as unknown as DomSnapshot;
    console.info(
      `[plan] Request received run=${runId} stage=${run.currentStage} links=${domSnapshot.links.length} buttons=${domSnapshot.buttons.length} inputs=${domSnapshot.inputs.length}`
    );

    const { plannedSteps, storedPlan } = await generateValidatedPlanForRun({
      userId: run.userId,
      targetUrl: run.targetUrl,
      instructions: run.instructions ?? undefined,
      viewport: run.viewport,
      depth: run.depth,
      maxSteps: run.maxSteps,
      domSnapshot,
    });

    const persistStart = Date.now();
    await prisma.$transaction(async (tx) => {
      const latestRun = await tx.testRun.findUnique({
        where: { id: run.id },
        select: { status: true, currentStage: true },
      });

      if (
        !latestRun ||
        latestRun.status === "CANCELLED" ||
        latestRun.status === "COMPLETED" ||
        latestRun.status === "FAILED"
      ) {
        return;
      }

      const canSetPlanStage =
        latestRun.currentStage === "INIT" ||
        latestRun.currentStage === "INSPECT" ||
        latestRun.currentStage === "PLAN";

      await tx.testRun.update({
        where: { id: run.id },
        data: {
          ...(canSetPlanStage ? { currentStage: "PLAN" } : {}),
          domSnapshot: domSnapshot as unknown as Prisma.InputJsonValue,
          aiProvider: storedPlan.provider,
          aiModel: storedPlan.model,
          aiPlan: storedPlan as unknown as Prisma.InputJsonValue,
          lastEventAt: new Date(),
        },
      });

      if (plannedSteps.length > 0) {
        await tx.testStep.createMany({
          data: plannedSteps.map((step) => ({
            runId: run.id,
            stepNumber: step.stepNumber,
            actionType: step.actionType,
            description: step.description,
            selector: step.selector,
            status: "PENDING",
          })),
          skipDuplicates: true,
        });
      }
    });

    notifyRunUpdated(run.id);
    console.info(
      `[plan] Persisted run=${runId} source=${storedPlan.source} steps=${plannedSteps.length} dbMs=${Date.now() - persistStart} totalMs=${Date.now() - reqStart}`
    );

    return NextResponse.json({
      plannedSteps,
      planSource: storedPlan.source,
      objective: storedPlan.objective,
    });
  } catch (err) {
    console.error(`[plan] Unexpected error for run=${runId} after ${Date.now() - reqStart}ms:`, err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate test plan" },
      { status: 500 }
    );
  }
}
