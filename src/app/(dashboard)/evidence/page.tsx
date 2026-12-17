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
      <div className="space-y-1 border-b border-[#E3E8F0] pb-5 dark:border-[#1E2B4A]">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
          Private Artifact Storage
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-slate-50">
          Screenshots &amp; Evidence
        </h1>
        <p className="text-sm text-[#475467] dark:text-[#98A2B3]">
          Authenticated gallery of Playwright step screenshots stored in private Vercel Blob
          storage—strictly scoped to your account.
        </p>
      </div>

      <EvidenceGalleryClient items={items} />
    </PageTransition>
  );
}
