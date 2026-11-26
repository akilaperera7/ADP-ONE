CREATE TABLE `academic_tasks` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`title` text NOT NULL,
	`subject` text NOT NULL,
	`due_date` text NOT NULL,
	`priority` text NOT NULL,
	`completed` integer NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `idx_academic_tasks_owner_due` ON `academic_tasks` (`owner_id`,`due_date`);--> statement-breakpoint
CREATE TABLE `study_events` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`title` text NOT NULL,
	`subject` text NOT NULL,
	`date` text NOT NULL,
	`start_time` text NOT NULL,
	`end_time` text NOT NULL,
	`repeat` text NOT NULL,
	`repeat_until` text NOT NULL,
	`kind` text NOT NULL,
	`notes` text NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `idx_study_events_owner_date` ON `study_events` (`owner_id`,`date`);--> statement-breakpoint
CREATE TABLE `study_sessions` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`date` text NOT NULL,
	`subject` text NOT NULL,
	`topic` text NOT NULL,
	`seconds` integer NOT NULL,
	`started_at` integer NOT NULL,
	`finished_at` integer NOT NULL,
	`source` text NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `idx_study_sessions_owner_date` ON `study_sessions` (`owner_id`,`date`);