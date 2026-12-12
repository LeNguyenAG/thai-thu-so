import { armyRowKey } from './armyStack.rules.js';

export const CORPS_POSITIONS = {
  TIEN_QUAN: 'Tiền quân', TRUNG_QUAN: 'Trung quân', HAU_QUAN: 'Hậu quân', TA_QUAN: 'Tả quân', HUU_QUAN: 'Hữu quân', VAN_LUONG: 'Đội vận lương',
};

export const DEFAULT_AUTONOMY_RULES = {
  rutKhiDichManhHonPhanTram: 35,
  rutKhiLuongConPhanTram: 12,
  tuCuuVienDongMinh: true,
  duocDanhMucTieuCoHoi: false,
  khongRoiTuyenDaDuyet: true,
  uuTienBaoToanChuTuong: true,
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));

export function corpsArmyObject(corps) {
  return Object.fromEntries((corps?.bienChe || []).map((row) => [armyRowKey(row.daoQuan), Number(row.soLuong || 0)]).filter(([, amount]) => amount > 0));
}

export function commanderCapacity(commander, deputy, adviser, coordination = 35) {
  const leadership = Number(commander?.thongLinh || 0);
  const deputySupport = Number(deputy?.thongLinh || 0) * 12;
  const adviserSupport = Number(adviser?.nangLuc || 0) * 7;
  return Math.max(500, Math.floor(700 + leadership * 52 + Number(commander?.capDo || 1) * 220 + deputySupport + adviserSupport + clamp(coordination, 0, 100) * 8));
}

export function calculateMustering({ army = {}, commander, deputy, adviser, buildings = [], city, urgency = 'BINH_THUONG' }) {
  const total = Object.values(army).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
  const stacks = Object.values(army).filter((value) => Number(value) > 0).length;
  const barracks = buildings.find((row) => row.loai === 'DOANH_TRAI')?.capDo || 0;
  const relay = buildings.find((row) => row.loai === 'DICH_TRAM')?.capDo || 0;
  const leadership = Number(commander?.thongLinh || 40);
  const staff = Number(deputy?.thongLinh || 0) * .002 + Number(adviser?.nangLuc || 0) * .0015;
  const disorder = Math.max(0, 70 - Number(city?.triAn || 70)) / 100;
  const rawHours = .35 + total / 1200 * .42 + stacks * .14 + disorder * 2.2;
  const organization = clamp(1 - barracks * .045 - relay * .02 - leadership * .0025 - staff, .38, 1.25);
  const urgent = urgency === 'KHAN_CAP';
  const hours = clamp(rawHours * organization * (urgent ? .48 : 1), .2, 18);
  return {
    total, stacks, hours: Math.round(hours * 10) / 10,
    readyAt: new Date(Date.now() + hours * 3_600_000),
    moralePenalty: urgent ? Math.min(12, 3 + Math.ceil(total / 1500)) : 0,
    equipmentPenalty: urgent ? Math.min(10, 2 + stacks) : 0,
    missingRate: urgent ? Math.min(.12, .025 + stacks * .008) : 0,
    explanation: urgent ? 'Xuất quân khẩn rút ngắn thời gian nhưng có quân đến muộn, giảm sĩ khí và trang bị.' : 'Tập hợp quân, điểm danh, cấp khí giới và ghép đội vận lương trước khi rời thành.',
  };
}

export function corpsReadiness(corps) {
  const army = corpsArmyObject(corps);
  const total = Object.values(army).reduce((sum, value) => sum + value, 0);
  const capacity = commanderCapacity(corps?.chuTuong, corps?.phoTuong, corps?.quanSu, corps?.phoiHop);
  const issues = [];
  if (!corps?.chuTuong?.dangSong) issues.push('Chưa có chủ tướng tại ngũ');
  if (!total) issues.push('Chưa có quân trong biên chế');
  const depleted = (corps?.bienChe || []).find((row) => row.daoQuan && Number(row.soLuong || 0) > Number(row.daoQuan.soLuong || 0));
  if (depleted) issues.push(`Biên chế ${depleted.daoQuan.binhChung} cấp ${depleted.daoQuan.capDo} vượt quân số còn lại`);
  if (total > capacity) issues.push(`Vượt giới hạn chỉ huy ${capacity.toLocaleString('vi-VN')} quân`);
  return { army, total, capacity, ready: !issues.length, issues, commandEfficiency: Math.round(Math.min(1, capacity / Math.max(1, total)) * 100) };
}
