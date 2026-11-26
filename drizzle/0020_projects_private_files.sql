CREATE TABLE `course_uploads` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`subject` text NOT NULL,
	`object_key` text NOT NULL,
	`original_name` text NOT NULL,
	`content_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`sha256` text NOT NULL,
	`state` text NOT NULL,
	`created_at` integer NOT NULL,
	`revision` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `idx_course_uploads` ON `course_uploads` (`owner_id`,`subject`,`state`);--> statement-breakpoint
CREATE TABLE `project_documents` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`value` text NOT NULL,
	`revision` integer NOT NULL,
	`archived` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `idx_project_archive` ON `project_documents` (`owner_id`,`archived`);