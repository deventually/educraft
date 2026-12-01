import {
  type ReactNode,
  createContext,
  createElement,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { z } from "zod";
import { readEntry, writeEntry } from "~/lib/history/entryMemory";

/** A kept original of student work, to fetch back (`/api/work-documents/:id`). */
export type SeedDocument = { id: string; field: string; name: string; type: string };

type Seed = {
  memoryKey: string;
  data: unknown;
  entryId?: string | null;
  documents?: SeedDocument[];
};
const SeedContext = createContext<Seed | null>(null);

/**
 * What a new entry starts with, when it has kept nothing yet: a piece of work taken up again
 * from "Mijn werk". Only for the entry `memoryKey`; what the entry kept itself still wins.
 * `entryId` is the piece of work it continues: what the workspace makes next is its next version.
 */
export function EntrySeed({
  memoryKey,
  data,
  entryId,
  documents,
  children,
}: Seed & { children: ReactNode }) {
  return createElement(
    SeedContext.Provider,
    { value: { memoryKey, data, entryId, documents } },
    children,
  );
}

/** The kept originals of the work this workspace continues (student work), if any. */
export function useSeededDocuments(): SeedDocument[] {
  return useContext(SeedContext)?.documents ?? [];
}

/** The piece of work this workspace continues (for `/api/stream`), or undefined for new work. */
export function useContinuedEntry(): string | undefined {
  return useContext(SeedContext)?.entryId ?? undefined;
}

/**
 * Keeps a view's state for one browser history entry (`key`), so Back and Forward bring the
 * input and the result back (`entryMemory`). On mount the saved state, when it passes
 * `schema`, goes to `restore`; after that every change of `snapshot` is saved. Without a
 * key it does nothing. Restoring happens after mount, so the server render and hydration
 * agree.
 */
export function useEntryMemory<T>(
  key: string | undefined,
  schema: z.ZodType<T>,
  snapshot: T,
  restore: (saved: T) => void,
): void {
  const [ready, setReady] = useState(false);
  // The latest schema and restore, read once per entry: the caller need not keep them stable.
  const seed = useContext(SeedContext);
  const latest = useRef({ schema, restore, seed });
  latest.current = { schema, restore, seed };

  useEffect(() => {
    if (!key) return;
    const { seed } = latest.current;
    const kept = readEntry(key) ?? (seed?.memoryKey === key ? seed.data : null);
    const saved = latest.current.schema.safeParse(kept);
    if (saved.success) latest.current.restore(saved.data);
    setReady(true);
  }, [key]);

  const json = key && ready ? JSON.stringify(snapshot) : null;
  useEffect(() => {
    if (key && json !== null) writeEntry(key, json);
  }, [key, json]);
}
