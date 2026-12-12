import { NextResponse } from "next/server";
import { getUserDashboardAnalytics } from "@/lib/analytics";
import { getServerSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const analytics = await getUserDashboardAnalytics(session.user.id);
  return NextResponse.json({ analytics });
}
