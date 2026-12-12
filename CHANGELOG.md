# Nhật ký phiên bản

## 1.33.2

- Sửa `start.cmd` thành ASCII/CRLF thuần để Windows CMD không cắt hỏng lệnh PowerShell, `if`, `echo` và `exit /b`.
- Prisma runtime luôn nạp `backend/.env`, sửa lỗi preflight báo MySQL chưa sẵn sàng dù setup vừa kết nối thành công.
- Preflight phân biệt lỗi đăng nhập, không tới được server, thiếu database và thiếu bảng; không còn hướng dẫn tạo lại database một cách chung chung.

## 1.33.1

- Sửa `setup.cmd` trên MySQL 8.0: database đã tồn tại được kiểm tra bảng/cột và không còn chạy lại `prisma db push` gây trùng khóa ngoại.
- Database hiện hữu không bị chạy lại seed, tránh đổi tài khoản mẫu hoặc ghi đè dữ liệu quản trị sau khi cập nhật.
- Database hoàn toàn trống vẫn được tự động tạo schema và nạp dữ liệu mẫu như trước.

## 1.33.0

- Quân lương hành quân và chiến đấu được tiêu hao thật; thiếu lương giảm sĩ khí, phát sinh đào ngũ và có thể buộc chiến dịch rút lui.
- Tách tử trận, thương binh và đào ngũ; thương binh rời quân sẵn sàng rồi hồi phục qua quân y, dược liệu, lương và bạc.
- Tướng có trung thành, tham vọng, uy tín quân đội, chiến công/thất bại và quan hệ hai chiều tác động trực tiếp tới phối hợp chiến đấu.
- AI tự điều trị thương binh, chọn tướng ổn định hơn và ban thưởng hoặc thu binh quyền khi rủi ro chính trị tăng.
- Thêm tab Quân y & Tướng phủ cùng nhật ký quân vụ cuộn riêng.

## 1.32.0

- Sửa mô hình tuổi theo thế hệ, bộ lọc trai đinh và mở đủ binh chủng.
- Thêm gia cảnh/công trạng, sinh–tử, lũ/dịch, chính sách sinh sản–giáo dục và AI dân sinh.
- Thêm 8 công trình, bộ lọc công trình, cấp tối đa 50 và hiệu ứng phân bậc.

## 1.31.0

- Mở sổ cho toàn bộ `Thanh.soHo` bằng hộ dân sinh ổn định theo trang; không tạo hàng vạn dòng làm nặng MySQL.
- Cho tuyển trực tiếp từng chủ hộ/con trai đủ tuổi vào bộ binh, thương binh hoặc cung thủ; lưu danh tính và chống tuyển trùng trong năm.
- Sửa nguồn đinh: hạn ngạch trừ số đã tuyển trong năm thay vì trừ toàn bộ quân thường trực; tiền nhập ngũ cao làm tăng tỷ lệ tự nguyện rõ ràng.
- Thêm trung thành, bất mãn, nguy cơ phản loạn và ba chính sách cai trị cho thành bị chiếm.
- Phản loạn xét thuế, lương, dân ý, quân đồn trú; có thể bị dẹp hoặc giành lại quyền kiểm soát bản địa.
- AI toàn quyền và AI khi người chơi vắng tự chọn chính sách chiếm đóng, trả tiền tuyển và không vượt hạn ngạch dân sự.

## 1.30.0

- Thêm trang Dân cư & hộ tịch với bảy nhóm dân số và nguồn tính minh bạch.
- Sinh 12 hộ dân đại diện ổn định cho mỗi thành, có nghề, con cái, con một, giới tính và tuổi.
- Đinh tráng lấy từ nam đủ tuổi; tiền nhập ngũ ảnh hưởng số người sẵn lòng và được trừ thật khi tuyển.
- Theo dõi hoạt động đăng nhập; AI được phép trông coi dân cư sau 15 phút vắng mặt nếu chủ thành bật chính sách.

## 1.29.0

- Tăng thuế tiền hoàng gia mặc định lên 18%; AI tự cân đối trong khoảng 12–22%.
- Chợ thế giới hồi một phần hàng thiếu theo phẩm cấp và ưu tiên cứu kho tài nguyên thiết yếu.
- AI thành phát triển mỗi ngày game, mở rộng nhanh hơn, tuyển quân mạnh hơn và khai chiến thường xuyên hơn với giới hạn an toàn.

## 1.28.1

- Tách Thuế & Quốc khố thành trang riêng chỉ dành cho tài khoản Vua.
- Gom chỉnh thuế, thu nợ, ban thưởng, trưng thu và mật sử vào ba tab gọn gàng.
- Thiết kế lại bằng các khối bo tròn, danh sách tài nguyên/nợ thuế/mật sử cuộn nội bộ.
- Nút xóa một bản ghi thực hiện ngay; hỗ trợ chọn tất cả hoặc chọn nhiều để xóa hàng loạt.
- Khóa trang và API quốc khố bằng quyền `KING`; bỏ dữ liệu quốc khố khỏi Kinh tế, Thương cục và Bản đồ.

## 1.28.0

- Thêm chính sách thuế hoàng gia do Vua ấn định hoặc AI tự cân đối.
- Thu thuế năm theo tỷ lệ doanh thu và tài nguyên sở trường thực tế của từng thành.
- Thêm quốc khố đủ 20 tài nguyên, ban thưởng/trưng thu và mật sử có thể xóa.
- Rút thời gian giao lệnh mua Chợ thế giới xuống khoảng 75% thời gian cũ.
- Thêm migration tiến/lùi và gói cập nhật có backup database, tự rollback khi lỗi.

## 1.25.0

- Mở rộng tranh nền thiên hạ đồ sang tỷ lệ 16:9: phía Tây nối sơn mạch–hoang mạc, phía Đông nối biển–đảo, loại bỏ hai khoảng đen khi mở toàn màn hình.
- Giữ nguyên lớp bản đồ SVG vuông ở trung tâm nên tọa độ thành, ranh giới, quan đạo, cờ, điểm tài nguyên và thao tác bấm không bị kéo méo hay lệch dữ liệu.
- Chuyển phần tử toàn màn hình từ riêng khung bản đồ sang toàn không gian atlas để có thể dùng bảng điều khiển ngay khi phóng lớn.
- Thêm nút Bộ lọc nhỏ cạnh nút Thu nhỏ; bấm để mở ngăn kéo chứa đầy đủ lớp dữ liệu, tìm thành, lọc châu, an ninh, địa hình, chuyên môn, tài nguyên, khí tượng và quan đạo.
- Nền rộng dùng WebP 197 KB, ngăn kéo chỉ dùng chuyển động transform/opacity ngắn để giữ độ mượt.

## 1.24.0

- Sửa dữ liệu vàng mặc định 10.000: chỉ chuẩn hóa đúng sentinel cũ một lần, giữ nguyên mọi số vàng hợp lệ đã kiếm được.
- Thêm Bạc thô, Sa khoáng vàng, Mỏ bạc, Mỏ sa khoáng vàng, Xưởng đúc bạc & xu và Lò luyện vàng.
- Chỉ thành chuyên môn Khai khoáng đủ cấp và công trình tiền đề mới tự sản xuất; mỗi giờ tiêu đúng quặng và củi, thiếu nguyên liệu thì tự giảm công suất.
- Thêm Kim ngân cục đổi vàng–bạc với chuẩn 1 vàng = 120 bạc và biên mua/bán 5%; vàng dùng cho xây dựng, Chợ, đấu giá và triều đình.
- AI ưu tiên chuỗi công trình kim ngân, mua vàng khi thiếu và bán một phần vàng khi bạc vận hành xuống thấp.
- Chợ tăng từ 82 lên 84 mặt hàng; sổ kinh tế tách rõ thu nhập thương nghiệp, bạc đúc và vàng luyện.

## 1.23.0

- Bổ sung đúng 40 vật phẩm chiến lược, nâng Chợ từ 42 lên 82 mặt hàng: 13 địa đồ vùng và 27 khí cụ hành quân, phản gián, tình báo, y dược, quân nhu, quân khí và công thành.
- Mỗi món mới có ưu điểm và nhược điểm cơ học; hiệu ứng được tính vào tìm đường, tốc độ, nguy cơ phục kích, quân nhu, do thám, sĩ khí, trang bị, công thành và sống sót của tướng.
- Địa đồ mang niên bản năm và phiên bản quan lộ, có hiệu lực ba năm game; địa đồ đúng phiên bản cho phép xuyên vùng theo đường bí mật, né tên thành trung gian và giảm nguy hiểm.
- Thêm bốn vật phẩm tái lập/phong tỏa/đánh lạc hướng quan lộ. Khi kích hoạt, MySQL thay đổi tuyến, tốc độ, nguy hiểm và có thể tạo đường mới hoặc đóng dịch trạm; bản đồ web cập nhật trực tiếp.
- Mọi địa đồ cũ của vùng bị đổi đường lập tức vô hiệu và được hệ thống thanh lý khỏi kho. AI tự mua địa đồ, nhận biết nguy cơ lộ tuyến, mua phản chế và chủ động đổi mạng đường.
- Sửa bảng chi tiết vật phẩm dài: cuộn nội bộ mượt, tiêu đề và cụm nút mua/dùng bám màn hình, hiển thị ưu–nhược điểm, niên hạn và phiên bản rõ ràng.

## 1.22.0

- Mở Chợ thế giới trung lập với tồn kho tiếp tế lớn cho toàn bộ tài nguyên, nhu yếu phẩm, quân khí, bảo vật và năm mặt hàng độc quyền có công dụng thật.
- Giá mua/bán tự dao động theo riêng tồn kho và nhu cầu trong Chợ; hiển thị tăng đỏ, giảm xanh, mức chênh lệch, hàng bán chạy, cháy hàng và Chợ đang cần.
- Thành có thể mua hoặc bán bằng bạc/vàng, kể cả giữa các phe thù địch; đơn mua được giao nhanh, an toàn và mua lô lớn có bốn mức giảm giá.
- Thêm sàn đấu giá vật phẩm quý: giữ món và tiền thật, tự hoàn tiền người bị vượt, trả 97% cho thành bán; phiên hệ thống luôn bổ sung bảo vật hiếm.
- AI tự bù lương, muối, dược liệu, nguyên liệu và quân khí thiếu; bán hàng dư, đầu cơ giá thấp và tranh đấu giá theo tính cách cùng khả năng tài chính.
- Khóa sổ thuế năm chuyển sang tự thu và nhập quốc khố, không còn chờ thao tác thu thủ công.
- Giao diện Chợ có tìm kiếm, phân loại, sắp xếp, thẻ tám phẩm cấp trắng–lục–lam–tím–vàng–đỏ–đen–lấp lánh và thiết kế responsive.

## 1.21.0

- Chấm dứt hành quân “nhảy cóc”: đánh thành, đóng quân, viện trợ và do thám đều phải tìm được chuỗi quan đạo đang mở; vùng trung gian chỉ cho đi qua khi đồng minh đã bật quyền mượn đường.
- Tự mở mạng liên thành dày theo năm thành lân cận, có khoảng cách, cấp đường, địa hình và nguy cơ; bản đồ thêm lọc trạng thái/nguy hiểm cùng dấu trại mai phục.
- Bổ sung kế hoạch quân nhu theo quân số, số ngày, kỵ binh và dự phòng: lương, muối, gia súc, dược liệu, dụng cụ, lều trại; hành quân theo dõi sĩ khí, sức khỏe, bệnh và lương bị cướp.
- Thêm trại mai phục có quân số, chủ tướng, thời hạn và quân nhu. AI tự bảo vệ thành kinh tế mũi nhọn, đánh chặn trên quan đạo và rút trại khi hết hạn.
- Thêm kho quân khí hữu hình, công thức sản xuất và kiểm tra đủ–thiếu cho đủ chín binh chủng; kỵ binh thiếu ngựa/đao có gợi ý hạ mã thành bộ binh.
- Huyền sắt, ngựa thiên lý và tơ lụa quý có thể rèn bảo vật với hiệu ứng riêng; bên thắng có thể thu quân khí làm chiến lợi phẩm.
- AI chiến tranh dùng chung luật tìm đường và hậu cần với người chơi, tự rèn phần trang bị thiếu và không đánh mục tiêu không thể tiếp cận hợp pháp.

## 1.20.0

- Khôi phục tài khoản Hán Đế chuẩn `hoangde@thaithuso.local / TamQuoc@2026`, đặt đúng Cá Mập làm Vua và người đứng đầu Tương Dương; bộ cập nhật tự sửa dữ liệu thay vì yêu cầu chạy seed hoặc SQL thủ công.
- Sửa gốc trường hợp Sơn Dương được tạo nhưng thiếu Thái thú: hệ thống tự phục hồi tài khoản AI Ma, nhiệm sở và `Ma Vương`, bảo đảm ba Vương phủ khởi đầu là Thành Đô–Ngưu, Nghiệp Thành–Win, Sơn Dương–Ma.
- Hợp nhất các Thiên tử legacy tại Tương Dương vào tài khoản Hán Đế chuẩn mà không xóa người dùng; chỉ thu hồi tước/nhiệm sở xung đột và hạ vai trò Vua legacy về Thái thú.
- Bỏ cơ chế có thành là mặc định được Nam tước. Mọi tước tự động phải đạt nền công lao và quyền lực, sau đó đi theo nhánh trị dân, quân công, quân lực hoặc tài lực–ảnh hưởng; hệ thống vẫn xét lại, thăng, giáng hoặc thu hồi theo chu kỳ.
- Khảo tuyển quan chức cộng thêm quân lực, tài lực, số lãnh thổ và ảnh hưởng của ứng viên bên cạnh năng lực, kinh nghiệm, danh tiếng, trung thành, chiến công, tước vị và khoản vận động hợp lệ.
- Tăng cỡ chữ danh sách/chi tiết chức quan, giảm hiệu ứng phóng lớn, dùng chuyển sắc và ánh sáng nhẹ theo cửu phẩm để giao diện rõ, mượt và vẫn thể hiện quyền lực.
- Không thay đổi schema MySQL.

## 1.19.2

- Sửa Prisma `P2002 / Phe_ten_key` làm API `/titles` trả 500 khi đổi chéo Ma Vương phủ và Win Vương phủ.
- Quy trình mới đưa hai phe về hai tên tạm riêng trước, sau đó mới gán tên cuối cùng nên không còn va chạm khóa duy nhất.
- Bổ sung kiểm tra cấu trúc để ngăn lỗi đổi tên song song này quay lại.

## 1.19.1

- Sửa chính xác ánh xạ cuối cùng: Thành Đô–Ngưu Vương, Nghiệp Thành–Win Vương, Sơn Dương–Ma Vương trong seed, Vương phủ, phe, hòa giải dữ liệu và giao diện.
- Tài khoản AI seed tại Nghiệp Thành đổi thành Win và tại Sơn Dương đổi thành Ma; không đổi tên tài khoản người chơi thật.
- Khi mở Tước vị hoặc Quan chức, hệ thống tự đổi chéo các tước Ma/Win cũ về đúng thành mà không xóa lịch sử.
- Danh sách quan chức lướt dọc, bám thẻ nhẹ, bo góc lớn, hover phóng to, quét sáng và làm nổi bật phẩm cấp/nội dung.

## 1.19.0

- Hợp nhất dữ liệu legacy Đại Hán Thiên tử/Hán Đế vào đúng một Vua Cá Mập tại Tương Dương; thu hồi tài khoản, nhiệm sở và tước trùng cũ mà không xóa lịch sử.
- Thu hồi triệt để Thục Vương, Ngụy Vương, Ngô Vương legacy; ba Vương phủ được bản 1.19.1 chốt lại thành Thành Đô–Ngưu Vương, Nghiệp Thành–Win Vương, Sơn Dương–Ma Vương.
- Bảo đảm mỗi người chỉ có một tước hiệu lực; khi Vương phủ đổi chủ, tước cũ tự thu hồi và người đang trực trị nhận đúng tước.
- Mọi Thái thú được định vị và có ít nhất Nam tước; hệ thống xét lại 2–4 năm/lần, tự thăng hoặc giáng theo công lao, lãnh thổ, quân lực, tài nguyên, tài chính, dân số và ảnh hưởng.
- Trang Tước vị chuyển sang danh sách lướt dọc, có tìm kiếm, lọc tước/lãnh thổ, sắp xếp và hiển thị chỉ số xét tước cùng năm xét lại.
- Hồ sơ chi tiết từng chức quan giải thích chức trách, quyền hành thật, giới hạn, hạn mức quân, bổng lộc và cơ chế khảo công.


## 1.18.1

- Sửa API tước vị dùng sai tên trường cấp quân (`capQuan` thay vì `capDo`), nguyên nhân làm trang **Tước vị & Vương phủ** không mở được.
- Thêm trạng thái báo lỗi và nút **Thử mở lại** thay cho màn hình trống nếu API tước vị tạm thời gặp sự cố.

## 1.18.0

- Tách hoàn toàn Thái thú khỏi cửu phẩm quan chế: Thái thú là vai trò lãnh thổ/nơi người chơi đứng đầu, không mặc định là quan văn hoặc võ quan.
- Thái thú có thể kiêm một chức triều đình hoặc Tướng quân phù hợp; năng lực văn/võ được xét độc lập theo trị thành và chiến công.
- Vua, gồm Cá Mập và mọi người đã tự xưng đế, không còn xuất hiện trong ứng viên, nhiệm kỳ hoặc danh sách tướng/quan triều đình. Dữ liệu xung đột cũ được tự dọn an toàn.
- Thêm danh mục lãnh đạo từng thành, chức kiêm nhiệm, tìm kiếm theo tên người/chức/thành/Thái thú, lọc thành–ngạch–phẩm và sắp xếp theo phẩm, bổng lộc, quyền lực, thành tích hoặc tên.
- Bảng đề cử ghi rõ ứng viên, thành cư trú, chức hiện tại, chức dự kiến và năm dự kiến thăng tiến.
- Quyền lực tước vị nay tính đồng thời lãnh thổ, dân số, quân đội, cấp quân, tinh nhuệ, bạc, vàng, lương, tài nguyên, công lao, chiến thắng và ảnh hưởng.
- Vương tước mới tự sinh ở bất kỳ lãnh thổ đủ mạnh, so với ngưỡng và Vương yếu nhất đang tại vị; danh xưng lấy từ tên người/thành và tự sinh biệt hiệu khi trùng.
- Người giữ tước, Vua hoặc Admin có thể đổi danh xưng; ba Vương khởi đầu vẫn là Ngưu Vương, Ma Vương và Win Vương nhưng tên đã đổi sẽ được tôn trọng.
- Bỏ truyền ngôi cưỡng bức. Vương đủ chuẩn nhận mật báo riêng và tự quyết định xưng đế; triều mới có toàn quyền Vua mà không phế Cá Mập hay các Vua khác.
- Tự sinh bộ vương quyền riêng gồm ngọc tỷ/kim ấn, binh phù, màu triều và tên cấm quân; giao diện thẻ ngang bo góc, cuộn bám thẻ, hover phóng lớn và phát sáng.
- AI chấm mục tiêu lãnh thổ sâu hơn theo giá trị thành, dân số, ngân khố, vàng, cấp thành, vị trí chiến lược và tương quan mở rộng.
- Không đổi schema database.

## 1.17.0

- Đặt Hán Đế làm Thái thú mặc định của Hoàng đô Tương Dương; dữ liệu đang chạy được tự đồng bộ, không cần xóa database.
- Chuẩn hóa ba Vương phủ; ánh xạ cuối cùng được chốt tại v1.19.1: Thành Đô · Ngưu Vương, Nghiệp Thành · Win Vương, Sơn Dương · Ma Vương.
- Mở lộ trình tước vị từ Nam tước đến Thiên tử. Vương đủ 9.000 công, nền thành, uy tín, phồn vinh và quân công có thể dự kỳ tranh ngôi 12 năm một lần.
- Mở rộng quan chế thành cửu phẩm với hơn 30 chức trung ương và 8 chức địa phương cho từng thành.
- AI tự khảo công, bổ nhiệm, thăng chuyển, kết thúc nhiệm kỳ cũ và lưu toàn bộ lịch sử chức quan.
- Thêm bảng ứng viên năm sau: công trạng, chiến công, chức hiện tại, chức dự kiến, điều kiện còn thiếu.
- Cho vận động bằng bạc hoặc vàng để bù riêng phần điểm công còn thiếu; không bù được chiến thắng, số thành chiếm hoặc tước vị bắt buộc. Hồ sơ tham nhũng tăng và có thể bị điều tra.
- Làm mới giao diện kim sách tước vị và cửu phẩm quan giai với màu, ấn hiệu và cấp bậc riêng.
- Không đổi schema database; trình cập nhật chỉ chép các tệp liên quan và tự chuẩn hóa dữ liệu khi API/World Tick chạy.

## 1.16.0

- Nâng AI tự trị thành bộ điều hành vùng: tự chia vai trò canh tác, khai khoáng, quân sự, thương mại, thủ công và học thuật giữa các thành, tránh nhiều thành cùng chạy một lối.
- Thành dư tự so tồn kho toàn vùng và gửi đúng tài nguyên cho thành thiếu, đồng thời giữ mức dự trữ an toàn cho chính mình.
- AI sau chiến sự tự tái bố trí quân thủ, tuyển quân khẩn cấp, sửa tường bằng vật liệu thật, chế tạo bẫy/vật tư và hiện đại hóa quân khi hòa bình.
- Ngoại giao AI xét quân lực, tài lực, kẻ thù chung và có thời gian ghi nhớ 18 ngày thế giới để tránh đổi quan hệ liên tục.
- Thêm luật điều kiện công trình dùng chung cho người chơi và AI; giao diện nêu rõ cấp thành, công trình tiền đề, chi phí và hiệu quả trước/sau nâng.
- Thêm sổ đinh tráng: trần động viên, số còn có thể tuyển, dân sự được bảo toàn và năng lực huấn luyện mỗi chu kỳ.
- Quân cấp 1–10 cần đúng cấp thành/công trình; cấp cao tăng chiến lực nhưng chi phí tuyển và duy trì cũng tăng rõ ràng.
- Đưa điều kiện thắng, phá cố thủ và cắm cờ lên trang Chiến trường; thắng ngoài thành nhưng chưa phá tường/cạn lương thì chưa đổi chủ.
- Không đổi schema database; dữ liệu v1.15.5 được giữ nguyên.

## 1.15.5

- Sửa chính xác lỗi Prisma `Argument vungKiemSoat is missing` trong truy vấn chiến trường/cầu viện của v1.15.4.
- Loại bỏ hoàn toàn `OR` lồng trong quan hệ `thanhPhongThu` và điều kiện `vungKiemSoat: null` không hợp lệ vì trường này là bắt buộc trong schema hiện tại.
- Tách truy vấn thành trận của thành và tối đa 100 cầu viện đang hoạt động; lọc vùng bằng `controlledRegion()` trong JavaScript, khử trùng và giới hạn 20 trận mới nhất.
- Bổ sung kiểm thử hồi quy cho trận của thành, cầu viện đồng minh, cầu viện vùng khác và bản ghi trùng.
- Lỗi server 500 vẫn được ghi đầy đủ ở cửa sổ backend nhưng giao diện không còn hiển thị nguyên truy vấn Prisma nội bộ.
- Không thay đổi database và không cần migration.

## 1.15.4

- Sửa trang `Quân sự & chiến trường` bị trắng sau v1.15.3 khi bảng `EventLog` lớn làm API dashboard chậm hoặc quá thời gian.
- Bỏ truy vấn lịch sử quốc thư khỏi luồng tải chính; Quân đội, Hành quân, Chiến trường và Trận pháp hiện trước.
- Lịch sử liên minh chuyển sang API riêng và chỉ tải khi mở tab `Liên minh vùng`.
- Truy vấn lịch sử được giới hạn 400 sự kiện công khai gần nhất, tận dụng index `visibility + createdAt`, rồi mới lọc quan hệ vùng.
- Thêm trạng thái lỗi có nội dung và nút tải lại; API lỗi không còn biến thành màn hình đen trống.
- Việc tải danh sách thành quản trị thất bại không còn chặn toàn bộ trang Quân sự.
- Không thêm migration database và không thay đổi dữ liệu hiện có.

## 1.15.3

- Khôi phục `Liên minh vùng` thành tab riêng trong Quân phủ; `Trận pháp` và `Vương phủ` không còn che khuất phần bang giao.
- Khẳng định liên minh được tính theo vùng kiểm soát, không theo cờ hiệu Thục–Ngụy–Ngô hay tên Vương phủ.
- Thêm tổng quan số vùng đồng minh, thành trong khối, hiệp ước viện quân và lời cầu viện đang mở.
- Thêm danh sách thành viên theo vùng, nút sửa nhanh hiệp ước, chuẩn bị viện quân và bảng quyền lợi khai thác/chống tấn công.
- Thêm sổ quan hệ cùng người cập nhật và lịch sử quốc thư từ nhật ký công khai.
- Không thêm migration database; dữ liệu liên minh cũ trong `QuanHeVung` được giữ nguyên.

## 1.15.2

- Sửa lỗi sau khi tua nhanh ba hiệp, form xếp trận không đồng bộ với quân số và hiệp mới.
- Không còn tự phân thắng–thua chỉ vì chênh tỷ lệ trong ba hiệp đầu; quyết định chiến thuật sớm nhất từ hiệp 6, trừ điều kiện kết thúc thực tế.
- Làm lại thẻ chi tiết trận pháp với tên lớn, màu theo vai trò, chỉ số công/thủ/quân nhu và ô khắc chế rõ ràng.

## 1.15.1

- Mở rộng binh thư từ 13 lên 29 trận pháp; 29 đội hình tọa độ không trùng nhau.
- Thêm Hạc dực, Ngư lân, Phương, Yển nguyệt, Tam tài, Cửu cung, Lục hoa, Xa luân, Câu hành, Bối thủy, Liên hoàn thủy, Kỳ môn, Thuẫn bích, Trường thương, Song long và Tàng phong.
- Mỗi trận có học thuyết, biên chế, vai trò, sức công/thủ, quân nhu, khắc chế và điểm yếu riêng.
- Địa hình/thời tiết ảnh hưởng trận chuyên biệt; AI tự chọn lại trận đủ quân và hợp đối thủ ở mỗi hiệp.

## 1.15.0

- Trận pháp được vẽ theo đội hình thật; Viên trận có bộ binh vòng ngoài, cung/nỏ ở tâm và Phong thỉ có kỵ binh làm mũi nhọn.
- Thành trì có cấp tường, độ bền thật, nâng cấp thành và công thành tập trung vào cổng/đoạn tường yếu.
- Kho vũ khí chế tạo vật tư tiêu hao: đá lăn, vạc dầu, chông nhọn, tên nỏ và hỏa dầu; mỗi lần dùng trừ tồn kho.
- Thêm đóng trại, tập kích, phát hiện phục kích, mở thành đầu hàng, rút lui/truy kích và tua nhanh 1–3 hiệp khi người chơi điều khiển.

## 1.14.0

- Chiến trường trực tiếp 5 phút/hiệp, công thành, quân nhu, 12 trận pháp, AI tự chỉ huy và người chơi tiếp quản.

## 1.13.5

- Bản đồ mở mặc định ở chế độ thuần: chỉ nền địa hình, tên và ranh giới châu/vùng.
- Thành trì, vùng kiểm soát, mỏ/ngư trường, quan đạo, hành quân/chiến sự và khí tượng trở thành các lớp bật/tắt độc lập.
- Dữ liệu thành, mỏ và hoạt động quân sự chỉ gọi API khi người dùng bật lớp tương ứng.
- Bộ lọc thành chỉ hiện khi lớp Thành trì đang bật; bộ lọc mỏ và khí tượng chỉ hiện cùng lớp tương ứng.
- Thêm nút “Chỉ bản đồ và ranh giới” để tắt toàn bộ lớp dữ liệu và xóa bộ lọc.
- Danh sách thành, chú giải và bảng thông tin thành đều ẩn trong chế độ bản đồ thuần.

## 1.13.4

- API Quan chức chuyển sang phân trang con trỏ, mặc định chỉ trả 10 chức mỗi lượt.
- Danh sách nhẹ không còn tải toàn bộ cấp dưới, lịch sử nhiệm kỳ và ứng viên bổ nhiệm.
- Cuộn gần cuối danh sách tự động tải trang tiếp theo; vẫn có nút tải thêm dự phòng.
- Chi tiết cấp dưới, tài sản, tham nhũng và nhiệm kỳ chỉ tải khi mở đúng một chức quan.
- Danh sách ứng viên chỉ tải khi Thiên tử/Admin bấm “Thay người”, và chỉ dựng một biểu mẫu đang mở.
- Thêm `content-visibility` và containment để trình duyệt bỏ qua kết xuất các hàng ngoài màn hình.

## 1.13.3

- Tách tải dữ liệu theo mức ưu tiên cho bản đồ, triều đình, sổ tước vị và thông tin chiến sự; nội dung chính hiện trước, dữ liệu phụ tải khi trình duyệt rảnh hoặc khi mở tab.
- Sửa chu kỳ khảo công quan chức từ 24 năm game xuống mỗi năm game; trung ương được xét hằng năm, địa phương luân phiên theo nhóm để tránh tải nặng.
- Tính lại thành tích người đang giữ chức theo dữ liệu hiện tại; chiến thắng và chiếm thành trực tiếp tăng hồ sơ quan chức.
- Thêm nhiệm kỳ 5 năm, ảnh hưởng tham nhũng và chênh lệch năng lực vào quyết định thay người; lưu năm bổ nhiệm và năm khảo công trong metadata.
- Tước vị có hai con đường đạt chuẩn: trị dân hoặc quân công. Cả hai vẫn cần đủ tổng công lao và nền tảng thành trì tối thiểu.
- Bàn Quản Trò hiện số lượt khảo công, chức quan đổi người và tước vị được sắc phong sau mỗi lần tua.

## 1.13.2

- Bỏ toàn bộ particle mưa/tuyết, gió, sương, nắng, sóng biển động, vòng mỏ và nét đường chuyển động trên bản đồ.
- Sóng biển và thời tiết chuyển thành ký hiệu SVG tĩnh; chỉ khói/lửa chiến trường còn animation.
- Giảm nhịp cập nhật tọa độ từ 2 giây xuống 10 giây và tải nền bản đồ từ 30 giây xuống 60 giây.
- Gỡ hoàn toàn dependency Leaflet và CSS Leaflet không còn sử dụng.
- Thêm trang Thông tin chiến sự: trận đang diễn ra, thắng–thua, quân lực, tổn thất, quyền kiểm soát thành và lịch sử đổi chủ.

## 1.13.1

- Thêm bộ lọc riêng cho loại khí tượng và loại điểm tài nguyên chiến lược trên bản đồ.
- Thêm ba mức hiệu ứng: tắt animation, nhẹ và đầy đủ; mặc định chọn nhẹ, máy yếu tự chọn tắt.
- Chế độ nhẹ giảm hạt mưa/tuyết xuống tối đa 4 mỗi cụm, giảm sóng, bóng đổ, vòng mỏ và animation sông/đường.
- Tự dừng animation, đồng hồ hành quân và lượt tải nền khi tab không còn hiển thị.
- Ghi nhớ mức hiệu ứng theo trình duyệt mà không thay đổi dữ liệu gameplay.

## 1.13.0

- Nâng AI lên tám tính cách, có bộ lập kế hoạch đa mục tiêu cho kinh tế, quân sự, ngoại giao, tình báo, viện trợ, điểm chiến lược và báo cáo.
- Thêm điểm tài nguyên ngẫu nhiên ổn định trên bản đồ, cắm cờ, đồn trú, tranh chấp, trữ lượng và khai thác chung theo liên minh vùng.
- Thành lớn nhất quản vùng; đồng bộ màu mọi thành, viền vùng và cờ tài nguyên.
- Thêm cửu phẩm quan chế, Lục Bộ, Đại Lý Tự, tướng quân, nhiệm kỳ, binh quyền, bổng lộc, tài sản, điều tra, mua quan, kế nhiệm và tranh quyền.
- Thêm xếp hạng công khai/thực tế: người cai trị chỉ có thể khai thấp; Admin thấy số thật và tỷ lệ che giấu.

## 1.12.0

- Phân đều chuyên môn thành, thế mạnh nổi bật và tài nguyên trội để mọi lựa chọn bộ lọc đều có dữ liệu hợp lý.
- Thành mới tự nhận chuyên môn từ nhóm đang ít thành nhất, có ưu tiên phù hợp địa hình.
- Zoom bản đồ neo theo vị trí con trỏ, tăng giới hạn lên 5,5× và hỗ trợ kéo tới toàn bộ mép/góc.

## 1.11.0

- Cân bằng sản xuất theo vùng bằng sản lượng nền và hệ số môi trường giới hạn 0,82–1,22.
- Thời tiết ngẫu nhiên có trọng số theo mùa, khí hậu, địa hình và vị trí bắc–nam.
- Bản đồ có animation mưa, tuyết, gió, sương, nắng và sóng biển.

## 1.3.0

- Nâng kho lên 18 tài nguyên: 5 chính, 5 phụ, 8 hiếm; thêm đá quý, ngọc bích, tơ lụa quý, trầm hương, ngựa thiên lý và huyền sắt.
- Mỗi tài nguyên có công dụng riêng trong dân sinh, công trình, ngoại giao, quân phục, tuyển quân hoặc nâng binh chủng.
- Mở rộng lên 30 công trình, bổ sung nhà dân, lâu đài, quán ăn, tửu quán, xưởng rèn, doanh trại, chuồng ngựa, y quán, dịch trạm, tháp canh, kho vũ khí và xưởng công thành.
- Chi phí công trình đổi sang hồ sơ vật liệu riêng theo công năng thay vì cùng một công thức gỗ/đá/sắt.
- Thêm 9 binh chủng, 10 cấp, tinh nhuệ, sĩ khí, trang bị, quân thủ thành, tuyển mộ và quân nhu theo giờ.
- Thêm tướng lĩnh với thống lĩnh, mưu lược, trí lực, trung thành và sở trường binh chủng.
- Thêm do thám có độ chính xác/khả năng bị phát hiện, hành quân theo đường ngắn nhất, tốc độ kỵ binh, dịch trạm và lực cản khí giới công thành.
- Thêm hệ thống chiến trường tính quân số, chỉ huy, khắc chế, địa hình, thời tiết, trận địa, thành phòng, lương, viện trợ và xác suất 5–95%.
- Kết quả lật kèo tự sinh lý do phù hợp như mưa lũ, dịch bệnh, phục kích, lạc đường, tin giả hoặc kho lương phát hỏa.
- Thêm phe, ngoại giao, cờ hiệu và hai màu quân phục do Thái thú hoặc cấp cao hơn tùy chỉnh.
- Thêm vai trò `ADMIN`, Bàn Quản Trò, quyền dựng trận/chọn random/ấn định phe thắng và nhật ký can thiệp công khai.
- Thêm giao diện quân sự–chiến trường và quản trò responsive, nhiều màu, hiệu ứng cờ, sĩ khí, cán cân trận và quân báo.
- Bổ sung 5 kiểm thử quân sự; tổng cộng 13 kiểm thử luật thuần.

## 1.2.0

- Thêm nền kinh tế tự động kết toán theo giờ thực, hỗ trợ bù tối đa 168 giờ khi máy chủ tắt.
- Từ v1.10.0: 1 năm game = 24 giờ thực tế; bốn mùa dài 6 giờ/mùa, có khí hậu theo vùng, địa hình và giờ.
- Thêm 5 tài nguyên chính, 5 tài nguyên phụ và 2 vật phẩm hiếm.
- Thêm 18 loại công trình, tối đa cấp 20, chi phí nâng cấp lũy tiến.
- Sản lượng tính theo địa hình, mùa, căn bậc hai dân số, dân ý, an ninh, cấp thành và công trình hỗ trợ.
- Ngọc trai/hải sản quý rơi theo xác suất xác định bằng thành + mốc giờ, không thể tải lại để quay thưởng.
- Thành tự tăng dân số, thu nhập, kinh nghiệm và cấp theo mức phát triển.
- Cuối mỗi năm hệ thống niêm phong 12% thu nhập; Thiên tử thu thủ công vào quốc khố.
- Thêm giao diện kho tài nguyên, quy hoạch công trình, sổ kết toán giờ và thuế triều đình.
- Dùng icon Game-icons.net có giấy phép CC BY 3.0 và emoji dự phòng khi ngoại tuyến.

## 1.1.0

- Thay bản đồ cũ bằng thiên hạ đồ vector nhiều màu với ranh giới đủ 13 châu thời Hán.
- Bổ sung Tây Vực, Khương, Hung Nô, Tiên Ti, Ô Hoàn, Cao Câu Ly, Sơn Việt, Nam Man và Lâm Ấp.
- Thêm sông lớn, dãy núi, quan ải, đô thành và hiệu ứng cảnh báo chiến sự.
- Thiên tử có thể bấm tọa độ X/Y để lập thành mới hoặc di chuyển thành hiện có.
- Thiên tử được đổi tên thành, tên Thái thú, quận/khu, châu, loại thành, màu, tài nguyên, dân ý, an ninh và chế độ AI.
- Khi đổi tên Thái thú của thành có người chơi, tên hiển thị tài khoản được phân công cũng tự đồng bộ.
- Cập nhật Prisma schema, seed và SQL Workbench đầy đủ cho dữ liệu bản đồ mới.

## 1.0.2

- Sửa lỗi `ParserError` do Windows PowerShell 5.1 đọc sai UTF-8 không BOM; `setup.ps1` nay dùng ASCII và CRLF để chạy ổn định trên Windows cũ.

## 1.0.1

- Sửa bộ cài không chạy khi `mysql.exe` không nằm trong PATH hoặc MySQL được cài ở ổ khác.
- Setup kết nối MySQL trực tiếp bằng Node.js và tự tạo database.
- Sửa cách ghi UTF-8 trong PowerShell để tương thích Windows PowerShell 5.1.
- `start.cmd` kiểm tra đủ ba thư mục thư viện và kết nối MySQL trước khi mở hệ thống.
- Thêm `database/02_full_schema.sql` chứa toàn bộ bảng, index và khóa ngoại để mở trực tiếp bằng MySQL Workbench.
- Thêm thông báo lỗi rõ ràng cho trường hợp MySQL Server chưa chạy hoặc sai mật khẩu.

## 1.0.0

- Bản đầu tiên gồm vòng lặp Lớp 0 và nền Lớp 1.
