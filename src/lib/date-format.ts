const UTC_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

/**
 * Deterministic UTC timestamp formatter that produces identical output
 * during SSR and client hydration across all locales and timezones.
 */
export function formatUtcTimestamp(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return `${UTC_DATE_TIME_FORMATTER.format(date)} UTC`;
}
