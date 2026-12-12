import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/db/prisma";
import { getServerSession } from "@/lib/auth";
import { runIncludeQuery, serializeTestRun } from "@/lib/run-serializer";
import { PageTransition } from "@/components/layout/page-transition";
import { LiveRunView } from "@/components/runner/live-run-view";

export const dynamic = "force-dynamic";

export default async function RunDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    notFound();
  }

  const run = await prisma.testRun.findFirst({
    where: {
      id,
      userId: session.user.id,
    },
    include: runIncludeQuery,
  });

  if (!run) {
    notFound();
  }

  return (
    <PageTransition>
      <LiveRunView initialRun={serializeTestRun(run)} />
    </PageTransition>
  );
}
