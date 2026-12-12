export const MILITARY_EQUIPMENT = {
  KHIEN_GO: { name: 'Khiên gỗ', group: 'BO_BINH', cost: { GO: 3, VAI: 1 }, building: 'KHO_VU_KHI' },
  GIAO_SAT: { name: 'Giáo sắt', group: 'BO_BINH', cost: { GO: 2, SAT: 2 }, building: 'XUONG_REN' },
  TRUONG_THUONG: { name: 'Trường thương', group: 'THUONG_BINH', cost: { GO: 3, SAT: 3 }, building: 'XUONG_REN' },
  KHIEN_MAY: { name: 'Khiên mây', group: 'THUONG_BINH', cost: { GO: 2, VAI: 1 }, building: 'KHO_VU_KHI' },
  CUNG_GO: { name: 'Cung gỗ', group: 'CUNG_THU', cost: { GO: 3, VAI: 1 }, building: 'KHO_VU_KHI' },
  TEN_SAT: { name: 'Bó tên sắt', group: 'CUNG_THU', cost: { GO: 2, SAT: 1 }, building: 'XUONG_REN' },
  NO_NANG: { name: 'Nỏ nặng', group: 'NO_BINH', cost: { GO: 4, SAT: 2 }, building: 'XUONG_REN' },
  TEN_NO: { name: 'Bó tên nỏ', group: 'NO_BINH', cost: { GO: 2, SAT: 2 }, building: 'XUONG_REN' },
  CHIEN_MA: { name: 'Chiến mã', group: 'KY_BINH', cost: { GIA_SUC: 3, LUA_GAO: 2 }, building: 'CHUONG_NGUA' },
  DAO_KY: { name: 'Kỵ đao', group: 'KY_BINH', cost: { SAT: 3, GO: 1 }, building: 'XUONG_REN' },
  CUNG_KY: { name: 'Kỵ cung', group: 'KY_XA', cost: { GO: 4, VAI: 1 }, building: 'KHO_VU_KHI' },
  THUYEN_CHIEN: { name: 'Thuyền chiến', group: 'THUY_BINH', cost: { GO: 14, VAI: 3 }, building: 'XUONG_CONG_THANH' },
  MAY_BAN_DA: { name: 'Máy bắn đá', group: 'CONG_THANH', cost: { GO: 18, SAT: 5, DA: 8 }, building: 'XUONG_CONG_THANH' },
  THANG_MAY: { name: 'Thang mây', group: 'CONG_THANH', cost: { GO: 10, VAI: 2 }, building: 'XUONG_CONG_THANH' },
  GIAP_SAT: { name: 'Thiết giáp', group: 'HO_VE', cost: { SAT: 6, VAI: 2 }, building: 'XUONG_REN' },
  TRUONG_DAO: { name: 'Trường đao', group: 'HO_VE', cost: { SAT: 5, GO: 1 }, building: 'XUONG_REN' },
  HUYEN_SAT_THANH_BINH: { name: 'Huyền thiết thần binh', group: 'BAO_VAT', cost: { HUYEN_SAT: 1, SAT: 20 }, building: 'XUONG_REN', rare: true, effect: { attack: 18, morale: 8 } },
  THIEN_LY_CHIEN_MA: { name: 'Thiên lý chiến mã', group: 'BAO_VAT', cost: { NGUA_THIEN_LY: 1, LUA_GAO: 10 }, building: 'CHUONG_NGUA', rare: true, effect: { speed: 22, escape: 12 } },
  TO_LUA_BAO_GIAP: { name: 'Tơ lụa bảo giáp', group: 'BAO_VAT', cost: { TO_LUA_QUY: 1, VAI: 15 }, building: 'PHUONG_DET', rare: true, effect: { defense: 14, diseaseResist: 10 } },
};

export const UNIT_LOADOUTS = {
  BO_BINH: ['KHIEN_GO', 'GIAO_SAT'], THUONG_BINH: ['TRUONG_THUONG', 'KHIEN_MAY'], CUNG_THU: ['CUNG_GO', 'TEN_SAT'],
  NO_BINH: ['NO_NANG', 'TEN_NO'], KY_BINH: ['CHIEN_MA', 'DAO_KY'], KY_XA: ['CHIEN_MA', 'CUNG_KY'],
  THUY_BINH: ['THUYEN_CHIEN', 'CUNG_GO'], CONG_THANH: ['MAY_BAN_DA', 'THANG_MAY'], HO_VE: ['GIAP_SAT', 'TRUONG_DAO'],
};

export function equipmentCoverage(unitType, troops, inventory = {}) {
  const required = UNIT_LOADOUTS[unitType] || [];
  const equipped = required.length ? Math.min(...required.map((code) => Number(inventory[code] || 0))) : Number(troops || 0);
  const usable = Math.min(Number(troops || 0), equipped);
  return { required, troops: Number(troops || 0), usable, missing: Math.max(0, Number(troops || 0) - usable), coverage: Math.round(usable * 100 / Math.max(1, Number(troops || 0))), fallback: ['KY_BINH', 'KY_XA'].includes(unitType) ? 'Có thể hạ mã, cấp khiên và giáo để chuyển tạm thành bộ binh.' : null };
}
