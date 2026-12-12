-- Thai Thu So v1.15.0 - bo tran, vat tu thu thanh va doanh trai
ALTER TABLE `Thanh`
  ADD COLUMN `capTuongThanh` INT NOT NULL DEFAULT 1,
  ADD COLUMN `doBenTuongThanh` INT NOT NULL DEFAULT 100;

ALTER TABLE `TranDanh`
  ADD COLUMN `tinhTrangDoanhTrai` JSON NULL,
  ADD COLUMN `ketThucLyDo` VARCHAR(120) NULL;

CREATE TABLE `VatTuThuThanh` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `thanhId` INT NOT NULL,
  `loai` VARCHAR(40) NOT NULL,
  `soLuong` INT NOT NULL DEFAULT 0,
  `daSuDung` INT NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `VatTuThuThanh_thanhId_loai_key` (`thanhId`,`loai`),
  KEY `VatTuThuThanh_thanhId_soLuong_idx` (`thanhId`,`soLuong`),
  CONSTRAINT `VatTuThuThanh_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
