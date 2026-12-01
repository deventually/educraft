CREATE TABLE `work_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`entry_id` text NOT NULL,
	`kind` text NOT NULL,
	`field` text NOT NULL,
	`name` text NOT NULL,
	`mime_type` text NOT NULL,
	`sealed` blob NOT NULL,
	`track_id` text,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `work_documents_entry_idx` ON `work_documents` (`user_id`,`entry_id`);--> statement-breakpoint
CREATE INDEX `work_documents_track_idx` ON `work_documents` (`track_id`);