import PDFDocument from "pdfkit";
import type { SerializedTestRun } from "@/lib/run-serializer";
import { formatAIProviderLabel } from "./markdown";

export type ArtifactLoader = (relativePath: string) => Promise<Buffer | null>;

export async function generatePdfReport(
  run: SerializedTestRun,
  loadArtifact?: ArtifactLoader
): Promise<Buffer> {
  // Pre-load unique PNG screenshots asynchronously before writing PDFDocument synchronously
  const screenshotBuffers = new Map<string, Buffer>();
  if (loadArtifact) {
    const paths = new Set<string>();
    for (const issue of run.issues) {
      if (issue.evidence.screenshotPath) paths.add(issue.evidence.screenshotPath);
    }
    for (const step of run.steps) {
      if (step.screenshotPath && paths.size < 8) paths.add(step.screenshotPath);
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
          `Links: ${
            t.linksChecked === 0
              ? `Not checked (${t.linksDiscovered ?? 0} discovered, ${t.linksSkipped ?? 0} skipped)`
              : `${t.brokenLinks} broken / ${t.linksChecked} checked (${t.linksDiscovered ?? t.linksChecked} discovered, ${t.linksSkipped ?? 0} skipped)`
          }   |   Initial Load Time: ${t.loadTimeMs !== null ? `${t.loadTimeMs}ms` : "N/A"}`
        );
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

    // Verified Issues
    ensureSpace(80);
    doc.fontSize(13).fillColor("#09090b").text(`Verified Issues (${run.issues.length})`);
    doc.moveDown(0.4);

    if (run.issues.length === 0) {
      doc
        .fontSize(10)
        .fillColor("#3f3f46")
        .text("No real browser errors, failed requests, or broken links were detected.");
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

    doc.end();
  });
}
