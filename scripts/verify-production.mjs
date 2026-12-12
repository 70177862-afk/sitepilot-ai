#!/usr/bin/env node
/**
 * SitePilot AI — Production Deployment Verification Script
 * Usage:
 *   APP_URL="https://your-app.vercel.app" TARGET_TEST_URL="https://example.com" npm run verify:prod
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const appUrl = (process.env.APP_URL || "").replace(/\/$/, "");
const targetTestUrl = process.env.TARGET_TEST_URL || "https://example.com";

if (!appUrl) {
  console.error("Missing APP_URL environment variable. Example: APP_URL=https://sitepilot.vercel.app");
  process.exit(1);
}

async function main() {
  console.log(`Verifying SitePilot AI deployment at ${appUrl}...`);

  // 1. Health & readiness check
  const healthRes = await fetch(`${appUrl}/api/health`);
  assert.equal(healthRes.status, 200, `Expected /api/health 200, got ${healthRes.status}`);
  const health = await healthRes.json();
  assert.equal(health.components?.database?.status, "connected", "Database must be connected");
  assert.equal(health.components?.worker?.status, "ok", "Playwright worker must be reachable");
  console.log("✔ /api/health:", JSON.stringify(health.components));

  // 2. Security headers
  const rootRes = await fetch(`${appUrl}/`);
  assert.equal(rootRes.headers.get("x-content-type-options"), "nosniff");
  assert.equal(rootRes.headers.get("x-frame-options"), "DENY");
  console.log("✔ Security headers verified");

  // 3. Unauthenticated protection
  const unauthRuns = await fetch(`${appUrl}/api/runs`);
  assert.equal(unauthRuns.status, 401);
  const unauthAnalytics = await fetch(`${appUrl}/api/analytics`);
  assert.equal(unauthAnalytics.status, 401);
  console.log("✔ Unauthenticated API protection verified (401)");

  // 4. Sign up temporary verification user
  const email = `verify-${randomUUID().slice(0, 8)}@sitepilot-check.example`;
  const password = `Verify-${randomUUID()}!9`;
  const signupRes = await fetch(`${appUrl}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: appUrl },
    body: JSON.stringify({ name: "Deploy Verifier", email, password }),
  });
  assert.equal(signupRes.status, 200, `Sign-up failed with HTTP ${signupRes.status}`);
  const cookieHeader = (signupRes.headers.getSetCookie ? signupRes.headers.getSetCookie() : [])
    .map((c) => c.split(";")[0])
    .join("; ");
  assert.ok(cookieHeader, "Expected session cookie from Better Auth");
  console.log("✔ Better Auth sign-up & session cookie verified");

  // 5. Dispatch Playwright test run
  const createRes = await fetch(`${appUrl}/api/runs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieHeader },
    body: JSON.stringify({
      targetUrl: targetTestUrl,
      instructions: "Check main heading and verify navigation links.",
      viewport: "DESKTOP",
      depth: "SMOKE",
      maxSteps: 6,
    }),
  });
  assert.equal(createRes.status, 201, `POST /api/runs failed with HTTP ${createRes.status}`);
  const runId = (await createRes.json()).run.id;
  console.log(`✔ Dispatched run ${runId} against ${targetTestUrl}`);

  // 6. Consume SSE stream until completion
  const sseRes = await fetch(`${appUrl}/api/runs/${runId}/stream`, {
    headers: { Cookie: cookieHeader, Accept: "text/event-stream" },
  });
  assert.equal(sseRes.status, 200);
  const reader = sseRes.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalRun = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      if (!block.trim() || block.startsWith(":")) continue;
      let ev = "message";
      let data = "";
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) ev = line.slice(6).trim();
        else if (line.startsWith("data:")) data += line.slice(5).trim();
      }
      if (ev === "snapshot" && data) finalRun = JSON.parse(data);
    }
  }

  assert.ok(finalRun, "Expected SSE snapshots");
  assert.equal(finalRun.status, "COMPLETED", `Expected COMPLETED, got ${finalRun.status}`);
  console.log(
    `✔ SSE stream completed -> healthScore=${finalRun.healthScore}, aiSource=${finalRun.aiAnalysis?.source}, steps=${finalRun.steps.length}`
  );

  // 7. Artifact fetch (cloud storage verification)
  const stepWithShot = finalRun.steps.find((s) => s.screenshotPath);
  if (stepWithShot) {
    const artRes = await fetch(`${appUrl}/api/artifacts/${stepWithShot.screenshotPath}`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(artRes.status, 200, "Artifact download failed");
    const buf = Buffer.from(await artRes.arrayBuffer());
    assert.deepEqual(buf.subarray(0, 4), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    console.log(`✔ Artifact download verified (${buf.length} PNG bytes)`);
  }

  // 8. Report exports (MD, JSON, PDF)
  for (const format of ["md", "json", "pdf"]) {
    const expRes = await fetch(`${appUrl}/api/runs/${runId}/export?format=${format}`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(expRes.status, 200, `Export ${format} failed`);
  }
  console.log("✔ Exports verified (md, json, pdf)");
  console.log("\nAll production checks passed!");
}

main().catch((err) => {
  console.error("Production verification failed:", err);
  process.exit(1);
});
