/**
 * The catalogue of teaching methods (BESLUIT-2026-11-30-6): fifty methods in five groups, a fixed
 * list. A lesson names a method only by its id, so a proposal can never hold a method that is not
 * here. Which learning strategy a method uses is a first mapping made for LimeOnIt
 * (BESLUIT-2026-11-30-3): it is not a source and is never shown as one.
 */
import type { Locale } from "~/lib/i18n";
import { APPLY } from "./groups/apply";
import { COLLABORATE } from "./groups/collaborate";
import { DISCUSS } from "./groups/discuss";
import { EXPLAIN } from "./groups/explain";
import { ORGANISE } from "./groups/organise";
import type { StrategyId } from "./strategies";

type Text = Record<Locale, string>;

/** A method as its group file writes it; the group comes from the file it is in. */
export interface MethodEntry {
  /** A stable English slug, never shown. */
  id: string;
  name: Text;
  /** What students or the teacher do, in one sentence. */
  description: Text;
  strategies: StrategyId[];
}

export const METHOD_GROUPS = [
  {
    id: "explain",
    name: { nl: "Uitleggen, voordoen en oefenen", en: "Explaining, modelling and practising" },
    methods: EXPLAIN,
  },
  {
    id: "collaborate",
    name: {
      nl: "Samenwerken en kennis uitwisselen",
      en: "Working together and exchanging knowledge",
    },
    methods: COLLABORATE,
  },
  {
    id: "discuss",
    name: {
      nl: "Discussiëren, argumenteren en presenteren",
      en: "Discussing, arguing and presenting",
    },
    methods: DISCUSS,
  },
  {
    id: "apply",
    name: {
      nl: "Toepassen, onderzoeken en ontwerpen",
      en: "Applying, investigating and designing",
    },
    methods: APPLY,
  },
  {
    id: "organise",
    name: {
      nl: "Ordenen, onthouden, controleren en reflecteren",
      en: "Organising, remembering, checking and reflecting",
    },
    methods: ORGANISE,
  },
] as const satisfies { id: string; name: Text; methods: MethodEntry[] }[];

export type MethodGroupId = (typeof METHOD_GROUPS)[number]["id"];
export type Method = MethodEntry & { group: MethodGroupId };

export const METHODS: Method[] = METHOD_GROUPS.flatMap((g) =>
  g.methods.map((m) => ({ ...m, group: g.id })),
);

const BY_ID = new Map(METHODS.map((m) => [m.id, m]));

export const getMethod = (id: string): Method | undefined => BY_ID.get(id);
