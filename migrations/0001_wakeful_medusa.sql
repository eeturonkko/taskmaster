CREATE TABLE `project_checks` (
	`project_id` integer NOT NULL,
	`version` text NOT NULL,
	`key` text NOT NULL,
	`it` integer DEFAULT 0 NOT NULL,
	`qa` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`project_id`, `version`, `key`),
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`project_id`,`version`) REFERENCES `project_versions`(`project_id`,`version`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`project_id`,`key`) REFERENCES `project_plans`(`project_id`,`key`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `project_plans` (
	`project_id` integer NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	PRIMARY KEY(`project_id`, `key`),
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `project_tasks` (
	`id` integer PRIMARY KEY NOT NULL,
	`project_id` integer NOT NULL,
	`title` text NOT NULL,
	`version` text,
	`key` text,
	`done` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`project_id`,`version`) REFERENCES `project_versions`(`project_id`,`version`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`project_id`,`version`,`key`) REFERENCES `project_checks`(`project_id`,`version`,`key`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `project_versions` (
	`project_id` integer NOT NULL,
	`version` text NOT NULL,
	PRIMARY KEY(`project_id`, `version`),
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `projects_name_unique` ON `projects` (`name`);