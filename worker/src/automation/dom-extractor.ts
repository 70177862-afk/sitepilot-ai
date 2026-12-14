import type { Page } from "playwright";
import type { DomSnapshot } from "../contracts.js";

// Executed directly inside the browser page as a string so bundlers/runners (like tsx/esbuild)
// cannot inject helper references such as `__name` into the serialized function.
const DOM_EXTRACT_SCRIPT = `(async () => {
  function isVisible(el) {
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function buildSelector(el) {
    if (el.id) {
      return "#" + CSS.escape(el.id);
    }
    const testId = el.getAttribute("data-testid");
    if (testId) {
      return '[data-testid="' + testId.replace(/"/g, '\\\\"') + '"]';
    }
    const dataTest = el.getAttribute("data-test");
    if (dataTest) {
      return '[data-test="' + dataTest.replace(/"/g, '\\\\"') + '"]';
    }
    const name = el.getAttribute("name");
    if (name) {
      return el.tagName.toLowerCase() + '[name="' + name.replace(/"/g, '\\\\"') + '"]';
    }
    const ariaLabel = el.getAttribute("aria-label");
    if (ariaLabel) {
      return el.tagName.toLowerCase() + '[aria-label="' + ariaLabel.replace(/"/g, '\\\\"') + '"]';
    }
    const href = el.getAttribute("href");
    if (el.tagName === "A" && href && href.length < 120) {
      return 'a[href="' + href.replace(/"/g, '\\\\"') + '"]';
    }

    const parts = [];
    let current = el;
    while (current && current.nodeType === Node.ELEMENT_NODE && parts.length < 4) {
      let part = current.tagName.toLowerCase();
      if (current.parentElement) {
        const currentTag = current.tagName;
        const siblings = Array.from(current.parentElement.children).filter(
          (child) => child.tagName === currentTag
        );
        if (siblings.length > 1) {
          part += ":nth-of-type(" + (siblings.indexOf(current) + 1) + ")";
        }
      }
      parts.unshift(part);
      current = current.parentElement;
    }
    return parts.join(" > ");
  }

  function trimText(value, max) {
    const limit = max || 80;
    const cleaned = value ? value.replace(/\\s+/g, " ").trim() : "";
    return cleaned ? cleaned.slice(0, limit) : undefined;
  }

  const headings = Array.from(document.querySelectorAll("h1, h2, h3"))
    .filter(isVisible)
    .map((el) => trimText(el.textContent, 100))
    .filter(Boolean)
    .slice(0, 12);

  const links = Array.from(document.querySelectorAll("a[href]"))
    .filter(isVisible)
    .slice(0, 25)
    .map((el) => ({
      tag: "a",
      text: trimText(el.textContent),
      href: el.href,
      ariaLabel: trimText(el.getAttribute("aria-label")),
      selector: buildSelector(el),
    }));

  const buttons = Array.from(
    document.querySelectorAll('button, [role="button"], input[type="submit"], input[type="button"]')
  )
    .filter(isVisible)
    .slice(0, 20)
    .map((el) => ({
      tag: el.tagName.toLowerCase(),
      role: el.getAttribute("role") || undefined,
      text: trimText(el.textContent || el.value),
      type: el.getAttribute("type") || undefined,
      ariaLabel: trimText(el.getAttribute("aria-label")),
      selector: buildSelector(el),
    }));

  const inputs = Array.from(
    document.querySelectorAll("input:not([type='hidden']), textarea, select")
  )
    .filter(isVisible)
    .slice(0, 20)
    .map((el) => ({
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute("type") || undefined,
      name: el.getAttribute("name") || undefined,
      placeholder: trimText(el.getAttribute("placeholder")),
      ariaLabel: trimText(el.getAttribute("aria-label")),
      selector: buildSelector(el),
    }));

  const visibleTextExcerpt = trimText(document.body ? document.body.innerText : "", 1200);

  const visibleImages = Array.from(document.querySelectorAll("img")).filter(isVisible);
  const imagesMissingAlt = visibleImages.filter((img) => {
    if (img.getAttribute("aria-hidden") === "true" || img.getAttribute("role") === "presentation") {
      return false;
    }
    const alt = img.getAttribute("alt");
    return alt === null || alt.trim().length === 0;
  }).length;
  const brokenImagesCount = visibleImages.filter((img) => img.complete && img.naturalWidth === 0).length;

  const unlabeledButtons = buttons.filter((b) => !b.text && !b.ariaLabel).length;
  const unlabeledInputs = Array.from(
    document.querySelectorAll("input:not([type='hidden']):not([type='submit']):not([type='button']), textarea, select")
  )
    .filter(isVisible)
    .filter((el) => {
      const id = el.id;
      const hasForLabel = id ? Boolean(document.querySelector('label[for="' + CSS.escape(id) + '"]')) : false;
      const hasWrappingLabel = Boolean(el.closest("label"));
      const hasAria = Boolean(el.getAttribute("aria-label") || el.getAttribute("aria-labelledby"));
      return !hasForLabel && !hasWrappingLabel && !hasAria;
    }).length;

  const allHeadings = Array.from(document.querySelectorAll("h1, h2, h3, h4, h5, h6")).filter(isVisible);
  const h1Count = allHeadings.filter((h) => h.tagName === "H1").length;
  let headingOrderValid = true;
  let prevLevel = 0;
  for (const h of allHeadings) {
    const level = Number(h.tagName.slice(1));
    if (prevLevel > 0 && level > prevLevel + 1) {
      headingOrderValid = false;
      break;
    }
    prevLevel = level;
  }

  const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute("content")?.trim() || "";
  const canonicalHref = document.querySelector('link[rel="canonical"]')?.getAttribute("href")?.trim() || "";
  const robotsMeta = document.querySelector('meta[name="robots"]')?.getAttribute("content")?.trim() || null;
  const structuredDataCount = document.querySelectorAll('script[type="application/ld+json"]').length;
  const hasMainLandmark = Boolean(document.querySelector('main, [role="main"]'));
  const focusableInteractiveCount = Array.from(
    document.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
  ).filter(isVisible).length;

  const navEntry = performance.getEntriesByType("navigation")[0];
  const domContentLoadedMs =
    navEntry && typeof navEntry.domContentLoadedEventEnd === "number" && navEntry.domContentLoadedEventEnd > 0
      ? Math.round(navEntry.domContentLoadedEventEnd)
      : null;
  const transferSizeKb =
    navEntry && typeof navEntry.transferSize === "number" && navEntry.transferSize > 0
      ? Math.round(navEntry.transferSize / 1024)
      : null;

  const collectBufferedWebVitals = () =>
    new Promise((resolve) => {
      let lcpMs = null;
      let clsSum = 0;
      let clsObserved = false;
      const observers = [];
      const supported =
        typeof PerformanceObserver !== "undefined" && Array.isArray(PerformanceObserver.supportedEntryTypes)
          ? PerformanceObserver.supportedEntryTypes
          : [];

      if (supported.includes("largest-contentful-paint")) {
        try {
          const lcpObs = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (typeof entry.startTime === "number" && entry.startTime > 0) {
                lcpMs = Math.round(entry.startTime);
              }
            }
          });
          lcpObs.observe({ type: "largest-contentful-paint", buffered: true });
          observers.push(lcpObs);
        } catch {}
      }

      if (supported.includes("layout-shift")) {
        clsObserved = true;
        try {
          const clsObs = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (!entry.hadRecentInput && typeof entry.value === "number") {
                clsSum += entry.value;
              }
            }
          });
          clsObs.observe({ type: "layout-shift", buffered: true });
          observers.push(clsObs);
        } catch {
          clsObserved = false;
        }
      }

      setTimeout(() => {
        for (const obs of observers) {
          try {
            obs.disconnect();
          } catch {}
        }
        resolve({
          lcpMs,
          clsScore: clsObserved ? Number(clsSum.toFixed(3)) : null,
        });
      }, 80);
    });

  const vitals = await collectBufferedWebVitals();
  const lcpMs = vitals.lcpMs;
  const clsScore = vitals.clsScore;

  const auditMetrics = {
    titleLength: (document.title || "").trim().length,
    hasMetaDescription: metaDesc.length > 0,
    hasCanonical: canonicalHref.length > 0,
    robotsMeta,
    structuredDataCount,
    headingOrderValid,
    h1Count,
    htmlLang: document.documentElement.getAttribute("lang")?.trim() || null,
    totalImages: visibleImages.length,
    imagesMissingAlt,
    brokenImagesCount,
    unlabeledButtons,
    unlabeledInputs,
    hasMainLandmark,
    focusableInteractiveCount,
    hasViewportMeta: Boolean(document.querySelector('meta[name="viewport"]')),
    horizontalOverflowPx: Math.max(
      0,
      Math.round((document.documentElement.scrollWidth || 0) - (window.innerWidth || 0))
    ),
    viewportWidth: window.innerWidth || 0,
    domContentLoadedMs,
    transferSizeKb,
    lcpMs,
    clsScore,
  };

  return {
    url: window.location.href,
    title: document.title || "",
    headings,
    links,
    buttons,
    inputs,
    formsCount: document.querySelectorAll("form").length,
    visibleTextExcerpt,
    auditMetrics,
  };
})()`;

export async function extractDomSnapshot(page: Page): Promise<DomSnapshot> {
  const result = (await page.evaluate(DOM_EXTRACT_SCRIPT)) as Omit<DomSnapshot, "capturedAt">;

  return {
    ...result,
    capturedAt: new Date().toISOString(),
  };
}
