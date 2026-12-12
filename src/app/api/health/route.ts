import { NextResponse } from "next/server";
import { getAIProvider } from "@/ai";
import { prisma } from "@/db/prisma";
import { getEnv, validateProductionReadiness } from "@/lib/env";
import { checkWorkerHealth } from "@/lib/worker-client";

export const dynamic = "force-dynamic";

export async function GET() {
  const env = getEnv();
  const aiProvider = getAIProvider();
  const readiness = validateProductionReadiness(env);

  let databaseStatus: "connected" | "unconfigured" | "error" = "unconfigured";
  let databaseError: string | undefined;

  if (env.DATABASE_URL) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      databaseStatus = "connected";
    } catch (error) {
      databaseStatus = "error";
      databaseError = error instanceof Error ? error.message : "Database connection failed";
    }
  }

  const workerHealth = await checkWorkerHealth();
  const healthy = databaseStatus === "connected";

  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      service: "sitepilot-ai-web",
      timestamp: new Date().toISOString(),
      components: {
        database: {
          provider: "postgresql",
          orm: "prisma",
          status: databaseStatus,
          ...(databaseError ? { error: databaseError } : {}),
        },
        ai: {
          provider: aiProvider.name,
          model: aiProvider.model,
          configured: aiProvider.isConfigured(),
        },
        storage: {
          driver: env.STORAGE_DRIVER,
        },
        worker: {
          url: env.WORKER_URL,
          separateService: true,
          ...workerHealth,
        },
        readiness: {
          ready: readiness.ready,
          warningsCount: readiness.warnings.length,
        },
      },
    },
    { status: healthy ? 200 : 503 }
  );
}
