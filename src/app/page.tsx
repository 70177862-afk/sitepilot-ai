import Link from "next/link";
import { ArrowRight, CheckCircle2, Compass, ShieldCheck, Terminal } from "lucide-react";
import { getServerSession } from "@/lib/auth";

export default async function HomePage() {
  const session = await getServerSession();

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
      <header className="border-b border-zinc-200/80 bg-white/80 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/80">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950">
              <Compass className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="text-sm font-semibold tracking-tight">SitePilot AI</span>
          </Link>

          <nav className="flex items-center gap-2">
            {session ? (
              <Link
                href="/dashboard"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-zinc-950 px-3 text-xs font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="inline-flex h-8 items-center rounded-lg px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex h-8 items-center rounded-lg bg-zinc-950 px-3 text-xs font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  Get started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-20">
        <div className="max-w-2xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" aria-hidden="true" />
            Autonomous Website Testing Platform
          </div>

          <h1 className="text-4xl font-semibold tracking-tight text-zinc-950 sm:text-5xl dark:text-zinc-50">
            Real browser testing, verified bug evidence, zero guesswork.
          </h1>

          <p className="text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400">
            Point SitePilot AI at any URL. A dedicated Playwright worker inspects your live pages,
            captures real console and network failures with screenshots, and generates
            developer-ready fixes.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={session ? "/dashboard" : "/signup"}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-950 px-4 text-sm font-medium text-white transition-all hover:bg-zinc-800 active:scale-[0.98] dark:bg-zinc-50 dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              {session ? "Go to Workspace" : "Create free account"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            {!session && (
              <Link
                href="/login"
                className="inline-flex h-10 items-center rounded-lg border border-zinc-200 bg-white px-4 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                Sign in to workspace
              </Link>
            )}
          </div>
        </div>

        <div className="mt-16 grid gap-6 border-t border-zinc-200/80 pt-10 sm:grid-cols-3 dark:border-zinc-800/80">
          <div className="space-y-2">
            <Terminal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold">Real Playwright Execution</h2>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Isolated headless Chromium worker verifies links, buttons, forms, console logs, and
              HTTP responses.
            </p>
          </div>
          <div className="space-y-2">
            <ShieldCheck
              className="h-4 w-4 text-indigo-600 dark:text-indigo-400"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold">Evidence-Backed Findings</h2>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Every issue is strictly grounded in captured browser telemetry, stack traces, and
              screenshots.
            </p>
          </div>
          <div className="space-y-2">
            <CheckCircle2
              className="h-4 w-4 text-indigo-600 dark:text-indigo-400"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold">Actionable Developer Fixes</h2>
            <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Modular Gemini AI analysis turns raw errors into clear root-cause explanations and
              remediation steps.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
