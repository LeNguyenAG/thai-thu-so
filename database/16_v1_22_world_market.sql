-- Migration tham khảo v1.22.0. Trình cập nhật chính thức dùng `prisma db push`.
CREATE TABLE `MatHangCho` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `ma` VARCHAR(80) NOT NULL, `ten` VARCHAR(160) NOT NULL, `nhom` VARCHAR(50) NOT NULL, `loaiKho` VARCHAR(40) NOT NULL,
  `phamCap` VARCHAR(30) NOT NULL DEFAULT 'TRANG', `soLuong` INTEGER NOT NULL DEFAULT 0, `tonKhoMucTieu` INTEGER NOT NULL DEFAULT 10000,
  `giaGocBac` INTEGER NOT NULL, `giaHienTaiBac` INTEGER NOT NULL, `giaTruocBac` INTEGER NOT NULL, `giaHienTaiVang` INTEGER NOT NULL DEFAULT 0,
  `luotMua` INTEGER NOT NULL DEFAULT 0, `luotBan` INTEGER NOT NULL DEFAULT 0, `nhuCau` DOUBLE NOT NULL DEFAULT 1, `chiCho` BOOLEAN NOT NULL DEFAULT false,
  `dangChayHang` BOOLEAN NOT NULL DEFAULT false, `moTa` VARCHAR(500) NULL, `congDung` JSON NULL, `bieuTuong` VARCHAR(12) NOT NULL DEFAULT '◆',
  `mau` VARCHAR(20) NOT NULL DEFAULT '#e5e7eb', `lastPriceAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`), UNIQUE INDEX `MatHangCho_ma_key` (`ma`), INDEX `MatHangCho_nhom_phamCap_idx` (`nhom`,`phamCap`), INDEX `MatHangCho_soLuong_luotMua_idx` (`soLuong`,`luotMua`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `LenhCho` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `thanhId` INTEGER NOT NULL, `matHangId` INTEGER NOT NULL, `loaiLenh` VARCHAR(30) NOT NULL,
  `soLuong` INTEGER NOT NULL, `donViTien` VARCHAR(20) NOT NULL DEFAULT 'BAC', `donGia` INTEGER NOT NULL, `tongTien` INTEGER NOT NULL,
  `chietKhau` DOUBLE NOT NULL DEFAULT 0, `phi` INTEGER NOT NULL DEFAULT 0, `trangThai` VARCHAR(40) NOT NULL DEFAULT 'CHO_XU_LY',
  `giaoAt` DATETIME(3) NULL, `hoanTatAt` DATETIME(3) NULL, `metadata` JSON NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`), INDEX `LenhCho_thanhId_trangThai_createdAt_idx` (`thanhId`,`trangThai`,`createdAt`), INDEX `LenhCho_matHangId_loaiLenh_createdAt_idx` (`matHangId`,`loaiLenh`,`createdAt`), INDEX `LenhCho_trangThai_giaoAt_idx` (`trangThai`,`giaoAt`),
  CONSTRAINT `LenhCho_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `LenhCho_matHangId_fkey` FOREIGN KEY (`matHangId`) REFERENCES `MatHangCho`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `DauGiaCho` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `matHangId` INTEGER NOT NULL, `thanhBanId` INTEGER NULL, `thanhDanDauId` INTEGER NULL,
  `soLuong` INTEGER NOT NULL DEFAULT 1, `donViTien` VARCHAR(20) NOT NULL DEFAULT 'VANG', `giaKhoiDiem` INTEGER NOT NULL, `giaHienTai` INTEGER NOT NULL,
  `buocGia` INTEGER NOT NULL, `trangThai` VARCHAR(40) NOT NULL DEFAULT 'DANG_DAU_GIA', `ketThucAt` DATETIME(3) NOT NULL, `metadata` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`), INDEX `DauGiaCho_trangThai_ketThucAt_idx` (`trangThai`,`ketThucAt`), INDEX `DauGiaCho_matHangId_trangThai_idx` (`matHangId`,`trangThai`),
  CONSTRAINT `DauGiaCho_matHangId_fkey` FOREIGN KEY (`matHangId`) REFERENCES `MatHangCho`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `DauGiaCho_thanhBanId_fkey` FOREIGN KEY (`thanhBanId`) REFERENCES `Thanh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `DauGiaCho_thanhDanDauId_fkey` FOREIGN KEY (`thanhDanDauId`) REFERENCES `Thanh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `TraGiaCho` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `dauGiaId` INTEGER NOT NULL, `thanhId` INTEGER NOT NULL, `gia` INTEGER NOT NULL,
  `donViTien` VARCHAR(20) NOT NULL, `daHoanTien` BOOLEAN NOT NULL DEFAULT false, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`), INDEX `TraGiaCho_dauGiaId_gia_idx` (`dauGiaId`,`gia`), INDEX `TraGiaCho_thanhId_createdAt_idx` (`thanhId`,`createdAt`),
  CONSTRAINT `TraGiaCho_dauGiaId_fkey` FOREIGN KEY (`dauGiaId`) REFERENCES `DauGiaCho`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `TraGiaCho_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `LichSuGiaCho` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `matHangId` INTEGER NOT NULL, `giaBac` INTEGER NOT NULL, `giaVang` INTEGER NOT NULL,
  `tonKho` INTEGER NOT NULL, `nhuCau` DOUBLE NOT NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`), INDEX `LichSuGiaCho_matHangId_createdAt_idx` (`matHangId`,`createdAt`),
  CONSTRAINT `LichSuGiaCho_matHangId_fkey` FOREIGN KEY (`matHangId`) REFERENCES `MatHangCho`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
