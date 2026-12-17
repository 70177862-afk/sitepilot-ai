import Link from "next/link";
import {
  ArrowRight,
  Check,
  FileText,
  Lock,
  MonitorSmartphone,
  Radio,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { PublicShell } from "@/components/public/public-shell";
import { ProductPreview } from "@/components/public/product-preview";
import { HeroItem, HeroStagger, RevealSection } from "@/components/layout/motion-primitives";

export default async function HomePage() {
  const session = await getServerSession();
  const signedIn = Boolean(session);

  return (
    <PublicShell signedIn={signedIn}>
      {/* Hero + Interactive Product Preview */}
      <section className="relative overflow-hidden border-b border-[#E3E8F0] bg-white dark:border-[#1E2B4A] dark:bg-[#111C35]/40">
        {/* Subtle structural grid backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(49,91,219,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(49,91,219,0.04)_1px,transparent_1px)] bg-[size:48px_48px]"
        />

        <div className="relative mx-auto max-w-6xl px-4 pt-14 pb-16 sm:px-6 lg:pt-20 lg:pb-20">
          <HeroStagger className="mx-auto max-w-3xl text-center">
            <HeroItem>
              <span className="inline-flex items-center gap-2 rounded-md border border-[#E3E8F0] bg-[#F5F7FB] px-3 py-1 font-mono text-[11px] font-medium text-[#172033] dark:border-[#1E2B4A] dark:bg-[#0B1120] dark:text-[#CBD5E1]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#315BDB] dark:bg-[#6D8FF5]" aria-hidden="true" />
                Playwright Browser Automation + Gemini AI Analysis
              </span>
            </HeroItem>

            <HeroItem>
              <h1 className="mt-5 text-3xl font-bold tracking-tight text-[#101828] sm:text-5xl sm:leading-[1.08] dark:text-white">
                Autonomous website testing grounded in real browser evidence.
              </h1>
            </HeroItem>

            <HeroItem>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#475467] dark:text-[#98A2B3]">
                Run isolated Playwright audits across Desktop, Tablet, and Mobile viewports,
                measure real Web Vitals, and export developer-ready bug reports with zero
                fabricated results.
              </p>
            </HeroItem>

            <HeroItem>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={signedIn ? "/dashboard" : "/signup"}
                  className="inline-flex h-11 items-center gap-2 rounded-md bg-[#315BDB] px-5 text-sm font-medium text-white shadow-xs transition-all hover:bg-[#244BC5] active:scale-[0.98] dark:bg-[#4C74F0] dark:hover:bg-[#3B63DF]"
                >
                  {signedIn ? "Open Dashboard" : "Get Started"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/platform"
                  className="inline-flex h-11 items-center rounded-md border border-[#E3E8F0] bg-white px-5 text-sm font-medium text-[#172033] transition-colors hover:border-[#CBD5E1] hover:bg-[#F5F7FB] dark:border-[#1E2B4A] dark:bg-[#111C35] dark:text-white dark:hover:bg-[#162447]"
                >
                  View Product
                </Link>
              </div>
            </HeroItem>
          </HeroStagger>

          <div className="mt-12">
            <ProductPreview />
          </div>
        </div>
      </section>

      {/* Compact Capabilities Summary */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
        <RevealSection className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: MonitorSmartphone,
              title: "Full-Stack Quality Coverage",
              body: "Verify functional flows, Desktop/Tablet/Mobile layout overflow, Web Vitals, SEO metadata, and automated accessibility checks.",
              href: "/platform",
              cta: "Explore platform",
            },
            {
              icon: Radio,
              title: "Live SSE Browser Monitoring",
              body: "Stream every execution stage and step screenshot in real time from an isolated Playwright worker with instant cancellation.",
              href: signedIn ? "/monitoring?public=1" : "/monitoring",
              cta: "See live monitoring",
            },
            {
              icon: FileText,
              title: "Consistent Developer Reports",
              body: "Separate browser runtime errors from website quality findings across the dashboard and PDF, Markdown, and JSON exports.",
              href: "/reporting",
              cta: "Explore reporting",
            },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Link
                key={pillar.title}
                href={pillar.href}
                className="group flex flex-col justify-between rounded-lg border border-[#E3E8F0] bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#CBD5E1] hover:shadow-sm dark:border-[#1E2B4A] dark:bg-[#111C35] dark:hover:border-[#2D3E66]"
              >
                <div className="space-y-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[#E3E8F0] bg-[#F5F7FB] text-[#315BDB] dark:border-[#1E2B4A] dark:bg-[#0B1120] dark:text-[#6D8FF5]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
                    {pillar.title}
                  </h2>
                  <p className="text-xs leading-relaxed text-[#667085] dark:text-[#98A2B3]">
                    {pillar.body}
                  </p>
                </div>

                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#315BDB] transition-transform group-hover:translate-x-0.5 dark:text-[#6D8FF5]">
                  {pillar.cta}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            );
          })}
        </RevealSection>
      </section>

      {/* Short Security & Trust Strip */}
      <section className="border-t border-[#E3E8F0] bg-white dark:border-[#1E2B4A] dark:bg-[#111C35]/40">
        <RevealSection className="mx-auto flex max-w-6xl flex-col justify-between gap-8 px-4 py-12 sm:px-6 lg:flex-row lg:items-center">
          <div className="max-w-lg space-y-2">
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Security &amp; Architecture
            </div>
            <h2 className="text-xl font-bold tracking-tight text-[#101828] dark:text-white">
              Engineered for strict isolation and verifiable output.
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:gap-x-8">
            {[
              { icon: Terminal, text: "Dedicated Playwright worker container" },
              { icon: ShieldCheck, text: "SSRF private-network & redirect protection" },
              { icon: Lock, text: "Private OIDC Vercel Blob screenshot storage" },
              { icon: Check, text: "User-scoped Better Auth sessions & exports" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.text}
                  className="flex items-center gap-2.5 text-xs font-medium text-[#172033] dark:text-[#E2E8F4]"
                >
                  <Icon className="h-4 w-4 shrink-0 text-[#315BDB] dark:text-[#6D8FF5]" aria-hidden="true" />
                  <span>{item.text}</span>
                </div>
              );
            })}
          </div>
        </RevealSection>
      </section>
    </PublicShell>
  );
}
