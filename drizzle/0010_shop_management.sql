CREATE TABLE IF NOT EXISTS `shop_settings` (
	`shop_id` text PRIMARY KEY DEFAULT 'default' NOT NULL,
	`name` text DEFAULT 'JO造型髮藝' NOT NULL,
	`address` text DEFAULT '新北市泰山區福興二街72號' NOT NULL,
	`open_time` text DEFAULT '11:00' NOT NULL,
	`close_time` text DEFAULT '21:00' NOT NULL,
	`enable_line_pay` integer DEFAULT false NOT NULL,
	`enable_transfer` integer DEFAULT false NOT NULL,
	`updated_at` integer NOT NULL
);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `stylists` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text DEFAULT 'default' NOT NULL,
	`name` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `stylists_shop_id_idx` ON `stylists` (`shop_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `catalog_items` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text DEFAULT 'default' NOT NULL,
	`item_type` text DEFAULT 'service' NOT NULL,
	`category` text DEFAULT 'cut' NOT NULL,
	`name` text NOT NULL,
	`duration_minutes` integer DEFAULT 30 NOT NULL,
	`default_price` integer DEFAULT 0 NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `catalog_items_shop_id_idx` ON `catalog_items` (`shop_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `admin_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text DEFAULT 'default' NOT NULL,
	`username` text NOT NULL,
	`display_name` text NOT NULL,
	`password_hash` text NOT NULL,
	`role` text DEFAULT 'owner' NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `admin_accounts_username_unique` ON `admin_accounts` (`username`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `admin_accounts_shop_id_idx` ON `admin_accounts` (`shop_id`);--> statement-breakpoint
ALTER TABLE `appointments` ADD `stylist_id` text;--> statement-breakpoint
ALTER TABLE `appointments` ADD `note` text;
