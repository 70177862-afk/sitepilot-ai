import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { getServerSession } from "@/lib/auth";
import { generateJsonReport } from "@/lib/export/json";
import { generateMarkdownReport } from "@/lib/export/markdown";
import { generatePdfReport } from "@/lib/export/pdf";
import { runIncludeQuery, serializeTestRun } from "@/lib/run-serializer";
import { getStorageProvider } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const formatSchema = z.enum(["md", "json", "pdf"]).default("md");

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid run ID" }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const parsedFormat = formatSchema.safeParse(searchParams.get("format") ?? "md");
  if (!parsedFormat.success) {
    return NextResponse.json({ error: "Unsupported export format. Use md, json, or pdf." }, { status: 400 });
  }

  const run = await prisma.testRun.findFirst({
    where: {
      id,
      userId: session.user.id,
    },
    include: runIncludeQuery,
  });

  if (!run) {
    return NextResponse.json({ error: "Test run not found" }, { status: 404 });
  }

  const serialized = serializeTestRun(run);
  const safeDomain = serialized.domain.replace(/[^a-zA-Z0-9.-]/g, "_");
  const shortId = serialized.id.slice(0, 8);
  const baseFilename = `sitepilot-report-${safeDomain}-${shortId}`;

  switch (parsedFormat.data) {
    case "md": {
      const markdown = generateMarkdownReport(serialized);
      return new NextResponse(markdown, {
        status: 200,
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="${baseFilename}.md"`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    case "json": {
      const json = generateJsonReport(serialized);
      return new NextResponse(json, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${baseFilename}.json"`,
          "Cache-Control": "private, no-store",
        },
      });
    }

    case "pdf": {
      try {
        const storage = getStorageProvider();
        const pdfBuffer = await generatePdfReport(serialized, async (relPath) => {
          try {
            return await storage.readArtifact(relPath);
          } catch (err) {
            console.warn(
              `[export] Failed reading artifact ${relPath} (driver=${storage.driver}):`,
              err instanceof Error ? err.message : String(err)
            );
            return null;
          }
        });

        return new NextResponse(new Uint8Array(pdfBuffer), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${baseFilename}.pdf"`,
            "Cache-Control": "private, no-store",
          },
        });
      } catch (err) {
        console.error(`[export] PDF generation failed for run=${serialized.id}:`, err);
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Failed to generate PDF report" },
          { status: 500 }
        );
      }
    }
  }
}
