-- Thái Thú Số v1.12.0: cân bằng chuyên môn cho dữ liệu mặc định hiện hữu.
-- Không thay đổi schema, khóa, tài khoản hoặc dữ liệu người chơi khác.

UPDATE Thanh
SET chuyenMon = 'HOC_THUAT'
WHERE slug IN ('bac-hai', 'hoi-ke')
  AND chuyenMon = 'HANG_HAI';
