-- v1.24.0 · Kinh tế kim ngân. Prisma db push là đường nâng cấp chính;
-- tệp này dành cho quản trị viên muốn kiểm tra/chạy SQL thủ công trên MySQL 8+.
ALTER TABLE `WorldState`
  MODIFY COLUMN `quocKhoVang` INTEGER NOT NULL DEFAULT 2500,
  ADD COLUMN IF NOT EXISTS `tienTeDaChuanHoa` BOOLEAN NOT NULL DEFAULT FALSE AFTER `quocKhoVang`;

ALTER TABLE `NhatKyTaiNguyen`
  ADD COLUMN IF NOT EXISTS `bacDuc` INTEGER NOT NULL DEFAULT 0 AFTER `thuNhap`,
  ADD COLUMN IF NOT EXISTS `vangLuyen` INTEGER NOT NULL DEFAULT 0 AFTER `bacDuc`,
  ADD COLUMN IF NOT EXISTS `nguyenLieuTienTe` JSON NULL AFTER `vangLuyen`;

-- Không UPDATE vàng ở đây. Backend chỉ sửa đúng sentinel 10.000 một lần rồi đánh dấu,
-- nhờ vậy số vàng hợp lệ do người chơi kiếm được không bị ghi đè.
