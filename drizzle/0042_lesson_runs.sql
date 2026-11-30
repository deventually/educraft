CREATE TABLE `lesson_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`course_id` text NOT NULL,
	`lesson_id` text NOT NULL,
	`look_json` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `lesson_runs_lesson_idx` ON `lesson_runs` (`user_id`,`course_id`,`lesson_id`);--> statement-breakpoint
CREATE INDEX `lesson_runs_course_idx` ON `lesson_runs` (`course_id`);