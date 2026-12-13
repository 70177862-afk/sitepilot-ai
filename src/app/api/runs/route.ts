import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { getServerSession } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { parseRunFilters, queryUserRuns } from "@/lib/runs-query";
import { validateTargetUrl } from "@/lib/url-guard";
import { dispatchWorkerJob } from "@/lib/worker-client";

export const dynamic = "force-dynamic";

const createRunSchema = z.object({
  targetUrl: z.string().min(1, "Target URL is required"),
  instructions: z.string().max(4000).optional(),
  viewport: z.enum(["DESKTOP", "MOBILE"]).default("DESKTOP"),
  depth: z.enum(["SMOKE", "STANDARD"]).default("STANDARD"),
  maxSteps: z.number().int().min(1).max(20).default(12),
});

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawParams: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    rawParams[key] = value;
  });

  const filters = parseRunFilters(rawParams);
  const result = await queryUserRuns(session.user.id, filters);

  return NextResponse.json({
    ...result,
    filters,
  });
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createRunSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const urlCheck = validateTargetUrl(parsed.data.targetUrl);
  if (!urlCheck.valid) {
    return NextResponse.json({ error: urlCheck.error }, { status: 400 });
  }

  const env = getEnv();
  const activeUserRuns = await prisma.testRun.count({
    where: {
      userId: session.user.id,
      status: { in: ["QUEUED", "RUNNING"] },
    },
  });

  if (activeUserRuns >= env.MAX_ACTIVE_RUNS_PER_USER) {
    return NextResponse.json(
      {
        error: `Concurrency limit reached (${activeUserRuns}/${env.MAX_ACTIVE_RUNS_PER_USER} active runs). Wait for an active run to finish or cancel one.`,
      },
      { status: 429 }
    );
  }

  const run = await prisma.testRun.create({
    data: {
      userId: session.user.id,
      targetUrl: urlCheck.normalizedUrl,
      domain: urlCheck.domain,
      instructions: parsed.data.instructions?.trim() || null,
      viewport: parsed.data.viewport,
      depth: parsed.data.depth,
      maxSteps: parsed.data.maxSteps,
      status: "QUEUED",
      currentStage: "INIT",
    },
  });

  const requestOrigin = new URL(request.url).origin;
  const configuredAppUrl =
    env.BETTER_AUTH_URL ||
    (env.NEXT_PUBLIC_APP_URL && env.NEXT_PUBLIC_APP_URL !== "http://localhost:3000"
      ? env.NEXT_PUBLIC_APP_URL
      : undefined);
  const appBaseUrl = (configuredAppUrl || requestOrigin).replace(/\/$/, "");
  const callbackUrl = `${appBaseUrl}/api/worker/runs/${run.id}/events`;
  const planCallbackUrl = `${appBaseUrl}/api/worker/runs/${run.id}/plan`;

  console.info(
    `[runs] Dispatching run=${run.id} target=${run.targetUrl} appBaseUrl=${appBaseUrl}`
  );

  try {
    const dispatch = await dispatchWorkerJob({
      runId: run.id,
      targetUrl: run.targetUrl,
      instructions: run.instructions ?? undefined,
      viewport: run.viewport,
      depth: run.depth,
      maxSteps: run.maxSteps,
      callbackUrl,
      planCallbackUrl,
    });

    const updatedRun = await prisma.testRun.update({
      where: { id: run.id },
      data: {
        workerJobId: dispatch.job?.workerJobId ?? null,
      },
    });

    console.info(
      `[runs] Enqueued run=${run.id} workerJobId=${dispatch.job?.workerJobId ?? "unknown"}`
    );

    return NextResponse.json({ run: updatedRun }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to dispatch job to worker.";
    console.error(`[runs] Dispatch failed for run=${run.id}: ${message}`);
    await prisma.testRun.update({
      where: { id: run.id },
      data: {
        status: "FAILED",
        errorMessage: message,
        completedAt: new Date(),
      },
    });

    return NextResponse.json({ error: message, runId: run.id }, { status: 502 });
  }
}
