CREATE TABLE IF NOT EXISTS `customers` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text DEFAULT 'default' NOT NULL,
	`line_user_id` text,
	`phone` text,
	`name` text NOT NULL,
	`preferences` text,
	`visit_count` integer DEFAULT 0 NOT NULL,
	`total_spent` integer DEFAULT 0 NOT NULL,
	`last_visit_date` text,
	`last_service_summary` text,
	`last_note` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_customers_shop_id` ON `customers` (`shop_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_customers_shop_line` ON `customers` (`shop_id`, `line_user_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_customers_shop_phone` ON `customers` (`shop_id`, `phone`);--> statement-breakpoint
ALTER TABLE `transactions` ADD `customer_id` text;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_transactions_customer_id` ON `transactions` (`customer_id`);
