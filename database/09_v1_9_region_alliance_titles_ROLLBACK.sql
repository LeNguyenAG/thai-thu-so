-- Chỉ dùng khi không có database backup. Updater ưu tiên phục hồi toàn bộ mysqldump.
START TRANSACTION;
DROP TABLE IF EXISTS `QuanHeVung`;
DROP TABLE IF EXISTS `TuocVi`;
ALTER TABLE `Thanh` DROP INDEX `Thanh_vungKiemSoat_idx`, DROP COLUMN `vungKiemSoat`;
UPDATE `Phe` SET `ten`='Tào Ngụy', `tenChuCong`='Tào Tháo', `moTa`='Quân phục lam thẫm, trọng kỷ luật và kỵ binh.' WHERE `slug`='tao-nguy';
UPDATE `Phe` SET `ten`='Thục Hán', `tenChuCong`='Lưu Bị', `moTa`='Cờ đỏ viền vàng của các thành phía tây.' WHERE `slug`='thuc-han';
UPDATE `Phe` SET `ten`='Đông Ngô', `tenChuCong`='Tôn Quyền', `moTa`='Quân sắc lục lam, thạo thủy chiến và vận tải sông.' WHERE `slug`='dong-ngo';
COMMIT;
