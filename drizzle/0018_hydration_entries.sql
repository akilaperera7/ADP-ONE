CREATE TABLE `hydration_entries` (
 `owner_id` text NOT NULL,
 `id` text NOT NULL,
 `date` text NOT NULL,
 `amount_ml` integer,
 `deleted` integer NOT NULL DEFAULT 0,
 PRIMARY KEY (`owner_id`,`id`),
 CONSTRAINT `hydration_valid_event` CHECK (typeof(`deleted`) = 'integer' AND `deleted` IN (0,1) AND ((`amount_ml` IS NULL AND `deleted` = 1) OR (typeof(`amount_ml`) = 'integer' AND `amount_ml` BETWEEN 1 AND 5000)))
);
--> statement-breakpoint
CREATE INDEX `idx_hydration_owner_day` ON `hydration_entries` (`owner_id`,`date`,`deleted`);
