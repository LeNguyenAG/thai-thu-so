-- Rollback Phase 1 (v1.34.0): Go index hieu nang va khoa ngoai bo sung
USE `thai_thu_so`;

SET @tts_sql := (SELECT IF(COUNT(*) > 0,
  'ALTER TABLE `daoquan` DROP FOREIGN KEY `DaoQuan_thanhId_fkey`', 'SELECT 1')
  FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'daoquan' AND CONSTRAINT_NAME = 'DaoQuan_thanhId_fkey');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

SET @tts_sql := (SELECT IF(COUNT(*) > 0,
  'ALTER TABLE `trandanh` DROP INDEX `TranDanh_hanhQuanTanCongId_idx`', 'SELECT 1')
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'trandanh' AND INDEX_NAME = 'TranDanh_hanhQuanTanCongId_idx');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

SET @tts_sql := (SELECT IF(COUNT(*) > 0,
  'ALTER TABLE `trandanh` DROP INDEX `TranDanh_trangThai_daGuiCauVien_idx`', 'SELECT 1')
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'trandanh' AND INDEX_NAME = 'TranDanh_trangThai_daGuiCauVien_idx');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

SET @tts_sql := (SELECT IF(COUNT(*) > 0,
  'ALTER TABLE `hanhquan` DROP INDEX `HanhQuan_thanhDichId_nhiemVu_trangThai_idx`', 'SELECT 1')
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'hanhquan' AND INDEX_NAME = 'HanhQuan_thanhDichId_nhiemVu_trangThai_idx');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

SET @tts_sql := (SELECT IF(COUNT(*) > 0,
  'ALTER TABLE `eventlog` DROP INDEX `EventLog_loai_ngayTheGioi_idx`', 'SELECT 1')
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'eventlog' AND INDEX_NAME = 'EventLog_loai_ngayTheGioi_idx');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;

SET @tts_sql := (SELECT IF(COUNT(*) > 0,
  'ALTER TABLE `eventlog` DROP INDEX `EventLog_loai_createdAt_idx`', 'SELECT 1')
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'eventlog' AND INDEX_NAME = 'EventLog_loai_createdAt_idx');
PREPARE tts_stmt FROM @tts_sql; EXECUTE tts_stmt; DEALLOCATE PREPARE tts_stmt;
