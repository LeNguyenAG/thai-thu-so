USE thai_thu_so;

ALTER TABLE `WorldState`
  ADD COLUMN IF NOT EXISTS `mauSacChau` JSON NULL AFTER `vatPhamHoangGia`;
