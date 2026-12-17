import { SkeletonBlock } from "@/components/layout/motion-primitives";

export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading workspace content">
      <div className="space-y-2 border-b border-[#E3E8F0] pb-5 dark:border-[#1E2B4A]">
        <SkeletonBlock className="h-3.5 w-24" />
        <SkeletonBlock className="h-7 w-56" />
        <SkeletonBlock className="h-4 w-96 max-w-full" />
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <SkeletonBlock className="h-24" />
        <SkeletonBlock className="h-24" />
        <SkeletonBlock className="h-24" />
        <SkeletonBlock className="h-24" />
      </div>

      <SkeletonBlock className="h-64 w-full" />
    </div>
  );
}
