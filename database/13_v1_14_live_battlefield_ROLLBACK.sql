DROP TABLE IF EXISTS `HiepTranDanh`;
DROP TABLE IF EXISTS `TranPhapThanh`;
ALTER TABLE `TranDanh`
  DROP INDEX `TranDanh_trangThai_hiepKetThucAt_idx`,
  DROP COLUMN `tieuHaoTichLuy`,
  DROP COLUMN `tinhTrangCongThanh`,
  DROP COLUMN `phuongAnPhongThu`,
  DROP COLUMN `phuongAnTanCong`,
  DROP COLUMN `hiepKetThucAt`,
  DROP COLUMN `hiepToiDa`,
  DROP COLUMN `hiepHienTai`;
