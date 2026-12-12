-- THÁI THÚ SỐ - KHỞI TẠO MYSQL THỦ CÔNG (PHƯƠNG ÁN DỰ PHÒNG)
-- setup.cmd đã tự chạy tương đương phần này.
-- Chỉ dùng file trong MySQL Workbench nếu setup.cmd báo tài khoản thiếu quyền tạo database.

CREATE DATABASE IF NOT EXISTS thai_thu_so
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE thai_thu_so;

SELECT
  DATABASE() AS database_hien_tai,
  @@character_set_database AS bo_ma,
  @@collation_database AS doi_sanh;

-- Sau khi chạy file này trong Workbench, chạy lại setup.cmd.
-- Prisma sẽ tự tạo toàn bộ bảng và index từ backend/prisma/schema.prisma.
