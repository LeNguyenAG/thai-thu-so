-- THAI THU SO v1.4.1 - TIEN TE VA QUOC KHO HOANG GIA
-- update.cmd tu dong chay Prisma db push; tep nay chi dung khi nang cap thu cong.

ALTER TABLE `Thanh`
  ADD COLUMN IF NOT EXISTS `vang` INTEGER NOT NULL DEFAULT 250 AFTER `nganKho`;

ALTER TABLE `WorldState`
  ADD COLUMN IF NOT EXISTS `quocKhoVang` INTEGER NOT NULL DEFAULT 2500 AFTER `quocKho`,
  ADD COLUMN IF NOT EXISTS `vatPhamHoangGia` JSON NULL AFTER `quocKhoVang`,
  ADD COLUMN IF NOT EXISTS `namThueHoangGia` INTEGER NOT NULL DEFAULT 1 AFTER `vatPhamHoangGia`,
  ADD COLUMN IF NOT EXISTS `muaThueHoangGia` INTEGER NOT NULL DEFAULT 1 AFTER `namThueHoangGia`;

UPDATE `Thanh`
SET `vang` = 1200, `mauDanhDau` = '#d6a83f', `loaiDiaDiem` = 'DO_THANH'
WHERE `slug` = 'tuong-duong';

UPDATE `WorldState`
SET `vatPhamHoangGia` = COALESCE(
  `vatPhamHoangGia`,
  JSON_OBJECT('VAI', 20000, 'TO_LUA_QUY', 2500, 'NGOC_TRAI', 800, 'DA_QUY', 500, 'NGOC_BICH', 500)
)
WHERE `id` = 1;
