import crypto from 'node:crypto';
import { aggregateArmyByType, parseArmyStackKey } from './armyStack.rules.js';
import { commanderReliability } from './militaryPersonnel.rules.js';
import { volunteerPool } from './population.rules.js';
import {
  evaluateFormation,
  evaluateFormationCommand,
  FORMATION_FACTORS,
  FORMATION_SCHOOLS,
  formationMatchupDetail,
  resolveFormationRule,
  suggestFormations,
} from './formation.rules.js';

export {
  evaluateFormation,
  evaluateFormationCommand,
  FORMATION_FACTORS,
  FORMATION_SCHOOLS,
  formationMatchupDetail,
  resolveFormationRule,
  suggestFormations,
};

export const UNIT_RULES = {
  BO_BINH: { name: 'Bộ binh', role: 'Giữ trận tuyến', base: 1, speed: 1, counters: ['CONG_THANH'], weakTo: ['KY_BINH'], cost: { LUA_GAO: 2, VAI: 1 }, gold: 3, upkeep: { LUA_GAO: .055, MUOI: .006 }, building: 'DOANH_TRAI' },
  THUONG_BINH: { name: 'Thương binh', role: 'Chống kỵ binh', base: 1.08, speed: .92, counters: ['KY_BINH', 'KY_XA'], weakTo: ['CUNG_THU', 'NO_BINH'], cost: { LUA_GAO: 2, GO: 1, SAT: 1 }, gold: 5, upkeep: { LUA_GAO: .06, MUOI: .007 }, building: 'DOANH_TRAI' },
  CUNG_THU: { name: 'Cung thủ', role: 'Áp chế tầm xa', base: .98, speed: .96, counters: ['THUONG_BINH', 'BO_BINH'], weakTo: ['KY_BINH', 'HO_VE'], cost: { LUA_GAO: 2, GO: 2, VAI: 1 }, gold: 5, upkeep: { LUA_GAO: .058, MUOI: .006 }, building: 'DOANH_TRAI' },
  NO_BINH: { name: 'Nỏ binh', role: 'Phá giáp, thủ thành', base: 1.16, speed: .82, counters: ['HO_VE', 'THUONG_BINH'], weakTo: ['KY_BINH'], cost: { LUA_GAO: 2, GO: 2, SAT: 1 }, gold: 7, upkeep: { LUA_GAO: .062, MUOI: .007 }, building: 'KHO_VU_KHI' },
  KY_BINH: { name: 'Kỵ binh', role: 'Đột kích và hành quân nhanh', base: 1.34, speed: 1.72, counters: ['CUNG_THU', 'NO_BINH', 'BO_BINH'], weakTo: ['THUONG_BINH'], cost: { LUA_GAO: 4, SAT: 2, GIA_SUC: 1 }, gold: 12, upkeep: { LUA_GAO: .13, MUOI: .009, GIA_SUC: .012 }, building: 'CHUONG_NGUA' },
  KY_XA: { name: 'Kỵ xạ', role: 'Quấy rối cơ động', base: 1.42, speed: 1.8, counters: ['BO_BINH', 'CUNG_THU'], weakTo: ['THUONG_BINH', 'NO_BINH'], cost: { LUA_GAO: 4, GO: 1, SAT: 2, GIA_SUC: 1 }, gold: 15, upkeep: { LUA_GAO: .14, MUOI: .01, GIA_SUC: .013 }, building: 'CHUONG_NGUA' },
  THUY_BINH: { name: 'Thủy binh', role: 'Sông nước và vận tải', base: 1.22, speed: 1.22, counters: ['BO_BINH', 'CONG_THANH'], weakTo: ['NO_BINH'], cost: { LUA_GAO: 3, GO: 3, VAI: 1 }, gold: 9, upkeep: { LUA_GAO: .075, MUOI: .009 }, building: 'CANG_THI' },
  CONG_THANH: { name: 'Công thành binh', role: 'Phá tường và khí giới', base: .72, speed: .55, counters: ['HO_VE'], weakTo: ['BO_BINH', 'KY_BINH'], cost: { LUA_GAO: 3, GO: 4, DA: 1, SAT: 2 }, gold: 14, upkeep: { LUA_GAO: .09, MUOI: .009 }, building: 'XUONG_CONG_THANH' },
  HO_VE: { name: 'Hộ vệ', role: 'Tinh binh bảo vệ chủ tướng', base: 1.58, speed: 1.02, counters: ['BO_BINH', 'CUNG_THU'], weakTo: ['NO_BINH', 'CONG_THANH'], cost: { LUA_GAO: 5, SAT: 3, VAI: 2 }, rareCost: { HUYEN_SAT: .01, TO_LUA_QUY: .006 }, gold: 20, upkeep: { LUA_GAO: .12, MUOI: .012 }, building: 'LAU_DAI' },
};

export const CAPTURE_RULES = {
  victory: 'Phe công phải thắng trận.',
  breach: 'Ít nhất một điều kiện: tường về 0, kho lương quân thủ cạn, hoặc thành chủ động mở cổng đầu hàng.',
  flag: 'Chỉ sau khi thắng và phá được điều kiện cố thủ, cờ vùng kiểm soát của phe công mới được cắm.',
  noCapture: 'Nếu phe công thắng ngoài thành nhưng tường và lương thủ vẫn còn, quân thủ rút vào thành và chủ quyền chưa đổi.',
  recovery: 'Sau trận, AI lập tức kiểm quân thủ, sửa tường, bổ sung bẫy và cầu viện nếu lực lượng xuống dưới ngưỡng an toàn.',
};

export function manpowerSummary(city, armyRows = [], buildings = []) {
  const totalArmy = armyRows.reduce((sum, row) => sum + Math.max(0, Number(row.soLuong || 0)), 0);
  const housing = buildings.reduce((sum, row) => sum + (['NHA_DAN', 'KHU_DAN_CU'].includes(row.loai) ? Number(row.capDo || 0) : 0), 0);
  const barracks = buildings.find((row) => row.loai === 'DOANH_TRAI')?.capDo || 0;
  const population = Math.max(0, Number(city.danSo || 0));
  const fallbackRate = Math.min(.24, .18 + Math.min(.04, housing * .002));
  const fallbackLimit = Math.floor(population * fallbackRate);
  const volunteers = city.danCu ? volunteerPool(city.danCu, totalArmy) : { willing: fallbackLimit, available: Math.max(0, fallbackLimit - totalArmy), pay: 8, payFactor: 1 };
  const mobilizationLimit = volunteers.willing; const mobilizationRate = population ? mobilizationLimit / population : 0; const available = volunteers.available;
  const trainingPerCycle = Math.max(0, Number(barracks) * 18 + Math.floor(population / 12000) * 4);
  return { population, totalArmy, mobilizationRate, mobilizationLimit, available, civilianProtected: Math.max(0, population - mobilizationLimit), trainingPerCycle, grossEligible: Number(city.danCu?.dinhTrang || fallbackLimit), enlistmentPay: volunteers.pay, payFactor: volunteers.payFactor, source: city.danCu ? 'HO_TICH_THUC' : 'UOC_TINH_DAN_SO' };
}

export function unitTierRequirements(type, tier = 1) {
  const level = clamp(Number(tier || 1), 1, 10);
  const rule = UNIT_RULES[type];
  return { building: rule.building, buildingLevel: Math.max(1, Math.ceil(level / 2)), cityLevel: Math.max(1, level * 2 - 1) };
}

export function unitTierBenefits(type, tier = 1) {
  const level = clamp(Number(tier || 1), 1, 10);
  const rule = UNIT_RULES[type];
  return {
    combat: Math.round((1 + (level - 1) * .095) * 100),
    upkeep: Math.round((1 + (level - 1) * .12) * 100),
    trainingCost: Math.round((1 + (level - 1) * .28) * 100),
    role: rule.role,
    explanation: `Cấp ${level}: chiến lực x${(1 + (level - 1) * .095).toFixed(2)}, quân nhu x${(1 + (level - 1) * .12).toFixed(2)}, tuyển luyện x${(1 + (level - 1) * .28).toFixed(2)}.`,
  };
}

export const TERRAIN_FACTORS = {
  DONG_BANG: { KY_BINH: 1.18, KY_XA: 1.16, THUONG_BINH: 1.04, THUY_BINH: .72 },
  NUI: { BO_BINH: 1.08, CUNG_THU: 1.13, NO_BINH: 1.08, KY_BINH: .73, KY_XA: .7, CONG_THANH: .82, THUY_BINH: .65 },
  SONG: { THUY_BINH: 1.34, CUNG_THU: 1.08, NO_BINH: 1.06, KY_BINH: .8, CONG_THANH: .86 },
  RUNG: { BO_BINH: 1.1, CUNG_THU: 1.06, THUONG_BINH: 1.05, KY_BINH: .75, KY_XA: .78, CONG_THANH: .75, THUY_BINH: .74 },
  BIEN: { THUY_BINH: 1.38, NO_BINH: 1.08, CUNG_THU: 1.04, KY_BINH: .65, KY_XA: .68, CONG_THANH: .8 },
  HO: { THUY_BINH: 1.32, NO_BINH: 1.08, CUNG_THU: 1.06, KY_BINH: .74, CONG_THANH: .82 },
  SA_MAC: { KY_XA: 1.14, KY_BINH: 1.08, BO_BINH: .88, HO_VE: .9, CONG_THANH: .84, THUY_BINH: .55 },
  DOI: { CUNG_THU: 1.12, NO_BINH: 1.1, BO_BINH: 1.04, KY_BINH: .9, KY_XA: .94, THUY_BINH: .72 },
};

export const TERRAIN_SUPPLY_FACTORS = {
  DONG_BANG: 1,
  NUI: 1.12,
  SONG: 1.02,
  RUNG: 1.06,
  BIEN: 1.08,
  HO: 1.02,
  SA_MAC: 1.3,
  DOI: 1.04,
};

export const ROUND_SECONDS = 300;
export const BATTLE_TACTICS = {
  THAM_DO: { name: 'Thăm dò', attack: .92, defense: 1.06, casualty: .72, wall: .55 },
  DOT_KICH: { name: 'Đột kích', attack: 1.14, defense: .88, casualty: 1.2, wall: .8 },
  PHA_THANH: { name: 'Tập trung phá thành', attack: 1.05, defense: .84, casualty: 1.08, wall: 1.55 },
  GIU_TRAN: { name: 'Giữ trận', attack: .94, defense: 1.12, casualty: .76, wall: .45 },
  CAT_LUONG: { name: 'Cắt đường lương', attack: 1.02, defense: .96, casualty: .82, wall: .35 },
  RUT_QUAN: { name: 'Thu quân có trật tự', attack: .72, defense: 1.08, casualty: .46, wall: .1 },
};

export const SIEGE_DEFENSES = {
  HAO_SAU: { name: 'Hào sâu', defense: 1.08, counters: ['KY_BINH', 'CONG_THANH'] },
  CHONG_NHON: { name: 'Chông nhọn', defense: 1.06, counters: ['KY_BINH', 'BO_BINH'] },
  DA_LAN: { name: 'Đá lăn', defense: 1.07, counters: ['BO_BINH', 'CONG_THANH'] },
  VU_DAU: { name: 'Vạc dầu', defense: 1.08, counters: ['BO_BINH', 'THUONG_BINH'] },
  THAP_NO: { name: 'Tháp nỏ', defense: 1.09, counters: ['HO_VE', 'CONG_THANH'] },
};

export const DEFENSE_SUPPLY_RULES = {
  DA_LAN: { name: 'Đá lăn', effect: 'ROLLING_STONE', defense: 1.08, casualty: .012, cost: { DA: 22, GO: 2 } },
  VAC_DAU: { name: 'Vạc dầu', effect: 'BOILING_OIL', defense: 1.1, casualty: .014, cost: { SAT: 8, LUA_GAO: 10, GO: 4 } },
  CHONG_NHON: { name: 'Chông nhọn', effect: 'SPIKES', defense: 1.06, casualty: .009, cost: { GO: 12, SAT: 4 } },
  TEN_NO: { name: 'Thùng tên nỏ', effect: 'BOLT_VOLLEY', defense: 1.07, casualty: .01, cost: { GO: 7, SAT: 3 } },
  HOA_DAU: { name: 'Hỏa dầu', effect: 'FIRE_POT', defense: 1.09, casualty: .012, cost: { LUA_GAO: 12, VAI: 5, DO_GOM: 3 } },
};

export const BATTLE_ACTIONS = {
  TIEP_TUC: 'Tiếp tục giao chiến', DONG_TRAI: 'Đóng trại ngoài thành', RUT_LUI: 'Rút lui',
  TRUY_KICH: 'Truy kích quân rút', TAP_KICH_TRAI: 'Tập kích doanh trại', DAU_HANG: 'Mở thành đầu hàng',
};

export const WEATHER_FACTORS = {
  QUANG_DANG: { ranged: 1, cavalry: 1, supply: 1 },
  MUA_LON: { ranged: .76, cavalry: .84, supply: .86 },
  SUONG_MU: { ranged: .86, cavalry: .91, supply: .93 },
  GIO_MANH: { ranged: .72, cavalry: .94, supply: .94 },
  BAO_TUYET: { ranged: .82, cavalry: .68, supply: .7 },
  NANG_GAT: { ranged: 1.02, cavalry: .95, supply: .82 },
};

export const RESOURCE_USES = {
  LUA_GAO: 'Khẩu phần dân–quân, tuyển mộ và duy trì chiến dịch.',
  GO: 'Nhà ở, kho, cung nỏ, thuyền và khí giới công thành.',
  DA: 'Tường, đường, tháp canh, lâu đài và nền công trình.',
  SAT: 'Nông cụ, giáp, binh khí và máy công thành.',
  CA: 'Thực phẩm bổ sung, giảm áp lực kho lương.',
  VAI: 'Quần áo, lều, dây cung, cờ hiệu và quân phục phe.',
  MUOI: 'Bảo quản lương, khẩu phần hành quân dài ngày.',
  DUOC_LIEU: 'Y quán, cứu thương và giảm tổn thất sau trận.',
  GIA_SUC: 'Sức kéo, vận tải, quân nhu và kỵ binh.',
  DO_GOM: 'Dụng cụ dân sinh, chứa nước, quán ăn và thương mại.',
  NGOC_TRAI: 'Ngoại giao, lễ vật triều đình và tăng uy tín.',
  HAI_SAN_QUY: 'Yến tiệc khao quân, phục hồi sĩ khí và phồn vinh.',
  DA_QUY: 'Trang hoàng lâu đài, công trình cấp cao và quốc lễ.',
  NGOC_BICH: 'Tín vật liên minh, chiêu hiền và giữ lòng trung thành.',
  TO_LUA_QUY: 'Quân phục tinh binh, cờ phe và quà ngoại giao.',
  TRAM_HUONG: 'Tế lễ, y dược cao cấp và tăng dân ý.',
  NGUA_THIEN_LY: 'Nâng cấp kỵ binh tinh nhuệ và rút ngắn hành quân.',
  HUYEN_SAT: 'Rèn vũ khí tinh nhuệ, hộ vệ và khí giới phá thành.',
};

function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
function totalUnits(army = {}) { return Object.values(army).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0); }

export function rankFormations(army = {}, { opponentFormation = null, terrain = 'DONG_BANG', weather = 'QUANG_DANG', side = 'attacker', commander = null } = {}) {
  const oppRule = opponentFormation ? resolveFormationRule(opponentFormation) : null;
  return Object.entries(FORMATION_FACTORS).map(([code, rule]) => {
    const evaluation = evaluateFormation(code, army, {}, commander);
    const base = side === 'defender' ? rule.defense : rule.attack;
    const context = Number(rule.terrain?.[terrain] || 1) * Number(rule.weather?.[weather] || 1);
    const command = evaluation.command || { factor: 1, thienBien: false };
    const matchupInfo = oppRule ? formationMatchupDetail(rule, oppRule, { ownThienBien: command.thienBien }) : { factor: 1, label: '' };
    const supplyDiscipline = 1 / Math.max(.92, Number(rule.supply || 1));
    const score = evaluation.eligible ? base * context * matchupInfo.factor * command.factor * supplyDiscipline : evaluation.readiness / 100 * .45;
    const reason = command.disorder
      ? 'nguy cơ trận loạn do thiếu Trí lực'
      : matchupInfo.factor > 1.05
        ? `khắc ${FORMATION_FACTORS[opponentFormation]?.name || opponentFormation}`
        : context > 1.04
          ? `hợp ${terrain.toLowerCase().replaceAll('_', ' ')}`
          : side === 'defender' ? 'giữ tuyến phù hợp' : 'sức công và quân nhu cân bằng';
    return { ...evaluation, matchup: matchupInfo, score: Math.round(score * 1000) / 1000, reason };
  }).sort((a, b) => b.score - a.score || b.readiness - a.readiness);
}

export function recommendFormation(army = {}, context = {}) {
  return rankFormations(army, context).find((item) => item.eligible)?.code || (context.side === 'defender' ? 'CO_THU' : 'CAN_THAN');
}

export function campaignSupplyPlan(army = {}, realHours = 24) {
  const hours = clamp(Number(realHours) || 0, 1, 24 * 30);
  let grainPerHour = 0; let saltPerHour = 0; let baggage = 0;
  for (const [type, amountValue] of Object.entries(army)) {
    const { binhChung } = parseArmyStackKey(type); const amount = Math.max(0, Number(amountValue) || 0); const upkeep = UNIT_RULES[binhChung]?.upkeep || {};
    grainPerHour += amount * Number(upkeep.LUA_GAO || .06); saltPerHour += amount * Number(upkeep.MUOI || .006);
    baggage += amount * (['KY_BINH', 'KY_XA', 'CONG_THANH'].includes(binhChung) ? .12 : .05);
  }
  const reserve = 1.18;
  return { realHours: hours, gameYears: Math.round(hours / 24 * 100) / 100, grain: Math.ceil(grainPerHour * hours * reserve), salt: Math.ceil(saltPerHour * hours * reserve), baggage: Math.ceil(baggage), speedPenalty: Math.min(.32, Math.round(hours / 24 * .045 * 1000) / 1000) };
}

export function battlefieldBlocks(army = {}, maxBlocks = 48) {
  const scales = { BO_BINH: 100, THUONG_BINH: 100, CUNG_THU: 50, NO_BINH: 50, KY_BINH: 25, KY_XA: 25, THUY_BINH: 50, CONG_THANH: 10, HO_VE: 25 };
  const raw = Object.entries(army).flatMap(([stackKey, amount]) => { const { binhChung: type, capDo: tier } = parseArmyStackKey(stackKey); return Array.from({ length: Math.ceil(Number(amount || 0) / (scales[type] || 100)) }, (_, index) => ({ type, tier, stackKey, amount: Math.min(scales[type] || 100, Math.max(0, Number(amount) - index * (scales[type] || 100))) })); });
  if (raw.length <= maxBlocks) return raw.map((item) => ({ ...item, multiplier: 1 }));
  const types = Object.entries(army).filter(([, amount]) => Number(amount) > 0);
  const allocations = types.map(([stackKey, amount]) => { const { binhChung: type, capDo: tier } = parseArmyStackKey(stackKey); return { type, tier, stackKey, amount: Number(amount), rawCount: Math.ceil(Number(amount) / (scales[type] || 100)), count: 1 }; });
  for (let slot = allocations.length; slot < maxBlocks; slot += 1) allocations.sort((a, b) => b.rawCount / b.count - a.rawCount / a.count)[0].count += 1;
  return allocations.flatMap(({ type, tier, stackKey, amount, rawCount, count }) => {
    const chunk = Math.ceil(amount / count);
    return Array.from({ length: count }, (_, index) => ({ type, tier, stackKey, amount: Math.min(chunk, amount - index * chunk), multiplier: Math.max(1, Math.ceil(rawCount / count)) })).filter((item) => item.amount > 0);
  }).slice(0, maxBlocks);
}

export function formationLayout(code, blocks = [], side = 'attacker') {
  const count = Math.max(1, blocks.length); const centerX = 50; const centerY = 50;
  const ranged = new Set(['CUNG_THU', 'NO_BINH', 'KY_XA']); const cavalry = new Set(['KY_BINH', 'KY_XA']);
  const siege = new Set(['CONG_THANH']); const guard = new Set(['HO_VE']); const spear = new Set(['THUONG_BINH']);
  const inGroup = (set, block) => set.has(block.type);
  const groupIndex = (set, index) => blocks.slice(0, index + 1).filter((item) => inGroup(set, item)).length - 1;
  const groupCount = (set) => Math.max(1, blocks.filter((item) => inGroup(set, item)).length);
  const line = (index, columns = 8, x0 = 18, y0 = 18, dx = 9, dy = 12) => ({ x: x0 + Math.floor(index / columns) * dx, y: y0 + index % columns * dy });
  const ring = (index, total, radius, phase = 0) => ({ x: centerX + Math.cos(phase + index / Math.max(1, total) * Math.PI * 2) * radius, y: centerY + Math.sin(phase + index / Math.max(1, total) * Math.PI * 2) * radius });
  const point = (block, index) => {
    const rank = index % 8; const row = Math.floor(index / 8); const angle = index / count * Math.PI * 2;
    if (code === 'CAN_THAN') return line(index, 8, 28, 10, 13, 11.5);
    if (code === 'XUNG_PHONG') { const depth = Math.floor(index / 4); return { x: 88 - depth * 11, y: 50 + (index % 4 - 1.5) * (5 + depth * 2.2) }; }
    if (code === 'PHUC_KICH') return { x: 24 + row * 9, y: rank % 2 ? 12 + Math.floor(rank / 2) * 9 : 88 - Math.floor(rank / 2) * 9 };
    if (code === 'CO_THU') return { x: 32 + row * 12, y: 14 + rank * 10.5 };
    if (code === 'VAY_HAM') { const arc = Math.PI * (.5 + index / count); return { x: 64 + Math.sin(arc) * (24 - row * 2), y: 50 + Math.cos(arc) * (39 - row * 2) }; }
    if (code === 'NGHI_BINH') return { x: 18 + row * 13 + (rank % 2) * 7, y: 10 + rank * 11 + (row % 2 ? 4 : -4) };
    if (code === 'NHAN_TU') return { x: 84 - Math.abs(rank - 3.5) * 11 - row * 8, y: 12 + rank * 10.8 };
    if (code === 'PHONG_THI') { const ci = groupIndex(cavalry, index); if (inGroup(cavalry, block)) { const depth = Math.floor(ci / 2); return { x: 90 - depth * 10, y: 50 + (ci % 2 ? 1 : -1) * (3 + depth * 5) }; } return { x: 54 - row * 9, y: 50 + (rank % 3 - 1) * 10 }; }
    if (code === 'NGUYEN_UYEN') { const squad = Math.floor(index / 3); return { x: 24 + Math.floor(squad / 3) * 22 + index % 3 * 5, y: 18 + squad % 3 * 30 + (index % 3 - 1) * 5 }; }
    if (code === 'TRUONG_XA') return { x: 16 + index / count * 70, y: 50 + Math.sin(index / Math.max(1, count - 1) * Math.PI * 3) * 13 };
    if (code === 'BAT_MON') return ring(index % 8, 8, 18 + Math.floor(index / 8) * 10, Math.PI / 8);
    if (code === 'HOA_CONG') { const gi = groupIndex(ranged, index); if (inGroup(ranged, block)) return { x: 36 + Math.floor(gi / 8) * 10, y: 10 + gi % 8 * 11 }; return { x: 72 + row * 6, y: 18 + rank * 9 }; }
    if (code === 'VIEN_TRAN') { if (inGroup(ranged, block)) return ring(groupIndex(ranged, index), groupCount(ranged), 13); return ring(index, count, 34 - Math.min(8, row)); }
    if (code === 'HAC_DUC') { if (inGroup(ranged, block) || inGroup(cavalry, block)) { const wing = index % 2 ? 1 : -1; const depth = Math.floor(index / 2); return { x: 70 - depth * 5.5, y: 50 + wing * (16 + depth * 3.4) }; } return { x: 38 + row * 10, y: 36 + rank % 4 * 9 }; }
    if (code === 'NGU_LAN') { const scaleRow = Math.floor(index / 5); return { x: 82 - scaleRow * 13 - Math.abs(index % 5 - 2) * 4, y: 22 + index % 5 * 14 + (scaleRow % 2 ? 6 : 0) }; }
    if (code === 'PHUONG_TRAN') { if (inGroup(ranged, block) || inGroup(guard, block)) return { x: 43 + index % 3 * 8, y: 40 + Math.floor(index / 3) % 3 * 10 }; const perimeter = index % 16; return perimeter < 4 ? { x: 28 + perimeter * 15, y: 18 } : perimeter < 8 ? { x: 82, y: 18 + (perimeter - 3) * 13 } : perimeter < 12 ? { x: 82 - (perimeter - 7) * 15, y: 82 } : { x: 18, y: 82 - (perimeter - 11) * 13 }; }
    if (code === 'YEN_NGUYET') { const a = Math.PI * (.55 + .9 * index / count); return { x: 67 + Math.sin(a) * 29, y: 50 + Math.cos(a) * 39 }; }
    if (code === 'TAM_TAI') { const column = index % 3; const depth = Math.floor(index / 3); return { x: 76 - depth * 8, y: 22 + column * 28 + (depth % 2) * 4 }; }
    if (code === 'CUU_CUNG') { const cell = index % 9; const layer = Math.floor(index / 9); return { x: 24 + cell % 3 * 26 + (layer % 2) * 4, y: 22 + Math.floor(cell / 3) * 28 + Math.floor(layer / 2) * 4 }; }
    if (code === 'LUC_HOA') { if (inGroup(guard, block)) return ring(groupIndex(guard, index), groupCount(guard), 7); const petal = index % 6; const layer = Math.floor(index / 6); return ring(petal, 6, 24 + layer * 6, Math.PI / 6); }
    if (code === 'XA_LUAN') { const gi = inGroup(cavalry, block) ? groupIndex(cavalry, index) : index; return ring(gi, inGroup(cavalry, block) ? groupCount(cavalry) : count, inGroup(cavalry, block) ? 35 : 19, row * .18); }
    if (code === 'CAU_HANH') { const t = index / Math.max(1, count - 1); return t < .62 ? { x: 18 + t * 85, y: 28 + Math.sin(t * Math.PI) * 8 } : { x: 70 + Math.cos((t - .62) / .38 * Math.PI) * 20, y: 30 + (t - .62) / .38 * 55 }; }
    if (code === 'BOI_THUY') return { x: 30 + row * 12, y: 10 + rank * 11.5 };
    if (code === 'LIEN_HOAN') { const boat = index % 6; return { x: 22 + Math.floor(index / 6) * 18, y: 13 + boat * 15 + (Math.floor(index / 6) % 2 ? 5 : 0) }; }
    if (code === 'KY_MON') { const gate = index % 8; return { x: 22 + Math.floor(index / 8) * 18 + (gate % 2 ? 8 : 0), y: 10 + gate * 11.5 }; }
    if (code === 'THUAN_BICH') { if (inGroup(ranged, block)) return { x: 35 + row * 8, y: 15 + rank * 10 }; return { x: 73 - row * 7, y: 10 + rank * 11.5 }; }
    if (code === 'TRUONG_THUONG') { if (inGroup(spear, block)) return { x: 76 - Math.floor(groupIndex(spear, index) / 8) * 9, y: 10 + groupIndex(spear, index) % 8 * 11.5 }; return { x: 38 - row * 7, y: 15 + rank * 10 }; }
    if (code === 'SONG_LONG') { const lane = index % 2 ? 1 : -1; const depth = Math.floor(index / 2); return { x: 88 - depth * 8, y: 50 + lane * Math.max(8, 35 - depth * 3) }; }
    if (code === 'TANG_PHONG') { if (inGroup(siege, block)) return { x: 43 + Math.floor(groupIndex(siege, index) / 4) * 9, y: 35 + groupIndex(siege, index) % 4 * 10 }; return { x: 65 + row * 7, y: 12 + rank * 11 }; }
    if (code === 'BAT_QUAI') {
      if (inGroup(guard, block)) return { x: centerX + (groupIndex(guard, index) % 2 ? 5 : -5), y: centerY + (Math.floor(groupIndex(guard, index) / 2) % 2 ? 5 : -5) };
      if (inGroup(ranged, block)) return ring(groupIndex(ranged, index), groupCount(ranged), 17, Math.PI / 4);
      const trigram = index % 8; const tierRing = Math.floor(index / 8);
      return ring(trigram, 8, 30 + (tierRing % 2) * 7, 0);
    }
    return { x: centerX + Math.cos(angle) * 28, y: centerY + Math.sin(angle) * 28 };
  };
  return blocks.map((block, index) => { const position = point(block, index); return { ...block, x: side === 'attacker' ? position.x : 100 - position.x, y: position.y, rotation: side === 'attacker' ? 90 : -90 }; });
}

export function recruitmentCost(type, amount, tier = 1, enlistmentPayPerSoldier = 8) {
  const rule = UNIT_RULES[type];
  const scale = 1 + (clamp(tier, 1, 10) - 1) * .28;
  const equipmentSilver = Math.ceil(rule.gold * amount * scale);
  const enlistmentPay = Math.ceil(Math.max(2, Number(enlistmentPayPerSoldier || 8)) * amount * (1 + (clamp(tier, 1, 10) - 1) * .08));
  return {
    gold: equipmentSilver + enlistmentPay,
    equipmentSilver,
    enlistmentPay,
    enlistmentPayPerSoldier: Math.max(2, Number(enlistmentPayPerSoldier || 8)),
    resources: Object.fromEntries(Object.entries(rule.cost).map(([resource, perUnit]) => [resource, Math.ceil(perUnit * amount * scale)])),
    rare: Object.fromEntries(Object.entries(rule.rareCost || {}).map(([resource, perUnit]) => [resource, Math.ceil(perUnit * amount * Math.max(1, tier - 3))])),
  };
}

export function calculateHourlyUpkeep(armyRows = []) {
  const resources = {};
  let gold = 0;
  let total = 0;
  for (const row of armyRows) {
    const rule = UNIT_RULES[row.binhChung];
    if (!rule || row.soLuong <= 0) continue;
    total += row.soLuong;
    const tierScale = 1 + (row.capDo - 1) * .12;
    gold += row.soLuong * .018 * tierScale;
    for (const [resource, amount] of Object.entries(rule.upkeep)) resources[resource] = (resources[resource] || 0) + row.soLuong * amount * tierScale;
  }
  return { total, gold: Math.ceil(gold), resources: Object.fromEntries(Object.entries(resources).map(([key, value]) => [key, Math.ceil(value)])) };
}

export function evaluateDeputySynergy(relationship = null, { randomValue = 0.5, underdog = false } = {}) {
  if (!relationship) return { trigger: null, powerFactor: 1, casualtyFactor: 1, moraleBonus: 0, survivalBonus: 0, note: '' };
  const type = relationship.loai || 'DONG_LIEU';
  const closeness = Number(relationship.thanThiet || 0);
  const trust = Number(relationship.tinCay || 50);
  if (['HUYNH_DE', 'SU_DO'].includes(type) || (closeness >= 60 && trust >= 65)) {
    return {
      trigger: 'HOP_KICH_HO_GIA',
      powerFactor: 1.08,
      casualtyFactor: 0.92,
      moraleBonus: underdog ? 5 : 2,
      survivalBonus: 0.4,
      note: `Chủ tướng & Phó tướng (${type === 'SU_DO' ? 'Sư đồ' : 'Huynh đệ'}) phát động Hợp Kích Hộ Giá (+8% chiến lực).`,
    };
  }
  if (['KINH_DICH', 'THU_DICH'].includes(type) && randomValue < 0.18) {
    return {
      trigger: 'BAT_HOA_QUAN_LENH',
      powerFactor: 0.9,
      casualtyFactor: 1.12,
      moraleBonus: -4,
      survivalBonus: 0,
      note: 'Chủ tướng và Phó tướng bất hòa quân lệnh, đội hình phối hợp lúng túng (−10% chiến lực).',
    };
  }
  return { trigger: null, powerFactor: 1, casualtyFactor: 1, moraleBonus: 0, survivalBonus: 0, note: '' };
}

function sideStrength(side, opponent, battle) {
  const army = side.army || {};
  const total = totalUnits(army);
  const weather = WEATHER_FACTORS[battle.weather] || WEATHER_FACTORS.QUANG_DANG;
  const terrain = TERRAIN_FACTORS[battle.terrain] || {};
  const formationRule = resolveFormationRule(side.formation, side.customFormations) || { ...FORMATION_FACTORS.CAN_THAN, baseCode: 'CAN_THAN', customBonus: 1 };
  const opponentRule = resolveFormationRule(opponent.formation || (side.isDefender ? battle.attackerFormation : battle.defenderFormation), opponent.customFormations);
  const oppBaseCode = opponentRule?.baseCode || opponent.formation || (side.isDefender ? battle.attackerFormation : battle.defenderFormation);
  const antiCavalry = Number(opponentRule?.cavalryCounter || 1);
  let raw = 0;
  let counterScore = 0;
  let tierWeight = 0;
  const opposingTypes = Object.entries(aggregateArmyByType(opponent.army || {})).filter(([, count]) => Number(count) > 0).map(([unit]) => unit);
  for (const [stackKey, amountValue] of Object.entries(army)) {
    const { binhChung: type, capDo: tier } = parseArmyStackKey(stackKey, side.tier || 1);
    const amount = Math.max(0, Number(amountValue) || 0);
    const rule = UNIT_RULES[type];
    if (!rule || !amount) continue;
    const counters = opposingTypes.filter((unit) => rule.counters.includes(unit)).length;
    const weaknesses = opposingTypes.filter((unit) => rule.weakTo.includes(unit)).length;
    const matchup = clamp(1 + counters * .28 - weaknesses * .16, .65, 1.42);
    counterScore += counters - weaknesses;
    const weatherUnit = ['CUNG_THU', 'NO_BINH', 'KY_XA'].includes(type) ? weather.ranged : ['KY_BINH', 'KY_XA'].includes(type) ? weather.cavalry : 1;
    const cavalrySuppression = ['KY_BINH', 'KY_XA'].includes(type) ? antiCavalry : 1;
    const tierFactor = 1 + (tier - 1) * .095;
    tierWeight += amount * tierFactor;
    raw += amount * rule.base * tierFactor * (terrain[type] || 1) * matchup * weatherUnit * cavalrySuppression;
  }
  const level = tierWeight / Math.max(1, total);
  const elite = .78 + clamp(side.elite ?? 35, 0, 100) / 230;
  const morale = .62 + clamp(side.morale ?? 70, 0, 100) / 180;
  const equipment = .68 + clamp(side.equipment ?? 60, 0, 100) / 210;
  const leadership = clamp(side.commander?.leadership ?? 55, 0, 100);
  const tactics = clamp(side.commander?.tactics ?? 55, 0, 100);
  const intel = clamp(side.commander?.intel ?? side.commander?.triLuc ?? tactics, 0, 100);
  const commanderSkill = .76 + (leadership * .45 + tactics * .3 + intel * .25) / 260;
  const commandReliability = commanderReliability(side.commander, side.commander?.relationship);
  const deputyPower = Number(side.deputySynergy?.powerFactor || 1);
  const commander = commanderSkill * commandReliability.factor * clamp(side.commander?.coordinationFactor ?? 1, .86, 1.1) * deputyPower;
  const formationCommand = evaluateFormationCommand(formationRule, side.commander || {});
  const matchupDetail = formationMatchupDetail(formationRule, opponentRule, { ownThienBien: formationCommand.thienBien });
  const formationContext = Number(formationRule.terrain?.[battle.terrain] || 1) * Number(formationRule.weather?.[battle.weather] || 1);
  const firePenalty = oppBaseCode === 'HOA_CONG' && Number(formationRule.fireVulnerability || 1) > 1
    ? (1 / Number(formationRule.fireVulnerability))
    : 1;
  const transitionFactor = Number(side.transitionFactor || 1);
  const formation = (side.isDefender ? formationRule.defense : formationRule.attack)
    * formationContext
    * matchupDetail.factor
    * formationCommand.factor
    * Number(formationRule.customBonus || 1)
    * firePenalty
    * transitionFactor;
  const terrainSupply = Number(TERRAIN_SUPPLY_FACTORS[battle.terrain] || 1);
  const daysOfFood = Number(side.food || 0) / Math.max(1, total * .065 * terrainSupply * formationCommand.supplyDiscount);
  const foodRatio = side.foodRatio !== undefined ? clamp(side.foodRatio, 0, 1) : 1;
  const lowFoodPanic = foodRatio < 0.2 ? 0.88 : 1;
  const fatigueVal = clamp(side.fatigue || 0, 0, 100);
  const fatigueFactor = fatigueVal >= 25 ? clamp(1 - (fatigueVal - 20) * 0.0022, 0.82, 1) : 1;
  const supply = clamp(.68 + Math.min(1, daysOfFood / 12) * .42, .62, 1.1) * weather.supply * lowFoodPanic;
  const fortification = side.isDefender ? 1 + clamp(side.fortification || 0, 0, 200) / 430 : 1;
  const aid = 1 + Math.min(.28, totalUnits(side.aid || {}) / Math.max(1, total) * .55);
  return {
    total,
    score: raw * elite * morale * equipment * commander * formation * supply * fortification * aid * fatigueFactor,
    factors: {
      level, elite, morale, equipment, commander, commanderSkill, commandReliability: commandReliability.factor,
      formation, formationContext, formationMatchup: matchupDetail.factor, matchupRelation: matchupDetail.relation, matchupLabel: matchupDetail.label,
      formationCommand, antiCavalry, firePenalty, transitionFactor, deputyPower, fatigueFactor, lowFoodPanic, supply, fortification, aid, counterScore,
    },
  };
}

export function calculateBattleOdds(input) {
  const attacker = sideStrength({ ...input.attacker, isDefender: false, formation: input.attacker.formation || input.attackerFormation }, input.defender, input);
  const defender = sideStrength({ ...input.defender, isDefender: true, formation: input.defender.formation || input.defenderFormation }, input.attacker, input);
  const ratio = attacker.score / Math.max(1, defender.score);
  const probability = clamp(100 / (1 + Math.exp(-2.15 * Math.log(Math.max(.01, ratio)))), 5, 95);
  return { attackerChance: Math.round(probability * 10) / 10, defenderChance: Math.round((100 - probability) * 10) / 10, attacker, defender };
}

const upsetReasons = {
  MUA_LON: ['mưa lớn làm dây cung chùng và đường tiếp vận hóa bùn', 'nước lũ chia cắt đội hình tiên phong'],
  BAO_TUYET: ['giá rét làm ngựa kiệt sức và quân nhu đến chậm', 'bão tuyết khiến đại quân mất phương hướng'],
  NANG_GAT: ['nắng gắt gây thiếu nước và bệnh dịch trong doanh', 'quân mệt lả vì hành quân giữa oi nóng'],
  default: ['một cánh quân lạc đường khiến trận tuyến bị hở', 'tin giả làm chủ tướng phán đoán sai thời cơ', 'kho lương phát hỏa giữa đêm', 'dịch bệnh bất ngờ lan trong doanh', 'đội quân nhỏ phục kích đúng nơi hiểm yếu'],
};

export function resolveBattle(input, forcedWinner, randomValue = crypto.randomInt(0, 1_000_000) / 1_000_000) {
  const odds = calculateBattleOdds(input);
  const winner = forcedWinner || (randomValue * 100 < odds.attackerChance ? 'TAN_CONG' : 'PHONG_THU');
  const favorite = odds.attackerChance >= 50 ? 'TAN_CONG' : 'PHONG_THU';
  const upset = winner !== favorite && Math.abs(odds.attackerChance - 50) >= 20;
  const pool = upsetReasons[input.weather] || upsetReasons.default;
  const reason = upset ? pool[Math.floor(randomValue * pool.length) % pool.length] : winner === 'TAN_CONG' ? 'mũi chủ công phá được điểm yếu trong trận tuyến phòng thủ' : 'quân thủ thành giữ vững trận địa và bẻ gãy đợt tiến công';
  const loserScore = winner === 'TAN_CONG' ? odds.defender.score : odds.attacker.score;
  const winnerScore = winner === 'TAN_CONG' ? odds.attacker.score : odds.defender.score;
  const intensity = clamp(loserScore / Math.max(1, winnerScore), .22, 1);
  return {
    ...odds, winner, randomRoll: Math.round(randomValue * 10000) / 100, upset, reason,
    casualties: {
      attacker: Math.round(odds.attacker.total * (winner === 'TAN_CONG' ? .08 + intensity * .13 : .18 + intensity * .24)),
      defender: Math.round(odds.defender.total * (winner === 'PHONG_THU' ? .07 + intensity * .12 : .17 + intensity * .22)),
    },
  };
}

export function resolveBattleRound(input, state = {}, orders = {}, randomValue = crypto.randomInt(0, 1_000_000) / 1_000_000) {
  const attackerOrder = { formation: input.attackerFormation, tactic: 'THAM_DO', ...(orders.attacker || {}) };
  const defenderOrder = { formation: input.defenderFormation, tactic: 'GIU_TRAN', ...(orders.defender || {}) };
  const attackerAction = attackerOrder.action || 'TIEP_TUC'; const defenderAction = defenderOrder.action || 'TIEP_TUC';
  const defenseSupply = DEFENSE_SUPPLY_RULES[defenderOrder.defenseSupply] || null;
  const combinedArmy = (side) => Object.fromEntries([...new Set([...Object.keys(side.army || {}), ...Object.keys(side.aid || {})])].map((type) => [type, Number(side.army?.[type] || 0) + Number(side.aid?.[type] || 0)]));
  const attackerFormation = evaluateFormation(attackerOrder.formation, combinedArmy(input.attacker), input.attacker.customFormations).eligible ? attackerOrder.formation : 'CAN_THAN';
  const defenderFormation = evaluateFormation(defenderOrder.formation, combinedArmy(input.defender), input.defender.customFormations).eligible ? defenderOrder.formation : 'CO_THU';
  const attackerRule = resolveFormationRule(attackerFormation, input.attacker.customFormations) || FORMATION_FACTORS.CAN_THAN;
  const defenderRule = resolveFormationRule(defenderFormation, input.defender.customFormations) || FORMATION_FACTORS.CO_THU;
  const attackerBase = attackerRule.baseCode || attackerFormation;
  const defenderBase = defenderRule.baseCode || defenderFormation;
  const attackerCmd = evaluateFormationCommand(attackerRule, input.attacker.commander || {});
  const defenderCmd = evaluateFormationCommand(defenderRule, input.defender.commander || {});
  const attackerMatchup = formationMatchupDetail(attackerRule, defenderRule, { ownThienBien: attackerCmd.thienBien });
  const defenderMatchup = formationMatchupDetail(defenderRule, attackerRule, { ownThienBien: defenderCmd.thienBien });
  const matchup = attackerMatchup.factor;
  const prevAttackerRule = state.prevAttackerFormation && state.prevAttackerFormation !== attackerFormation ? resolveFormationRule(state.prevAttackerFormation, input.attacker.customFormations) : null;
  const prevDefenderRule = state.prevDefenderFormation && state.prevDefenderFormation !== defenderFormation ? resolveFormationRule(state.prevDefenderFormation, input.defender.customFormations) : null;
  const attackerTransition = prevAttackerRule && Number(prevAttackerRule.mobility || 1) <= 0.72 && attackerCmd.commandIntel < 82 ? 0.93 : 1;
  const defenderTransition = prevDefenderRule && Number(prevDefenderRule.mobility || 1) <= 0.72 && defenderCmd.commandIntel < 82 ? 0.93 : 1;
  const attackerDeputySynergy = evaluateDeputySynergy(input.attacker.commander?.relationship, { randomValue, underdog: Number(state.lastOdds ?? 50) < 45 });
  const defenderDeputySynergy = evaluateDeputySynergy(input.defender.commander?.relationship, { randomValue: 1 - randomValue, underdog: Number(state.lastOdds ?? 50) > 55 });
  const attackerTactic = BATTLE_TACTICS[attackerOrder.tactic] || BATTLE_TACTICS.THAM_DO;
  const defenderTactic = BATTLE_TACTICS[defenderOrder.tactic] || BATTLE_TACTICS.GIU_TRAN;
  const attackerInitialFood = Math.max(1, Number(input.attacker?.initialFood || input.attacker?.food || state.attackerFood || 1));
  const defenderInitialFood = Math.max(1, Number(input.defender?.initialFood || input.defender?.food || state.defenderFood || 1));
  const attackerFoodRatio = clamp(Number(state.attackerFood ?? input.attacker?.food ?? attackerInitialFood) / attackerInitialFood, 0, 1);
  const defenderFoodRatio = clamp(Number(state.defenderFood ?? input.defender?.food ?? defenderInitialFood) / defenderInitialFood, 0, 1);
  const roundInput = {
    ...input, attackerFormation, defenderFormation,
    attacker: { ...input.attacker, formation: attackerFormation, transitionFactor: attackerTransition, deputySynergy: attackerDeputySynergy, foodRatio: attackerFoodRatio, morale: clamp(Number(input.attacker.morale || 70) * attackerTactic.attack + attackerDeputySynergy.moraleBonus - (attackerFoodRatio < 0.2 ? 10 : 0), 10, 100) },
    defender: { ...input.defender, formation: defenderFormation, transitionFactor: defenderTransition, deputySynergy: defenderDeputySynergy, foodRatio: defenderFoodRatio, morale: clamp(Number(input.defender.morale || 70) * defenderTactic.defense + defenderDeputySynergy.moraleBonus - (defenderFoodRatio < 0.2 ? 10 : 0), 10, 100), fortification: Number(input.defender.fortification || 0) * clamp(Number(state.wallIntegrity ?? 100) / 100, .18, 1) * (defenseSupply?.defense || 1) },
  };
  const odds = calculateBattleOdds(roundInput);
  const intensity = .015 + Math.abs(randomValue - .5) * .03;
  const nextRoundNumber = Number(state.round || 0) + 1;
  const attackerEarlyShield = nextRoundNumber <= 3 && Number(attackerRule.earlyShield || 1) < 1 ? Number(attackerRule.earlyShield) : 1;
  const defenderEarlyShield = nextRoundNumber <= 3 && Number(defenderRule.earlyShield || 1) < 1 ? Number(defenderRule.earlyShield) : 1;
  let attackerLoss = Math.max(1, Math.round(odds.attacker.total * intensity * attackerTactic.casualty * Number(attackerRule?.casualty || 1) * attackerCmd.casualtyFactor * attackerDeputySynergy.casualtyFactor * attackerEarlyShield * (2 - odds.attackerChance / 100)));
  let defenderLoss = Math.max(1, Math.round(odds.defender.total * intensity * defenderTactic.casualty * Number(defenderRule?.casualty || 1) * defenderCmd.casualtyFactor * defenderDeputySynergy.casualtyFactor * defenderEarlyShield * (1 + odds.attackerChance / 100)));
  if (defenseSupply) attackerLoss += Math.round(odds.attacker.total * defenseSupply.casualty * (.7 + randomValue * .6));

  const specialEvents = [];
  let specialEffect = null;
  if (attackerBase === 'HOA_CONG' && defenderBase === 'LIEN_HOAN' && input.weather === 'GIO_MANH') {
    defenderLoss = Math.round(defenderLoss * 1.45);
    specialEvents.push('🔥 Hỏa Thiêu Liên Doanh: gió lớn thổi lửa lan khắp thuyền chiến liên hoàn (+45% tổn thất phe thủ).');
    specialEffect = 'FIRE_POT';
  } else if (defenderBase === 'HOA_CONG' && attackerBase === 'LIEN_HOAN' && input.weather === 'GIO_MANH') {
    attackerLoss = Math.round(attackerLoss * 1.45);
    specialEvents.push('🔥 Hỏa Thiêu Liên Doanh: phe thủ mượn gió thiêu rụi thuyền chiến phe công (+45% tổn thất).');
    specialEffect = 'FIRE_POT';
  }
  if (attackerBase === 'HOA_CONG' && input.weather === 'GIO_MANH' && attackerCmd.commandIntel < 70 && randomValue > 0.85) {
    attackerLoss = Math.round(attackerLoss * 1.22);
    specialEvents.push('💨 Gió đổi chiều bất ngờ khiến lửa cháy ngược vào đội hình phe công.');
  }
  if (attackerCmd.disorder) specialEvents.push(`⚠ ${attackerCmd.note}`);
  if (defenderCmd.disorder) specialEvents.push(`⚠ ${defenderCmd.note}`);
  if (attackerTransition < 1) specialEvents.push('⏳ Phe công chuyển từ trận địa nặng nên đội hình chậm ổn định (−7% hiệu suất).');
  if (defenderTransition < 1) specialEvents.push('⏳ Phe thủ chuyển từ trận địa nặng nên đội hình chậm ổn định (−7% hiệu suất).');
  if (attackerDeputySynergy.note) specialEvents.push(`⚔ Phe công: ${attackerDeputySynergy.note}`);
  if (defenderDeputySynergy.note) specialEvents.push(`🛡 Phe thủ: ${defenderDeputySynergy.note}`);
  if (attackerFoodRatio > 0 && attackerFoodRatio < 0.2) specialEvents.push('🌾 Lòng quân dao động: quân lương phe công tụt dưới 20%, sức công giảm mạnh!');
  if (defenderFoodRatio > 0 && defenderFoodRatio < 0.2) specialEvents.push('🌾 Lòng quân dao động: quân lương phe thủ tụt dưới 20%, sĩ khí suy sụp!');
  if (Number(input.attacker?.fatigue || 0) >= 50) specialEvents.push(`🥵 Viễn chinh mệt mỏi (${Math.round(input.attacker.fatigue)}%): quân phe công chưa kịp hồi sức sau hành quân xa.`);

  const campGuardShare = Number(state.campGuard || 0) / Math.max(1, odds.attacker.total);
  const ambushDetected = defenderAction === 'TAP_KICH_TRAI' ? randomValue < clamp(.18 + campGuardShare * 1.8, .18, .72) : null;
  if (defenderAction === 'TAP_KICH_TRAI' && state.campActive) attackerLoss = Math.round(attackerLoss * (ambushDetected ? 1.12 : 1.82));
  else if (attackerAction === 'DONG_TRAI') attackerLoss = Math.round(attackerLoss * .3);
  if (attackerAction === 'RUT_LUI') attackerLoss = Math.round(attackerLoss * (defenderAction === 'TRUY_KICH' ? 1.75 : .42));
  const siege = Object.entries(input.attacker.army || {}).reduce((sum, [stackKey, amount]) => {
    const { binhChung, capDo } = parseArmyStackKey(stackKey, input.attacker.tier || 1);
    return binhChung === 'CONG_THANH' ? sum + Math.max(0, Number(amount) || 0) * (1 + (capDo - 1) * .095) : sum;
  }, 0);
  const wallDamage = attackerAction === 'TIEP_TUC'
    ? Math.max(0, Math.round((siege / 18 + odds.attacker.total / 900) * attackerTactic.wall * Number(attackerRule.wallBonus || 1) * matchup * (.65 + randomValue * .7)))
    : 0;
  const terrainSupply = Number(TERRAIN_SUPPLY_FACTORS[input.terrain] || 1);
  const weatherSupplyBurn = input.weather === 'BAO_TUYET' ? 1.35 : input.weather === 'NANG_GAT' ? 1.15 : 1;
  const attackerFoodUsed = Math.ceil(odds.attacker.total * .065 * (attackerRule?.supply || 1) * attackerCmd.supplyDiscount * terrainSupply * weatherSupplyBurn * (attackerAction === 'DONG_TRAI' ? 1.18 : 1));
  const defenderFoodUsed = Math.ceil(odds.defender.total * .055 * (defenderRule?.supply || 1) * defenderCmd.supplyDiscount * terrainSupply * weatherSupplyBurn);
  const wallIntegrity = clamp(Number(state.wallIntegrity ?? 100) - wallDamage, 0, 100);
  const gateIntegrity = clamp(Number(state.gateIntegrity ?? 100) - Math.round(wallDamage * (attackerOrder.tactic === 'PHA_THANH' ? 1.35 : .65)), 0, 100);
  const attackerFood = Math.max(0, Number(state.attackerFood ?? input.attacker.food ?? 0) - attackerFoodUsed);
  const defenderFood = Math.max(0, Number(state.defenderFood ?? input.defender.food ?? 0) - defenderFoodUsed);
  const round = nextRoundNumber;
  const tacticalDecisionAllowed = round >= Number(state.minimumDecisionRound || 6);
  const decisive = defenderAction === 'DAU_HANG' || attackerAction === 'RUT_LUI' || wallIntegrity <= 0 && round >= 4 && odds.attackerChance >= 57 || tacticalDecisionAllowed && wallIntegrity <= 20 && odds.attackerChance >= 82 && randomValue < .28 || tacticalDecisionAllowed && odds.attackerChance <= 18 && randomValue > .72 || attackerFood <= 0 || defenderFood <= 0 || round >= Number(state.maxRounds || 24);
  const winner = defenderAction === 'DAU_HANG' ? 'TAN_CONG' : attackerAction === 'RUT_LUI' ? 'PHONG_THU' : !decisive ? null : attackerFood <= 0 ? 'PHONG_THU' : defenderFood <= 0 || wallIntegrity <= 0 && odds.attackerChance >= 50 ? 'TAN_CONG' : round >= Number(state.maxRounds || 24) && wallIntegrity > 25 ? 'PHONG_THU' : randomValue * 100 < odds.attackerChance ? 'TAN_CONG' : 'PHONG_THU';
  const baseSummary = defenderAction === 'DAU_HANG' ? 'Phe thủ mở thành đầu hàng để bảo toàn dân và thành quách.' : attackerAction === 'RUT_LUI' ? `Phe công rút lui${defenderAction === 'TRUY_KICH' ? ', quân thủ truy kích gắt gao' : ' có trật tự'}.` : attackerAction === 'DONG_TRAI' ? `Phe công đóng trại củng cố quân nhu${defenderAction === 'TAP_KICH_TRAI' ? ambushDetected ? '; quân canh phát hiện tập kích nên kịp lập trận ứng chiến' : '; bị phục kích bất ngờ khi chưa kịp lập trận' : ''}.` : winner ? `${winner === 'TAN_CONG' ? 'Phe công' : 'Phe thủ'} tạo được thế quyết định.` : wallDamage > 8 ? 'Công thành binh đánh đúng cổng và đoạn tường yếu, tránh phá hủy toàn bộ thành.' : odds.attackerChance >= 50 ? 'Phe công lấn trận nhưng chưa phá được tuyến thủ.' : 'Phe thủ đẩy lùi đợt tiến quân trong hiệp này.';
  return {
    round, attackerFormation, defenderFormation, attackerTactic: attackerOrder.tactic, defenderTactic: defenderOrder.tactic, attackerAction, defenderAction,
    odds, randomRoll: Math.round(randomValue * 10000) / 100, casualties: { attacker: attackerLoss, defender: defenderLoss },
    foodUsed: { attacker: attackerFoodUsed, defender: defenderFoodUsed }, state: { wallIntegrity, gateIntegrity, attackerFood, defenderFood },
    wallDamage, decisive, winner, ambushDetected, defenseSupplyUsed: defenseSupply ? defenderOrder.defenseSupply : null,
    effect: defenseSupply?.effect || specialEffect || (defenderAction === 'TAP_KICH_TRAI' ? 'CAMP_AMBUSH' : defenderAction === 'TRUY_KICH' ? 'PURSUIT' : null),
    tacticsReport: {
      attackerMatchup,
      defenderMatchup,
      attackerCommand: attackerCmd,
      defenderCommand: defenderCmd,
      specialEvents,
      deputyTriggers: { attacker: attackerDeputySynergy.trigger, defender: defenderDeputySynergy.trigger },
    },
    summary: specialEvents.length ? `${baseSummary} ${specialEvents[0]}` : baseSummary,
  };
}

export function calculateMarch(origin, target, army, terrain = target.loaiDiaHinh, hasRelay = false, roadBonus = 0) {
  const distance = Math.hypot(Number(target.toaDoX) - Number(origin.toaDoX), Number(target.toaDoY) - Number(origin.toaDoY)) * 18;
  const total = totalUnits(army);
  const byType = aggregateArmyByType(army);
  const cavalry = (Number(byType.KY_BINH) || 0) + (Number(byType.KY_XA) || 0);
  const siege = Number(byType.CONG_THANH) || 0;
  const cavalryShare = cavalry / Math.max(1, total);
  const terrainFactor = ({ NUI: .7, RUNG: .66, SA_MAC: .76, DOI: .84, SONG: .82, HO: .78, BIEN: .8, DONG_BANG: 1 }[terrain] || .9);
  const speed = clamp(7.5 * (1 + cavalryShare * .72) * terrainFactor * (hasRelay ? 1.12 : 1) * (1 + Math.max(0, roadBonus)) * (1 - Math.min(.38, siege / Math.max(1, total) * 1.4)), 3.2, 20);
  const hours = Math.max(.25, distance / speed / 24);
  const route = roadBonus > 0 ? `Tuyến đường cấp ${Math.max(1, Math.round(roadBonus / .08))} đã khai thông` : cavalryShare >= .45 ? 'Kỵ lộ nhanh qua dịch trạm' : siege > 0 ? 'Quan đạo rộng cho khí giới' : ({ NUI: 'Sơn đạo ngắn có trinh sát dẫn đường', RUNG: 'Lâm đạo có tiền quân mở lối', SA_MAC: 'Tuyến ốc đảo và dịch trạm', DOI: 'Đường đồi giữ cao điểm', SONG: 'Quan đạo ven sông', HO: 'Đường đê và bến vượt hồ', BIEN: 'Đường ven duyên hải' }[terrain] || 'Quan đạo ngắn nhất');
  return { distance: Math.round(distance * 10) / 10, speed: Math.round(speed * 10) / 10, hours: Math.round(hours * 10) / 10, route };
}
