import { AlertTriangle } from "lucide-react";
import type { AdminHealth } from "~/lib/health";
import type { GateHealth } from "~/lib/privacy/gateHealth";
import { GateCounts } from "./GateCounts";
import type { Locale } from "~/lib/i18n";
import { fmt } from "~/lib/i18n/format";
import { useLocale, useT } from "~/lib/i18n/useT";

const MB = 1024 ** 2;
const GB = 1024 ** 3;

/** `12,3 MB` / `2,5 GB`: megabytes below a gigabyte, gigabytes above, in the reader's locale. */
export function formatBytes(bytes: number, locale: Locale): string {
  const [value, unit] = bytes >= GB ? [bytes / GB, "GB"] : [bytes / MB, "MB"];
  const n = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
  return `${n} ${unit}`;
}

/**
 * The admin's health overview (P1): the age of the newest backup, the database size, the free
 * disk space and the running version, with a warning when the backup is older than 36 hours or
 * missing. Rendered once per page load, so the warning is plain text, not a live region. Below it
 * the anonymiseerpoort's counters (PR 5). On the Beheer overview only (stuk 11); every other page
 * has the status line under the menu.
 */
export function HealthPanel({ health, gate }: { health: AdminHealth; gate?: GateHealth }) {
  const t = useT();
  const locale = useLocale();
  const h = t.admin.health;
  const { backup } = health;

  const backupText =
    backup.state === "off"
      ? h.backupOff
      : backup.state === "none"
        ? h.backupNone
        : backup.ageHours < 1
          ? h.justNow
          : backup.ageHours < 48
            ? fmt(h.hoursAgo, { n: backup.ageHours })
            : fmt(h.daysAgo, { n: Math.floor(backup.ageHours / 24) });
  const warn = backup.state === "stale" || backup.state === "none";
  const bytes = (n: number | null) => (n === null ? h.unknown : formatBytes(n, locale));

  const items = [
    {
      label: h.backup,
      value: "at" in backup ? <time dateTime={backup.at}>{backupText}</time> : backupText,
    },
    { label: h.database, value: bytes(health.databaseBytes) },
    { label: h.freeDisk, value: bytes(health.freeDiskBytes) },
    { label: h.version, value: health.version },
  ];

  return (
    <section
      aria-labelledby="admin-health-heading"
      className="overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm"
    >
      <h2
        id="admin-health-heading"
        className="px-4 pb-3 pt-5 font-display text-lg font-semibold tracking-tight text-slate-900 sm:px-[22px]"
      >
        {h.heading}
      </h2>
      <dl className="text-sm">
        {items.map(({ label, value }) => (
          <div
            key={label}
            className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 border-t border-slate-200 px-4 py-3 sm:px-[22px]"
          >
            <dt className="font-medium text-slate-900">{label}</dt>
            <dd className="tabular-nums text-slate-600">{value}</dd>
          </div>
        ))}
      </dl>
      {warn && (
        <p className="mx-4 mb-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 sm:mx-[22px]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {h.staleWarning}
        </p>
      )}
      {gate && <GateCounts gate={gate} />}
    </section>
  );
}
