CREATE TABLE `cardio_sessions` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`date` text NOT NULL,
	`minutes` real NOT NULL,
	`speed` real,
	`incline` real,
	`distance` real,
	`calories` real,
	PRIMARY KEY(`owner_id`, `id`)
);
