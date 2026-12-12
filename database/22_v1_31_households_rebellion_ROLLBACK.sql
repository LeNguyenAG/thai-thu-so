-- Hoàn tác schema v1.31.0. Dữ liệu phát sinh chỉ phục hồi chính xác bằng full backup.
DROP TABLE IF EXISTS `TinhTrangDanChung`;
DROP TABLE IF EXISTS `TuyenDinhHoDan`;
ALTER TABLE `DanCuThanh`
  DROP COLUMN `namTuyenDinh`,
  DROP COLUMN `dinhDaTuyenNam`;
