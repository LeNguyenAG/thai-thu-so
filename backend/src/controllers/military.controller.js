import { z } from 'zod';
import prisma from '../config/prisma.js';
import { canManageThanh } from '../middlewares/auth.middleware.js';
import { AppError } from '../utils/http.js';
import { BATTLE_ACTIONS, BATTLE_TACTICS, battlefieldBlocks, calculateMarch, campaignSupplyPlan, CAPTURE_RULES, DEFENSE_SUPPLY_RULES, evaluateFormation, FORMATION_FACTORS, FORMATION_SCHOOLS, formationLayout, manpowerSummary, RESOURCE_USES, recruitmentCost, suggestFormations, unitTierBenefits, unitTierRequirements, UNIT_RULES } from '../services/military.rules.js';
import { allianceHistory, createBattleFromCities, createMarch, ensureCityMilitary, finishBattle, isBattleAidMarch, liveBattle, militaryDashboard, processBattleRound, setBattleOrder } from '../services/military.service.js';
import { adjustCityGrain } from '../services/resourceEconomy.service.js';
import { canGovernRegionDiplomacy, controlledRegion, REGION_CODES, regionName } from '../services/regionDiplomacy.service.js';
import { getSeasonAt } from '../services/resourceEconomy.rules.js';
import { climateAt } from '../services/climate.rules.js';
import { officialCommandLimit } from '../services/court.service.js';
import { warReport } from '../services/warReport.service.js';
import { campaignLogistics, ensureStrategicRoadNetwork, findStrategicRoute } from '../services/strategicRoute.service.js';
import { marketInventoryBonus } from '../services/market.rules.js';
import { activeStrategicInventory } from '../services/strategicItems.service.js';
import { aggregateArmyByType, armyAvailability, armyRowKey, armyStackWhere, parseArmyStackKey } from '../services/armyStack.rules.js';
import { corpsArmyObject, corpsReadiness, DEFAULT_AUTONOMY_RULES } from '../services/corps.rules.js';
import { makeScoutEstimate, scoutValidityHours } from '../services/logisticsIntel.rules.js';
import { ensureCityPopulation } from '../services/population.service.js';
import { manageGeneral, treatWounded } from '../services/militaryPersonnel.service.js';

const unitTypes = Object.keys(UNIT_RULES);
const weatherTypes = ['QUANG_DANG', 'MUA_LON', 'SUONG_MU', 'GIO_MANH', 'BAO_TUYET', 'NANG_GAT'];
const formationTypes = Object.keys(FORMATION_FACTORS);
const missionTypes = ['HANH_QUAN', 'DONG_QUAN', 'THU_THANH', 'CONG_THANH', 'VIEN_TRO', 'DO_THAM'];
const armySelectionSchema = z.record(z.string().min(1).max(40), z.number().int().min(0));

function assertArmyStackKeys(army = {}) {
  const invalid = Object.keys(army).find((key) => !UNIT_RULES[parseArmyStackKey(key).binhChung]);
  if (invalid) throw new AppError(400, `Khối quân ${invalid} không hợp lệ.`);
}

function isHighAuthority(user) { return ['ADMIN', 'KING'].includes(user.systemRole); }
function resolveCityId(req) {
  if (isHighAuthority(req.user) && req.query.thanhId) return Number(req.query.thanhId);
  return req.user.assignments.find((item) => item.role === 'GOVERNOR')?.thanhId || req.user.assignments[0]?.thanhId;
}
function assertManage(user, cityId) { if (!canManageThanh(user, cityId)) throw new AppError(403, 'Bạn không có quyền điều binh tại thành này.'); }
async function applyStrategicLogistics(cityId, logistics) { const assets = await activeStrategicInventory(cityId); const reduction = marketInventoryBonus(assets.rows, 'marchSupplyReduction'); const penalty = marketInventoryBonus(assets.rows, 'supplyPenalty'); logistics.recommended = Object.fromEntries(Object.entries(logistics.recommended).map(([type, amount]) => [type, Math.ceil(amount * Math.max(.55, 1 - reduction / 100 + penalty / 100))])); logistics.marketBonus = { reduction, penalty, items: assets.rows.filter((row) => row.hieuUng?.marchSupplyReduction || row.hieuUng?.supplyPenalty).map((row) => row.ten) }; return logistics; }
function passagePayment(route, currency = 'BAC') { return currency === 'VANG' ? { field: 'vang', amount: Number(route?.passageFees?.gold || 0), label: 'vàng' } : { field: 'nganKho', amount: Number(route?.passageFees?.silver || 0), label: 'bạc' }; }
async function settlePassagePayment(tx, origin, route, currency = 'BAC') {
  const payment = passagePayment(route, currency); if (!payment.amount) return payment;
  await tx.thanh.update({ where: { id: origin.id }, data: { [payment.field]: { decrement: payment.amount } } });
  for (const entry of route.passageFees?.entries || []) { const amount = currency === 'VANG' ? Number(entry.gold || 0) : Number(entry.silver || 0); if (amount && entry.cityId !== origin.id) await tx.thanh.update({ where: { id: entry.cityId }, data: { [payment.field]: { increment: amount } } }); }
  return payment;
}
async function assertAttackAllowed(attacker, defender) {
  const sourceRegion = controlledRegion(attacker);
  const targetRegion = controlledRegion(defender);
  if (sourceRegion === targetRegion) throw new AppError(400, 'Hai thành đang thuộc cùng một vùng kiểm soát; không thể khai chiến nội vùng.');
  const relation = await prisma.quanHeVung.findUnique({ where: { vungNguon_vungDich: { vungNguon: sourceRegion, vungDich: targetRegion } } });
  if (relation?.quanHe === 'DONG_MINH') throw new AppError(400, 'Hai vùng đang liên minh; phải thay đổi bang giao vùng trước khi khai chiến.');
}

export async function getMilitary(req, res) {
  let cityId = resolveCityId(req);
  if (!cityId && isHighAuthority(req.user)) cityId = (await prisma.thanh.findFirst({ select: { id: true }, orderBy: { id: 'asc' } }))?.id;
  if (!cityId) throw new AppError(404, 'Chưa có thành trì để quản lý quân sự.');
  const data = await militaryDashboard(cityId);
  if (!data) throw new AppError(404, 'Không tìm thấy thành trì.');
  const formationRules = Object.fromEntries(Object.entries(FORMATION_FACTORS).map(([code, rule]) => {
    const previewArmy = Object.fromEntries(Object.entries(rule.requires || { BO_BINH: 100 }).map(([type, amount]) => [type, Math.max(amount * 3, 120)]));
    return [code, { ...rule, preview: formationLayout(code, battlefieldBlocks(previewArmy, 24), 'attacker') }];
  }));
  const unitRules = Object.fromEntries(Object.entries(UNIT_RULES).map(([type, rule]) => [type, { ...rule, tiers: Object.fromEntries(Array.from({ length: 10 }, (_, index) => { const tier = index + 1; return [tier, { requirements: unitTierRequirements(type, tier), benefits: unitTierBenefits(type, tier) }]; })) }]));
  res.json({ ...data, manpower: manpowerSummary(data.city, data.city.daoQuan, data.city.congTrinh), captureRules: CAPTURE_RULES, unitRules, formationRules, formationSchools: FORMATION_SCHOOLS, tacticRules: BATTLE_TACTICS, battleActions: BATTLE_ACTIONS, defenseSupplyRules: DEFENSE_SUPPLY_RULES, resourceUses: RESOURCE_USES, canManage: canManageThanh(req.user, cityId), canManageRegionDiplomacy: await canGovernRegionDiplomacy(req.user, data.sourceRegion), isAdmin: req.user.systemRole === 'ADMIN' });
}

export async function getAllianceHistory(req, res) {
  const cityId = Number(req.params.thanhId);
  if (!canManageThanh(req.user, cityId)) throw new AppError(403, 'Bạn không có quyền xem bang giao của thành này.');
  const events = await allianceHistory(cityId);
  if (!events) throw new AppError(404, 'Không tìm thấy thành trì.');
  res.json({ events });
}

const defenseSupplySchema = z.object({ loai: z.enum(Object.keys(DEFENSE_SUPPLY_RULES)), soLuong: z.number().int().min(1).max(50) });
export async function craftDefenseSupply(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = defenseSupplySchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Loại hoặc số lượng vật tư thủ thành không hợp lệ.');
  const city = await prisma.thanh.findUnique({ where: { id: cityId }, include: { taiNguyen: true, congTrinh: true, danCu: true } });
  if (!city?.congTrinh.some((item) => item.loai === 'KHO_VU_KHI' && item.capDo > 0)) throw new AppError(400, 'Cần xây Kho vũ khí trước khi chế tạo vật tư thủ thành.');
  const rule = DEFENSE_SUPPLY_RULES[parsed.data.loai]; const inventory = Object.fromEntries(city.taiNguyen.map((item) => [item.loai, item.soLuong]));
  const costs = Object.fromEntries(Object.entries(rule.cost).map(([type, amount]) => [type, amount * parsed.data.soLuong]));
  if (Object.entries(costs).some(([type, amount]) => Number(inventory[type] || 0) < amount)) throw new AppError(400, 'Kho thành không đủ vật liệu cho mẻ chế tạo này.');
  const item = await prisma.$transaction(async (tx) => {
    for (const [loai, amount] of Object.entries(costs)) await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: cityId, loai } }, data: { soLuong: { decrement: amount } } });
    return tx.vatTuThuThanh.upsert({ where: { thanhId_loai: { thanhId: cityId, loai: parsed.data.loai } }, update: { soLuong: { increment: parsed.data.soLuong } }, create: { thanhId: cityId, loai: parsed.data.loai, soLuong: parsed.data.soLuong } });
  });
  res.json({ message: `Đã nhập kho ${parsed.data.soLuong} ${rule.name}.`, item, costs });
}

export async function upgradeCityFortress(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const city = await prisma.thanh.findUnique({ where: { id: cityId }, include: { taiNguyen: true } });
  if (!city || city.capDoThanh >= 30) throw new AppError(400, 'Thành không tồn tại hoặc đã đạt cấp tối đa.');
  const level = Number(city.capDoThanh || 1); const cost = { gold: 4000 * level, GO: 450 * level, DA: 650 * level, SAT: 90 * level };
  const inventory = Object.fromEntries(city.taiNguyen.map((item) => [item.loai, item.soLuong]));
  if (city.nganKho < cost.gold || ['GO', 'DA', 'SAT'].some((type) => Number(inventory[type] || 0) < cost[type])) throw new AppError(400, 'Chưa đủ bạc, gỗ, đá hoặc sắt để mở rộng thành trì.');
  const updated = await prisma.$transaction(async (tx) => {
    await tx.thanh.update({ where: { id: cityId }, data: { nganKho: { decrement: cost.gold } } });
    for (const type of ['GO', 'DA', 'SAT']) await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: cityId, loai: type } }, data: { soLuong: { decrement: cost[type] } } });
    await tx.eventLog.create({ data: { thanhId: cityId, loai: 'NANG_CAP_THANH', tieuDe: `${city.ten} mở rộng lên cấp ${level + 1}`, noiDung: 'Tường, cổng và khu quân sự được mở rộng; việc sửa chữa sau công thành vẫn tính theo hư hại thực tế.', mucDo: 'success', visibility: 'PUBLIC', ngayTheGioi: city.ngayHienTai } });
    return tx.thanh.update({ where: { id: cityId }, data: { capDoThanh: { increment: 1 }, capTuongThanh: { increment: 1 }, doBenTuongThanh: Math.min(180, 105 + level * 5), phongThu: { increment: 10 }, kinhNghiemThanh: { increment: 600 * level } } });
  });
  res.json({ message: `${city.ten} đã lên cấp ${updated.capDoThanh}; tường thành cấp ${updated.capTuongThanh}.`, city: updated, cost });
}

const battlePlanSchema = z.object({ quanSo: armySelectionSchema, thoiGianTacChienGio: z.number().min(1).max(720).default(24) });
export async function planBattle(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = battlePlanSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Quân số hoặc thời gian tác chiến không hợp lệ.');
  assertArmyStackKeys(parsed.data.quanSo);
  res.json({ supply: campaignSupplyPlan(parsed.data.quanSo, parsed.data.thoiGianTacChienGio), formations: suggestFormations(parsed.data.quanSo) });
}

const customFormationSchema = z.object({ ten: z.string().trim().min(3).max(120), maCoSo: z.enum(formationTypes), moTa: z.string().trim().max(500).optional(), yeuCau: z.partialRecord(z.enum(unitTypes), z.number().int().min(0).max(10000)) });
export async function createCustomFormation(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = customFormationSchema.safeParse(req.body); if (!parsed.success || Object.values(parsed.data?.yeuCau || {}).filter(Boolean).length < 2) throw new AppError(400, 'Trận pháp mới cần tên, trận nền và ít nhất hai binh chủng.');
  const city = await prisma.thanh.findUnique({ where: { id: cityId }, select: { nganKho: true } });
  if (!city || city.nganKho < 3000) throw new AppError(400, 'Cần 3.000 bạc để dựng sa bàn, thao luyện và ghi binh thư.');
  const ma = `TP_${parsed.data.ten.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').slice(0, 30)}`;
  const formation = await prisma.$transaction(async (tx) => {
    await tx.thanh.update({ where: { id: cityId }, data: { nganKho: { decrement: 3000 } } });
    return tx.tranPhapThanh.upsert({ where: { thanhId_ma: { thanhId: cityId, ma } }, update: { ...parsed.data }, create: { thanhId: cityId, ma, ...parsed.data } });
  });
  res.json({ message: `Đã hoàn tất sa bàn ${formation.ten}; khi xuất trận hệ thống dùng hệ số nền ${FORMATION_FACTORS[formation.maCoSo].name} và điều kiện phối quân riêng.`, formation });
}

export async function getLiveBattle(req, res) {
  const live = await liveBattle(req.params.battleId); if (!live) throw new AppError(404, 'Không tìm thấy chiến trường.');
  const battle = live.battle;
  const managedIds = req.user.assignments.map((item) => item.thanhId).filter(Boolean);
  const raiderMarches = battle.tinhTrangDoanhTrai?.active && managedIds.length ? await prisma.hanhQuan.findMany({ where: { thanhXuatPhatId: { in: managedIds }, thanhDichId: battle.thanhPhongThuId, nhiemVu: 'VIEN_TRO', trangThai: 'DA_DEN' }, include: { thanhXuatPhat: { select: { id: true, ten: true } } } }) : [];
  const raiderMarch = raiderMarches.find(isBattleAidMarch) || null;
  const directDefender = canManageThanh(req.user, battle.thanhPhongThuId);
  res.json({ ...live, permissions: { attacker: canManageThanh(req.user, battle.thanhTanCongId), defender: directDefender || Boolean(raiderMarch), directDefender, raider: Boolean(raiderMarch), raiderCity: raiderMarch?.thanhXuatPhat || null, admin: req.user.systemRole === 'ADMIN' } });
}

const battleOrderSchema = z.object({ side: z.enum(['TAN_CONG', 'PHONG_THU', 'VIEN_QUAN']), formation: z.string().trim().min(2).max(40), tactic: z.enum(Object.keys(BATTLE_TACTICS)), action: z.enum(Object.keys(BATTLE_ACTIONS)).default('TIEP_TUC'), defenseSupply: z.enum(Object.keys(DEFENSE_SUPPLY_RULES)).nullable().optional(), deputyId: z.number().int().positive().nullable().optional(), note: z.string().max(300).optional() });
export async function commandBattle(req, res) {
  const battle = await prisma.tranDanh.findUnique({ where: { id: Number(req.params.battleId) } });
  const parsed = battleOrderSchema.safeParse(req.body); if (!battle || !parsed.success) throw new AppError(400, 'Chiến trường hoặc quân lệnh không hợp lệ.');
  let cityId = parsed.data.side === 'TAN_CONG' ? battle.thanhTanCongId : battle.thanhPhongThuId;
  if (parsed.data.side === 'VIEN_QUAN') {
    const managedIds = req.user.assignments.map((item) => item.thanhId).filter(Boolean);
    const march = (await prisma.hanhQuan.findMany({ where: { thanhXuatPhatId: { in: managedIds }, thanhDichId: battle.thanhPhongThuId, nhiemVu: 'VIEN_TRO', trangThai: 'DA_DEN' }, include: { thanhXuatPhat: { select: { id: true, ten: true } } } })).find(isBattleAidMarch);
    if (!battle.tinhTrangDoanhTrai?.active || !march || parsed.data.action !== 'TAP_KICH_TRAI') throw new AppError(403, 'Chỉ viện quân đã tới nơi mới được tập kích doanh trại đang tồn tại.');
    cityId = march.thanhXuatPhatId;
    parsed.data.formation = 'PHUC_KICH'; parsed.data.tactic = 'DOT_KICH'; parsed.data.note = `${march.thanhXuatPhat.ten} dẫn viện quân tập kích trại. ${parsed.data.note || ''}`;
  } else if (!canManageThanh(req.user, cityId)) throw new AppError(403, 'Bạn không chỉ huy phía này của chiến trường.');
  if (battle.trangThai !== 'DANG_DIEN_RA') throw new AppError(400, 'Trận đánh đã kết thúc.');
  if (!FORMATION_FACTORS[parsed.data.formation]) {
    const customFormation = cityId ? await prisma.tranPhapThanh.findUnique({ where: { thanhId_ma: { thanhId: cityId, ma: parsed.data.formation } } }) : null;
    if (!customFormation) throw new AppError(400, 'Trận pháp chưa được nghiên cứu tại thành này.');
  }
  const allowedActions = parsed.data.side === 'TAN_CONG' ? ['TIEP_TUC', 'DONG_TRAI', 'RUT_LUI'] : parsed.data.side === 'VIEN_QUAN' ? ['TAP_KICH_TRAI'] : ['TIEP_TUC', 'TRUY_KICH', 'TAP_KICH_TRAI', 'DAU_HANG'];
  if (!allowedActions.includes(parsed.data.action)) throw new AppError(400, 'Quân lệnh này không thuộc quyền của phe đã chọn.');
  if (parsed.data.side === 'PHONG_THU' && parsed.data.action === 'TAP_KICH_TRAI' && !battle.tinhTrangDoanhTrai?.active) throw new AppError(400, 'Chưa có doanh trại phe công để tập kích.');
  if (parsed.data.side !== 'PHONG_THU' && parsed.data.defenseSupply) throw new AppError(400, 'Vật tư thủ thành chỉ do phe phòng thủ sử dụng.');
  const updated = await setBattleOrder(battle, parsed.data.side === 'VIEN_QUAN' ? 'PHONG_THU' : parsed.data.side, parsed.data, req.user.displayName);
  res.json({ message: `Quân lệnh đã niêm phong và sẽ áp dụng ở hiệp ${updated.hiepHienTai + 1}.`, battle: updated });
}

export async function advanceBattleRound(req, res) {
  const battle = await prisma.tranDanh.findUnique({ where: { id: Number(req.params.battleId) }, include: { thanhTanCong: true, thanhPhongThu: true } });
  if (!battle) throw new AppError(404, 'Không tìm thấy chiến trường.');
  if (!canManageThanh(req.user, battle.thanhTanCongId) && !canManageThanh(req.user, battle.thanhPhongThuId)) throw new AppError(403, 'Bạn không thuộc bên tham chiến.');
  if (req.user.systemRole !== 'ADMIN' && ['CHUAN_BI', 'HANH_QUAN'].includes(battle.giaiDoan)) {
    throw new AppError(400, `Đại quân còn đang ${battle.giaiDoan === 'CHUAN_BI' ? 'tập kết' : 'hành quân'} tới chiến trường; chưa thể đánh nhanh hiệp.`);
  }
  const parsed = z.object({ rounds: z.number().int().min(1).max(3).default(1) }).safeParse(req.body || {}); if (!parsed.success) throw new AppError(400, 'Chỉ có thể tua nhanh từ một đến ba hiệp.');
  let current = battle; let result = null; const rounds = [];
  for (let index = 0; index < parsed.data.rounds; index += 1) {
    result = await processBattleRound(current, req.user.displayName || 'Người chỉ huy', { force: true });
    if (result?.round) rounds.push(result.round);
    if (!result || result.finished) break;
    current = await prisma.tranDanh.findUnique({ where: { id: battle.id }, include: { thanhTanCong: true, thanhPhongThu: true } });
  }
  res.json({ message: result?.finished ? 'Chiến trường đã phân thắng bại.' : `Đã kết toán nhanh ${rounds.length} hiệp; trận đánh vẫn tiếp tục.`, ...result, rounds });
}

const MAP_ACTIVITY_CACHE_MS = 10_000;
let mapActivityCache = null;

export async function getMapActivity(req, res) {
  if (mapActivityCache && Date.now() - mapActivityCache.at < MAP_ACTIVITY_CACHE_MS) {
    return res.json(mapActivityCache.payload);
  }
  await ensureStrategicRoadNetwork();
  const [marches, caravans, battles, roads, camps, world] = await Promise.all([
    prisma.hanhQuan.findMany({ where: { trangThai: 'DANG_DI' }, include: { thanhXuatPhat: { select: { id: true, ten: true, toaDoX: true, toaDoY: true, mauDanhDau: true, phe: true } }, thanhDich: { select: { id: true, ten: true, toaDoX: true, toaDoY: true, mauDanhDau: true, phe: true } }, tuongLinh: { select: { ten: true } } }, orderBy: { denNoiAt: 'asc' }, take: 100 }),
    prisma.thuongVu.findMany({ where: { trangThai: 'DANG_VAN_CHUYEN' }, include: { thanhGui: { select: { id: true, ten: true, toaDoX: true, toaDoY: true, mauDanhDau: true } }, thanhNhan: { select: { id: true, ten: true, toaDoX: true, toaDoY: true, mauDanhDau: true } } }, orderBy: { denNoiAt: 'asc' }, take: 100 }),
    prisma.tranDanh.findMany({ where: { trangThai: 'DANG_DIEN_RA' }, include: { thanhTanCong: { select: { id: true, ten: true, toaDoX: true, toaDoY: true, phe: true } }, thanhPhongThu: { select: { id: true, ten: true, toaDoX: true, toaDoY: true, phe: true } } }, orderBy: { congKichAt: 'asc' }, take: 50 }),
    prisma.tuyenDuong.findMany({ include: { thanhA: { select: { id: true, ten: true, toaDoX: true, toaDoY: true } }, thanhB: { select: { id: true, ten: true, toaDoX: true, toaDoY: true } } }, orderBy: [{ capDo: 'desc' }, { createdAt: 'asc' }] }),
    prisma.traiQuanDuong.findMany({ where: { trangThai: 'HOAT_DONG' }, include: { tuyenDuong: { include: { thanhA: { select: { id: true, ten: true, toaDoX: true, toaDoY: true } }, thanhB: { select: { id: true, ten: true, toaDoX: true, toaDoY: true } } } }, thanhChuQuan: { select: { id: true, ten: true, mauDanhDau: true, phe: true } } }, take: 100 }),
    prisma.worldState.findUnique({ where: { id: 1 }, select: { namKinhTe: true, phienBanDiaDo: true } }),
  ]);
  const payload = { marches, caravans, battles, roads, camps, mapEditions: world?.phienBanDiaDo || {}, worldYear: world?.namKinhTe || 1, serverTime: new Date() };
  mapActivityCache = { at: Date.now(), payload };
  return res.json(payload);
}

export async function getWarReport(req, res) {
  const section = ['primary', 'control'].includes(req.query.section) ? req.query.section : 'all';
  res.json(await warReport(section));
}

const recruitSchema = z.object({ binhChung: z.enum(unitTypes), soLuong: z.number().int().min(10).max(10000), capDo: z.number().int().min(1).max(10).default(1) });
export async function recruitArmy(req, res) {
  const cityId = Number(req.params.thanhId);
  assertManage(req.user, cityId);
  const parsed = recruitSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Số quân, cấp hoặc binh chủng không hợp lệ.');
  let city = await prisma.thanh.findUnique({ where: { id: cityId }, include: { taiNguyen: true, congTrinh: true, danCu: true } });
  if (!city) throw new AppError(404, 'Không tìm thấy thành trì.');
  await ensureCityPopulation(city); city = await prisma.thanh.findUnique({ where: { id: cityId }, include: { taiNguyen: true, congTrinh: true, danCu: true } });
  const rule = UNIT_RULES[parsed.data.binhChung];
  const tierRequirement = unitTierRequirements(parsed.data.binhChung, parsed.data.capDo);
  const trainingBuilding = city.congTrinh.find((item) => item.loai === rule.building);
  if (Number(trainingBuilding?.capDo || 0) < tierRequirement.buildingLevel || Number(city.capDoThanh || 1) < tierRequirement.cityLevel) throw new AppError(400, `Quân cấp ${parsed.data.capDo} cần thành cấp ${tierRequirement.cityLevel} và ${rule.building} cấp ${tierRequirement.buildingLevel}.`);
  const currentTroops = await prisma.daoQuan.aggregate({ where: { thanhId: cityId }, _sum: { soLuong: true } });
  const available = manpowerSummary(city, [{ soLuong: currentTroops._sum.soLuong || 0 }], city.congTrinh).available;
  if (parsed.data.soLuong > available) throw new AppError(400, `Nguồn đinh tráng chỉ còn đủ tuyển ${available.toLocaleString('vi-VN')} quân.`);
  const cost = recruitmentCost(parsed.data.binhChung, parsed.data.soLuong, parsed.data.capDo, city.danCu?.luongNhapNguCoBan || 8);
  const inventory = Object.fromEntries(city.taiNguyen.map((row) => [row.loai, row.soLuong]));
  const allCosts = { ...cost.resources, ...cost.rare };
  if (city.nganKho < cost.gold || Object.entries(allCosts).some(([type, amount]) => (inventory[type] || 0) < amount)) throw new AppError(400, 'Không đủ ngân khố hoặc quân nhu thực tế để tuyển đội quân này.');
  await prisma.$transaction([
    ...Object.entries(allCosts).filter(([, amount]) => amount > 0).map(([loai, amount]) => prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: cityId, loai } }, data: { soLuong: { decrement: amount } } })),
    prisma.thanh.update({ where: { id: cityId }, data: { nganKho: { decrement: cost.gold }, danY: { decrement: Math.min(3, Math.ceil(parsed.data.soLuong / 2500)) } } }),
    prisma.danCuThanh.update({ where: { thanhId: cityId }, data: { dinhDaTuyenNam: { increment: parsed.data.soLuong } } }),
    prisma.daoQuan.upsert({ where: { thanhId_binhChung_capDo: { thanhId: cityId, binhChung: parsed.data.binhChung, capDo: parsed.data.capDo } }, update: { soLuong: { increment: parsed.data.soLuong }, siKhi: { set: 72 } }, create: { thanhId: cityId, binhChung: parsed.data.binhChung, soLuong: parsed.data.soLuong, capDo: parsed.data.capDo } }),
    prisma.nhatKyDanCu.create({ data: { thanhId: cityId, loai: 'TUYEN_DINH', ngayTheGioi: city.ngayHienTai, noiDung: `Tuyển ${parsed.data.soLuong.toLocaleString('vi-VN')} ${rule.name.toLowerCase()}, trả ${cost.enlistmentPay.toLocaleString('vi-VN')} bạc tiền nhập ngũ.`, bienDong: { troops: parsed.data.soLuong, type: parsed.data.binhChung, tier: parsed.data.capDo, enlistmentPay: cost.enlistmentPay, equipmentSilver: cost.equipmentSilver, payPerSoldier: cost.enlistmentPayPerSoldier } } }),
  ]);
  res.json({ message: `Đã tuyển ${parsed.data.soLuong.toLocaleString('vi-VN')} ${rule.name}; trả ${cost.enlistmentPay.toLocaleString('vi-VN')} bạc tiền nhập ngũ.`, cost });
}

const garrisonSchema = z.object({ binhChung: z.enum(unitTypes), capDo: z.number().int().min(1).max(10).default(1), soLuong: z.number().int().min(0) });
export async function setGarrison(req, res) {
  const cityId = Number(req.params.thanhId);
  assertManage(req.user, cityId);
  const parsed = garrisonSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Phân bổ thủ thành không hợp lệ.');
  const army = await prisma.daoQuan.findUnique({ where: { thanhId_binhChung_capDo: { thanhId: cityId, binhChung: parsed.data.binhChung, capDo: parsed.data.capDo } } });
  if (!army || parsed.data.soLuong > army.soLuong) throw new AppError(400, 'Quân thủ thành vượt quá quân số hiện có.');
  await prisma.daoQuan.update({ where: { id: army.id }, data: { dangThuThanh: parsed.data.soLuong } });
  res.json({ message: `Đã bố trí ${parsed.data.soLuong.toLocaleString('vi-VN')} ${UNIT_RULES[army.binhChung].name} cấp ${army.capDo} thủ thành.` });
}

const treatmentSchema = z.object({ armyId: z.number().int().positive().nullable().optional(), urgent: z.boolean().default(false) });
export async function treatCityWounded(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = treatmentSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Lệnh điều trị thương binh không hợp lệ.');
  try {
    const result = await treatWounded({ cityId, armyId: parsed.data.armyId, urgent: parsed.data.urgent });
    res.json({ message: result.recovered ? `Đã cứu chữa và đưa ${result.recovered.toLocaleString('vi-VN')} quân trở lại hàng ngũ; ${result.remaining.toLocaleString('vi-VN')} người còn điều trị.` : 'Chưa thể điều trị: cần dược liệu, lương, bạc và công trình y tế.', result });
  } catch (error) { throw new AppError(400, error.message); }
}

const generalActionSchema = z.object({ action: z.enum(['KHEN_THUONG', 'BAN_BAC', 'CANH_CAO', 'GIAO_BINH_QUYEN', 'THU_BINH_QUYEN']) });
export async function commandGeneral(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = generalActionSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Mệnh lệnh đối với tướng không hợp lệ.');
  try {
    const result = await manageGeneral({ cityId, generalId: Number(req.params.generalId), action: parsed.data.action, actor: req.user.displayName || 'Triều đình' });
    res.json({ message: `Đã thi hành mệnh lệnh với ${result.general.ten}. Hồ sơ trung thành, tham vọng và uy tín quân đội đã cập nhật.`, result });
  } catch (error) { throw new AppError(400, error.message); }
}

const factionSchema = z.object({ ten: z.string().trim().min(2).max(120), tenChuCong: z.string().trim().min(2).max(120), mauChinh: z.string().regex(/^#[0-9a-fA-F]{6}$/), mauPhu: z.string().regex(/^#[0-9a-fA-F]{6}$/), bieuTuong: z.string().trim().min(1).max(4) });
export async function updateFaction(req, res) {
  const cityId = Number(req.params.thanhId);
  assertManage(req.user, cityId);
  const parsed = factionSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Tên vương phủ, người giữ cờ, biểu tượng hoặc mã màu không hợp lệ.');
  const city = await prisma.thanh.findUnique({ where: { id: cityId }, include: { phe: true } });
  if (!city) throw new AppError(404, 'Không tìm thấy thành trì.');
  const sharedCities = city.pheId ? await prisma.thanh.count({ where: { pheId: city.pheId } }) : 0;
  if (sharedCities > 1 && !(await canGovernRegionDiplomacy(req.user, controlledRegion(city)))) throw new AppError(403, 'Cờ hiệu chung của vương phủ chỉ do Thiên tử, Quản trò hoặc Vương của vùng thay đổi.');
  const slug = `phe-${city.slug}`;
  const phe = city.pheId
    ? await prisma.phe.update({ where: { id: city.pheId }, data: parsed.data })
    : await prisma.phe.upsert({ where: { slug }, update: parsed.data, create: { slug, ...parsed.data } });
  if (!city.pheId) await prisma.thanh.update({ where: { id: cityId }, data: { pheId: phe.id, mauDanhDau: phe.mauChinh } });
  else await prisma.thanh.updateMany({ where: { pheId: phe.id }, data: { mauDanhDau: phe.mauChinh } });
  res.json({ message: 'Cờ hiệu và màu quân phục của vương phủ đã được đồng bộ. Cờ hiệu không quyết định liên minh vùng.', phe });
}

const scoutSchema = z.object({ thanhMucTieuId: z.number().int().positive(), soQuan: z.number().int().min(10).max(500).default(50) });
export async function scoutCity(req, res) {
  const cityId = Number(req.params.thanhId);
  assertManage(req.user, cityId);
  const parsed = scoutSchema.safeParse(req.body);
  if (!parsed.success || parsed.data.thanhMucTieuId === cityId) throw new AppError(400, 'Mục tiêu do thám không hợp lệ.');
  const [origin, target] = await Promise.all([
    prisma.thanh.findUnique({ where: { id: cityId }, include: { tuongLinh: true, congTrinh: true, khoQuanKhi: true } }),
    prisma.thanh.findUnique({ where: { id: parsed.data.thanhMucTieuId }, include: { daoQuan: true, tuongLinh: true, congTrinh: true, khoQuanKhi: true, phe: true } }),
  ]);
  if (!target) throw new AppError(404, 'Không tìm thấy mục tiêu.');
  const intel = origin.tuongLinh[0]?.triLuc || 50;
  const watch = target.congTrinh.find((x) => x.loai === 'THAP_CANH')?.capDo || 0;
  const marketScoutBonus = marketInventoryBonus(origin.khoQuanKhi, 'scoutingAccuracy'); const scoutSpeed = marketInventoryBonus(origin.khoQuanKhi, 'scoutSpeed') + marketInventoryBonus(origin.khoQuanKhi, 'intelligenceSpeed'); const exposure = marketInventoryBonus(origin.khoQuanKhi, 'spyExposure') + marketInventoryBonus(origin.khoQuanKhi, 'capturedIntelRisk') + marketInventoryBonus(origin.khoQuanKhi, 'daylightGlare');
  const accuracy = Math.max(45, Math.min(99, 62 + Math.floor(intel / 4) - watch * 3 + marketScoutBonus));
  const detected = Math.random() < Math.min(.88, .12 + watch * .055 + exposure / 100);
  const decoyStrength = marketInventoryBonus(target.khoQuanKhi, 'rerouteStrength') * 14 + marketInventoryBonus(target.khoQuanKhi, 'spyExposure');
  const counterIntel = Math.min(100, watch * 11 + decoyStrength);
  const estimate = makeScoutEstimate({ armyRows: target.daoQuan, fortification: target.phongThu, prosperity: target.doPhonVinh, commander: target.tuongLinh[0]?.ten, faction: target.phe?.ten || 'Độc lập', accuracy, counterIntel });
  const scoutUnits = { KY_BINH: Math.ceil(parsed.data.soQuan * .25), BO_BINH: Math.floor(parsed.data.soQuan * .75) };
  const routePlan = await findStrategicRoute(origin.id, target.id, 'PHUC_KICH');
  if (!routePlan?.reachable) throw new AppError(409, 'Trinh sát cũng phải có đường tiếp cận; hiện không có quan đạo hoặc quyền mượn đường hợp pháp tới mục tiêu.', routePlan);
  const marchPlan = calculateMarch(origin, target, scoutUnits, target.loaiDiaHinh, origin.congTrinh.some((item) => item.loai === 'DICH_TRAM'));
  marchPlan.distance = routePlan.distance; marchPlan.hours = routePlan.distance / Math.max(1, marchPlan.speed); marchPlan.route = routePlan.cities.map((row) => row.ten).join(' → ');
  const readyAt = new Date(Date.now() + Math.max(.25, marchPlan.hours * .55 * (1 - Math.min(.45, scoutSpeed / 100))) * 3_600_000);
  const [report, march] = await prisma.$transaction([
    prisma.baoCaoDoTham.create({ data: { thanhXuatPhatId: cityId, thanhMucTieuId: target.id, doChinhXac: accuracy, phatHien: detected, sanSangAt: readyAt, hetHanAt: new Date(readyAt.getTime() + scoutValidityHours(accuracy, detected) * 3_600_000), noiDung: estimate } }),
    prisma.hanhQuan.create({ data: { thanhXuatPhatId: cityId, thanhDichId: target.id, nhiemVu: 'DO_THAM', trangThai: 'DANG_DI', quanSo: { TRINH_SAT: parsed.data.soQuan }, luongThao: 0, khoangCach: marchPlan.distance, tocDo: marchPlan.speed, tuyenDuong: `Trinh sát bí mật · ${marchPlan.route}`, loTrinh: routePlan, tinhTrang: { siKhi: 80, sucKhoe: 95, tiLeBenh: 0, nguyCoBiLo: routePlan.danger }, ghiChu: 'Không giao chiến; báo cáo chỉ mở khi trinh sát tới điểm quan sát.', chienLuocTuyen: 'PHUC_KICH', khoiHanhAt: new Date(), denNoiAt: readyAt } }),
  ]);
  res.json({ message: `Đội trinh sát đã rời thành. Báo cáo chỉ mở khi tới điểm quan sát, có niên hạn và có thể bị phản gián làm sai lệch.`, report, march });
}

const marchSchema = z.object({ thanhDichId: z.number().int().positive(), tuongLinhId: z.number().int().positive().optional(), quanDoanId: z.number().int().positive().optional(), mucDoTapKet: z.enum(['BINH_THUONG', 'KHAN_CAP']).default('BINH_THUONG'), nhiemVu: z.enum(missionTypes), quanSo: armySelectionSchema.default({}), luongThao: z.number().int().min(100), quanNhu: z.object({ MUOI: z.number().int().min(0).default(0), GIA_SUC: z.number().int().min(0).default(0), DUOC_LIEU: z.number().int().min(0).default(0), DUNG_CU: z.number().int().min(0).default(0), LEU_BAT: z.number().int().min(0).default(0) }).default({}), chienLuocTuyen: z.enum(['NHANH_NHAT', 'AN_TOAN', 'PHUC_KICH']).default('NHANH_NHAT'), xuLyQuaDuong: z.enum(['AN_TOAN', 'THOA_THUAN', 'GIAO_CHIEN']).default('AN_TOAN'), thanhToanQuaDuong: z.enum(['BAC', 'VANG']).default('BAC'), ghiChu: z.string().max(500).optional() });
export async function launchMarch(req, res) {
  const cityId = Number(req.params.thanhId);
  assertManage(req.user, cityId);
  const parsed = marchSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Lệnh hành quân chưa đủ mục tiêu, quân số hoặc lương thảo.', parsed.error.flatten());
  assertArmyStackKeys(parsed.data.quanSo);
  if (parsed.data.thanhDichId === cityId) throw new AppError(400, 'Thành đích phải khác thành xuất phát.');
  const [city, target] = await Promise.all([prisma.thanh.findUnique({ where: { id: cityId }, include: { daoQuan: true, congTrinh: true, tuongLinh: true, phe: true } }), prisma.thanh.findUnique({ where: { id: parsed.data.thanhDichId }, include: { phe: true } })]);
  if (!city || !target) throw new AppError(404, 'Không tìm thấy thành xuất phát hoặc mục tiêu.');
  if (parsed.data.nhiemVu === 'VIEN_TRO' && controlledRegion(city) !== controlledRegion(target)) {
    const relation = await prisma.quanHeVung.findUnique({ where: { vungNguon_vungDich: { vungNguon: controlledRegion(city), vungDich: controlledRegion(target) } } });
    if (!relation || relation.quanHe !== 'DONG_MINH' || !relation.choMuonQuan) throw new AppError(400, 'Chỉ có thể viện quân sang vùng khác khi hai vùng đã liên minh và cho phép điều quân.');
  }
  const corps = parsed.data.quanDoanId ? await prisma.quanDoan.findFirst({ where: { id: parsed.data.quanDoanId, thanhId: cityId }, include: { chuTuong: true, phoTuong: true, quanSu: true, bienChe: { include: { daoQuan: true } } } }) : null;
  if (parsed.data.quanDoanId && !corps) throw new AppError(404, 'Không tìm thấy quân đoàn thuộc thành này.');
  if (corps?.trangThai && !['DONG_QUAN', 'DA_DEN'].includes(corps.trangThai)) throw new AppError(409, `${corps.ten} đang ${corps.trangThai.toLowerCase().replaceAll('_', ' ')}, chưa thể nhận lệnh mới.`);
  const selectedUnits = corps ? corpsArmyObject(corps) : parsed.data.quanSo;
  if (corps) { const readiness = corpsReadiness(corps); if (!readiness.ready) throw new AppError(400, `${corps.ten} chưa sẵn sàng: ${readiness.issues.join('; ')}.`); }
  const inventory = armyAvailability(city.daoQuan);
  if (!Object.values(selectedUnits).some((amount) => amount > 0) || Object.entries(selectedUnits).some(([type, amount]) => amount > (inventory[type] || 0))) throw new AppError(400, 'Biên chế xuất chinh vượt quá lực lượng không làm nhiệm vụ thủ thành. Hãy giảm quân thủ hoặc sửa quân đoàn.');
  const marchTotal = Object.values(selectedUnits).reduce((sum, amount) => sum + Number(amount || 0), 0);
  const commandLimit = await officialCommandLimit(req.user, city);
  if (marchTotal > commandLimit) throw new AppError(400, `Phẩm trật và chức quan hiện chỉ cho phép điều tối đa ${commandLimit.toLocaleString('vi-VN')} quân trong một lệnh.`);
  if (city.khoLuong < parsed.data.luongThao) throw new AppError(400, 'Kho lương không đủ cấp cho chiến dịch.');
  const commander = corps?.chuTuong || city.tuongLinh.find((row) => row.id === parsed.data.tuongLinhId) || city.tuongLinh[0];
  const routePlan = await findStrategicRoute(city.id, target.id, parsed.data.chienLuocTuyen, { passagePolicy: parsed.data.xuLyQuaDuong, troopCount: marchTotal });
  if (!routePlan?.reachable) throw new AppError(409, 'Tuyến đã chọn bị chặn. Hãy chọn đi vòng an toàn, thỏa thuận hoặc xử lý thành địch trên đường.', routePlan);
  if (routePlan.hostileEncounters?.length) throw new AppError(409, `Muốn đi tiếp tới ${target.ten}, trước tiên phải giao chiến hoặc buộc ${routePlan.hostileEncounters[0].city} mở đường. Hệ thống đã trỏ đúng thành cần xử lý.`, { routePlan, suggestedTarget: routePlan.hostileEncounters[0] });
  const logistics = await applyStrategicLogistics(city.id, campaignLogistics(selectedUnits, Math.max(1, routePlan.distance / 18)));
  const loaded = { LUA_GAO: parsed.data.luongThao, ...parsed.data.quanNhu };
  const underMinimum = Object.entries(logistics.recommended).filter(([type, amount]) => Number(loaded[type] || 0) < Number(amount || 0));
  if (underMinimum.length) throw new AppError(400, `Quân nhu không được thấp hơn mức tối thiểu: ${underMinimum.map(([type, amount]) => `${type} ${Number(amount).toLocaleString('vi-VN')}`).join(', ')}. Có thể mang đúng mức hoặc dư.`);
  const payment = passagePayment(routePlan, parsed.data.thanhToanQuaDuong); if (Number(city[payment.field] || 0) < payment.amount) throw new AppError(400, `Cần ${payment.amount.toLocaleString('vi-VN')} ${payment.label} để hoàn tất thỏa thuận quá cảnh.`);
  const resources = Object.fromEntries((await prisma.thanhTaiNguyen.findMany({ where: { thanhId: cityId } })).map((row) => [row.loai, row.soLuong]));
  const unavailable = ['MUOI', 'GIA_SUC', 'DUOC_LIEU'].filter((type) => Number(loaded[type] || 0) > Number(resources[type] || 0));
  if (unavailable.length) throw new AppError(400, `Kho không đủ quân nhu đã khai: ${unavailable.join(', ')}.`);
  const logisticsState = { ...logistics, loaded, shortages: Object.fromEntries(Object.entries(logistics.recommended).map(([type, amount]) => [type, Math.max(0, amount - Number(loaded[type] || 0))]).filter(([, amount]) => amount > 0)) };
  const march = await prisma.$transaction(async (tx) => {
    for (const [stackKey, amount] of Object.entries(selectedUnits)) if (amount) await tx.daoQuan.update({ where: armyStackWhere(cityId, stackKey), data: { soLuong: { decrement: amount } } });
    await adjustCityGrain(tx, cityId, -parsed.data.luongThao);
    await settlePassagePayment(tx, city, routePlan, parsed.data.thanhToanQuaDuong);
    for (const type of ['MUOI', 'GIA_SUC', 'DUOC_LIEU']) if (loaded[type]) await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: cityId, loai: type } }, data: { soLuong: { decrement: loaded[type] } } });
    if (corps) await tx.quanDoan.update({ where: { id: corps.id }, data: { trangThai: 'TAP_KET', tapKetBatDauAt: new Date(), lenhCho: { targetId: target.id, mission: parsed.data.nhiemVu, urgency: parsed.data.mucDoTapKet } } });
    return createMarch({ city, target, commander, deputy: corps?.phoTuong, adviser: corps?.quanSu, mission: parsed.data.nhiemVu, units: selectedUnits, food: parsed.data.luongThao, note: parsed.data.ghiChu, routeStrategy: parsed.data.chienLuocTuyen, routePlan, logistics: logisticsState, corpsId: corps?.id, urgency: parsed.data.mucDoTapKet, autonomyRules: corps?.quyTacTuXu || DEFAULT_AUTONOMY_RULES }, tx);
  });
  res.json({ message: `${corps?.ten || 'Đại quân'} đang tập kết và sẽ rời thành lúc ${march.khoiHanhAt.toLocaleString('vi-VN')} theo ${march.tuyenDuong.toLowerCase()}. Quân nhu đạt mức tối thiểu${payment.amount ? `; đã chi ${payment.amount.toLocaleString('vi-VN')} ${payment.label} quá cảnh` : ''}.`, march });
}

const roadSchema = z.object({ thanhDichId: z.number().int().positive(), capDo: z.number().int().min(1).max(3).default(1) });
export async function buildRoad(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = roadSchema.safeParse(req.body); if (!parsed.success || parsed.data.thanhDichId === cityId) throw new AppError(400, 'Tuyến đường lân cận không hợp lệ.');
  const [city, target] = await Promise.all([prisma.thanh.findUnique({ where: { id: cityId }, include: { taiNguyen: true } }), prisma.thanh.findUnique({ where: { id: parsed.data.thanhDichId } })]);
  if (!city || !target) throw new AppError(404, 'Không tìm thấy hai đầu tuyến đường.');
  const distance = Math.hypot(target.toaDoX - city.toaDoX, target.toaDoY - city.toaDoY) * 18;
  if (distance > 700) throw new AppError(400, 'Hai thành cách quá xa để mở một tuyến lân cận trực tiếp.');
  const [thanhAId, thanhBId] = [city.id, target.id].sort((a, b) => a - b);
  if (await prisma.tuyenDuong.findUnique({ where: { thanhAId_thanhBId: { thanhAId, thanhBId } } })) throw new AppError(409, 'Hai thành đã có tuyến đường; có thể đóng hoặc mở lại thay vì xây chồng.');
  const cost = { gold: 1800 * parsed.data.capDo, GO: 550 * parsed.data.capDo, DA: 700 * parsed.data.capDo };
  const inventory = Object.fromEntries(city.taiNguyen.map((row) => [row.loai, row.soLuong]));
  if (city.nganKho < cost.gold || (inventory.GO || 0) < cost.GO || (inventory.DA || 0) < cost.DA) throw new AppError(400, 'Không đủ bạc, gỗ hoặc đá để mở đường.');
  const completesAt = new Date(Date.now() + parsed.data.capDo * 2 * 3_600_000);
  const road = await prisma.$transaction(async (tx) => {
    await tx.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: cost.gold } } });
    await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: 'GO' } }, data: { soLuong: { decrement: cost.GO } } });
    await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: 'DA' } }, data: { soLuong: { decrement: cost.DA } } });
    return tx.tuyenDuong.create({ data: { thanhAId, thanhBId, ten: `${city.ten}–${target.ten}`, capDo: parsed.data.capDo, khoangCach: Math.round(distance * 10) / 10, tocDoBonus: .08 * parsed.data.capDo, chiPhi: cost.gold, hoanThanhAt: completesAt } });
  });
  res.json({ message: `Đã khởi công ${road.ten}; hoàn thành sau ${parsed.data.capDo * 2} giờ. Đường mở giúp đi nhanh nhưng đối phương cũng có thể lợi dụng.`, road, cost });
}

const roadStateSchema = z.object({ trangThai: z.enum(['MO', 'DONG']) });
export async function setRoadState(req, res) {
  const road = await prisma.tuyenDuong.findUnique({ where: { id: Number(req.params.roadId) } });
  const parsed = roadStateSchema.safeParse(req.body); if (!road || !parsed.success) throw new AppError(400, 'Tuyến đường hoặc trạng thái không hợp lệ.');
  if (!canManageThanh(req.user, road.thanhAId) && !canManageThanh(req.user, road.thanhBId)) throw new AppError(403, 'Chỉ hai thành đầu tuyến mới được đóng/mở đường.');
  const updated = await prisma.tuyenDuong.update({ where: { id: road.id }, data: { trangThai: parsed.data.trangThai } });
  res.json({ message: parsed.data.trangThai === 'DONG' ? 'Đã lấp/chặn tuyến đường để giảm nguy cơ bị lợi dụng.' : 'Đã mở lại tuyến đường cho quân đội và thương vận.', road: updated });
}

export async function buildTrench(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const city = await prisma.thanh.findUnique({ where: { id: cityId }, include: { taiNguyen: true } });
  if (!city || city.haoHoanThanhAt) throw new AppError(400, 'Thành không tồn tại hoặc đang đào một lớp hào khác.');
  if (city.haoPhongThu >= 10) throw new AppError(400, 'Hệ thống hào đã đạt cấp tối đa.');
  const cost = { gold: 2200 + city.haoPhongThu * 600, GO: 350, DA: 500 };
  const inventory = Object.fromEntries(city.taiNguyen.map((row) => [row.loai, row.soLuong]));
  if (city.nganKho < cost.gold || (inventory.GO || 0) < cost.GO || (inventory.DA || 0) < cost.DA) throw new AppError(400, 'Không đủ bạc, gỗ và đá để đào hào.');
  const completesAt = new Date(Date.now() + (3 + city.haoPhongThu) * 3_600_000);
  await prisma.$transaction([prisma.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: cost.gold }, haoHoanThanhAt: completesAt } }), prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: 'GO' } }, data: { soLuong: { decrement: cost.GO } } }), prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: 'DA' } }, data: { soLuong: { decrement: cost.DA } } })]);
  res.json({ message: `Đã huy động dân phu đào hào cấp ${city.haoPhongThu + 1}; hoàn thành sau ${3 + city.haoPhongThu} giờ.`, completesAt, cost });
}

const battleSchema = z.object({
  thanhPhongThuId: z.number().int().positive(),
  tuongLinhId: z.number().int().positive().optional(),
  quanDoanId: z.number().int().positive().nullable().optional(),
  mucDoTapKet: z.enum(['BINH_THUONG', 'KHAN_CAP']).default('BINH_THUONG'),
  xuLyQuaDuong: z.enum(['AN_TOAN', 'THOA_THUAN', 'GIAO_CHIEN']).default('AN_TOAN'),
  thanhToanQuaDuong: z.enum(['BAC', 'VANG']).default('BAC'),
  quanSo: armySelectionSchema.default({}),
  luongThao: z.number().int().min(100),
  lyDo: z.string().trim().min(5).max(500),
  tranDiaTanCong: z.string().max(40).default('CAN_THAN'),
  tranDiaPhongThu: z.string().max(40).default('CO_THU'),
});
export async function createBattle(req, res) {
  const cityId = Number(req.params.thanhId);
  assertManage(req.user, cityId);
  const parsed = battleSchema.safeParse(req.body);
  if (!parsed.success || parsed.data.thanhPhongThuId === cityId) throw new AppError(400, 'Khai chiến chưa đủ lý do hoặc dữ liệu không hợp lệ.');
  assertArmyStackKeys(parsed.data.quanSo);
  let [attackerCity, defenderCity] = await Promise.all([
    prisma.thanh.findUnique({ where: { id: cityId }, include: { daoQuan: true, tuongLinh: true, congTrinh: true } }),
    prisma.thanh.findUnique({ where: { id: parsed.data.thanhPhongThuId } }),
  ]);
  if (!attackerCity || !defenderCity) throw new AppError(404, 'Không tìm thấy thành xuất quân hoặc thành đối phương.');
  await assertAttackAllowed(attackerCity, defenderCity);
  await Promise.all([ensureCityMilitary(attackerCity), ensureCityMilitary(defenderCity)]);
  attackerCity = await prisma.thanh.findUnique({ where: { id: cityId }, include: { daoQuan: true, tuongLinh: true, congTrinh: true } });
  const corps = parsed.data.quanDoanId ? await prisma.quanDoan.findFirst({ where: { id: parsed.data.quanDoanId, thanhId: cityId }, include: { chuTuong: true, phoTuong: true, quanSu: true, bienChe: { include: { daoQuan: true } } } }) : null;
  if (parsed.data.quanDoanId && !corps) throw new AppError(404, 'Không tìm thấy quân đoàn thuộc thành này.');
  if (corps && !['DONG_QUAN', 'DA_DEN'].includes(corps.trangThai)) throw new AppError(409, `${corps.ten} đang ${corps.trangThai.toLowerCase().replaceAll('_', ' ')}, chưa thể nhận chiến lệnh mới.`);
  if (corps) { const readiness = corpsReadiness(corps); if (!readiness.ready) throw new AppError(400, `${corps.ten} chưa sẵn sàng: ${readiness.issues.join('; ')}.`); }
  const chosenUnits = corps ? corpsArmyObject(corps) : Object.fromEntries(Object.entries(parsed.data.quanSo).filter(([, amount]) => amount > 0));
  const totalChosen = Object.values(chosenUnits).reduce((sum, amount) => sum + amount, 0);
  if (totalChosen < 10) throw new AppError(400, 'Phải chọn ít nhất 10 quân xuất chinh.');
  const customFormation = FORMATION_FACTORS[parsed.data.tranDiaTanCong] ? null : await prisma.tranPhapThanh.findUnique({ where: { thanhId_ma: { thanhId: cityId, ma: parsed.data.tranDiaTanCong } } });
  if (!FORMATION_FACTORS[parsed.data.tranDiaTanCong] && !customFormation) throw new AppError(400, 'Trận pháp chưa được nghiên cứu tại thành này.');
  const effectiveAttackerFormation = customFormation ? customFormation.ma : parsed.data.tranDiaTanCong;
  const customDefenderFormation = FORMATION_FACTORS[parsed.data.tranDiaPhongThu] ? null : await prisma.tranPhapThanh.findUnique({ where: { thanhId_ma: { thanhId: defenderCity.id, ma: parsed.data.tranDiaPhongThu } } });
  const effectiveDefenderFormation = customDefenderFormation ? customDefenderFormation.ma : (FORMATION_FACTORS[parsed.data.tranDiaPhongThu] ? parsed.data.tranDiaPhongThu : 'CO_THU');
  const chosenByType = aggregateArmyByType(chosenUnits);
  const formationCheck = customFormation
    ? { name: customFormation.ten, eligible: !Object.entries(customFormation.yeuCau || {}).some(([type, amount]) => Number(chosenByType[type] || 0) < Number(amount)), missing: Object.fromEntries(Object.entries(customFormation.yeuCau || {}).map(([type, amount]) => [type, Math.max(0, Number(amount) - Number(chosenByType[type] || 0))]).filter(([, amount]) => amount > 0)) }
    : evaluateFormation(effectiveAttackerFormation, chosenUnits);
  if (!formationCheck.eligible) throw new AppError(400, `Chưa đủ quân lập ${formationCheck.name}: ${Object.entries(formationCheck.missing).map(([type, amount]) => `thiếu ${amount} ${UNIT_RULES[type]?.name || type}`).join(', ')}.`);
  const commandLimit = await officialCommandLimit(req.user, attackerCity);
  if (totalChosen > commandLimit) throw new AppError(400, `Tước vị và chức quan hiện chỉ cho phép thống lĩnh tối đa ${commandLimit.toLocaleString('vi-VN')} quân.`);
  const available = armyAvailability(attackerCity.daoQuan);
  const exceeded = Object.entries(chosenUnits).find(([type, amount]) => amount > (available[type] || 0));
  if (exceeded) { const stack = parseArmyStackKey(exceeded[0]); throw new AppError(400, `${UNIT_RULES[stack.binhChung].name} cấp ${stack.capDo} chỉ còn ${(available[exceeded[0]] || 0).toLocaleString('vi-VN')} quân có thể xuất chinh.`); }
  const commanderId = corps?.chuTuongId || parsed.data.tuongLinhId;
  if (!attackerCity.tuongLinh.some((row) => row.id === commanderId && row.dangSong)) throw new AppError(400, 'Chủ tướng không thuộc thành xuất quân hoặc không còn tại ngũ.');
  if (parsed.data.luongThao > attackerCity.khoLuong) throw new AppError(400, `Kho chỉ còn ${attackerCity.khoLuong.toLocaleString('vi-VN')} lương, không đủ cấp chiến dịch.`);
  const world = await prisma.worldState.findUnique({ where: { id: 1 }, select: { kinhTeBatDauAt: true } });
  const battleClimate = climateAt(defenderCity, getSeasonAt(world?.kinhTeBatDauAt || new Date(), new Date()));
  const routePlan = await findStrategicRoute(attackerCity.id, defenderCity.id, 'AN_TOAN', { passagePolicy: parsed.data.xuLyQuaDuong, troopCount: totalChosen });
  if (!routePlan?.reachable) throw new AppError(409, 'Không thể khai chiến vì không có quan đạo hợp pháp tới thành mục tiêu. Phải mở đường hoặc ký quyền mượn đường trước.', routePlan);
  if (routePlan.hostileEncounters?.length) throw new AppError(409, `Đường tới ${defenderCity.ten} bị ${routePlan.hostileEncounters[0].city} chặn. Hãy đổi mục tiêu đánh thành này trước hoặc chọn tuyến khác.`, { routePlan, suggestedTarget: routePlan.hostileEncounters[0] });
  const logistics = await applyStrategicLogistics(attackerCity.id, campaignLogistics(chosenUnits, Math.max(24, routePlan.distance / 18 + parsed.data.thoiGianTacChienGio || 24)));
  if (parsed.data.luongThao < logistics.recommended.LUA_GAO) throw new AppError(400, `Chiến dịch qua ${routePlan.cities.map((row) => row.ten).join(' → ')} cần tối thiểu ${logistics.recommended.LUA_GAO.toLocaleString('vi-VN')} lương.`);
  const payment = passagePayment(routePlan, parsed.data.thanhToanQuaDuong); if (Number(attackerCity[payment.field] || 0) < payment.amount) throw new AppError(400, `Cần ${payment.amount.toLocaleString('vi-VN')} ${payment.label} để hoàn tất thỏa thuận quá cảnh.`);

  const battle = await prisma.$transaction(async (tx) => {
    for (const [stackKey, amount] of Object.entries(chosenUnits)) {
      await tx.daoQuan.update({ where: armyStackWhere(cityId, stackKey), data: { soLuong: { decrement: amount } } });
    }
    await adjustCityGrain(tx, cityId, -parsed.data.luongThao);
    await settlePassagePayment(tx, attackerCity, routePlan, parsed.data.thanhToanQuaDuong);
    if (corps) await tx.quanDoan.update({ where: { id: corps.id }, data: { trangThai: 'TAP_KET', tapKetBatDauAt: new Date(), lenhCho: { targetId: defenderCity.id, mission: 'CONG_THANH', urgency: parsed.data.mucDoTapKet } } });
    return createBattleFromCities({
      attackerCity, defenderCity, reason: parsed.data.lyDo, weather: battleClimate.weather,
      attackerFormation: effectiveAttackerFormation, defenderFormation: effectiveDefenderFormation,
      attackerUnits: chosenUnits, attackerFood: parsed.data.luongThao, attackerCommanderId: commanderId, attackerCorps: corps, musteringUrgency: parsed.data.mucDoTapKet,
      reserveExpedition: true,
      routePlan, logistics,
    }, tx);
  });
  res.json({ message: `Đã ban lệnh cho ${corps?.ten || `${totalChosen.toLocaleString('vi-VN')} quân`}, xuất ${parsed.data.luongThao.toLocaleString('vi-VN')} lương. Hệ thống ghi nhận ${battleClimate.weatherLabel.toLowerCase()}, ${battleClimate.temperature}°C tại mục tiêu. Đại quân tập kết rồi hành quân ${battle.thoiGianHanhQuanGio} giờ trước khi công kích.`, battle });
}

export async function resolveRandomBattle(req, res) {
  const battle = await prisma.tranDanh.findUnique({ where: { id: Number(req.params.battleId) }, include: { thanhTanCong: true, thanhPhongThu: true } });
  if (!battle) throw new AppError(404, 'Không tìm thấy trận đánh.');
  if (!canManageThanh(req.user, battle.thanhTanCongId) && !canManageThanh(req.user, battle.thanhPhongThuId)) throw new AppError(403, 'Bạn không có quyền phán xử trận này.');
  if (battle.trangThai === 'DA_KET_THUC') throw new AppError(400, 'Trận đánh đã kết thúc.');
  if (battle.congKichAt && battle.congKichAt > new Date()) throw new AppError(400, `Hai bên còn đang ${battle.giaiDoan.toLowerCase().replaceAll('_', ' ')}; chưa đến giờ công kích.`);
  const result = await processBattleRound(battle, 'Hệ thống ngẫu nhiên theo hiệp');
  res.json({ message: result.finished ? `${result.battle.pheThang} đã thắng.` : `Đã phân xử hiệp ${result.round.round}; trận đánh vẫn tiếp tục.`, battle: result.battle, round: result.round });
}

const aidRequestSchema = z.object({ message: z.string().trim().min(10).max(500) });
export async function requestBattleAid(req, res) {
  const parsed = aidRequestSchema.safeParse(req.body);
  const battle = await prisma.tranDanh.findUnique({ where: { id: Number(req.params.battleId) }, include: { thanhPhongThu: { include: { phe: true } }, thanhTanCong: true } });
  if (!parsed.success || !battle || battle.trangThai !== 'DANG_DIEN_RA') throw new AppError(400, 'Không thể gửi cầu viện cho trận này.');
  if (!canManageThanh(req.user, battle.thanhPhongThuId)) throw new AppError(403, 'Chỉ bên phòng thủ mới được phát hịch cầu viện.');
  await prisma.$transaction([
    prisma.tranDanh.update({ where: { id: battle.id }, data: { daGuiCauVien: true, loiKeuGoiVienTro: parsed.data.message } }),
    prisma.eventLog.create({ data: { thanhId: battle.thanhPhongThuId, loai: 'HICH_CAU_VIEN', tieuDe: `${battle.thanhPhongThu.ten} cầu viện`, noiDung: `${parsed.data.message} Hạn tới trước ${battle.congKichAt?.toLocaleString('vi-VN') || 'giờ giao chiến'}.`, mucDo: 'warning', visibility: 'PUBLIC', ngayTheGioi: battle.thanhPhongThu.ngayHienTai } }),
  ]);
  res.json({ message: `Hịch cầu viện đã gửi đến các thành cùng vùng kiểm soát và các vùng đồng minh của ${battle.thanhPhongThu.ten}.` });
}

const trainSchema = z.object({ binhChung: z.enum(unitTypes), capDo: z.number().int().min(1).max(10).default(1), tuongLinhId: z.number().int().positive(), dotHuanLuyen: z.number().int().min(1).max(10) });
export async function trainArmy(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = trainSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Giáo án huấn luyện không hợp lệ.');
  const [city, army, commander] = await Promise.all([
    prisma.thanh.findUnique({ where: { id: cityId }, include: { taiNguyen: true, congTrinh: true } }),
    prisma.daoQuan.findUnique({ where: { thanhId_binhChung_capDo: { thanhId: cityId, binhChung: parsed.data.binhChung, capDo: parsed.data.capDo } } }),
    prisma.tuongLinh.findUnique({ where: { id: parsed.data.tuongLinhId } }),
  ]);
  if (!army?.soLuong || !commander?.dangSong || commander.thanhId !== cityId) throw new AppError(400, 'Không tìm thấy quân hoặc chủ tướng phù hợp.');
  if (!city.congTrinh.some((row) => row.loai === 'DOANH_TRAI')) throw new AppError(400, 'Cần xây Doanh trại để huấn luyện.');
  const scale = parsed.data.dotHuanLuyen * Math.ceil(army.soLuong / 100);
  const cost = { gold: scale * 8, LUA_GAO: scale * 10, MUOI: scale, SAT: ['NO_BINH', 'KY_BINH', 'HO_VE', 'CONG_THANH'].includes(army.binhChung) ? scale * 2 : 0 };
  const inventory = Object.fromEntries(city.taiNguyen.map((row) => [row.loai, row.soLuong]));
  if (city.nganKho < cost.gold || (inventory.LUA_GAO || 0) < cost.LUA_GAO || (inventory.MUOI || 0) < cost.MUOI || (inventory.SAT || 0) < cost.SAT) throw new AppError(400, 'Không đủ tiền, lúa, muối hoặc sắt cho đợt huấn luyện.');
  const gain = Math.max(1, Math.floor(parsed.data.dotHuanLuyen * (1 + commander.thongLinh / 100)));
  const mastery = { ...(commander.thanhThao || {}), [army.binhChung]: Number(commander.thanhThao?.[army.binhChung] || 0) + parsed.data.dotHuanLuyen };
  await prisma.$transaction([
    prisma.thanh.update({ where: { id: cityId }, data: { nganKho: { decrement: cost.gold } } }),
    prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: cityId, loai: 'LUA_GAO' } }, data: { soLuong: { decrement: cost.LUA_GAO } } }),
    prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: cityId, loai: 'MUOI' } }, data: { soLuong: { decrement: cost.MUOI } } }),
    ...(cost.SAT ? [prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: cityId, loai: 'SAT' } }, data: { soLuong: { decrement: cost.SAT } } })] : []),
    prisma.daoQuan.update({ where: { id: army.id }, data: { tinhNhue: Math.min(100, army.tinhNhue + gain), trangBi: Math.min(100, army.trangBi + Math.ceil(gain / 3)), siKhi: Math.min(100, army.siKhi + 2) } }),
    prisma.tuongLinh.update({ where: { id: commander.id }, data: { kinhNghiem: { increment: parsed.data.dotHuanLuyen * 3 }, thanhThao: mastery } }),
  ]);
  res.json({ message: `${UNIT_RULES[army.binhChung].name} cấp ${army.capDo} tăng ${gain} điểm tinh nhuệ dưới quyền ${commander.ten}.`, cost });
}

const renameSchema = z.object({ ten: z.string().trim().min(2).max(120), nhiemVu: z.string().trim().max(160).optional() });
export async function renamePerson(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId); const parsed = renameSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Tên hoặc nhiệm vụ không hợp lệ.');
  const model = req.params.kind === 'tuong' ? 'tuongLinh' : 'nhanTai'; const person = await prisma[model].findUnique({ where: { id: Number(req.params.personId) } }); if (!person || person.thanhId !== cityId) throw new AppError(404, 'Không tìm thấy nhân vật thuộc thành này.');
  const updated = await prisma[model].update({ where: { id: person.id }, data: { ten: parsed.data.ten, ...(model === 'nhanTai' ? { nhiemVu: parsed.data.nhiemVu } : {}) } });
  res.json({ message: `Đã đổi hồ sơ thành ${updated.ten}.` });
}

const diplomacySchema = z.object({ vungDich: z.enum(REGION_CODES), quanHe: z.enum(['DONG_MINH', 'TRUNG_LAP', 'THU_DICH']), choMuonQuan: z.boolean().default(false), ghiChu: z.string().trim().max(500).optional() });
export async function updateDiplomacy(req, res) {
  const cityId = Number(req.params.thanhId);
  assertManage(req.user, cityId);
  const parsed = diplomacySchema.safeParse(req.body);
  const city = await prisma.thanh.findUnique({ where: { id: cityId } });
  if (!parsed.success || !city) throw new AppError(400, 'Quan hệ ngoại giao vùng không hợp lệ.');
  const sourceRegion = controlledRegion(city);
  if (parsed.data.vungDich === sourceRegion) throw new AppError(400, 'Các thành cùng vùng mặc định liên minh và không cần lập quốc thư nội vùng.');
  if (!(await canGovernRegionDiplomacy(req.user, sourceRegion))) throw new AppError(403, 'Chỉ Thiên tử, Quản trò hoặc Vương của vùng mới được quyết định bang giao vùng.');
  const payload = { quanHe: parsed.data.quanHe, choMuonQuan: parsed.data.quanHe === 'DONG_MINH' && parsed.data.choMuonQuan, ghiChu: parsed.data.ghiChu };
  await prisma.$transaction([
    prisma.quanHeVung.upsert({ where: { vungNguon_vungDich: { vungNguon: sourceRegion, vungDich: parsed.data.vungDich } }, update: { ...payload, nguoiCapNhatId: req.user.id }, create: { vungNguon: sourceRegion, vungDich: parsed.data.vungDich, ...payload, nguoiCapNhatId: req.user.id } }),
    prisma.quanHeVung.upsert({ where: { vungNguon_vungDich: { vungNguon: parsed.data.vungDich, vungDich: sourceRegion } }, update: { ...payload, nguoiCapNhatId: req.user.id }, create: { vungNguon: parsed.data.vungDich, vungDich: sourceRegion, ...payload, nguoiCapNhatId: req.user.id } }),
    prisma.eventLog.create({ data: { thanhId: city.id, loai: 'NGOAI_GIAO_VUNG', tieuDe: `${parsed.data.quanHe === 'DONG_MINH' ? 'Kết minh' : parsed.data.quanHe === 'THU_DICH' ? 'Tuyên địch' : 'Lập quan hệ trung lập'} với ${regionName(parsed.data.vungDich)}`, noiDung: parsed.data.ghiChu || 'Sứ giả đại diện hai vùng đã xác nhận quốc thư.', mucDo: parsed.data.quanHe === 'THU_DICH' ? 'warning' : 'info', visibility: 'PUBLIC', ngayTheGioi: city.ngayHienTai, metadata: { vungNguon: sourceRegion, vungDich: parsed.data.vungDich } } }),
  ]);
  res.json({ message: `Quan hệ ${regionName(sourceRegion)} – ${regionName(parsed.data.vungDich)} đã được đồng bộ hai chiều.` });
}

export const militaryConstants = { unitTypes, weatherTypes, formationTypes, missionTypes };
