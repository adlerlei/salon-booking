CREATE TABLE IF NOT EXISTS `transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text DEFAULT 'default' NOT NULL,
	`appointment_id` text,
	`customer_name` text DEFAULT '現場客' NOT NULL,
	`customer_phone` text,
	`stylist_id` text,
	`stylist_name` text DEFAULT '未指定' NOT NULL,
	`payment_method` text DEFAULT 'cash' NOT NULL,
	`subtotal` integer DEFAULT 0 NOT NULL,
	`adjustment` integer DEFAULT 0 NOT NULL,
	`total_amount` integer DEFAULT 0 NOT NULL,
	`note` text,
	`status` text DEFAULT 'completed' NOT NULL,
	`void_reason` text,
	`paid_date` text NOT NULL,
	`paid_at` text NOT NULL,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`voided_at` integer
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_transactions_shop_paid_date` ON `transactions` (`shop_id`, `paid_date`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_transactions_appointment_id` ON `transactions` (`appointment_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `transaction_items` (
	`id` text PRIMARY KEY NOT NULL,
	`transaction_id` text NOT NULL,
	`shop_id` text DEFAULT 'default' NOT NULL,
	`catalog_item_id` text,
	`item_type` text DEFAULT 'service' NOT NULL,
	`category` text DEFAULT 'cut' NOT NULL,
	`item_name` text NOT NULL,
	`quantity` integer DEFAULT 1 NOT NULL,
	`unit_price` integer DEFAULT 0 NOT NULL,
	`line_total` integer DEFAULT 0 NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_transaction_items_tx_id` ON `transaction_items` (`transaction_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_transaction_items_shop_id` ON `transaction_items` (`shop_id`);
