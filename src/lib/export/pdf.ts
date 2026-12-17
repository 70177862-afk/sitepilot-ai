import PDFDocument from "pdfkit";
import type { SerializedTestRun } from "@/lib/run-serializer";
import { isBrowserRuntimeCategory } from "@/lib/issue-classification";
import { extractQualityFindings } from "@/lib/quality-findings";
import {
  detectInstructionUrlMismatch,
  formatAIProviderLabel,
  formatLinkAuditLabel,
} from "./markdown";

export type ArtifactLoader = (relativePath: string) => Promise<Buffer | null>;

export function selectRepresentativeStepsWithScreenshots(
  steps: SerializedTestRun["steps"],
  maxCount = 8
): SerializedTestRun["steps"] {
  const candidates = steps.filter((s) => Boolean(s.screenshotPath));
  if (candidates.length <= maxCount) {
    return candidates;
  }

  // Always include first and last captured steps, then evenly sample key milestones in between
  const picked = new Map<number, SerializedTestRun["steps"][number]>();
  picked.set(candidates[0].stepNumber, candidates[0]);
  picked.set(candidates[candidates.length - 1].stepNumber, candidates[candidates.length - 1]);

  const middle = candidates.slice(1, -1);
  const remainingSlots = maxCount - picked.size;
  if (remainingSlots > 0 && middle.length > 0) {
    const step = middle.length / remainingSlots;
    for (let i = 0; i < remainingSlots; i++) {
      const idx = Math.min(middle.length - 1, Math.floor(i * step));
      const item = middle[idx];
      picked.set(item.stepNumber, item);
    }
  }

  return Array.from(picked.values()).sort((a, b) => a.stepNumber - b.stepNumber);
}

export async function generatePdfReport(
  run: SerializedTestRun,
  loadArtifact?: ArtifactLoader
): Promise<Buffer> {
  // Pre-load unique PNG screenshots asynchronously before writing PDFDocument synchronously
  const screenshotBuffers = new Map<string, Buffer>();
  const selectedSteps = selectRepresentativeStepsWithScreenshots(run.steps, 8);
  if (loadArtifact) {
    const paths = new Set<string>();
    for (const issue of run.issues) {
      if (issue.evidence.screenshotPath && paths.size < 12) paths.add(issue.evidence.screenshotPath);
    }
    for (const step of selectedSteps) {
      if (step.screenshotPath && paths.size < 12) paths.add(step.screenshotPath);
    }

    await Promise.all(
      Array.from(paths).map(async (relPath) => {
        try {
          const buf = await loadArtifact(relPath);
          if (buf && buf.length > 0) {
            screenshotBuffers.set(relPath, buf);
          }
        } catch {
          // Skip unreadable screenshots gracefully
        }
      })
    );
  }

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 48,
      info: {
        Title: `SitePilot AI Report - ${run.domain}`,
        Author: "SitePilot AI",
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const ensureSpace = (neededHeight: number) => {
      if (doc.y + neededHeight > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
      }
    };

    // Header
    doc.fontSize(18).fillColor("#09090b").text("SitePilot AI — Website Test Report");
    doc.moveDown(0.3);
    doc
      .fontSize(10)
      .fillColor("#52525b")
      .text(`Target URL: ${run.targetUrl}`)
      .text(
        `Status: ${run.status}  |  Health Score: ${run.healthScore !== null ? `${run.healthScore}/100` : "N/A"}  |  Viewport: ${run.viewport}  |  Depth: ${run.depth}`
      )
      .text(
        `Duration: ${run.durationMs !== null ? `${(run.durationMs / 1000).toFixed(2)}s` : "N/A"}  |  AI Provider: ${formatAIProviderLabel(run)}`
      )
      .text(`Generated: ${new Date().toISOString()}`);

    if (run.instructions) {
      doc.moveDown(0.3);
      doc.fontSize(9.5).fillColor("#27272a").text(`Instructions: ${run.instructions}`);
      const urlMismatch = detectInstructionUrlMismatch(run.targetUrl, run.instructions);
      if (urlMismatch) {
        doc.fontSize(8.5).fillColor("#92400e").text(`Note: ${urlMismatch}`);
      }
    }

    doc.moveDown(0.8);
    doc
      .moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.width - doc.page.margins.right, doc.y)
      .strokeColor("#e4e4e7")
      .stroke();
    doc.moveDown(0.8);

    // Executive Summary
    if (run.executiveSummary || run.aiAnalysis) {
      ensureSpace(90);
      doc.fontSize(13).fillColor("#09090b").text("Executive Summary");
      doc.moveDown(0.3);
      if (run.executiveSummary) {
        doc.fontSize(10).fillColor("#27272a").text(run.executiveSummary, { lineGap: 2 });
        doc.moveDown(0.4);
      }
      if (run.aiAnalysis?.overallAssessment && run.aiAnalysis.overallAssessment !== run.executiveSummary) {
        doc.fontSize(9.5).fillColor("#3f3f46").text(run.aiAnalysis.overallAssessment, { lineGap: 2 });
        doc.moveDown(0.4);
      }
      if (run.aiAnalysis?.degradedReason) {
        doc.fontSize(9).fillColor("#52525b").text(`Note: ${run.aiAnalysis.degradedReason}`);
        doc.moveDown(0.4);
      }
    }

    // Telemetry Summary
    if (run.telemetrySummary) {
      ensureSpace(90);
      const t = run.telemetrySummary;
      doc.fontSize(13).fillColor("#09090b").text("Captured Browser Telemetry");
      doc.moveDown(0.3);
      doc
        .fontSize(9.5)
        .fillColor("#27272a")
        .text(
          `Console Errors: ${t.consoleErrors}   |   Page Exceptions: ${t.pageErrors}   |   HTTP >= 400: ${t.httpErrors}   |   Failed Requests: ${t.failedRequests}`
        )
        .text(
          `Links: ${formatLinkAuditLabel(t)}   |   Initial Load Time: ${t.loadTimeMs !== null ? `${t.loadTimeMs}ms` : "N/A"}`
        );
      if (t.auditCoverage) {
        doc.text(
          `Coverage: ${t.auditCoverage.passedChecks} passed, ${t.auditCoverage.failedChecks} failed, ${t.auditCoverage.skippedChecks} skipped, ${t.auditCoverage.unavailableChecks} unavailable, ${t.auditCoverage.notApplicableChecks ?? 0} N/A`
        );
      }
      if (t.auditMetrics) {
        const m = t.auditMetrics;
        doc.text(
          `SEO: Title ${m.titleLength}ch, Meta Desc ${m.hasMetaDescription ? "Yes" : "No"}, H1=${m.h1Count}, JSON-LD=${m.structuredDataCount ?? 0}   |   A11y (Automated): Missing Alt ${m.imagesMissingAlt}/${m.totalImages}, Unlabeled Inputs=${m.unlabeledInputs ?? 0}, Lang=${m.htmlLang ?? "None"}`
        );
        doc.text(
          `Responsive & Perf: Overflow=${m.horizontalOverflowPx}px, DCL=${m.domContentLoadedMs !== null ? `${m.domContentLoadedMs}ms` : "N/A"}, LCP=${m.lcpMs != null ? `${m.lcpMs}ms` : "N/A"}, CLS=${m.clsScore != null ? m.clsScore : "N/A"}${
            m.responsiveChecks && m.responsiveChecks.length > 0
              ? ` | Viewports: ${m.responsiveChecks.map((r) => `${r.preset}:${r.passed ? "OK" : "FAIL"}`).join(", ")}`
              : ""
          }`
        );
      }
      doc.moveDown(0.8);
    }

    // AI Recommendations
    if (run.aiAnalysis && run.aiAnalysis.recommendations.length > 0) {
      ensureSpace(80);
      doc.fontSize(13).fillColor("#09090b").text("AI Recommendations");
      doc.moveDown(0.3);
      for (const rec of run.aiAnalysis.recommendations) {
        ensureSpace(48);
        doc
          .fontSize(10)
          .fillColor("#18181b")
          .text(`[${rec.priority}] ${rec.area}: ${rec.recommendation}`);
        doc.fontSize(9).fillColor("#52525b").text(`Rationale: ${rec.rationale}`);
        doc.moveDown(0.35);
      }
      doc.moveDown(0.4);
    }

    // Verified Issues (Browser/Runtime Errors + Failed Assertions + Website Quality Findings)
    const qualityFindings = extractQualityFindings(run.telemetrySummary, run.targetUrl);
    const runtimeErrors = run.issues.filter((i) => isBrowserRuntimeCategory(i.category));
    const failedAssertions = run.issues.filter((i) => !isBrowserRuntimeCategory(i.category));
    const totalDetectedIssues = run.issues.length + qualityFindings.length;
    ensureSpace(80);
    doc
      .fontSize(13)
      .fillColor("#0f172a")
      .text(
        `Detected Issues (${totalDetectedIssues} total — ${runtimeErrors.length} runtime, ${failedAssertions.length} assertions, ${qualityFindings.length} quality)`
      );
    doc.moveDown(0.4);

    if (totalDetectedIssues === 0) {
      doc
        .fontSize(10)
        .fillColor("#3f3f46")
        .text(
          "No real browser errors, failed requests, broken links, or website quality issues were detected."
        );
      doc.moveDown(0.6);
    } else {
      run.issues.forEach((issue, idx) => {
        ensureSpace(120);
        doc
          .fontSize(11)
          .fillColor("#991b1b")
          .text(`${idx + 1}. [${issue.severity}] ${issue.title}`);
        doc
          .fontSize(9)
          .fillColor("#52525b")
          .text(`Category: ${issue.category}  |  Page: ${issue.evidence.pageUrl}`);
        if (issue.evidence.requestUrl) {
          doc.text(`Request: ${issue.evidence.requestUrl} (HTTP ${issue.evidence.httpStatus ?? "ERR"})`);
        }
        if (issue.evidence.selector) {
          doc.text(`Selector: ${issue.evidence.selector}`);
        }
        doc.moveDown(0.25);
        doc.fontSize(9.5).fillColor("#27272a").text(issue.explanation, { lineGap: 1.5 });
        doc.moveDown(0.25);
        doc.fontSize(9.5).fillColor("#18181b").text(`Suggested Fix: ${issue.suggestedFix}`);

        if (issue.reproductionSteps.length > 0) {
          doc.moveDown(0.2);
          doc.fontSize(9).fillColor("#3f3f46").text("Reproduction Steps:");
          issue.reproductionSteps.forEach((step, sIdx) => {
            doc.text(`  ${sIdx + 1}. ${step}`);
          });
        }

        const shotBuf = issue.evidence.screenshotPath
          ? screenshotBuffers.get(issue.evidence.screenshotPath)
          : undefined;
        if (shotBuf) {
          ensureSpace(170);
          doc.moveDown(0.3);
          try {
            doc.image(shotBuf, { fit: [460, 155] });
          } catch {
            // Skip invalid image bytes
          }
        }
        doc.moveDown(0.7);
      });

      if (qualityFindings.length > 0) {
        ensureSpace(70);
        doc
          .fontSize(11.5)
          .fillColor("#0f172a")
          .text(`Website Quality Findings (${qualityFindings.length})`);
        doc.moveDown(0.3);
        qualityFindings.forEach((finding, idx) => {
          ensureSpace(85);
          doc
            .fontSize(10.5)
            .fillColor(finding.severity === "HIGH" || finding.severity === "CRITICAL" ? "#991b1b" : "#92400e")
            .text(`${idx + 1}. [${finding.severity}] [${finding.category}] ${finding.title}`);
          doc.fontSize(9).fillColor("#27272a").text(`Actual: ${finding.actualValue}`);
          doc.fontSize(9).fillColor("#52525b").text(`Expected: ${finding.expectedValue}`);
          doc.fontSize(9).fillColor("#52525b").text(`Evidence: ${finding.evidence}`);
          doc.fontSize(9).fillColor("#18181b").text(`Suggested Fix: ${finding.suggestedFix}`);
          doc.moveDown(0.45);
        });
      }
    }

    // Execution Steps
    ensureSpace(80);
    doc.fontSize(13).fillColor("#09090b").text(`Execution Steps (${run.steps.length})`);
    doc.moveDown(0.4);
    for (const step of run.steps) {
      ensureSpace(45);
      doc
        .fontSize(9.5)
        .fillColor("#18181b")
        .text(
          `#${step.stepNumber} [${step.actionType}] ${step.description} — ${step.status}${
            step.durationMs !== null ? ` (${step.durationMs}ms)` : ""
          }`
        );
      if (step.errorDetail) {
        doc.fontSize(8.5).fillColor("#b91c1c").text(`Error: ${step.errorDetail}`);
      }
      doc.moveDown(0.25);
    }

    // Step Evidence Screenshots (deduplicated against issue screenshots)
    const renderedPaths = new Set<string>(
      run.issues
        .map((i) => i.evidence.screenshotPath)
        .filter((p): p is string => Boolean(p && screenshotBuffers.has(p)))
    );
    const stepShotsToRender = selectedSteps.filter(
      (s) => s.screenshotPath && screenshotBuffers.has(s.screenshotPath) && !renderedPaths.has(s.screenshotPath)
    );

    ensureSpace(80);
    doc.moveDown(0.5);
    doc.fontSize(13).fillColor("#09090b").text(`Step Evidence Screenshots (${stepShotsToRender.length})`);
    doc.moveDown(0.4);

    if (stepShotsToRender.length === 0) {
      doc
        .fontSize(9.5)
        .fillColor("#52525b")
        .text("No additional step screenshot artifacts were available for this run.");
    } else {
      for (const step of stepShotsToRender) {
        const buf = step.screenshotPath ? screenshotBuffers.get(step.screenshotPath) : undefined;
        if (!buf) continue;
        renderedPaths.add(step.screenshotPath!);
        ensureSpace(210);
        doc
          .fontSize(9.5)
          .fillColor("#18181b")
          .text(`Step #${step.stepNumber} [${step.actionType}] ${step.description}`);
        doc
          .fontSize(8.5)
          .fillColor("#52525b")
          .text(`Captured: ${step.createdAt}${step.url ? `  |  URL: ${step.url}` : ""}`);
        doc.moveDown(0.25);
        try {
          doc.image(buf, { fit: [460, 175] });
        } catch {
          // Skip invalid image bytes
        }
        doc.moveDown(0.6);
      }
    }

    doc.end();
  });
}
