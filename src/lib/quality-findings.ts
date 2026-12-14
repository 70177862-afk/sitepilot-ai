import type { IssueSeverity, TelemetrySummary } from "@/types/testing";

export type QualityFindingCategory = "RESPONSIVE" | "ACCESSIBILITY" | "SEO" | "PERFORMANCE";

export interface QualityFinding {
  id: string;
  category: QualityFindingCategory;
  severity: IssueSeverity;
  title: string;
  actualValue: string;
  expectedValue: string;
  evidence: string;
  suggestedFix: string;
}

/**
 * Derives confirmed, telemetry-backed website quality findings (Responsive, Accessibility,
 * SEO, Performance) directly from real browser measurements captured during an audit.
 *
 * Never fabricates issues: every finding corresponds to a concrete measured threshold violation.
 */
export function extractQualityFindings(
  telemetry: TelemetrySummary | null | undefined,
  targetUrl: string
): QualityFinding[] {
  const metrics = telemetry?.auditMetrics;
  if (!metrics) return [];

  const findings: QualityFinding[] = [];

  // 1. Responsive findings (multi-viewport sweep takes precedence over single viewport)
  const responsiveChecks = metrics.responsiveChecks ?? [];
  if (responsiveChecks.length > 0) {
    for (const vp of responsiveChecks) {
      if (!vp.passed) {
        const reasons: string[] = [];
        if (vp.horizontalOverflowPx > 4) {
          reasons.push(`${vp.horizontalOverflowPx}px horizontal overflow`);
        }
        if (vp.brokenImagesCount > 0) {
          reasons.push(`${vp.brokenImagesCount} broken visible image(s)`);
        }
        const severity: IssueSeverity =
          vp.horizontalOverflowPx > 20 || vp.brokenImagesCount > 0 ? "HIGH" : "MEDIUM";
        const presetLabel = vp.preset.charAt(0) + vp.preset.slice(1).toLowerCase();

        findings.push({
          id: `responsive-${vp.preset.toLowerCase()}`,
          category: "RESPONSIVE",
          severity,
          title: `${presetLabel} viewport layout failure (${vp.width}×${vp.height})`,
          actualValue: reasons.join(", ") || "Viewport check failed",
          expectedValue: "0px horizontal overflow (<= 4px tolerance) and 0 broken images",
          evidence: `Viewport ${vp.preset} (${vp.width}×${vp.height}) on ${targetUrl}`,
          suggestedFix:
            vp.horizontalOverflowPx > 4
              ? "Identify wide fixed-width containers, tables, or media elements overflowing the viewport and apply responsive sizing (max-w-full, overflow-x-auto on tables, fluid grid tracks)."
              : "Verify image asset URLs and responsive srcset sources so all visible images load with non-zero naturalWidth.",
        });
      }
    }
  } else {
    if (metrics.horizontalOverflowPx > 4) {
      findings.push({
        id: "responsive-overflow",
        category: "RESPONSIVE",
        severity: metrics.horizontalOverflowPx > 20 ? "HIGH" : "MEDIUM",
        title: `Horizontal layout overflow detected (${metrics.viewportWidth}px viewport)`,
        actualValue: `${metrics.horizontalOverflowPx}px horizontal overflow`,
        expectedValue: "0px horizontal overflow (<= 4px tolerance)",
        evidence: `Measured scrollWidth exceeded innerWidth (${metrics.viewportWidth}px) by ${metrics.horizontalOverflowPx}px on ${targetUrl}`,
        suggestedFix:
          "Constrain fixed-width elements with max-width: 100% and ensure flex/grid children can shrink cleanly on narrower viewports.",
      });
    }
    if ((metrics.brokenImagesCount ?? 0) > 0) {
      findings.push({
        id: "responsive-broken-images",
        category: "RESPONSIVE",
        severity: "HIGH",
        title: `Broken visible images detected (${metrics.brokenImagesCount})`,
        actualValue: `${metrics.brokenImagesCount} visible image(s) failed to load (naturalWidth = 0)`,
        expectedValue: "0 broken visible images",
        evidence: `DOM inspection on ${targetUrl}`,
        suggestedFix: "Fix broken image URLs, CORS/CDN permissions, or invalid responsive srcset entries.",
      });
    }
  }

  if (!metrics.hasViewportMeta) {
    findings.push({
      id: "responsive-viewport-meta",
      category: "RESPONSIVE",
      severity: "MEDIUM",
      title: "Missing responsive viewport meta tag",
      actualValue: "No <meta name=\"viewport\"> tag found",
      expectedValue: "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
      evidence: `Document <head> on ${targetUrl}`,
      suggestedFix: "Add a standard viewport meta tag in the document <head> so mobile browsers render at device width.",
    });
  }

  // 2. Automated Accessibility findings
  if (metrics.imagesMissingAlt > 0) {
    findings.push({
      id: "a11y-missing-alt",
      category: "ACCESSIBILITY",
      severity: "MEDIUM",
      title: `Images missing alternative text (${metrics.imagesMissingAlt}/${metrics.totalImages})`,
      actualValue: `${metrics.imagesMissingAlt} of ${metrics.totalImages} visible image(s) missing alt attribute`,
      expectedValue: "Every informative image includes a descriptive alt attribute (or alt=\"\" for decorative images)",
      evidence: `Automated DOM accessibility audit on ${targetUrl}`,
      suggestedFix: "Add concise, meaningful alt attributes to informative <img> elements and alt=\"\" to purely decorative images.",
    });
  }

  if (metrics.unlabeledButtons > 0) {
    findings.push({
      id: "a11y-unlabeled-buttons",
      category: "ACCESSIBILITY",
      severity: "MEDIUM",
      title: `Unlabeled interactive buttons (${metrics.unlabeledButtons})`,
      actualValue: `${metrics.unlabeledButtons} visible button(s) without visible text or aria-label`,
      expectedValue: "0 unlabeled interactive buttons",
      evidence: `Automated DOM accessibility audit on ${targetUrl}`,
      suggestedFix: "Provide visible button text or an explicit aria-label / aria-labelledby for icon-only buttons.",
    });
  }

  if ((metrics.unlabeledInputs ?? 0) > 0) {
    findings.push({
      id: "a11y-unlabeled-inputs",
      category: "ACCESSIBILITY",
      severity: "MEDIUM",
      title: `Unlabeled form controls (${metrics.unlabeledInputs})`,
      actualValue: `${metrics.unlabeledInputs} visible form input(s) missing associated <label> or ARIA label`,
      expectedValue: "0 unlabeled form controls",
      evidence: `Automated DOM accessibility audit on ${targetUrl}`,
      suggestedFix: "Associate every input, select, and textarea with a <label htmlFor=\"...\"> or aria-label attribute.",
    });
  }

  if (!metrics.htmlLang) {
    findings.push({
      id: "a11y-html-lang",
      category: "ACCESSIBILITY",
      severity: "LOW",
      title: "Missing document language attribute",
      actualValue: "<html lang> attribute is missing",
      expectedValue: "Valid BCP 47 language code on <html> (e.g. lang=\"en\")",
      evidence: `Root <html> element on ${targetUrl}`,
      suggestedFix: "Set the lang attribute on the root <html> element to match the page language.",
    });
  }

  // 3. SEO Metadata findings
  if (!metrics.hasMetaDescription) {
    findings.push({
      id: "seo-meta-description",
      category: "SEO",
      severity: "LOW",
      title: "Missing meta description",
      actualValue: "No <meta name=\"description\"> present",
      expectedValue: "Concise meta description (50–160 characters)",
      evidence: `Document <head> on ${targetUrl}`,
      suggestedFix: "Add a unique <meta name=\"description\" content=\"...\"> summarizing the page.",
    });
  }

  if (!metrics.hasCanonical) {
    findings.push({
      id: "seo-canonical",
      category: "SEO",
      severity: "LOW",
      title: "Missing canonical URL link",
      actualValue: "No <link rel=\"canonical\"> present",
      expectedValue: "Canonical link tag pointing to the preferred URL",
      evidence: `Document <head> on ${targetUrl}`,
      suggestedFix: "Add <link rel=\"canonical\" href=\"...\"> in <head> to prevent duplicate-content indexing issues.",
    });
  }

  if (metrics.h1Count === 0 || metrics.headingOrderValid === false) {
    findings.push({
      id: "seo-headings",
      category: "SEO",
      severity: "LOW",
      title:
        metrics.h1Count === 0
          ? "Missing primary H1 heading"
          : "Non-sequential heading hierarchy",
      actualValue:
        metrics.h1Count === 0
          ? "0 visible <h1> elements"
          : `H1 count: ${metrics.h1Count}, skipped heading levels detected`,
      expectedValue: "1 primary <h1> with sequential heading levels (h1 → h2 → h3)",
      evidence: `Visible heading structure on ${targetUrl}`,
      suggestedFix: "Use a single descriptive <h1> and avoid skipping heading levels (e.g., jumping from <h1> directly to <h4>).",
    });
  }

  // 4. Performance (Web Vitals) findings
  if (typeof metrics.lcpMs === "number" && metrics.lcpMs > 2500) {
    findings.push({
      id: "perf-lcp",
      category: "PERFORMANCE",
      severity: metrics.lcpMs > 4000 ? "HIGH" : "MEDIUM",
      title: `Slow Largest Contentful Paint (${metrics.lcpMs}ms)`,
      actualValue: `LCP ${metrics.lcpMs}ms`,
      expectedValue: "LCP <= 2500ms (Good Core Web Vitals threshold)",
      evidence: `PerformanceObserver largest-contentful-paint on ${targetUrl}`,
      suggestedFix: "Preload the hero image/font, reduce render-blocking CSS/JS, and optimize server TTFB.",
    });
  }

  if (typeof metrics.clsScore === "number" && metrics.clsScore > 0.1) {
    findings.push({
      id: "perf-cls",
      category: "PERFORMANCE",
      severity: metrics.clsScore > 0.25 ? "HIGH" : "MEDIUM",
      title: `Elevated Cumulative Layout Shift (${metrics.clsScore})`,
      actualValue: `CLS ${metrics.clsScore}`,
      expectedValue: "CLS <= 0.10 (Good Core Web Vitals threshold)",
      evidence: `PerformanceObserver layout-shift on ${targetUrl}`,
      suggestedFix: "Set explicit width/height or aspect-ratio on images/embeds and reserve space for dynamically injected banners.",
    });
  }

  return findings;
}
