ALTER TABLE `User`
    ADD COLUMN `isApproved` BOOLEAN NOT NULL DEFAULT true,
    ADD INDEX `User_role_isApproved_idx`(`role`, `isApproved`);
