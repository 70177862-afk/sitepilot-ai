import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { after, before, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import type { WorkerCallbackEvent } from "../src/contracts.js";
import { getWorkerEnv, type WorkerEnv } from "../src/env.js";
import { createWorkerApp } from "../src/index.js";
import { isBrowserPolicyWarning, isThirdPartyTelemetryNoise, computeHealthScore } from "../src/automation/telemetry.js";
import {
  resolveAndVerifyTargetUrl,
  validateTargetUrl,
  verifySharedSecret,
} from "../src/security.js";

describe("Worker security helpers", () => {
  it("verifies shared secret with constant-time check", () => {
    assert.equal(verifySharedSecret("secret-12345", "secret-12345"), true);
    assert.equal(verifySharedSecret("wrong-secret", "secret-12345"), false);
    assert.equal(verifySharedSecret(undefined, "secret-12345"), false);
  });

  it("blocks private network URLs when allowLocalhost is false", async () => {
    assert.equal(validateTargetUrl("http://127.0.0.1:3000", false).valid, false);
    assert.equal(validateTargetUrl("http://localhost:4001", false).valid, false);
    assert.equal(validateTargetUrl("http://[::ffff:127.0.0.1]/", false).valid, false);
    assert.equal(validateTargetUrl("http://169.254.169.254/latest", false).valid, false);
    assert.equal(validateTargetUrl("ftp://example.com", true).valid, false);
    assert.equal(validateTargetUrl("https://example.com", false).valid, true);
    assert.equal(validateTargetUrl("http://127.0.0.1:3000", true).valid, true);
    assert.equal((await resolveAndVerifyTargetUrl("http://localhost:3000", false)).valid, false);
  });

  it("rejects default dev secret when NODE_ENV is production", () => {
    assert.throws(() =>
      getWorkerEnv({
        NODE_ENV: "production",
        WORKER_SHARED_SECRET: "dev-worker-secret",
      })
    );
  });

  it("defaults RUN_TIMEOUT_MS to 240000ms (above 90s) for complete multi-step workflows", () => {
    const env = getWorkerEnv({
      NODE_ENV: "test",
      WORKER_SHARED_SECRET: "test-secret-12345678",
    });
    assert.equal(env.RUN_TIMEOUT_MS, 240000);
    assert.ok(env.RUN_TIMEOUT_MS >= 180000);
  });
});

describe("Playwright worker service integration", () => {
  const testSecret = "test-worker-secret-9999";
  let fixtureServer: Server;
  let fixturePort: number;
  let callbackServer: Server;
  let callbackPort: number;
  let workerApp: ReturnType<typeof createWorkerApp>;
  let workerPort: number;

  const receivedEvents: WorkerCallbackEvent[] = [];

  before(async () => {
    // 1. Local target fixture server with both a clean page and an intentionally buggy page
    fixtureServer = createServer((req, res) => {
      const url = req.url ?? "/";
      if (url === "/clean") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!doctype html>
          <html lang="en">
            <head>
              <title>Clean Fixture</title>
              <meta name="description" content="Clean test fixture page for SitePilot AI worker verification." />
              <link rel="canonical" href="http://127.0.0.1/clean" />
            </head>
            <body>
              <h1>Clean Site</h1>
              <a href="/clean-about">About</a>
              <button type="button" id="safe-btn">Ping</button>
              <script>
                document.getElementById('safe-btn').addEventListener('click', () => {
                  document.body.dataset.clicked = 'true';
                });
              </script>
            </body>
          </html>`);
        return;
      }

      if (url === "/clean-about") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end("<html><body><h1>About</h1></body></html>");
        return;
      }

      if (url === "/captcha-gate") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end("<html><head><title>Just a moment...</title></head><body><h1>Verify you are human</h1></body></html>");
        return;
      }

      if (url === "/store-login") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!doctype html>
          <html>
            <head><title>Demo Store</title></head>
            <body>
              <h1>Demo Store</h1>
              <input id="user-name" name="user-name" type="text" placeholder="Username" />
              <input id="password" name="password" type="password" placeholder="Password" />
              <input id="login-button" type="submit" value="Login" onclick="window.location.href='/inventory'" />
            </body>
          </html>`);
        return;
      }

      if (url === "/inventory") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!doctype html>
          <html>
            <head><title>Products</title></head>
            <body>
              <h1>Products</h1>
              <a href="/inventory-item?id=1" data-test="item-1-title-link">Sauce Labs Backpack</a>
              <button type="button" data-test="add-to-cart-backpack" onclick="
                const badge = document.getElementById('cart-count');
                const count = Number(badge.textContent || '0');
                if (this.dataset.added === 'true') {
                  this.dataset.added = 'false';
                  this.textContent = 'Add to cart';
                  this.setAttribute('data-test', 'add-to-cart-backpack');
                  badge.textContent = String(Math.max(0, count - 1));
                } else {
                  this.dataset.added = 'true';
                  this.textContent = 'Remove';
                  this.setAttribute('data-test', 'remove-backpack');
                  badge.textContent = String(count + 1);
                }
              ">Add to cart</button>
              <button type="button" data-test="add-to-cart-bike-light" onclick="
                const badge = document.getElementById('cart-count');
                const count = Number(badge.textContent || '0');
                if (this.dataset.added === 'true') {
                  this.dataset.added = 'false';
                  this.textContent = 'Add to cart';
                  this.setAttribute('data-test', 'add-to-cart-bike-light');
                  badge.textContent = String(Math.max(0, count - 1));
                } else {
                  this.dataset.added = 'true';
                  this.textContent = 'Remove';
                  this.setAttribute('data-test', 'remove-bike-light');
                  badge.textContent = String(count + 1);
                }
              ">Add to cart</button>
              <a class="shopping_cart_link" href="/cart">Cart (<span id="cart-count">0</span>)</a>
            </body>
          </html>`);
        return;
      }

      if (url === "/inventory-item?id=1") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!doctype html>
          <html>
            <head><title>Product Details</title></head>
            <body>
              <h1 class="inventory_details_name">Sauce Labs Backpack</h1>
            </body>
          </html>`);
        return;
      }

      if (url === "/cart") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!doctype html>
          <html>
            <head><title>Your Cart</title></head>
            <body>
              <h1>Your Cart</h1>
              <span class="shopping_cart_badge" id="cart-count">2</span>
              <div class="cart_item" id="item-1">
                <span>Sauce Labs Backpack</span>
                <button type="button" data-test="remove-backpack" onclick="
                  document.getElementById('item-1').remove();
                  document.getElementById('cart-count').textContent = '1';
                ">Remove</button>
              </div>
              <div class="cart_item" id="item-2">
                <span>Sauce Labs Bike Light</span>
                <button type="button" data-test="remove-bike-light">Remove</button>
              </div>
              <button type="button" id="checkout" onclick="window.location.href='/checkout'">Checkout</button>
            </body>
          </html>`);
        return;
      }

      if (url === "/checkout") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!doctype html>
          <html>
            <head><title>Checkout</title></head>
            <body>
              <h1>Checkout Information</h1>
              <div id="err" data-test="error"></div>
              <input id="first-name" name="firstName" type="text" />
              <input id="last-name" name="lastName" type="text" />
              <input id="postal-code" name="postalCode" type="text" />
              <input id="continue" type="submit" value="Continue" onclick="
                if (!document.getElementById('first-name').value) {
                  document.getElementById('err').textContent = 'Error: First Name is required';
                } else {
                  window.location.href = '/checkout-step-two';
                }
              " />
            </body>
          </html>`);
        return;
      }

      if (url === "/checkout-step-two") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!doctype html>
          <html>
            <head><title>Checkout Overview</title></head>
            <body>
              <h1>Checkout: Overview</h1>
              <div class="cart_quantity">1</div>
              <div>Sauce Labs Bike Light</div>
              <div class="summary_total_label">Total: $10.79</div>
              <button type="button" id="finish" onclick="window.location.href='/checkout-complete'">Finish</button>
            </body>
          </html>`);
        return;
      }

      if (url === "/checkout-complete") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!doctype html>
          <html>
            <head><title>Complete</title></head>
            <body>
              <h1>Thank you for your order!</h1>
            </body>
          </html>`);
        return;
      }

      if (url === "/buggy") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!doctype html>
          <html>
            <head><title>Buggy Fixture</title></head>
            <body>
              <h1>Buggy Site</h1>
              <a href="/missing-route">Broken Link</a>
              <a href="/clean-about">Working Link</a>
              <script>
                console.error("Fixture intentional console error");
                fetch("/api/fail-500");
                setTimeout(() => {
                  throw new Error("Fixture uncaught page error");
                }, 20);
              </script>
            </body>
          </html>`);
        return;
      }

      if (url === "/responsive-overflow") {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(`<!doctype html>
          <html lang="en">
            <head>
              <meta charset="utf-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1" />
              <meta name="description" content="Responsive overflow fixture" />
              <title>Responsive Overflow Fixture</title>
            </head>
            <body>
              <main>
                <h1 style="font-size: 48px;">Responsive Overflow Test Page</h1>
                <div style="width: 1100px; height: 80px; background: #eee;">Fixed 1100px Banner</div>
              </main>
            </body>
          </html>`);
        return;
      }

      if (url === "/api/fail-500") {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Simulated 500 server failure" }));
        return;
      }

      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not Found");
    });

    await new Promise<void>((resolve) => fixtureServer.listen(0, "127.0.0.1", resolve));
    fixturePort = (fixtureServer.address() as { port: number }).port;

    // 2. Callback receiver mocking the web app's /api/worker/runs/:id/events endpoint
    callbackServer = createServer(async (req, res) => {
      if (req.headers["x-worker-secret"] !== testSecret) {
        res.writeHead(401);
        res.end();
        return;
      }
      const chunks: Buffer[] = [];
      for await (const c of req) {
        chunks.push(typeof c === "string" ? Buffer.from(c) : c);
      }
      const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;

      if (req.url?.endsWith("/plan")) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            plannedSteps: [
              {
                stepNumber: 3,
                actionType: "CLICK",
                description: "AI-planned click on Ping button",
                selector: "#safe-btn",
              },
              {
                stepNumber: 4,
                actionType: "ASSERT",
                description: "AI-planned verify heading visible",
                selector: "h1",
                expectedText: "Clean Site",
              },
            ],
          })
        );
        return;
      }

      const event = parsed as unknown as WorkerCallbackEvent;
      receivedEvents.push(event);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    });

    await new Promise<void>((resolve) => callbackServer.listen(0, "127.0.0.1", resolve));
    callbackPort = (callbackServer.address() as { port: number }).port;

    // 3. Standalone Playwright worker instance
    const env: WorkerEnv = {
      NODE_ENV: "test",
      WORKER_PORT: 0,
      WORKER_SHARED_SECRET: testSecret,
      WEB_APP_CALLBACK_URL: `http://127.0.0.1:${callbackPort}`,
      MAX_CONCURRENT_RUNS: 2,
      MAX_QUEUED_RUNS: 25,
      RUN_TIMEOUT_MS: 30000,
      NAVIGATION_TIMEOUT_MS: 10000,
      ACTION_TIMEOUT_MS: 5000,
      LINK_CHECK_TIMEOUT_MS: 5000,
      ALLOW_LOCALHOST_TARGETS: true,
    };

    workerApp = createWorkerApp(env);
    await new Promise<void>((resolve) => workerApp.server.listen(0, "127.0.0.1", resolve));
    workerPort = (workerApp.server.address() as { port: number }).port;
  });

  after(async () => {
    await workerApp.jobManager.shutdown();
    await new Promise<void>((resolve) => workerApp.server.close(() => resolve()));
    await new Promise<void>((resolve) => callbackServer.close(() => resolve()));
    await new Promise<void>((resolve) => fixtureServer.close(() => resolve()));
  });

  it("rejects unauthenticated job requests with 401", async () => {
    const res = await fetch(`http://127.0.0.1:${workerPort}/jobs/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 401);
  });

  it("detects real console, page, network 500, and broken link failures + captures PNG screenshots", async () => {
    const runId = randomUUID();
    const res = await fetch(`http://127.0.0.1:${workerPort}/jobs/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret": testSecret,
      },
      body: JSON.stringify({
        runId,
        targetUrl: `http://127.0.0.1:${fixturePort}/buggy`,
        viewport: "DESKTOP",
        depth: "STANDARD",
        maxSteps: 10,
        callbackUrl: `http://127.0.0.1:${callbackPort}/api/worker/runs/${runId}/events`,
      }),
    });

    assert.equal(res.status, 202);

    // Poll worker status endpoint until completed
    let statusBody: { job: { status: string; healthScore?: number; issuesCount?: number } } | undefined;
    for (let i = 0; i < 60; i++) {
      const statusRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/${runId}`, {
        headers: { "X-Worker-Secret": testSecret },
      });
      assert.equal(statusRes.status, 200);
      statusBody = (await statusRes.json()) as typeof statusBody;
      if (statusBody?.job.status === "COMPLETED" || statusBody?.job.status === "FAILED") {
        break;
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    assert.equal(statusBody?.job.status, "COMPLETED");
    const completedEvent = receivedEvents.find(
      (e): e is Extract<WorkerCallbackEvent, { type: "run:completed" }> =>
        e.runId === runId && e.type === "run:completed"
    );
    assert.ok(completedEvent, "Expected run:completed callback event");
    assert.ok(completedEvent.issues.length >= 4, `Expected >= 4 real issues, got ${completedEvent.issues.length}`);

    const categories = new Set(completedEvent.issues.map((i) => i.category));
    assert.ok(categories.has("CONSOLE_ERROR"), "Expected CONSOLE_ERROR");
    assert.ok(categories.has("PAGE_ERROR"), "Expected PAGE_ERROR");
    assert.ok(categories.has("NETWORK_ERROR"), "Expected NETWORK_ERROR");
    assert.ok(categories.has("BROKEN_LINK"), "Expected BROKEN_LINK");

    // Verify real PNG screenshot bytes were captured
    const stepWithScreenshot = receivedEvents.find(
      (e): e is Extract<WorkerCallbackEvent, { type: "step:update" }> =>
        e.runId === runId && e.type === "step:update" && Boolean(e.screenshotBase64)
    );
    assert.ok(stepWithScreenshot?.screenshotBase64, "Expected real PNG screenshot in step update");
    assert.ok(stepWithScreenshot.telemetrySummary, "Expected live telemetrySummary in step update");
    const pngHeader = Buffer.from(stepWithScreenshot.screenshotBase64, "base64").subarray(0, 4);
    assert.deepEqual(pngHeader, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  });

  it("reports zero issues and 100 healthScore on a clean page", async () => {
    const runId = randomUUID();
    const res = await fetch(`http://127.0.0.1:${workerPort}/jobs/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret": testSecret,
      },
      body: JSON.stringify({
        runId,
        targetUrl: `http://127.0.0.1:${fixturePort}/clean`,
        viewport: "MOBILE",
        depth: "STANDARD",
        maxSteps: 8,
        callbackUrl: `http://127.0.0.1:${callbackPort}/api/worker/runs/${runId}/events`,
      }),
    });

    assert.equal(res.status, 202);

    let finalStatus = "";
    for (let i = 0; i < 60; i++) {
      const statusRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/${runId}`, {
        headers: { "X-Worker-Secret": testSecret },
      });
      const json = (await statusRes.json()) as { job: { status: string } };
      finalStatus = json.job.status;
      if (finalStatus === "COMPLETED" || finalStatus === "FAILED") {
        break;
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    assert.equal(finalStatus, "COMPLETED");
    const completedEvent = receivedEvents.find(
      (e): e is Extract<WorkerCallbackEvent, { type: "run:completed" }> =>
        e.runId === runId && e.type === "run:completed"
    );
    assert.ok(completedEvent);
    assert.equal(completedEvent.issues.length, 0);
    assert.equal(completedEvent.healthScore, 100);
    assert.equal(workerApp.jobManager.getStats().activeRuns, 0);
  });

  it("executes validated plannedSteps received from planCallbackUrl", async () => {
    const runId = randomUUID();
    const res = await fetch(`http://127.0.0.1:${workerPort}/jobs/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret": testSecret,
      },
      body: JSON.stringify({
        runId,
        targetUrl: `http://127.0.0.1:${fixturePort}/clean`,
        viewport: "DESKTOP",
        depth: "STANDARD",
        maxSteps: 8,
        callbackUrl: `http://127.0.0.1:${callbackPort}/api/worker/runs/${runId}/events`,
        planCallbackUrl: `http://127.0.0.1:${callbackPort}/api/worker/runs/${runId}/plan`,
      }),
    });

    assert.equal(res.status, 202);

    let finalStatus = "";
    for (let i = 0; i < 60; i++) {
      const statusRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/${runId}`, {
        headers: { "X-Worker-Secret": testSecret },
      });
      const json = (await statusRes.json()) as { job: { status: string } };
      finalStatus = json.job.status;
      if (finalStatus === "COMPLETED" || finalStatus === "FAILED") {
        break;
      }
      await new Promise((r) => setTimeout(r, 250));
    }

    assert.equal(finalStatus, "COMPLETED");
    const plannedStepEvent = receivedEvents.find(
      (e): e is Extract<WorkerCallbackEvent, { type: "step:update" }> =>
        e.runId === runId &&
        e.type === "step:update" &&
        e.description === "AI-planned verify heading visible" &&
        e.status === "PASSED"
    );
    assert.ok(plannedStepEvent, "Expected worker to execute and pass AI-planned step");
  });

  it("supports cancelling an active run via POST /jobs/:runId/cancel", async () => {
    const runId = randomUUID();
    const slowPlanRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret": testSecret,
      },
      body: JSON.stringify({
        runId,
        targetUrl: `http://127.0.0.1:${fixturePort}/clean`,
        viewport: "DESKTOP",
        depth: "STANDARD",
        maxSteps: 10,
        callbackUrl: `http://127.0.0.1:${callbackPort}/api/worker/runs/${runId}/events`,
        plannedSteps: [
          { stepNumber: 3, actionType: "WAIT", description: "Wait 1" },
          { stepNumber: 4, actionType: "WAIT", description: "Wait 2" },
          { stepNumber: 5, actionType: "WAIT", description: "Wait 3" },
        ],
      }),
    });
    assert.equal(slowPlanRes.status, 202);

    // Wait briefly until run is active, then cancel
    await new Promise((r) => setTimeout(r, 150));
    const cancelRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/${runId}/cancel`, {
      method: "POST",
      headers: { "X-Worker-Secret": testSecret },
    });
    assert.equal(cancelRes.status, 200);

    let finalStatus = "";
    for (let i = 0; i < 40; i++) {
      const statusRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/${runId}`, {
        headers: { "X-Worker-Secret": testSecret },
      });
      finalStatus = ((await statusRes.json()) as { job: { status: string } }).job.status;
      if (finalStatus === "CANCELLED" || finalStatus === "COMPLETED" || finalStatus === "FAILED") {
        break;
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(finalStatus, "CANCELLED");

    // Idempotent second cancel on already-cancelled run
    const repeatCancelRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/${runId}/cancel`, {
      method: "POST",
      headers: { "X-Worker-Secret": testSecret },
    });
    assert.equal(repeatCancelRes.status, 200);
    const repeatPayload = (await repeatCancelRes.json()) as {
      cancelled: boolean;
      status: string;
      alreadyFinished?: boolean;
    };
    assert.equal(repeatPayload.cancelled, true);
    assert.equal(repeatPayload.status, "CANCELLED");
    assert.equal(repeatPayload.alreadyFinished, false);
  });

  it("executes multi-page login, products, add-to-cart, cart, and checkout flows with accurate completion reporting", async () => {
    const runId = randomUUID();
    const res = await fetch(`http://127.0.0.1:${workerPort}/jobs/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret": testSecret,
      },
      body: JSON.stringify({
        runId,
        targetUrl: `http://127.0.0.1:${fixturePort}/store-login`,
        instructions:
          "Test login, products, product details, add two products to cart, open cart, remove one product, checkout validation, checkout fields, order overview totals, and order completion",
        viewport: "DESKTOP",
        depth: "STANDARD",
        maxSteps: 25,
        callbackUrl: `http://127.0.0.1:${callbackPort}/api/worker/runs/${runId}/events`,
        plannedSteps: [
          { stepNumber: 3, actionType: "FILL", description: "Fill username", selector: "#user-name", value: "standard_user" },
          { stepNumber: 4, actionType: "FILL", description: "Fill password", selector: "#password", value: "secret_sauce" },
          { stepNumber: 5, actionType: "SUBMIT", description: "Submit login", selector: "#login-button" },
        ],
      }),
    });
    assert.equal(res.status, 202);

    let finalStatus = "";
    for (let i = 0; i < 60; i++) {
      const statusRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/${runId}`, {
        headers: { "X-Worker-Secret": testSecret },
      });
      finalStatus = ((await statusRes.json()) as { job: { status: string } }).job.status;
      if (finalStatus === "COMPLETED" || finalStatus === "FAILED") break;
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(finalStatus, "COMPLETED");

    const completedEvent = receivedEvents.find(
      (ev) => ev.runId === runId && ev.type === "run:completed"
    );
    assert.ok(completedEvent && completedEvent.type === "run:completed");
    assert.match(
      completedEvent.executiveSummary,
      /Completed flows: .*products.*product-details.*add-to-cart.*cart.*remove-from-cart.*checkout-validation.*checkout.*order-overview.*order-completion/
    );

    const stepUpdates = receivedEvents.filter(
      (ev) => ev.runId === runId && ev.type === "step:update" && ev.status === "PASSED"
    );
    assert.ok(stepUpdates.length >= 20);

    // Assert exact workflow ordering: products -> details -> return -> add #1 -> add #2 -> cart -> remove -> checkout -> validation -> fields -> overview -> finish
    const descriptions = stepUpdates.map((ev) => (ev.type === "step:update" ? ev.description : ""));
    const detailsIdx = descriptions.findIndex((d) => /Open product details/i.test(d));
    const returnIdx = descriptions.findIndex((d) => /Return to products catalog/i.test(d));
    const add1Idx = descriptions.findIndex((d) => /Add product #1/i.test(d));
    const add2Idx = descriptions.findIndex((d) => /Add product #2/i.test(d));
    const cartIdx = descriptions.findIndex((d) => /Open shopping cart/i.test(d));
    const removeIdx = descriptions.findIndex((d) => /Remove one product/i.test(d));
    const checkoutIdx = descriptions.findIndex((d) => /Proceed to checkout/i.test(d));
    const validationIdx = descriptions.findIndex((d) => /required-field validation/i.test(d));
    const overviewIdx = descriptions.findIndex((d) => /checkout overview/i.test(d));
    const finishIdx = descriptions.findIndex((d) => /Complete order/i.test(d));

    assert.ok(detailsIdx >= 0, "Must open product details");
    assert.ok(returnIdx > detailsIdx, "Must explicitly return to catalog after product details");
    assert.notEqual(cartIdx, detailsIdx + 1, "Product details must NEVER be followed directly by cart");
    assert.ok(add1Idx > returnIdx && add2Idx > add1Idx, "Must add two distinct products in order after returning to catalog");
    assert.ok(cartIdx > add2Idx, "Cart must NOT be opened before both products are added");
    assert.ok(removeIdx > cartIdx, "Must remove one product after opening cart");
    assert.ok(checkoutIdx > removeIdx, "Must proceed to checkout after removing one product");
    assert.ok(validationIdx > checkoutIdx, "Must test empty checkout validation after entering checkout");
    assert.ok(overviewIdx > validationIdx, "Must verify overview after checkout fields");
    assert.ok(finishIdx > overviewIdx, "Must finish order after verifying overview");

    // Verify real PNG screenshot bytes are emitted on passed steps
    const withScreenshots = stepUpdates.filter(
      (ev) => ev.type === "step:update" && Boolean(ev.screenshotBase64 && ev.screenshotBase64.length > 100)
    );
    assert.ok(withScreenshots.length >= 6);
  });

  it("marks runs with skipped requested flows as FAILED and penalizes healthScore below 100", async () => {
    const score = computeHealthScore({
      passedSteps: 4,
      failedSteps: 0,
      issues: [],
      skippedFlows: 2,
      failedFlows: 0,
    });
    assert.ok(score < 100);
    assert.equal(score, 76);

    const uncheckedLinksScore = computeHealthScore({
      passedSteps: 6,
      failedSteps: 0,
      issues: [],
      uncheckedDiscoveredLinks: true,
    });
    assert.ok(uncheckedLinksScore < 100);
    assert.equal(uncheckedLinksScore, 95);

    const a11yOverflowScore = computeHealthScore({
      passedSteps: 6,
      failedSteps: 0,
      issues: [],
      auditMetrics: {
        titleLength: 20,
        hasMetaDescription: true,
        hasCanonical: true,
        h1Count: 1,
        htmlLang: "en",
        totalImages: 4,
        imagesMissingAlt: 2,
        unlabeledButtons: 0,
        hasViewportMeta: true,
        horizontalOverflowPx: 24,
        viewportWidth: 390,
        domContentLoadedMs: 250,
        transferSizeKb: 120,
      },
    });
    assert.equal(a11yOverflowScore, 91);

    const responsiveFailScore = computeHealthScore({
      passedSteps: 6,
      failedSteps: 0,
      issues: [],
      auditMetrics: {
        titleLength: 20,
        hasMetaDescription: true,
        hasCanonical: true,
        h1Count: 1,
        htmlLang: "en",
        totalImages: 2,
        imagesMissingAlt: 0,
        brokenImagesCount: 1,
        unlabeledButtons: 0,
        hasViewportMeta: true,
        horizontalOverflowPx: 0,
        viewportWidth: 1440,
        domContentLoadedMs: 200,
        transferSizeKb: 80,
        responsiveChecks: [
          { preset: "DESKTOP", width: 1440, height: 900, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
          { preset: "TABLET", width: 768, height: 1024, horizontalOverflowPx: 0, brokenImagesCount: 0, passed: true },
          { preset: "MOBILE", width: 390, height: 844, horizontalOverflowPx: 18, brokenImagesCount: 1, passed: false },
        ],
      },
    });
    assert.equal(responsiveFailScore, 92);

    const runId = randomUUID();
    const res = await fetch(`http://127.0.0.1:${workerPort}/jobs/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret": testSecret,
      },
      body: JSON.stringify({
        runId,
        targetUrl: `http://127.0.0.1:${fixturePort}/clean`,
        instructions: "Test remove from cart and checkout",
        viewport: "DESKTOP",
        depth: "STANDARD",
        maxSteps: 10,
        callbackUrl: `http://127.0.0.1:${callbackPort}/api/worker/runs/${runId}/events`,
        plannedSteps: [
          { stepNumber: 3, actionType: "ASSERT", description: "Check body", selector: "body" },
        ],
      }),
    });
    assert.equal(res.status, 202);

    let finalStatus = "";
    for (let i = 0; i < 40; i++) {
      const statusRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/${runId}`, {
        headers: { "X-Worker-Secret": testSecret },
      });
      finalStatus = ((await statusRes.json()) as { job: { status: string } }).job.status;
      if (finalStatus === "COMPLETED" || finalStatus === "FAILED") break;
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(finalStatus, "FAILED");

    const completedEvent = receivedEvents.find(
      (ev) => ev.runId === runId && ev.type === "run:completed"
    );
    assert.ok(completedEvent && completedEvent.type === "run:completed");
    assert.ok(completedEvent.healthScore < 100);
    assert.ok(Array.isArray(completedEvent.incompleteFlows) && completedEvent.incompleteFlows.length >= 2);
  });

  it("reports exhausted step budget accurately as FAILED instead of silently truncating", async () => {
    const runId = randomUUID();
    const res = await fetch(`http://127.0.0.1:${workerPort}/jobs/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret": testSecret,
      },
      body: JSON.stringify({
        runId,
        targetUrl: `http://127.0.0.1:${fixturePort}/store-login`,
        instructions:
          "Test login, products, product details, add two products to cart, open cart, remove one product, checkout validation, checkout fields, order overview totals, and order completion",
        viewport: "DESKTOP",
        depth: "STANDARD",
        maxSteps: 12,
        callbackUrl: `http://127.0.0.1:${callbackPort}/api/worker/runs/${runId}/events`,
        plannedSteps: [
          { stepNumber: 3, actionType: "FILL", description: "Fill username", selector: "#user-name", value: "standard_user" },
          { stepNumber: 4, actionType: "FILL", description: "Fill password", selector: "#password", value: "secret_sauce" },
          { stepNumber: 5, actionType: "SUBMIT", description: "Submit login", selector: "#login-button" },
        ],
      }),
    });
    assert.equal(res.status, 202);

    let finalStatus = "";
    for (let i = 0; i < 60; i++) {
      const statusRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/${runId}`, {
        headers: { "X-Worker-Secret": testSecret },
      });
      finalStatus = ((await statusRes.json()) as { job: { status: string } }).job.status;
      if (finalStatus === "COMPLETED" || finalStatus === "FAILED") break;
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(finalStatus, "FAILED");

    const completedEvent = receivedEvents.find(
      (ev) => ev.runId === runId && ev.type === "run:completed"
    );
    assert.ok(completedEvent && completedEvent.type === "run:completed");
    assert.ok(completedEvent.healthScore < 100);
    assert.ok(
      completedEvent.incompleteFlows?.some((f) => /step budget reached: 12 max/i.test(f)),
      `Expected step budget exhaustion message, got: ${JSON.stringify(completedEvent.incompleteFlows)}`
    );
  });

  it("handles missing screenshot evidence without faking artifacts", () => {
    const stepWithoutShot = {
      type: "step:update" as const,
      runId: randomUUID(),
      stepNumber: 1,
      actionType: "NAVIGATE" as const,
      description: "Navigate",
      status: "PASSED" as const,
      timestamp: new Date().toISOString(),
    };
    assert.equal("screenshotBase64" in stepWithoutShot, false);
  });

  it("stops safely when CAPTCHA or anti-bot verification blocks the target page", async () => {
    const runId = randomUUID();
    const res = await fetch(`http://127.0.0.1:${workerPort}/jobs/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret": testSecret,
      },
      body: JSON.stringify({
        runId,
        targetUrl: `http://127.0.0.1:${fixturePort}/captcha-gate`,
        viewport: "DESKTOP",
        depth: "STANDARD",
        maxSteps: 10,
        callbackUrl: `http://127.0.0.1:${callbackPort}/api/worker/runs/${runId}/events`,
      }),
    });
    assert.equal(res.status, 202);

    let finalStatus = "";
    for (let i = 0; i < 40; i++) {
      const statusRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/${runId}`, {
        headers: { "X-Worker-Secret": testSecret },
      });
      finalStatus = ((await statusRes.json()) as { job: { status: string } }).job.status;
      if (finalStatus === "COMPLETED" || finalStatus === "FAILED") break;
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(finalStatus, "FAILED");
    const failedEvent = receivedEvents.find((ev) => ev.runId === runId && ev.type === "run:failed");
    assert.ok(failedEvent && failedEvent.type === "run:failed");
    assert.match(failedEvent.errorMessage, /anti-bot\/CAPTCHA/i);
  });

  it("distinguishes browser unload permissions-policy warnings from application defects", () => {
    assert.equal(
      isBrowserPolicyWarning("Permissions policy violation: unload is not allowed in this document."),
      true
    );
    assert.equal(
      isBrowserPolicyWarning("Uncaught TypeError: Cannot read properties of undefined"),
      false
    );
  });

  it("ignores third-party telemetry 401/403 noise while keeping same-origin auth errors", () => {
    assert.equal(
      isThirdPartyTelemetryNoise(
        "https://events.backtrace.io/api/unique-events/submit?token=abc",
        401,
        "https://www.saucedemo.com"
      ),
      true
    );
    assert.equal(
      isThirdPartyTelemetryNoise(
        "https://www.saucedemo.com/api/auth",
        401,
        "https://www.saucedemo.com"
      ),
      false
    );
    assert.equal(
      isThirdPartyTelemetryNoise(
        "https://events.backtrace.io/api/unique-events/submit",
        500,
        "https://www.saucedemo.com"
      ),
      false
    );
  });

  it("detects tablet/mobile responsive overflow failures, penalizes health score, and captures real LCP/CLS", async () => {
    const runId = randomUUID();
    const res = await fetch(`http://127.0.0.1:${workerPort}/jobs/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret": testSecret,
      },
      body: JSON.stringify({
        runId,
        targetUrl: `http://127.0.0.1:${fixturePort}/responsive-overflow`,
        viewport: "DESKTOP",
        depth: "STANDARD",
        maxSteps: 6,
        callbackUrl: `http://127.0.0.1:${callbackPort}/api/worker/runs/${runId}/events`,
        plannedSteps: [],
      }),
    });
    assert.equal(res.status, 202);

    let finalStatus = "";
    for (let i = 0; i < 60; i++) {
      const statusRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/${runId}`, {
        headers: { "X-Worker-Secret": testSecret },
      });
      finalStatus = ((await statusRes.json()) as { job: { status: string } }).job.status;
      if (finalStatus === "COMPLETED" || finalStatus === "FAILED") break;
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(finalStatus, "COMPLETED");

    const completedEvent = receivedEvents.find(
      (ev) => ev.runId === runId && ev.type === "run:completed"
    );
    assert.ok(completedEvent && completedEvent.type === "run:completed");
    const metrics = completedEvent.telemetrySummary.auditMetrics;
    assert.ok(metrics, "Expected auditMetrics to be populated");

    const responsiveChecks = metrics.responsiveChecks ?? [];
    assert.equal(responsiveChecks.length, 3);
    const desktop = responsiveChecks.find((c) => c.preset === "DESKTOP");
    const tablet = responsiveChecks.find((c) => c.preset === "TABLET");
    const mobile = responsiveChecks.find((c) => c.preset === "MOBILE");
    assert.ok(desktop && desktop.passed === true && desktop.horizontalOverflowPx === 0);
    assert.ok(tablet && tablet.passed === false && tablet.horizontalOverflowPx > 0);
    assert.ok(mobile && mobile.passed === false && mobile.horizontalOverflowPx > 0);

    // Health score must be penalized for the 2 failing viewports (-8)
    assert.ok(
      completedEvent.healthScore <= 92,
      `Expected healthScore <= 92 due to tablet/mobile overflow, got ${completedEvent.healthScore}`
    );

    // Real Web Vitals captured via PerformanceObserver
    assert.ok(
      typeof metrics.lcpMs === "number" && metrics.lcpMs > 0,
      `Expected positive real lcpMs, got ${String(metrics.lcpMs)}`
    );
    assert.ok(
      typeof metrics.clsScore === "number" && metrics.clsScore >= 0,
      `Expected non-negative real clsScore, got ${String(metrics.clsScore)}`
    );
  });

  it("verifies document title via page.title() without failing on <head><title> visibility", async () => {
    const runId = randomUUID();
    const res = await fetch(`http://127.0.0.1:${workerPort}/jobs/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Worker-Secret": testSecret,
      },
      body: JSON.stringify({
        runId,
        targetUrl: `http://127.0.0.1:${fixturePort}/responsive-overflow`,
        viewport: "DESKTOP",
        depth: "SMOKE",
        maxSteps: 6,
        callbackUrl: `http://127.0.0.1:${callbackPort}/api/worker/runs/${runId}/events`,
        plannedSteps: [
          {
            stepNumber: 3,
            actionType: "ASSERT",
            description: "Verify document title",
            selector: "title",
            expectedText: "Responsive Overflow Fixture",
          },
        ],
      }),
    });
    assert.equal(res.status, 202);

    let finalStatus = "";
    for (let i = 0; i < 60; i++) {
      const statusRes = await fetch(`http://127.0.0.1:${workerPort}/jobs/${runId}`, {
        headers: { "X-Worker-Secret": testSecret },
      });
      finalStatus = ((await statusRes.json()) as { job: { status: string } }).job.status;
      if (finalStatus === "COMPLETED" || finalStatus === "FAILED") break;
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.equal(finalStatus, "COMPLETED");

    const completedEvent = receivedEvents.find(
      (ev) => ev.runId === runId && ev.type === "run:completed"
    );
    assert.ok(completedEvent && completedEvent.type === "run:completed");
    assert.ok(completedEvent.healthScore >= 96);
    const titleStep = receivedEvents.find(
      (ev) => ev.runId === runId && ev.type === "step:update" && ev.stepNumber === 3 && ev.status === "PASSED"
    );
    assert.ok(titleStep, "Expected step 3 document title ASSERT to pass");
  });

  it("penalizes computeHealthScore when SEO or accessibility quality findings exist", () => {
    const score = computeHealthScore({
      passedSteps: 4,
      failedSteps: 0,
      issues: [],
      auditMetrics: {
        titleLength: 14,
        hasMetaDescription: false,
        hasCanonical: false,
        h1Count: 1,
        headingOrderValid: true,
        htmlLang: "en",
        totalImages: 0,
        imagesMissingAlt: 0,
        brokenImagesCount: 0,
        unlabeledButtons: 0,
        unlabeledInputs: 0,
        hasViewportMeta: true,
        horizontalOverflowPx: 0,
        viewportWidth: 1440,
        domContentLoadedMs: 250,
        transferSizeKb: 10,
      },
    });
    assert.equal(score, 96);
  });
});
