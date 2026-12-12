import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { getServerSession } from "@/lib/auth";
import { notifyRunUpdated } from "@/lib/run-events";
import { cancelWorkerJob } from "@/lib/worker-client";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid run ID" }, { status: 400 });
  }

  const run = await prisma.testRun.findFirst({
    where: {
      id,
      userId: session.user.id,
    },
    select: { id: true, status: true },
  });

  if (!run) {
    return NextResponse.json({ error: "Test run not found" }, { status: 404 });
  }

  if (run.status !== "QUEUED" && run.status !== "RUNNING") {
    return NextResponse.json({ error: `Run is already ${run.status}` }, { status: 409 });
  }

  try {
    const workerResult = await cancelWorkerJob(run.id);
    if (!workerResult.cancelled) {
      await prisma.$transaction([
        prisma.testStep.updateMany({
          where: { runId: run.id, status: { in: ["PENDING", "RUNNING"] } },
          data: { status: "SKIPPED" },
        }),
        prisma.testRun.update({
          where: { id: run.id },
          data: {
            status: "CANCELLED",
            completedAt: new Date(),
            lastEventAt: new Date(),
          },
        }),
      ]);
    }
    notifyRunUpdated(run.id);
    return NextResponse.json({ cancelled: true, workerStatus: workerResult.status ?? "CANCELLED" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to cancel worker job" },
      { status: 502 }
    );
  }
}
