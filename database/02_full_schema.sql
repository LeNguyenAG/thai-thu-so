-- THÁI THÚ SỐ - TOÀN BỘ CẤU TRÚC MYSQL
-- Có thể mở trực tiếp file này trong MySQL Workbench và chạy toàn bộ.
-- setup.cmd cũng tự tạo cùng cấu trúc bằng Prisma, nên không bắt buộc chạy thủ công.

CREATE DATABASE IF NOT EXISTS thai_thu_so
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE thai_thu_so;

-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(255) NOT NULL,
    `displayName` VARCHAR(120) NOT NULL,
    `systemRole` ENUM('ADMIN', 'KING', 'GOVERNOR', 'OFFICIAL') NOT NULL DEFAULT 'GOVERNOR',
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    INDEX `User_systemRole_isActive_idx`(`systemRole`, `isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Thanh` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(120) NOT NULL,
    `ten` VARCHAR(120) NOT NULL,
    `moTa` VARCHAR(500) NULL,
    `tenThaiThu` VARCHAR(120) NULL,
    `khuVuc` VARCHAR(120) NULL,
    `danSo` INTEGER NOT NULL DEFAULT 12000,
    `soHo` INTEGER NOT NULL DEFAULT 3000,
    `thueSuat` DECIMAL(5, 4) NOT NULL DEFAULT 0.1200,
    `khoLuong` INTEGER NOT NULL DEFAULT 80000,
    `nganKho` INTEGER NOT NULL DEFAULT 25000,
    `danY` INTEGER NOT NULL DEFAULT 72,
    `uyTin` INTEGER NOT NULL DEFAULT 50,
    `loaiDiaHinh` ENUM('SONG', 'DONG_BANG', 'NUI', 'RUNG', 'BIEN', 'HO', 'SA_MAC', 'DOI') NOT NULL DEFAULT 'DONG_BANG',
    `trangThaiAnNinh` ENUM('HOA_BINH', 'CANH_BAO', 'CHIEN_TRANH') NOT NULL DEFAULT 'HOA_BINH',
    `chau` VARCHAR(40) NOT NULL DEFAULT 'TU_LE',
    `loaiDiaDiem` ENUM('DO_THANH', 'THANH_TRI', 'QUAN_AI', 'CANG_THI') NOT NULL DEFAULT 'THANH_TRI',
    `hienNhan` BOOLEAN NOT NULL DEFAULT false,
    `mauDanhDau` VARCHAR(20) NULL,
    `toaDoX` DOUBLE NOT NULL,
    `toaDoY` DOUBLE NOT NULL,
    `aiTuTri` BOOLEAN NOT NULL DEFAULT true,
    `phongCachAI` ENUM('CAN_TRONG', 'NHAN_DUC', 'THAM_VONG', 'THUC_DUNG') NOT NULL DEFAULT 'CAN_TRONG',
    `ngayHienTai` INTEGER NOT NULL DEFAULT 1,
    `lastTickAt` DATETIME(3) NULL,
    `capDoThanh` INTEGER NOT NULL DEFAULT 1,
    `kinhNghiemThanh` INTEGER NOT NULL DEFAULT 0,
    `thuNhapNam` INTEGER NOT NULL DEFAULT 0,
    `sanLuongGio` INTEGER NOT NULL DEFAULT 0,
    `doPhonVinh` INTEGER NOT NULL DEFAULT 55,
    `triAn` INTEGER NOT NULL DEFAULT 70,
    `phongThu` INTEGER NOT NULL DEFAULT 100,
    `haoPhongThu` INTEGER NOT NULL DEFAULT 0,
    `haoHoanThanhAt` DATETIME(3) NULL,
    `pheId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Thanh_slug_key`(`slug`),
    UNIQUE INDEX `Thanh_ten_key`(`ten`),
    INDEX `Thanh_loaiDiaHinh_idx`(`loaiDiaHinh`),
    INDEX `Thanh_trangThaiAnNinh_idx`(`trangThaiAnNinh`),
    INDEX `Thanh_chau_idx`(`chau`),
    INDEX `Thanh_aiTuTri_idx`(`aiTuTri`),
    INDEX `Thanh_pheId_idx`(`pheId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 18 loại tài nguyên: 5 chính, 5 phụ và 8 hiếm
CREATE TABLE `ThanhTaiNguyen` (
    `thanhId` INTEGER NOT NULL,
    `loai` ENUM('LUA_GAO', 'GO', 'DA', 'SAT', 'CA', 'VAI', 'MUOI', 'DUOC_LIEU', 'GIA_SUC', 'DO_GOM', 'NGOC_TRAI', 'HAI_SAN_QUY', 'DA_QUY', 'NGOC_BICH', 'TO_LUA_QUY', 'TRAM_HUONG', 'NGUA_THIEN_LY', 'HUYEN_SAT') NOT NULL,
    `soLuong` INTEGER NOT NULL DEFAULT 0,
    `tongDaTao` INTEGER NOT NULL DEFAULT 0,
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ThanhTaiNguyen_loai_soLuong_idx`(`loai`, `soLuong`),
    PRIMARY KEY (`thanhId`, `loai`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 30 loại công trình, mỗi loại tối đa cấp 20 do ứng dụng kiểm soát
CREATE TABLE `CongTrinh` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `thanhId` INTEGER NOT NULL,
    `loai` ENUM('NONG_TRAI', 'TRAI_GO', 'MO_DA', 'MO_SAT', 'BEN_CA', 'PHUONG_DET', 'RUONG_MUOI', 'THAO_DUOC_VIEN', 'TRANG_TRAI', 'LO_GOM', 'CHO', 'KHO_LON', 'KHU_DAN_CU', 'THUY_LOI', 'CANG_THI', 'HOC_PHU', 'TUONG_THANH', 'PHU_THAI_THU', 'NHA_DAN', 'LAU_DAI', 'QUAN_AN', 'TUU_QUAN', 'XUONG_REN', 'DOANH_TRAI', 'CHUONG_NGUA', 'Y_QUAN', 'DICH_TRAM', 'THAP_CANH', 'KHO_VU_KHI', 'XUONG_CONG_THANH') NOT NULL,
    `capDo` INTEGER NOT NULL DEFAULT 1,
    `tongDauTu` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `CongTrinh_thanhId_loai_key`(`thanhId`, `loai`),
    INDEX `CongTrinh_thanhId_capDo_idx`(`thanhId`, `capDo`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `ThueNam` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `thanhId` INTEGER NOT NULL,
    `nam` INTEGER NOT NULL,
    `thuNhapTinhThue` INTEGER NOT NULL,
    `thuePhaiNop` INTEGER NOT NULL,
    `thueDaNop` INTEGER NOT NULL DEFAULT 0,
    `trangThai` ENUM('CHO_THU', 'DA_THU') NOT NULL DEFAULT 'CHO_THU',
    `danhGiaAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `thuAt` DATETIME(3) NULL,

    UNIQUE INDEX `ThueNam_thanhId_nam_key`(`thanhId`, `nam`),
    INDEX `ThueNam_nam_trangThai_idx`(`nam`, `trangThai`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `NhatKyTaiNguyen` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `thanhId` INTEGER NOT NULL,
    `mocGio` DATETIME(3) NOT NULL,
    `mua` INTEGER NOT NULL,
    `nam` INTEGER NOT NULL,
    `sanLuong` JSON NOT NULL,
    `thuNhap` INTEGER NOT NULL,
    `tangDanSo` INTEGER NOT NULL,
    `vatPhamHiem` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `NhatKyTaiNguyen_thanhId_mocGio_key`(`thanhId`, `mocGio`),
    INDEX `NhatKyTaiNguyen_mocGio_idx`(`mocGio`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ThanhAssignment` (
    `userId` VARCHAR(191) NOT NULL,
    `thanhId` INTEGER NOT NULL,
    `role` ENUM('GOVERNOR', 'DISTRICT_MAGISTRATE', 'VILLAGE_HEAD', 'OBSERVER') NOT NULL DEFAULT 'GOVERNOR',
    `active` BOOLEAN NOT NULL DEFAULT true,
    `claimedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ThanhAssignment_thanhId_active_idx`(`thanhId`, `active`),
    PRIMARY KEY (`userId`, `thanhId`, `role`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TauChuong` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `thanhId` INTEGER NOT NULL,
    `authorId` VARCHAR(191) NOT NULL,
    `reviewerId` VARCHAR(191) NULL,
    `tieuDe` VARCHAR(180) NOT NULL,
    `noiDung` TEXT NOT NULL,
    `mucDo` ENUM('THUONG', 'QUAN_TRONG', 'KHAN_CAP') NOT NULL DEFAULT 'THUONG',
    `trangThai` ENUM('CHO_XU_LY', 'DA_CHAP_THUAN', 'BI_TU_CHOI', 'CAN_BO_SUNG') NOT NULL DEFAULT 'CHO_XU_LY',
    `duKienXuLy` DATETIME(3) NOT NULL,
    `phanHoiTrieuDinh` TEXT NULL,
    `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewedAt` DATETIME(3) NULL,

    INDEX `TauChuong_trangThai_duKienXuLy_idx`(`trangThai`, `duKienXuLy`),
    INDEX `TauChuong_thanhId_submittedAt_idx`(`thanhId`, `submittedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EventLog` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `thanhId` INTEGER NULL,
    `loai` VARCHAR(80) NOT NULL,
    `tieuDe` VARCHAR(180) NOT NULL,
    `noiDung` TEXT NOT NULL,
    `mucDo` VARCHAR(20) NOT NULL DEFAULT 'info',
    `visibility` ENUM('PUBLIC', 'CITY_ONLY', 'COURT_ONLY') NOT NULL DEFAULT 'PUBLIC',
    `metadata` JSON NULL,
    `ngayTheGioi` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EventLog_thanhId_createdAt_idx`(`thanhId`, `createdAt`),
    INDEX `EventLog_visibility_createdAt_idx`(`visibility`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DailySnapshot` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `thanhId` INTEGER NOT NULL,
    `ngayTheGioi` INTEGER NOT NULL,
    `danSo` INTEGER NOT NULL,
    `khoLuong` INTEGER NOT NULL,
    `nganKho` INTEGER NOT NULL,
    `danY` INTEGER NOT NULL,
    `thueSuat` DECIMAL(5, 4) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `DailySnapshot_createdAt_idx`(`createdAt`),
    UNIQUE INDEX `DailySnapshot_thanhId_ngayTheGioi_key`(`thanhId`, `ngayTheGioi`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WorldState` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `ngayHienTai` INTEGER NOT NULL DEFAULT 1,
    `lastTickAt` DATETIME(3) NULL,
    `nextTickAt` DATETIME(3) NULL,
    `isTickRunning` BOOLEAN NOT NULL DEFAULT false,
    `kinhTeBatDauAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `kinhTeLastAt` DATETIME(3) NULL,
    `kinhTeDangChay` BOOLEAN NOT NULL DEFAULT false,
    `namKinhTe` INTEGER NOT NULL DEFAULT 1,
    `muaKinhTe` INTEGER NOT NULL DEFAULT 1,
    `quocKho` INTEGER NOT NULL DEFAULT 0,
    `mauSacChau` JSON NULL,
    `timeSkipRunning` BOOLEAN NOT NULL DEFAULT false,
    `totalSkippedHours` INTEGER NOT NULL DEFAULT 0,
    `lastSkippedAt` DATETIME(3) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Phe` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `slug` VARCHAR(80) NOT NULL,
    `ten` VARCHAR(120) NOT NULL,
    `tenChuCong` VARCHAR(120) NOT NULL,
    `mauChinh` VARCHAR(20) NOT NULL DEFAULT '#b8403a',
    `mauPhu` VARCHAR(20) NOT NULL DEFAULT '#e8c879',
    `bieuTuong` VARCHAR(12) NOT NULL DEFAULT '漢',
    `moTa` VARCHAR(500) NULL,
    `nganKho` INTEGER NOT NULL DEFAULT 30000,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `Phe_slug_key`(`slug`),
    UNIQUE INDEX `Phe_ten_key`(`ten`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `QuanHeNgoaiGiao` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `pheNguonId` INTEGER NOT NULL,
    `pheDichId` INTEGER NOT NULL,
    `quanHe` ENUM('DONG_MINH', 'TRUNG_LAP', 'THU_DICH') NOT NULL DEFAULT 'TRUNG_LAP',
    `choMuonQuan` BOOLEAN NOT NULL DEFAULT false,
    `ghiChu` VARCHAR(500) NULL,
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `QuanHeNgoaiGiao_pheNguonId_pheDichId_key`(`pheNguonId`, `pheDichId`),
    INDEX `QuanHeNgoaiGiao_quanHe_idx`(`quanHe`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `DaoQuan` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `thanhId` INTEGER NOT NULL,
    `binhChung` ENUM('BO_BINH', 'THUONG_BINH', 'CUNG_THU', 'NO_BINH', 'KY_BINH', 'KY_XA', 'THUY_BINH', 'CONG_THANH', 'HO_VE') NOT NULL,
    `soLuong` INTEGER NOT NULL DEFAULT 0,
    `capDo` INTEGER NOT NULL DEFAULT 1,
    `tinhNhue` INTEGER NOT NULL DEFAULT 20,
    `siKhi` INTEGER NOT NULL DEFAULT 70,
    `trangBi` INTEGER NOT NULL DEFAULT 55,
    `dangThuThanh` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `DaoQuan_thanhId_binhChung_capDo_key`(`thanhId`, `binhChung`, `capDo`),
    INDEX `DaoQuan_thanhId_binhChung_idx`(`thanhId`, `binhChung`),
    INDEX `DaoQuan_thanhId_soLuong_idx`(`thanhId`, `soLuong`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `TuongLinh` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `thanhId` INTEGER NOT NULL,
    `ten` VARCHAR(120) NOT NULL,
    `capDo` INTEGER NOT NULL DEFAULT 1,
    `thongLinh` INTEGER NOT NULL DEFAULT 55,
    `muuLuoc` INTEGER NOT NULL DEFAULT 55,
    `triLuc` INTEGER NOT NULL DEFAULT 55,
    `trungThanh` INTEGER NOT NULL DEFAULT 70,
    `soTruong` ENUM('BO_BINH', 'THUONG_BINH', 'CUNG_THU', 'NO_BINH', 'KY_BINH', 'KY_XA', 'THUY_BINH', 'CONG_THANH', 'HO_VE') NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    INDEX `TuongLinh_thanhId_thongLinh_idx`(`thanhId`, `thongLinh`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `HanhQuan` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `thanhXuatPhatId` INTEGER NOT NULL,
    `thanhDichId` INTEGER NULL,
    `tuongLinhId` INTEGER NULL,
    `quanDoanId` INTEGER NULL,
    `nhiemVu` ENUM('HANH_QUAN', 'DONG_QUAN', 'THU_THANH', 'CONG_THANH', 'VIEN_TRO', 'DO_THAM') NOT NULL,
    `trangThai` ENUM('CHUAN_BI', 'DANG_DI', 'DA_DEN', 'GIAO_TRANH', 'HOAN_TAT', 'HUY') NOT NULL DEFAULT 'CHUAN_BI',
    `quanSo` JSON NOT NULL,
    `luongThao` INTEGER NOT NULL,
    `khoangCach` DOUBLE NOT NULL,
    `tocDo` DOUBLE NOT NULL,
    `tuyenDuong` VARCHAR(240) NOT NULL,
    `ghiChu` VARCHAR(500) NULL,
    `chienLuocTuyen` VARCHAR(40) NOT NULL DEFAULT 'NHANH_NHAT',
    `tienDo` DOUBLE NOT NULL DEFAULT 0,
    `khoiHanhAt` DATETIME(3) NOT NULL,
    `denNoiAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    INDEX `HanhQuan_trangThai_denNoiAt_idx`(`trangThai`, `denNoiAt`),
    INDEX `HanhQuan_thanhXuatPhatId_createdAt_idx`(`thanhXuatPhatId`, `createdAt`),
    INDEX `HanhQuan_quanDoanId_trangThai_idx`(`quanDoanId`, `trangThai`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `QuanDoan` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `thanhId` INTEGER NOT NULL,
    `ten` VARCHAR(120) NOT NULL,
    `maHieu` VARCHAR(40) NOT NULL,
    `chuTuongId` INTEGER NULL,
    `phoTuongId` INTEGER NULL,
    `quanSuId` INTEGER NULL,
    `trangThai` VARCHAR(40) NOT NULL DEFAULT 'DONG_QUAN',
    `kyLuat` INTEGER NOT NULL DEFAULT 55,
    `phoiHop` INTEGER NOT NULL DEFAULT 35,
    `quyTacTuXu` JSON NULL,
    `lenhCho` JSON NULL,
    `tapKetBatDauAt` DATETIME(3) NULL,
    `sanSangAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `QuanDoan_thanhId_ten_key`(`thanhId`, `ten`),
    UNIQUE INDEX `QuanDoan_thanhId_maHieu_key`(`thanhId`, `maHieu`),
    INDEX `QuanDoan_thanhId_trangThai_idx`(`thanhId`, `trangThai`),
    INDEX `QuanDoan_chuTuongId_idx`(`chuTuongId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `BienCheQuanDoan` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `quanDoanId` INTEGER NOT NULL,
    `daoQuanId` INTEGER NOT NULL,
    `soLuong` INTEGER NOT NULL,
    `viTri` VARCHAR(40) NOT NULL DEFAULT 'TRUNG_QUAN',
    `uuTien` INTEGER NOT NULL DEFAULT 50,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `BienCheQuanDoan_quanDoanId_daoQuanId_key`(`quanDoanId`, `daoQuanId`),
    INDEX `BienCheQuanDoan_daoQuanId_idx`(`daoQuanId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `TuyenDuong` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `thanhAId` INTEGER NOT NULL,
    `thanhBId` INTEGER NOT NULL,
    `ten` VARCHAR(180) NOT NULL,
    `capDo` INTEGER NOT NULL DEFAULT 1,
    `trangThai` ENUM('DANG_XAY','MO','DONG') NOT NULL DEFAULT 'DANG_XAY',
    `khoangCach` DOUBLE NOT NULL,
    `tocDoBonus` DOUBLE NOT NULL DEFAULT 0.12,
    `chiPhi` INTEGER NOT NULL,
    `hoanThanhAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    UNIQUE INDEX `TuyenDuong_thanhAId_thanhBId_key`(`thanhAId`,`thanhBId`),
    INDEX `TuyenDuong_trangThai_hoanThanhAt_idx`(`trangThai`,`hoanThanhAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `BaoCaoDoTham` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `thanhXuatPhatId` INTEGER NOT NULL,
    `thanhMucTieuId` INTEGER NOT NULL,
    `doChinhXac` INTEGER NOT NULL,
    `noiDung` JSON NOT NULL,
    `phatHien` BOOLEAN NOT NULL DEFAULT false,
    `hetHanAt` DATETIME(3) NOT NULL,
    `sanSangAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `BaoCaoDoTham_thanhXuatPhatId_createdAt_idx`(`thanhXuatPhatId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `TranDanh` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ten` VARCHAR(180) NOT NULL,
    `thanhTanCongId` INTEGER NULL,
    `thanhPhongThuId` INTEGER NULL,
    `lyDo` VARCHAR(500) NOT NULL,
    `diaHinh` ENUM('SONG', 'DONG_BANG', 'NUI', 'RUNG', 'BIEN', 'HO', 'SA_MAC', 'DOI') NOT NULL,
    `thoiTiet` VARCHAR(40) NOT NULL DEFAULT 'QUANG_DANG',
    `tranDiaTanCong` VARCHAR(40) NOT NULL DEFAULT 'CAN_THAN',
    `tranDiaPhongThu` VARCHAR(40) NOT NULL DEFAULT 'CO_THU',
    `trangThai` ENUM('DU_KIEN', 'DANG_DIEN_RA', 'DA_KET_THUC', 'DA_HUY') NOT NULL DEFAULT 'DU_KIEN',
    `cheDo` ENUM('NGAU_NHIEN', 'ADMIN_CHON') NOT NULL DEFAULT 'NGAU_NHIEN',
    `lucLuongTanCong` JSON NOT NULL,
    `lucLuongPhongThu` JSON NOT NULL,
    `vienTroTanCong` JSON NULL,
    `vienTroPhongThu` JSON NULL,
    `luongThaoTanCong` INTEGER NOT NULL,
    `luongThaoPhongThu` INTEGER NOT NULL,
    `tiLeTanCong` DOUBLE NOT NULL DEFAULT 50,
    `diemTanCong` DOUBLE NOT NULL DEFAULT 0,
    `diemPhongThu` DOUBLE NOT NULL DEFAULT 0,
    `ketQua` VARCHAR(40) NULL,
    `pheThang` VARCHAR(160) NULL,
    `cuonNgauNhien` DOUBLE NULL,
    `baoCao` JSON NULL,
    `adminCanThiep` BOOLEAN NOT NULL DEFAULT false,
    `nguoiPhanXu` VARCHAR(120) NULL,
    `giaiDoan` VARCHAR(40) NOT NULL DEFAULT 'CHUAN_BI',
    `congKichAt` DATETIME(3) NULL,
    `thoiGianChuanBiGio` DOUBLE NOT NULL DEFAULT 0.25,
    `thoiGianHanhQuanGio` DOUBLE NOT NULL DEFAULT 0,
    `lucLuongDaXuatPhat` BOOLEAN NOT NULL DEFAULT false,
    `hanhQuanTanCongId` INTEGER NULL,
    `batDauAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `ketThucAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    INDEX `TranDanh_trangThai_batDauAt_idx`(`trangThai`, `batDauAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `AdminAuditLog` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` VARCHAR(191) NOT NULL,
    `hanhDong` VARCHAR(100) NOT NULL,
    `doiTuong` VARCHAR(120) NOT NULL,
    `doiTuongId` VARCHAR(80) NULL,
    `chiTiet` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `AdminAuditLog_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `AdminAuditLog_hanhDong_createdAt_idx`(`hanhDong`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Thanh` ADD CONSTRAINT `Thanh_pheId_fkey` FOREIGN KEY (`pheId`) REFERENCES `Phe`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `QuanHeNgoaiGiao` ADD CONSTRAINT `QuanHeNgoaiGiao_pheNguonId_fkey` FOREIGN KEY (`pheNguonId`) REFERENCES `Phe`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `QuanHeNgoaiGiao` ADD CONSTRAINT `QuanHeNgoaiGiao_pheDichId_fkey` FOREIGN KEY (`pheDichId`) REFERENCES `Phe`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `DaoQuan` ADD CONSTRAINT `DaoQuan_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `TuongLinh` ADD CONSTRAINT `TuongLinh_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `HanhQuan` ADD CONSTRAINT `HanhQuan_thanhXuatPhatId_fkey` FOREIGN KEY (`thanhXuatPhatId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `HanhQuan` ADD CONSTRAINT `HanhQuan_thanhDichId_fkey` FOREIGN KEY (`thanhDichId`) REFERENCES `Thanh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `HanhQuan` ADD CONSTRAINT `HanhQuan_tuongLinhId_fkey` FOREIGN KEY (`tuongLinhId`) REFERENCES `TuongLinh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `HanhQuan` ADD CONSTRAINT `HanhQuan_quanDoanId_fkey` FOREIGN KEY (`quanDoanId`) REFERENCES `QuanDoan`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `QuanDoan` ADD CONSTRAINT `QuanDoan_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `QuanDoan` ADD CONSTRAINT `QuanDoan_chuTuongId_fkey` FOREIGN KEY (`chuTuongId`) REFERENCES `TuongLinh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `QuanDoan` ADD CONSTRAINT `QuanDoan_phoTuongId_fkey` FOREIGN KEY (`phoTuongId`) REFERENCES `TuongLinh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `BienCheQuanDoan` ADD CONSTRAINT `BienCheQuanDoan_quanDoanId_fkey` FOREIGN KEY (`quanDoanId`) REFERENCES `QuanDoan`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `BienCheQuanDoan` ADD CONSTRAINT `BienCheQuanDoan_daoQuanId_fkey` FOREIGN KEY (`daoQuanId`) REFERENCES `DaoQuan`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `TuyenDuong` ADD CONSTRAINT `TuyenDuong_thanhAId_fkey` FOREIGN KEY (`thanhAId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `TuyenDuong` ADD CONSTRAINT `TuyenDuong_thanhBId_fkey` FOREIGN KEY (`thanhBId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `BaoCaoDoTham` ADD CONSTRAINT `BaoCaoDoTham_thanhXuatPhatId_fkey` FOREIGN KEY (`thanhXuatPhatId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `BaoCaoDoTham` ADD CONSTRAINT `BaoCaoDoTham_thanhMucTieuId_fkey` FOREIGN KEY (`thanhMucTieuId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `TranDanh` ADD CONSTRAINT `TranDanh_thanhTanCongId_fkey` FOREIGN KEY (`thanhTanCongId`) REFERENCES `Thanh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `TranDanh` ADD CONSTRAINT `TranDanh_thanhPhongThuId_fkey` FOREIGN KEY (`thanhPhongThuId`) REFERENCES `Thanh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `AdminAuditLog` ADD CONSTRAINT `AdminAuditLog_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ThanhAssignment` ADD CONSTRAINT `ThanhAssignment_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `ThanhTaiNguyen` ADD CONSTRAINT `ThanhTaiNguyen_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `CongTrinh` ADD CONSTRAINT `CongTrinh_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `ThueNam` ADD CONSTRAINT `ThueNam_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `NhatKyTaiNguyen` ADD CONSTRAINT `NhatKyTaiNguyen_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ThanhAssignment` ADD CONSTRAINT `ThanhAssignment_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TauChuong` ADD CONSTRAINT `TauChuong_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TauChuong` ADD CONSTRAINT `TauChuong_authorId_fkey` FOREIGN KEY (`authorId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TauChuong` ADD CONSTRAINT `TauChuong_reviewerId_fkey` FOREIGN KEY (`reviewerId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EventLog` ADD CONSTRAINT `EventLog_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DailySnapshot` ADD CONSTRAINT `DailySnapshot_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
