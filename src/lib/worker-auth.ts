import { createHash, timingSafeEqual } from "node:crypto";
import { getEnv } from "./env";

export function verifyWorkerSecret(request: Request): boolean {
  const { WORKER_SHARED_SECRET } = getEnv();
  if (!WORKER_SHARED_SECRET) {
    return false;
  }

  const provided = request.headers.get("x-worker-secret");
  if (!provided) {
    return false;
  }

  const providedDigest = createHash("sha256").update(provided).digest();
  const expectedDigest = createHash("sha256").update(WORKER_SHARED_SECRET).digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}
