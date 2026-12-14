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
      <div className="space-y-1 border-b border-slate-200 pb-5 dark:border-slate-800">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-400">
          Workspace
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
          Profile
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Your authenticated user identity and workspace usage metrics.
        </p>
      </div>

      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0f1624]">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-950 dark:text-slate-50">
            Account Identity
          </h2>
        </div>
        <dl className="divide-y divide-slate-200 dark:divide-slate-800">
          {rows.map((row) => (
            <div
              key={row.label}
              className="grid grid-cols-1 gap-1 px-5 py-3.5 text-sm sm:grid-cols-3 sm:gap-4"
            >
              <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {row.label}
              </dt>
              <dd className="truncate font-medium text-slate-950 sm:col-span-2 dark:text-slate-100">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </PageTransition>
  );
}
