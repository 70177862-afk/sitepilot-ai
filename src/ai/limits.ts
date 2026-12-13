import { prisma } from "@/db/prisma";
import { getEnv } from "@/lib/env";
import type { DomSnapshot, RawDetectedIssuePayload } from "@/types/testing";

export interface UsageQuotaResult {
  allowed: boolean;
  usedLast24h: number;
  limit: number;
}

export async function checkUserAIQuota(userId: string): Promise<UsageQuotaResult> {
  const { AI_DAILY_RUN_LIMIT } = getEnv();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const usedLast24h = await prisma.testRun.count({
    where: {
      userId,
      aiProvider: { not: null },
      createdAt: { gte: since },
    },
  });

  return {
    allowed: usedLast24h < AI_DAILY_RUN_LIMIT,
    usedLast24h,
    limit: AI_DAILY_RUN_LIMIT,
  };
}

export function compactDomSnapshotForPrompt(snapshot: DomSnapshot) {
  return {
    url: snapshot.url,
    title: snapshot.title.slice(0, 120),
    headings: snapshot.headings.slice(0, 10),
    formsCount: snapshot.formsCount,
    links: snapshot.links.slice(0, 15).map((l) => ({
      text: l.text?.slice(0, 60),
      href: l.href?.slice(0, 160),
      selector: l.selector.slice(0, 120),
    })),
    buttons: snapshot.buttons.slice(0, 15).map((b) => ({
      text: b.text?.slice(0, 60),
      type: b.type,
      ariaLabel: b.ariaLabel?.slice(0, 60),
      selector: b.selector.slice(0, 120),
    })),
    inputs: snapshot.inputs.slice(0, 15).map((i) => ({
      type: i.type,
      name: i.name?.slice(0, 60),
      placeholder: i.placeholder?.slice(0, 60),
      ariaLabel: i.ariaLabel?.slice(0, 60),
      selector: i.selector.slice(0, 120),
    })),
    ...(snapshot.visibleTextExcerpt
      ? { visibleTextExcerpt: snapshot.visibleTextExcerpt.slice(0, 600) }
      : {}),
  };
}

export function compactIssuesForPrompt(issues: RawDetectedIssuePayload[]) {
  return issues.slice(0, 20).map((issue, index) => ({
    issueIndex: index,
    category: issue.category,
    severity: issue.severity,
    title: issue.title.slice(0, 140),
    pageUrl: issue.evidence.pageUrl.slice(0, 200),
    selector: issue.evidence.selector?.slice(0, 150),
    httpStatus: issue.evidence.httpStatus,
    requestUrl: issue.evidence.requestUrl?.slice(0, 200),
    consoleMessage: issue.evidence.consoleMessage?.slice(0, 400),
    stackTrace: issue.evidence.stackTrace?.slice(0, 500),
    observedAt: issue.evidence.observedAt,
  }));
}
