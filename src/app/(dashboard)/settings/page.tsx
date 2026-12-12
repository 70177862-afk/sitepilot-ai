import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/auth";
import { PageTransition } from "@/components/layout/page-transition";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  const user = session.user;

  const rows = [
    { label: "Name", value: user.name },
    { label: "Email", value: user.email },
    { label: "Email verified", value: user.emailVerified ? "Yes" : "No" },
    { label: "Member since", value: new Date(user.createdAt).toLocaleDateString() },
  ];

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Your account details.</p>
      </div>

      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/40">
        <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <h2 className="text-sm font-semibold">Profile</h2>
        </div>
        <dl className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {rows.map((row) => (
            <div key={row.label} className="grid grid-cols-3 gap-4 px-4 py-3 text-sm">
              <dt className="text-zinc-500 dark:text-zinc-400">{row.label}</dt>
              <dd className="col-span-2 truncate font-medium">{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </PageTransition>
  );
}
