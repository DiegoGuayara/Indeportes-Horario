ALTER TABLE `User`
    ADD COLUMN `pendingEmail` VARCHAR(191) NULL,
    ADD COLUMN `emailChangeCodeHash` CHAR(64) NULL,
    ADD COLUMN `emailChangeExpiresAt` DATETIME(3) NULL,
    ADD COLUMN `emailChangeAttempts` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `emailChangeLastSentAt` DATETIME(3) NULL,
    ADD UNIQUE INDEX `User_pendingEmail_key`(`pendingEmail`);
