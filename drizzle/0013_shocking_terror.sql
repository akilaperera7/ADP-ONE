CREATE TABLE `finance_documents` (
	`owner_id` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `reminder_receipts` ADD `snoozed_until` integer;