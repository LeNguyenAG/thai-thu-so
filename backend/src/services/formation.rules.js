import { aggregateArmyByType } from './armyStack.rules.js';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number(value) || 0));
}

export const FORMATION_SCHOOLS = Object.freeze({
  DOT_PHA: {
    code: 'DOT_PHA',
    name: 'Xung kích · Đột phá',
    short: 'Đột phá',
    counters: ['BAO_VAY', 'KY_BIEN'],
    weakTo: ['KIEN_THU'],
    summary: 'Mũi nhọn kỵ–bộ đánh thẳng xuyên cánh mỏng, phá thế vây và chặn địch kịp lập kỳ trận.',
  },
  BAO_VAY: {
    code: 'BAO_VAY',
    name: 'Bao vây · Khép cánh',
    short: 'Bao vây',
    counters: ['LUAN_PHIEN'],
    weakTo: ['DOT_PHA', 'KY_BIEN'],
    summary: 'Hai cánh xòe rộng khóa đường lui và đánh sườn đội hình biến hóa, nhưng dễ vỡ nếu trung quân bị xuyên.',
  },
  KIEN_THU: {
    code: 'KIEN_THU',
    name: 'Kiên thủ · Phương viên',
    short: 'Kiên thủ',
    counters: ['DOT_PHA'],
    weakTo: ['LUAN_PHIEN'],
    summary: 'Khiên–thương dựng lũy chặn đứng kỵ binh xung kích, nhưng chuyển trận chậm và kỵ hỏa công/công thành.',
  },
  KY_BIEN: {
    code: 'KY_BIEN',
    name: 'Kỳ binh · Trí lực',
    short: 'Kỳ biến',
    counters: ['BAO_VAY', 'LUAN_PHIEN'],
    weakTo: ['DOT_PHA'],
    summary: 'Phục kích, nghi binh và trận pháp đa tầng đòi hỏi chủ tướng hoặc quân sư có Trí lực/Mưu lược cao.',
  },
  LUAN_PHIEN: {
    code: 'LUAN_PHIEN',
    name: 'Biến hóa · Công thành',
    short: 'Biến hóa',
    counters: ['KIEN_THU'],
    weakTo: ['BAO_VAY'],
    summary: 'Luân phiên tiến thoái, hỏa công và công thành chuyên phá trận địa tĩnh, dễ bị móc sườn nếu thiếu yểm hộ.',
  },
});

export const FORMATION_FACTORS = {
  CAN_THAN: { name: 'Cẩn trận', school: 'LUAN_PHIEN', minIntel: 0, mobility: 1, doctrine: 'Đội hình hàng ngang cơ bản, dễ giữ lệnh và đổi hướng.', role: 'CAN_BANG', attack: 1, defense: 1.03, supply: 1, requires: { BO_BINH: 50 }, counters: [], weakTo: [] },
  XUNG_PHONG: { name: 'Xung phong trận', school: 'DOT_PHA', minIntel: 0, mobility: 0.96, doctrine: 'Bộ binh dồn khối đánh thẳng, đổi phòng ngự lấy sức ép ban đầu.', role: 'DOT_PHA', attack: 1.14, defense: .88, supply: 1.12, requires: { BO_BINH: 100 }, counters: ['NGHI_BINH', 'HAC_DUC'], weakTo: ['NHAN_TU', 'PHUC_KICH', 'NGU_LAN'] },
  PHUC_KICH: { name: 'Phục kích trận', school: 'KY_BIEN', minIntel: 58, mobility: 0.94, doctrine: 'Quân ẩn ở hai mép trận địa, cung mở màn rồi bộ binh khóa đường lui.', role: 'PHUC_KICH', attack: 1.1, defense: .96, supply: .96, requires: { CUNG_THU: 50, BO_BINH: 50 }, counters: ['XUNG_PHONG', 'TRUONG_XA', 'VAY_HAM'], weakTo: ['NGUYEN_UYEN', 'TAM_TAI', 'BAT_QUAI'], terrain: { RUNG: 1.18, NUI: 1.14, DOI: 1.08 }, weather: { SUONG_MU: 1.18 } },
  CO_THU: { name: 'Cố thủ trận', school: 'KIEN_THU', minIntel: 0, mobility: 0.68, cavalryCounter: 0.84, fireVulnerability: 1.14, doctrine: 'Nhiều lớp bộ binh bám công sự, cung nỏ giữ tuyến sau.', role: 'THU_THANH', attack: .9, defense: 1.17, supply: .9, requires: { BO_BINH: 100, CUNG_THU: 30 }, counters: ['PHONG_THI'], weakTo: ['VAY_HAM', 'HOA_CONG', 'TANG_PHONG'] },
  VAY_HAM: { name: 'Vây hãm trận', school: 'LUAN_PHIEN', minIntel: 50, mobility: 0.72, wallBonus: 1.15, doctrine: 'Bộ binh tạo vòng khóa, khí giới công thành tập trung vào điểm yếu.', role: 'CONG_THANH', attack: 1.09, defense: .92, supply: 1.24, requires: { CONG_THANH: 20, BO_BINH: 100 }, counters: ['CO_THU', 'BAT_MON', 'PHUONG_TRAN'], weakTo: ['PHUC_KICH', 'KY_MON'] },
  NGHI_BINH: { name: 'Nghi binh trận', school: 'KY_BIEN', minIntel: 62, mobility: 1.04, doctrine: 'Cờ giả và kỵ xạ phân tán làm đối phương đoán sai chủ lực.', role: 'NGHI_BINH', attack: 1.04, defense: .98, supply: 1.02, requires: { KY_XA: 20, BO_BINH: 50 }, counters: ['NGUYEN_UYEN', 'TRUONG_THUONG'], weakTo: ['XUNG_PHONG', 'CUU_CUNG', 'BAT_QUAI'], weather: { SUONG_MU: 1.18 } },
  NHAN_TU: { name: 'Nhạn tự trận', school: 'LUAN_PHIEN', minIntel: 52, mobility: 0.94, doctrine: 'Hai cánh chéo mở trường bắn và đón mũi xung kích vào giữa.', role: 'PHAN_KICH', attack: 1.05, defense: 1.08, supply: 1.03, requires: { THUONG_BINH: 80, CUNG_THU: 50 }, counters: ['XUNG_PHONG', 'PHONG_THI'], weakTo: ['NGU_LAN', 'HOA_CONG', 'SONG_LONG'] },
  PHONG_THI: { name: 'Phong thỉ trận', school: 'DOT_PHA', minIntel: 54, mobility: 1.08, doctrine: 'Kỵ binh làm đầu tên xuyên trận, thương binh nối trục và cung trợ chiến.', role: 'DOT_PHA', attack: 1.18, defense: .82, supply: 1.16, requires: { KY_BINH: 60, KY_XA: 20, THUONG_BINH: 40 }, counters: ['HAC_DUC', 'HOA_CONG'], weakTo: ['NHAN_TU', 'CO_THU', 'PHUONG_TRAN', 'TRUONG_THUONG', 'BAT_QUAI'], terrain: { DONG_BANG: 1.08, RUNG: .84, NUI: .78, SA_MAC: 1.04 } },
  NGUYEN_UYEN: { name: 'Uyên ương trận', school: 'LUAN_PHIEN', minIntel: 56, mobility: 0.95, doctrine: 'Tổ chiến đấu nhỏ phối hợp khiên, thương và cung, tự che chở lẫn nhau.', role: 'HON_HOP', attack: 1.07, defense: 1.07, supply: 1.06, requires: { BO_BINH: 100, THUONG_BINH: 50, CUNG_THU: 50 }, counters: ['PHUC_KICH'], weakTo: ['NGHI_BINH', 'NGU_LAN'], terrain: { RUNG: 1.08, DOI: 1.06 } },
  TRUONG_XA: { name: 'Trường xà trận', school: 'BAO_VAY', minIntel: 55, mobility: 1.06, doctrine: 'Đội hình dài theo đường hẹp, đầu đuôi tiếp ứng nhanh nhưng sườn mỏng.', role: 'DUONG_HEP', attack: 1.11, defense: .94, supply: .98, requires: { BO_BINH: 150, KY_BINH: 30 }, counters: ['BAT_MON'], weakTo: ['PHUC_KICH', 'CAU_HANH', 'HAC_DUC'], terrain: { NUI: 1.14, DOI: 1.1, RUNG: 1.06, DONG_BANG: .95 } },
  BAT_MON: { name: 'Bát môn kim tỏa', school: 'KY_BIEN', minIntel: 74, mobility: 0.7, cavalryCounter: 0.85, doctrine: 'Tám cụm quân xoay quanh trung quân, nhiều cửa thật giả để bẻ xung kích.', role: 'DA_TANG', attack: .95, defense: 1.23, supply: 1.12, requires: { BO_BINH: 200, THUONG_BINH: 80, CUNG_THU: 80, HO_VE: 30 }, counters: ['PHONG_THI', 'NGHI_BINH'], weakTo: ['VAY_HAM', 'TANG_PHONG', 'TRUONG_XA'] },
  HOA_CONG: { name: 'Hỏa công trận', school: 'LUAN_PHIEN', minIntel: 65, mobility: 0.9, wallBonus: 1.12, doctrine: 'Cung hỏa và khí giới đốt trại, công sự hoặc đội hình dày.', role: 'HOA_CONG', attack: 1.16, defense: .86, supply: 1.2, requires: { CUNG_THU: 80, CONG_THANH: 15 }, counters: ['CO_THU', 'NHAN_TU', 'NGU_LAN', 'PHUONG_TRAN', 'LIEN_HOAN'], weakTo: ['PHONG_THI'], terrain: { RUNG: 1.22, SONG: 1.06, BIEN: 1.04 }, weather: { MUA_LON: .7, GIO_MANH: 1.28, NANG_GAT: 1.14, BAO_TUYET: .78 } },
  VIEN_TRAN: { name: 'Viên trận', school: 'KIEN_THU', minIntel: 50, mobility: 0.66, cavalryCounter: 0.76, fireVulnerability: 1.18, doctrine: 'Bộ binh khép vòng ngoài, cung nỏ ở tâm bắn qua các khe phòng tuyến.', role: 'BAO_VE', attack: .96, defense: 1.18, supply: 1.08, requires: { BO_BINH: 120, CUNG_THU: 50 }, counters: ['PHONG_THI', 'XUNG_PHONG'], weakTo: ['VAY_HAM', 'HOA_CONG'] },
  HAC_DUC: { name: 'Hạc dực trận', school: 'BAO_VAY', minIntel: 58, mobility: 0.96, doctrine: 'Trung quân giữ chân, hai cánh cung–kỵ xòe rộng rồi khép lại bao sườn.', role: 'BAO_VAY', attack: 1.11, defense: .95, supply: 1.09, requires: { CUNG_THU: 100, KY_BINH: 40, BO_BINH: 80 }, counters: ['TRUONG_XA', 'BOI_THUY'], weakTo: ['PHONG_THI', 'THUAN_BICH', 'BAT_QUAI'], terrain: { DONG_BANG: 1.08, NUI: .88, RUNG: .9 } },
  NGU_LAN: { name: 'Ngư lân trận', school: 'LUAN_PHIEN', minIntel: 54, mobility: 0.94, earlyShield: 0.85, doctrine: 'Các khối quân so le như vảy cá, lớp trước mệt thì lớp sau tiến thay.', role: 'LUAN_PHIEN', attack: 1.09, defense: 1.08, supply: 1.05, requires: { BO_BINH: 120, THUONG_BINH: 60, CUNG_THU: 40 }, counters: ['NHAN_TU', 'XUNG_PHONG', 'NGUYEN_UYEN'], weakTo: ['HOA_CONG', 'YEN_NGUYET'] },
  PHUONG_TRAN: { name: 'Phương trận', school: 'KIEN_THU', minIntel: 55, mobility: 0.65, cavalryCounter: 0.68, fireVulnerability: 1.24, doctrine: 'Thương và khiên tạo bốn cạnh, cung nỏ cùng chỉ huy đứng trong lõi.', role: 'CHONG_KY', attack: .94, defense: 1.22, supply: 1.09, requires: { THUONG_BINH: 120, BO_BINH: 100, NO_BINH: 40 }, counters: ['PHONG_THI', 'SONG_LONG'], weakTo: ['VAY_HAM', 'HOA_CONG', 'TANG_PHONG'] },
  YEN_NGUYET: { name: 'Yển nguyệt trận', school: 'BAO_VAY', minIntel: 60, mobility: 0.95, doctrine: 'Đội hình trăng khuyết nhử địch vào lòng lõm rồi hai đầu cánh ép sườn.', role: 'KHEP_CANH', attack: 1.13, defense: 1.01, supply: 1.1, requires: { BO_BINH: 100, KY_BINH: 60, CUNG_THU: 60 }, counters: ['NGU_LAN', 'THUAN_BICH'], weakTo: ['PHUONG_TRAN', 'TAM_TAI'] },
  TAM_TAI: { name: 'Tam tài trận', school: 'LUAN_PHIEN', minIntel: 64, mobility: 0.98, doctrine: 'Tiền–trung–hậu quân độc lập; một tuyến gặp biến, hai tuyến còn lại ứng cứu.', role: 'CHIEU_SAU', attack: 1.05, defense: 1.12, supply: 1.03, requires: { BO_BINH: 90, THUONG_BINH: 60, CUNG_THU: 60, HO_VE: 20 }, counters: ['PHUC_KICH', 'YEN_NGUYET'], weakTo: ['CUU_CUNG', 'XA_LUAN'] },
  CUU_CUNG: { name: 'Cửu cung trận', school: 'KY_BIEN', minIntel: 72, mobility: 0.72, doctrine: 'Chín ô quân giữ khoảng trống cơ động, trung cung làm dự bị và truyền lệnh.', role: 'KHU_VUC', attack: .99, defense: 1.21, supply: 1.12, requires: { BO_BINH: 180, NO_BINH: 60, HO_VE: 30 }, counters: ['TAM_TAI', 'NGHI_BINH'], weakTo: ['TANG_PHONG', 'HOA_CONG'] },
  LUC_HOA: { name: 'Lục hoa trận', school: 'LUAN_PHIEN', minIntel: 62, mobility: 0.98, doctrine: 'Sáu cụm quân như cánh hoa xoay quanh hộ vệ, linh hoạt vá lỗ thủng.', role: 'CO_DONG_THU', attack: 1.06, defense: 1.14, supply: 1.08, requires: { BO_BINH: 120, CUNG_THU: 60, KY_BINH: 40, HO_VE: 20 }, counters: ['SONG_LONG', 'CAU_HANH'], weakTo: ['TRUONG_THUONG', 'HOA_CONG'] },
  XA_LUAN: { name: 'Xa luân trận', school: 'LUAN_PHIEN', minIntel: 56, mobility: 1.06, doctrine: 'Kỵ xạ và cung thủ thay vòng tiến–lùi, duy trì tên bắn mà không đứng chết.', role: 'TIEU_HAO', attack: 1.1, defense: .97, supply: 1.15, requires: { KY_XA: 60, KY_BINH: 40, CUNG_THU: 60 }, counters: ['CO_THU', 'TAM_TAI'], weakTo: ['TRUONG_THUONG', 'PHUONG_TRAN'], terrain: { DONG_BANG: 1.1, SA_MAC: 1.12, NUI: .82, RUNG: .84 } },
  CAU_HANH: { name: 'Câu hành trận', school: 'BAO_VAY', minIntel: 60, mobility: 0.98, doctrine: 'Một cánh cong giữ địch, cánh móc bí mật vòng vào sườn và đường lui.', role: 'MOC_SUON', attack: 1.12, defense: .96, supply: 1.07, requires: { KY_BINH: 50, THUONG_BINH: 80, BO_BINH: 80 }, counters: ['TRUONG_XA', 'PHONG_THI'], weakTo: ['HAC_DUC', 'LUC_HOA'], terrain: { DOI: 1.08, RUNG: 1.06 } },
  BOI_THUY: { name: 'Bối thủy trận', school: 'LUAN_PHIEN', minIntel: 66, mobility: 0.85, doctrine: 'Dựa lưng sông hoặc địa vật, quân không còn đường lui nên đánh quyết liệt.', role: 'TU_CHIEN', attack: 1.17, defense: .91, supply: .9, requires: { BO_BINH: 180, HO_VE: 40, NO_BINH: 40 }, counters: ['NGHI_BINH', 'XUNG_PHONG'], weakTo: ['HAC_DUC', 'YEN_NGUYET'], terrain: { SONG: 1.12, HO: 1.08 }, casualty: 1.14 },
  LIEN_HOAN: { name: 'Liên hoàn thủy trận', school: 'LUAN_PHIEN', minIntel: 60, mobility: 0.7, fireVulnerability: 1.28, doctrine: 'Thuyền chiến nối đội, nỏ và cung tạo mặt trận nổi ổn định trên sông.', role: 'THUY_CHIEN', attack: 1.09, defense: 1.13, supply: 1.1, requires: { THUY_BINH: 180, CUNG_THU: 50, NO_BINH: 40 }, counters: ['PHONG_THI', 'SONG_LONG'], weakTo: ['HOA_CONG', 'PHUC_KICH'], terrain: { SONG: 1.32, BIEN: 1.3, HO: 1.28, DONG_BANG: .84, NUI: .65, SA_MAC: .55 }, weather: { GIO_MANH: .78, MUA_LON: .92 } },
  KY_MON: { name: 'Kỳ môn trận', school: 'KY_BIEN', minIntel: 70, mobility: 0.84, doctrine: 'Mở lối giả, giấu quân sau các cửa lệch để kéo địch khỏi mục tiêu thật.', role: 'BIEN_HOA', attack: 1.07, defense: 1.11, supply: 1.1, requires: { BO_BINH: 100, KY_XA: 40, HO_VE: 20 }, counters: ['VAY_HAM', 'CUU_CUNG'], weakTo: ['TAM_TAI', 'NGHI_BINH'], weather: { SUONG_MU: 1.12 } },
  THUAN_BICH: { name: 'Thuẫn bích trận', school: 'KIEN_THU', minIntel: 0, mobility: 0.68, cavalryCounter: 0.82, fireVulnerability: 1.16, doctrine: 'Khiên và hộ vệ dựng bức tường, nỏ bắn từ khe chắn.', role: 'CHAN_TEN', attack: .91, defense: 1.23, supply: 1.08, requires: { BO_BINH: 150, HO_VE: 50, NO_BINH: 60 }, counters: ['HAC_DUC', 'NHAN_TU'], weakTo: ['YEN_NGUYET', 'HOA_CONG'] },
  TRUONG_THUONG: { name: 'Trường thương trận', school: 'KIEN_THU', minIntel: 0, mobility: 0.72, cavalryCounter: 0.66, fireVulnerability: 1.15, doctrine: 'Nhiều hàng thương chĩa ra trước, cung thủ lùi sau kết liễu kỵ quân mắc lại.', role: 'CỰ_KY', attack: 1.01, defense: 1.19, supply: 1.05, requires: { THUONG_BINH: 200, CUNG_THU: 40 }, counters: ['PHONG_THI', 'XA_LUAN', 'SONG_LONG'], weakTo: ['HAC_DUC', 'NGHI_BINH'] },
  SONG_LONG: { name: 'Song long xuất thủy', school: 'DOT_PHA', minIntel: 60, mobility: 1.1, doctrine: 'Hai mũi kỵ tách xa, đồng thời đánh hai sườn rồi gặp nhau sau lưng địch.', role: 'GONG_KIM', attack: 1.18, defense: .86, supply: 1.18, requires: { KY_BINH: 120, KY_XA: 40 }, counters: ['HAC_DUC', 'NHAN_TU'], weakTo: ['PHUONG_TRAN', 'LUC_HOA', 'TRUONG_THUONG'], terrain: { DONG_BANG: 1.12, SA_MAC: 1.06, NUI: .74, RUNG: .78 } },
  TANG_PHONG: { name: 'Tàng phong công thành', school: 'LUAN_PHIEN', minIntel: 58, mobility: 0.74, wallBonus: 1.22, doctrine: 'Bộ binh và hộ vệ che máy công thành, chỉ mở tuyến khi đến đúng cự ly phá cổng.', role: 'PHA_CONG_SU', attack: 1.12, defense: .94, supply: 1.22, requires: { CONG_THANH: 40, BO_BINH: 150, HO_VE: 20 }, counters: ['CO_THU', 'CUU_CUNG', 'PHUONG_TRAN', 'BAT_QUAI'], weakTo: ['PHUC_KICH', 'KY_MON'], terrain: { NUI: .84, SONG: .88, RUNG: .82 } },
  BAT_QUAI: { name: 'Bát quái trận', school: 'KY_BIEN', minIntel: 80, mobility: 0.72, cavalryCounter: 0.8, doctrine: 'Tám quẻ sinh khắc xoay quanh trung quân biến hóa khôn lường, chỉ danh tướng trí lực cao mới điều khiển nổi.', role: 'DA_TANG', attack: 1.05, defense: 1.26, supply: 1.14, requires: { BO_BINH: 180, THUONG_BINH: 80, CUNG_THU: 80, NO_BINH: 60, HO_VE: 40 }, counters: ['PHONG_THI', 'PHUC_KICH', 'NGHI_BINH', 'HAC_DUC'], weakTo: ['TANG_PHONG', 'HOA_CONG'], weather: { SUONG_MU: 1.14 } },
};

const RULE_CODES = new WeakMap(Object.entries(FORMATION_FACTORS).map(([code, rule]) => [rule, code]));

export function resolveFormationRule(code, customFormations = {}) {
  if (typeof code === 'object' && code) {
    const inferred = code.code || RULE_CODES.get(code) || null;
    return { ...code, code: inferred, baseCode: code.baseCode || inferred, customBonus: code.customBonus ?? 1 };
  }
  if (FORMATION_FACTORS[code]) return { ...FORMATION_FACTORS[code], code, baseCode: code, customBonus: 1 };
  const custom = Array.isArray(customFormations)
    ? customFormations.find((item) => item?.ma === code)
    : customFormations?.[code];
  if (custom) {
    const baseCode = FORMATION_FACTORS[custom.maCoSo] ? custom.maCoSo : 'CAN_THAN';
    const base = FORMATION_FACTORS[baseCode];
    const level = clamp(Number(custom.capDo || 1), 1, 10);
    return {
      ...base,
      code: custom.ma,
      baseCode,
      name: custom.ten || base.name,
      requires: custom.yeuCau && Object.keys(custom.yeuCau).length ? custom.yeuCau : base.requires,
      customBonus: 1 + Math.min(.1, (level - 1) * .02),
      isCustom: true,
    };
  }
  return null;
}

export function evaluateFormationCommand(rule, commander = {}) {
  if (!rule) {
    return { commandIntel: 55, requiredIntel: 0, disorder: false, thienBien: false, factor: 1, casualtyFactor: 1, masteryLevel: 0, masteryBonus: 1, supplyDiscount: 1, status: 'ON_DINH' };
  }
  const intel = clamp(commander.intel ?? commander.triLuc ?? 55, 0, 100);
  const tactics = clamp(commander.tactics ?? commander.muuLuoc ?? 55, 0, 100);
  const adviserBonus = Math.min(10, Math.round(clamp(commander.adviserSkill ?? 0, 0, 100) * 0.12));
  const commandIntel = Math.min(110, Math.round(Math.max(intel, tactics) + adviserBonus));
  const requiredIntel = Number(rule.minIntel || 0);
  const masteryRaw = Number(commander.mastery?.[rule.code] ?? commander.mastery?.[rule.baseCode] ?? 0);
  const masteryLevel = Math.min(5, Math.max(0, Math.floor(masteryRaw)));
  const masteryBonus = 1 + masteryLevel * 0.025;
  const supplyDiscount = Math.max(0.8, 1 - masteryLevel * 0.04);

  if (requiredIntel > 0 && commandIntel < requiredIntel) {
    const deficit = requiredIntel - commandIntel;
    const penalty = clamp(0.12 + deficit * 0.004, 0.12, 0.22);
    return {
      commandIntel,
      requiredIntel,
      disorder: true,
      thienBien: false,
      factor: Math.round((1 - penalty) * 1000) / 1000,
      casualtyFactor: 1.2,
      masteryLevel,
      masteryBonus,
      supplyDiscount,
      status: 'TRAN_LOAN',
      note: `Trận loạn: Trí/Mưu (${commandIntel}) thấp hơn ngưỡng ${requiredIntel} của ${rule.name}.`,
    };
  }

  const thienBien = rule.school === 'KY_BIEN' && requiredIntel > 0 && commandIntel >= requiredIntel + 10;
  return {
    commandIntel,
    requiredIntel,
    disorder: false,
    thienBien,
    factor: Math.round((thienBien ? 1.06 : 1) * masteryBonus * 1000) / 1000,
    casualtyFactor: thienBien ? 0.94 : 1,
    masteryLevel,
    masteryBonus,
    supplyDiscount,
    status: thienBien ? 'THIEN_BIEN' : masteryLevel >= 3 ? 'TINH_THONG' : 'ON_DINH',
    note: thienBien ? `Thiên biến: ${rule.name} đạt cảnh giới cao, miễn nhiễm nghi binh/phục kích.` : masteryLevel > 0 ? `Thành thạo cấp ${masteryLevel} (+${Math.round((masteryBonus - 1) * 100)}% hiệu suất).` : '',
  };
}

export function formationMatchupDetail(ownInput, opponentInput, { ownThienBien = false } = {}) {
  const ownRule = resolveFormationRule(ownInput);
  const opponentRule = resolveFormationRule(opponentInput);
  if (!ownRule || !opponentRule) return { factor: 1, relation: 'NEUTRAL', label: 'Cân bằng', reasons: [] };
  const oppBase = opponentRule.baseCode || opponentRule.code;
  const ownBase = ownRule.baseCode || ownRule.code;
  const ownSchool = FORMATION_SCHOOLS[ownRule.school];
  const oppSchoolCode = opponentRule.school;
  const reasons = [];

  // 1. Khắc chế trực tiếp theo cặp trận kinh điển
  if ((ownRule.counters || []).includes(oppBase)) {
    reasons.push(`${ownRule.name} khắc trực tiếp ${opponentRule.name}`);
    return { factor: 1.16, relation: 'COUNTER', label: 'Khắc chế mạnh (+16%)', reasons };
  }
  if ((ownRule.weakTo || []).includes(oppBase)) {
    if (ownThienBien && ['PHUC_KICH', 'NGHI_BINH'].includes(oppBase)) {
      reasons.push('Thiên biến hóa giải mưu kế đối phương');
      return { factor: 1, relation: 'NEUTRAL', label: 'Hóa giải khắc chế', reasons };
    }
    reasons.push(`${ownRule.name} bị ${opponentRule.name} khắc chế`);
    return { factor: 0.86, relation: 'WEAK', label: 'Bị khắc chế (−14%)', reasons };
  }

  // 2. Khắc chế theo Ngũ Thế (5 Học phái Trận pháp)
  if (ownSchool?.counters?.includes(oppSchoolCode)) {
    reasons.push(`Học phái ${ownSchool.short} áp chế ${FORMATION_SCHOOLS[oppSchoolCode]?.short || oppSchoolCode}`);
    return { factor: 1.09, relation: 'SCHOOL_COUNTER', label: 'Khắc học phái (+9%)', reasons };
  }
  if (ownSchool?.weakTo?.includes(oppSchoolCode)) {
    if (ownThienBien && oppSchoolCode === 'KY_BIEN') {
      reasons.push('Thiên biến giữ vững trận thế trước kỳ binh');
      return { factor: 1, relation: 'NEUTRAL', label: 'Cân bằng', reasons };
    }
    reasons.push(`Học phái ${ownSchool.short} bất lợi trước ${FORMATION_SCHOOLS[oppSchoolCode]?.short || oppSchoolCode}`);
    return { factor: 0.92, relation: 'SCHOOL_WEAK', label: 'Bất lợi học phái (−8%)', reasons };
  }

  // 3. Đối xứng ngược nếu đối thủ có khai báo counters/weakTo tới mình
  if ((opponentRule.counters || []).includes(ownBase)) {
    reasons.push(`${opponentRule.name} khắc chế ${ownRule.name}`);
    return { factor: 0.88, relation: 'WEAK', label: 'Bị khắc chế (−12%)', reasons };
  }
  if ((opponentRule.weakTo || []).includes(ownBase)) {
    reasons.push(`${ownRule.name} khai thác điểm yếu của ${opponentRule.name}`);
    return { factor: 1.12, relation: 'COUNTER', label: 'Khắc chế (+12%)', reasons };
  }

  return { factor: 1, relation: 'NEUTRAL', label: 'Cân bằng', reasons };
}

export function evaluateFormation(code, army = {}, customFormations = {}, commander = null) {
  const rule = resolveFormationRule(code, customFormations);
  if (!rule) return { code, name: code, eligible: false, missing: {}, readiness: 0 };
  const byType = aggregateArmyByType(army);
  const missing = Object.fromEntries(Object.entries(rule.requires || {}).map(([type, amount]) => [type, Math.max(0, Number(amount) - Number(byType[type] || 0))]).filter(([, amount]) => amount > 0));
  const ratios = Object.entries(rule.requires || {}).filter(([, amount]) => Number(amount) > 0).map(([type, amount]) => Math.min(1, Number(byType[type] || 0) / Number(amount)));
  const command = commander ? evaluateFormationCommand(rule, commander) : null;
  return {
    code,
    baseCode: rule.baseCode,
    name: rule.name,
    school: rule.school,
    schoolName: FORMATION_SCHOOLS[rule.school]?.short || rule.school,
    minIntel: Number(rule.minIntel || 0),
    mobility: Number(rule.mobility || 1),
    cavalryCounter: rule.cavalryCounter || null,
    eligible: !Object.keys(missing).length,
    missing,
    readiness: Math.round((ratios.length ? Math.min(...ratios) : 1) * 100),
    counters: rule.counters,
    weakTo: rule.weakTo,
    isCustom: Boolean(rule.isCustom),
    command,
  };
}

export function suggestFormations(army = {}, customFormations = [], commander = null, opponentFormation = null) {
  const customCodes = Array.isArray(customFormations) ? customFormations.map((item) => item.ma) : Object.keys(customFormations || {});
  const allCodes = [...new Set([...Object.keys(FORMATION_FACTORS), ...customCodes])];
  const oppRule = opponentFormation ? resolveFormationRule(opponentFormation) : null;
  return allCodes.map((code) => {
    const evaluation = evaluateFormation(code, army, customFormations, commander);
    const rule = resolveFormationRule(code, customFormations);
    const matchup = oppRule ? formationMatchupDetail(rule, oppRule, { ownThienBien: evaluation.command?.thienBien }) : null;
    return { ...evaluation, matchup };
  }).sort((a, b) => Number(b.eligible) - Number(a.eligible) || (b.matchup?.factor || 1) - (a.matchup?.factor || 1) || b.readiness - a.readiness);
}
