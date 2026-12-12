-- Tài liệu migration v1.21.0. Trình cập nhật chính thức dùng `prisma db push`
-- để Prisma tự đối chiếu schema hiện hữu và chỉ tạo phần còn thiếu.
ALTER TABLE `HanhQuan` ADD COLUMN `loTrinh` JSON NULL, ADD COLUMN `quanNhu` JSON NULL, ADD COLUMN `tinhTrang` JSON NULL;
ALTER TABLE `TuyenDuong` ADD COLUMN `loaiDuong` VARCHAR(40) NOT NULL DEFAULT 'QUAN_DAO', ADD COLUMN `diaHinh` VARCHAR(40) NULL, ADD COLUMN `mucNguyHiem` INTEGER NOT NULL DEFAULT 20;

CREATE TABLE `TraiQuanDuong` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `tuyenDuongId` INTEGER NOT NULL, `thanhChuQuanId` INTEGER NOT NULL, `tuongLinhId` INTEGER NULL,
  `ten` VARCHAR(180) NOT NULL, `loai` VARCHAR(40) NOT NULL DEFAULT 'MAI_PHUC', `quanSo` JSON NOT NULL, `quanNhu` JSON NOT NULL,
  `siKhi` INTEGER NOT NULL DEFAULT 72, `sucKhoe` INTEGER NOT NULL DEFAULT 90, `tiLeBenh` DOUBLE NOT NULL DEFAULT 0,
  `trangThai` VARCHAR(40) NOT NULL DEFAULT 'HOAT_DONG', `batDauAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `ketThucAt` DATETIME(3) NULL,
  `metadata` JSON NULL, `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`), INDEX `TraiQuanDuong_tuyenDuongId_trangThai_idx` (`tuyenDuongId`,`trangThai`), INDEX `TraiQuanDuong_thanhChuQuanId_trangThai_idx` (`thanhChuQuanId`,`trangThai`),
  CONSTRAINT `TraiQuanDuong_tuyenDuongId_fkey` FOREIGN KEY (`tuyenDuongId`) REFERENCES `TuyenDuong`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `TraiQuanDuong_thanhChuQuanId_fkey` FOREIGN KEY (`thanhChuQuanId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `TraiQuanDuong_tuongLinhId_fkey` FOREIGN KEY (`tuongLinhId`) REFERENCES `TuongLinh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `KhoQuanKhi` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `thanhId` INTEGER NOT NULL, `ma` VARCHAR(60) NOT NULL, `ten` VARCHAR(120) NOT NULL, `nhom` VARCHAR(40) NOT NULL,
  `soLuong` INTEGER NOT NULL DEFAULT 0, `chatLuong` INTEGER NOT NULL DEFAULT 1, `doHiem` VARCHAR(30) NOT NULL DEFAULT 'THUONG', `hieuUng` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`), UNIQUE INDEX `KhoQuanKhi_thanhId_ma_key` (`thanhId`,`ma`), INDEX `KhoQuanKhi_thanhId_nhom_idx` (`thanhId`,`nhom`),
  CONSTRAINT `KhoQuanKhi_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `CapPhatQuanKhi` (
  `id` INTEGER NOT NULL AUTO_INCREMENT, `daoQuanId` INTEGER NOT NULL, `khoQuanKhiId` INTEGER NOT NULL, `soLuong` INTEGER NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`), UNIQUE INDEX `CapPhatQuanKhi_daoQuanId_khoQuanKhiId_key` (`daoQuanId`,`khoQuanKhiId`), INDEX `CapPhatQuanKhi_daoQuanId_idx` (`daoQuanId`),
  CONSTRAINT `CapPhatQuanKhi_daoQuanId_fkey` FOREIGN KEY (`daoQuanId`) REFERENCES `DaoQuan`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `CapPhatQuanKhi_khoQuanKhiId_fkey` FOREIGN KEY (`khoQuanKhiId`) REFERENCES `KhoQuanKhi`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
