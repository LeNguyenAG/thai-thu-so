ALTER TABLE `WorldState` DROP COLUMN `phienBanDiaDo`;
ALTER TABLE `TuyenDuong` DROP COLUMN `namMoLai`, DROP COLUMN `lyDoThayDoi`, DROP COLUMN `khuVucAnhHuong`, DROP COLUMN `phienBanLoTrinh`;
ALTER TABLE `KhoQuanKhi` DROP INDEX `KhoQuanKhi_khuVuc_phienBan_namHetHan_idx`, DROP COLUMN `namHetHan`, DROP COLUMN `phienBan`, DROP COLUMN `khuVuc`;
