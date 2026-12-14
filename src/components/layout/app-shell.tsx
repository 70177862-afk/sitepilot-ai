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
    <div className="flex min-h-screen bg-[#f8fafc] text-slate-950 dark:bg-[#090d16] dark:text-slate-50">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-blue-700 focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop Persistent Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 68 : 252 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        className="sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white md:flex dark:border-slate-800/90 dark:bg-[#0f1624]"
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-3.5 dark:border-slate-800/90">
          <Link href="/dashboard" className="overflow-hidden" aria-label="SitePilot AI dashboard">
            <SitePilotLogo compact={collapsed} size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav
          className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
          aria-label="Primary navigation"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              {!collapsed && (
                <p className="px-2.5 pb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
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
                        ? "bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100",
                    ].join(" ")}
                  >
                    {active && (
                      <span
                        className="absolute inset-y-1 left-0 w-0.5 rounded-r bg-blue-700 dark:bg-blue-400"
                        aria-hidden="true"
                      />
                    )}
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-2.5 dark:border-slate-800/90">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800/70"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-900 font-mono text-[11px] font-semibold text-white dark:bg-blue-600">
              {initials || "U"}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {user.name}
                </p>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {user.email}
                </p>
              </div>
            )}
          </Link>
          <Button
            variant="ghost"
            size="sm"
            loading={signingOut}
            onClick={handleSignOut}
            className="mt-1 w-full justify-start text-slate-600 dark:text-slate-400"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
              className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-[2px] md:hidden"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white md:hidden dark:border-slate-800 dark:bg-[#0f1624]"
            >
              <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
                <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
                  <SitePilotLogo size="sm" />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav
                className="flex-1 space-y-4 overflow-y-auto p-3"
                aria-label="Mobile navigation"
              >
                {NAV_GROUPS.map((group) => (
                  <div key={group.label} className="space-y-1">
                    <p className="px-2.5 pb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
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
                              ? "bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
                              : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800/70",
                          ].join(" ")}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </nav>

              <div className="border-t border-slate-200 p-3 dark:border-slate-800">
                <p className="truncate px-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {user.name}
                </p>
                <p className="truncate px-2 text-[11px] text-slate-500 dark:text-slate-400">
                  {user.email}
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  loading={signingOut}
                  onClick={handleSignOut}
                  className="mt-2 w-full justify-start text-slate-600 dark:text-slate-400"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </Button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Column with Top Context Bar & Breadcrumbs */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md sm:px-6 dark:border-slate-800/90 dark:bg-[#0f1624]/95">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 md:hidden dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs">
              <Activity className="hidden h-3.5 w-3.5 shrink-0 text-blue-700 sm:inline dark:text-blue-400" aria-hidden="true" />
              {breadcrumbs.map((crumb, idx) => (
                <span key={`${crumb.label}-${idx}`} className="flex min-w-0 items-center gap-1.5">
                  {idx > 0 && <span className="text-slate-300 dark:text-slate-700">/</span>}
                  {crumb.href ? (
                    <Link
                      href={crumb.href}
                      className="truncate text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className={
                        idx === breadcrumbs.length - 1
                          ? "truncate font-semibold text-slate-900 dark:text-slate-100"
                          : "truncate text-slate-500 dark:text-slate-400"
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
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-blue-700 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">New Audit</span>
            </Link>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
