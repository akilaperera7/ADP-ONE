ALTER TABLE `foods` ADD `micronutrients` text;--> statement-breakpoint
ALTER TABLE `meal_entries` ADD `micronutrients` text;--> statement-breakpoint
ALTER TABLE `nutrition_targets` ADD `quote` text DEFAULT 'Small steps, repeated daily, become lasting progress.' NOT NULL;--> statement-breakpoint
ALTER TABLE `routines` ADD `cardio_minutes` integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `workouts` ADD `cardio_minutes` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `workouts` ADD `cardio_completed` integer DEFAULT false NOT NULL;