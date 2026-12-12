import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import type { ViewportPreset } from "../contracts.js";
import { logWorker } from "../logger.js";
import { validateTargetUrl } from "../security.js";

const VIEWPORT_DIMENSIONS: Record<ViewportPreset, { width: number; height: number }> = {
  DESKTOP: { width: 1440, height: 900 },
  MOBILE: { width: 390, height: 844 },
};

export class BrowserManager {
  private browserPromise: Promise<Browser> | null = null;
  private activeContexts = new Set<BrowserContext>();

  private async getBrowser(): Promise<Browser> {
    if (!this.browserPromise) {
      this.browserPromise = chromium
        .launch({
          headless: true,
          args: ["--no-sandbox", "--disable-dev-shm-usage"],
        })
        .then((browser) => {
          browser.on("disconnected", () => {
            this.browserPromise = null;
          });
          return browser;
        })
        .catch((error) => {
          this.browserPromise = null;
          throw error;
        });
    }

    const browser = await this.browserPromise;
    if (!browser.isConnected()) {
      this.browserPromise = null;
      return this.getBrowser();
    }
    return browser;
  }

  public async createIsolatedSession(
    viewport: ViewportPreset,
    actionTimeoutMs: number,
    navigationTimeoutMs: number,
    allowLocalhost = true
  ): Promise<{ context: BrowserContext; page: Page; close: () => Promise<void> }> {
    const browser = await this.getBrowser();
    const dimensions = VIEWPORT_DIMENSIONS[viewport];

    const context = await browser.newContext({
      viewport: dimensions,
      ignoreHTTPSErrors: false,
      userAgent:
        viewport === "MOBILE"
          ? "SitePilotAI/1.0 (Mobile; +https://sitepilot.ai)"
          : "SitePilotAI/1.0 (Desktop; +https://sitepilot.ai)",
    });

    if (!allowLocalhost) {
      await context.route("**/*", (route) => {
        const reqUrl = route.request().url();
        if (reqUrl.startsWith("data:") || reqUrl.startsWith("blob:") || reqUrl.startsWith("about:")) {
          return route.continue();
        }
        const check = validateTargetUrl(reqUrl, false);
        if (!check.valid) {
          logWorker("warn", "Blocked private/restricted browser sub-request", { url: reqUrl });
          return route.abort("accessdenied");
        }
        return route.continue();
      });
    }

    this.activeContexts.add(context);
    context.setDefaultTimeout(actionTimeoutMs);
    context.setDefaultNavigationTimeout(navigationTimeoutMs);

    const page = await context.newPage();

    const close = async () => {
      if (this.activeContexts.has(context)) {
        this.activeContexts.delete(context);
        try {
          await context.close();
        } catch (err) {
          logWorker("warn", "Failed closing browser context cleanly", {
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    };

    return { context, page, close };
  }

  public async shutdown(): Promise<void> {
    for (const context of Array.from(this.activeContexts)) {
      this.activeContexts.delete(context);
      await context.close().catch(() => {});
    }

    if (this.browserPromise) {
      const browser = await this.browserPromise.catch(() => null);
      this.browserPromise = null;
      if (browser) {
        await browser.close().catch(() => {});
      }
    }
  }
}
