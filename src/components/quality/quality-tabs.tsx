"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Accessibility, Gauge, MonitorSmartphone, SearchCheck } from "lucide-react";

const QUALITY_TABS = [
  { href: "/performance", label: "Speed & Vitals", icon: Gauge },
  { href: "/responsive", label: "Responsive", icon: MonitorSmartphone },
  { href: "/accessibility", label: "Accessibility", icon: Accessibility },
  { href: "/seo", label: "SEO", icon: SearchCheck },
] as const;

export function QualityModuleTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Quality audit modules"
      className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#DFE6F2] bg-[#F4F7FC] p-1 dark:border-[#1E2D4D] dark:bg-[#090F1D]"
    >
      {QUALITY_TABS.map((tab) => {
        const Icon = tab.icon;
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={[
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              active
                ? "bg-white text-[#101828] shadow-xs dark:bg-[#10192E] dark:text-white"
                : "text-[#526078] hover:text-[#101828] dark:text-[#98A2B3] dark:hover:text-white",
            ].join(" ")}
          >
            <Icon
              className={`h-3.5 w-3.5 ${active ? "text-[#315BDB] dark:text-[#6D8FF5]" : ""}`}
              aria-hidden="true"
            />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
