/**
 * The large parts of the app that can be switched on and off (P28.3). Data, not
 * branches: each entry is an id, a bilingual name and the instance default.
 * `effectiveFeatures` (`app/server/availability.server.ts`) applies the rule in
 * `./rule.ts`; nothing else in the code asks "is this feature X?".
 */
import { INSTANCE_STANDS, type InstanceStand } from "./rule";

export type FeatureId =
  | "portfolio"
  | "courses"
  | "courseDesign"
  | "lessonMethods"
  | "roleAgents"
  | "utilities"
  | "pilotCheckin"
  | "supervisionTracks";

export interface Feature {
  id: FeatureId;
  name: { nl: string; en: string };
  defaultStand: InstanceStand;
  /**
   * Only the instance (and an admin's exception per teacher) switches it; a team has no
   * say, and a stored team choice never counts (BESLUIT-2026-11-05-11).
   */
  instanceOnly?: true;
}

export const FEATURES: readonly Feature[] = [
  {
    id: "portfolio",
    name: { nl: "BDB/BKE-werkplaats", en: "BDB/BKE workplace" },
    defaultStand: "request",
  },
  { id: "courses", name: { nl: "Cursussen", en: "Courses" }, defaultStand: "on" },
  // The course wizard: the AI proposes a course's outcomes from a short description.
  {
    id: "courseDesign",
    name: { nl: "Cursus ontwerpen met AI", en: "Design a course with AI" },
    defaultStand: "on",
  },
  // The AI proposes the methods of a lesson (the design routes). On since its measurement was
  // good (BESLUIT-2026-11-30-5, evals/reports/2026-11-30-v2-lesson-methods.md); v2 knows an
  // online lesson (evals/reports/2026-12-07-v2-online-lesson-methods.md).
  {
    id: "lessonMethods",
    name: { nl: "Werkvormen voorstellen met AI", en: "Propose methods with AI" },
    defaultStand: "on",
  },
  {
    id: "roleAgents",
    name: { nl: "Reviewteam", en: "Review team" },
    defaultStand: "on",
    instanceOnly: true,
  },
  { id: "utilities", name: { nl: "Hulpmiddelen", en: "Utilities" }, defaultStand: "on" },
  // The periodic pilot check-in on the home page; switch it off when the pilot ends.
  { id: "pilotCheckin", name: { nl: "Pilot-check-in", en: "Pilot check-in" }, defaultStand: "on" },
  // P38: on; an admin can switch it off for now, pending the privacy officer's word on the
  // retention term and the DPIA addition (BESLUIT-2026-11-12-15).
  {
    id: "supervisionTracks",
    name: { nl: "Stage- en afstudeertrajecten", en: "Internship and thesis tracks" },
    defaultStand: "on",
  },
  // TypeSafe's Jev is not a part per use: it has one switch of its own (BESLUIT-2026-11-17-1,
  // `app/server/jev.server.ts`).
];

const FEATURE_IDS = FEATURES.map((f) => f.id);
export const isFeatureId = (v: unknown): v is FeatureId =>
  typeof v === "string" && (FEATURE_IDS as string[]).includes(v);

/** Problems with the register (checked at boot, like the tool registry). */
export function validateFeatures(features: readonly Feature[]): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();
  for (const f of features) {
    if (seen.has(f.id)) issues.push(`${f.id}: duplicate id`);
    seen.add(f.id);
    if (!f.name?.nl?.trim() || !f.name?.en?.trim()) issues.push(`${f.id}: name needs nl and en`);
    if (!(INSTANCE_STANDS as readonly string[]).includes(f.defaultStand)) {
      issues.push(`${f.id}: unknown default stand "${f.defaultStand}"`);
    }
  }
  return issues;
}
