-- Thai Thu So v1.33.0: quan luong, thuong binh, dao ngu va chinh tri tuong linh.
-- Khong dung ADD COLUMN IF NOT EXISTS de tuong thich MySQL 5.7/8.x.

SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `DaoQuan` ADD COLUMN `thuongBinh` INT NOT NULL DEFAULT 0', 'SELECT 1')
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'DaoQuan' AND COLUMN_NAME = 'thuongBinh');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;
SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `DaoQuan` ADD COLUMN `tuTranTichLuy` INT NOT NULL DEFAULT 0', 'SELECT 1')
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'DaoQuan' AND COLUMN_NAME = 'tuTranTichLuy');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;
SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `DaoQuan` ADD COLUMN `daoNguTichLuy` INT NOT NULL DEFAULT 0', 'SELECT 1')
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'DaoQuan' AND COLUMN_NAME = 'daoNguTichLuy');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `TuongLinh` ADD COLUMN `thamVong` INT NOT NULL DEFAULT 45', 'SELECT 1')
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TuongLinh' AND COLUMN_NAME = 'thamVong');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;
SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `TuongLinh` ADD COLUMN `uyTinQuanDoi` INT NOT NULL DEFAULT 40', 'SELECT 1')
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TuongLinh' AND COLUMN_NAME = 'uyTinQuanDoi');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;
SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `TuongLinh` ADD COLUMN `chienCong` INT NOT NULL DEFAULT 0', 'SELECT 1')
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TuongLinh' AND COLUMN_NAME = 'chienCong');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;
SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `TuongLinh` ADD COLUMN `thatBai` INT NOT NULL DEFAULT 0', 'SELECT 1')
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TuongLinh' AND COLUMN_NAME = 'thatBai');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

CREATE TABLE IF NOT EXISTS `QuanHeTuongLinh` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `thanhId` INT NOT NULL,
  `tuongAId` INT NOT NULL,
  `tuongBId` INT NOT NULL,
  `loai` VARCHAR(30) NOT NULL DEFAULT 'DONG_LIEU',
  `thanThiet` INT NOT NULL DEFAULT 0,
  `tinCay` INT NOT NULL DEFAULT 50,
  `canhTranh` INT NOT NULL DEFAULT 0,
  `lyDo` VARCHAR(500) NULL,
  `lichSu` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `QuanHeTuongLinh_tuongAId_tuongBId_key` (`tuongAId`, `tuongBId`),
  KEY `QuanHeTuongLinh_thanhId_loai_idx` (`thanhId`, `loai`),
  KEY `QuanHeTuongLinh_tuongBId_idx` (`tuongBId`),
  CONSTRAINT `QuanHeTuongLinh_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `QuanHeTuongLinh_tuongAId_fkey` FOREIGN KEY (`tuongAId`) REFERENCES `TuongLinh` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `QuanHeTuongLinh_tuongBId_fkey` FOREIGN KEY (`tuongBId`) REFERENCES `TuongLinh` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `NhatKyQuanNgu` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `thanhId` INT NOT NULL,
  `daoQuanId` INT NULL,
  `tuongLinhId` INT NULL,
  `loai` VARCHAR(40) NOT NULL,
  `noiDung` VARCHAR(800) NOT NULL,
  `bienDong` JSON NULL,
  `ngayTheGioi` INT NOT NULL DEFAULT 1,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `NhatKyQuanNgu_thanhId_createdAt_idx` (`thanhId`, `createdAt`),
  KEY `NhatKyQuanNgu_daoQuanId_idx` (`daoQuanId`),
  KEY `NhatKyQuanNgu_tuongLinhId_idx` (`tuongLinhId`),
  KEY `NhatKyQuanNgu_loai_createdAt_idx` (`loai`, `createdAt`),
  CONSTRAINT `NhatKyQuanNgu_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `NhatKyQuanNgu_daoQuanId_fkey` FOREIGN KEY (`daoQuanId`) REFERENCES `DaoQuan` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `NhatKyQuanNgu_tuongLinhId_fkey` FOREIGN KEY (`tuongLinhId`) REFERENCES `TuongLinh` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE=InnoDB;

SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'CREATE INDEX `DaoQuan_thanhId_thuongBinh_idx` ON `DaoQuan` (`thanhId`, `thuongBinh`)', 'SELECT 1')
  FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'DaoQuan' AND INDEX_NAME = 'DaoQuan_thanhId_thuongBinh_idx');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;
SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'CREATE INDEX `TuongLinh_thanhId_trungThanh_thamVong_idx` ON `TuongLinh` (`thanhId`, `trungThanh`, `thamVong`)', 'SELECT 1')
  FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TuongLinh' AND INDEX_NAME = 'TuongLinh_thanhId_trungThanh_thamVong_idx');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

UPDATE `TuongLinh`
SET `thamVong` = LEAST(90, GREATEST(15, 28 + `danhTieng` DIV 2 + `capDo` * 2)),
    `uyTinQuanDoi` = LEAST(95, GREATEST(15, 25 + `thongLinh` DIV 3 + `danhTieng` DIV 3));
