-- Phase 1 (v1.34.0): Bo sung index hieu nang, khoa ngoai daoquan va dong bo khoLuong <-> LUA_GAO
-- Tuong thich MySQL Workbench (tu dong chon DB, an toan khi chay lai nhieu lan, tranh loi Safe Update Mode).

USE `thai_thu_so`;

-- 1. Tang toc truy van EventLog (AI & lich su lien minh)
SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `eventlog` ADD INDEX `EventLog_loai_ngayTheGioi_idx` (`loai`, `ngayTheGioi`)', 'SELECT 1')
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'eventlog' AND INDEX_NAME = 'EventLog_loai_ngayTheGioi_idx');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `eventlog` ADD INDEX `EventLog_loai_createdAt_idx` (`loai`, `createdAt`)', 'SELECT 1')
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'eventlog' AND INDEX_NAME = 'EventLog_loai_createdAt_idx');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

-- 2. Tang toc truy van hanh quan vien tro theo thanh dich
SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `hanhquan` ADD INDEX `HanhQuan_thanhDichId_nhiemVu_trangThai_idx` (`thanhDichId`, `nhiemVu`, `trangThai`)', 'SELECT 1')
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'hanhquan' AND INDEX_NAME = 'HanhQuan_thanhDichId_nhiemVu_trangThai_idx');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

-- 3. Tang toc truy van tran danh theo lenh hanh quan & loi cau vien
SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `trandanh` ADD INDEX `TranDanh_hanhQuanTanCongId_idx` (`hanhQuanTanCongId`)', 'SELECT 1')
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'trandanh' AND INDEX_NAME = 'TranDanh_hanhQuanTanCongId_idx');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `trandanh` ADD INDEX `TranDanh_trangThai_daGuiCauVien_idx` (`trangThai`, `daGuiCauVien`)', 'SELECT 1')
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'trandanh' AND INDEX_NAME = 'TranDanh_trangThai_daGuiCauVien_idx');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

-- 4. Dong bo khoa ngoai daoquan -> thanh & dong bo khoLuong <-> LUA_GAO (tam tat Safe Update Mode)
SET @OLD_SQL_SAFE_UPDATES := @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

DELETE FROM `daoquan`
WHERE `thanhId` NOT IN (SELECT `id` FROM `thanh`);

SET @tts_sql := (SELECT IF(COUNT(*) = 0,
  'ALTER TABLE `daoquan` ADD CONSTRAINT `DaoQuan_thanhId_fkey` FOREIGN KEY (`thanhId`) REFERENCES `thanh` (`id`) ON DELETE CASCADE ON UPDATE CASCADE', 'SELECT 1')
  FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'daoquan' AND CONSTRAINT_NAME = 'DaoQuan_thanhId_fkey');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

UPDATE `thanh` t
JOIN `thanhtainguyen` tn ON tn.`thanhId` = t.`id` AND tn.`loai` = 'LUA_GAO'
SET t.`khoLuong` = GREATEST(0, tn.`soLuong`);

SET SQL_SAFE_UPDATES = @OLD_SQL_SAFE_UPDATES;
