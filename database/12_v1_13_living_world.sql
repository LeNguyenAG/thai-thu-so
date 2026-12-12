-- Thái Thú Số v1.13.0: thế giới AI, điểm chiến lược, quan chức và báo cáo xếp hạng.

ALTER TABLE `Thanh`
  MODIFY `phongCachAI` ENUM('CAN_TRONG','NHAN_DUC','THAM_VONG','THUC_DUNG','CHIEN_LUOC','THUONG_GIA','HOC_GIA','DOC_DOAN') NOT NULL DEFAULT 'CAN_TRONG';

UPDATE `Thanh` SET `phongCachAI`='HOC_GIA' WHERE `slug` IN ('lac-duong','lu-giang') AND `aiTuTri`=1;
UPDATE `Thanh` SET `phongCachAI`='DOC_DOAN' WHERE `slug` IN ('truong-an','ha-bi') AND `aiTuTri`=1;
UPDATE `Thanh` SET `phongCachAI`='CHIEN_LUOC' WHERE `slug` IN ('tuong-duong','thai-nguyen') AND `aiTuTri`=1;
UPDATE `Thanh` SET `phongCachAI`='THUONG_GIA' WHERE `slug` IN ('kinh-chau','kien-nghiep') AND `aiTuTri`=1;

CREATE TABLE IF NOT EXISTS `DiemChienLuoc` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(120) NOT NULL,
  `ten` VARCHAR(160) NOT NULL,
  `loai` ENUM('MO_SAT','MO_DA','MO_MUOI','MO_QUY','RUNG_GO','NGU_TRUONG','DONG_CO','DUOC_LIEU','RUONG_MAU') NOT NULL,
  `chau` VARCHAR(40) NOT NULL,
  `toaDoX` DOUBLE NOT NULL,
  `toaDoY` DOUBLE NOT NULL,
  `sanLuongCoBan` INT NOT NULL DEFAULT 120,
  `truLuong` INT NOT NULL DEFAULT 100000,
  `doHiem` INT NOT NULL DEFAULT 1,
  `vungSoHuu` VARCHAR(40) NULL,
  `thanhQuanLyId` INT NULL,
  `mauCo` VARCHAR(20) NULL,
  `kyHieuCo` VARCHAR(12) NULL,
  `phongThu` INT NOT NULL DEFAULT 0,
  `trangThai` ENUM('VO_CHU','TRANH_CHAP','KHAI_THAC','TAM_DUNG') NOT NULL DEFAULT 'VO_CHU',
  `tranhChap` INT NOT NULL DEFAULT 0,
  `khaiThacLanCuoi` DATETIME(3) NULL,
  `metadata` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `DiemChienLuoc_slug_key` (`slug`),
  KEY `DiemChienLuoc_chau_loai_idx` (`chau`,`loai`),
  KEY `DiemChienLuoc_vungSoHuu_trangThai_idx` (`vungSoHuu`,`trangThai`),
  KEY `DiemChienLuoc_thanhQuanLyId_idx` (`thanhQuanLyId`),
  CONSTRAINT `DiemChienLuoc_thanhQuanLyId_fkey` FOREIGN KEY (`thanhQuanLyId`) REFERENCES `Thanh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `KhaiThacDiem` (
  `diemId` INT NOT NULL,
  `thanhId` INT NOT NULL,
  `tyLeChia` INT NOT NULL DEFAULT 100,
  `quanBaoVe` INT NOT NULL DEFAULT 0,
  `dangKhaiThac` BOOLEAN NOT NULL DEFAULT TRUE,
  `tongThuHoach` INT NOT NULL DEFAULT 0,
  `thamGiaAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`diemId`,`thanhId`),
  KEY `KhaiThacDiem_thanhId_dangKhaiThac_idx` (`thanhId`,`dangKhaiThac`),
  CONSTRAINT `KhaiThacDiem_diemId_fkey` FOREIGN KEY (`diemId`) REFERENCES `DiemChienLuoc`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `KhaiThacDiem_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `QuanChuc` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `ma` VARCHAR(80) NOT NULL,
  `ten` VARCHAR(160) NOT NULL,
  `phamCap` INT NOT NULL,
  `nganh` VARCHAR(80) NOT NULL,
  `capTrenId` INT NULL,
  `userId` VARCHAR(191) NULL,
  `thanhId` INT NULL,
  `tenNguoiGiu` VARCHAR(120) NULL,
  `giaToc` VARCHAR(120) NULL,
  `chaTruyenConNoi` BOOLEAN NOT NULL DEFAULT FALSE,
  `quyenHan` JSON NOT NULL,
  `hanMucQuan` INT NOT NULL DEFAULT 0,
  `bongLoc` INT NOT NULL DEFAULT 0,
  `quyenLuc` INT NOT NULL DEFAULT 10,
  `taiSanRieng` INT NOT NULL DEFAULT 0,
  `thanhTich` INT NOT NULL DEFAULT 0,
  `thamNhung` INT NOT NULL DEFAULT 0,
  `trangThai` ENUM('DANG_NHIEM','KHUYET','BAI_NHIEM','TU_NHIEM','DA_MAT') NOT NULL DEFAULT 'KHUYET',
  `nhiemKyBatDau` DATETIME(3) NULL,
  `nhiemKyKetThuc` DATETIME(3) NULL,
  `metadata` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `QuanChuc_ma_key` (`ma`),
  KEY `QuanChuc_phamCap_trangThai_idx` (`phamCap`,`trangThai`),
  KEY `QuanChuc_nganh_phamCap_idx` (`nganh`,`phamCap`),
  KEY `QuanChuc_userId_trangThai_idx` (`userId`,`trangThai`),
  KEY `QuanChuc_thanhId_idx` (`thanhId`),
  CONSTRAINT `QuanChuc_capTrenId_fkey` FOREIGN KEY (`capTrenId`) REFERENCES `QuanChuc`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `QuanChuc_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `QuanChuc_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `NhiemKyQuanChuc` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `quanChucId` INT NOT NULL,
  `tenNguoi` VARCHAR(120) NOT NULL,
  `userId` VARCHAR(191) NULL,
  `lyDoNhan` VARCHAR(120) NOT NULL,
  `lyDoRoi` VARCHAR(120) NULL,
  `giaMuaBan` INT NOT NULL DEFAULT 0,
  `batDauAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `ketThucAt` DATETIME(3) NULL,
  `metadata` JSON NULL,
  PRIMARY KEY (`id`),
  KEY `NhiemKyQuanChuc_quanChucId_batDauAt_idx` (`quanChucId`,`batDauAt`),
  KEY `NhiemKyQuanChuc_userId_idx` (`userId`),
  CONSTRAINT `NhiemKyQuanChuc_quanChucId_fkey` FOREIGN KEY (`quanChucId`) REFERENCES `QuanChuc`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `KhaiBaoXepHang` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `thanhId` INT NOT NULL,
  `nguoiKhaiBaoId` VARCHAR(191) NOT NULL,
  `chiSo` VARCHAR(60) NOT NULL,
  `taiNguyen` VARCHAR(40) NOT NULL DEFAULT '',
  `giaTriKhaiBao` INT NOT NULL,
  `giaTriThucLuc` INT NOT NULL,
  `ghiChuCongKhai` VARCHAR(300) NULL,
  `khaiBaoAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `KhaiBaoXepHang_thanhId_chiSo_taiNguyen_key` (`thanhId`,`chiSo`,`taiNguyen`),
  KEY `KhaiBaoXepHang_chiSo_taiNguyen_giaTriKhaiBao_idx` (`chiSo`,`taiNguyen`,`giaTriKhaiBao`),
  CONSTRAINT `KhaiBaoXepHang_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `KhaiBaoXepHang_nguoiKhaiBaoId_fkey` FOREIGN KEY (`nguoiKhaiBaoId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
