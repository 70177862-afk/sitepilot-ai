import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { getServerSession } from "@/lib/auth";
import { cancelRunForUser } from "@/lib/run-cancellation";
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

  const outcome = await cancelRunForUser(id, session.user.id, {
    findRun: (runId, userId) =>
      prisma.testRun.findFirst({
        where: { id: runId, userId },
        select: { id: true, status: true },
      }),
    cancelWorker: (runId) => cancelWorkerJob(runId),
    markCancelledInDb: async (runId, now) => {
      const updatedCount = await prisma.$transaction(async (tx) => {
        const res = await tx.testRun.updateMany({
          where: {
            id: runId,
            status: { in: ["QUEUED", "RUNNING"] },
          },
          data: {
            status: "CANCELLED",
            completedAt: now,
            lastEventAt: now,
          },
        });

        if (res.count > 0) {
          await tx.testStep.updateMany({
            where: { runId, status: { in: ["PENDING", "RUNNING"] } },
            data: { status: "SKIPPED" },
          });
        }

        return res.count;
      });

      if (updatedCount > 0) {
        return "CANCELLED";
      }

      const latest = await prisma.testRun.findUnique({
        where: { id: runId },
        select: { status: true },
      });
      return latest?.status ?? "CANCELLED";
    },
    notifyUpdated: notifyRunUpdated,
    warn: (message, err) => console.warn(message, err),
  });

  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.httpStatus });
  }

  return NextResponse.json(
    {
      cancelled: outcome.cancelled,
      status: outcome.status,
      alreadyCancelled: outcome.alreadyCancelled ?? false,
      alreadyFinished: outcome.alreadyFinished ?? false,
      workerStatus: outcome.workerStatus,
    },
    { status: outcome.httpStatus }
  );
}
