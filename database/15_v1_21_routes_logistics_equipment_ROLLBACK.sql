DROP TABLE IF EXISTS `CapPhatQuanKhi`;
DROP TABLE IF EXISTS `KhoQuanKhi`;
DROP TABLE IF EXISTS `TraiQuanDuong`;
ALTER TABLE `TuyenDuong` DROP COLUMN `mucNguyHiem`, DROP COLUMN `diaHinh`, DROP COLUMN `loaiDuong`;
ALTER TABLE `HanhQuan` DROP COLUMN `tinhTrang`, DROP COLUMN `quanNhu`, DROP COLUMN `loTrinh`;
