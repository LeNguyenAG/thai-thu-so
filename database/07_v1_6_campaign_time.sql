USE thai_thu_so;

ALTER TABLE `TranDanh`
  ADD COLUMN IF NOT EXISTS `thoiGianHanhQuanGio` DOUBLE NOT NULL DEFAULT 0 AFTER `thoiGianChuanBiGio`,
  ADD COLUMN IF NOT EXISTS `lucLuongDaXuatPhat` BOOLEAN NOT NULL DEFAULT false AFTER `thoiGianHanhQuanGio`,
  ADD COLUMN IF NOT EXISTS `hanhQuanTanCongId` INTEGER NULL AFTER `lucLuongDaXuatPhat`;

ALTER TABLE `WorldState`
  ADD COLUMN IF NOT EXISTS `timeSkipRunning` BOOLEAN NOT NULL DEFAULT false AFTER `mauSacChau`,
  ADD COLUMN IF NOT EXISTS `totalSkippedHours` INTEGER NOT NULL DEFAULT 0 AFTER `timeSkipRunning`,
  ADD COLUMN IF NOT EXISTS `lastSkippedAt` DATETIME(3) NULL AFTER `totalSkippedHours`;
