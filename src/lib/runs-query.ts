import type { Prisma, RunStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/db/prisma";

export const runFilterSchema = z.object({
  q: z.string().trim().max(200).optional(),
  status: z
    .enum(["ALL", "QUEUED", "RUNNING", "COMPLETED", "FAILED", "CANCELLED"])
    .default("ALL"),
  from: z.string().optional(),
  to: z.string().optional(),
  minHealth: z.coerce.number().int().min(0).max(100).optional(),
  maxHealth: z.coerce.number().int().min(0).max(100).optional(),
  issues: z
    .enum(["ALL", "WITH_ISSUES", "NO_ISSUES", "CRITICAL_OR_HIGH"])
    .default("ALL"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export type RunFilterParams = z.infer<typeof runFilterSchema>;

export function parseRunFilters(input: Record<string, string | string[] | undefined>): RunFilterParams {
  const flat: Record<string, string | undefined> = {};
  for (const [key, val] of Object.entries(input)) {
    const first = Array.isArray(val) ? val[0] : val;
    if (first !== undefined && first !== "") {
      flat[key] = first;
    }
  }
  const parsed = runFilterSchema.safeParse(flat);
  if (!parsed.success) {
    return runFilterSchema.parse({});
  }
  return parsed.data;
}

export function buildRunsWhereClause(
  userId: string,
  filters: RunFilterParams
): Prisma.TestRunWhereInput {
  const where: Prisma.TestRunWhereInput = { userId };

  if (filters.q) {
    where.OR = [
      { targetUrl: { contains: filters.q, mode: "insensitive" } },
      { domain: { contains: filters.q, mode: "insensitive" } },
      { instructions: { contains: filters.q, mode: "insensitive" } },
    ];
  }

  if (filters.status !== "ALL") {
    where.status = filters.status as RunStatus;
  }

  if (filters.from || filters.to) {
    const createdAtFilter: Prisma.DateTimeFilter = {};
    if (filters.from) {
      const fromDate = new Date(filters.from);
      if (!Number.isNaN(fromDate.getTime())) {
        createdAtFilter.gte = fromDate;
      }
    }
    if (filters.to) {
      const toDate = new Date(filters.to);
      if (!Number.isNaN(toDate.getTime())) {
        // Include full end day if date-only YYYY-MM-DD was provided
        if (/^\d{4}-\d{2}-\d{2}$/.test(filters.to)) {
          toDate.setUTCHours(23, 59, 59, 999);
        }
        createdAtFilter.lte = toDate;
      }
    }
    if (createdAtFilter.gte || createdAtFilter.lte) {
      where.createdAt = createdAtFilter;
    }
  }

  if (filters.minHealth !== undefined || filters.maxHealth !== undefined) {
    const healthFilter: Prisma.IntNullableFilter = {};
    if (filters.minHealth !== undefined) healthFilter.gte = filters.minHealth;
    if (filters.maxHealth !== undefined) healthFilter.lte = filters.maxHealth;
    where.healthScore = healthFilter;
  }

  switch (filters.issues) {
    case "WITH_ISSUES":
      where.issues = { some: {} };
      break;
    case "NO_ISSUES":
      where.issues = { none: {} };
      break;
    case "CRITICAL_OR_HIGH":
      where.issues = { some: { severity: { in: ["CRITICAL", "HIGH"] } } };
      break;
    case "ALL":
      break;
  }

  return where;
}

export async function queryUserRuns(userId: string, filters: RunFilterParams) {
  const where = buildRunsWhereClause(userId, filters);
  const skip = (filters.page - 1) * filters.pageSize;

  const [totalCount, runs] = await Promise.all([
    prisma.testRun.count({ where }),
    prisma.testRun.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: filters.pageSize,
      select: {
        id: true,
        targetUrl: true,
        domain: true,
        instructions: true,
        viewport: true,
        depth: true,
        status: true,
        currentStage: true,
        healthScore: true,
        executiveSummary: true,
        aiProvider: true,
        aiAnalysis: true,
        aiPlan: true,
        durationMs: true,
        createdAt: true,
        completedAt: true,
        _count: {
          select: {
            steps: true,
            issues: true,
          },
        },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / filters.pageSize));

  return {
    runs: runs.map((run) => {
      const analysisObj =
        run.aiAnalysis && typeof run.aiAnalysis === "object"
          ? (run.aiAnalysis as { source?: string })
          : null;
      const planObj =
        run.aiPlan && typeof run.aiPlan === "object"
          ? (run.aiPlan as { source?: string })
          : null;
      const aiSource: "ai" | "fallback" | null =
        analysisObj?.source === "ai"
          ? "ai"
          : analysisObj?.source === "fallback" || planObj?.source === "fallback"
            ? "fallback"
            : null;

      return {
        id: run.id,
        targetUrl: run.targetUrl,
        domain: run.domain,
        instructions: run.instructions,
        viewport: run.viewport,
        depth: run.depth,
        status: run.status,
        currentStage: run.currentStage,
        healthScore: run.healthScore,
        executiveSummary: run.executiveSummary,
        aiProvider: run.aiProvider,
        aiSource,
        durationMs: run.durationMs,
        createdAt: run.createdAt.toISOString(),
        completedAt: run.completedAt ? run.completedAt.toISOString() : null,
        _count: run._count,
      };
    }),
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      totalCount,
      totalPages,
      hasNextPage: filters.page < totalPages,
      hasPrevPage: filters.page > 1,
    },
  };
}
