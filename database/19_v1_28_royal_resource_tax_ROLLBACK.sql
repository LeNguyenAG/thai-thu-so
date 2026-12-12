-- Rollback schema v1.28.0. Phải khôi phục backup database nếu muốn hoàn tác cả giao dịch đã phát sinh.
DROP TABLE IF EXISTS `LichSuQuocKho`;
DROP TABLE IF EXISTS `ThueTaiNguyenNam`;
DROP TABLE IF EXISTS `QuocKhoTaiNguyen`;
DROP TABLE IF EXISTS `ChinhSachThueHoangGia`;
