-- Thai Thu So v1.14.0 - chien truong nhieu hiep (idempotent through updater ledger)
ALTER TABLE `TranDanh`
  ADD COLUMN `hiepHienTai` INT NOT NULL DEFAULT 0,
  ADD COLUMN `hiepToiDa` INT NOT NULL DEFAULT 24,
  ADD COLUMN `hiepKetThucAt` DATETIME(3) NULL,
  ADD COLUMN `phuongAnTanCong` JSON NULL,
  ADD COLUMN `phuongAnPhongThu` JSON NULL,
  ADD COLUMN `tinhTrangCongThanh` JSON NULL,
  ADD COLUMN `tieuHaoTichLuy` JSON NULL,
  ADD KEY `TranDanh_trangThai_hiepKetThucAt_idx` (`trangThai`,`hiepKetThucAt`);

CREATE TABLE `HiepTranDanh` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `tranDanhId` INT NOT NULL,
  `soHiep` INT NOT NULL,
  `thoiTiet` VARCHAR(40) NOT NULL,
  `tranPhapTanCong` VARCHAR(40) NOT NULL,
  `tranPhapPhongThu` VARCHAR(40) NOT NULL,
  `chienThuatTanCong` VARCHAR(40) NOT NULL,
  `chienThuatPhongThu` VARCHAR(40) NOT NULL,
  `tiLeTanCong` DOUBLE NOT NULL,
  `cuonNgauNhien` DOUBLE NOT NULL,
  `tonThat` JSON NOT NULL,
  `luongTieuHao` JSON NOT NULL,
  `satThuongTuongThanh` INT NOT NULL DEFAULT 0,
  `tinhTrangSauHiep` JSON NOT NULL,
  `baoCao` JSON NOT NULL,
  `batDauAt` DATETIME(3) NOT NULL,
  `ketThucAt` DATETIME(3) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `HiepTranDanh_tranDanhId_soHiep_key` (`tranDanhId`,`soHiep`),
  KEY `HiepTranDanh_tranDanhId_createdAt_idx` (`tranDanhId`,`createdAt`),
  CONSTRAINT `HiepTranDanh_tranDanhId_fkey` FOREIGN KEY (`tranDanhId`) REFERENCES `TranDanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `TranPhapThanh` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `thanhId` INT NOT NULL,
  `ma` VARCHAR(40) NOT NULL,
  `ten` VARCHAR(120) NOT NULL,
  `maCoSo` VARCHAR(40) NOT NULL,
  `moTa` VARCHAR(500) NULL,
  `yeuCau` JSON NOT NULL,
  `capDo` INT NOT NULL DEFAULT 1,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `TranPhapThanh_thanhId_ma_key` (`thanhId`,`ma`),
  KEY `TranPhapThanh_thanhId_capDo_idx` (`thanhId`,`capDo`),
  CONSTRAINT `TranPhapThanh_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
