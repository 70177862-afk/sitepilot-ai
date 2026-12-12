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
  capturedAt: z.string(),
});

const planRequestSchema = z.object({
  domSnapshot: domSnapshotSchema,
});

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

  const parsed = planRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid DOM snapshot payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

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
    },
  });

  if (!run) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  const domSnapshot = parsed.data.domSnapshot as unknown as DomSnapshot;
  const { plannedSteps, storedPlan } = await generateValidatedPlanForRun({
    userId: run.userId,
    targetUrl: run.targetUrl,
    instructions: run.instructions ?? undefined,
    viewport: run.viewport,
    depth: run.depth,
    maxSteps: run.maxSteps,
    domSnapshot,
  });

  await prisma.$transaction(async (tx) => {
    await tx.testRun.update({
      where: { id: run.id },
      data: {
        currentStage: "PLAN",
        domSnapshot: domSnapshot as unknown as Prisma.InputJsonValue,
        aiProvider: storedPlan.provider,
        aiModel: storedPlan.model,
        aiPlan: storedPlan as unknown as Prisma.InputJsonValue,
        lastEventAt: new Date(),
      },
    });

    for (const step of plannedSteps) {
      await tx.testStep.upsert({
        where: {
          runId_stepNumber: {
            runId: run.id,
            stepNumber: step.stepNumber,
          },
        },
        create: {
          runId: run.id,
          stepNumber: step.stepNumber,
          actionType: step.actionType,
          description: step.description,
          selector: step.selector,
          status: "PENDING",
        },
        update: {},
      });
    }
  });

  notifyRunUpdated(run.id);

  return NextResponse.json({
    plannedSteps,
    planSource: storedPlan.source,
    objective: storedPlan.objective,
  });
}
