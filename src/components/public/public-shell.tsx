"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Menu, X } from "lucide-react";
import { SitePilotLogo } from "@/components/brand/sitepilot-logo";
import { ThemeToggle } from "@/components/layout/theme-provider";
import { EASE_PREMIUM } from "@/components/layout/motion-primitives";

export function PublicShell({
  signedIn,
  children,
}: {
  signedIn: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { href: "/platform", label: "Platform", match: "/platform" },
    { href: "/workflow", label: "Workflow", match: "/workflow" },
    {
      href: signedIn ? "/monitoring?public=1" : "/monitoring",
      label: "Monitoring",
      match: "/monitoring",
    },
    { href: "/reporting", label: "Reporting", match: "/reporting" },
    { href: "/sample-report", label: "Sample Report", match: "/sample-report" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F7FC] text-[#172033] dark:bg-[#090F1D] dark:text-[#E2E8F4]">
      <header className="sticky top-0 z-40 border-b border-[#DFE6F2]/90 bg-white/90 backdrop-blur-md dark:border-[#1E2D4D]/90 dark:bg-[#090F1D]/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" aria-label="SitePilot AI home">
            <SitePilotLogo size="md" animated />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Product navigation">
            {navLinks.map((link) => {
              const active = pathname === link.match;
              return (
                <Link
                  key={link.match}
                  href={link.href}
                  className={[
                    "relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-[#EDF2FF] text-[#244BC5] dark:bg-[#162447] dark:text-[#93B4FA]"
                      : "text-[#475467] hover:bg-[#EEF2F8] hover:text-[#101828] dark:text-[#98A2B3] dark:hover:bg-[#10192E] dark:hover:text-white",
                  ].join(" ")}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />

            {signedIn ? (
              <Link
                href="/dashboard"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#101828] px-3.5 text-xs font-medium text-white transition-all hover:bg-[#1D2939] active:scale-[0.98] dark:bg-[#315BDB] dark:hover:bg-[#244BC5]"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/login"
                  className="inline-flex h-9 items-center rounded-md px-3 text-xs font-medium text-[#475467] transition-colors hover:bg-[#EEF2F8] hover:text-[#101828] dark:text-[#98A2B3] dark:hover:bg-[#10192E] dark:hover:text-white"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#101828] px-3.5 text-xs font-medium text-white transition-all hover:bg-[#1D2939] active:scale-[0.98] dark:bg-[#315BDB] dark:hover:bg-[#244BC5]"
                >
                  Get Started
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#DFE6F2] bg-white text-[#172033] md:hidden dark:border-[#1E2D4D] dark:bg-[#10192E] dark:text-[#F4F7FC] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE_PREMIUM }}
              className="overflow-hidden border-t border-[#DFE6F2] bg-white md:hidden dark:border-[#1E2D4D] dark:bg-[#090F1D]"
            >
              <nav className="space-y-1 px-4 py-3" aria-label="Mobile product navigation">
                {navLinks.map((link) => {
                  const active = pathname === link.match;
                  return (
                    <Link
                      key={link.match}
                      href={link.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={[
                        "block rounded-md px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-[#EDF2FF] text-[#244BC5] dark:bg-[#162447] dark:text-[#93B4FA]"
                          : "text-[#475467] hover:bg-[#EEF2F8] dark:text-[#98A2B3] dark:hover:bg-[#10192E]",
                      ].join(" ")}
                    >
                      {link.label}
                    </Link>
                  );
                })}
                {!signedIn && (
                  <div className="mt-2 flex gap-2 border-t border-[#DFE6F2] pt-3 dark:border-[#1E2D4D]">
                    <Link
                      href="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex-1 rounded-md border border-[#DFE6F2] py-2 text-center text-xs font-medium text-[#172033] dark:border-[#1E2D4D] dark:text-white"
                    >
                      Sign in
                    </Link>
                    <Link
                      href="/signup"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex-1 rounded-md bg-[#315BDB] py-2 text-center text-xs font-medium text-white"
                    >
                      Get Started
                    </Link>
                  </div>
                )}
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#090F1D]">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-xs text-[#526078] sm:px-6 md:grid-cols-3 dark:text-[#98A2B3]">
          <div className="space-y-2.5">
            <SitePilotLogo size="sm" />
            <p className="max-w-xs leading-relaxed">
              Autonomous Playwright website testing, measured Web Vitals, and evidence-backed
              quality reporting.
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#101828] dark:text-slate-200">
              Product
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2 font-medium">
              <Link href="/platform" className="hover:text-[#101828] dark:hover:text-white">
                Platform
              </Link>
              <Link href="/workflow" className="hover:text-[#101828] dark:hover:text-white">
                Workflow
              </Link>
              <Link
                href={signedIn ? "/monitoring?public=1" : "/monitoring"}
                className="hover:text-[#101828] dark:hover:text-white"
              >
                Monitoring
              </Link>
              <Link href="/reporting" className="hover:text-[#101828] dark:hover:text-white">
                Reporting
              </Link>
              <Link href="/sample-report" className="hover:text-[#101828] dark:hover:text-white">
                Sample Report
              </Link>
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#101828] dark:text-slate-200">
              Trust &amp; Legal
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2 font-medium">
              <Link href="/about" className="hover:text-[#101828] dark:hover:text-white">
                About
              </Link>
              <Link href="/contact" className="hover:text-[#101828] dark:hover:text-white">
                Contact
              </Link>
              <Link href="/privacy" className="hover:text-[#101828] dark:hover:text-white">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:text-[#101828] dark:hover:text-white">
                Terms of Service
              </Link>
              {signedIn ? (
                <Link href="/dashboard" className="text-[#315BDB] hover:underline dark:text-[#6D8FF5]">
                  Dashboard
                </Link>
              ) : (
                <Link href="/login" className="hover:text-[#101828] dark:hover:text-white">
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
