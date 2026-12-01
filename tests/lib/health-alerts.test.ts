import { describe, expect, it } from "vitest";
import { healthAlerts, type AdminHealth } from "~/lib/health";
import type { GateHealth } from "~/lib/privacy/gateHealth";

// Beheer, one line under the sidebar (stuk 11): "Alles werkt", or what needs attention. The
// line is in words, never a coloured dot alone, so it reads the same without colour.

const ok: AdminHealth = {
  backup: { state: "ok", at: "2026-12-01T02:00:00.000Z", ageHours: 3 },
  databaseBytes: 1,
  freeDiskBytes: 1,
  version: "1.2.3",
};
const gate = (spike: boolean): GateHealth =>
  ({
    calls: 4,
    stopped: 0,
    kinds: [{ kind: "name", recent: 9, previous: 1, spike }],
  }) as unknown as GateHealth;

describe("healthAlerts", () => {
  it("is empty when the backup is fresh and the gate is calm", () => {
    expect(healthAlerts(ok, gate(false))).toEqual([]);
  });

  it("names a stale or missing backup", () => {
    expect(
      healthAlerts({ ...ok, backup: { state: "stale", at: ok.version, ageHours: 40 } }),
    ).toEqual(["backup"]);
    expect(healthAlerts({ ...ok, backup: { state: "none" } })).toEqual(["backup"]);
  });

  it("does not warn when the built-in backup is switched off on purpose", () => {
    expect(healthAlerts({ ...ok, backup: { state: "off" } })).toEqual([]);
  });

  it("names a sudden jump at the anonymiseerpoort", () => {
    expect(healthAlerts(ok, gate(true))).toEqual(["gate"]);
  });
});
