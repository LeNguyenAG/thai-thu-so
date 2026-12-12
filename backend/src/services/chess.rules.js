import { ARENA_GENERALS_CATALOG, ARENA_MATCHUPS, ARENA_REGIONS } from './arena.rules.js';

export const CHESS_BOARD = Object.freeze({
  COLS: 14,
  ROWS: 12,
  MIN_LEVEL: 1,
  MAX_LEVEL: 10,
  XP_PER_LEVEL: 100, // Mọi quân đều khởi đầu Cấp 1 công bằng, đánh trận & ăn quân tích XP lên Cấp 2..10!
  MAX_REPEAT_MOVES: 2,
});

export const CHESS_TERRAINS = Object.freeze({
  DONG_BANG: { code: 'DONG_BANG', name: 'Đồng bằng', icon: '🌾', color: '#4c6b3a', defBonus: 0, blocksLand: false, blocksCavalry: false, blocksLos: false, desc: 'Địa hình mở, Kỵ binh phi hết tốc lực (3 ô).' },
  DOI: { code: 'DOI', name: 'Đồi gò', icon: '🏔️', color: '#7a7048', defBonus: 0.15, blocksLand: false, blocksCavalry: false, blocksLos: false, desc: '+15% thủ; Cung & Nỏ đứng trên đồi tăng +1 tầm bắn (4 ô) & +20% công!' },
  NUI: { code: 'NUI', name: 'Núi cao', icon: '⛰️', color: '#5c605a', defBonus: 0.3, blocksLand: false, blocksCavalry: true, blocksLos: true, desc: '+30% thủ; chặn Kỵ binh, Kỵ xạ, Pháo thạch & chặn tầm ngắm thẳng!' },
  SONG: { code: 'SONG', name: 'Sông lớn', icon: '🌊', color: '#24667d', defBonus: 0, blocksLand: true, blocksCavalry: true, blocksLos: false, desc: 'Sông Trường Giang rộng lớn! Chỉ Thủy binh & Thuyền chở quân đi được (4 ô, +40% công thủ).' },
  HO: { code: 'HO', name: 'Đầm hồ', icon: '🏞️', color: '#1f5a6b', defBonus: 0, blocksLand: true, blocksCavalry: true, blocksLos: false, desc: 'Hồ đầm sâu chỉ Thủy binh & Thuyền vận tải cơ động 4 ô.' },
  BIEN: { code: 'BIEN', name: 'Biển lớn / Bến cảng', icon: '⚓', color: '#1b5a8a', defBonus: 0.05, blocksLand: false, blocksCavalry: false, blocksLos: false, desc: 'Vùng biển rộng & bến đổ bộ! Chiến thuyền chở Cung bắn kiểm soát bờ biển hoặc chở Kỵ đổ bộ thần tốc!' },
  RUNG: { code: 'RUNG', name: 'Rừng rậm', icon: '🌲', color: '#274d27', defBonus: 0.25, blocksLand: false, blocksCavalry: false, blocksLos: false, desc: '+25% thủ & kích hoạt PHỤC KÍCH (+35% công cho đòn đánh từ rừng)! Kỵ binh vào rừng bị chậm còn 1 ô.' },
  SA_MAC: { code: 'SA_MAC', name: 'Sa mạc', icon: '🏜️', color: '#9c804a', defBonus: -0.05, blocksLand: false, blocksCavalry: false, blocksLos: false, desc: 'Kỵ binh & Kỵ xạ nhận +20% công; Thủy binh yếu -30%.' },
  CAU_DA: { code: 'CAU_DA', name: 'Cầu đá', icon: '🌉', color: '#8f7d60', defBonus: 0.1, blocksLand: false, blocksCavalry: false, blocksLos: false, desc: 'Cầu đá vượt sông lớn: mọi quân đi qua được; Thương binh/Hộ vệ giữ cầu cực hiểm!' },
  THANH_TRI: { code: 'THANH_TRI', name: 'Kinh Thành / Soái Phủ', icon: '🏯', color: '#82552d', defBonus: 0.3, blocksLand: false, blocksCavalry: false, blocksLos: false, desc: '+30% thủ; địch tiến vào chiếm Kinh Thành của bạn sẽ THẮNG NGAY!' },
});

export const CHESS_PIECES = Object.freeze({
  CHU_CONG: {
    code: 'CHU_CONG', category: 'GENERAL', name: 'Chủ Công', short: 'SOÁI', emoji: '👑',
    baseHp: 180, baseAtk: 50, moveType: 'KING', moveRange: 1, attackType: 'MELEE', minRange: 1, maxRange: 1,
    value: 10000, counters: [], weakTo: ['CONG_THANH', 'KY_BINH'],
    rule: 'Quân Soái! Đi 1 ô mọi hướng. Aura +15% Công cho đồng minh kề bên. Bị hạ là THUA NGAY!',
  },
  DAI_TUONG: {
    code: 'DAI_TUONG', category: 'GENERAL', name: 'Đại Tướng', short: 'ĐẠI', emoji: '⚔️',
    baseHp: 160, baseAtk: 66, moveType: 'ORTHO', moveRange: 2, attackType: 'MELEE', minRange: 1, maxRange: 1,
    value: 92, counters: ['BO_BINH', 'HO_VE', 'THUONG_BINH'], weakTo: ['NO_BINH', 'CONG_THANH'],
    rule: 'Đi thẳng 1–2 ô ngang/dọc, cận chiến cực mạnh chuyên phá đội hình bộ binh & hộ vệ.',
  },
  TIEN_PHONG: {
    code: 'TIEN_PHONG', category: 'GENERAL', name: 'Tiền Phong', short: 'PHONG', emoji: '🐎',
    baseHp: 135, baseAtk: 60, moveType: 'KNIGHT', moveRange: 2, attackType: 'MELEE', minRange: 1, maxRange: 1,
    fastDisembark: true, value: 84, counters: ['CUNG_THU', 'NO_BINH', 'CONG_THANH'], weakTo: ['THUONG_BINH'],
    rule: 'Nhảy chữ L như Mã Cờ Tướng! Ngồi thuyền đổ bộ nhảy xa 2 ô vào bờ đánh úp Cung/Nỏ/Pháo!',
  },
  PHO_TUONG_1: {
    code: 'PHO_TUONG_1', category: 'GENERAL', name: 'Phó Tướng 1', short: 'PHÓ1', emoji: '🛡️',
    baseHp: 190, baseAtk: 48, moveType: 'OMNI', moveRange: 1, attackType: 'MELEE', minRange: 1, maxRange: 1,
    value: 76, counters: ['KY_BINH', 'BO_BINH'], weakTo: ['NO_BINH', 'CONG_THANH'],
    rule: 'Tướng Kiên Thủ! Máu cao nhất, giảm 30% sát thương tên/pháo, chuyên giữ Cầu & bảo vệ Soái.',
  },
  PHO_TUONG_2: {
    code: 'PHO_TUONG_2', category: 'GENERAL', name: 'Phó Tướng 2', short: 'MƯU', emoji: '♻️',
    baseHp: 122, baseAtk: 48, moveType: 'DIAG', moveRange: 2, attackType: 'RANGED_ARC', minRange: 1, maxRange: 2,
    canHealAlly: true, canFireFromShip: true, canAmbush: true, value: 86, counters: ['HO_VE', 'CONG_THANH', 'PHO_TUONG_1'], weakTo: ['KY_BINH', 'TIEN_PHONG'],
    rule: 'Quân Sư Mưu Sĩ! Đi chéo 1–2 ô; Mưu công tầm 2 ô (bắn được cả khi ngồi trên thuyền!) HOẶC hồi +35% HP đồng minh kề bên!',
  },
  HAU_UNG: {
    code: 'HAU_UNG', category: 'GENERAL', name: 'Hậu Ứng', short: 'HẬU', emoji: '🏕️',
    baseHp: 145, baseAtk: 52, moveType: 'ORTHO', moveRange: 2, attackType: 'MELEE', minRange: 1, maxRange: 1,
    value: 74, counters: ['BO_BINH', 'KY_XA'], weakTo: ['DAI_TUONG', 'KY_BINH'],
    rule: 'Đi 1–2 ô ngang/dọc; đứng trên Cầu/Thành tăng +20% Công cho đồng minh kề bên!',
  },
  BO_BINH: {
    code: 'BO_BINH', category: 'UNIT', name: 'Bộ binh', short: 'BỘ', emoji: '🗡️',
    baseHp: 118, baseAtk: 48, moveType: 'INFANTRY', moveRange: 1, attackType: 'MELEE', minRange: 1, maxRange: 1,
    canAmbush: true, value: 44, counters: ['CONG_THANH', 'NO_BINH'], weakTo: ['KY_BINH', 'CUNG_THU'],
    rule: 'Đi 1 ô ngang/dọc (qua nửa sân địch đi thêm 2 hướng chéo tiến như Tốt qua sông!). Ẩn trong Rừng kích hoạt Phục Kích +35%!',
  },
  THUONG_BINH: {
    code: 'THUONG_BINH', category: 'UNIT', name: 'Thương binh', short: 'THƯƠNG', emoji: '🔱',
    baseHp: 125, baseAtk: 48, moveType: 'ORTHO', moveRange: 1, attackType: 'MELEE', minRange: 1, maxRange: 1,
    antiCavalry: true, canAmbush: true, value: 50, counters: ['KY_BINH', 'KY_XA', 'TIEN_PHONG'], weakTo: ['CUNG_THU', 'NO_BINH'],
    rule: 'Khắc tinh Kỵ binh (+50% công) + Tự động phản kích! Phục kích từ Rừng hoặc giữ Cầu Đá khóa chết Kỵ đạo.',
  },
  CUNG_THU: {
    code: 'CUNG_THU', category: 'UNIT', name: 'Cung thủ', short: 'CUNG', emoji: '🏹',
    baseHp: 88, baseAtk: 46, moveType: 'ORTHO', moveRange: 1, attackType: 'RANGED_LOS', minRange: 2, maxRange: 3,
    hillRangeBonus: 1, canFireFromShip: true, canAmbush: true, value: 60, counters: ['BO_BINH', 'THUONG_BINH'], weakTo: ['KY_BINH', 'TIEN_PHONG'],
    rule: 'Bắn xa 2–3 ô (trên Đồi: 4 ô)! Lên Thuyền tạo LÂU THUYỀN CUNG bắn kiểm soát cả bờ biển/sông! Hỏa tiễn +25% lên thuyền địch!',
  },
  NO_BINH: {
    code: 'NO_BINH', category: 'UNIT', name: 'Nỏ binh', short: 'NỎ', emoji: '🎯',
    baseHp: 94, baseAtk: 52, moveType: 'ORTHO', moveRange: 1, attackType: 'RANGED_ORTHO', minRange: 2, maxRange: 3,
    armorPierce: 0.5, hillRangeBonus: 1, canFireFromShip: true, canAmbush: true, value: 64, counters: ['HO_VE', 'PHO_TUONG_1', 'KY_XA'], weakTo: ['KY_BINH', 'BO_BINH'],
    rule: 'Bắn thẳng 2–3 ô (Đồi: 4 ô), XUYÊN 50% giáp! Ngồi trên Thuyền bắn xuyên giáp thẳng vào phòng tuyến bờ biển!',
  },
  KY_BINH: {
    code: 'KY_BINH', category: 'UNIT', name: 'Kỵ binh', short: 'KỴ', emoji: '🐎',
    baseHp: 116, baseAtk: 56, moveType: 'CAVALRY', moveRange: 3, attackType: 'MELEE', minRange: 1, maxRange: 1,
    chargeBonus: 0.3, fastDisembark: true, value: 68, counters: ['CUNG_THU', 'NO_BINH', 'BO_BINH'], weakTo: ['THUONG_BINH', 'HO_VE'],
    rule: 'Phi thẳng 1–3 ô (+30% Xung phong)! Lên Thuyền sang sông được ĐỔ BỘ TÁC CHIẾN NHANH nhảy sâu 2 ô vào bờ (+25% đột kích)!',
  },
  KY_XA: {
    code: 'KY_XA', category: 'UNIT', name: 'Kỵ xạ', short: 'KỴ XẠ', emoji: '🏇',
    baseHp: 98, baseAtk: 46, moveType: 'HORSE_ARCHER', moveRange: 2, attackType: 'RANGED_ARC', minRange: 1, maxRange: 2,
    canFireFromShip: true, fastDisembark: true, value: 64, counters: ['BO_BINH', 'CONG_THANH'], weakTo: ['THUONG_BINH', 'NO_BINH'],
    rule: 'Nhảy chữ L (cản chân Mã) & bắn tầm 2 ô! Vừa bắn được từ trên Thuyền vừa đổ bộ nhanh 2 ô vào đất liền!',
  },
  THUY_BINH: {
    code: 'THUY_BINH', category: 'UNIT', name: 'Thủy binh', short: 'THỦY', emoji: '⛵',
    baseHp: 138, baseAtk: 50, moveType: 'NAVAL', moveRange: 4, attackType: 'RANGED_WATER', minRange: 1, maxRange: 2,
    canCarry: true, value: 68, counters: ['BO_BINH', 'CONG_THANH', 'KY_BINH'], weakTo: ['CUNG_THU', 'NO_BINH'],
    rule: 'Chiến Thuyền Chủ Lực! Lướt Sông/Biển 4 ô (+40% công thủ). Chở 🏹/🎯 để BẮN KIỂM SOÁT BỜ BIỂN, hoặc chở 🐎 Kỵ ĐỔ BỘ THẦN TỐC 2 ô!',
  },
  THUYEN_CHO: {
    code: 'THUYEN_CHO', category: 'TRANSPORT', name: 'Thuyền Chở Binh', short: 'THUYỀN', emoji: '🚤',
    baseHp: 132, baseAtk: 28, moveType: 'NAVAL', moveRange: 4, attackType: 'MELEE', minRange: 1, maxRange: 1,
    canCarry: true, value: 52, counters: [], weakTo: ['CUNG_THU', 'NO_BINH', 'THUY_BINH'],
    rule: 'Thuyền Đổ Bộ Nhanh lướt 4 ô trên Sông/Biển! Chở Cung/Nỏ biến thành Pháo Hạm bắn bờ; chở Kỵ binh đột kích sâu 2 ô lên bờ!',
  },
  CONG_THANH: {
    code: 'CONG_THANH', category: 'UNIT', name: 'Công thành binh', short: 'PHÁO', emoji: '🪨',
    baseHp: 108, baseAtk: 70, moveType: 'SIEGE', moveRange: 1, attackType: 'CANNON', minRange: 2, maxRange: 5,
    canFireFromShip: true, value: 76, counters: ['HO_VE', 'PHO_TUONG_1', 'CHU_CONG', 'NO_BINH'], weakTo: ['BO_BINH', 'KY_BINH', 'TIEN_PHONG'],
    rule: 'LUẬT PHÁO CỜ TƯỚNG! Bắn thẳng 2–5 ô nhảy qua đúng 1 NGÒI (bắn được cả từ trên Chiến Thuyền như Pháo Hạm!). Hỏa công +25% lên thuyền!',
  },
  HO_VE: {
    code: 'HO_VE', category: 'UNIT', name: 'Hộ vệ', short: 'HỘ VỆ', emoji: '🛡️',
    baseHp: 160, baseAtk: 44, moveType: 'OMNI', moveRange: 1, attackType: 'MELEE', minRange: 1, maxRange: 1,
    guardKing: true, value: 60, counters: ['KY_BINH', 'BO_BINH'], weakTo: ['NO_BINH', 'CONG_THANH', 'PHO_TUONG_2'],
    rule: 'Tinh binh hộ giá! Đi 1 ô mọi hướng. Đứng kề Chủ Công tự động gánh hộ 40% sát thương!',
  },
});

// 5 Học Thuyết Vùng Đất cân bằng (tất cả quân bắt đầu Cấp 1 công bằng — Học thuyết chỉ tăng tốc lên cấp & lợi thế đặc trưng!)
export const REGION_DOCTRINES = Object.freeze({
  KY_DAO: {
    code: 'KY_DAO', name: 'Kỵ Đạo Thảo Nguyên', icon: '🐎',
    regions: ['LUONG_CHAU', 'TAY_VUC', 'KHUONG', 'HUNG_NO', 'TIEN_TI', 'O_HOAN'],
    terrainProfile: { primary: 'SA_MAC', secondary: 'DONG_BANG', feature: 'DOI', riverChance: 0.55 },
    bonusUnits: ['KY_BINH', 'KY_XA', 'TIEN_PHONG'],
    strength: 'Kỵ binh, Kỵ xạ & Tiền Phong nhận +25% XP lên cấp nhanh & +10% công xung kích!',
    weakness: 'Ít sông sâu bản địa, cẩn trọng Thương binh giữ cầu',
  },
  THUY_SU: {
    code: 'THUY_SU', name: 'Thủy Sư Giang Nam', icon: '⛵',
    regions: ['KINH_CHAU', 'DUONG_CHAU', 'GIAO_CHAU', 'LAM_AP'],
    terrainProfile: { primary: 'DONG_BANG', secondary: 'RUNG', feature: 'SONG', riverChance: 1.0 },
    bonusUnits: ['THUY_BINH', 'CUNG_THU', 'PHO_TUONG_2'],
    strength: 'Thủy binh, Cung thủ & Mưu sĩ nhận +25% XP & +10% sức mạnh thủy chiến/Lâu Thuyền!',
    weakness: 'Kỵ binh tác chiến chậm trong địa hình ẩm ướt',
  },
  SON_NO: {
    code: 'SON_NO', name: 'Sơn Địa Thần Nỏ', icon: '🎯',
    regions: ['ICH_CHAU', 'TINH_CHAU', 'NAM_MAN', 'SON_VIET'],
    terrainProfile: { primary: 'RUNG', secondary: 'DOI', feature: 'NUI', riverChance: 0.7 },
    bonusUnits: ['NO_BINH', 'THUONG_BINH', 'BO_BINH'],
    strength: 'Nỏ binh, Thương binh & Bộ binh nhận +25% XP & +10% sát thương phục kích/địa cao!',
    weakness: 'Cơ động đường trường chậm hơn Kỵ Đạo',
  },
  TRUNG_NGUYEN: {
    code: 'TRUNG_NGUYEN', name: 'Chính Quy Trung Nguyên', icon: '🏛️',
    regions: ['TU_LE', 'DU_CHAU', 'DUYEN_CHAU', 'KY_CHAU', 'THANH_CHAU', 'TU_CHAU'],
    terrainProfile: { primary: 'DONG_BANG', secondary: 'DOI', feature: 'SONG', riverChance: 0.85 },
    bonusUnits: ['DAI_TUONG', 'CONG_THANH', 'HO_VE'],
    strength: 'Đại Tướng, Pháo Thạch & Hộ Vệ nhận +25% XP & +10% uy lực công thành chính diện!',
    weakness: 'Cần phối hợp Ngòi Pháo và giữ sườn tránh bọc hậu',
  },
  BAC_CUONG: {
    code: 'BAC_CUONG', name: 'Thiết Giáp Bắc Cương', icon: '🛡️',
    regions: ['U_CHAU', 'CAO_CAU_LY'],
    terrainProfile: { primary: 'DOI', secondary: 'NUI', feature: 'BIEN', riverChance: 0.8 },
    bonusUnits: ['PHO_TUONG_1', 'HO_VE', 'THUONG_BINH'],
    strength: 'Phó 1, Hộ Vệ & Thương binh nhận +25% XP & +10% bền bỉ thủ cầu/bờ biển!',
    weakness: 'Đội hình nặng dễ bị Nỏ xuyên giáp hoặc Pháo dội',
  },
});

export const CHESS_CLASSIC_TACTICS = Object.freeze([
  {
    title: '1. Lâu Thuyền Phóng Tiễn (⛵ Thuyền Chở 🏹 Cung / 🎯 Nỏ)',
    icon: '⛵',
    desc: 'Cho Cung Thủ hoặc Nỏ Binh bước lên Chiến Thuyền (⛵/🚤) → con thuyền lập tức bắn xa 3–4 ô ngay từ giữa Sông To / Biển Lớn để kiểm soát hoàn toàn bờ biển & dọn sạch quân thủ cầu!',
  },
  {
    title: '2. Đổ Bộ Kỵ Binh Thần Tốc (🚤 Thuyền Chở 🐎 Kỵ Đánh Úp)',
    icon: '🐎',
    desc: 'Đưa Kỵ Binh hoặc Tiền Phong lên Thuyền vượt Biển Lớn vòng ra sau lưng địch → bấm Đổ Bộ nhảy sâu ngay 2 ô vào đất liền với +25% Đột Kích Đổ Bộ để tập kích Pháo & Chủ Công!',
  },
  {
    title: '3. Phục Kích Rừng Rậm & Gọng Kìm (🌲 +35% & ⚔️ +25%)',
    icon: '🌲',
    desc: 'Đưa Bộ/Thương/Cung ẩn vào Rừng Rậm (🌲) để tích trạng thái Phục Kích (+35% ST); kết hợp 2 quân kẹp 2 phía địch kích hoạt Bao Vây Gọng Kìm (+25% ST) ăn gọn quân cấp cao và thăng cấp cực nhanh!',
  },
  {
    title: '4. Hỏa Pháo Phá Thuyền & Ngòi Cờ Tướng (🪨 Pháo Hạm)',
    icon: '🔥',
    desc: 'Đặt 1 quân làm Ngòi cho Công Thành Binh (🪨) bắn nhảy qua phá Hộ Vệ; dùng Cung/Pháo bắn Hỏa Tiễn (+25% ST) đánh chìm thuyền chở quân địch giữa sông như trận Xích Bích!',
  },
]);

export function getDoctrineForRegion(regionCode) {
  for (const doc of Object.values(REGION_DOCTRINES)) {
    if (doc.regions.includes(regionCode)) return doc;
  }
  return REGION_DOCTRINES.TRUNG_NGUYEN;
}

export function areRegionsAdjacent(codeA, codeB) {
  if (!codeA || !codeB || codeA === codeB) return false;
  return ARENA_MATCHUPS.some((m) => (m.a === codeA && m.b === codeB) || (m.a === codeB && m.b === codeA));
}

export function getAdjacentRegions(regionCode) {
  const reg = ARENA_REGIONS.find((r) => r.code === regionCode);
  return reg ? [...reg.neighbors] : [];
}

/**
 * Mọi quân cờ khởi đầu ĐỒNG ĐỀU ở Cấp 1 (công bằng tuyệt đối đầu trận), đánh trận tích XP thăng lên Cấp 2..10!
 */
export function buildBalancedRosterSpec(regionCode) {
  const doc = getDoctrineForRegion(regionCode);
  const slots = [
    { slotKey: 'CHU_CONG', type: 'CHU_CONG', col: 6, rowOffset: 0 },
    { slotKey: 'HO_VE', type: 'HO_VE', col: 5, rowOffset: 0 },
    { slotKey: 'PHO_TUONG_1', type: 'PHO_TUONG_1', col: 7, rowOffset: 0 },
    { slotKey: 'DAI_TUONG', type: 'DAI_TUONG', col: 4, rowOffset: 0 },
    { slotKey: 'PHO_TUONG_2', type: 'PHO_TUONG_2', col: 8, rowOffset: 0 },
    { slotKey: 'HAU_UNG', type: 'HAU_UNG', col: 2, rowOffset: 0 },
    { slotKey: 'TIEN_PHONG', type: 'TIEN_PHONG', col: 9, rowOffset: 0 },
    { slotKey: 'CONG_THANH', type: 'CONG_THANH', col: 1, rowOffset: 1 },
    { slotKey: 'THUY_BINH', type: 'THUY_BINH', col: 11, rowOffset: 1 },
    { slotKey: 'CUNG_THU', type: 'CUNG_THU', col: 3, rowOffset: 1 },
    { slotKey: 'NO_BINH', type: 'NO_BINH', col: 8, rowOffset: 1 },
    { slotKey: 'KY_BINH', type: 'KY_BINH', col: 0, rowOffset: 2 },
    { slotKey: 'KY_XA', type: 'KY_XA', col: 10, rowOffset: 2 },
    { slotKey: 'THUONG_BINH', type: 'THUONG_BINH', col: 4, rowOffset: 2 },
    { slotKey: 'BO_BINH', type: 'BO_BINH', col: 6, rowOffset: 2 },
    { slotKey: 'BO_BINH_2', type: 'BO_BINH', col: 7, rowOffset: 2 },
  ];
  return slots.map((s) => ({
    ...s,
    level: 1, // Khởi đầu 100% Cấp 1 công bằng!
    specialty: doc.bonusUnits.includes(s.type),
  }));
}

function seededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Bản đồ 14×12 (168 ô) SÔNG TO BIỂN LỚN độc nhất cho từng cặp vùng lân cận:
 * - Sông Trường Giang rộng 2 hàng ở trung tâm + Biển Lớn rộng 3 cột ở cánh Đông (cột 11–13) nối thông sông ra biển!
 * - Có 2 Cầu Đá, Đảo Đồi giữa sông/biển, Rừng Phục Kích ven bờ và Bến Đò cho Thuyền Chở Binh tác chiến!
 */
export function generateUniqueBorderBoard(codeA, codeB) {
  const docA = getDoctrineForRegion(codeA);
  const docB = getDoctrineForRegion(codeB);
  const seedStr = [codeA, codeB].sort().join('::');
  let seed = 1337;
  for (let i = 0; i < seedStr.length; i += 1) seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  const rng = seededRng(seed);

  const grid = Array.from({ length: CHESS_BOARD.ROWS }, () => Array(CHESS_BOARD.COLS).fill('DONG_BANG'));

  // 1. Nền sinh cảnh hai nửa bản đồ
  for (let r = 0; r < CHESS_BOARD.ROWS; r += 1) {
    const doc = r < 6 ? docA : docB;
    for (let c = 0; c < CHESS_BOARD.COLS; c += 1) {
      const roll = rng();
      if (roll < 0.5) grid[r][c] = doc.terrainProfile.primary;
      else if (roll < 0.8) grid[r][c] = doc.terrainProfile.secondary;
      else grid[r][c] = 'DONG_BANG';
    }
  }

  // 2. Sông To 2 hàng (hàng 5 & 6) + Biển Lớn rộng 3 cột phía Đông (cột 11..13, hàng 2..9) tạo tuyến thủy chiến quy mô lớn!
  const riverChance = Math.max(docA.terrainProfile.riverChance, docB.terrainProfile.riverChance);
  const hasRiver = rng() < Math.max(0.75, riverChance);
  const hasSea = true; // Luôn có Vịnh Biển Lớn ở cánh Đông hoặc Hồ Lớn để Thủy Binh & Thuyền Chở Binh luôn tỏa sáng!

  if (hasRiver) {
    for (let c = 0; c < CHESS_BOARD.COLS; c += 1) {
      grid[5][c] = c >= 10 ? 'BIEN' : (rng() < 0.2 ? 'HO' : 'SONG');
      grid[6][c] = c >= 10 ? 'BIEN' : (rng() < 0.2 ? 'HO' : 'SONG');
    }
    // 2 Cầu Đá chiến lược ở cánh Tây (cột 2) và trung tâm (cột 6)
    grid[5][2] = 'CAU_DA'; grid[6][2] = 'CAU_DA';
    grid[5][6] = 'CAU_DA'; grid[6][6] = 'CAU_DA';
  } else {
    grid[5][2] = 'NUI'; grid[5][3] = 'NUI';
    grid[6][7] = 'NUI'; grid[6][8] = 'NUI';
    grid[5][6] = 'DOI'; grid[6][6] = 'DOI';
  }

  // Vịnh Biển Lớn rộng 3 cột ở cánh Đông (cột 11, 12, 13 từ hàng 2..9) + Đảo Chiến Lược giữa biển!
  for (let r = 2; r <= 9; r += 1) {
    grid[r][13] = 'BIEN';
    grid[r][12] = (r === 5 || r === 6) ? 'BIEN' : 'SONG';
    if (r >= 3 && r <= 8) grid[r][11] = (r === 3 || r === 8) ? 'BIEN' : 'SONG';
  }
  // Đảo Đồi nổi giữa Vịnh Biển (hàng 5 cột 12) để Thuyền đổ bộ Cung Thủ lên khống chế toàn bộ mặt biển!
  grid[5][12] = 'DOI';
  // Bến đò lên xuống thuyền rộng rãi dọc bờ sông & bờ biển!
  grid[4][9] = 'BIEN'; grid[7][9] = 'BIEN';
  grid[3][10] = 'BIEN'; grid[8][10] = 'BIEN';
  grid[1][11] = 'BIEN'; grid[10][11] = 'BIEN';

  // 3. Rải Rừng Phục Kích (ven bờ & trung tuyến), Đồi Cao (cho Cung/Nỏ) & Núi chắn sườn
  for (let r = 3; r <= 8; r += 1) {
    for (let c = 0; c <= 10; c += 1) {
      if (['SONG', 'HO', 'CAU_DA', 'BIEN', 'NUI'].includes(grid[r][c])) continue;
      const roll = rng();
      if (roll < 0.2) grid[r][c] = 'RUNG';
      else if (roll < 0.36) grid[r][c] = 'DOI';
      else if (roll < 0.42 && c !== 2 && c !== 6 && c !== 9) grid[r][c] = 'NUI';
    }
  }
  // Đảm bảo có Rừng Phục Kích gần đầu cầu để AI & người chơi bày trận mai phục!
  grid[4][3] = 'RUNG';
  grid[7][3] = 'RUNG';
  grid[4][7] = 'RUNG';
  grid[7][7] = 'RUNG';

  // 4. Thông thoáng hàng xuất quân + Kinh Thành Soái Phủ ở cột 6 (hàng 0 & 11)
  for (const r of [0, 1, 2, 9, 10, 11]) {
    for (let c = 0; c <= 10; c += 1) {
      if (['NUI', 'SONG', 'HO'].includes(grid[r][c])) grid[r][c] = 'DONG_BANG';
    }
  }
  grid[0][6] = 'THANH_TRI';
  grid[11][6] = 'THANH_TRI';

  return {
    grid,
    hasRiver,
    hasSea,
    terrainLabel: `${docA.icon} ${docA.name} ⚔ ${docB.icon} ${docB.name}`,
  };
}

export function computePieceStats(type, level = 1) {
  const def = CHESS_PIECES[type] || CHESS_PIECES.BO_BINH;
  const lvl = Math.max(CHESS_BOARD.MIN_LEVEL, Math.min(CHESS_BOARD.MAX_LEVEL, Math.round(Number(level || 1))));
  const scale = 1 + (lvl - 1) * 0.08; // Cấp 1 = 1.0x -> Cấp 10 = 1.72x (thăng cấp thực sự đã tay!)
  return { maxHp: Math.round(def.baseHp * scale), atk: Math.round(def.baseAtk * scale), level: lvl };
}

export function awardPieceXp(piece, baseXp) {
  if (!piece || !piece.alive || piece.level >= CHESS_BOARD.MAX_LEVEL) return { leveledUp: false, newLevel: piece?.level || 1 };
  const mult = piece.specialty ? 1.25 : 1.0;
  piece.xp = (piece.xp || 0) + Math.round(baseXp * mult);
  let leveledUp = false;
  while (piece.xp >= CHESS_BOARD.XP_PER_LEVEL && piece.level < CHESS_BOARD.MAX_LEVEL) {
    piece.xp -= CHESS_BOARD.XP_PER_LEVEL;
    piece.level += 1;
    const nextStats = computePieceStats(piece.type, piece.level);
    const hpGain = Math.max(12, nextStats.maxHp - piece.maxHp + Math.round(nextStats.maxHp * 0.18));
    piece.maxHp = nextStats.maxHp;
    piece.atk = nextStats.atk;
    piece.hp = Math.min(piece.maxHp, piece.hp + hpGain);
    leveledUp = true;
  }
  return { leveledUp, newLevel: piece.level };
}

export function createInitialChessPieces({ sideA = 'NORTH', sideB = 'SOUTH', rosterA, rosterB, generalsA = [], generalsB = [] }) {
  const pieces = [];
  const makeSide = (side, roster, gens) => {
    const genByRole = Object.fromEntries((gens || []).map((g) => [g.role, g]));
    roster.forEach((slot, idx) => {
      const def = CHESS_PIECES[slot.type] || CHESS_PIECES.BO_BINH;
      const stats = computePieceStats(slot.type, 1); // Mọi quân đều bắt đầu Lv.1 công bằng!
      const row = side === 'NORTH' ? slot.rowOffset : (CHESS_BOARD.ROWS - 1 - slot.rowOffset);
      const genInfo = def.category === 'GENERAL' ? genByRole[slot.type] : null;
      pieces.push({
        id: `${side}_${slot.slotKey}_${idx}`,
        side,
        type: slot.type,
        name: genInfo?.name ? `${def.name} · ${genInfo.name}` : def.name,
        short: def.short,
        emoji: def.emoji,
        category: def.category,
        specialty: Boolean(slot.specialty),
        level: 1,
        xp: 0,
        hp: stats.maxHp,
        maxHp: stats.maxHp,
        atk: stats.atk,
        row,
        col: slot.col,
        passenger: null,
        ambushReady: false,
        blitzBonus: false,
        alive: true,
      });
    });

    // Luôn cấp 1 🚤 Thuyền Chở Binh tại Bến Đò Đông (hàng 3 / 8, cột 10) cho mỗi bên để thủy chiến & chở quân ngay!
    const tDef = CHESS_PIECES.THUYEN_CHO;
    const tStats = computePieceStats('THUYEN_CHO', 1);
    pieces.push({
      id: `${side}_THUYEN_CHO_1`,
      side,
      type: 'THUYEN_CHO',
      name: tDef.name,
      short: tDef.short,
      emoji: tDef.emoji,
      category: tDef.category,
      specialty: false,
      level: 1,
      xp: 0,
      hp: tStats.maxHp,
      maxHp: tStats.maxHp,
      atk: tStats.atk,
      row: side === 'NORTH' ? 3 : 8,
      col: 10,
      passenger: null,
      ambushReady: false,
      blitzBonus: false,
      alive: true,
    });
  };
  makeSide(sideA, rosterA, generalsA);
  makeSide(sideB, rosterB, generalsB);
  return pieces;
}

function inBounds(r, c) { return r >= 0 && r < CHESS_BOARD.ROWS && c >= 0 && c < CHESS_BOARD.COLS; }
function pieceAt(pieces, r, c) { return pieces.find((p) => p.alive && p.row === r && p.col === c) || null; }

function canEnterTile(piece, terrainCode) {
  const t = CHESS_TERRAINS[terrainCode] || CHESS_TERRAINS.DONG_BANG;
  if (piece.type === 'THUY_BINH' || piece.type === 'THUYEN_CHO') return terrainCode !== 'NUI';
  if (t.blocksLand) return false;
  if (['KY_BINH', 'KY_XA', 'CONG_THANH'].includes(piece.type) && t.blocksCavalry) return false;
  return true;
}

function hasLineOfSight(grid, r1, c1, r2, c2) {
  const steps = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
  if (steps <= 1) return true;
  for (let s = 1; s < steps; s += 1) {
    const rr = Math.round(r1 + ((r2 - r1) * s) / steps);
    const cc = Math.round(c1 + ((c2 - c1) * s) / steps);
    if (grid[rr]?.[cc] === 'NUI') return false;
  }
  return true;
}

export function isMoveForbiddenByRepetition(piece, toRow, toCol, sideMoveHistory = []) {
  if (!Array.isArray(sideMoveHistory) || sideMoveHistory.length < CHESS_BOARD.MAX_REPEAT_MOVES * 2) return false;
  const pairKey = (r1, c1, r2, c2) => [`${r1},${c1}`, `${r2},${c2}`].sort().join('::');
  const candidatePair = pairKey(piece.row, piece.col, toRow, toCol);
  const recent = sideMoveHistory.slice(-CHESS_BOARD.MAX_REPEAT_MOVES * 2);
  return recent.every((m) => m.kind === 'MOVE' && m.pieceId === piece.id && pairKey(m.fromR, m.fromC, m.toR, m.toC) === candidatePair);
}

/**
 * Dự báo giao chiến đầy đủ: Khắc chế, Địa hình, Phục Kích Rừng (+35%), Bao Vây Gọng Kìm (+25%),
 * Lâu Thuyền Cung Bắn Bờ (+20%), Đột Kích Đổ Bộ Kỵ (+25%), Hỏa Tiễn Đốt Thuyền (+25%), Hộ Vệ gánh đòn & Thương phản kích!
 */
export function calculateCombatPreview({ attacker, defender, grid, pieces, moveSteps = 0, viaPassenger = false }) {
  const effectiveAttacker = viaPassenger && attacker.passenger ? { ...attacker.passenger, row: attacker.row, col: attacker.col, side: attacker.side, id: attacker.id } : attacker;
  const attDef = CHESS_PIECES[effectiveAttacker.type];
  const defDef = CHESS_PIECES[defender.type];
  const attTerrain = CHESS_TERRAINS[grid[attacker.row][attacker.col]] || CHESS_TERRAINS.DONG_BANG;
  const defTerrain = CHESS_TERRAINS[grid[defender.row][defender.col]] || CHESS_TERRAINS.DONG_BANG;

  let atkMult = 1;
  const notes = [];

  if (effectiveAttacker.specialty) { atkMult += 0.1; notes.push('Chuyên môn vùng +10%'); }

  if (attDef.counters.includes(defender.type)) {
    const bonus = effectiveAttacker.type === 'THUONG_BINH' && ['KY_BINH', 'KY_XA', 'TIEN_PHONG'].includes(defender.type)
      ? 0.5
      : effectiveAttacker.type === 'CONG_THANH' ? 0.55 : 0.42;
    atkMult += bonus;
    notes.push(`Khắc chế +${Math.round(bonus * 100)}%`);
  } else if (attDef.weakTo.includes(defender.type)) {
    atkMult -= 0.22;
    notes.push('Bị khắc -22%');
  }

  // Lâu Thuyền Chở Cung / Nỏ / Pháo bắn từ mặt nước kiểm soát bờ biển!
  if (viaPassenger && ['SONG', 'BIEN', 'HO'].includes(attTerrain.code)) {
    atkMult += 0.2;
    notes.push('⛵ Lâu Thuyền hỏa lực +20%');
  }

  // Phục kích từ Rừng Rậm (+35%!)
  if (attacker.ambushReady && attTerrain.code === 'RUNG') {
    atkMult += 0.35;
    notes.push('🌲 PHỤC KÍCH +35%!');
  }

  // Đột kích sau khi Kỵ binh đổ bộ từ Thuyền (+25%!)
  if (attacker.blitzBonus) {
    atkMult += 0.25;
    notes.push('⚡ Đột kích đổ bộ +25%');
  }

  // Bao vây Gọng Kìm: có thêm đồng minh khác kề sát mục tiêu!
  const flankAllies = pieces.filter((p) => p.alive && p.side === attacker.side && p.id !== attacker.id && Math.max(Math.abs(p.row - defender.row), Math.abs(p.col - defender.col)) <= 1);
  if (flankAllies.length >= 1) {
    atkMult += 0.25;
    notes.push('⚔️ Gọng kìm +25%');
  }

  // Hỏa tiễn Xích Bích: Cung/Pháo/Mưu đánh thuyền địch trên nước (+25%!)
  if (['CUNG_THU', 'CONG_THANH', 'PHO_TUONG_2'].includes(effectiveAttacker.type) && ['THUY_BINH', 'THUYEN_CHO'].includes(defender.type)) {
    atkMult += 0.25;
    notes.push('🔥 Hỏa công thuyền +25%');
  }

  if (['CUNG_THU', 'NO_BINH'].includes(effectiveAttacker.type) && ['DOI', 'NUI'].includes(attTerrain.code)) { atkMult += 0.2; notes.push('Địa cao +20%'); }
  if (effectiveAttacker.type === 'THUY_BINH') {
    if (['SONG', 'HO', 'BIEN'].includes(attTerrain.code)) { atkMult += 0.4; notes.push('Thủy chiến +40%'); }
    else if (attTerrain.code === 'SA_MAC') { atkMult -= 0.3; notes.push('Sa mạc -30%'); }
  }
  if (['KY_BINH', 'KY_XA'].includes(effectiveAttacker.type)) {
    if (attTerrain.code === 'SA_MAC') { atkMult += 0.2; notes.push('Kỵ sa mạc +20%'); }
    else if (attTerrain.code === 'RUNG') { atkMult -= 0.2; notes.push('Kỵ trong rừng -20%'); }
  }
  if (effectiveAttacker.type === 'KY_BINH' && moveSteps >= 2 && attTerrain.code !== 'RUNG') { atkMult += 0.3; notes.push('Xung phong +30%'); }

  const hasKingAura = pieces.some((p) => p.alive && p.side === attacker.side && p.type === 'CHU_CONG' && p.id !== attacker.id && Math.max(Math.abs(p.row - attacker.row), Math.abs(p.col - attacker.col)) <= 1);
  if (hasKingAura) { atkMult += 0.15; notes.push('Uy Chủ Công +15%'); }

  const hasHauUngAura = pieces.some((p) => p.alive && p.side === attacker.side && p.type === 'HAU_UNG' && p.id !== attacker.id && ['CAU_DA', 'THANH_TRI'].includes(grid[p.row][p.col]) && Math.max(Math.abs(p.row - attacker.row), Math.abs(p.col - attacker.col)) <= 1);
  if (hasHauUngAura) { atkMult += 0.2; notes.push('Hậu Ứng +20%'); }

  let defReduction = Math.max(0, Number(defTerrain.defBonus || 0));
  if (defender.type === 'THUY_BINH' && ['SONG', 'HO', 'BIEN'].includes(defTerrain.code)) defReduction += 0.25;
  if (defender.type === 'PHO_TUONG_1' && attDef.attackType !== 'MELEE') { defReduction += 0.3; notes.push('Phó 1 chắn tên -30%'); }
  if (attDef.armorPierce) { defReduction *= (1 - attDef.armorPierce); notes.push('Nỏ xuyên 50% giáp'); }

  let bodyguard = null;
  let guardAbsorbed = 0;
  let rawDamage = Math.max(12, Math.round(effectiveAttacker.atk * Math.max(0.45, atkMult) * (1 - Math.min(0.55, defReduction))));

  if (defender.type === 'CHU_CONG') {
    bodyguard = pieces.find((p) => p.alive && p.side === defender.side && p.type === 'HO_VE' && Math.max(Math.abs(p.row - defender.row), Math.abs(p.col - defender.col)) <= 1) || null;
    if (bodyguard) {
      guardAbsorbed = Math.round(rawDamage * 0.4);
      rawDamage = Math.max(8, rawDamage - guardAbsorbed);
      notes.push(`Hộ vệ gánh ${guardAbsorbed} ST`);
    }
  }

  let counterDamage = 0;
  if (defDef.antiCavalry && ['KY_BINH', 'KY_XA', 'TIEN_PHONG'].includes(effectiveAttacker.type) && !viaPassenger && attDef.attackType === 'MELEE') {
    counterDamage = Math.round(defender.atk * 0.65);
    notes.push(`Thương phản kích ${counterDamage} ST!`);
  }

  return {
    damage: rawDamage,
    guardAbsorbed,
    bodyguardId: bodyguard?.id || null,
    counterDamage,
    killsDefender: rawDamage >= defender.hp,
    remainingHp: Math.max(0, defender.hp - rawDamage),
    notes,
  };
}

function appendRangedTargets(actions, originPiece, firingType, pieces, grid, viaPassenger = false) {
  const def = CHESS_PIECES[firingType];
  if (!def) return;
  const terrainCode = grid[originPiece.row][originPiece.col];
  const seen = new Set(actions.filter((a) => a.kind === 'ATTACK').map((a) => a.targetId));

  if (def.attackType === 'CANNON') {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let screens = 0;
      for (let step = 1; step <= def.maxRange; step += 1) {
        const nr = originPiece.row + dr * step;
        const nc = originPiece.col + dc * step;
        if (!inBounds(nr, nc)) break;
        const occ = pieceAt(pieces, nr, nc);
        if (occ) {
          if (screens === 0) screens = 1;
          else {
            if (occ.side !== originPiece.side && step >= def.minRange && !seen.has(occ.id)) {
              actions.push({ kind: 'ATTACK', toRow: nr, toCol: nc, targetId: occ.id, ranged: true, viaPassenger, steps: step });
              seen.add(occ.id);
            }
            break;
          }
        }
      }
    }
  } else if (['RANGED_LOS', 'RANGED_ORTHO', 'RANGED_ARC', 'RANGED_WATER'].includes(def.attackType)) {
    const hillBonus = def.hillRangeBonus && ['DOI', 'NUI'].includes(terrainCode) ? def.hillRangeBonus : 0;
    const shipBonus = viaPassenger && ['SONG', 'BIEN', 'HO'].includes(terrainCode) ? 1 : 0; // Lâu Thuyền trên sông/biển kiểm soát bờ +1 tầm!
    const waterMax = def.attackType === 'RANGED_WATER' && !['SONG', 'HO', 'BIEN'].includes(terrainCode) ? 1 : def.maxRange;
    const maxR = Math.min(4, waterMax + hillBonus + shipBonus);

    for (const enemy of pieces) {
      if (!enemy.alive || enemy.side === originPiece.side || seen.has(enemy.id)) continue;
      const dr = Math.abs(enemy.row - originPiece.row);
      const dc = Math.abs(enemy.col - originPiece.col);
      const dist = Math.max(dr, dc);
      if (dist < def.minRange || dist > maxR) continue;
      if (def.attackType === 'RANGED_ORTHO' && dr !== 0 && dc !== 0) continue;
      if ((def.attackType === 'RANGED_LOS' || def.attackType === 'RANGED_ORTHO') && !hasLineOfSight(grid, originPiece.row, originPiece.col, enemy.row, enemy.col)) continue;
      actions.push({
        kind: 'ATTACK',
        toRow: enemy.row,
        toCol: enemy.col,
        targetId: enemy.id,
        ranged: dist > 1 || def.attackType !== 'RANGED_WATER' || viaPassenger,
        viaPassenger,
        steps: dist,
      });
      seen.add(enemy.id);
    }
  }
}

export function getLegalActions(piece, pieces, grid, sideMoveHistory = []) {
  if (!piece || !piece.alive) return [];
  const def = CHESS_PIECES[piece.type];
  const actions = [];
  const terrainCode = grid[piece.row][piece.col];
  const forwardDir = piece.side === 'NORTH' ? 1 : -1;

  const pushMoveOrMelee = (r, c, steps = 1) => {
    if (!inBounds(r, c)) return false;
    const occ = pieceAt(pieces, r, c);
    if (occ && occ.side === piece.side && !def.canCarry && CHESS_PIECES[occ.type]?.canCarry && !occ.passenger && steps <= 2) {
      // Cho phép quân bộ / kỵ lên thuyền đồng minh đứng gần (1 ô, hoặc 2 ô cho kỵ!)
      if (steps === 1 || ['KY_BINH', 'KY_XA', 'TIEN_PHONG'].includes(piece.type)) {
        actions.push({ kind: 'EMBARK', toRow: r, toCol: c, targetId: occ.id });
      }
      return false;
    }
    if (!canEnterTile(piece, grid[r][c])) return false;
    if (!occ) {
      if (!isMoveForbiddenByRepetition(piece, r, c, sideMoveHistory)) {
        actions.push({ kind: 'MOVE', toRow: r, toCol: c, steps });
      }
      return true;
    }
    if (occ.side !== piece.side && def.attackType === 'MELEE') {
      actions.push({ kind: 'ATTACK', toRow: r, toCol: c, targetId: occ.id, ranged: false, viaPassenger: false, steps });
    }
    return false;
  };

  if (def.moveType === 'KING' || def.moveType === 'OMNI') {
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (!dr && !dc) continue;
        pushMoveOrMelee(piece.row + dr, piece.col + dc, 1);
      }
    }
  } else if (def.moveType === 'INFANTRY') {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const crossedRiver = piece.side === 'NORTH' ? piece.row >= 6 : piece.row <= 5;
    if (crossedRiver) dirs.push([forwardDir, -1], [forwardDir, 1]);
    for (const [dr, dc] of dirs) pushMoveOrMelee(piece.row + dr, piece.col + dc, 1);
  } else if (def.moveType === 'ORTHO' || def.moveType === 'SIEGE') {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let step = 1; step <= def.moveRange; step += 1) {
        if (!pushMoveOrMelee(piece.row + dr * step, piece.col + dc * step, step)) break;
      }
    }
  } else if (def.moveType === 'DIAG') {
    for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      for (let step = 1; step <= def.moveRange; step += 1) {
        if (!pushMoveOrMelee(piece.row + dr * step, piece.col + dc * step, step)) break;
      }
    }
  } else if (def.moveType === 'CAVALRY') {
    const maxStep = terrainCode === 'RUNG' ? 1 : def.moveRange;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let step = 1; step <= maxStep; step += 1) {
        const nr = piece.row + dr * step;
        const nc = piece.col + dc * step;
        if (!pushMoveOrMelee(nr, nc, step)) break;
        if (grid[nr][nc] === 'RUNG') break;
      }
    }
  } else if (def.moveType === 'KNIGHT' || def.moveType === 'HORSE_ARCHER') {
    const jumps = [
      [-2, -1, -1, 0], [-2, 1, -1, 0], [2, -1, 1, 0], [2, 1, 1, 0],
      [-1, -2, 0, -1], [1, -2, 0, -1], [-1, 2, 0, 1], [1, 2, 0, 1],
    ];
    for (const [dr, dc, legR, legC] of jumps) {
      const lr = piece.row + legR;
      const lc = piece.col + legC;
      if (def.moveType === 'HORSE_ARCHER' && inBounds(lr, lc) && pieceAt(pieces, lr, lc)) continue;
      pushMoveOrMelee(piece.row + dr, piece.col + dc, 2);
    }
    if (def.moveType === 'HORSE_ARCHER') {
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pushMoveOrMelee(piece.row + dr, piece.col + dc, 1);
    }
  } else if (def.moveType === 'NAVAL') {
    const onWater = ['SONG', 'HO', 'BIEN'].includes(terrainCode);
    const dirs = onWater
      ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
      : [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const range = onWater ? 4 : 1;
    for (const [dr, dc] of dirs) {
      for (let step = 1; step <= range; step += 1) {
        const nr = piece.row + dr * step;
        const nc = piece.col + dc * step;
        if (!inBounds(nr, nc)) break;
        const destWater = ['SONG', 'HO', 'BIEN'].includes(grid[nr][nc]);
        if (step > 1 && !destWater) break;
        if (!pushMoveOrMelee(nr, nc, step)) break;
      }
    }
  }

  // Tấn công tầm xa của chính quân cờ
  appendRangedTargets(actions, piece, piece.type, pieces, grid, false);

  // HỢP BINH THỦY CHIẾN: Nếu Thuyền đang chở 🏹 Cung / 🎯 Nỏ / 🏇 Kỵ Xạ / 🪨 Pháo / ♻️ Mưu Sĩ -> BẮN TRỰC TIẾP TỪ TRÊN THUYỀN KIỂM SOÁT BỜ BIỂN!
  if (def.canCarry && piece.passenger && CHESS_PIECES[piece.passenger.type]?.canFireFromShip) {
    appendRangedTargets(actions, piece, piece.passenger.type, pieces, grid, true);
  }

  if (def.canHealAlly) {
    for (const ally of pieces) {
      if (!ally.alive || ally.side !== piece.side || ally.id === piece.id || ally.hp >= ally.maxHp) continue;
      if (Math.max(Math.abs(ally.row - piece.row), Math.abs(ally.col - piece.col)) <= 1) {
        actions.push({ kind: 'HEAL', toRow: ally.row, toCol: ally.col, targetId: ally.id });
      }
    }
  }

  // ĐỔ BỘ LÊN BỜ (DISEMBARK): Kỵ binh / Tiền Phong được ĐỔ BỘ TÁC CHIẾN NHANH sâu tới 2 ô vào bờ!
  if (def.canCarry && piece.passenger) {
    const maxLandRange = CHESS_PIECES[piece.passenger.type]?.fastDisembark ? 2 : 1;
    for (let dr = -maxLandRange; dr <= maxLandRange; dr += 1) {
      for (let dc = -maxLandRange; dc <= maxLandRange; dc += 1) {
        if (!dr && !dc) continue;
        const nr = piece.row + dr;
        const nc = piece.col + dc;
        if (!inBounds(nr, nc) || pieceAt(pieces, nr, nc)) continue;
        if (['SONG', 'HO'].includes(grid[nr][nc])) continue;
        if (canEnterTile(piece.passenger, grid[nr][nc])) {
          actions.push({ kind: 'DISEMBARK', toRow: nr, toCol: nc, blitz: maxLandRange === 2 });
        }
      }
    }
  }

  return actions;
}

export function isKingInCheck(side, pieces, grid) {
  const king = pieces.find((p) => p.alive && p.side === side && p.type === 'CHU_CONG');
  if (!king) return true;
  for (const enemy of pieces) {
    if (!enemy.alive || enemy.side === side) continue;
    const acts = getLegalActions(enemy, pieces, grid);
    if (acts.some((a) => a.kind === 'ATTACK' && a.targetId === king.id)) return true;
  }
  return false;
}

export function applyChessAction(pieces, grid, pieceId, action) {
  const nextPieces = pieces.map((p) => ({ ...p, passenger: p.passenger ? { ...p.passenger } : null }));
  const actor = nextPieces.find((p) => p.id === pieceId && p.alive);
  if (!actor) return { pieces: nextPieces, log: '', winner: null };

  const fromCoord = `${String.fromCharCode(65 + actor.col)}${CHESS_BOARD.ROWS - actor.row}`;
  const toCoord = `${String.fromCharCode(65 + action.toCol)}${CHESS_BOARD.ROWS - action.toRow}`;
  let log = '';
  let winner = null;
  const levelLogs = [];

  const grantXp = (p, amount) => {
    const res = awardPieceXp(p, amount);
    if (res.leveledUp) levelLogs.push(`⭐ ${p.emoji}${p.short} thăng Cấp ${res.newLevel}!`);
  };

  if (action.kind === 'MOVE') {
    actor.row = action.toRow;
    actor.col = action.toCol;
    actor.blitzBonus = false;
    // Ẩn vào Rừng Rậm kích hoạt Phục Kích (+35% ST cho đòn sau!)
    if (grid[actor.row][actor.col] === 'RUNG' && CHESS_PIECES[actor.type]?.canAmbush) {
      actor.ambushReady = true;
      log = `🌲 ${actor.emoji} ${actor.short}(Lv${actor.level}) ẩn mình mai phục trong rừng ${toCoord} (+35% ST)!`;
    } else {
      actor.ambushReady = false;
      log = `${actor.emoji} ${actor.short}(Lv${actor.level})${actor.passenger ? `+${actor.passenger.emoji}` : ''} đi ${fromCoord} → ${toCoord}`;
    }
  } else if (action.kind === 'EMBARK') {
    const ship = nextPieces.find((p) => p.id === action.targetId && p.alive);
    if (ship && !ship.passenger) {
      actor.alive = false;
      ship.passenger = { ...actor, alive: true, passenger: null, ambushReady: false };
      log = `⛵ ${actor.emoji} ${actor.short} lên ${ship.emoji} ${ship.short} tại ${toCoord} (${CHESS_PIECES[actor.type]?.canFireFromShip ? 'Lâu Thuyền bắn bờ!' : 'Chuẩn bị đổ bộ!'})`;
    }
  } else if (action.kind === 'DISEMBARK') {
    if (actor.passenger) {
      const landed = {
        ...actor.passenger,
        row: action.toRow,
        col: action.toCol,
        alive: true,
        blitzBonus: Boolean(action.blitz),
        ambushReady: grid[action.toRow][action.toCol] === 'RUNG' && Boolean(CHESS_PIECES[actor.passenger.type]?.canAmbush),
      };
      const existingIdx = nextPieces.findIndex((p) => p.id === landed.id);
      if (existingIdx >= 0) nextPieces[existingIdx] = landed;
      else nextPieces.push(landed);
      actor.passenger = null;
      grantXp(actor, 35);
      grantXp(landed, 35);
      log = `⚓ ${landed.emoji} ${landed.short} đổ bộ${action.blitz ? ' THẦN TỐC (+25% đột kích)' : ''} xuống ${toCoord}!`;
    }
  } else if (action.kind === 'HEAL') {
    const ally = nextPieces.find((p) => p.id === action.targetId && p.alive);
    if (ally) {
      const healAmt = Math.round(ally.maxHp * 0.35);
      ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
      grantXp(actor, 40);
      log = `♻️ ${actor.short} hồi +${healAmt} HP cho ${ally.emoji} ${ally.short} (${toCoord})`;
    }
  } else if (action.kind === 'ATTACK') {
    const target = nextPieces.find((p) => p.id === action.targetId && p.alive);
    if (target) {
      const preview = calculateCombatPreview({
        attacker: actor,
        defender: target,
        grid,
        pieces: nextPieces,
        moveSteps: action.steps || 1,
        viaPassenger: Boolean(action.viaPassenger),
      });
      const wasAmbush = actor.ambushReady;
      actor.ambushReady = false;
      actor.blitzBonus = false;

      if (preview.bodyguardId && preview.guardAbsorbed > 0) {
        const bg = nextPieces.find((p) => p.id === preview.bodyguardId);
        if (bg) { bg.hp = Math.max(0, bg.hp - preview.guardAbsorbed); if (bg.hp <= 0) bg.alive = false; }
      }
      target.hp = Math.max(0, target.hp - preview.damage);
      const shooterLabel = action.viaPassenger && actor.passenger ? `${actor.emoji}+${actor.passenger.emoji}` : `${actor.emoji} ${actor.short}`;

      if (target.hp <= 0) {
        target.alive = false;
        const killXp = target.category === 'GENERAL' ? 125 : 100;
        grantXp(actor, killXp);
        if (action.viaPassenger && actor.passenger) grantXp(actor.passenger, killXp);

        if (target.passenger) {
          log = `${shooterLabel} ĐÁNH CHÌM ${target.emoji} chở ${target.passenger.emoji}${target.passenger.short} tại ${toCoord}!`;
          if (target.passenger.type === 'CHU_CONG') winner = actor.side;
          target.passenger = null;
        } else {
          log = `${wasAmbush ? '🌲PHỤC KÍCH! ' : ''}${shooterLabel}(Lv${actor.level}) ${action.ranged ? 'bắn hạ' : 'ăn gọn'} ${target.emoji}${target.short} tại ${toCoord} (-${preview.damage} ST)!`;
        }
        if (!action.ranged) {
          actor.row = action.toRow;
          actor.col = action.toCol;
        }
        if (target.type === 'CHU_CONG') winner = actor.side;
      } else {
        grantXp(actor, 45);
        if (action.viaPassenger && actor.passenger) grantXp(actor.passenger, 45);
        log = `${wasAmbush ? '🌲PHỤC KÍCH! ' : ''}${shooterLabel} đánh ${target.emoji}${target.short} tại ${toCoord} (-${preview.damage} ST, còn ${target.hp} HP)`;
      }
      if (preview.counterDamage > 0 && target.alive) {
        actor.hp = Math.max(0, actor.hp - preview.counterDamage);
        grantXp(target, 35);
        if (actor.hp <= 0) actor.alive = false;
        log += ` · 🔱 Phản kích -${preview.counterDamage} ST!`;
      }
    }
  }

  if (levelLogs.length) log += ` · ${levelLogs.join(' ')}`;

  if (!winner) {
    const enemySide = actor.side === 'NORTH' ? 'SOUTH' : 'NORTH';
    const enemyKingAlive = nextPieces.some((p) => (p.alive && p.side === enemySide && p.type === 'CHU_CONG') || (p.alive && p.side === enemySide && p.passenger?.type === 'CHU_CONG'));
    const enemyAnyAlive = nextPieces.some((p) => p.alive && p.side === enemySide);
    if (!enemyKingAlive || !enemyAnyAlive) winner = actor.side;
    const enemyCapitalRow = enemySide === 'NORTH' ? 0 : CHESS_BOARD.ROWS - 1;
    const capturer = nextPieces.find((p) => p.alive && p.side === actor.side && p.row === enemyCapitalRow && p.col === 6);
    if (capturer) {
      winner = actor.side;
      log += ' · 🏯 CHIẾM KINH THÀNH ĐỊCH!';
    }
  }

  return { pieces: nextPieces, log, winner };
}

/**
 * AI CHIẾN THUẬT TAM QUỐC ĐA KỊCH BẢN:
 * - Đánh giá 2 cánh (Dương Đông Kích Tây): ép cánh yếu hơn của địch!
 * - Chủ động Thủy Chiến (đưa Cung/Nỏ/Kỵ lên Thuyền → vượt Sông/Biển bắn bờ hoặc đổ bộ đánh úp hậu phương!)
 * - Chủ động Mai Phục Rừng Rậm (+35% ST), Chiếm Đồi Cao, Bao Vây Gọng Kìm (+25% ST) và Lập Ngòi Pháo!
 * - Có kiểm tra nguy hiểm 2 nước (tránh hiến quân vô ích, ưu tiên trảm Soái & giải chiếu)!
 */
export function chooseBestAiChessMove(side, pieces, grid, sideMoveHistory = []) {
  const myPieces = pieces.filter((p) => p.alive && p.side === side);
  const enemySide = side === 'NORTH' ? 'SOUTH' : 'NORTH';
  const enemyPieces = pieces.filter((p) => p.alive && p.side === enemySide);
  const enemyCapitalRow = enemySide === 'NORTH' ? 0 : CHESS_BOARD.ROWS - 1;
  const inCheckNow = isKingInCheck(side, pieces, grid);

  // Phân tích Dương Đông Kích Tây: xác định cánh địch mỏng hơn (Tây: col 0..5 vs Đông/Biển: col 7..13)
  const enemyWestCount = enemyPieces.filter((e) => e.col <= 5).length;
  const enemyEastCount = enemyPieces.filter((e) => e.col >= 7).length;
  const weakFlank = enemyEastCount <= enemyWestCount ? 'EAST' : 'WEST';

  // Đếm xem đã có thuyền chở quân chưa để điều phối chiến thuật Độ Giang!
  const hasLoadedShip = myPieces.some((p) => p.passenger);
  const strategyLabel = hasLoadedShip
    ? '⛵ ĐỘ GIANG ĐỔ BỘ'
    : weakFlank === 'EAST'
      ? '🌊 DƯƠNG TÂY KÍCH ĐÔNG'
      : '🌲 PHỤC KÍCH CÁNH TÂY';

  let best = null;
  let bestScore = -Infinity;

  for (const p of myPieces) {
    const acts = getLegalActions(p, pieces, grid, sideMoveHistory);
    const pDef = CHESS_PIECES[p.type];

    for (const act of acts) {
      let score = (Math.random() - 0.5) * 8;

      if (act.kind === 'ATTACK') {
        const target = pieces.find((e) => e.id === act.targetId);
        if (!target) continue;
        const tDef = CHESS_PIECES[target.type];
        const prev = calculateCombatPreview({ attacker: p, defender: target, grid, pieces, moveSteps: act.steps || 1, viaPassenger: Boolean(act.viaPassenger) });
        if (prev.killsDefender) {
          score += tDef.value * 4.8 + (target.passenger ? 160 : 0) + 55; // Rất thích ăn quân để thăng cấp!
          if (target.type === 'CHU_CONG' || target.passenger?.type === 'CHU_CONG') score += 50000;
        } else {
          score += (prev.damage / target.maxHp) * tDef.value * 2.3;
        }
        if (act.viaPassenger) score += 52; // Ưu tiên Lâu Thuyền bắn kiểm soát bờ biển!
        if (p.ambushReady) score += 45; // Tận dụng đòn Phục Kích Rừng Rậm!
        if (act.ranged) score += 30;
        if (prev.counterDamage > 0) score -= prev.counterDamage * 1.1;
      } else if (act.kind === 'HEAL') {
        const ally = pieces.find((a) => a.id === act.targetId);
        if (ally) score += (1 - ally.hp / ally.maxHp) * (ally.type === 'CHU_CONG' ? 160 : 80);
      } else if (act.kind === 'EMBARK') {
        // AI chủ động đưa Cung/Nỏ (làm Lâu Thuyền) hoặc Kỵ/Tiền Phong (đổ bộ nhanh) lên thuyền!
        if (p.type === 'CHU_CONG') score -= 120;
        else if (['CUNG_THU', 'NO_BINH', 'KY_BINH', 'TIEN_PHONG', 'KY_XA'].includes(p.type)) score += 78;
        else score += 42;
      } else if (act.kind === 'DISEMBARK') {
        // Đổ bộ sang bờ địch hoặc Đảo Đồi chiến lược!
        const crossedIntoEnemy = side === 'NORTH' ? act.toRow >= 6 : act.toRow <= 5;
        const onIslandHill = grid[act.toRow][act.toCol] === 'DOI';
        if (crossedIntoEnemy) score += 92 + (act.blitz ? 28 : 0);
        else if (onIslandHill && ['CUNG_THU', 'NO_BINH'].includes(p.passenger?.type)) score += 75;
        else score -= 10; // Không đổ bộ lại bờ nhà vô ích!
      } else if (act.kind === 'MOVE') {
        const destT = grid[act.toRow][act.toCol];
        const distNow = Math.abs(p.row - enemyCapitalRow) + Math.abs(p.col - 6);
        const distNext = Math.abs(act.toRow - enemyCapitalRow) + Math.abs(act.toCol - 6);
        score += (distNow - distNext) * (p.type === 'CHU_CONG' ? -8 : 10);

        if (act.toRow === enemyCapitalRow && act.toCol === 6) score += 30000;

        // Dương Đông Kích Tây: thưởng điểm cho quân cơ động đánh vào cánh địch mỏng hơn!
        if (['KY_BINH', 'KY_XA', 'TIEN_PHONG', 'DAI_TUONG'].includes(p.type)) {
          if (weakFlank === 'EAST' && act.toCol > p.col) score += 16;
          if (weakFlank === 'WEST' && act.toCol < p.col) score += 16;
        }

        // Phục kích Rừng Rậm!
        if (CHESS_PIECES[p.type]?.canAmbush && destT === 'RUNG' && !p.ambushReady) score += 42;
        // Chiếm Đồi Cao cho Cung/Nỏ!
        if (['CUNG_THU', 'NO_BINH'].includes(p.type) && destT === 'DOI') score += 44;
        // Thuyền đã chở quân -> lao nhanh dọc sông/biển về phía bờ địch!
        if (p.passenger && ['SONG', 'BIEN', 'HO'].includes(destT)) {
          const rowGain = side === 'NORTH' ? (act.toRow - p.row) : (p.row - act.toRow);
          score += 36 + rowGain * 18;
        } else if ((p.type === 'THUY_BINH' || p.type === 'THUYEN_CHO') && ['SONG', 'BIEN', 'HO'].includes(destT)) {
          score += 28;
        }
        // Thương binh trấn Cầu Đá!
        if (p.type === 'THUONG_BINH' && destT === 'CAU_DA') score += 36;
        // Hộ vệ theo sát Chủ Công!
        if (p.type === 'HO_VE') {
          const king = pieces.find((k) => k.alive && k.side === side && k.type === 'CHU_CONG');
          if (king && Math.max(Math.abs(act.toRow - king.row), Math.abs(act.toCol - king.col)) <= 1) score += 26;
        }
      }

      // Mô phỏng 1 nước + kiểm tra phản đòn nguy hiểm từ địch!
      const sim = applyChessAction(pieces, grid, p.id, act);
      if (sim.winner === side) score += 90000;
      const checkAfter = isKingInCheck(side, sim.pieces, grid);
      if (inCheckNow && !checkAfter) score += 750;
      if (checkAfter) score -= 950;

      // Đừng đưa quân đắt giá đứng cho địch ăn 1 đòn chết miễn phí
      const movedSelf = sim.pieces.find((x) => x.id === p.id && x.alive);
      if (movedSelf && act.kind === 'MOVE' && pDef.value >= 55) {
        const fatalEnemy = sim.pieces.some((e) => {
          if (!e.alive || e.side !== enemySide) return false;
          if (Math.max(Math.abs(e.row - movedSelf.row), Math.abs(e.col - movedSelf.col)) > 4) return false;
          const eActs = getLegalActions(e, sim.pieces, grid);
          return eActs.some((ea) => ea.kind === 'ATTACK' && ea.targetId === movedSelf.id && calculateCombatPreview({ attacker: e, defender: movedSelf, grid, pieces: sim.pieces, viaPassenger: Boolean(ea.viaPassenger) }).killsDefender);
        });
        if (fatalEnemy) score -= pDef.value * 1.4;
      }

      if (score > bestScore) {
        bestScore = score;
        best = { pieceId: p.id, action: act, strategyLabel };
      }
    }
  }

  return best;
}

export function getChessCatalogSummary() {
  return {
    board: CHESS_BOARD,
    terrains: CHESS_TERRAINS,
    pieces: CHESS_PIECES,
    doctrines: REGION_DOCTRINES,
    tactics: CHESS_CLASSIC_TACTICS,
    generalsCatalog: ARENA_GENERALS_CATALOG,
  };
}
