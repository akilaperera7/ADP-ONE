ALTER TABLE `study_events` ADD `end_date` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `study_events` ADD `location` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `study_events` ADD `reminder_minutes` integer;