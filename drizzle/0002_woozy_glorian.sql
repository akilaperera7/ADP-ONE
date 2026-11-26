CREATE TABLE `habit_logs` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`date` text NOT NULL,
	`habit_id` text NOT NULL,
	`value` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `id`),
	CONSTRAINT "habit_logs_canonical_id" CHECK("habit_logs"."id" = "habit_logs"."date" || '_' || "habit_logs"."habit_id"),
	CONSTRAINT "habit_logs_valid_habit" CHECK("habit_logs"."habit_id" IN ('pushups','pullups','supplements_am','supplements_pm','healthy_eating','steps')),
	CONSTRAINT "habit_logs_valid_value" CHECK(typeof("habit_logs"."value") = 'integer' AND "habit_logs"."value" >= 0 AND "habit_logs"."value" <= CASE WHEN "habit_logs"."habit_id" = 'steps' THEN 100000 WHEN "habit_logs"."habit_id" IN ('pushups','pullups') THEN 1000 ELSE 1 END)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_habit_logs_owner_date_habit` ON `habit_logs` (`owner_id`,`date`,`habit_id`);--> statement-breakpoint
CREATE TABLE `todos` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`text` text NOT NULL,
	`completed` integer NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `id`),
	CONSTRAINT "todos_valid_text" CHECK(length(trim("todos"."text")) BETWEEN 1 AND 500),
	CONSTRAINT "todos_valid_completed" CHECK("todos"."completed" IN (0,1)),
	CONSTRAINT "todos_valid_created_at" CHECK(typeof("todos"."created_at") = 'integer' AND "todos"."created_at" BETWEEN 0 AND 8640000000000000)
);
--> statement-breakpoint
CREATE INDEX `idx_todos_owner_created_at` ON `todos` (`owner_id`,`created_at`);