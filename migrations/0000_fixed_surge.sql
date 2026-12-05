CREATE TABLE `checklist` (
	`version` text NOT NULL,
	`key` text NOT NULL,
	`it` integer DEFAULT 0 NOT NULL,
	`qa` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`version`, `key`),
	FOREIGN KEY (`version`) REFERENCES `versions`(`version`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`key`) REFERENCES `plans`(`key`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `plans` (
	`key` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` integer PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`version` text,
	`key` text,
	`done` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`version`) REFERENCES `versions`(`version`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`version`,`key`) REFERENCES `checklist`(`version`,`key`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `versions` (
	`version` text PRIMARY KEY NOT NULL
);
