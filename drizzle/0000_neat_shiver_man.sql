CREATE TABLE `exercises` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`muscle` text NOT NULL,
	`equipment` text NOT NULL,
	`notes` text NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `foods` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`brand` text NOT NULL,
	`unit` text NOT NULL,
	`serving_size` real NOT NULL,
	`source` text NOT NULL,
	`confidence` text NOT NULL,
	`calories` real NOT NULL,
	`protein` real NOT NULL,
	`carbs` real NOT NULL,
	`fat` real NOT NULL,
	`fiber` real NOT NULL,
	`sugar` real,
	`sodium` real,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `meal_entries` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`date` text NOT NULL,
	`meal` text NOT NULL,
	`food_id` text,
	`recipe_id` text,
	`name` text NOT NULL,
	`brand` text NOT NULL,
	`quantity` real NOT NULL,
	`unit` text NOT NULL,
	`source` text NOT NULL,
	`confidence` text NOT NULL,
	`calories` real NOT NULL,
	`protein` real NOT NULL,
	`carbs` real NOT NULL,
	`fat` real NOT NULL,
	`fiber` real NOT NULL,
	`sugar` real,
	`sodium` real,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `idx_meals_owner_date` ON `meal_entries` (`owner_id`,`date`);--> statement-breakpoint
CREATE TABLE `measurements` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`date` text NOT NULL,
	`weight` real,
	`body_fat` real,
	`waist` real,
	`chest` real,
	`arms` real,
	`thighs` real,
	`hips` real,
	`notes` text NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_measurements_owner_date` ON `measurements` (`owner_id`,`date`);--> statement-breakpoint
CREATE TABLE `nutrition_targets` (
	`owner_id` text PRIMARY KEY NOT NULL,
	`calories` real NOT NULL,
	`protein` real NOT NULL,
	`carbs` real NOT NULL,
	`fat` real NOT NULL,
	`fiber` real NOT NULL,
	`weight` real,
	`weekly_workouts` integer NOT NULL,
	`timezone` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `profiles` (
	`owner_id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `recipe_ingredients` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`recipe_id` text NOT NULL,
	`food_id` text NOT NULL,
	`quantity` real NOT NULL,
	`position` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `id`),
	FOREIGN KEY (`owner_id`,`recipe_id`) REFERENCES `recipes`(`owner_id`,`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_id`,`food_id`) REFERENCES `foods`(`owner_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `recipes` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`portions` real NOT NULL,
	`notes` text NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `routine_days` (
	`owner_id` text NOT NULL,
	`routine_id` text NOT NULL,
	`day` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `routine_id`, `day`),
	FOREIGN KEY (`owner_id`,`routine_id`) REFERENCES `routines`(`owner_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `routine_exercises` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`routine_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`position` integer NOT NULL,
	`sets` integer NOT NULL,
	`reps` integer NOT NULL,
	`weight` real NOT NULL,
	`rest` integer NOT NULL,
	`notes` text NOT NULL,
	`rpe` real,
	`rir` real,
	PRIMARY KEY(`owner_id`, `id`),
	FOREIGN KEY (`owner_id`,`routine_id`) REFERENCES `routines`(`owner_id`,`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_id`,`exercise_id`) REFERENCES `exercises`(`owner_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `routines` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`description` text NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `workout_exercises` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`workout_id` text NOT NULL,
	`exercise_id` text NOT NULL,
	`position` integer NOT NULL,
	`rest` integer NOT NULL,
	`notes` text NOT NULL,
	PRIMARY KEY(`owner_id`, `id`),
	FOREIGN KEY (`owner_id`,`workout_id`) REFERENCES `workouts`(`owner_id`,`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`owner_id`,`exercise_id`) REFERENCES `exercises`(`owner_id`,`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `workout_sets` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`workout_exercise_id` text NOT NULL,
	`position` integer NOT NULL,
	`weight` real NOT NULL,
	`reps` integer NOT NULL,
	`rpe` real,
	`rir` real,
	`completed` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `id`),
	FOREIGN KEY (`owner_id`,`workout_exercise_id`) REFERENCES `workout_exercises`(`owner_id`,`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `workouts` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`template_id` text,
	`name` text NOT NULL,
	`date` text NOT NULL,
	`started_at` integer NOT NULL,
	`finished_at` integer,
	`status` text NOT NULL,
	`revision` integer NOT NULL,
	`update_token` text NOT NULL,
	PRIMARY KEY(`owner_id`, `id`)
);
--> statement-breakpoint
CREATE INDEX `idx_workouts_owner_date` ON `workouts` (`owner_id`,`date`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_workouts_active_owner` ON `workouts` (`owner_id`) WHERE status = 'active';