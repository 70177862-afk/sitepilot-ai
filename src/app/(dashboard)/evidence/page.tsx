import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { getUserEvidenceGallery } from "@/lib/workspace-data";
import { PageTransition } from "@/components/layout/page-transition";
import { EvidenceGalleryClient } from "@/components/evidence/evidence-gallery-client";

export const dynamic = "force-dynamic";

export default async function ScreenshotsEvidencePage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  const items = await getUserEvidenceGallery(session.user.id, 60);

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-slate-200 pb-5 dark:border-slate-800">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          Private Artifact Storage
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
          Screenshots &amp; Evidence
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Authenticated gallery of Playwright step screenshots stored in private Vercel Blob
          storage—strictly scoped to your account.
        </p>
      </div>

      <EvidenceGalleryClient items={items} />
    </PageTransition>
  );
}
