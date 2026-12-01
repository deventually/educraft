/**
 * The admin's health overview (P1): how old the newest backup is, how big the database is, how
 * much disk is left and which version runs. Computed on the server (`health.server.ts`), shown by `HealthPanel`.
 */

/** A backup older than this gets a warning on the admin page. */
export const BACKUP_STALE_HOURS = 36;

export type BackupHealth =
  | { state: "off" }
  | { state: "none" }
  | { state: "ok" | "stale"; at: string; ageHours: number };

export interface AdminHealth {
  backup: BackupHealth;
  /** The database file plus its write-ahead log; `null` when unknown (in memory). */
  databaseBytes: number | null;
  /** Free space for the database's folder; `null` when unknown. */
  freeDiskBytes: number | null;
  /** The running version (`package.json`), e.g. `1.2.0`. */
  version: string;
}

/** What needs the admin's attention: a stale or missing backup, a sudden jump at the gate. */
export type HealthAlert = "backup" | "gate";

/**
 * The alerts behind the status line under the Beheer menu (stuk 11). A backup that is switched
 * off on purpose is no alert; the overview says so in words.
 */
export function healthAlerts(
  health: AdminHealth,
  gate?: { kinds: readonly { spike: boolean }[] },
): HealthAlert[] {
  const alerts: HealthAlert[] = [];
  if (health.backup.state === "stale" || health.backup.state === "none") alerts.push("backup");
  if (gate?.kinds.some((k) => k.spike)) alerts.push("gate");
  return alerts;
}
