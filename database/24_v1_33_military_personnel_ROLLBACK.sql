DROP TABLE IF EXISTS `NhatKyQuanNgu`;
DROP TABLE IF EXISTS `QuanHeTuongLinh`;
DROP INDEX `DaoQuan_thanhId_thuongBinh_idx` ON `DaoQuan`;
DROP INDEX `TuongLinh_thanhId_trungThanh_thamVong_idx` ON `TuongLinh`;
ALTER TABLE `DaoQuan` DROP COLUMN `thuongBinh`, DROP COLUMN `tuTranTichLuy`, DROP COLUMN `daoNguTichLuy`;
ALTER TABLE `TuongLinh` DROP COLUMN `thamVong`, DROP COLUMN `uyTinQuanDoi`, DROP COLUMN `chienCong`, DROP COLUMN `thatBai`;
