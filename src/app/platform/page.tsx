import type { Metadata } from "next";
import Link from "next/link";
import {
  Accessibility,
  ArrowRight,
  FileText,
  Gauge,
  MonitorSmartphone,
  SearchCheck,
  Terminal,
} from "lucide-react";
import { getServerSession } from "@/lib/auth";
import { buildPublicMetadata } from "@/lib/seo";
import { PublicShell } from "@/components/public/public-shell";
import { ProductPreview } from "@/components/public/product-preview";
import { HeroItem, HeroStagger, RevealSection } from "@/components/layout/motion-primitives";

export const metadata: Metadata = buildPublicMetadata({
  title: "Platform",
  description:
    "Explore SitePilot AI's six quality modules: Playwright functional testing, Web Vitals, Desktop/Tablet/Mobile responsiveness, SEO, accessibility, and exports.",
  path: "/platform",
});

const MODULES = [
  {
    icon: Terminal,
    title: "Playwright Functional Execution",
    description:
      "Navigates live URLs, clicks interactive elements, fills and submits forms, verifies visible links, and captures console errors, uncaught exceptions, and failed HTTP requests.",
  },
  {
    icon: MonitorSmartphone,
    title: "Multi-Viewport Responsiveness",
    description:
      "Every Standard audit tests Desktop (1440×900), Tablet (768×1024), and Mobile (390×844) to catch horizontal layout overflow and broken images with zero manual setup.",
  },
  {
    icon: Gauge,
    title: "Real Browser Web Vitals",
    description:
      "Captures Navigation Timing, DOM Content Loaded, transfer size, Largest Contentful Paint (LCP), and Cumulative Layout Shift (CLS) directly from Chromium PerformanceObserver.",
  },
  {
    icon: Accessibility,
    title: "Automated Accessibility Triage",
    description:
      "Flags missing image alt attributes, unlabeled buttons and form inputs, missing document language tags, and missing main landmarks—clearly distinguished from manual WCAG audits.",
  },
  {
    icon: SearchCheck,
    title: "SEO & Document Structure",
    description:
      "Audits page title length, meta descriptions, canonical links, H1 counts and sequential heading order, robots directives, and JSON-LD structured data.",
  },
  {
    icon: FileText,
    title: "Evidence & Multi-Format Exports",
    description:
      "Persists step screenshots in private Vercel Blob storage and generates consistent PDF, Markdown, and JSON reports with actual vs. expected finding evidence.",
  },
];

export default async function PlatformPage() {
  const session = await getServerSession();
  const signedIn = Boolean(session);

  return (
    <PublicShell signedIn={signedIn}>
      <section className="border-b border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#10192E]/40">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-18">
          <HeroStagger className="max-w-2xl space-y-4">
            <HeroItem>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#315BDB] dark:text-[#6D8FF5]">
                Platform Architecture
              </p>
            </HeroItem>
            <HeroItem>
              <h1 className="text-3xl font-bold tracking-tight text-[#101828] sm:text-4xl dark:text-white">
                Dedicated quality modules built around real browser execution.
              </h1>
            </HeroItem>
            <HeroItem>
              <p className="text-base leading-relaxed text-[#475467] dark:text-[#98A2B3]">
                SitePilot AI separates automation execution, runtime error capture, and quality
                diagnostics into dedicated workspace views so no bug is hidden behind passing steps.
              </p>
            </HeroItem>
            <HeroItem>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href={signedIn ? "/dashboard" : "/signup"}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-[#315BDB] px-4 text-sm font-medium text-white transition-colors hover:bg-[#244BC5] dark:bg-[#4C74F0] dark:hover:bg-[#3B63DF]"
                >
                  {signedIn ? "Open Dashboard" : "Get Started"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/workflow"
                  className="inline-flex h-10 items-center rounded-md border border-[#DFE6F2] bg-white px-4 text-sm font-medium text-[#172033] hover:bg-[#F4F7FC] dark:border-[#1E2D4D] dark:bg-[#10192E] dark:text-white dark:hover:bg-[#162447]"
                >
                  See Audit Workflow
                </Link>
              </div>
            </HeroItem>
          </HeroStagger>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-16">
        <RevealSection className="grid overflow-hidden rounded-lg border border-[#DFE6F2] bg-[#DFE6F2] sm:grid-cols-2 lg:grid-cols-3 sm:gap-px dark:border-[#1E2D4D] dark:bg-[#1E2D4D]">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <div key={mod.title} className="space-y-2.5 bg-white p-6 dark:bg-[#10192E]">
                <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#DFE6F2] bg-[#F4F7FC] text-[#315BDB] dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-[#6D8FF5]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h2 className="text-sm font-semibold text-[#101828] dark:text-white">
                  {mod.title}
                </h2>
                <p className="text-xs leading-relaxed text-[#526078] dark:text-[#98A2B3]">
                  {mod.description}
                </p>
              </div>
            );
          })}
        </RevealSection>

        <div className="mt-12">
          <ProductPreview />
        </div>
      </section>
    </PublicShell>
  );
}
