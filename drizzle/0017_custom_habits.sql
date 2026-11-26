CREATE TABLE `custom_habit_logs` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`date` text NOT NULL,
	`habit_id` text NOT NULL,
	`value` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_custom_habit_day` ON `custom_habit_logs` (`owner_id`,`date`,`habit_id`);--> statement-breakpoint
CREATE TABLE `custom_habits` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`label` text NOT NULL,
	`period` text NOT NULL,
	`target` integer NOT NULL,
	`unit` text NOT NULL,
	`start_date` text NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
