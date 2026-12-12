-- Migration tham khảo v1.23.0. Bộ cập nhật chính thức dùng `prisma db push`.
ALTER TABLE `KhoQuanKhi`
  ADD COLUMN `khuVuc` VARCHAR(40) NULL,
  ADD COLUMN `phienBan` INTEGER NULL,
  ADD COLUMN `namHetHan` INTEGER NULL,
  ADD INDEX `KhoQuanKhi_khuVuc_phienBan_namHetHan_idx` (`khuVuc`, `phienBan`, `namHetHan`);

ALTER TABLE `TuyenDuong`
  ADD COLUMN `phienBanLoTrinh` INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN `khuVucAnhHuong` VARCHAR(40) NULL,
  ADD COLUMN `lyDoThayDoi` VARCHAR(240) NULL,
  ADD COLUMN `namMoLai` INTEGER NULL;

ALTER TABLE `WorldState` ADD COLUMN `phienBanDiaDo` JSON NULL;
