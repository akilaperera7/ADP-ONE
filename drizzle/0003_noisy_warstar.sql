PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_habit_logs` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`date` text NOT NULL,
	`habit_id` text NOT NULL,
	`value` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `id`),
	CONSTRAINT "habit_logs_canonical_id" CHECK("__new_habit_logs"."id" = "__new_habit_logs"."date" || '_' || "__new_habit_logs"."habit_id"),
	CONSTRAINT "habit_logs_valid_habit" CHECK("__new_habit_logs"."habit_id" IN ('pushups','pullups','supplements_am','supplements_pm','healthy_eating','steps','prayer_am','prayer_pm')),
	CONSTRAINT "habit_logs_valid_value" CHECK(typeof("__new_habit_logs"."value") = 'integer' AND "__new_habit_logs"."value" >= 0 AND "__new_habit_logs"."value" <= CASE WHEN "__new_habit_logs"."habit_id" = 'steps' THEN 100000 WHEN "__new_habit_logs"."habit_id" IN ('pushups','pullups') THEN 1000 ELSE 1 END)
);
--> statement-breakpoint
INSERT INTO `__new_habit_logs`("owner_id", "id", "date", "habit_id", "value") SELECT "owner_id", "id", "date", "habit_id", "value" FROM `habit_logs`;--> statement-breakpoint
DROP TABLE `habit_logs`;--> statement-breakpoint
ALTER TABLE `__new_habit_logs` RENAME TO `habit_logs`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `idx_habit_logs_owner_date_habit` ON `habit_logs` (`owner_id`,`date`,`habit_id`);