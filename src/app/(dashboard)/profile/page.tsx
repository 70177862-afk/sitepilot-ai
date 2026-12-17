import { redirect } from "next/navigation";
import { prisma } from "@/db/prisma";
import { getServerSession } from "@/lib/auth";
import { formatUtcTimestamp } from "@/lib/date-format";
import { PageTransition } from "@/components/layout/page-transition";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  const user = session.user;

  const [totalRuns, totalIssues] = await Promise.all([
    prisma.testRun.count({ where: { userId: user.id } }),
    prisma.detectedIssue.count({ where: { run: { userId: user.id } } }),
  ]);

  const rows = [
    { label: "Full name", value: user.name },
    { label: "Email address", value: user.email },
    { label: "Email verification", value: user.emailVerified ? "Verified" : "Unverified" },
    { label: "Member since", value: formatUtcTimestamp(user.createdAt) },
    { label: "Total audits created", value: String(totalRuns) },
    { label: "Runtime issues captured", value: String(totalIssues) },
  ];

  return (
    <PageTransition className="space-y-6">
      <div className="space-y-1 border-b border-[#DFE6F2] pb-5 dark:border-[#1E2D4D]">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
          Workspace
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#101828] dark:text-slate-50">
          Profile
        </h1>
        <p className="text-sm text-[#475467] dark:text-[#98A2B3]">
          Your authenticated user identity and workspace usage metrics.
        </p>
      </div>

      <section className="overflow-hidden rounded-lg border border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#10192E]">
        <div className="border-b border-[#DFE6F2] px-5 py-3.5 dark:border-[#1E2D4D]">
          <h2 className="text-sm font-semibold text-[#101828] dark:text-slate-50">
            Account Identity
          </h2>
        </div>
        <dl className="divide-y divide-[#DFE6F2] dark:divide-[#1E2D4D]">
          {rows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-1 gap-1 px-5 py-3.5 text-sm sm:grid-cols-3 sm:gap-4"
            >
              <dt className="text-xs font-medium text-[#526078] dark:text-[#98A2B3]">
                {row.label}
              </dt>
              <dd className="truncate font-medium text-[#101828] sm:col-span-2 dark:text-slate-100">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </PageTransition>
  );
}
