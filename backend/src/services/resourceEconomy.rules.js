import crypto from 'node:crypto';
import { specializationMultiplier } from './trade.rules.js';
import { currencyWorkshopForecast } from './currencyEconomy.rules.js';

export const RESOURCE_TYPES = [
  'LUA_GAO', 'GO', 'DA', 'SAT', 'CA',
  'VAI', 'MUOI', 'DUOC_LIEU', 'GIA_SUC', 'DO_GOM',
  'NGOC_TRAI', 'HAI_SAN_QUY', 'DA_QUY', 'NGOC_BICH',
  'TO_LUA_QUY', 'TRAM_HUONG', 'NGUA_THIEN_LY', 'HUYEN_SAT',
  'BAC_THO', 'SA_KHOANG_VANG',
];

export const MAIN_RESOURCES = ['LUA_GAO', 'GO', 'DA', 'SAT', 'CA'];
export const SUB_RESOURCES = ['VAI', 'MUOI', 'DUOC_LIEU', 'GIA_SUC', 'DO_GOM'];
export const RARE_RESOURCES = ['NGOC_TRAI', 'HAI_SAN_QUY', 'DA_QUY', 'NGOC_BICH', 'TO_LUA_QUY', 'TRAM_HUONG', 'NGUA_THIEN_LY', 'HUYEN_SAT'];
export const MAX_BUILDING_LEVEL = 50;

export const BUILDING_RULES = {
  NONG_TRAI: { name: 'Nông trang', baseCost: 950, materials: { GO: .42, DA: .1 }, production: { LUA_GAO: 120 } },
  TRAI_GO: { name: 'Trại khai mộc', baseCost: 1000, materials: { GO: .28, DA: .12 }, production: { GO: 94 } },
  MO_DA: { name: 'Mỏ đá', baseCost: 1250, materials: { GO: .38, DA: .08, SAT: .03 }, production: { DA: 72 }, rare: true },
  MO_SAT: { name: 'Mỏ sắt', baseCost: 1700, materials: { GO: .35, DA: .24, SAT: .04 }, production: { SAT: 40 }, rare: true },
  BEN_CA: { name: 'Bến cá', baseCost: 1100, materials: { GO: .52, VAI: .08 }, production: { CA: 86 }, rare: true },
  PHUONG_DET: { name: 'Phường dệt', baseCost: 1400, materials: { GO: .34, DA: .12 }, production: { VAI: 32 }, rare: true },
  RUONG_MUOI: { name: 'Ruộng muối', baseCost: 1350, materials: { GO: .25, DA: .18, DO_GOM: .04 }, production: { MUOI: 28 } },
  THAO_DUOC_VIEN: { name: 'Thảo dược viên', baseCost: 1450, materials: { GO: .4, DA: .1, DO_GOM: .04 }, production: { DUOC_LIEU: 25 }, rare: true },
  TRANG_TRAI: { name: 'Trại chăn nuôi', baseCost: 1500, materials: { GO: .46, DA: .13, LUA_GAO: .2 }, production: { GIA_SUC: 29 }, rare: true },
  LO_GOM: { name: 'Lò gốm', baseCost: 1550, materials: { GO: .3, DA: .3 }, production: { DO_GOM: 27 } },
  CHO: { name: 'Chợ thành', baseCost: 1800, materials: { GO: .38, DA: .2, DO_GOM: .04 }, incomeBonus: 0.05 },
  KHO_LON: { name: 'Đại kho', baseCost: 1750, materials: { GO: .55, DA: .16, SAT: .025 }, productionBonus: 0.025 },
  KHU_DAN_CU: { name: 'Khu dân cư', baseCost: 1600, materials: { GO: .48, DA: .16, DO_GOM: .05 }, populationBonus: 0.08 },
  THUY_LOI: { name: 'Thủy lợi', baseCost: 1900, materials: { GO: .28, DA: .42, SAT: .025 }, resourceBonus: { LUA_GAO: 0.05 } },
  CANG_THI: { name: 'Thương cảng', baseCost: 2400, materials: { GO: .58, DA: .28, SAT: .035 }, resourceBonus: { CA: 0.04, MUOI: 0.035 }, rare: true, incomeBonus: 0.035 },
  HOC_PHU: { name: 'Học phủ', baseCost: 2200, materials: { GO: .4, DA: .32, VAI: .035 }, xpBonus: 0.05 },
  TUONG_THANH: { name: 'Tường thành', baseCost: 2600, materials: { GO: .18, DA: .68, SAT: .065 }, securityBonus: 0.025 },
  PHU_THAI_THU: { name: 'Phủ Thái thú', baseCost: 2800, materials: { GO: .4, DA: .42, DO_GOM: .04 }, incomeBonus: 0.025, xpBonus: 0.025 },
  NHA_DAN: { name: 'Nhà dân', baseCost: 1150, materials: { GO: .52, DA: .14, DO_GOM: .06 }, populationBonus: 0.055 },
  LAU_DAI: { name: 'Lâu đài', baseCost: 5200, materials: { GO: .28, DA: .82, SAT: .1, DA_QUY: .0002 }, securityBonus: 0.07, prestigeBonus: .06 },
  QUAN_AN: { name: 'Quán ăn', baseCost: 1450, materials: { GO: .34, DA: .1, DO_GOM: .06, LUA_GAO: .12 }, incomeBonus: .032, prosperityBonus: .035 },
  TUU_QUAN: { name: 'Tửu quán', baseCost: 1650, materials: { GO: .42, DA: .13, DO_GOM: .08, LUA_GAO: .1 }, incomeBonus: .04, prosperityBonus: .045 },
  XUONG_REN: { name: 'Xưởng rèn', baseCost: 2300, materials: { GO: .3, DA: .34, SAT: .16 }, militaryBonus: .04 },
  DOANH_TRAI: { name: 'Doanh trại', baseCost: 2600, materials: { GO: .5, DA: .3, SAT: .055, VAI: .04 }, militaryBonus: .06 },
  CHUONG_NGUA: { name: 'Chuồng ngựa', baseCost: 2350, materials: { GO: .62, DA: .18, LUA_GAO: .18 }, militaryBonus: .045 },
  Y_QUAN: { name: 'Y quán', baseCost: 1950, materials: { GO: .4, DA: .2, DUOC_LIEU: .07, VAI: .035 }, populationBonus: .03, prosperityBonus: .025 },
  DICH_TRAM: { name: 'Dịch trạm', baseCost: 2100, materials: { GO: .44, DA: .22, GIA_SUC: .035 }, incomeBonus: .022, routeBonus: .05 },
  THAP_CANH: { name: 'Tháp canh', baseCost: 2050, materials: { GO: .36, DA: .4, SAT: .035 }, securityBonus: .04, scoutBonus: .05 },
  KHO_VU_KHI: { name: 'Kho vũ khí', baseCost: 2750, materials: { GO: .46, DA: .32, SAT: .1 }, militaryBonus: .055 },
  XUONG_CONG_THANH: { name: 'Xưởng công thành', baseCost: 3400, materials: { GO: .68, DA: .35, SAT: .13, VAI: .03 }, militaryBonus: .075 },
  MO_BAC: { name: 'Mỏ bạc', baseCost: 3100, materials: { GO: .42, DA: .46, SAT: .08 }, production: { BAC_THO: 8 }, specialistOnly: 'KHAI_KHOANG' },
  MO_VANG: { name: 'Mỏ sa khoáng vàng', baseCost: 5600, materials: { GO: .5, DA: .68, SAT: .12 }, production: { SA_KHOANG_VANG: 2 }, specialistOnly: 'KHAI_KHOANG' },
  XUONG_DUC_BAC: { name: 'Xưởng đúc bạc & xu', baseCost: 3900, materials: { GO: .4, DA: .5, SAT: .14 }, currencyWorkshop: 'SILVER', specialistOnly: 'KHAI_KHOANG' },
  LO_LUYEN_VANG: { name: 'Lò luyện vàng', baseCost: 7200, materials: { GO: .56, DA: .82, SAT: .18 }, currencyWorkshop: 'GOLD', specialistOnly: 'KHAI_KHOANG' },
  NHA_HO_SINH: { name: 'Nhà hộ sinh', category: 'DAN_SINH', baseCost: 2100, materials: { GO: .44, DA: .18, VAI: .05, DUOC_LIEU: .04 }, populationBonus: .04, birthBonus: .012 },
  TRUONG_LANG: { name: 'Trường làng', category: 'GIAO_DUC', baseCost: 2250, materials: { GO: .46, DA: .2, VAI: .04 }, xpBonus: .028, literacyBonus: .025 },
  QUOC_TU_GIAM: { name: 'Quốc Tử Giám', category: 'QUOC_GIA', baseCost: 6800, materials: { GO: .4, DA: .72, VAI: .08, DA_QUY: .00015 }, xpBonus: .075, literacyBonus: .018, prestigeBonus: .045 },
  DE_DIEU: { name: 'Đê điều', category: 'HA_TANG', baseCost: 3200, materials: { GO: .52, DA: .66, SAT: .05 }, resourceBonus: { LUA_GAO: .035 }, floodProtection: .025 },
  KHO_CUU_TE: { name: 'Kho cứu tế', category: 'DAN_SINH', baseCost: 2900, materials: { GO: .62, DA: .3, LUA_GAO: .2 }, productionBonus: .015, disasterProtection: .01 },
  Y_VIEN: { name: 'Y viện', category: 'DAN_SINH', baseCost: 4100, materials: { GO: .48, DA: .42, DUOC_LIEU: .12, VAI: .06 }, populationBonus: .045, healthProtection: .022 },
  THIEN_VAN_DAI: { name: 'Thiên văn đài', category: 'QUOC_GIA', baseCost: 7600, materials: { GO: .35, DA: .82, SAT: .08, NGOC_BICH: .0001 }, xpBonus: .06, disasterProtection: .012 },
  CONG_DUONG: { name: 'Công đường', category: 'QUOC_GIA', baseCost: 3900, materials: { GO: .42, DA: .46, VAI: .04 }, incomeBonus: .035, securityBonus: .035 },
};

for (const rule of Object.values(BUILDING_RULES)) if (!rule.category) rule.category = rule.production || rule.currencyWorkshop ? 'SAN_XUAT' : rule.militaryBonus || rule.securityBonus || rule.scoutBonus ? 'QUAN_SU' : rule.populationBonus || rule.prosperityBonus ? 'DAN_SINH' : rule.incomeBonus || rule.routeBonus ? 'THUONG_MAI' : 'HA_TANG';

export const BUILDING_PREREQUISITES = {
  MO_SAT: { capDoThanh: 3, buildings: { MO_DA: 2 } }, PHUONG_DET: { capDoThanh: 2, buildings: { NHA_DAN: 2 } },
  RUONG_MUOI: { capDoThanh: 2 }, THAO_DUOC_VIEN: { capDoThanh: 2 }, TRANG_TRAI: { capDoThanh: 2 }, LO_GOM: { capDoThanh: 2, buildings: { MO_DA: 1 } },
  KHO_LON: { capDoThanh: 2 }, KHU_DAN_CU: { capDoThanh: 2, buildings: { NHA_DAN: 1 } }, THUY_LOI: { capDoThanh: 3, buildings: { NONG_TRAI: 2 } },
  CANG_THI: { capDoThanh: 4, buildings: { BEN_CA: 2, CHO: 2 } }, HOC_PHU: { capDoThanh: 4, buildings: { PHU_THAI_THU: 2 } },
  TUONG_THANH: { capDoThanh: 3, buildings: { MO_DA: 2 } }, PHU_THAI_THU: { capDoThanh: 3, buildings: { NHA_DAN: 2 } },
  LAU_DAI: { capDoThanh: 8, buildings: { TUONG_THANH: 5, PHU_THAI_THU: 4 } }, TUU_QUAN: { capDoThanh: 3, buildings: { CHO: 2 } },
  XUONG_REN: { capDoThanh: 3, buildings: { MO_SAT: 2 } }, DOANH_TRAI: { capDoThanh: 2, buildings: { NHA_DAN: 1 } },
  CHUONG_NGUA: { capDoThanh: 4, buildings: { TRANG_TRAI: 2 } }, Y_QUAN: { capDoThanh: 3, buildings: { THAO_DUOC_VIEN: 2 } },
  DICH_TRAM: { capDoThanh: 4, buildings: { CHO: 2, TRANG_TRAI: 1 } }, THAP_CANH: { capDoThanh: 4, buildings: { TUONG_THANH: 2 } },
  KHO_VU_KHI: { capDoThanh: 5, buildings: { DOANH_TRAI: 3, XUONG_REN: 2 } },
  XUONG_CONG_THANH: { capDoThanh: 7, buildings: { KHO_VU_KHI: 3, XUONG_REN: 4, TUONG_THANH: 3 } },
  MO_BAC: { capDoThanh: 4, buildings: { MO_DA: 2, MO_SAT: 1 } },
  MO_VANG: { capDoThanh: 7, buildings: { MO_BAC: 3, MO_SAT: 3 } },
  XUONG_DUC_BAC: { capDoThanh: 5, buildings: { MO_BAC: 2, XUONG_REN: 2 } },
  LO_LUYEN_VANG: { capDoThanh: 8, buildings: { MO_VANG: 2, XUONG_DUC_BAC: 3, XUONG_REN: 4 } },
  NHA_HO_SINH: { capDoThanh: 3, buildings: { NHA_DAN: 2, Y_QUAN: 1 } },
  TRUONG_LANG: { capDoThanh: 3, buildings: { NHA_DAN: 2 } },
  QUOC_TU_GIAM: { capDoThanh: 10, buildings: { HOC_PHU: 8, PHU_THAI_THU: 6, TRUONG_LANG: 10 } },
  DE_DIEU: { capDoThanh: 5, buildings: { THUY_LOI: 4, MO_DA: 3 } },
  KHO_CUU_TE: { capDoThanh: 4, buildings: { KHO_LON: 3, NONG_TRAI: 3 } },
  Y_VIEN: { capDoThanh: 6, buildings: { Y_QUAN: 5, THAO_DUOC_VIEN: 4 } },
  THIEN_VAN_DAI: { capDoThanh: 12, buildings: { HOC_PHU: 10, QUOC_TU_GIAM: 3 } },
  CONG_DUONG: { capDoThanh: 6, buildings: { PHU_THAI_THU: 4, HOC_PHU: 2 } },
};

export function buildingEffects(type, level = 1) {
  const rule = BUILDING_RULES[type] || {};
  const next = Math.max(1, Number(level) || 1);
  const effects = [];
  for (const [resource, amount] of Object.entries(rule.production || {})) effects.push(`${resource} +${Math.round(amount * (1 + (next - 1) * .31))}/giờ nền`);
  if (rule.incomeBonus) effects.push(`thu nhập +${Math.round(rule.incomeBonus * next * 100)}%`);
  if (rule.productionBonus) effects.push(`sản lượng chung +${Math.round(rule.productionBonus * next * 100)}%`);
  if (rule.populationBonus) effects.push(`tăng trưởng dân số +${Math.round(rule.populationBonus * next * 100)}%`);
  if (rule.securityBonus) effects.push(`an ninh/phòng thủ +${Math.round(rule.securityBonus * next * 100)}%`);
  if (rule.militaryBonus) effects.push(`năng lực quân sự +${Math.round(rule.militaryBonus * next * 100)}%`);
  if (rule.routeBonus) effects.push(`tốc độ tuyến đường +${Math.round(rule.routeBonus * next * 100)}%`);
  if (rule.scoutBonus) effects.push(`do thám/cảnh giới +${Math.round(rule.scoutBonus * next * 100)}%`);
  if (rule.xpBonus) effects.push(`kinh nghiệm thành +${Math.round(rule.xpBonus * next * 100)}%`);
  if (rule.prosperityBonus) effects.push(`phồn vinh +${Math.round(rule.prosperityBonus * next * 100)}%`);
  if (rule.birthBonus) effects.push(`sinh sản an toàn +${Math.round(rule.birthBonus * next * 100)}%`);
  if (rule.literacyBonus) effects.push(`tốc độ biết chữ +${Math.round(rule.literacyBonus * next * 100)}%`);
  if (rule.healthProtection) effects.push(`giảm dịch bệnh +${Math.round(rule.healthProtection * next * 100)}%`);
  if (rule.floodProtection) effects.push(`giảm thiệt hại lũ +${Math.round(rule.floodProtection * next * 100)}%`);
  if (rule.disasterProtection) effects.push(`giảm thiệt hại thiên tai +${Math.round(rule.disasterProtection * next * 100)}%`);
  if (rule.currencyWorkshop === 'SILVER') effects.push(`đúc tối đa ${next * 8} bạc thô/giờ thành bạc lưu thông`);
  if (rule.currencyWorkshop === 'GOLD') effects.push(`luyện tối đa ${next * 2} sa khoáng/giờ thành vàng lưu thông`);
  return effects.length ? effects : ['mở rộng năng lực vận hành của thành'];
}

export function buildingUpgradeRequirements(type, currentLevel = 0) {
  const nextLevel = Number(currentLevel || 0) + 1;
  const base = BUILDING_PREREQUISITES[type] || {};
  return {
    capDoThanh: Math.max(Number(base.capDoThanh || 1), Math.ceil(nextLevel / 2)),
    buildings: { ...(base.buildings || {}) },
  };
}

export function checkBuildingUpgrade(city, buildings, type, currentLevel = 0) {
  const requirements = buildingUpgradeRequirements(type, currentLevel);
  const levels = Object.fromEntries((buildings || []).map((row) => [row.loai, Number(row.capDo || 0)]));
  const missing = [];
  if (Number(city.capDoThanh || 1) < requirements.capDoThanh) missing.push(`thành cấp ${requirements.capDoThanh}`);
  const specialistOnly = BUILDING_RULES[type]?.specialistOnly;
  if (specialistOnly && city.chuyenMon !== specialistOnly) missing.push('chuyên môn Khai khoáng');
  for (const [building, level] of Object.entries(requirements.buildings)) if (Number(levels[building] || 0) < level) missing.push(`${BUILDING_RULES[building]?.name || building} cấp ${level}`);
  return { eligible: !missing.length, missing, requirements };
}

const terrainMultipliers = {
  DONG_BANG: { LUA_GAO: 1.25, GO: 0.95, DA: 0.9, SAT: 0.86, CA: 0.78, VAI: 1.12, MUOI: 0.9, DUOC_LIEU: 0.95, GIA_SUC: 1.18, DO_GOM: 1.06 },
  NUI: { LUA_GAO: 0.82, GO: 1.12, DA: 1.3, SAT: 1.32, CA: 0.72, VAI: 0.88, MUOI: 0.82, DUOC_LIEU: 1.22, GIA_SUC: 0.92, DO_GOM: 1.08 },
  SONG: { LUA_GAO: 1.06, GO: 1.02, DA: 0.9, SAT: 0.88, CA: 1.34, VAI: 1.02, MUOI: 1.12, DUOC_LIEU: 1.05, GIA_SUC: 0.96, DO_GOM: 1.04 },
  RUNG: { LUA_GAO: .86, GO: 1.48, DA: 1.02, SAT: .94, CA: .88, VAI: .95, MUOI: .72, DUOC_LIEU: 1.38, GIA_SUC: .9, DO_GOM: .92 },
  BIEN: { LUA_GAO: .9, GO: .9, DA: .86, SAT: .82, CA: 1.58, VAI: 1.02, MUOI: 1.52, DUOC_LIEU: .88, GIA_SUC: .82, DO_GOM: 1.02 },
  HO: { LUA_GAO: 1.18, GO: 1.02, DA: .82, SAT: .78, CA: 1.47, VAI: 1.03, MUOI: .78, DUOC_LIEU: 1.16, GIA_SUC: .9, DO_GOM: 1.04 },
  SA_MAC: { LUA_GAO: .52, GO: .58, DA: 1.06, SAT: 1.08, CA: .45, VAI: .82, MUOI: 1.42, DUOC_LIEU: .62, GIA_SUC: 1.18, DO_GOM: .92 },
  DOI: { LUA_GAO: 1.04, GO: 1.2, DA: 1.12, SAT: 1.02, CA: .76, VAI: .96, MUOI: .82, DUOC_LIEU: 1.13, GIA_SUC: 1.26, DO_GOM: 1.2 },
};

const seasonMultipliers = {
  1: { LUA_GAO: 1.14, DUOC_LIEU: 1.25, GO: 1.05 },
  2: { CA: 1.18, MUOI: 1.28, VAI: 1.06 },
  3: { LUA_GAO: 1.34, GIA_SUC: 1.16, DO_GOM: 1.05 },
  4: { LUA_GAO: 0.72, DUOC_LIEU: 0.82, DA: 1.12, SAT: 1.14, GO: 0.94 },
};

export const REGION_RESOURCE_STRENGTHS = {
  LUONG_CHAU: ['GIA_SUC', 'MUOI', 'DA'], TINH_CHAU: ['GIA_SUC', 'SAT', 'DA'], U_CHAU: ['GIA_SUC', 'GO', 'SAT'],
  KY_CHAU: ['LUA_GAO', 'VAI', 'GIA_SUC'], THANH_CHAU: ['CA', 'MUOI', 'LUA_GAO'], DUYEN_CHAU: ['LUA_GAO', 'VAI', 'DO_GOM'],
  TU_LE: ['VAI', 'DO_GOM', 'LUA_GAO'], DU_CHAU: ['LUA_GAO', 'VAI', 'DO_GOM'], TU_CHAU: ['CA', 'LUA_GAO', 'MUOI'],
  KINH_CHAU: ['LUA_GAO', 'CA', 'GO'], DUONG_CHAU: ['CA', 'MUOI', 'VAI'], ICH_CHAU: ['LUA_GAO', 'DUOC_LIEU', 'GO'],
  GIAO_CHAU: ['LUA_GAO', 'DUOC_LIEU', 'GO'], TAY_VUC: ['MUOI', 'DA', 'GIA_SUC'], KHUONG: ['GIA_SUC', 'DUOC_LIEU', 'DA'],
  HUNG_NO: ['GIA_SUC', 'MUOI', 'DA'], TIEN_TI: ['GIA_SUC', 'GO', 'SAT'], O_HOAN: ['GIA_SUC', 'GO', 'SAT'],
  CAO_CAU_LY: ['GO', 'DUOC_LIEU', 'SAT'], SON_VIET: ['GO', 'DUOC_LIEU', 'CA'], NAM_MAN: ['DUOC_LIEU', 'GO', 'GIA_SUC'],
  LAM_AP: ['CA', 'MUOI', 'DUOC_LIEU'],
};

const REGIONAL_HOUSEHOLD_OUTPUT = {
  LUA_GAO: 16, GO: 9, DA: 7, SAT: 4, CA: 7,
  VAI: 5, MUOI: 4, DUOC_LIEU: 4, GIA_SUC: 4, DO_GOM: 5,
};

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

export function environmentalResourceFactor(city, resource, season, climate = null) {
  const terrain = terrainMultipliers[city.loaiDiaHinh]?.[resource] || 1;
  const seasonal = seasonMultipliers[season]?.[resource] || 1;
  const regional = (REGION_RESOURCE_STRENGTHS[city.chau] || []).includes(resource) ? 1.18 : .97;
  const weather = clamp(Number(climate?.productionFactor || 1), .82, 1.1);
  // Cộng các lợi thế thay vì nhân chồng để không tạo khoảng cách quá lớn giữa vùng tốt và vùng xấu.
  return Math.round(clamp(1 + (terrain - 1) * .34 + (seasonal - 1) * .24 + (regional - 1) * .38 + (weather - 1) * .32, .82, 1.22) * 1000) / 1000;
}

export const INITIAL_RESOURCES = {
  LUA_GAO: 5200, GO: 3600, DA: 2600, SAT: 1200, CA: 1800,
  VAI: 600, MUOI: 450, DUOC_LIEU: 380, GIA_SUC: 420, DO_GOM: 520,
  NGOC_TRAI: 0, HAI_SAN_QUY: 0, DA_QUY: 0, NGOC_BICH: 0,
  TO_LUA_QUY: 0, TRAM_HUONG: 0, NGUA_THIEN_LY: 0, HUYEN_SAT: 0,
  BAC_THO: 0, SA_KHOANG_VANG: 0,
};

export function defaultBuildingsForTerrain(terrain) {
  const common = ['NONG_TRAI', 'TRAI_GO', 'CHO', 'KHO_LON', 'KHU_DAN_CU', 'NHA_DAN', 'QUAN_AN', 'DOANH_TRAI', 'PHU_THAI_THU'];
  if (terrain === 'NUI') return [...common, 'MO_DA', 'MO_SAT', 'THAO_DUOC_VIEN'];
  if (terrain === 'SONG') return [...common, 'BEN_CA', 'THUY_LOI', 'CANG_THI'];
  if (terrain === 'RUNG') return [...common, 'THAO_DUOC_VIEN', 'XUONG_REN', 'THAP_CANH'];
  if (terrain === 'BIEN') return [...common, 'BEN_CA', 'RUONG_MUOI', 'CANG_THI'];
  if (terrain === 'HO') return [...common, 'BEN_CA', 'THUY_LOI', 'THAO_DUOC_VIEN'];
  if (terrain === 'SA_MAC') return [...common, 'RUONG_MUOI', 'DICH_TRAM', 'CHUONG_NGUA'];
  if (terrain === 'DOI') return [...common, 'TRANG_TRAI', 'LO_GOM', 'THAP_CANH'];
  return [...common, 'TRANG_TRAI', 'PHUONG_DET', 'THUY_LOI'];
}

export function getSeasonAt(epoch, time) {
  const elapsedHours = Math.max(0, Math.floor((time.getTime() - epoch.getTime()) / 3_600_000));
  const hourInYear = elapsedHours % 24;
  return { year: Math.floor(elapsedHours / 24) + 1, season: Math.floor(hourInYear / 6) + 1, dayInYear: Math.floor(hourInYear / 6), hourInYear };
}

export function upgradeCost(type, currentLevel) {
  const rule = BUILDING_RULES[type];
  const completed = Math.max(0, Number(currentLevel || 0));
  const scale = completed <= 20 ? 1.48 ** Math.max(0, completed - 1) : 1.48 ** 19 * 1.16 ** (completed - 20);
  const silver = Math.round(rule.baseCost * scale);
  const resources = Object.fromEntries(Object.entries(rule.materials || { GO: .34, DA: .26 }).map(([resource, ratio]) => [resource, Math.max(resource === 'DA_QUY' ? 1 : 0, Math.round(silver * ratio))]));
  if (currentLevel < 3 && resources.SAT) resources.SAT = Math.round(resources.SAT * .45);
  return { silver, resources };
}

function deterministicChance(seed) {
  const digest = crypto.createHash('sha256').update(seed).digest();
  return digest.readUInt32BE(0) / 0xffffffff;
}

export function calculateHourlyEconomy(city, buildings, { season, year, slot, allowRare = true, climate = null }) {
  const levels = Object.fromEntries(buildings.map((item) => [item.loai, item.capDo]));
  const workforce = Math.min(2.6, Math.max(0.85, Math.sqrt(city.danSo / 12000)));
  const cityBonus = 1 + Math.min(0.8, (city.capDoThanh - 1) * 0.055);
  const morale = 0.8 + city.danY / 250;
  const security = city.trangThaiAnNinh === 'HOA_BINH' ? 1 : city.trangThaiAnNinh === 'CANH_BAO' ? 0.88 : 0.64;
  const warehouseBonus = 1 + (levels.KHO_LON || 0) * 0.025;
  const output = {};

  // Sản lượng hộ gia đình bảo đảm mọi vùng có nền kinh tế tối thiểu; địa lý chỉ quyết định sở trường.
  const householdScale = clamp(.72 + Math.sqrt(Math.max(100, city.danSo) / 12000) * .28, .78, 1.45) * morale * security;
  for (const [resource, base] of Object.entries(REGIONAL_HOUSEHOLD_OUTPUT)) {
    const environment = environmentalResourceFactor(city, resource, season, climate);
    output[resource] = Math.max(1, Math.floor(base * householdScale * (.55 + environment * .45)));
  }

  for (const building of buildings) {
    const rule = BUILDING_RULES[building.loai];
    if (!rule?.production) continue;
    const levelScale = 1 + (building.capDo - 1) * 0.31;
    for (const [resource, base] of Object.entries(rule.production)) {
      const environment = environmentalResourceFactor(city, resource, season, climate);
      const specialist = 1 + (rule.resourceBonus?.[resource] || 0) * building.capDo;
      const support = 1 + ((levels.THUY_LOI || 0) * (resource === 'LUA_GAO' ? 0.05 : 0));
      const specialization = specializationMultiplier(city, resource);
      const amount = Math.max(1, Math.floor(base * levelScale * workforce * cityBonus * morale * security * environment * warehouseBonus * specialist * support * specialization));
      output[resource] = (output[resource] || 0) + amount;
    }
  }

  const rare = {};
  if (allowRare) {
    const fishingLevel = (levels.BEN_CA || 0) + (levels.CANG_THI || 0);
    if (fishingLevel > 0) {
      const waterAdvantage = city.loaiDiaHinh === 'BIEN' ? 1.65 : city.loaiDiaHinh === 'HO' ? 1.48 : city.loaiDiaHinh === 'SONG' ? 1.35 : 0.72;
      const pearlChance = Math.min(0.045, (0.003 + fishingLevel * 0.0012) * waterAdvantage);
      const seafoodChance = Math.min(0.035, (0.0025 + fishingLevel * 0.001) * waterAdvantage);
      if (deterministicChance(`${city.id}:${slot.toISOString()}:pearl`) < pearlChance) rare.NGOC_TRAI = 1 + Math.floor(fishingLevel / 10);
      if (deterministicChance(`${city.id}:${slot.toISOString()}:seafood`) < seafoodChance) rare.HAI_SAN_QUY = 1 + Math.floor(fishingLevel / 12);
    }
    const rareRolls = [
      ['DA_QUY', (levels.MO_DA || 0), city.loaiDiaHinh === 'NUI' ? 1.45 : .7, .0011],
      ['NGOC_BICH', (levels.MO_DA || 0), city.loaiDiaHinh === 'NUI' ? 1.25 : .65, .00075],
      ['HUYEN_SAT', (levels.MO_SAT || 0), city.loaiDiaHinh === 'NUI' ? 1.3 : .72, .0009],
      ['TO_LUA_QUY', (levels.PHUONG_DET || 0), city.loaiDiaHinh === 'DONG_BANG' ? 1.2 : .82, .00085],
      ['TRAM_HUONG', (levels.THAO_DUOC_VIEN || 0) + (levels.TRAI_GO || 0), city.loaiDiaHinh === 'RUNG' ? 1.65 : city.loaiDiaHinh === 'NUI' ? 1.2 : .76, .00045],
      ['NGUA_THIEN_LY', (levels.TRANG_TRAI || 0) + (levels.CHUONG_NGUA || 0), city.loaiDiaHinh === 'SA_MAC' ? 1.5 : ['DONG_BANG', 'DOI'].includes(city.loaiDiaHinh) ? 1.25 : .8, .0004],
    ];
    for (const [resource, level, terrainFactor, baseChance] of rareRolls) {
      if (level > 0 && deterministicChance(`${city.id}:${slot.toISOString()}:${resource}`) < Math.min(.025, baseChance * level * terrainFactor)) rare[resource] = 1;
    }
  }

  Object.assign(output, rare);
  const productionValue = Object.entries(output).reduce((sum, [type, amount]) => {
    const value = RARE_RESOURCES.includes(type) ? 180 : SUB_RESOURCES.includes(type) ? 4 : 2;
    return sum + amount * value;
  }, 0);
  const marketBonus = 1 + (levels.CHO || 0) * 0.05 + (levels.CANG_THI || 0) * 0.035 + (levels.PHU_THAI_THU || 0) * 0.025 + (levels.QUAN_AN || 0) * .032 + (levels.TUU_QUAN || 0) * .04 + (levels.DICH_TRAM || 0) * .022;
  const income = Math.max(10, Math.floor(productionValue * 0.055 * marketBonus));
  const inventory = Object.fromEntries((city.taiNguyen || []).map((row) => [row.loai, row.soLuong]));
  const currency = currencyWorkshopForecast(city, buildings, inventory, output);
  const housing = 1 + (levels.KHU_DAN_CU || 0) * 0.08 + (levels.NHA_DAN || 0) * .055 + (levels.Y_QUAN || 0) * .03;
  const foodRatio = Math.min(1.2, (output.LUA_GAO || 0) / Math.max(1, city.danSo / 130));
  const prosperity = .72 + Math.min(100, city.doPhonVinh ?? 55) / 240;
  const populationGrowth = city.trangThaiAnNinh === 'CHIEN_TRANH' ? 0 : Math.max(0, Math.floor((city.danSo / 9500) * housing * foodRatio * prosperity * (season === 4 ? 0.72 : 1)));
  const xpBonus = 1 + (levels.HOC_PHU || 0) * 0.05 + (levels.PHU_THAI_THU || 0) * 0.025;
  const xp = Math.max(1, Math.floor((Object.values(output).reduce((a, b) => a + b, 0) / 100) * xpBonus));
  return { output, rare, income, currency, populationGrowth, xp, season, year };
}

export function cityLevelFromProgress(totalBuildingLevels, xp) {
  return Math.min(30, Math.max(1, 1 + Math.floor(totalBuildingLevels / 8) + Math.floor(Math.sqrt(Math.max(0, xp)) / 28)));
}

export function cityDevelopment(city, buildings = [], armies = [], resources = []) {
  const buildingLevels = buildings.reduce((sum, item) => sum + Math.max(0, Number(item.capDo) || 0), 0);
  const armyPower = armies.reduce((sum, item) => sum + Math.max(0, Number(item.soLuong) || 0) * (1 + Math.max(0, Number(item.capDo) || 1) * .08 + Math.max(0, Number(item.tinhNhue) || 0) * .006), 0);
  const resourceStock = resources.reduce((sum, item) => sum + Math.max(0, Number(item.soLuong) || 0), 0);
  const treasuryValue = Math.max(0, Number(city.nganKho) || 0) + Math.max(0, Number(city.vang) || 0) * 120;
  const parts = {
    buildings: buildingLevels * 2.5,
    army: Math.sqrt(armyPower) * .75,
    resources: Math.log2(resourceStock + 1) * 2,
    population: Math.log2(Math.max(0, Number(city.danSo) || 0) + 1) * 2,
    treasury: Math.log2(treasuryValue + 1) * 2,
    prosperity: Math.max(0, Number(city.doPhonVinh) || 0) * .3,
    defense: Math.max(0, Number(city.phongThu) || 0) * .125,
    experience: Math.sqrt(Math.max(0, Number(city.kinhNghiemThanh) || 0)) / 5,
  };
  const score = Object.values(parts).reduce((sum, value) => sum + value, 0);
  const calculated = Math.min(30, Math.max(1, 1 + Math.floor(score / 55)));
  const governedLevel = Math.max(1, Number(city.capDoThanh) || 1);
  const level = city.slug === 'tuong-duong' ? Math.max(12, governedLevel, calculated) : Math.max(governedLevel, calculated);
  return { level, score: Math.round(score), parts: Object.fromEntries(Object.entries(parts).map(([key, value]) => [key, Math.round(value)])), imperialCapital: city.slug === 'tuong-duong' };
}
