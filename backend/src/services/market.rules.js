import { MILITARY_EQUIPMENT } from './equipment.rules.js';
import { RESOURCE_PRICES } from './trade.rules.js';

export const GOLD_TO_SILVER = 120;
export const MARKET_GRADES = {
  TRANG: { name: 'Phổ thông', color: '#e5e7eb', stock: 60000, target: 50000, multiplier: 1 },
  LUC: { name: 'Tốt', color: '#4ade80', stock: 30000, target: 26000, multiplier: 1.18 },
  LAM: { name: 'Hiếm', color: '#38bdf8', stock: 12000, target: 10000, multiplier: 1.45 },
  TIM: { name: 'Sử thi', color: '#c084fc', stock: 3500, target: 3000, multiplier: 1.9 },
  VANG: { name: 'Truyền thế', color: '#facc15', stock: 800, target: 700, multiplier: 2.8 },
  DO: { name: 'Chí bảo', color: '#fb5b5b', stock: 160, target: 140, multiplier: 4.2 },
  DEN: { name: 'Tuyệt phẩm', color: '#a3a3a3', stock: 36, target: 30, multiplier: 7 },
  LAP_LANH: { name: 'Thần thoại', color: '#f0abfc', stock: 9, target: 8, multiplier: 12 },
};

const RESOURCE_NAMES = {
  LUA_GAO: ['Lương thực', 'NHU_YEU_PHAM', 'TRANG', '🌾'], GO: ['Gỗ', 'NGUYEN_LIEU', 'TRANG', '🪵'], DA: ['Đá', 'NGUYEN_LIEU', 'TRANG', '🪨'], SAT: ['Sắt', 'NGUYEN_LIEU', 'LUC', '⛓'], CA: ['Cá', 'NHU_YEU_PHAM', 'TRANG', '🐟'], VAI: ['Vải', 'NHU_YEU_PHAM', 'LUC', '🧵'], MUOI: ['Muối', 'NHU_YEU_PHAM', 'LUC', '🧂'], DUOC_LIEU: ['Dược liệu', 'NHU_YEU_PHAM', 'LAM', '🌿'], GIA_SUC: ['Gia súc', 'NHU_YEU_PHAM', 'LAM', '🐂'], DO_GOM: ['Đồ gốm', 'THU_CONG', 'LUC', '🏺'], BAC_THO: ['Bạc thô', 'KIM_NGAN', 'LAM', '🥈'], SA_KHOANG_VANG: ['Sa khoáng vàng', 'KIM_NGAN', 'TIM', '🥇'], NGOC_TRAI: ['Ngọc trai', 'QUY_HIEM', 'TIM', '◉'], HAI_SAN_QUY: ['Hải sản quý', 'QUY_HIEM', 'TIM', '🦞'], DA_QUY: ['Đá quý', 'QUY_HIEM', 'VANG', '💎'], NGOC_BICH: ['Ngọc bích', 'QUY_HIEM', 'VANG', '🔷'], TO_LUA_QUY: ['Tơ lụa quý', 'QUY_HIEM', 'VANG', '🪡'], TRAM_HUONG: ['Trầm hương', 'QUY_HIEM', 'TIM', '🪔'], NGUA_THIEN_LY: ['Ngựa thiên lý', 'QUY_HIEM', 'DO', '🐎'], HUYEN_SAT: ['Huyền sắt', 'QUY_HIEM', 'DO', '⬛'],
};

export const REGION_MAP_CATALOG = {
  LUONG_CHAU: 'Lương Châu', TINH_CHAU: 'Tịnh Châu', U_CHAU: 'U Châu', KY_CHAU: 'Ký Châu', THANH_CHAU: 'Thanh Châu', DUYEN_CHAU: 'Duyện Châu',
  TU_LE: 'Tư Lệ', DU_CHAU: 'Dự Châu', TU_CHAU: 'Từ Châu', KINH_CHAU: 'Kinh Châu', DUONG_CHAU: 'Dương Châu', ICH_CHAU: 'Ích Châu', GIAO_CHAU: 'Giao Châu',
};
export const mapItemCode = (region) => `DIA_DO_${region}`;

const REGIONAL_MAP_ITEMS = Object.fromEntries(Object.entries(REGION_MAP_CATALOG).map(([region, name], index) => [mapItemCode(region), {
  name: `Địa đồ ${name}`, group: 'DIA_DO_QUAN_SU', grade: index % 4 === 0 ? 'DO' : 'VANG', icon: '圖', base: 4800 + index * 190,
  effect: { regionMap: region, validYears: 3, hostileTransit: true, cityAvoidance: true, routeSpeed: 12, routeDangerReduction: 18, maxPerCity: 1, advantage: `Mở lối bí mật xuyên ${name}, né thành trung gian và giảm nguy cơ phục kích.`, drawback: 'Chỉ đúng trong ba năm game và mất tác dụng ngay khi chủ vùng tái lập quan lộ.' },
  description: `Niên bản quân dụng của ${name}; cho phép hành quân theo lối bí mật mà không cần quyền mượn đường của vùng này.`
}]));

const STRATEGIC_ITEMS = {
  LENH_TAI_LAP_QUAN_LO: { name: 'Lệnh tái lập quan lộ', group: 'PHAN_GIAN_DIA_DO', grade: 'DO', icon: '令', base: 11000, effect: { action: 'REROUTE_REGION', rerouteStrength: 2, advantage: 'Đổi mạng đường vùng đang kiểm soát và vô hiệu mọi địa đồ cũ của vùng.', drawback: 'Tự làm thương vận nội vùng chậm 5% trong một năm để dân phu hoàn thiện đường mới.' }, description: 'Công lệnh huy động dịch trạm, dân phu và quân canh đổi đường đi nước bước của cả vùng.' },
  BIA_DA_NGHI_BINH: { name: 'Bia đá nghi binh', group: 'PHAN_GIAN_DIA_DO', grade: 'TIM', icon: '碑', base: 6200, effect: { action: 'DECOY_REROUTE', rerouteStrength: 1, routeDangerEnemy: 14, advantage: 'Tạo biển chỉ đường giả và làm địa đồ đối phương lỗi thời.', drawback: 'Thương nhân phe mình cũng tăng 4% nguy cơ đi nhầm trong một năm.' }, description: 'Hệ thống mốc giả có chủ ý, buộc trinh sát địch cập nhật lại toàn bộ lộ tuyến.' },
  MAT_LENH_PHONG_DICH_TRAM: { name: 'Mật lệnh phong dịch trạm', group: 'PHAN_GIAN_DIA_DO', grade: 'VANG', icon: '封', base: 7600, effect: { action: 'CLOSE_RELAY', rerouteStrength: 1, blockadeYears: 1, advantage: 'Đóng một cửa ngõ nguy hiểm và ép quân địch đi đường vòng.', drawback: 'Tuyến bị đóng cũng không phục vụ viện trợ hoặc giao thương phe mình.' }, description: 'Niêm phong một dịch trạm trong một năm game, trực tiếp đổi trạng thái tuyến trên bản đồ.' },
  HOA_HIEU_DOI_BEN: { name: 'Hỏa hiệu đổi bến', group: 'PHAN_GIAN_DIA_DO', grade: 'VANG', icon: '烽', base: 7100, effect: { action: 'WATER_REROUTE', rerouteStrength: 1, waterSafety: 16, advantage: 'Đổi bến sông, bến biển và làm mới thủy đồ của vùng.', drawback: 'Không tác động quan đạo sâu trong đất liền.' }, description: 'Mạng hỏa hiệu bí mật giúp dời bến cập quân và đánh lạc hướng thủy quân đối phương.' },
  QUAN_AN_THONG_HANH: { name: 'Quan ấn thông hành', group: 'HANH_QUAN', grade: 'VANG', icon: '印', base: 6900, effect: { neutralPassage: 1, routeSpeed: 5, routeDangerPenalty: 7, validYears: 2, advantage: 'Cho phép đi qua một vùng trung lập không thù địch khi chưa có hiệp ước mượn đường.', drawback: 'Đi bằng công văn công khai nên tăng 7% nguy cơ bị theo dõi.' }, description: 'Ấn tín thương–quân dùng để thương lượng từng cửa ải; không vượt được vùng đang thù địch.' },
  MAT_TIN_DOI_DUONG: { name: 'Mật tín đổi đường', group: 'HANH_QUAN', grade: 'TIM', icon: '密', base: 3700, effect: { routeDangerReduction: 18, routeSpeedPenalty: 8, advantage: 'Giảm mạnh khả năng rơi vào ổ phục kích.', drawback: 'Đường vòng kín đáo làm tốc độ hành quân giảm 8%.' }, description: 'Chỉ thị đổi lộ trình ngay trước giờ xuất phát, an toàn hơn nhưng chậm hơn.' },
  KIM_CHI_NAM_QUAN: { name: 'Kim chỉ nam quân dụng', group: 'HANH_QUAN', grade: 'TIM', icon: '針', base: 4100, effect: { routeSpeed: 10, ambushDetection: 6, metalInterference: 4, advantage: 'Tăng tốc 10% và phát hiện phục binh sớm hơn.', drawback: 'Ở vùng mỏ huyền sắt có 4% sai lệch định hướng.' }, description: 'La bàn tinh chỉnh cho tiền quân, hữu dụng khi rừng rậm hoặc trời tối.' },
  THIEN_VAN_BAN: { name: 'Thiên văn bàn', group: 'HANH_QUAN', grade: 'VANG', icon: '星', base: 5700, effect: { weatherResistance: 15, scoutAccuracy: 5, nightPenalty: 5, advantage: 'Giảm ảnh hưởng thời tiết và tăng độ chính xác trinh sát.', drawback: 'Quan sát ban đêm cần dừng quân, giảm 5% tốc độ.' }, description: 'Dụng cụ xem sao, đo gió và dự báo mưa cho chiến dịch dài ngày.' },
  DIA_BAN_SON_HA: { name: 'Địa bàn sơn hà', group: 'HANH_QUAN', grade: 'DO', icon: '盤', base: 9800, effect: { siegeRouteSpeed: 14, routeDangerReduction: 8, cavalrySpeedPenalty: 6, advantage: 'Chọn được đường rộng cho máy công thành và xe lương.', drawback: 'Đoàn kỵ binh bị ghìm tốc 6% để bảo vệ khí giới nặng.' }, description: 'Sa bàn nổi mô tả độ dốc, nền đất và đoạn đường chịu tải trọng lớn.' },
  PHU_QUA_SONG: { name: 'Phù qua sông', group: 'HANH_QUAN', grade: 'LAM', icon: '渡', base: 2100, effect: { riverCrossing: 18, waterDiseaseResist: 7, dryLandPenalty: 3, advantage: 'Tăng hiệu suất vượt sông và giảm bệnh do nước bẩn.', drawback: 'Vật tư cồng kềnh làm chậm 3% trên đường khô.' }, description: 'Bộ thẻ bến, dây đo nước và dấu hiệu nhận biết dòng chảy an toàn.' },
  HAI_DO_VEN_BO: { name: 'Hải đồ ven bờ', group: 'HANH_QUAN', grade: 'TIM', icon: '海', base: 4500, effect: { seaRouteSpeed: 16, stormResist: 9, inlandPenalty: 5, advantage: 'Tăng tốc thủy quân ven biển và giảm tác động bão.', drawback: 'Không có giá trị trong nội địa, mang theo còn chiếm tải trọng.' }, description: 'Hải đồ ghi đá ngầm, thủy triều và điểm lấy nước dọc duyên hải.' },
  SO_TAY_DICH_TRAM: { name: 'Sổ tay dịch trạm', group: 'QUAN_NHU', grade: 'LAM', icon: '驛', base: 2600, effect: { marchSupplyReduction: 6, routeSpeed: 4, spyExposure: 5, advantage: 'Giảm 6% quân nhu và đổi ngựa nhanh tại trạm.', drawback: 'Danh sách trạm nếu bị cướp làm tăng 5% nguy cơ lộ mạng tiếp vận.' }, description: 'Sổ liên lạc các trạm thay ngựa, kho nước và điểm sửa xe.' },
  MAT_THU_TRINH_SAT: { name: 'Mật thư trinh sát', group: 'TINH_BAO', grade: 'TIM', icon: '書', base: 3900, effect: { scoutingAccuracy: 11, scoutSpeed: 8, capturedIntelRisk: 9, advantage: 'Tăng độ chính xác 11% và tốc độ truyền tin 8%.', drawback: 'Trinh sát bị bắt có 9% nguy cơ để lộ mục tiêu thật.' }, description: 'Mẫu mật mã và quy trình báo tin dành riêng cho toán thám mã.' },
  ONG_NHIN_DA_QUANG: { name: 'Ống nhìn dạ quang', group: 'TINH_BAO', grade: 'VANG', icon: '◉', base: 6500, effect: { nightScout: 18, ambushDetection: 12, daylightGlare: 4, advantage: 'Do thám đêm và phát hiện hỏa điểm phục kích tốt hơn.', drawback: 'Ban ngày phản quang làm tăng 4% nguy cơ bị phát hiện.' }, description: 'Thấu kính phủ khoáng phát sáng nhẹ, chuyên dùng quan sát trong đêm.' },
  BO_CAU_QUAN_DUNG: { name: 'Bồ câu quân dụng', group: 'TINH_BAO', grade: 'LAM', icon: '鴿', base: 2300, effect: { intelligenceSpeed: 20, messageLossRisk: 8, advantage: 'Rút ngắn 20% thời gian nhận tin chiến trường.', drawback: 'Có 8% nguy cơ chim lạc hoặc bị cung thủ bắn hạ.' }, description: 'Lồng chim, mã vòng chân và đàn bồ câu đã huấn luyện theo dịch trạm.' },
  MUC_TANG_HINH: { name: 'Mực tàng hình', group: 'TINH_BAO', grade: 'DO', icon: '墨', base: 8900, effect: { declarationDeception: 16, scoutAccuracy: 4, rainFailure: 12, advantage: 'Che giấu quân lệnh và tạo bản khai giả thuyết phục hơn.', drawback: 'Gặp mưa có 12% nguy cơ chữ hiện loang, phản tác dụng.' }, description: 'Mực bí truyền chỉ hiện khi hơ nóng, phù hợp mật lệnh và bản khai quân lực.' },
  CO_HIEU_GIA: { name: 'Cờ hiệu giả', group: 'TINH_BAO', grade: 'TIM', icon: '旗', base: 4300, effect: { ambushPower: 13, retreatSafety: 7, moralePenalty: 4, advantage: 'Tăng sức phục kích và giúp rút lui lẫn trong đội hình giả.', drawback: 'Quân mình dễ nhầm hiệu lệnh, giảm 4 điểm sĩ khí chiến đấu.' }, description: 'Bộ cờ mô phỏng nhiều phiên hiệu, dùng nghi binh hoặc chia nhỏ đoàn quân.' },
  THUOC_TRU_TA: { name: 'Thuốc trừ tà dịch', group: 'Y_DUOC', grade: 'TIM', icon: '藥', base: 3600, effect: { diseaseResist: 22, healing: 6, moralePenalty: 2, advantage: 'Giảm mạnh bệnh tật và hỗ trợ cứu chữa thương binh.', drawback: 'Mùi thuốc nồng làm quân khó chịu, giảm 2 điểm sĩ khí.' }, description: 'Gói dược liệu xông trại, sát trùng nước và xử lý xác súc vật.' },
  RUOU_HUNG_QUAN: { name: 'Rượu hùng quân', group: 'Y_DUOC', grade: 'LAM', icon: '酒', base: 1900, effect: { battleMorale: 12, coldResist: 6, battleEquipmentPenalty: 5, advantage: 'Tăng sĩ khí 12 điểm và chống rét tạm thời.', drawback: 'Say rượu làm hiệu quả trang bị giảm 5 điểm.' }, description: 'Rượu mạnh cấp theo khẩu phần trước trận, hiệu quả cao nhưng không thể lạm dụng.' },
  TRA_GUNG_KHO: { name: 'Trà gừng khô', group: 'Y_DUOC', grade: 'LUC', icon: '茶', base: 620, effect: { coldResist: 12, diseaseResist: 5, heatPenalty: 3, advantage: 'Giảm suy kiệt khi hành quân lạnh và tăng kháng bệnh.', drawback: 'Ở vùng nắng gắt làm tăng nhu cầu nước 3%.' }, description: 'Khẩu phần nhẹ, rẻ và hữu dụng cho quân đóng vùng cao lạnh.' },
  DAU_CHONG_AM: { name: 'Dầu chống ẩm', group: 'QUAN_NHU', grade: 'LAM', icon: '油', base: 1700, effect: { rangedWeatherResistance: 14, fireRisk: 5, advantage: 'Giữ dây cung, nỏ và áo giáp khỏi ẩm trong mưa.', drawback: 'Dễ bắt lửa, tăng 5% thiệt hại nếu kho quân nhu bị hỏa công.' }, description: 'Dầu phủ vũ khí và dây cung, cần bảo quản cách xa hỏa cụ.' },
  TU_DOAN_Y: { name: 'Túi đoản y', group: 'Y_DUOC', grade: 'VANG', icon: '囊', base: 5300, effect: { commanderSurvival: 8, healing: 10, routeSpeedPenalty: 3, advantage: 'Tăng cơ hội cứu chủ tướng và sơ cứu quân trọng thương.', drawback: 'Đội hộ y đi kèm làm tốc độ hành quân giảm 3%.' }, description: 'Túi cứu thương cao cấp kèm cáng gấp, kim khâu và thuốc cầm máu.' },
  DAY_THUNG_TAY_VUC: { name: 'Dây thừng Tây Vực', group: 'CONG_THANH', grade: 'TIM', icon: '索', base: 3200, effect: { siegeEquipment: 9, cliffSafety: 12, wetPenalty: 4, advantage: 'Tăng hiệu quả máy công thành và an toàn qua vách dốc.', drawback: 'Ngấm nước làm giảm 4% tốc độ kéo khí giới.' }, description: 'Dây bện nhiều lớp chịu lực cao, dùng cho thang mây, máy bắn đá và cầu tạm.' },
  MOC_NGU_HANH_QUAN: { name: 'Mộc ngưu hành quân', group: 'QUAN_NHU', grade: 'VANG', icon: '牛', base: 6800, effect: { carryingCapacity: 18, marchSupplyReduction: 5, mountainSpeedPenalty: 7, advantage: 'Tăng tải vận 18% và giảm hao quân nhu 5%.', drawback: 'Đường núi hẹp làm đoàn xe chậm 7%.' }, description: 'Xe vận lương cân bằng tải, bền trên đồng bằng nhưng khó xoay trở ở sơn đạo.' },
  NANG_VU_LIEN: { name: 'Nang vũ liên', group: 'QUAN_KHI', grade: 'TIM', icon: '箭', base: 3400, effect: { rangedEquipment: 9, arrowEfficiency: 14, fireRisk: 3, advantage: 'Tăng hiệu quả cung nỏ và giảm 14% lượng tên tiêu hao.', drawback: 'Nang tên khô dễ bén lửa khi trại bị tập kích.' }, description: 'Nang tên nhiều ngăn giúp cung thủ rút tên nhanh và bảo quản đầu tên theo loại.' },
  HOA_DAU_CONG_THANH: { name: 'Hỏa dầu công thành', group: 'CONG_THANH', grade: 'DO', icon: '火', base: 9200, effect: { siegeEquipment: 16, wallDamage: 12, selfFireRisk: 9, advantage: 'Tăng sức phá cổng, tường và gây áp lực lớn lên quân thủ.', drawback: 'Kho dầu bị đánh trúng có 9% nguy cơ gây tổn thất ngược.' }, description: 'Hỗn hợp dầu đặc cho hỏa tiễn và phá cổng; mạnh nhưng cực khó vận chuyển.' },
  KEO_BAN_LE_QUAN_DUNG: { name: 'Keo và bản lề quân dụng', group: 'QUAN_KHI', grade: 'LAM', icon: '鉸', base: 2400, effect: { equipmentRepair: 15, battleEquipment: 5, carryingPenalty: 3, advantage: 'Sửa nhanh khiên, nỏ, xe và tăng độ sẵn sàng trang bị.', drawback: 'Bộ dụng cụ nặng làm giảm 3% tải lương còn lại.' }, description: 'Hòm phụ tùng chuẩn hóa dành cho thợ quân khí đi theo đại quân.' },
};

const EXCLUSIVE_ITEMS = {
  LENH_BAI_THUONG_GIOI: { name: 'Lệnh bài Thương giới', group: 'DOC_QUYEN_CHO', grade: 'TIM', icon: '令', base: 1800, effect: { prosperity: 2 }, description: 'Chỉ bán tại Chợ thế giới; tăng uy tín thương mại và phồn vinh cho thành.' },
  BAN_DO_VAN_LUONG_TAY_VUC: { name: 'Bản đồ vận lương Tây Vực', group: 'DOC_QUYEN_CHO', grade: 'VANG', icon: '圖', base: 4200, effect: { marchSupplyReduction: 8 }, description: 'Tối ưu đóng gói, giảm 8% mức quân nhu gợi ý cho chiến dịch.' },
  DUOC_HOAN_CUU_MENH: { name: 'Dược hoàn cứu mệnh', group: 'DOC_QUYEN_CHO', grade: 'DO', icon: '丹', base: 8500, effect: { commanderSurvival: 12, diseaseResist: 18 }, description: 'Tăng cơ hội sống sót của tướng và sức kháng bệnh khi mang theo.' },
  KINH_VIEN_VONG_HAI_NGOAI: { name: 'Kính viễn vọng hải ngoại', group: 'DOC_QUYEN_CHO', grade: 'DEN', icon: '◎', base: 16000, effect: { scoutingAccuracy: 15 }, description: 'Khí cụ hiếm chỉ có ở chợ, tăng độ chính xác do thám.' },
  THIEN_CO_HOP: { name: 'Thiên cơ hộp', group: 'DOC_QUYEN_CHO', grade: 'LAP_LANH', icon: '✦', base: 48000, effect: { tactics: 10, influence: 8 }, description: 'Cơ quan bí mật tăng mưu thuật và ảnh hưởng; thường chỉ xuất hiện trong đấu giá.' },
  ...REGIONAL_MAP_ITEMS,
  ...STRATEGIC_ITEMS,
};

function equipmentBase(rule) { return Math.max(8, Math.ceil(Object.entries(rule.cost || {}).reduce((sum, [type, amount]) => sum + Number(amount) * Number(RESOURCE_PRICES[type] || 100), 0) * 1.35)); }
function equipmentGrade(rule, code) { if (rule.rare) return code.includes('THIEN_LY') ? 'DEN' : 'DO'; if (['MAY_BAN_DA', 'THUYEN_CHIEN', 'GIAP_SAT'].includes(code)) return 'TIM'; if (['NO_NANG', 'DAO_KY', 'CUNG_KY'].includes(code)) return 'LAM'; return 'LUC'; }

export const MARKET_CATALOG = {
  ...Object.fromEntries(Object.entries(RESOURCE_NAMES).map(([code, [name, group, grade, icon]]) => [code, { code, name, group, kind: 'TAI_NGUYEN', grade, icon, base: RESOURCE_PRICES[code], description: `${name} từ kho tiếp tế trung lập; mọi thành và mọi phe đều có thể giao dịch.` }])),
  ...Object.fromEntries(Object.entries(MILITARY_EQUIPMENT).map(([code, rule]) => [code, { code, name: rule.name, group: rule.group === 'BAO_VAT' ? 'BAO_VAT' : 'QUAN_KHI', kind: 'QUAN_KHI', grade: equipmentGrade(rule, code), icon: rule.rare ? '✦' : '⚔', base: equipmentBase(rule), effect: rule.effect, description: rule.rare ? 'Bảo vật rèn từ nguyên liệu siêu hiếm, có thể đưa ra đấu giá.' : `Trang bị trực tiếp cho ${rule.group.replaceAll('_', ' ').toLowerCase()}.` }])),
  ...Object.fromEntries(Object.entries(EXCLUSIVE_ITEMS).map(([code, item]) => [code, { code, kind: 'QUAN_KHI', marketOnly: true, ...item }])),
};

export function bulkDiscount(quantity) { const value = Number(quantity || 0); if (value >= 5000) return .14; if (value >= 1000) return .1; if (value >= 200) return .065; if (value >= 50) return .035; return 0; }

export function marketQuote(item, quantity = 1, side = 'BUY', currency = 'BAC') {
  const stock = Math.max(0, Number(item.soLuong || 0)); const target = Math.max(1, Number(item.tonKhoMucTieu || 1));
  const scarcity = target / Math.max(1, stock); const scarcityFactor = Math.min(5.5, Math.max(.62, .55 + Math.pow(scarcity, .78)));
  const demandFactor = Math.min(2.2, Math.max(.72, Number(item.nhuCau || 1)));
  const rawBuy = Math.max(1, Math.round(Number(item.giaGocBac || 1) * scarcityFactor * demandFactor));
  const discount = side === 'BUY' ? bulkDiscount(quantity) : 0; const silverUnit = side === 'SELL' ? Math.max(1, Math.floor(rawBuy * .82)) : Math.max(1, Math.ceil(rawBuy * (1 - discount)));
  const silverTotal = silverUnit * Number(quantity); const goldTotal = Math.max(1, Math.ceil(silverTotal / GOLD_TO_SILVER));
  return { unit: currency === 'VANG' ? Math.max(1, Math.ceil(silverUnit / GOLD_TO_SILVER)) : silverUnit, total: currency === 'VANG' ? goldTotal : silverTotal, silverUnit, silverTotal, goldTotal, discount, scarcity: Math.round(scarcity * 100) / 100, stockRatio: Math.round(stock / target * 100) };
}

export function priceTrend(current, previous) { const delta = Number(current || 0) - Number(previous || 0); return { direction: delta > 0 ? 'UP' : delta < 0 ? 'DOWN' : 'FLAT', delta, percent: previous ? Math.round(delta * 1000 / previous) / 10 : 0 }; }

export function deliveryMinutes(quantity, grade = 'TRANG') { const rarityDelay = ['DO', 'DEN', 'LAP_LANH'].includes(grade) ? 3 : ['TIM', 'VANG'].includes(grade) ? 2 : 1; const previousPace = Math.min(12, rarityDelay + Math.ceil(Number(quantity || 1) / 2000)); return Math.max(1, Math.floor(previousPace * .75)); }

const RESTOCK_RULES = {
  TRANG: { chance: .78, share: .2, minimum: 800 }, LUC: { chance: .7, share: .18, minimum: 400 },
  LAM: { chance: .6, share: .15, minimum: 120 }, TIM: { chance: .46, share: .12, minimum: 30 },
  VANG: { chance: .34, share: .09, minimum: 8 }, DO: { chance: .22, share: .07, minimum: 2 },
  DEN: { chance: .12, share: .05, minimum: 1 }, LAP_LANH: { chance: .07, share: .04, minimum: 1 },
};

export function marketRestockPlan(item, random = Math.random()) {
  const stock = Math.max(0, Number(item.soLuong || 0));
  const target = Math.max(1, Number(item.tonKhoMucTieu || 1));
  const missing = Math.max(0, target - stock);
  if (!missing) return { amount: 0, triggered: false, emergency: false };
  const rule = RESTOCK_RULES[item.phamCap] || RESTOCK_RULES.TRANG;
  const ratio = stock / target;
  const emergency = item.loaiKho === 'TAI_NGUYEN' && ratio <= .05;
  const chance = Math.min(.98, rule.chance + (ratio < .25 ? .14 : 0)) * (item.chiCho ? .55 : 1);
  if (!emergency && Number(random) >= chance) return { amount: 0, triggered: false, emergency: false };
  const scarcityBoost = ratio < .1 ? 1.65 : ratio < .35 ? 1.3 : 1;
  const amount = Math.min(missing, Math.max(rule.minimum, Math.ceil(missing * rule.share * scarcityBoost)));
  return { amount, triggered: amount > 0, emergency };
}

export function inferredGrade(item) { const ratio = Number(item.soLuong || 0) / Math.max(1, Number(item.tonKhoMucTieu || 1)); if (ratio <= .06) return 'LAP_LANH'; if (ratio <= .14) return 'DEN'; if (ratio <= .28) return 'DO'; return item.phamCap; }

export function marketInventoryBonus(rows = [], key) { return Math.min(40, rows.reduce((sum, row) => sum + (Number(row.soLuong || 0) > 0 ? Number(row.hieuUng?.[key] || 0) : 0), 0)); }
