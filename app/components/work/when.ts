import type { Period } from "~/lib/work/library";

const intl = (locale: string) => (locale === "en" ? "en-GB" : "nl-NL");

/** On a row: the time for today, the weekday and date this and last week, else the date. */
export function shortWhen(
  createdAt: Date | string,
  { period, sameYear }: { period: Period; sameYear: boolean },
  locale: string,
  timeZone: string,
): string {
  const d = new Date(createdAt);
  if (period === "today")
    return d.toLocaleTimeString(intl(locale), { timeZone, hour: "2-digit", minute: "2-digit" });
  return d.toLocaleDateString(intl(locale), {
    timeZone,
    ...(period === "earlier" ? {} : { weekday: "short" }),
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

/** In the preview: the full date and time. */
export function longWhen(createdAt: Date | string, locale: string, timeZone: string): string {
  return new Date(createdAt).toLocaleString(intl(locale), {
    timeZone,
    dateStyle: "long",
    timeStyle: "short",
  });
}

/** For a version of a piece of work: the day and the time, short. */
export function versionWhen(createdAt: Date | string, locale: string, timeZone: string): string {
  return new Date(createdAt).toLocaleString(intl(locale), {
    timeZone,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
