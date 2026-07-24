-- Optional: import via cPanel phpMyAdmin if you prefer SQL over `prisma db push`
-- Charset: utf8mb4

CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(191) NOT NULL,
  `session_id` VARCHAR(64) NOT NULL,
  `country` VARCHAR(8) NULL,
  `language` VARCHAR(8) NOT NULL DEFAULT 'en',
  `interests` TEXT NULL,
  `ip_hash` VARCHAR(64) NULL,
  `is_banned` BOOLEAN NOT NULL DEFAULT false,
  `ban_reason` VARCHAR(255) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL,
  UNIQUE INDEX `users_session_id_key`(`session_id`),
  INDEX `users_ip_hash_idx`(`ip_hash`),
  INDEX `users_created_at_idx`(`created_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chats` (
  `id` VARCHAR(191) NOT NULL,
  `user_1` VARCHAR(191) NOT NULL,
  `user_2` VARCHAR(191) NOT NULL,
  `interests` VARCHAR(255) NULL,
  `started_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `ended_at` DATETIME(3) NULL,
  INDEX `chats_started_at_idx`(`started_at`),
  INDEX `chats_ended_at_idx`(`ended_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `messages` (
  `id` VARCHAR(191) NOT NULL,
  `chat_id` VARCHAR(191) NOT NULL,
  `sender_id` VARCHAR(191) NOT NULL,
  `message` TEXT NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `messages_chat_id_created_at_idx`(`chat_id`, `created_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `reports` (
  `id` VARCHAR(191) NOT NULL,
  `reporter_id` VARCHAR(191) NOT NULL,
  `reported_id` VARCHAR(191) NOT NULL,
  `chat_id` VARCHAR(36) NULL,
  `reason` VARCHAR(255) NOT NULL,
  `details` TEXT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'pending',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX `reports_status_created_at_idx`(`status`, `created_at`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `banned_ips` (
  `id` VARCHAR(191) NOT NULL,
  `ip_hash` VARCHAR(64) NOT NULL,
  `reason` VARCHAR(255) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `banned_ips_ip_hash_key`(`ip_hash`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `daily_stats` (
  `id` VARCHAR(191) NOT NULL,
  `date` DATE NOT NULL,
  `total_users` INT NOT NULL DEFAULT 0,
  `total_chats` INT NOT NULL DEFAULT 0,
  `total_messages` INT NOT NULL DEFAULT 0,
  `peak_online` INT NOT NULL DEFAULT 0,
  `avg_duration_sec` INT NOT NULL DEFAULT 0,
  UNIQUE INDEX `daily_stats_date_key`(`date`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `chats` ADD CONSTRAINT `chats_user_1_fkey` FOREIGN KEY (`user_1`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `chats` ADD CONSTRAINT `chats_user_2_fkey` FOREIGN KEY (`user_2`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `messages` ADD CONSTRAINT `messages_chat_id_fkey` FOREIGN KEY (`chat_id`) REFERENCES `chats`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `messages` ADD CONSTRAINT `messages_sender_id_fkey` FOREIGN KEY (`sender_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `reports` ADD CONSTRAINT `reports_reporter_id_fkey` FOREIGN KEY (`reporter_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `reports` ADD CONSTRAINT `reports_reported_id_fkey` FOREIGN KEY (`reported_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
