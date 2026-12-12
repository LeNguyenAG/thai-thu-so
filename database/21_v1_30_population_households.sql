-- v1.30.0 · Dân cư, hộ dân đại diện, tiền nhập ngũ và AI trông coi khi người chơi vắng.
-- Chạy trên MySQL 8+ sau khi đã backup và dừng backend/world tick.

ALTER TABLE `User` ADD COLUMN `lastActiveAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3);
ALTER TABLE `Thanh` ADD COLUMN `aiHoTroKhiVang` BOOLEAN NOT NULL DEFAULT TRUE;
CREATE INDEX `Thanh_aiHoTroKhiVang_idx` ON `Thanh`(`aiHoTroKhiVang`);

CREATE TABLE `DanCuThanh` (
  `thanhId` INTEGER NOT NULL,
  `nongDan` INTEGER NOT NULL DEFAULT 0,
  `thoThuCong` INTEGER NOT NULL DEFAULT 0,
  `thuongNhan` INTEGER NOT NULL DEFAULT 0,
  `quanLai` INTEGER NOT NULL DEFAULT 0,
  `treEm` INTEGER NOT NULL DEFAULT 0,
  `nguoiGia` INTEGER NOT NULL DEFAULT 0,
  `danLuuTan` INTEGER NOT NULL DEFAULT 0,
  `dinhTrang` INTEGER NOT NULL DEFAULT 0,
  `tyLeConMot` DOUBLE NOT NULL DEFAULT 0.18,
  `luongNhapNguCoBan` INTEGER NOT NULL DEFAULT 8,
  `namCapNhat` INTEGER NOT NULL DEFAULT 1,
  `nguonDinhTrang` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`thanhId`),
  INDEX `DanCuThanh_dinhTrang_idx` (`dinhTrang`),
  INDEX `DanCuThanh_namCapNhat_idx` (`namCapNhat`),
  CONSTRAINT `DanCuThanh_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `HoDanMau` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `thanhId` INTEGER NOT NULL,
  `maHo` VARCHAR(40) NOT NULL,
  `tenChuHo` VARCHAR(120) NOT NULL,
  `ngheNghiep` VARCHAR(40) NOT NULL,
  `soThanhVien` INTEGER NOT NULL,
  `soCon` INTEGER NOT NULL,
  `soConTrai` INTEGER NOT NULL,
  `soConGai` INTEGER NOT NULL,
  `conMot` BOOLEAN NOT NULL DEFAULT FALSE,
  `conMotLaNam` BOOLEAN NOT NULL DEFAULT FALSE,
  `dinhTrang` INTEGER NOT NULL DEFAULT 0,
  `taiSan` INTEGER NOT NULL DEFAULT 0,
  `trungThanh` INTEGER NOT NULL DEFAULT 70,
  `conCai` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `HoDanMau_thanhId_maHo_key` (`thanhId`, `maHo`),
  INDEX `HoDanMau_thanhId_ngheNghiep_idx` (`thanhId`, `ngheNghiep`),
  INDEX `HoDanMau_thanhId_conMot_idx` (`thanhId`, `conMot`),
  CONSTRAINT `HoDanMau_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `NhatKyDanCu` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `thanhId` INTEGER NOT NULL,
  `loai` VARCHAR(50) NOT NULL,
  `noiDung` VARCHAR(500) NOT NULL,
  `bienDong` JSON NULL,
  `ngayTheGioi` INTEGER NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `NhatKyDanCu_thanhId_createdAt_idx` (`thanhId`, `createdAt`),
  INDEX `NhatKyDanCu_loai_ngayTheGioi_idx` (`loai`, `ngayTheGioi`),
  CONSTRAINT `NhatKyDanCu_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
