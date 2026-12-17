import Link from "next/link";
import { ArrowRight, FileText, MonitorSmartphone, Radio } from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { PublicShell } from "@/components/public/public-shell";
import { ProductPreview } from "@/components/public/product-preview";
import { HeroItem, HeroStagger, RevealSection } from "@/components/layout/motion-primitives";

export default async function HomePage() {
  const session = await getServerSession();
  const signedIn = Boolean(session);

  return (
    <PublicShell signedIn={signedIn}>
      {/* Hero Section with Deep Navy / Cobalt / Cyan Accent Band */}
      <section className="relative overflow-hidden border-b border-[#DFE6F2] bg-[#101828] text-white dark:border-[#1E2D4D]">
        {/* Architectural grid & subtle cobalt/cyan atmospheric horizon */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:44px_44px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-24 h-80 bg-[radial-gradient(ellipse_60%_55%_at_50%_0%,rgba(49,91,219,0.34),rgba(8,145,178,0.14)_50%,transparent_80%)]"
        />

        <div className="relative mx-auto max-w-6xl px-4 pt-14 pb-16 sm:px-6 lg:pt-18 lg:pb-20">
          <HeroStagger className="mx-auto max-w-3xl text-center">
            <HeroItem>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#2D426E] bg-[#172554]/80 px-3.5 py-1 font-mono text-[11px] font-medium text-[#CBD5E1]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE]" aria-hidden="true" />
                Playwright Automation · Gemini AI · Private Evidence
              </span>
            </HeroItem>

            <HeroItem>
              <h1 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.08]">
                Autonomous website testing grounded in real browser evidence.
              </h1>
            </HeroItem>

            <HeroItem>
              <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#CBD5E1]">
                Execute real Playwright audits across Desktop, Tablet, and Mobile viewports,
                measure Web Vitals, and export developer-ready bug reports.
              </p>
            </HeroItem>

            <HeroItem>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={signedIn ? "/dashboard" : "/signup"}
                  className="inline-flex h-11 items-center gap-2 rounded-md bg-[#315BDB] px-5 text-sm font-medium text-white shadow-sm transition-all hover:bg-[#244BC5] active:scale-[0.98]"
                >
                  {signedIn ? "Open Dashboard" : "Get Started"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/sample-report"
                  className="inline-flex h-11 items-center gap-1.5 rounded-md border border-[#2D426E] bg-[#172554]/60 px-5 text-sm font-medium text-white transition-colors hover:border-[#22D3EE] hover:bg-[#172554]"
                >
                  View Sample Report
                </Link>
                <Link
                  href="/platform"
                  className="inline-flex h-11 items-center rounded-md px-4 text-sm font-medium text-[#CBD5E1] transition-colors hover:text-white"
                >
                  View Product
                </Link>
              </div>
            </HeroItem>
          </HeroStagger>

          {/* Interactive SitePilot AI Dashboard Preview */}
          <div className="mt-11">
            <ProductPreview />
          </div>
        </div>
      </section>

      {/* Three Compact Feature Highlights */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-14">
        <RevealSection className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: MonitorSmartphone,
              title: "Multi-Viewport Quality Audits",
              body: "Desktop, Tablet, and Mobile layout sweeps, Web Vitals (LCP/CLS), SEO metadata, and automated accessibility checks.",
              href: "/platform",
              cta: "Explore Platform",
            },
            {
              icon: Radio,
              title: "Live SSE Execution Monitoring",
              body: "Stream real-time Playwright stages, step screenshots, and cancellation controls from an isolated worker container.",
              href: signedIn ? "/monitoring?public=1" : "/monitoring",
              cta: "Explore Monitoring",
            },
            {
              icon: FileText,
              title: "SSRF-Safe Evidence & Reports",
              body: "Separated runtime errors and quality findings stored in private Vercel Blob storage and exported to PDF, MD, and JSON.",
              href: "/reporting",
              cta: "Explore Reporting",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                href={item.href}
                className="group flex flex-col justify-between rounded-xl border border-[#DFE6F2] bg-white p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#315BDB]/50 hover:shadow-sm dark:border-[#1E2D4D] dark:bg-[#10192E] dark:hover:border-[#4F77F2]/60"
              >
                <div className="space-y-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DFE6F2] bg-[#F4F7FC] text-[#0891B2] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#22D3EE]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
                    {item.title}
                  </h2>
                  <p className="text-xs leading-relaxed text-[#526078] dark:text-[#94A3B3]">
                    {item.body}
                  </p>
                </div>

                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#315BDB] transition-transform group-hover:translate-x-0.5 dark:text-[#4F77F2]">
                  {item.cta}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </RevealSection>
      </section>
    </PublicShell>
  );
}
