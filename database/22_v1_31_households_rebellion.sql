-- v1.31.0 · Toàn bộ hộ dân sinh theo trang, tuyển đinh theo hộ và dân tâm/phản loạn.
-- Chạy trên MySQL 8+ sau khi đã backup và dừng backend/world tick.

ALTER TABLE `DanCuThanh`
  ADD COLUMN `dinhDaTuyenNam` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `namTuyenDinh` INTEGER NOT NULL DEFAULT 1;

CREATE TABLE `TuyenDinhHoDan` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `thanhId` INTEGER NOT NULL,
  `maHo` VARCHAR(40) NOT NULL,
  `nguonId` VARCHAR(50) NOT NULL,
  `tenNguoi` VARCHAR(120) NOT NULL,
  `tuoi` INTEGER NOT NULL,
  `namKinhTe` INTEGER NOT NULL,
  `binhChung` VARCHAR(40) NOT NULL DEFAULT 'BO_BINH',
  `tienNhapNgu` INTEGER NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `TuyenDinhHoDan_thanhId_maHo_nguonId_key` (`thanhId`, `maHo`, `nguonId`),
  INDEX `TuyenDinhHoDan_thanhId_namKinhTe_idx` (`thanhId`, `namKinhTe`),
  INDEX `TuyenDinhHoDan_thanhId_createdAt_idx` (`thanhId`, `createdAt`),
  CONSTRAINT `TuyenDinhHoDan_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `TinhTrangDanChung` (
  `thanhId` INTEGER NOT NULL,
  `trungThanh` INTEGER NOT NULL DEFAULT 70,
  `batMan` INTEGER NOT NULL DEFAULT 10,
  `nguyCoPhanLoan` INTEGER NOT NULL DEFAULT 0,
  `biChiemDong` BOOLEAN NOT NULL DEFAULT FALSE,
  `chinhSachCaiTri` VARCHAR(30) NOT NULL DEFAULT 'ON_HOA',
  `vungKiemSoatTruoc` VARCHAR(40) NULL,
  `pheIdTruoc` INTEGER NULL,
  `ngayBiChiem` INTEGER NULL,
  `lucLuongNoiDay` INTEGER NOT NULL DEFAULT 0,
  `lanPhanLoan` INTEGER NOT NULL DEFAULT 0,
  `lanPhanLoanGanNhat` INTEGER NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`thanhId`),
  INDEX `TinhTrangDanChung_biChiemDong_nguyCoPhanLoan_idx` (`biChiemDong`, `nguyCoPhanLoan`),
  INDEX `TinhTrangDanChung_batMan_idx` (`batMan`),
  CONSTRAINT `TinhTrangDanChung_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
