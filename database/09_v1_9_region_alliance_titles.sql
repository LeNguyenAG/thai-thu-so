-- Thái Thú Số v1.9.0
-- Tách vùng kiểm soát/liên minh vùng khỏi Phe; bổ sung kim sách tước vị.
-- Chạy đúng một lần. Updater v1.9.0 quản lý bảng tts_schema_migration để chống chạy lặp.

START TRANSACTION;

ALTER TABLE `Thanh`
  ADD COLUMN `vungKiemSoat` VARCHAR(40) NOT NULL DEFAULT 'TU_LE' AFTER `chau`,
  ADD INDEX `Thanh_vungKiemSoat_idx` (`vungKiemSoat`);

UPDATE `Thanh` SET `vungKiemSoat` = `chau`;

CREATE TABLE `QuanHeVung` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `vungNguon` VARCHAR(40) NOT NULL,
  `vungDich` VARCHAR(40) NOT NULL,
  `quanHe` ENUM('DONG_MINH','TRUNG_LAP','THU_DICH') NOT NULL DEFAULT 'TRUNG_LAP',
  `choMuonQuan` BOOLEAN NOT NULL DEFAULT FALSE,
  `ghiChu` VARCHAR(500) NULL,
  `nguoiCapNhatId` VARCHAR(191) NULL,
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `QuanHeVung_vungNguon_vungDich_key` (`vungNguon`,`vungDich`),
  KEY `QuanHeVung_vungNguon_quanHe_idx` (`vungNguon`,`quanHe`),
  KEY `QuanHeVung_vungDich_idx` (`vungDich`),
  KEY `QuanHeVung_nguoiCapNhatId_fkey` (`nguoiCapNhatId`),
  CONSTRAINT `QuanHeVung_nguoiCapNhatId_fkey` FOREIGN KEY (`nguoiCapNhatId`) REFERENCES `User` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `TuocVi` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `userId` VARCHAR(191) NOT NULL,
  `thanhTrungTamId` INT NULL,
  `capBac` ENUM('THIEN_TU','VUONG','CONG','HAU','BA','TU','NAM') NOT NULL,
  `danhXung` VARCHAR(120) NOT NULL,
  `thucAp` VARCHAR(120) NULL,
  `phamViVung` VARCHAR(40) NULL,
  `congLaoLucPhong` INT NOT NULL DEFAULT 0,
  `active` BOOLEAN NOT NULL DEFAULT TRUE,
  `nguoiPhongId` VARCHAR(191) NULL,
  `ghiChu` VARCHAR(500) NULL,
  `phongAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `thuHoiAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `TuocVi_userId_active_idx` (`userId`,`active`),
  KEY `TuocVi_capBac_active_idx` (`capBac`,`active`),
  KEY `TuocVi_phamViVung_active_idx` (`phamViVung`,`active`),
  KEY `TuocVi_thanhTrungTamId_idx` (`thanhTrungTamId`),
  KEY `TuocVi_nguoiPhongId_fkey` (`nguoiPhongId`),
  CONSTRAINT `TuocVi_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `TuocVi_nguoiPhongId_fkey` FOREIGN KEY (`nguoiPhongId`) REFERENCES `User` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `TuocVi_thanhTrungTamId_fkey` FOREIGN KEY (`thanhTrungTamId`) REFERENCES `Thanh` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

UPDATE `Phe` SET `ten`='Ngụy Vương phủ', `tenChuCong`='Ngụy Vương', `moTa`='Cờ hiệu của Ngụy Vương phủ; không quyết định liên minh địa lý.' WHERE `slug`='tao-nguy';
UPDATE `Phe` SET `ten`='Thục Vương phủ', `tenChuCong`='Thục Vương', `moTa`='Cờ hiệu của Thục Vương phủ; không quyết định liên minh địa lý.' WHERE `slug`='thuc-han';
UPDATE `Phe` SET `ten`='Ngô Vương phủ', `tenChuCong`='Ngô Vương', `moTa`='Cờ hiệu của Ngô Vương phủ; không quyết định liên minh địa lý.' WHERE `slug`='dong-ngo';

INSERT INTO `TuocVi` (`userId`,`thanhTrungTamId`,`capBac`,`danhXung`,`thucAp`,`phamViVung`,`congLaoLucPhong`,`active`,`nguoiPhongId`,`ghiChu`)
SELECT u.id, t.id, 'THIEN_TU', 'Đại Hán Thiên tử', 'Thiên hạ', NULL, 100000, TRUE, NULL, 'Ngôi Thiên tử khởi đầu của thế giới.'
FROM `User` u LEFT JOIN `Thanh` t ON t.slug='tuong-duong'
WHERE u.systemRole='KING' AND u.isActive=TRUE
  AND NOT EXISTS (SELECT 1 FROM `TuocVi` tv WHERE tv.userId=u.id AND tv.active=TRUE)
LIMIT 1;

INSERT INTO `TuocVi` (`userId`,`thanhTrungTamId`,`capBac`,`danhXung`,`thucAp`,`phamViVung`,`congLaoLucPhong`,`active`,`nguoiPhongId`,`ghiChu`)
SELECT a.userId, t.id, 'VUONG', 'Thục Vương', 'Thành Đô', 'ICH_CHAU', 5000, TRUE, k.id, 'Vương tước khai quốc; cờ hiệu không thay thế liên minh vùng.'
FROM `Thanh` t JOIN `ThanhAssignment` a ON a.thanhId=t.id AND a.role='GOVERNOR' AND a.active=TRUE
LEFT JOIN `User` k ON k.systemRole='KING' AND k.isActive=TRUE
WHERE t.slug='thanh-do' AND NOT EXISTS (SELECT 1 FROM `TuocVi` tv WHERE tv.userId=a.userId AND tv.active=TRUE)
LIMIT 1;

INSERT INTO `TuocVi` (`userId`,`thanhTrungTamId`,`capBac`,`danhXung`,`thucAp`,`phamViVung`,`congLaoLucPhong`,`active`,`nguoiPhongId`,`ghiChu`)
SELECT a.userId, t.id, 'VUONG', 'Ngụy Vương', 'Nghiệp Thành', 'KY_CHAU', 5000, TRUE, k.id, 'Vương tước khai quốc; cờ hiệu không thay thế liên minh vùng.'
FROM `Thanh` t JOIN `ThanhAssignment` a ON a.thanhId=t.id AND a.role='GOVERNOR' AND a.active=TRUE
LEFT JOIN `User` k ON k.systemRole='KING' AND k.isActive=TRUE
WHERE t.slug='nghiep-thanh' AND NOT EXISTS (SELECT 1 FROM `TuocVi` tv WHERE tv.userId=a.userId AND tv.active=TRUE)
LIMIT 1;

INSERT INTO `TuocVi` (`userId`,`thanhTrungTamId`,`capBac`,`danhXung`,`thucAp`,`phamViVung`,`congLaoLucPhong`,`active`,`nguoiPhongId`,`ghiChu`)
SELECT a.userId, t.id, 'VUONG', 'Ngô Vương', 'Dự Chương', 'DUONG_CHAU', 5000, TRUE, k.id, 'Dự Chương là thực ấp; Kiến Nghiệp tạm làm trung tâm khi chưa có thành Dự Chương trong dữ liệu.'
FROM `Thanh` t JOIN `ThanhAssignment` a ON a.thanhId=t.id AND a.role='GOVERNOR' AND a.active=TRUE
LEFT JOIN `User` k ON k.systemRole='KING' AND k.isActive=TRUE
WHERE t.slug=IF(EXISTS(SELECT 1 FROM `Thanh` d WHERE d.slug='du-chuong'),'du-chuong','kien-nghiep')
  AND NOT EXISTS (SELECT 1 FROM `TuocVi` tv WHERE tv.userId=a.userId AND tv.active=TRUE)
LIMIT 1;

COMMIT;
