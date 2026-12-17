"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Camera, ExternalLink, Search, X } from "lucide-react";
import { EASE_PREMIUM } from "@/components/layout/motion-primitives";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatUtcTimestamp } from "@/lib/date-format";
import type { WorkspaceEvidenceItem } from "@/lib/workspace-data";

export function EvidenceGalleryClient({ items }: { items: WorkspaceEvidenceItem[] }) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<WorkspaceEvidenceItem | null>(null);

  useEffect(() => {
    if (!selected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.domain.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.actionType.toLowerCase().includes(q)
    );
  }, [items, search]);

  return (
    <div className="space-y-5">
      <div className="relative rounded-lg border border-[#DFE6F2] bg-white p-3.5 dark:border-[#1E2D4D] dark:bg-[#10192E]">
        <Search
          className="pointer-events-none absolute top-6 left-6 h-4 w-4 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search screenshots by domain, step description, or action…"
          aria-label="Search evidence screenshots"
          className="h-9.5 w-full rounded-md border border-[#DFE6F2] bg-white pr-3 pl-9 text-sm text-[#101828] placeholder:text-slate-400 focus:border-blue-700 focus:outline-none dark:border-[#1E2D4D] dark:bg-[#090F1D] dark:text-slate-50"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Camera className="h-5 w-5" aria-hidden="true" />}
          title="No screenshot evidence found"
          description="Private Vercel Blob screenshots captured during Playwright executions will appear here."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex flex-col overflow-hidden rounded-lg border border-[#DFE6F2] bg-white dark:border-[#1E2D4D] dark:bg-[#10192E]"
            >
              <button
                type="button"
                onClick={() => setSelected(item)}
                className="group relative aspect-16/10 w-full overflow-hidden border-b border-[#DFE6F2] bg-slate-100 text-left cursor-pointer dark:border-[#1E2D4D] dark:bg-[#090F1D]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/artifacts/${item.screenshotPath}`}
                  alt={`Step ${item.stepNumber} screenshot for ${item.domain}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                />
              </button>

              <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[#172033] dark:text-slate-100">
                      {item.domain}
                    </span>
                    <Badge tone={item.status === "PASSED" ? "success" : "danger"}>
                      #{item.stepNumber} · {item.actionType}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 text-xs text-[#475467] dark:text-[#98A2B3]">
                    {item.description}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] dark:border-[#1E2D4D]">
                  <span className="font-mono text-[#526078]">
                    {formatUtcTimestamp(item.runCreatedAt)}
                  </span>
                  <Link
                    href={`/runs/${item.runId}`}
                    className="inline-flex items-center gap-1 font-medium text-[#315BDB] hover:underline dark:text-[#6D8FF5]"
                  >
                    Audit
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            role="dialog"
            aria-modal="true"
            aria-label={`Screenshot preview: ${selected.description}`}
            onClick={() => setSelected(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#101828]/75 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ duration: 0.2, ease: EASE_PREMIUM }}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#1E2D4D] bg-white shadow-2xl dark:bg-[#10192E]"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#DFE6F2] px-4 py-3 dark:border-[#1E2D4D]">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#101828] dark:text-white">
                    Step #{selected.stepNumber}: {selected.description}
                  </p>
                  <p className="font-mono text-[11px] text-[#526078] dark:text-[#98A2B3]">
                    {selected.targetUrl} · {formatUtcTimestamp(selected.runCreatedAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close preview"
                  className="rounded-md p-1.5 text-[#526078] hover:bg-[#EEF2F8] dark:hover:bg-[#162447] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="overflow-auto bg-[#F4F7FC] p-4 dark:bg-[#090F1D]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/artifacts/${selected.screenshotPath}`}
                  alt={`Full screenshot for step ${selected.stepNumber}`}
                  className="mx-auto max-h-[72vh] w-auto rounded border border-[#DFE6F2] object-contain dark:border-[#1E2D4D]"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
