import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * The title a teacher gives a piece of work in "Mijn werk", for every version of it (the
 * entry, `generations.entry_id`). Without one, the page chooses a title from the input.
 * Owned by the teacher, never shared; gone with the account. Re-exported by
 * `schemaParts.server.ts`.
 */
export const workTitles = sqliteTable(
  "work_titles",
  {
    userId: text("user_id").notNull(),
    entryId: text("entry_id").notNull(),
    title: text("title").notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.entryId] })],
);
