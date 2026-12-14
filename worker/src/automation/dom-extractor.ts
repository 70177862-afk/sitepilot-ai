import type { Page } from "playwright";
import type { DomSnapshot } from "../contracts.js";

// Executed directly inside the browser page as a string so bundlers/runners (like tsx/esbuild)
// cannot inject helper references such as `__name` into the serialized function.
const DOM_EXTRACT_SCRIPT = `(() => {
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

  const unlabeledButtons = buttons.filter((b) => !b.text && !b.ariaLabel).length;
  const h1Count = Array.from(document.querySelectorAll("h1")).filter(isVisible).length;
  const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute("content")?.trim() || "";
  const canonicalHref = document.querySelector('link[rel="canonical"]')?.getAttribute("href")?.trim() || "";
  const navEntry = performance.getEntriesByType("navigation")[0];
  const domContentLoadedMs =
    navEntry && typeof navEntry.domContentLoadedEventEnd === "number" && navEntry.domContentLoadedEventEnd > 0
      ? Math.round(navEntry.domContentLoadedEventEnd)
      : null;
  const transferSizeKb =
    navEntry && typeof navEntry.transferSize === "number" && navEntry.transferSize > 0
      ? Math.round(navEntry.transferSize / 1024)
      : null;

  const auditMetrics = {
    titleLength: (document.title || "").trim().length,
    hasMetaDescription: metaDesc.length > 0,
    hasCanonical: canonicalHref.length > 0,
    h1Count,
    htmlLang: document.documentElement.getAttribute("lang")?.trim() || null,
    totalImages: visibleImages.length,
    imagesMissingAlt,
    unlabeledButtons,
    hasViewportMeta: Boolean(document.querySelector('meta[name="viewport"]')),
    horizontalOverflowPx: Math.max(
      0,
      Math.round((document.documentElement.scrollWidth || 0) - (window.innerWidth || 0))
    ),
    viewportWidth: window.innerWidth || 0,
    domContentLoadedMs,
    transferSizeKb,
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
