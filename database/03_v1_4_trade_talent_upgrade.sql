-- THAI THU SO v1.4 - GIAO THUONG, NHAN TAI, VAY HAM
-- Chi dung khi nang cap thu cong bang MySQL Workbench tu v1.3.
-- update.cmd se tu dong thuc hien cung thay doi bang Prisma va khong can chay file nay.

USE thai_thu_so;

ALTER TABLE `Thanh`
  ADD COLUMN `chuyenMon` ENUM('CANH_TAC','KHAI_KHOANG','THU_CONG','QUAN_SU','THUONG_MAI','HOC_THUAT','HANG_HAI') NOT NULL DEFAULT 'CANH_TAC',
  ADD COLUMN `capChuyenMon` INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN `diemChuyenMon` INTEGER NOT NULL DEFAULT 0,
  ADD INDEX `Thanh_chuyenMon_capChuyenMon_idx` (`chuyenMon`, `capChuyenMon`);

ALTER TABLE `TuongLinh`
  ADD COLUMN `tuoi` INTEGER NOT NULL DEFAULT 28,
  ADD COLUMN `kinhNghiem` INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN `danhTieng` INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN `dangSong` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `thanhThao` JSON NULL,
  ADD COLUMN `ngayMat` DATETIME(3) NULL;

ALTER TABLE `TranDanh`
  ADD COLUMN `giaiDoan` VARCHAR(40) NOT NULL DEFAULT 'CHUAN_BI',
  ADD COLUMN `congKichAt` DATETIME(3) NULL,
  ADD COLUMN `thoiGianChuanBiGio` DOUBLE NOT NULL DEFAULT 0.25,
  ADD COLUMN `loiKeuGoiVienTro` VARCHAR(500) NULL,
  ADD COLUMN `daGuiCauVien` BOOLEAN NOT NULL DEFAULT false,
  ADD INDEX `TranDanh_giaiDoan_congKichAt_idx` (`giaiDoan`, `congKichAt`);

ALTER TABLE `WorldState`
  ADD COLUMN `namNhanTai` INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS `NhanTai` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `thanhId` INTEGER NOT NULL,
  `ten` VARCHAR(120) NOT NULL,
  `loai` ENUM('QUAN_VAN','QUAN_HUNG','THO_REN','HOC_GIA','THUONG_NHAN') NOT NULL,
  `tuoi` INTEGER NOT NULL DEFAULT 22,
  `nangLuc` INTEGER NOT NULL DEFAULT 50,
  `kinhNghiem` INTEGER NOT NULL DEFAULT 0,
  `trungThanh` INTEGER NOT NULL DEFAULT 65,
  `danhTieng` INTEGER NOT NULL DEFAULT 5,
  `nhiemVu` VARCHAR(160) NULL,
  `soTruong` VARCHAR(160) NOT NULL,
  `dangSong` BOOLEAN NOT NULL DEFAULT true,
  `ngayMat` DATETIME(3) NULL,
  `metadata` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `NhanTai_thanhId_loai_dangSong_idx` (`thanhId`,`loai`,`dangSong`),
  INDEX `NhanTai_nangLuc_danhTieng_idx` (`nangLuc`,`danhTieng`),
  PRIMARY KEY (`id`),
  CONSTRAINT `NhanTai_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ThuongVu` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `thanhGuiId` INTEGER NOT NULL,
  `thanhNhanId` INTEGER NOT NULL,
  `nguoiDeXuatId` VARCHAR(191) NULL,
  `loai` ENUM('MUA_BAN','TRAO_DOI','BIEN_TANG','LENH_HOANG_GIA') NOT NULL DEFAULT 'TRAO_DOI',
  `trangThai` ENUM('CHO_PHAN_HOI','TU_CHOI','DANG_VAN_CHUYEN','DA_HOAN_TAT','BI_CUOP','DA_HUY') NOT NULL DEFAULT 'CHO_PHAN_HOI',
  `hanhDongHoangGia` ENUM('BAN_THUONG','THU_THUE','XU_PHAT','TRUNG_THU') NULL,
  `hangGui` JSON NOT NULL,
  `hangNhan` JSON NOT NULL,
  `tienGui` INTEGER NOT NULL DEFAULT 0,
  `tienNhan` INTEGER NOT NULL DEFAULT 0,
  `tiLeHeThong` DOUBLE NOT NULL DEFAULT 1,
  `tiLeDeXuat` DOUBLE NOT NULL DEFAULT 1,
  `soQuanHoTong` INTEGER NOT NULL DEFAULT 0,
  `soQuanGoiY` INTEGER NOT NULL DEFAULT 0,
  `ruiRo` DOUBLE NOT NULL DEFAULT 0,
  `khoangCach` DOUBLE NOT NULL DEFAULT 0,
  `tuyenDuong` VARCHAR(240) NULL,
  `ghiChu` VARCHAR(500) NULL,
  `khoiHanhAt` DATETIME(3) NULL,
  `denNoiAt` DATETIME(3) NULL,
  `ketQua` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `ThuongVu_thanhGuiId_trangThai_createdAt_idx` (`thanhGuiId`,`trangThai`,`createdAt`),
  INDEX `ThuongVu_thanhNhanId_trangThai_createdAt_idx` (`thanhNhanId`,`trangThai`,`createdAt`),
  INDEX `ThuongVu_trangThai_denNoiAt_idx` (`trangThai`,`denNoiAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `ThuongVu_thanhGuiId_fkey` FOREIGN KEY (`thanhGuiId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `ThuongVu_thanhNhanId_fkey` FOREIGN KEY (`thanhNhanId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `ThuongVu_nguoiDeXuatId_fkey` FOREIGN KEY (`nguoiDeXuatId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
