"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Camera, ExternalLink, Search, X } from "lucide-react";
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
      <div className="relative rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-[#0f1624]">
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
          className="h-9.5 w-full rounded-md border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-950 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none dark:border-slate-800 dark:bg-[#090d16] dark:text-slate-50"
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
              className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0f1624]"
            >
              <button
                type="button"
                onClick={() => setSelected(item)}
                className="group relative aspect-16/10 w-full overflow-hidden border-b border-slate-200 bg-slate-100 text-left cursor-pointer dark:border-slate-800 dark:bg-[#090d16]"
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
                    <span className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.domain}
                    </span>
                    <Badge tone={item.status === "PASSED" ? "success" : "danger"}>
                      #{item.stepNumber} · {item.actionType}
                    </Badge>
                  </div>
                  <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800">
                  <span className="font-mono text-slate-500">
                    {formatUtcTimestamp(item.runCreatedAt)}
                  </span>
                  <Link
                    href={`/runs/${item.runId}`}
                    className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline dark:text-blue-400"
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
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Screenshot preview: ${selected.description}`}
          onClick={() => setSelected(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-slate-700 bg-white shadow-2xl dark:bg-[#0f1624]"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-950 dark:text-slate-50">
                  Step #{selected.stepNumber}: {selected.description}
                </p>
                <p className="font-mono text-[11px] text-slate-500">
                  {selected.targetUrl} · {formatUtcTimestamp(selected.runCreatedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close preview"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-auto bg-slate-100 p-4 dark:bg-[#090d16]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/artifacts/${selected.screenshotPath}`}
                alt={`Full screenshot for step ${selected.stepNumber}`}
                className="mx-auto max-h-[72vh] w-auto rounded border border-slate-200 object-contain dark:border-slate-800"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
