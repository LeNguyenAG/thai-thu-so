# Cập nhật Thái Thú Số bằng một nút

Gói từ v1.4 trở đi có thể ghi đè đúng mã nguồn mới vào bản đang dùng mà vẫn giữ database MySQL và hai tệp `.env`. Bản v1.4.1 còn tự dừng tiến trình Node đang chạy từ đúng thư mục được chọn để tránh lỗi Prisma `EPERM`.

1. Giải nén gói cập nhật ra một thư mục tạm, không giải nén đè trực tiếp lên bản cũ.
2. Nên tắt các cửa sổ `start.cmd` đang chạy. Nếu quên, bộ cập nhật sẽ thử tự dừng đúng tiến trình của bản gốc.
3. Bấm `update.cmd` trong thư mục vừa giải nén.
4. Dán đường dẫn thư mục bản gốc, ví dụ `D:\Game\thai-thu-so-mysql`.
5. Chờ các bước sao lưu, cập nhật schema, seed bổ sung, test và build hoàn tất.

Cũng có thể chạy thẳng:

```bat
update.cmd "D:\Game\thai-thu-so-mysql"
```

Mỗi lần cập nhật, mã nguồn và cấu hình cũ được sao lưu trong thư mục `updates` của bản gốc. Script không tạo lại database và không ghi đè `backend\.env` hoặc `frontend\.env`.

Tên database mặc định của dự án là `thai_thu_so`.
