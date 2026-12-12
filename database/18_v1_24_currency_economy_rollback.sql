ALTER TABLE `NhatKyTaiNguyen`
  DROP COLUMN IF EXISTS `nguyenLieuTienTe`,
  DROP COLUMN IF EXISTS `vangLuyen`,
  DROP COLUMN IF EXISTS `bacDuc`;

ALTER TABLE `WorldState`
  DROP COLUMN IF EXISTS `tienTeDaChuanHoa`;
