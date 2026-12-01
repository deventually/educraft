CREATE TABLE `work_titles` (
	`user_id` text NOT NULL,
	`entry_id` text NOT NULL,
	`title` text NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `entry_id`)
);
