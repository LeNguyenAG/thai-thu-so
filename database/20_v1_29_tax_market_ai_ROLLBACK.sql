-- Hoàn tác cấu hình mặc định v1.29.0; dữ liệu game phát sinh nên khôi phục từ backup nếu cần hoàn tác tuyệt đối.

UPDATE `ChinhSachThueHoangGia`
SET `tyLeDoanhThu` = 0.1200,
    `lyDoCapNhat` = 'Rollback v1.29: khôi phục mức thuế tiền mặc định 12%.',
    `updatedAt` = NOW(3)
WHERE `id` = 1
  AND `aiTuDieuChinh` = TRUE
  AND `tyLeDoanhThu` = 0.1800
  AND `lyDoCapNhat` = 'V1.29: nâng mức thuế tiền mặc định; AI tiếp tục cân đối theo quốc khố.';

ALTER TABLE `ChinhSachThueHoangGia`
  MODIFY `tyLeDoanhThu` DECIMAL(5,4) NOT NULL DEFAULT 0.1200;
