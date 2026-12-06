/**
 * Where a copy comes from (Ontwerpen per vorm, deel 7). A copied lesson or test card remembers
 * its origin (`copiedFrom`): the design, the card and the day. A copy is its own version from
 * then on; nothing is linked live. The origin only shows where it came from ("Kopie van"), and
 * the original shows where it went ("Gekopieerd naar"). Pure, no server.
 */
import type { CopyOrigin, CourseData } from "./types";

/** The origin of a copy of `cardId` (or of the whole design) from `design`, dated `now`. */
export function originOf(
  design: { id: string; name: string },
  cardId?: string,
  now = new Date(),
): CopyOrigin {
  return {
    designId: design.id,
    ...(cardId !== undefined && { cardId }),
    name: design.name,
    at: now.toISOString().slice(0, 10),
  };
}

/**
 * Per card of the design `sourceId`: the other designs (of those given) that hold a copy of it,
 * each once, in the order given.
 */
export function copiesByCard(
  sourceId: string,
  designs: { id: string; name: string; data: CourseData }[],
): Record<string, { id: string; name: string }[]> {
  const out: Record<string, { id: string; name: string }[]> = {};
  for (const d of designs) {
    if (d.id === sourceId) continue;
    for (const card of [...d.data.activities, ...d.data.assessments]) {
      const from = card.copiedFrom;
      if (from?.designId !== sourceId || !from.cardId) continue;
      const list = out[from.cardId] ?? [];
      if (!list.some((x) => x.id === d.id)) list.push({ id: d.id, name: d.name });
      out[from.cardId] = list;
    }
  }
  return out;
}

/** What a page tells its cards: per card where its copies are, and the designs one can open. */
export interface CardOriginData {
  copies: Record<string, { id: string; name: string }[]>;
  open: string[];
}
