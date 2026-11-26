CREATE TABLE `course_documents` (
	`owner_id` text NOT NULL,
	`subject` text NOT NULL,
	`value` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`owner_id`, `subject`)
);
