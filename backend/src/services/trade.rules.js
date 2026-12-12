import { terrainSpecializationFit } from './geography.rules.js';

export const RESOURCE_PRICES = {
  LUA_GAO: 2, GO: 3, DA: 3, SAT: 8, CA: 3, VAI: 7, MUOI: 8, DUOC_LIEU: 12,
  GIA_SUC: 18, DO_GOM: 6, NGOC_TRAI: 240, HAI_SAN_QUY: 180, DA_QUY: 320,
  NGOC_BICH: 360, TO_LUA_QUY: 280, TRAM_HUONG: 300, NGUA_THIEN_LY: 520, HUYEN_SAT: 480,
  BAC_THO: 38, SA_KHOANG_VANG: 210,
};

export const SPECIALIZATION_RULES = {
  CANH_TAC: { name: 'Canh tác', resources: ['LUA_GAO', 'GIA_SUC', 'DUOC_LIEU'], buildings: ['NONG_TRAI', 'THUY_LOI', 'TRANG_TRAI'], color: '#82c96d' },
  KHAI_KHOANG: { name: 'Khai khoáng', resources: ['DA', 'SAT', 'BAC_THO', 'SA_KHOANG_VANG'], buildings: ['MO_DA', 'MO_SAT', 'MO_BAC', 'MO_VANG', 'XUONG_DUC_BAC', 'LO_LUYEN_VANG', 'XUONG_REN'], color: '#9aa7bd' },
  THU_CONG: { name: 'Thủ công', resources: ['VAI', 'DO_GOM', 'GO'], buildings: ['PHUONG_DET', 'LO_GOM', 'TRAI_GO'], color: '#d891bd' },
  QUAN_SU: { name: 'Quân sự', resources: [], buildings: ['DOANH_TRAI', 'KHO_VU_KHI', 'XUONG_CONG_THANH'], color: '#dc7868' },
  THUONG_MAI: { name: 'Thương mại', resources: [], buildings: ['CHO', 'DICH_TRAM', 'KHO_LON'], color: '#e0b656' },
  HOC_THUAT: { name: 'Học thuật', resources: [], buildings: ['HOC_PHU', 'Y_QUAN'], color: '#8ca9dd' },
  HANG_HAI: { name: 'Hàng hải', resources: ['CA', 'MUOI'], buildings: ['BEN_CA', 'CANG_THI'], color: '#55bad0' },
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function bundleValue(bundle = {}) {
  return Object.entries(bundle).reduce((sum, [type, amount]) => sum + (RESOURCE_PRICES[type] || 1) * Math.max(0, Number(amount) || 0), 0);
}

export function assessTrade({ offered = {}, requested = {}, moneyOffered = 0, moneyRequested = 0 }) {
  const offeredValue = bundleValue(offered) + Math.max(0, moneyOffered);
  const requestedValue = bundleValue(requested) + Math.max(0, moneyRequested);
  const systemRatio = requestedValue ? offeredValue / requestedValue : offeredValue ? 9.99 : 1;
  const fairness = clamp(100 - Math.abs(1 - systemRatio) * 70, 0, 100);
  return { offeredValue, requestedValue, systemRatio: Math.round(systemRatio * 100) / 100, fairness: Math.round(fairness) };
}

export function calculateCaravan(origin, target, cargo, escort = 0) {
  const distance = Math.hypot(Number(target.toaDoX) - Number(origin.toaDoX), Number(target.toaDoY) - Number(origin.toaDoY)) * 18;
  const cargoValue = bundleValue(cargo);
  const weight = Object.values(cargo).reduce((sum, amount) => sum + Math.max(0, Number(amount) || 0), 0);
  const wilderness = ({ NUI: .13, RUNG: .15, SA_MAC: .17, DOI: .1, SONG: .06, HO: .06, BIEN: .08 }[target.loaiDiaHinh] ?? .08);
  const insecurity = target.trangThaiAnNinh === 'CHIEN_TRANH' ? .22 : target.trangThaiAnNinh === 'CANH_BAO' ? .1 : 0;
  const recommendedEscort = clamp(Math.ceil(cargoValue / 550 + distance / 28), 20, 1500);
  const protection = clamp(escort / Math.max(1, recommendedEscort), 0, 1.4);
  const risk = clamp(.035 + distance / 5000 + wilderness + insecurity - protection * .18, .02, .72);
  const speed = clamp(8.2 - Math.min(3.4, weight / 3500) + protection * .45, 3.5, 9.5);
  const hours = Math.max(.3, distance / speed / 18);
  const cost = Math.ceil(distance * .55 + weight * .035 + escort * .8);
  const route = ({ NUI: 'Sơn đạo qua trạm gác', RUNG: 'Lâm đạo có hộ vệ dẫn đường', SA_MAC: 'Trạm dịch xuyên hoang mạc', DOI: 'Đường đồi qua đồn lũy', SONG: 'Thủy lộ và quan đạo ven sông', HO: 'Thủy lộ qua hồ đầm', BIEN: 'Hải lộ ven bờ và thương cảng' }[target.loaiDiaHinh] || 'Quan đạo thương vận ngắn nhất');
  return { distance: Math.round(distance * 10) / 10, cargoValue, recommendedEscort, risk: Math.round(risk * 1000) / 10, speed: Math.round(speed * 10) / 10, hours: Math.round(hours * 10) / 10, cost, route };
}

export function specializationMultiplier(city, resource) {
  const rule = SPECIALIZATION_RULES[city.chuyenMon] || SPECIALIZATION_RULES.CANH_TAC;
  if (!rule.resources.includes(resource)) return 1;
  const mastery = 1 + Math.min(.7, Math.max(1, city.capChuyenMon || 1) * .07);
  return mastery * terrainSpecializationFit(city.loaiDiaHinh, city.chuyenMon).multiplier;
}
