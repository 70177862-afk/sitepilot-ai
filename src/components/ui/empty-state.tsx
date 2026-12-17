import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#CBD5E1] bg-white px-6 py-14 text-center dark:border-[#1E2B4A] dark:bg-[#111C35]">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-[#E3E8F0] bg-[#F5F7FB] text-[#315BDB] dark:border-[#1E2B4A] dark:bg-[#0B1120] dark:text-[#6D8FF5]">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[#101828] dark:text-white">{title}</h3>
      <p className="mt-1 max-w-md text-sm leading-relaxed text-[#667085] dark:text-[#98A2B3]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
