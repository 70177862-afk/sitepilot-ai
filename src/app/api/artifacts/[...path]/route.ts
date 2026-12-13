import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { getServerSession } from "@/lib/auth";
import { getStorageProvider } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path: segments } = await context.params;
  // Expected format: runs/<runId>/<filename.png>
  if (!segments || segments.length !== 3 || segments[0] !== "runs") {
    return NextResponse.json({ error: "Invalid artifact path" }, { status: 400 });
  }

  const runId = segments[1];
  const fileName = segments[2];

  if (!z.string().uuid().safeParse(runId).success || !/^[a-zA-Z0-9._-]+\.png$/.test(fileName)) {
    return NextResponse.json({ error: "Invalid artifact path" }, { status: 400 });
  }

  const ownedRun = await prisma.testRun.findFirst({
    where: {
      id: runId,
      userId: session.user.id,
    },
    select: { id: true },
  });

  if (!ownedRun) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const storage = getStorageProvider();
  try {
    const buffer = await storage.readArtifact(`runs/${runId}/${fileName}`);
    console.info(
      `[artifacts] Served artifact run=${runId} file=${fileName} driver=${storage.driver} bytes=${buffer.length}`
    );
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error(
      `[artifacts] Failed retrieving artifact run=${runId} file=${fileName} driver=${storage.driver}:`,
      err instanceof Error ? err.message : String(err)
    );
    return NextResponse.json({ error: "Artifact not found" }, { status: 404 });
  }
}
