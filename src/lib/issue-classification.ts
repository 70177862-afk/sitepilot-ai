import type { IssueCategory } from "@/types/testing";

export const RUNTIME_ERROR_CATEGORIES: ReadonlySet<IssueCategory> = new Set<IssueCategory>([
  "CONSOLE_ERROR",
  "PAGE_ERROR",
  "NETWORK_ERROR",
]);

/**
 * Separates genuine browser/runtime errors (console errors, uncaught page exceptions,
 * failed network requests) from failed Playwright assertions, interaction checks,
 * form validation failures, and broken links.
 */
export function isBrowserRuntimeCategory(category: IssueCategory): boolean {
  return RUNTIME_ERROR_CATEGORIES.has(category);
}
