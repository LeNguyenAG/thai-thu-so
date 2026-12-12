# Phân tích và quyết định triển khai

## Phạm vi bản 1.0

Bản bàn giao triển khai đầy đủ vòng lặp cốt lõi và phần nền của Lớp 1:

- Đăng ký, đăng nhập JWT, một người có thể được gán vai trò tại nhiều thành.
- Thành không có người nhận vai do AI rule-based cai quản.
- Dân số, hộ khẩu, thuế, kho lương, ngân khố, dân ý và uy tín.
- Tấu chương luôn có thời gian vận chuyển/xét duyệt; không có API xử lý tức thì.
- World Tick là nguồn duy nhất cập nhật tài nguyên theo thời gian, chạy ở tiến trình riêng.
- EventLog tạo bản tin sau mọi biến động quan trọng.
- Bản đồ hư cấu dùng Leaflet CRS.Simple, tọa độ 0-100, lọc theo địa hình và an ninh.
- Vai trò Hán Đế xem toàn cục và được phép kích hoạt một chu kỳ mô phỏng để kiểm thử.

## Quyết định thay đổi so với tài liệu gốc

Theo yêu cầu bàn giao mới, database dùng MySQL 8 thay cho PostgreSQL. Prisma schema, câu SQL batch, bộ cài Windows và file dự phòng MySQL Workbench đều đã chuyển sang MySQL/utf8mb4.

## Các bất biến nghiệp vụ đã bảo vệ

1. Tấu chương có `duKienXuLy`, chỉ World Tick lấy các bản ghi đến hạn.
2. Controller chỉ thực hiện hành động trực tiếp của người chơi; không tự cộng tài nguyên theo thời gian.
3. Mỗi chu kỳ dùng một `UPDATE Thanh` hàng loạt, sau đó lưu snapshot.
4. `WorldState.isTickRunning` ngăn API và cron chạy chồng chu kỳ.
5. Thay đổi thuế, AI, tấu chương và biến cố đều tạo EventLog.
6. Quy mô thiết kế tối đa khoảng 100 thành; không thêm microservice, queue hay sharding không cần thiết.

## Kiến trúc kinh tế và quân sự bản 1.3

- Kinh tế có 18 tài nguyên và 30 loại công trình. Công thức sản lượng thuần nằm trong `resourceEconomy.rules.js`; dịch vụ chỉ chịu trách nhiệm khóa, bù giờ và ghi dữ liệu.
- Mỗi công trình có hồ sơ vật liệu riêng. Đá chiếm tỷ lệ cao ở tường/lâu đài, gỗ ở kho–chuồng–khí giới, sắt ở rèn–vũ khí, dược liệu ở y quán và lương/vải ở công trình dân sinh.
- Quân đội là số liệu bền vững theo thành, binh chủng, cấp, tinh nhuệ, sĩ khí, trang bị và phần đang thủ thành. Nuôi quân được trừ cùng kết toán kinh tế mỗi giờ; thiếu quân nhu làm giảm sĩ khí.
- `military.rules.js` là mô-đun thuần cho tuyển mộ, duy trì, khắc chế, địa hình, thời tiết, trận địa, hành quân và xác suất. Nhờ tách khỏi Prisma, toàn bộ luật cốt lõi có unit test xác định.
- Xác suất chiến thắng dùng tỷ số điểm sức mạnh qua hàm logistic và chặn trong khoảng 5–95%. Kết quả random được lưu cùng cuộn số, điểm hai phe, hệ số, thương vong và nguyên nhân.
- Hành quân lưu snapshot quân số và quân lương, khoảng cách, tốc độ, tuyến đường, giờ đi/đến và nhiệm vụ. Kỵ binh/dịch trạm tăng tốc; địa hình núi và khí giới công thành làm chậm.
- Viện quân chỉ hợp lệ khi hai phe có quan hệ `DONG_MINH` và bật `choMuonQuan`. Viện quân đã đến được cộng vào hệ số trận tiếp theo tại thành đích.
- Do thám lưu độ chính xác, sai số quân lực, khả năng bị phát hiện và thời hạn báo cáo. Tháp canh của mục tiêu tăng phát hiện và giảm độ chính xác.
- Admin là vai trò tách biệt với Thiên tử. Thiên tử vẫn là vai trò trong thế giới; Admin là quản trò kỹ thuật. Phán quyết ép thắng luôn đặt `adminCanThiep`, tên người xử và `AdminAuditLog`.

## Bất biến quân sự

1. Không thể tuyển quá 18% dân số thành làm quân thường trực.
2. Không thể điều phần quân đã phân công thủ thành đi hành quân.
3. Tuyển quân, hành quân và nuôi quân đều trừ tài nguyên ở backend, không tin số do frontend gửi.
4. Kết quả trận đã kết thúc không được phán xử lần hai.
5. Admin ép kết quả không giả làm random; dấu can thiệp xuất hiện trong dữ liệu và giao diện.
6. Tổn thất được phân bổ lại về biên chế bền vững của hai thành.

## Hướng mở rộng

Nền hiện tại có thể mở rộng sang bao vây nhiều giai đoạn, tù binh, đào ngũ, tuyến vận tải trung gian, hải chiến nhiều hạm đội và điều ước ngoại giao có thời hạn mà không phải đổi mô hình cốt lõi.
