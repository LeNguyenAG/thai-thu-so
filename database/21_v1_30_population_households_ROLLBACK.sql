-- Hoàn tác schema v1.30.0. Dữ liệu đã phát sinh chỉ phục hồi chính xác bằng full backup.
DROP TABLE IF EXISTS `NhatKyDanCu`;
DROP TABLE IF EXISTS `HoDanMau`;
DROP TABLE IF EXISTS `DanCuThanh`;
DROP INDEX `Thanh_aiHoTroKhiVang_idx` ON `Thanh`;
ALTER TABLE `Thanh` DROP COLUMN `aiHoTroKhiVang`;
ALTER TABLE `User` DROP COLUMN `lastActiveAt`;
