import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * A lesson as it was given in lesson mode (step L3): the minutes per phase, the teacher's notes
 * and their readings of the class, kept after "Rond de les af". Owned by the teacher who gave
 * it; removed with the course and with the account. Only the notes the teacher ticks
 * (`shared_json`, indices into the look's notes) are read by the course's other editors
 * (BESLUIT-2026-12-09-1). Re-exported by `schemaParts.server.ts`.
 */
export const lessonRuns = sqliteTable(
  "lesson_runs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    courseId: text("course_id").notNull(),
    lessonId: text("lesson_id").notNull(),
    lookJson: text("look_json").notNull(), // LessonLookSchema
    sharedJson: text("shared_json").notNull().default("[]"), // note indices, sorted
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    index("lesson_runs_lesson_idx").on(t.userId, t.courseId, t.lessonId),
    index("lesson_runs_course_idx").on(t.courseId),
  ],
);
