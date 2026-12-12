-- Hoàn tác schema v1.13.0. Khuyến nghị dùng bản backup tự động của updater.
DROP TABLE IF EXISTS `KhaiBaoXepHang`;
DROP TABLE IF EXISTS `NhiemKyQuanChuc`;
DROP TABLE IF EXISTS `QuanChuc`;
DROP TABLE IF EXISTS `KhaiThacDiem`;
DROP TABLE IF EXISTS `DiemChienLuoc`;

UPDATE `Thanh` SET `phongCachAI`='CAN_TRONG' WHERE `phongCachAI` IN ('CHIEN_LUOC','HOC_GIA');
UPDATE `Thanh` SET `phongCachAI`='THUC_DUNG' WHERE `phongCachAI`='THUONG_GIA';
UPDATE `Thanh` SET `phongCachAI`='THAM_VONG' WHERE `phongCachAI`='DOC_DOAN';
ALTER TABLE `Thanh`
  MODIFY `phongCachAI` ENUM('CAN_TRONG','NHAN_DUC','THAM_VONG','THUC_DUNG') NOT NULL DEFAULT 'CAN_TRONG';
