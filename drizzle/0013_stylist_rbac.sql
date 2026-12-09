ALTER TABLE `admin_accounts` ADD COLUMN `stylist_id` text;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_admin_accounts_stylist` ON `admin_accounts` (`shop_id`, `stylist_id`);
