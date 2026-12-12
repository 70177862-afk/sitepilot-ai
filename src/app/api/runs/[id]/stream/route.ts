import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { getServerSession } from "@/lib/auth";
import { subscribeToRun } from "@/lib/run-events";
import {
  computeRunFingerprint,
  isTerminalRunStatus,
  runIncludeQuery,
  serializeTestRun,
} from "@/lib/run-serializer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  request: Request,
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

  const initialRecord = await prisma.testRun.findFirst({
    where: { id, userId: session.user.id },
    include: runIncludeQuery,
  });

  if (!initialRecord) {
    return NextResponse.json({ error: "Test run not found" }, { status: 404 });
  }

  const encoder = new TextEncoder();
  const userId = session.user.id;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let syncing = false;
      let syncPending = false;
      let lastFingerprint = "";
      let eventId = 1;

      const sendEvent = (eventName: string, data: unknown) => {
        if (closed) return;
        const payload = `id: ${eventId++}\nevent: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
        controller.enqueue(encoder.encode(payload));
      };

      const sendComment = (comment: string) => {
        if (closed) return;
        controller.enqueue(encoder.encode(`: ${comment}\n\n`));
      };

      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(pollTimer);
        clearInterval(heartbeatTimer);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      };

      const pushSnapshot = (serialized: ReturnType<typeof serializeTestRun>) => {
        const fingerprint = computeRunFingerprint(serialized);
        if (fingerprint !== lastFingerprint) {
          lastFingerprint = fingerprint;
          sendEvent("snapshot", serialized);
        }
        if (isTerminalRunStatus(serialized.status)) {
          sendEvent("done", { status: serialized.status });
          cleanup();
        }
      };

      const syncFromDatabase = async () => {
        if (closed) return;
        if (syncing) {
          syncPending = true;
          return;
        }
        syncing = true;
        try {
          const latest = await prisma.testRun.findFirst({
            where: { id, userId },
            include: runIncludeQuery,
          });
          if (!latest) {
            sendEvent("error", { message: "Test run no longer exists." });
            cleanup();
            return;
          }
          pushSnapshot(serializeTestRun(latest));
        } catch (err) {
          sendEvent("stream_warning", {
            message: err instanceof Error ? err.message : "Transient database sync error",
          });
        } finally {
          syncing = false;
          if (syncPending && !closed) {
            syncPending = false;
            void syncFromDatabase();
          }
        }
      };

      const unsubscribe = subscribeToRun(id, () => {
        void syncFromDatabase();
      });

      // Fallback poll ensures cross-instance consistency when deployed on serverless (Vercel)
      const pollTimer = setInterval(() => {
        void syncFromDatabase();
      }, 900);

      const heartbeatTimer = setInterval(() => {
        sendComment("keepalive");
      }, 15000);

      request.signal.addEventListener("abort", cleanup);

      // Push initial snapshot immediately
      pushSnapshot(serializeTestRun(initialRecord));
    },
  });

  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
