import { blob, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Originals of student work a teacher keeps to go on with later from "Mijn werk"
 * (BESLUIT-2026-12-01-2): an uploaded report, or the table of codes and names the
 * anonymiseerpoort made (`kind: "codes"`). Sealed (`studentWorkSeal.server`), per piece of
 * work (`entry_id`, all versions), owner-only and never shared. Gone with the work, with the
 * track it belongs to (deleted, or purged after closing) and with the account. Re-exported
 * by `schemaParts.server.ts`.
 */
export const workDocuments = sqliteTable(
  "work_documents",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    entryId: text("entry_id").notNull(),
    kind: text("kind").notNull(), // "file" | "codes"
    field: text("field").notNull(),
    name: text("name").notNull(),
    mimeType: text("mime_type").notNull(),
    sealed: blob("sealed", { mode: "buffer" }).notNull(),
    trackId: text("track_id"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    index("work_documents_entry_idx").on(t.userId, t.entryId),
    index("work_documents_track_idx").on(t.trackId),
  ],
);
