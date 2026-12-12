-- v1.29.0 · Thuế tiền cao hơn, hồi kho Chợ và AI phát triển/chiến tranh mạnh hơn.
-- Backup database và dừng backend/world tick trước khi chạy.

ALTER TABLE `ChinhSachThueHoangGia`
  MODIFY `tyLeDoanhThu` DECIMAL(5,4) NOT NULL DEFAULT 0.1800;

UPDATE `ChinhSachThueHoangGia`
SET `tyLeDoanhThu` = 0.1800,
    `lyDoCapNhat` = 'V1.29: nâng mức thuế tiền mặc định; AI tiếp tục cân đối theo quốc khố.',
    `updatedAt` = NOW(3)
WHERE `id` = 1
  AND `aiTuDieuChinh` = TRUE
  AND `tyLeDoanhThu` = 0.1200;
