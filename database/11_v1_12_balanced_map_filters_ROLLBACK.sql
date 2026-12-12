-- Chỉ dùng khi cần hoàn tác riêng migration dữ liệu v1.12.0.
-- Khôi phục toàn bộ từ backup vẫn là phương án an toàn được khuyến nghị.

UPDATE Thanh
SET chuyenMon = 'HANG_HAI'
WHERE slug IN ('bac-hai', 'hoi-ke')
  AND chuyenMon = 'HOC_THUAT';
