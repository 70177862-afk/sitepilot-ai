import { prisma } from "@/db/prisma";

export interface DailyTrendPoint {
  date: string; // YYYY-MM-DD
  runs: number;
  completedRuns: number;
  failedRuns: number;
  issues: number;
  avgHealthScore: number | null;
}

export interface SeverityCount {
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  count: number;
}

export interface CategoryCount {
  category: string;
  count: number;
}

export interface DomainSummary {
  domain: string;
  runs: number;
  latestHealthScore: number | null;
  lastRunAt: string;
}

export interface DashboardAnalytics {
  totalRuns: number;
  completedRuns: number;
  failedRuns: number;
  cancelledRuns: number;
  activeRuns: number;
  passRate: number | null;
  avgHealthScore: number | null;
  totalIssues: number;
  issuesBySeverity: SeverityCount[];
  issuesByCategory: CategoryCount[];
  dailyTrend: DailyTrendPoint[];
  topDomains: DomainSummary[];
}

export interface AnalyticsRunInput {
  id: string;
  domain: string;
  status: string;
  healthScore: number | null;
  createdAt: Date;
  _count: { issues: number };
}

export function buildAnalyticsFromRecords(params: {
  runs: AnalyticsRunInput[];
  severityGroups: Array<{ severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW"; count: number }>;
  categoryGroups: Array<{ category: string; count: number }>;
  days?: number;
  now?: Date;
}): DashboardAnalytics {
  const { runs, severityGroups, categoryGroups, days = 14, now = new Date() } = params;

  const totalRuns = runs.length;
  let completedRuns = 0;
  let failedRuns = 0;
  let cancelledRuns = 0;
  let activeRuns = 0;
  let healthSum = 0;
  let healthCount = 0;
  let totalIssues = 0;

  const domainMap = new Map<
    string,
    { runs: number; latestHealthScore: number | null; lastRunAt: Date }
  >();

  // Initialize last N days buckets (UTC YYYY-MM-DD)
  const dayBuckets = new Map<
    string,
    {
      runs: number;
      completedRuns: number;
      failedRuns: number;
      issues: number;
      healthSum: number;
      healthCount: number;
    }
  >();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    const key = d.toISOString().slice(0, 10);
    dayBuckets.set(key, {
      runs: 0,
      completedRuns: 0,
      failedRuns: 0,
      issues: 0,
      healthSum: 0,
      healthCount: 0,
    });
  }

  for (const run of runs) {
    if (run.status === "COMPLETED") completedRuns += 1;
    else if (run.status === "FAILED") failedRuns += 1;
    else if (run.status === "CANCELLED") cancelledRuns += 1;
    else activeRuns += 1;

    if (run.status === "COMPLETED" && run.healthScore !== null) {
      healthSum += run.healthScore;
      healthCount += 1;
    }
    totalIssues += run._count.issues;

    const existingDomain = domainMap.get(run.domain);
    if (!existingDomain) {
      domainMap.set(run.domain, {
        runs: 1,
        latestHealthScore: run.healthScore,
        lastRunAt: run.createdAt,
      });
    } else {
      existingDomain.runs += 1;
      if (run.createdAt > existingDomain.lastRunAt) {
        existingDomain.lastRunAt = run.createdAt;
        if (run.healthScore !== null) {
          existingDomain.latestHealthScore = run.healthScore;
        }
      }
    }

    const dayKey = run.createdAt.toISOString().slice(0, 10);
    const bucket = dayBuckets.get(dayKey);
    if (bucket) {
      bucket.runs += 1;
      if (run.status === "COMPLETED") bucket.completedRuns += 1;
      if (run.status === "FAILED") bucket.failedRuns += 1;
      bucket.issues += run._count.issues;
      if (run.healthScore !== null) {
        bucket.healthSum += run.healthScore;
        bucket.healthCount += 1;
      }
    }
  }

  const finishedRuns = completedRuns + failedRuns;
  const passRate = finishedRuns > 0 ? Math.round((completedRuns / finishedRuns) * 100) : null;
  const avgHealthScore = healthCount > 0 ? Math.round(healthSum / healthCount) : null;

  const severityOrder: Array<"CRITICAL" | "HIGH" | "MEDIUM" | "LOW"> = [
    "CRITICAL",
    "HIGH",
    "MEDIUM",
    "LOW",
  ];
  const sevMap = new Map(severityGroups.map((s) => [s.severity, s.count]));
  const issuesBySeverity: SeverityCount[] = severityOrder.map((severity) => ({
    severity,
    count: sevMap.get(severity) ?? 0,
  }));

  const dailyTrend: DailyTrendPoint[] = Array.from(dayBuckets.entries()).map(([date, b]) => ({
    date,
    runs: b.runs,
    completedRuns: b.completedRuns,
    failedRuns: b.failedRuns,
    issues: b.issues,
    avgHealthScore: b.healthCount > 0 ? Math.round(b.healthSum / b.healthCount) : null,
  }));

  const topDomains: DomainSummary[] = Array.from(domainMap.entries())
    .sort((a, b) => b[1].runs - a[1].runs)
    .slice(0, 5)
    .map(([domain, info]) => ({
      domain,
      runs: info.runs,
      latestHealthScore: info.latestHealthScore,
      lastRunAt: info.lastRunAt.toISOString(),
    }));

  return {
    totalRuns,
    completedRuns,
    failedRuns,
    cancelledRuns,
    activeRuns,
    passRate,
    avgHealthScore,
    totalIssues,
    issuesBySeverity,
    issuesByCategory: categoryGroups.sort((a, b) => b.count - a.count),
    dailyTrend,
    topDomains,
  };
}

export async function getUserDashboardAnalytics(userId: string): Promise<DashboardAnalytics> {
  const [runs, severityRaw, categoryRaw] = await Promise.all([
    prisma.testRun.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 500,
      select: {
        id: true,
        domain: true,
        status: true,
        healthScore: true,
        createdAt: true,
        _count: { select: { issues: true } },
      },
    }),
    prisma.detectedIssue.groupBy({
      by: ["severity"],
      where: { run: { userId } },
      _count: { _all: true },
    }),
    prisma.detectedIssue.groupBy({
      by: ["category"],
      where: { run: { userId } },
      _count: { _all: true },
    }),
  ]);

  return buildAnalyticsFromRecords({
    runs,
    severityGroups: severityRaw.map((row) => ({
      severity: row.severity,
      count: row._count._all,
    })),
    categoryGroups: categoryRaw.map((row) => ({
      category: row.category,
      count: row._count._all,
    })),
  });
}
