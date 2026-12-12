# Thái Thú Số v1.4.0 — Thương lộ và vây hãm

## Bản đồ và thời gian thật

- Mũi tên hành quân chạy từ thành xuất phát tới thành đích theo thời gian máy chủ.
- Ký hiệu thương đoàn có tiến độ, thời gian còn lại và rủi ro.
- Điểm vây hãm nhấp nháy tại thành phòng thủ, kèm đồng hồ đến giờ công kích.
- Kỵ binh và dịch trạm tăng tốc; quân công thành, tải trọng và sơn địa làm chậm.

## Vây hãm, cầu viện và chiến trường

- Trận dàn quân nhanh có 15 phút chuẩn bị; vây hãm có 1,5–12 giờ tùy thành phòng và khí giới công thành.
- Phe thủ có thể phát hịch cầu viện. Chỉ phe đã kết minh và cho mượn quân mới điều viện binh.
- Viện quân phải đến trước lúc phân xử; hệ thống đọc lại lực lượng viện trợ đúng thời điểm kết trận.
- Tướng thắng nhận kinh nghiệm/danh tiếng/thành thạo; tướng thua có xác suất tử trận dựa trên tổn thất và tuổi.

## Chuyên môn và thương vụ

- 7 hướng chuyên môn: canh tác, khai khoáng, thủ công, quân sự, thương mại, học thuật, hàng hải.
- Cấp chuyên môn tăng theo sản xuất và cộng tối đa 70% cho tài nguyên chủ lực.
- Hai thành có thể gửi đề nghị mua bán, trao đổi hoặc biếu tặng; bên nhận toàn quyền chấp thuận/từ chối.
- Hệ thống định giá 18 tài nguyên theo công dụng, hiển thị tỷ lệ công bằng nhưng vẫn cho phép tự thương lượng.
- Thương đoàn giữ hàng trong trạng thái vận chuyển; phí, tốc độ, hộ vệ gợi ý và rủi ro phụ thuộc tải trọng, khoảng cách, địa hình và an ninh.
- Khi bị cướp, hàng/tiền cướp được chuyển cho thành tham vọng hoặc đang chiến tranh nếu có; hộ vệ tổn thất và sự kiện được công khai.

## Nhân tài và quân huấn

- Học phủ, xưởng rèn, tửu quán, chợ và cảng sinh nhân tài theo tỷ lệ riêng.
- Có quan văn, quần hùng, thợ rèn, học giả, thương nhân và võ tướng ngẫu nhiên.
- Nhân vật có tuổi, năng lực, kinh nghiệm, sở trường, trung thành, danh tiếng, trạng thái sống/chết và tên sửa được.
- Huấn luyện tiêu hao tiền, lúa, muối, sắt; tăng tinh nhuệ quân và kinh nghiệm/thành thạo binh chủng của tướng.

## Quyền Thiên tử và tài khoản

- Thiên tử có thể ban thưởng, thu thuế bất thường, xử phạt hoặc trưng thu; tiền chuyển trực tiếp giữa quốc khố và thành.
- Mỗi chiếu chỉ tạo bản ghi thương vụ hoàng gia và sự kiện công khai.
- Mỗi thành seed có tài khoản Thái thú riêng; quyền điều hành bị khóa theo phân công.

## Cập nhật tại chỗ

- `update.cmd` nhận đường dẫn bản gốc, tạo bản sao lưu, ghi code mới, giữ nguyên `.env` và database.
- Tự chạy cài thư viện, Prisma generate/db push/seed, kiểm thử và build.
- Schema Workbench nâng thủ công nằm tại `database/03_v1_4_trade_talent_upgrade.sql`.
