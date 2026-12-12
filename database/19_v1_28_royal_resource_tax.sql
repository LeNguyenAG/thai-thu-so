-- v1.28.0 · Thuế tài nguyên theo chuyên môn và quốc khố đa tài nguyên.
-- Chạy trên MySQL 8+ sau khi đã backup database và dừng tiến trình world tick.

CREATE TABLE IF NOT EXISTS `ChinhSachThueHoangGia` (
  `id` INTEGER NOT NULL DEFAULT 1,
  `tyLeDoanhThu` DECIMAL(5,4) NOT NULL DEFAULT 0.1200,
  `tyLeTaiNguyen` DECIMAL(5,4) NOT NULL DEFAULT 0.0800,
  `aiTuDieuChinh` BOOLEAN NOT NULL DEFAULT TRUE,
  `nguoiCapNhatId` VARCHAR(191) NULL,
  `lyDoCapNhat` VARCHAR(500) NULL,
  `lanDieuChinhNam` INTEGER NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  INDEX `ChinhSachThueHoangGia_aiTuDieuChinh_idx` (`aiTuDieuChinh`),
  CONSTRAINT `ChinhSachThueHoangGia_nguoiCapNhatId_fkey` FOREIGN KEY (`nguoiCapNhatId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `QuocKhoTaiNguyen` (
  `loai` ENUM('LUA_GAO','GO','DA','SAT','CA','VAI','MUOI','DUOC_LIEU','GIA_SUC','DO_GOM','NGOC_TRAI','HAI_SAN_QUY','DA_QUY','NGOC_BICH','TO_LUA_QUY','TRAM_HUONG','NGUA_THIEN_LY','HUYEN_SAT','BAC_THO','SA_KHOANG_VANG') NOT NULL,
  `soLuong` INTEGER NOT NULL DEFAULT 0,
  `tongDaThu` INTEGER NOT NULL DEFAULT 0,
  `tongDaChi` INTEGER NOT NULL DEFAULT 0,
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`loai`),
  INDEX `QuocKhoTaiNguyen_soLuong_idx` (`soLuong`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ThueTaiNguyenNam` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `thanhId` INTEGER NOT NULL,
  `nam` INTEGER NOT NULL,
  `loai` ENUM('LUA_GAO','GO','DA','SAT','CA','VAI','MUOI','DUOC_LIEU','GIA_SUC','DO_GOM','NGOC_TRAI','HAI_SAN_QUY','DA_QUY','NGOC_BICH','TO_LUA_QUY','TRAM_HUONG','NGUA_THIEN_LY','HUYEN_SAT','BAC_THO','SA_KHOANG_VANG') NOT NULL,
  `sanLuongTinhThue` INTEGER NOT NULL,
  `tyLeApDung` DECIMAL(5,4) NOT NULL,
  `thuePhaiNop` INTEGER NOT NULL,
  `thueDaNop` INTEGER NOT NULL DEFAULT 0,
  `trangThai` ENUM('DA_THU','NO_THUE') NOT NULL DEFAULT 'DA_THU',
  `danhGiaAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `thuAt` DATETIME(3) NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `ThueTaiNguyenNam_thanhId_nam_loai_key` (`thanhId`, `nam`, `loai`),
  INDEX `ThueTaiNguyenNam_nam_trangThai_idx` (`nam`, `trangThai`),
  INDEX `ThueTaiNguyenNam_loai_nam_idx` (`loai`, `nam`),
  CONSTRAINT `ThueTaiNguyenNam_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `LichSuQuocKho` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `userId` VARCHAR(191) NULL,
  `thanhId` INTEGER NULL,
  `thuongVuId` INTEGER NULL,
  `hanhDong` VARCHAR(80) NOT NULL,
  `bienDongBac` INTEGER NOT NULL DEFAULT 0,
  `bienDongVang` INTEGER NOT NULL DEFAULT 0,
  `taiNguyen` JSON NULL,
  `noiDung` VARCHAR(500) NOT NULL,
  `ngayTheGioi` INTEGER NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `LichSuQuocKho_thuongVuId_key` (`thuongVuId`),
  INDEX `LichSuQuocKho_createdAt_idx` (`createdAt`),
  INDEX `LichSuQuocKho_hanhDong_createdAt_idx` (`hanhDong`, `createdAt`),
  INDEX `LichSuQuocKho_thanhId_createdAt_idx` (`thanhId`, `createdAt`),
  CONSTRAINT `LichSuQuocKho_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `LichSuQuocKho_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `Thanh`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `LichSuQuocKho_thuongVuId_fkey` FOREIGN KEY (`thuongVuId`) REFERENCES `ThuongVu`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `ChinhSachThueHoangGia` (`id`, `tyLeDoanhThu`, `tyLeTaiNguyen`, `aiTuDieuChinh`, `createdAt`, `updatedAt`)
VALUES (1, 0.1200, 0.0800, TRUE, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE `id` = VALUES(`id`);

INSERT INTO `QuocKhoTaiNguyen` (`loai`, `soLuong`, `tongDaThu`, `tongDaChi`, `updatedAt`) VALUES
  ('LUA_GAO',0,0,0,NOW(3)),('GO',0,0,0,NOW(3)),('DA',0,0,0,NOW(3)),('SAT',0,0,0,NOW(3)),('CA',0,0,0,NOW(3)),
  ('VAI',0,0,0,NOW(3)),('MUOI',0,0,0,NOW(3)),('DUOC_LIEU',0,0,0,NOW(3)),('GIA_SUC',0,0,0,NOW(3)),('DO_GOM',0,0,0,NOW(3)),
  ('NGOC_TRAI',0,0,0,NOW(3)),('HAI_SAN_QUY',0,0,0,NOW(3)),('DA_QUY',0,0,0,NOW(3)),('NGOC_BICH',0,0,0,NOW(3)),('TO_LUA_QUY',0,0,0,NOW(3)),
  ('TRAM_HUONG',0,0,0,NOW(3)),('NGUA_THIEN_LY',0,0,0,NOW(3)),('HUYEN_SAT',0,0,0,NOW(3)),('BAC_THO',0,0,0,NOW(3)),('SA_KHOANG_VANG',0,0,0,NOW(3))
ON DUPLICATE KEY UPDATE `loai` = VALUES(`loai`);

-- Nhập năm kho phẩm vật cũ vào kho mới, không làm giảm số dư đã có.
UPDATE `QuocKhoTaiNguyen` q CROSS JOIN `WorldState` w SET q.`soLuong` = GREATEST(q.`soLuong`, COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(w.`vatPhamHoangGia`, '$.VAI')) AS UNSIGNED), 0)) WHERE q.`loai` = 'VAI' AND w.`id` = 1;
UPDATE `QuocKhoTaiNguyen` q CROSS JOIN `WorldState` w SET q.`soLuong` = GREATEST(q.`soLuong`, COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(w.`vatPhamHoangGia`, '$.TO_LUA_QUY')) AS UNSIGNED), 0)) WHERE q.`loai` = 'TO_LUA_QUY' AND w.`id` = 1;
UPDATE `QuocKhoTaiNguyen` q CROSS JOIN `WorldState` w SET q.`soLuong` = GREATEST(q.`soLuong`, COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(w.`vatPhamHoangGia`, '$.NGOC_TRAI')) AS UNSIGNED), 0)) WHERE q.`loai` = 'NGOC_TRAI' AND w.`id` = 1;
UPDATE `QuocKhoTaiNguyen` q CROSS JOIN `WorldState` w SET q.`soLuong` = GREATEST(q.`soLuong`, COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(w.`vatPhamHoangGia`, '$.DA_QUY')) AS UNSIGNED), 0)) WHERE q.`loai` = 'DA_QUY' AND w.`id` = 1;
UPDATE `QuocKhoTaiNguyen` q CROSS JOIN `WorldState` w SET q.`soLuong` = GREATEST(q.`soLuong`, COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(w.`vatPhamHoangGia`, '$.NGOC_BICH')) AS UNSIGNED), 0)) WHERE q.`loai` = 'NGOC_BICH' AND w.`id` = 1;
