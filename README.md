# THÁI THÚ SỐ — Bản MySQL

Web app mô phỏng quản lý thành trì **lấy bối cảnh** thời Tam Quốc trong một thế giới có hạ tầng số hiện đại nhưng thể chế phong kiến vẫn giữ nguyên. Bản 1.25.0 mở rộng thiên hạ đồ toàn màn hình theo tỷ lệ 16:9 và đưa toàn bộ bộ lọc vào ngăn kéo nổi gọn nhẹ.

## Cài đặt nhanh trên Windows

### Cần có trước

1. Node.js 20.19 trở lên.
2. MySQL Server 8.0/8.4 đang chạy.
3. MySQL Workbench để xem và quản lý dữ liệu (không bắt buộc cho lúc chạy web).

### Chỉ cần chạy

Nhấp đúp `setup.cmd`, sau đó nhập đúng Host, Port, User và mật khẩu đang dùng trong MySQL Workbench.

Bộ cài sẽ tự động:

1. Kiểm tra Node.js.
2. Kết nối trực tiếp với MySQL Server, không phụ thuộc `mysql.exe` hay vị trí cài Workbench.
3. Tạo database `thai_thu_so` với `utf8mb4`.
4. Tạo file cấu hình backend/frontend.
5. Cài toàn bộ thư viện.
6. Tạo Prisma Client và toàn bộ bảng/index.
7. Nạp thành trì, cờ hiệu vương phủ, 1 Thiên tử, 3 Vương khởi đầu, quân đội, tướng lĩnh, nhân tài và tài khoản riêng cho từng Thái thú.
8. Chạy kiểm thử.
9. Hỏi có khởi động hệ thống ngay hay không.

Nếu đang dùng v1.24.0, cài gói nhẹ v1.25.0. Trình cập nhật hỏi đường dẫn thư mục dự án thật, tự sao lưu mã nguồn, kiểm tra và build trước khi hoàn tất.

Những lần sau chỉ cần chạy `start.cmd`. Trình duyệt mở tại `http://localhost:5173`.

## Tài khoản mẫu

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Hán Đế | `hoangde@thaithuso.local` | `TamQuoc@2026` |
| Thái thú Hứa Đô | `thaithu@thaithuso.local` | `TamQuoc@2026` |
| Đại Quản Trò | `admin@thaithuso.local` | `TamQuoc@2026` |

Mỗi thành còn lại có một tài khoản riêng dạng `thaithu.<slug-thành>@thaithuso.local`, cùng mật khẩu demo `TamQuoc@2026`. Các tài khoản chỉ được điều hành thành đã phân công.

Đây là tài khoản demo local. Hãy đổi mật khẩu nếu dùng dữ liệu thật.

## Xem dữ liệu trong MySQL Workbench

Mở connection đã dùng lúc cài, Refresh mục Schemas, sau đó chọn `thai_thu_so`. Các bảng chính:

- `User`, `Thanh`, `ThanhAssignment`
- `TauChuong`
- `EventLog`, `DailySnapshot`
- `WorldState`
- `Phe` (cờ hiệu/vương phủ), `QuanHeVung`, `TuocVi`, `DaoQuan`, `TuongLinh`
- `HanhQuan`, `BaoCaoDoTham`, `TranDanh`, `AdminAuditLog`
- `NhanTai`, `ThuongVu`

Nếu tài khoản MySQL không có quyền tạo database, mở `database/01_workbench_init.sql` trong Workbench, chạy file đó một lần rồi chạy lại `setup.cmd`.

File `database/02_full_schema.sql` là schema nền đến v1.3; `database/03_v1_4_trade_talent_upgrade.sql` bổ sung bảng v1.4 và `database/04_v1_4_1_imperial_patch.sql` bổ sung tiền vàng, quốc khố cùng kỳ thuế hoàng gia khi cần kiểm tra hoặc nâng cấp thủ công trong MySQL Workbench.

Nếu nâng thủ công từ v1.3 trong Workbench, chạy thêm `database/03_v1_4_trade_talent_upgrade.sql` đúng một lần. Cách khuyến nghị vẫn là `update.cmd` vì Prisma tự đối chiếu schema an toàn hơn.

## Kiến trúc

- Frontend: Vue 3, Vite, Pinia, Vue Router, Axios và bản đồ SVG riêng.
- Backend: Node.js, Express 5, Prisma ORM, JWT.
- Database: MySQL.
- Tiến trình nền: `node-cron`, chạy độc lập với API.

`start.cmd` kiểm tra lại kết nối MySQL, sau đó mở đồng thời ba tiến trình: API, World Tick và frontend. Đóng cửa sổ hoặc nhấn `Ctrl+C` để dừng.

## Kiểm tra thủ công

Chạy `verify.cmd` sau khi setup để kiểm tra logic thuế/AI/tấu chương và cấu trúc dự án.

API kiểm tra sức khỏe: `http://localhost:3000/api/health`.

## Lưu ý thiết kế

- Tấu chương khẩn cấp vẫn không được xử lý ngay.
- World Tick là nguồn duy nhất thay đổi tài nguyên theo thời gian.
- Dữ liệu trên bản đồ là báo cáo từ địa phương, không được coi là sự thật tuyệt đối.
- Bản đồ gồm đủ 13 châu, Tây Vực, Khương, Hung Nô, Tiên Ti, Ô Hoàn, Cao Câu Ly, Sơn Việt, Nam Man và Lâm Ấp.
- `Thanh.chau` là địa giới gốc; `Thanh.vungKiemSoat` là khối liên minh đang kiểm soát. Chiếm thành đổi vùng kiểm soát nhưng không đổi địa giới.
- Các thành cùng vùng kiểm soát tự động đồng minh. Bang giao liên vùng nằm ở `QuanHeVung`; cờ hiệu/vương phủ trong `Phe` không quyết định đồng minh, kẻ thù, AI hay viện quân.
- Khởi đầu có đúng 1 Thiên tử là Cá Mập tại Tương Dương và 3 Vương tước: Thành Đô–Ngưu Vương, Nghiệp Thành–Win Vương, Sơn Dương–Ma Vương. Đây là tước/vương phủ, không phải ba liên minh cố định.
- Hệ thống khảo công mỗi năm game và tự sắc phong Nam–Tử–Bá–Hầu–Công–Vương theo đường trị dân hoặc quân công; cả hai vẫn cần đủ tổng công lao và nền tảng thành trì. Người chơi, Thiên tử và Admin không có API phong/thu hồi thủ công; Thiên tử chỉ thay đổi qua quy trình truyền ngôi riêng.
- Thiên tử có thể bấm bản đồ để lấy tọa độ, lập thành, đổi tên thành/Thái thú/khu vực và sửa toàn bộ số liệu quản trị.
- Kinh tế kết toán mỗi giờ thực tế; một năm game dài 24 giờ và bốn mùa Xuân–Hạ–Thu–Đông, mỗi mùa 6 giờ. Mốc mặc định: Xuân 06–12h, Hạ 12–18h, Thu 18–24h, Đông 00–06h theo giờ máy chủ.
- Khí hậu/nhiệt độ/thời tiết được tính tự động theo châu, vĩ độ bản đồ, địa hình, mùa và giờ; miền bắc lạnh hơn, miền nam nóng ẩm hơn. Nhiệt độ, độ ẩm, gió, thời tiết và cường độ thay đổi ngẫu nhiên có thể tái lập theo từng mốc giờ.
- Mọi vùng có sản lượng hộ gia đình nền cho 10 tài nguyên phổ thông. Địa hình, mùa, đặc sản vùng và thời tiết cộng lợi thế trong biên 0,82–1,22, tránh nhân chồng khiến vùng xấu tụt quá xa.
- Thiên hạ đồ dùng ký hiệu SVG tĩnh cho khí tượng và sóng biển; chỉ khói/lửa ở trận đang diễn ra còn animation.
- Thiên hạ đồ tự sinh ổn định nhiều mỏ sắt/đá/muối/quý, rừng khai mộc, ngư trường, đồng cỏ, dược cốc và ruộng màu; điểm phải được cắm cờ mới khai thác, có quân bảo vệ, trữ lượng, tranh chấp và chia lợi tức cho đồng minh vùng.
- Mỗi vùng kiểm soát lấy thành có cấp phát triển, dân số, phồn vinh và uy tín cao nhất làm thành quản vùng; màu của thành đó được đồng bộ sang mọi thành, viền bản đồ và cờ điểm chiến lược trong vùng.
- Bản đồ mặc định chỉ hiện nền và ranh giới. Thành, vùng kiểm soát, mỏ, quan đạo, hành quân và khí tượng là các lớp độc lập; lớp nào được bật mới tải dữ liệu. Khi bật Thành trì, bản đồ hỗ trợ tìm tên không dấu và lọc theo vùng, an ninh, địa hình, chuyên môn, tài nguyên trội, thế mạnh thành/vùng.
- Hệ thống phân đều chuyên môn, thế mạnh nổi bật và tài nguyên trội trên toàn bản đồ; thành tạo mới tự chọn trong nhóm chuyên môn đang ít nhất thay vì dồn vào một loại.
- Con lăn zoom đúng vị trí con trỏ tới 5,5×; khi đã phóng to có thể giữ chuột trái và kéo tới mọi mép/góc bản đồ.
- 20 tài nguyên gồm 5 chính, 5 phụ, 2 nguyên liệu kim ngân và 8 hiếm; mỗi loại có công dụng dân sinh, xây dựng, ngoại giao hoặc quân sự riêng.
- 42 loại công trình có tối đa 50 cấp, chia nhóm và hiển thị phẩm cấp; chuỗi Mỏ bạc/Mỏ vàng → Xưởng đúc bạc/Lò luyện vàng chỉ mở cho thành chuyên môn Khai khoáng và tiêu nguyên liệu thật theo giờ.
- Thu nhập thương nghiệp tạo bạc từ hoạt động kinh tế; bạc đúc và vàng luyện được ghi riêng. Kim ngân cục cho mọi thành mua/bán vàng, chuẩn 1 vàng = 120 bạc với chênh lệch 5% chống tạo tiền vòng.
- Địa hình, mùa, dân số, dân ý và an ninh cùng quyết định sản lượng theo công thức công bằng ở backend.
- 9 binh chủng có 10 cấp, khắc chế lẫn nhau; tuyển mộ và duy trì tiêu hao lúa, muối, gỗ, sắt, vải, gia súc, tiền và vật phẩm hiếm tùy loại.
- Tác chiến tính quân số, tướng, tinh nhuệ, trang bị, sĩ khí, khắc chế, địa hình, thời tiết, trận địa, thành phòng, lương thảo và viện trợ. Xác suất luôn nằm trong 5–95% để vẫn có lật kèo hợp lý.
- Hành quân tự tính khoảng cách và tốc độ; kỵ binh/dịch trạm nhanh hơn, khí giới công thành và địa hình núi làm chậm. Có nhiệm vụ đóng quân, thủ thành, công thành, viện trợ và do thám.
- Bản đồ hiện mũi tên, vị trí và tiến độ thực của đạo quân/thương đoàn; thành đích có điểm vây hãm cùng đồng hồ tới giờ công kích.
- Trận vây hãm có 1,5–12 giờ chuẩn bị tùy thành phòng và khí giới công thành. Phe thủ phát hịch cầu viện; đồng minh phải đưa quân tới trước giờ phân xử mới được cộng lực.
- Mỗi thành chọn 1 trong 7 chuyên môn. Sản phẩm chủ lực tăng tối đa 70%; phần thiếu được giải bằng mua bán, trao đổi hoặc biếu tặng liên thành.
- Giao dịch có giá hệ thống, tỷ lệ tùy chỉnh, phí đường, tải trọng, hộ vệ gợi ý và xác suất cướp theo khoảng cách, vùng hoang vu, an ninh. Hàng và quân hộ tống chỉ nhập kho khi thực sự đến nơi.
- Học phủ, xưởng rèn, tửu quán, chợ và cảng tăng cơ hội xuất hiện quan văn, học giả, thợ rèn, hào kiệt hoặc thương nhân. Tên có thể đổi; nhân vật già đi và có thể mất tự nhiên hoặc tử trận.
- Huấn luyện quân tốn tiền, lúa, muối, sắt; tăng tinh nhuệ và kinh nghiệm/thành thạo của tướng. Nuôi quân tiếp tục tiêu hao mỗi giờ để hạn chế tích quân mất cân bằng.
- Thiên tử có thể ban thưởng, thu thuế bất thường, xử phạt hoặc trưng thu trực tiếp giữa quốc khố và thành; mọi chiếu chỉ đều vào sổ công khai.
- Cờ hiệu và màu quân phục chỉ dùng nhận diện vương phủ. Cờ chung của nhiều thành chỉ do Thiên tử, Quản trò hoặc Vương của vùng thay đổi.
- Admin có thể dựng trận, chọn random hoặc ấn định phe thắng, đổi tên thành/người cai quản và tua tối đa 168 giờ. Tua thời gian có khóa nguyên tử, tiến độ, tự giải phóng khóa quá hạn, timeout giao diện dài và rollback khi xử lý lỗi; mọi can thiệp đều ghi `AdminAuditLog`.
- AI có tám tính cách: cẩn trọng, nhân đức, tham vọng, thực dụng, chiến lược, trọng thương, học trị và độc đoán. Khi `aiTuTri` bật, bộ lập kế hoạch tự xếp ưu tiên ổn định dân sinh, đầu tư, quân sự, ngoại giao, tình báo, viện trợ, chiếm điểm, chiến tranh và báo cáo công khai dựa trên lợi ích thực tế. Đăng nhập thành sẽ tắt AI; người chơi có thể bật lại khi đăng xuất.
- Triều đình có cửu phẩm cùng các chức Đại Tư Mã, Thừa tướng, Phiêu Kỵ/Đại Tướng Quân, Ngự Sử, Lục Bộ, Đại Lý Tự, Thái thú và quan địa phương. Hệ thống tự khảo công/bổ nhiệm, có nhiệm kỳ, cấp trên–dưới, binh quyền, bổng lộc, tài sản, tham nhũng, mua quan, kế nhiệm gia tộc, tranh quyền và điều tra quan lại.
- Chức quan và tước vị cộng dồn thành hạn mức điều quân thực tế; lệnh hành quân hoặc khai chiến vượt phẩm trật bị API từ chối.
- Bảng xếp hạng phân quyền: Admin xếp theo số thật và thấy phần che giấu; Thiên tử/Thái thú chỉ thấy số niêm yết. Bản khai chỉ được bằng hoặc thấp hơn thực lực thật, tuyệt đối không khai khống cao.
- Cuối năm hệ thống niêm phong 12% thu nhập; Thiên tử chủ động thu khoản này vào quốc khố.
- Biểu tượng game dùng theo giấy phép CC BY 3.0; thông tin ghi nguồn nằm trong `docs/NGUON_HINH_ANH.md`.
- Hệ thống tối ưu cho tối đa khoảng 100 thành, không over-engineer.

Phân tích kỹ thuật đầy đủ nằm trong `docs/PHAN_TICH_KIEN_TRUC.md`.
