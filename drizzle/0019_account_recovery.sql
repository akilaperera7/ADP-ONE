CREATE TABLE `recovery_settings` (
	`owner_id` text PRIMARY KEY NOT NULL,
	`automatic` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `recovery_snapshots` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`kind` text NOT NULL,
	`created_at` integer NOT NULL,
	`payload` text NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
