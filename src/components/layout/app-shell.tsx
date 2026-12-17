"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  Accessibility,
  Activity,
  AlertTriangle,
  BarChart3,
  Camera,
  ChevronLeft,
  ChevronRight,
  FileText,
  Gauge,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MonitorSmartphone,
  Plus,
  Radio,
  SearchCheck,
  Settings,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { signOut } from "@/lib/auth-client";
import { SitePilotLogo } from "@/components/brand/sitepilot-logo";
import { EASE_PREMIUM } from "@/components/layout/motion-primitives";
import { ThemeToggle } from "@/components/layout/theme-provider";
import { Button } from "@/components/ui/button";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
}

const NAV_GROUPS = [
  {
    label: "MAIN",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/audits/new", label: "New Audit", icon: Plus },
      { href: "/audits", label: "All Audits", icon: ListChecks },
      { href: "/monitoring", label: "Live Monitoring", icon: Radio },
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
    ],
  },
  {
    label: "QUALITY",
    items: [
      { href: "/issues", label: "Website Issues", icon: AlertTriangle },
      { href: "/performance", label: "Performance", icon: Gauge },
      { href: "/responsive", label: "Responsive Testing", icon: MonitorSmartphone },
      { href: "/accessibility", label: "Accessibility", icon: Accessibility },
      { href: "/seo", label: "SEO Analysis", icon: SearchCheck },
    ],
  },
  {
    label: "MANAGEMENT",
    items: [
      { href: "/reports", label: "Reports & Exports", icon: FileText },
      { href: "/runs", label: "Audit History", icon: History },
      { href: "/evidence", label: "Screenshots & Evidence", icon: Camera },
    ],
  },
  {
    label: "WORKSPACE",
    items: [
      { href: "/settings", label: "Settings", icon: Settings },
      { href: "/profile", label: "Profile", icon: User },
      { href: "/security", label: "Account & Security", icon: ShieldCheck },
    ],
  },
] as const;

const ROUTE_TITLES: Record<string, { section: string; label: string }> = {
  "/dashboard": { section: "Main", label: "Overview" },
  "/audits/new": { section: "Main", label: "New Audit" },
  "/audits": { section: "Main", label: "All Audits" },
  "/monitoring": { section: "Main", label: "Live Monitoring" },
  "/analytics": { section: "Main", label: "Analytics" },
  "/issues": { section: "Quality", label: "Website Issues" },
  "/performance": { section: "Quality", label: "Performance" },
  "/responsive": { section: "Quality", label: "Responsive Testing" },
  "/accessibility": { section: "Quality", label: "Accessibility" },
  "/seo": { section: "Quality", label: "SEO Analysis" },
  "/reports": { section: "Management", label: "Reports & Exports" },
  "/runs": { section: "Management", label: "Audit History" },
  "/evidence": { section: "Management", label: "Screenshots & Evidence" },
  "/settings": { section: "Workspace", label: "Settings" },
  "/profile": { section: "Workspace", label: "Profile" },
  "/security": { section: "Workspace", label: "Account & Security" },
};

function resolveBreadcrumb(pathname: string): Array<{ label: string; href?: string }> {
  if (pathname.startsWith("/runs/") && pathname.length > "/runs/".length) {
    const id = pathname.slice("/runs/".length).split("/")[0];
    return [
      { label: "Management" },
      { label: "Audit History", href: "/runs" },
      { label: `Run ${id.slice(0, 8)}` },
    ];
  }
  const exact = ROUTE_TITLES[pathname];
  if (exact) {
    return [{ label: exact.section }, { label: exact.label }];
  }
  return [{ label: "Workspace" }, { label: "Overview" }];
}

function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/audits") {
    return pathname === "/audits";
  }
  if (href === "/runs") {
    return pathname === "/runs" || pathname.startsWith("/runs/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({
  user,
  children,
}: {
  user: ShellUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const breadcrumbs = resolveBreadcrumb(pathname);

  return (
    <div className="flex min-h-screen bg-[#F4F7FC] text-[#172033] dark:bg-[#090F1D] dark:text-[#F1F5F9]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[#315BDB] focus:px-3 focus:py-2 text-xs font-medium text-white"
      >
        Skip to main content
      </a>

      {/* Deep Ink Navy Persistent Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 68 : 256 }}
        transition={{ duration: 0.2, ease: EASE_PREMIUM }}
        className="sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[#1E2D4D] bg-[#101828] text-white md:flex"
      >
        <div className="flex h-15 items-center justify-between border-b border-[#1E2D4D] px-3.5">
          <Link href="/dashboard" className="overflow-hidden" aria-label="SitePilot AI dashboard">
            <SitePilotLogo compact={collapsed} size="sm" tone="dark" />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#94A3B3] transition-colors hover:bg-[#172554] hover:text-white cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav
          className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
          aria-label="Primary navigation"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-0.5">
              {!collapsed && (
                <p className="px-2.5 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed ? item.label : undefined}
                    className={[
                      "relative flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                      active
                        ? "text-white"
                        : "text-[#94A3B3] hover:bg-[#172554]/60 hover:text-white",
                    ].join(" ")}
                  >
                    {active && (
                      <motion.span
                        layoutId="sidebar-active-pill"
                        transition={{ type: "spring", stiffness: 430, damping: 34 }}
                        className="absolute inset-0 rounded-md bg-[#172554] ring-1 ring-[#315BDB]/40"
                        aria-hidden="true"
                      />
                    )}
                    {active && (
                      <span
                        className="absolute inset-y-1.5 left-0 z-10 w-0.5 rounded-r bg-[#22D3EE]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className={[
                        "relative z-10 h-4 w-4 shrink-0",
                        active ? "text-[#22D3EE]" : "text-[#64748B]",
                      ].join(" ")}
                      aria-hidden="true"
                    />
                    {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-[#1E2D4D] p-2.5">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-[#172554]/70"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#315BDB] font-mono text-[11px] font-semibold text-white">
              {initials || "U"}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{user.name}</p>
                <p className="truncate text-[11px] text-[#94A3B3]">{user.email}</p>
              </div>
            )}
          </Link>
          <Button
            variant="ghost"
            size="sm"
            loading={signingOut}
            onClick={handleSignOut}
            className="mt-1.5 w-full justify-start border border-[#1E2D4D] text-[#E2E8F4] hover:border-[#315BDB]/60 hover:bg-[#172554]/80 hover:text-white"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0 text-[#94A3B3]" aria-hidden="true" />
            {!collapsed && <span>Sign out</span>}
          </Button>
        </div>
      </motion.aside>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-[#101828]/60 backdrop-blur-[2px] md:hidden"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.22, ease: EASE_PREMIUM }}
              className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-[#1E2D4D] bg-[#101828] text-white md:hidden"
            >
              <div className="flex h-15 items-center justify-between border-b border-[#1E2D4D] px-4">
                <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
                  <SitePilotLogo size="sm" tone="dark" />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-md p-1.5 text-[#94A3B3] hover:bg-[#172554] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav
                className="flex-1 space-y-4 overflow-y-auto p-3"
                aria-label="Mobile navigation"
              >
                {NAV_GROUPS.map((group) => (
                  <div key={group.label} className="space-y-0.5">
                    <p className="px-2.5 pb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                      {group.label}
                    </p>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isNavItemActive(pathname, item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className={[
                            "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                            active
                              ? "bg-[#172554] text-white ring-1 ring-[#315BDB]/40"
                              : "text-[#94A3B3] hover:bg-[#172554]/60 hover:text-white",
                          ].join(" ")}
                        >
                          <Icon
                            className={[
                              "h-4 w-4 shrink-0",
                              active ? "text-[#22D3EE]" : "text-[#64748B]",
                            ].join(" ")}
                            aria-hidden="true"
                          />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </nav>

              <div className="border-t border-[#1E2D4D] p-3">
                <p className="truncate px-2 text-xs font-semibold text-white">{user.name}</p>
                <p className="truncate px-2 text-[11px] text-[#94A3B3]">{user.email}</p>
                <Button
                  variant="ghost"
                  size="sm"
                  loading={signingOut}
                  onClick={handleSignOut}
                  className="mt-2 w-full justify-start border border-[#1E2D4D] text-[#E2E8F4] hover:border-[#315BDB]/60 hover:bg-[#172554] hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5 text-[#94A3B3]" aria-hidden="true" />
                  Sign out
                </Button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Column with Sticky Context Bar & Breadcrumbs */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-15 items-center justify-between gap-3 border-b border-[#DFE6F2] bg-white/92 px-4 backdrop-blur-md sm:px-6 dark:border-[#1E2D4D] dark:bg-[#10192E]/92">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-[#172033] hover:bg-[#EDF2F9] md:hidden dark:text-[#F1F5F9] dark:hover:bg-[#15223D] cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs">
              <Activity
                className="hidden h-3.5 w-3.5 shrink-0 text-[#0891B2] sm:inline dark:text-[#22D3EE]"
                aria-hidden="true"
              />
              {breadcrumbs.map((crumb, idx) => (
                <span key={`${crumb.label}-${idx}`} className="flex min-w-0 items-center gap-1.5">
                  {idx > 0 && <span className="text-[#C5D1E5] dark:text-[#2D426E]">/</span>}
                  {crumb.href ? (
                    <Link
                      href={crumb.href}
                      className="truncate text-[#526078] transition-colors hover:text-[#101828] dark:text-[#94A3B3] dark:hover:text-white"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className={
                        idx === breadcrumbs.length - 1
                          ? "truncate font-semibold text-[#101828] dark:text-white"
                          : "truncate text-[#526078] dark:text-[#94A3B3]"
                      }
                    >
                      {crumb.label}
                    </span>
                  )}
                </span>
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <Link
              href="/audits/new"
              className="inline-flex h-8.5 items-center gap-1.5 rounded-md bg-[#315BDB] px-3 text-xs font-medium text-white transition-all hover:bg-[#244BC5] active:scale-[0.98] dark:bg-[#4F77F2] dark:hover:bg-[#3B63DF]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sm:hidden">Audit</span>
              <span className="hidden sm:inline">New Audit</span>
            </Link>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
