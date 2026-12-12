import prisma from '../config/prisma.js';
import { battlefieldBlocks, calculateBattleOdds, calculateMarch, campaignSupplyPlan, evaluateDeputySynergy, FORMATION_SCHOOLS, formationLayout, recommendFormation, resolveBattle, resolveBattleRound, resolveFormationRule, ROUND_SECONDS, suggestFormations, UNIT_RULES } from './military.rules.js';
import { adjustCityGrain, ensureCityEconomy } from './resourceEconomy.service.js';
import { retryWriteConflict } from '../utils/prismaRetry.js';
import { controlledRegion, REGION_CATALOG } from './regionDiplomacy.service.js';
import { marketInventoryBonus } from './market.rules.js';
import { activeStrategicInventory } from './strategicItems.service.js';
import { aggregateArmyByType, armyRowKey, armyRowsToObject, armyStackWhere, parseArmyStackKey } from './armyStack.rules.js';
import { calculateMustering, corpsReadiness, DEFAULT_AUTONOMY_RULES } from './corps.rules.js';
import { calculateMarchFatigue, mergeDepotCargo, presentScoutReport, resupplyMarchFromDepot } from './logisticsIntel.rules.js';
import { ensureCityPopulation } from './population.service.js';
import { markCityOccupied } from './civilUnrest.service.js';
import { calculateDesertion, relationCoordination, splitCasualties } from './militaryPersonnel.rules.js';
import { ensureGeneralRelations, evolveCommandRelationship, generalPolitics, medicalLevel } from './militaryPersonnel.service.js';

const STARTING_ARMY = {
  BO_BINH: 800, THUONG_BINH: 420, CUNG_THU: 360, NO_BINH: 180,
  KY_BINH: 140, KY_XA: 60, THUY_BINH: 0, CONG_THANH: 80, HO_VE: 60,
};

export function armyObject(rows, field = 'soLuong') {
  return armyRowsToObject(rows, field);
}

export function isBattleAidMarch(row) {
  return Boolean(row && row.nhiemVu === 'VIEN_TRO' && !row.tinhTrang?.supplyConvoy);
}

function customFormationMap(rows = []) {
  return Object.fromEntries((rows || []).map((row) => [row.ma, { ma: row.ma, ten: row.ten, maCoSo: row.maCoSo, capDo: row.capDo, yeuCau: row.yeuCau }]));
}

export async function ensureCityMilitary(city, db = prisma) {
  await retryWriteConflict(async () => {
    const currentArmies = await db.daoQuan.findMany({ where: { thanhId: city.id }, select: { binhChung: true } });
    const existingTypes = new Set(currentArmies.map((row) => row.binhChung));
    const missingArmies = Object.keys(UNIT_RULES).filter((binhChung) => !existingTypes.has(binhChung)).map((binhChung) => ({
      thanhId: city.id,
      binhChung,
      soLuong: binhChung === 'THUY_BINH' && city.loaiDiaHinh === 'SONG' ? 260 : STARTING_ARMY[binhChung],
      dangThuThanh: binhChung === 'THUY_BINH' && city.loaiDiaHinh === 'SONG' ? 130 : Math.floor((STARTING_ARMY[binhChung] || 0) * .45),
    }));
    if (missingArmies.length) await db.daoQuan.createMany({ data: missingArmies, skipDuplicates: true });
  });
  if (await db.tuongLinh.count({ where: { thanhId: city.id } }) === 0) {
    await db.tuongLinh.create({
      data: {
        thanhId: city.id,
        ten: city.tenThaiThu || `Hiệu úy ${city.ten}`,
        thongLinh: 52 + city.capDoThanh * 2,
        muuLuoc: 48 + Math.min(20, city.uyTin / 5),
        triLuc: 50 + Math.min(22, city.danY / 4),
        trungThanh: 68 + Math.min(22, city.danY / 5),
        thamVong: 34 + Math.min(28, city.uyTin / 4),
        uyTinQuanDoi: 30 + Math.min(30, city.capDoThanh * 4),
        soTruong: city.loaiDiaHinh === 'SONG' ? 'THUY_BINH' : city.loaiDiaHinh === 'NUI' ? 'CUNG_THU' : 'KY_BINH',
      },
    });
  }
}

export async function militaryDashboard(cityId) {
  let city = await prisma.thanh.findUnique({ where: { id: Number(cityId) } });
  if (!city) return null;
  await ensureCityEconomy(city);
  await ensureCityPopulation(city);
  await ensureCityMilitary(city);
  await ensureGeneralRelations(city.id);
  const sourceRegion = controlledRegion(city);
  const allianceRows = await prisma.quanHeVung.findMany({ where: { vungNguon: sourceRegion, quanHe: 'DONG_MINH' } });
  const alliedRegions = [sourceRegion, ...allianceRows.map((row) => row.vungDich)];
  city = await prisma.thanh.findUnique({
    where: { id: city.id },
    include: {
      phe: true,
      taiNguyen: true,
      congTrinh: true,
      daoQuan: { orderBy: [{ binhChung: 'asc' }, { capDo: 'asc' }] },
      tuongLinh: { orderBy: { thongLinh: 'desc' } },
      nhanTai: { orderBy: [{ dangSong: 'desc' }, { nangLuc: 'desc' }] },
      tranPhapNghienCuu: { orderBy: [{ capDo: 'desc' }, { ten: 'asc' }] },
      vatTuThuThanh: { orderBy: { loai: 'asc' } },
      danCu: true,
      quanDoan: { include: { chuTuong: true, phoTuong: true, quanSu: true, bienChe: { include: { daoQuan: true }, orderBy: [{ viTri: 'asc' }, { uuTien: 'desc' }] } }, orderBy: { createdAt: 'asc' } },
    },
  });
  const battleInclude = { thanhTanCong: { select: { id: true, ten: true, chau: true, vungKiemSoat: true, phe: true } }, thanhPhongThu: { select: { id: true, ten: true, chau: true, vungKiemSoat: true, phe: true } } };
  const [cities, marches, scouts, ownBattles, aidBattles, relations, roads, generals, militaryLogs] = await Promise.all([
    prisma.thanh.findMany({ where: { id: { not: city.id } }, select: { id: true, ten: true, tenThaiThu: true, loaiDiaHinh: true, toaDoX: true, toaDoY: true, trangThaiAnNinh: true, chau: true, vungKiemSoat: true, phe: { select: { id: true, ten: true, mauChinh: true, bieuTuong: true } } }, orderBy: { ten: 'asc' } }),
    prisma.hanhQuan.findMany({ where: { OR: [{ thanhXuatPhatId: city.id }, { thanhDichId: city.id }] }, include: { thanhXuatPhat: { select: { ten: true } }, thanhDich: { select: { ten: true } }, tuongLinh: { select: { ten: true } } }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.baoCaoDoTham.findMany({ where: { thanhXuatPhatId: city.id, sanSangAt: { lte: new Date() } }, include: { thanhMucTieu: { select: { id: true, ten: true, phe: true } } }, orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.tranDanh.findMany({ where: { OR: [{ thanhTanCongId: city.id }, { thanhPhongThuId: city.id }] }, include: battleInclude, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.tranDanh.findMany({ where: { daGuiCauVien: true, trangThai: 'DANG_DIEN_RA', thanhPhongThu: { OR: [{ vungKiemSoat: { in: alliedRegions } }, { chau: { in: alliedRegions } }] } }, include: battleInclude, orderBy: { createdAt: 'desc' }, take: 40 }),
    prisma.quanHeVung.findMany({ where: { vungNguon: sourceRegion }, include: { nguoiCapNhat: { select: { displayName: true } } }, orderBy: { vungDich: 'asc' } }),
    prisma.tuyenDuong.findMany({ where: { OR: [{ thanhAId: city.id }, { thanhBId: city.id }] }, include: { thanhA: { select: { id: true, ten: true } }, thanhB: { select: { id: true, ten: true } } }, orderBy: { createdAt: 'desc' } }),
    generalPolitics(city.id),
    prisma.nhatKyQuanNgu.findMany({ where: { thanhId: city.id }, include: { daoQuan: { select: { binhChung: true, capDo: true } }, tuongLinh: { select: { ten: true } } }, orderBy: { createdAt: 'desc' }, take: 80 }),
  ]);
  city.tuongLinh = generals;
  const battles = filterVisibleMilitaryBattles([...ownBattles, ...aidBattles], city.id, alliedRegions);
  const visibleScouts = scouts.map((row) => presentScoutReport(row));
  const latestIntel = new Map();
  for (const report of visibleScouts) if (!latestIntel.has(report.thanhMucTieuId)) latestIntel.set(report.thanhMucTieuId, report);
  const foggedCities = cities.map((row) => {
    const region = controlledRegion(row); const allied = alliedRegions.includes(region); const report = latestIntel.get(row.id);
    return { ...row, intelligence: allied ? { status: 'DONG_MINH', label: 'Tin đồng minh', visible: true, confidence: 100 } : report ? { status: report.freshness.code, label: report.freshness.label, visible: report.freshness.visible, confidence: report.freshness.confidence, reportId: report.id, mayBeDeception: Boolean(report.noiDung?.intelligence?.mayBeDeception) } : { status: 'CHUA_BIET', label: 'Sương mù chiến tranh', visible: false, confidence: 0 } };
  });
  city.quanDoan = city.quanDoan.map((corps) => { const readiness = corpsReadiness(corps); return { ...corps, quyTacTuXu: { ...DEFAULT_AUTONOMY_RULES, ...(corps.quyTacTuXu || {}) }, readiness, tapKetThuong: calculateMustering({ army: readiness.army, commander: corps.chuTuong, deputy: corps.phoTuong, adviser: corps.quanSu, buildings: city.congTrinh, city }), tapKetKhan: calculateMustering({ army: readiness.army, commander: corps.chuTuong, deputy: corps.phoTuong, adviser: corps.quanSu, buildings: city.congTrinh, city, urgency: 'KHAN_CAP' }) }; });
  return { city, cities: foggedCities, marches, scouts: visibleScouts.slice(0, 12), battles, relations, roads, militaryLogs, regions: REGION_CATALOG, sourceRegion };
}

export function filterVisibleMilitaryBattles(rows, cityId, alliedRegions, limit = 20) {
  const allied = new Set(alliedRegions);
  const unique = new Map();
  for (const battle of rows) {
    const isOwnBattle = battle.thanhTanCongId === cityId || battle.thanhPhongThuId === cityId;
    const defenderRegion = battle.thanhPhongThu ? controlledRegion(battle.thanhPhongThu) : null;
    if (isOwnBattle || (battle.daGuiCauVien && allied.has(defenderRegion))) unique.set(battle.id, battle);
  }
  return [...unique.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, limit);
}

export async function allianceHistory(cityId) {
  const city = await prisma.thanh.findUnique({ where: { id: Number(cityId) }, select: { id: true, chau: true, vungKiemSoat: true } });
  if (!city) return null;
  const sourceRegion = controlledRegion(city);
  // Dùng index (visibility, createdAt), giới hạn tập gần nhất rồi mới lọc JSON.
  // Không quét toàn bộ EventLog trong API tải chính của trang Quân sự.
  const recentPublicEvents = await prisma.eventLog.findMany({
    where: { visibility: 'PUBLIC' },
    select: { id: true, loai: true, tieuDe: true, noiDung: true, metadata: true, ngayTheGioi: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: 400,
  });
  return filterAllianceHistory(recentPublicEvents, sourceRegion);
}

export function filterAllianceHistory(events, sourceRegion, limit = 12) {
  return events.filter((event) => event.loai === 'NGOAI_GIAO_VUNG' && (event.metadata?.vungNguon === sourceRegion || event.metadata?.vungDich === sourceRegion)).slice(0, limit);
}

export async function createMarch({ city, target, commander, deputy, adviser, mission, units, food, note, routeStrategy = 'NHANH_NHAT', roadBonus = 0, routePlan, logistics, corpsId = null, urgency = 'BINH_THUONG', autonomyRules = DEFAULT_AUTONOMY_RULES }, db = prisma) {
  const hasRelay = city.congTrinh?.some((item) => item.loai === 'DICH_TRAM' && item.capDo > 0);
  const strategicFactor = routeStrategy === 'AN_TOAN' ? -.08 : routeStrategy === 'PHUC_KICH' ? -.16 : 0;
  const averageRoadBonus = routePlan?.segments?.length ? routePlan.segments.reduce((sum, row) => sum + Number(row.tocDoBonus || 0), 0) / routePlan.segments.length : roadBonus;
  const march = calculateMarch(city, target, units, target.loaiDiaHinh, hasRelay, Math.max(0, averageRoadBonus + strategicFactor));
  if (routePlan?.distance) { march.distance = routePlan.distance; march.hours = routePlan.distance / Math.max(1, march.speed); march.route = routePlan.cities.map((row) => row.ten).join(' → '); }
  const now = new Date();
  const mustering = calculateMustering({ army: units, commander, deputy, adviser, buildings: city.congTrinh || [], city, urgency });
  const departureAt = new Date(now.getTime() + mustering.hours * 3_600_000);
  return db.hanhQuan.create({
    data: {
      thanhXuatPhatId: city.id,
      thanhDichId: target.id,
      tuongLinhId: commander?.id,
      quanDoanId: corpsId,
      nhiemVu: mission,
      trangThai: 'CHUAN_BI',
      quanSo: units,
      luongThao: food,
      khoangCach: march.distance,
      tocDo: march.speed,
      tuyenDuong: march.route,
      ghiChu: note,
      chienLuocTuyen: routeStrategy,
      loTrinh: routePlan,
      quanNhu: logistics,
      tinhTrang: { siKhi: Math.max(30, 72 - mustering.moralePenalty), sucKhoe: 94, tiLeBenh: 0, nguyCoCuopLuong: Number(routePlan?.danger || 0), tapKet: mustering, quyTacTuXu: autonomyRules, urgency },
      khoiHanhAt: departureAt,
      denNoiAt: new Date(departureAt.getTime() + march.hours * 3_600_000),
    },
  });
}

export async function processDueInfrastructure() {
  const now = new Date();
  const [roads, trenches] = await Promise.all([
    prisma.tuyenDuong.updateMany({ where: { trangThai: 'DANG_XAY', hoanThanhAt: { lte: now } }, data: { trangThai: 'MO' } }),
    prisma.thanh.findMany({ where: { haoHoanThanhAt: { lte: now } }, select: { id: true, haoPhongThu: true, phongThu: true } }),
  ]);
  for (const city of trenches) await prisma.thanh.update({ where: { id: city.id }, data: { haoPhongThu: Math.min(10, city.haoPhongThu + 1), phongThu: Math.min(200, city.phongThu + 10), haoHoanThanhAt: null } });
  return { roadsOpened: roads.count, trenchesCompleted: trenches.length };
}

export async function createBattleFromCities({
  attackerCity, defenderCity, reason, weather, attackerFormation, defenderFormation, adminMode = false,
  attackerUnits, attackerFood, attackerCommanderId, attackerCorps = null, musteringUrgency = 'BINH_THUONG', reserveExpedition = false, skipEnsure = false, routePlan, logistics,
}, db = prisma) {
  if (!skipEnsure) await Promise.all([ensureCityMilitary(attackerCity, db), ensureCityMilitary(defenderCity, db)]);
  const now = new Date();
  const [attackerRows, defenderRows, selectedCommander, defaultAttackerCommander, defenderCommander, attackerAidRowsRaw, defenderAidRowsRaw, attackerCommandRelation, attackerCustomFormations, defenderCustomFormations] = await Promise.all([
    db.daoQuan.findMany({ where: { thanhId: attackerCity.id } }),
    db.daoQuan.findMany({ where: { thanhId: defenderCity.id } }),
    attackerCommanderId ? db.tuongLinh.findFirst({ where: { id: attackerCommanderId, thanhId: attackerCity.id, dangSong: true } }) : null,
    db.tuongLinh.findFirst({ where: { thanhId: attackerCity.id, dangSong: true }, orderBy: { thongLinh: 'desc' } }),
    db.tuongLinh.findFirst({ where: { thanhId: defenderCity.id, dangSong: true }, orderBy: { thongLinh: 'desc' } }),
    db.hanhQuan.findMany({ where: { thanhDichId: attackerCity.id, nhiemVu: 'VIEN_TRO', OR: [{ trangThai: 'DA_DEN' }, { trangThai: 'DANG_DI', denNoiAt: { lte: now } }] } }),
    db.hanhQuan.findMany({ where: { thanhDichId: defenderCity.id, nhiemVu: 'VIEN_TRO', OR: [{ trangThai: 'DA_DEN' }, { trangThai: 'DANG_DI', denNoiAt: { lte: now } }] } }),
    attackerCorps?.chuTuongId && attackerCorps?.phoTuongId ? db.quanHeTuongLinh.findFirst({ where: { OR: [{ tuongAId: attackerCorps.chuTuongId, tuongBId: attackerCorps.phoTuongId }, { tuongAId: attackerCorps.phoTuongId, tuongBId: attackerCorps.chuTuongId }] } }) : null,
    db.tranPhapThanh.findMany({ where: { thanhId: attackerCity.id } }),
    db.tranPhapThanh.findMany({ where: { thanhId: defenderCity.id } }),
  ]);
  const attackerAidRows = attackerAidRowsRaw.filter(isBattleAidMarch);
  const defenderAidRows = defenderAidRowsRaw.filter(isBattleAidMarch);
  const attackerCustomMap = customFormationMap(attackerCustomFormations);
  const defenderCustomMap = customFormationMap(defenderCustomFormations);
  const attackerCommander = selectedCommander || defaultAttackerCommander;
  const [attackerStrategic, defenderStrategic] = await Promise.all([activeStrategicInventory(attackerCity.id, db), activeStrategicInventory(defenderCity.id, db)]);
  const combineAid = (rows) => rows.reduce((all, row) => { for (const [type, amount] of Object.entries(row.quanSo || {})) all[type] = (all[type] || 0) + amount; return all; }, {});
  const attackerAid = combineAid(attackerAidRows);
  const defenderAid = combineAid(defenderAidRows);
  const attackerArmy = attackerUnits || armyRowsToObject(attackerRows.map((row) => ({ ...row, available: Math.max(0, row.soLuong - row.dangThuThanh) })), 'available');
  const defenderArmy = armyObject(defenderRows, 'dangThuThanh');
  const weighted = (rows, army, field, fallback) => {
    const total = Object.values(army).reduce((sum, amount) => sum + Number(amount || 0), 0);
    if (!total) return fallback;
    return Math.round(rows.reduce((sum, row) => sum + Number(army[armyRowKey(row)] ?? army[row.binhChung] ?? 0) * Number(row[field] || fallback), 0) / total);
  };
  const selectedRows = attackerRows.filter((row) => Number(attackerArmy[armyRowKey(row)] ?? attackerArmy[row.binhChung] ?? 0) > 0);
  const attackerByType = aggregateArmyByType(attackerArmy);
  const mustering = reserveExpedition ? calculateMustering({ army: attackerArmy, commander: attackerCommander, deputy: attackerCorps?.phoTuong, adviser: attackerCorps?.quanSu, buildings: attackerCity.congTrinh || [], city: attackerCity, urgency: musteringUrgency }) : { hours: 0, moralePenalty: 0, equipmentPenalty: 0 };
  const attackerSiege = Number(attackerByType.CONG_THANH || 0) > 0; const attackerRanged = Number(attackerByType.CUNG_THU || 0) + Number(attackerByType.NO_BINH || 0) + Number(attackerByType.KY_XA || 0) > 0;
  const strategicScore = (assets, side) => marketInventoryBonus(assets.rows, 'battleEquipment') + (side === 'ATTACK' && attackerSiege ? marketInventoryBonus(assets.rows, 'siegeEquipment') : 0) + (side === 'ATTACK' && attackerRanged ? marketInventoryBonus(assets.rows, 'rangedEquipment') : 0) + marketInventoryBonus(assets.rows, 'weatherResistance') - marketInventoryBonus(assets.rows, 'battleEquipmentPenalty');
  const strategicMorale = (assets) => marketInventoryBonus(assets.rows, 'battleMorale') - marketInventoryBonus(assets.rows, 'moralePenalty');
  const input = {
    terrain: defenderCity.loaiDiaHinh,
    weather,
    attackerFormation,
    defenderFormation,
    attacker: { army: attackerArmy, aid: attackerAid, customFormations: attackerCustomMap, tier: Math.max(1, ...selectedRows.map((x) => x.capDo)), elite: weighted(attackerRows, attackerArmy, 'tinhNhue', 35), morale: weighted(attackerRows, attackerArmy, 'siKhi', 70) + strategicMorale(attackerStrategic) - mustering.moralePenalty, equipment: weighted(attackerRows, attackerArmy, 'trangBi', 60) + strategicScore(attackerStrategic, 'ATTACK') - mustering.equipmentPenalty, commander: { leadership: attackerCommander?.thongLinh, tactics: Number(attackerCommander?.muuLuoc || 55) + marketInventoryBonus(attackerStrategic.rows, 'tactics'), intel: Number(attackerCommander?.triLuc || 55), mastery: attackerCommander?.thanhThao || {}, adviserSkill: Number(attackerCorps?.quanSu?.nangLuc || 0), loyalty: attackerCommander?.trungThanh, ambition: attackerCommander?.thamVong, prestige: attackerCommander?.uyTinQuanDoi, relationship: attackerCommandRelation, coordinationFactor: relationCoordination(attackerCommandRelation ? [attackerCommandRelation] : []).factor }, food: attackerFood ?? attackerCity.khoLuong, commanderId: attackerCommander?.id, commanderName: attackerCommander?.ten, deputyId: attackerCorps?.phoTuongId, strategicItems: attackerStrategic.rows.filter((row) => row.hieuUng?.battleEquipment || row.hieuUng?.siegeEquipment || row.hieuUng?.battleMorale || row.hieuUng?.weatherResistance).map((row) => row.ten) },
    defender: { army: defenderArmy, aid: defenderAid, customFormations: defenderCustomMap, tier: Math.max(1, ...defenderRows.map((x) => x.capDo)), elite: weighted(defenderRows, defenderArmy, 'tinhNhue', 35), morale: weighted(defenderRows, defenderArmy, 'siKhi', 70) + strategicMorale(defenderStrategic), equipment: weighted(defenderRows, defenderArmy, 'trangBi', 60) + strategicScore(defenderStrategic, 'DEFEND'), commander: { leadership: defenderCommander?.thongLinh, tactics: Number(defenderCommander?.muuLuoc || 55) + marketInventoryBonus(defenderStrategic.rows, 'tactics'), intel: Number(defenderCommander?.triLuc || 55), mastery: defenderCommander?.thanhThao || {}, loyalty: defenderCommander?.trungThanh, ambition: defenderCommander?.thamVong, prestige: defenderCommander?.uyTinQuanDoi }, food: defenderCity.khoLuong, fortification: defenderCity.phongThu + Number(defenderCity.haoPhongThu || 0) * 10, trenchLevel: defenderCity.haoPhongThu || 0, commanderId: defenderCommander?.id, commanderName: defenderCommander?.ten, strategicItems: defenderStrategic.rows.filter((row) => row.hieuUng?.battleEquipment || row.hieuUng?.battleMorale || row.hieuUng?.weatherResistance).map((row) => row.ten) },
  };
  const odds = calculateBattleOdds(input);
  const siegeCount = Number(attackerByType.CONG_THANH || 0);
  const attackerBaseFormation = resolveFormationRule(attackerFormation, attackerCustomMap)?.baseCode || attackerFormation;
  const defenderBaseFormation = resolveFormationRule(defenderFormation, defenderCustomMap)?.baseCode || defenderFormation;
  const isSiege = attackerBaseFormation === 'VAY_HAM' || defenderBaseFormation === 'CO_THU';
  const preparationHours = isSiege ? Math.min(12, Math.max(1.5, 1.5 + defenderCity.phongThu / 55 - siegeCount / 900)) : .25;
  const marchPlan = calculateMarch(attackerCity, defenderCity, attackerArmy);
  if (routePlan?.distance) { marchPlan.distance = routePlan.distance; marchPlan.hours = routePlan.distance / Math.max(1, marchPlan.speed); marchPlan.route = routePlan.cities.map((row) => row.ten).join(' → '); }
  const travelHours = reserveExpedition ? marchPlan.hours : 0;
  const departureAt = new Date(now.getTime() + mustering.hours * 3_600_000);
  const arrivalAt = new Date(departureAt.getTime() + travelHours * 3_600_000);
  const assaultAt = new Date(arrivalAt.getTime() + preparationHours * 3_600_000);
  const campaignMarch = reserveExpedition ? await db.hanhQuan.create({
    data: {
      thanhXuatPhatId: attackerCity.id,
      thanhDichId: defenderCity.id,
      tuongLinhId: attackerCommander?.id,
      quanDoanId: attackerCorps?.id,
      nhiemVu: 'CONG_THANH',
      trangThai: 'CHUAN_BI',
      quanSo: attackerArmy,
      luongThao: attackerFood,
      khoangCach: marchPlan.distance,
      tocDo: marchPlan.speed,
      tuyenDuong: marchPlan.route,
      ghiChu: `Đại quân tiến tới ${defenderCity.ten}: ${reason}`,
      loTrinh: routePlan,
      quanNhu: logistics,
      tinhTrang: { siKhi: Math.max(30, 74 - mustering.moralePenalty), sucKhoe: 95, tiLeBenh: 0, nguyCoCuopLuong: Number(routePlan?.danger || 0), tapKet: mustering, mucDoTapKet: musteringUrgency, quyTacTuXu: { ...DEFAULT_AUTONOMY_RULES, ...(attackerCorps?.quyTacTuXu || {}) } },
      khoiHanhAt: departureAt,
      denNoiAt: arrivalAt,
    },
  }) : null;
  return db.tranDanh.create({
    data: {
      ten: `${attackerCity.ten} tiến công ${defenderCity.ten}`,
      thanhTanCongId: attackerCity.id,
      thanhPhongThuId: defenderCity.id,
      lyDo: reason,
      diaHinh: defenderCity.loaiDiaHinh,
      thoiTiet: weather,
      tranDiaTanCong: attackerFormation,
      tranDiaPhongThu: defenderFormation,
      trangThai: 'DANG_DIEN_RA',
      cheDo: adminMode ? 'ADMIN_CHON' : 'NGAU_NHIEN',
      lucLuongTanCong: input.attacker,
      lucLuongPhongThu: input.defender,
      vienTroTanCong: Object.keys(attackerAid).length ? attackerAid : undefined,
      vienTroPhongThu: Object.keys(defenderAid).length ? defenderAid : undefined,
      luongThaoTanCong: attackerFood ?? attackerCity.khoLuong,
      luongThaoPhongThu: defenderCity.khoLuong,
      tiLeTanCong: odds.attackerChance,
      diemTanCong: odds.attacker.score,
      diemPhongThu: odds.defender.score,
      giaiDoan: mustering.hours > 0 ? 'CHUAN_BI' : travelHours > 0 ? 'HANH_QUAN' : isSiege ? 'VAY_HAM' : 'DAN_QUAN',
      congKichAt: assaultAt,
      thoiGianChuanBiGio: Math.round((preparationHours + mustering.hours) * 10) / 10,
      thoiGianHanhQuanGio: Math.round(travelHours * 10) / 10,
      lucLuongDaXuatPhat: reserveExpedition,
      hanhQuanTanCongId: campaignMarch?.id,
      hiepHienTai: 0,
      hiepToiDa: 24,
      hiepKetThucAt: assaultAt,
      phuongAnTanCong: { formation: attackerFormation, tactic: 'THAM_DO', commanderId: attackerCommander?.id, commanderName: attackerCommander?.ten, source: 'AI' },
      phuongAnPhongThu: { formation: defenderFormation, tactic: 'GIU_TRAN', commanderId: defenderCommander?.id, commanderName: defenderCommander?.ten, source: 'AI' },
      tinhTrangCongThanh: { wallIntegrity: Math.min(180, Number(defenderCity.doBenTuongThanh || 100) + Number(defenderCity.capTuongThanh || 1) * 5), gateIntegrity: 100, defenses: [] },
      tieuHaoTichLuy: { attacker: 0, defender: 0, attackerDeserters: 0, defenderDeserters: 0, attackerFood: 0, defenderFood: 0 },
      tinhTrangDoanhTrai: { active: false, level: 0, woodSpent: 0, guard: 0, lastRaidedAt: null },
    },
  });
}

export async function finishBattle(battle, forcedWinner, adjudicator) {
  const collectAid = async (cityId) => {
    if (!cityId) return { rows: [], army: {} };
    const rows = (await prisma.hanhQuan.findMany({ where: { thanhDichId: cityId, nhiemVu: 'VIEN_TRO', OR: [{ trangThai: 'DA_DEN' }, { trangThai: 'DANG_DI', denNoiAt: { lte: new Date() } }] } })).filter(isBattleAidMarch);
    const army = rows.reduce((all, row) => { for (const [type, amount] of Object.entries(row.quanSo || {})) all[type] = (all[type] || 0) + Number(amount); return all; }, {});
    return { rows, army };
  };
  const [attackerAidBundle, defenderAidBundle, latestDefenderRows, attackerCare, defenderCare, worldRow] = await Promise.all([
    collectAid(battle.thanhTanCongId),
    collectAid(battle.thanhPhongThuId),
    battle.thanhPhongThuId ? prisma.daoQuan.findMany({ where: { thanhId: battle.thanhPhongThuId } }) : [],
    battle.thanhTanCongId ? prisma.thanh.findUnique({ where: { id: battle.thanhTanCongId }, include: { congTrinh: true, taiNguyen: true } }) : null,
    battle.thanhPhongThuId ? prisma.thanh.findUnique({ where: { id: battle.thanhPhongThuId }, include: { congTrinh: true, taiNguyen: true } }) : null,
    prisma.worldState.findUnique({ where: { id: 1 }, select: { ngayHienTai: true } }),
  ]);
  const latestAttackerAid = attackerAidBundle.army;
  const latestDefenderAid = defenderAidBundle.army;
  const worldDay = Number(worldRow?.ngayHienTai || battle.thanhPhongThu?.ngayHienTai || battle.thanhTanCong?.ngayHienTai || 1);
  const latestDefenderArmy = latestDefenderRows.length ? armyObject(latestDefenderRows, 'dangThuThanh') : battle.lucLuongPhongThu.army;
  const input = {
    terrain: battle.diaHinh,
    weather: battle.thoiTiet,
    attackerFormation: battle.tranDiaTanCong,
    defenderFormation: battle.tranDiaPhongThu,
    attacker: { ...battle.lucLuongTanCong, aid: latestAttackerAid },
    defender: { ...battle.lucLuongPhongThu, army: latestDefenderArmy, aid: latestDefenderAid },
  };
  const result = resolveBattle(input, forcedWinner);
  const accumulated = battle.tieuHaoTichLuy || {};
  const foughtByRounds = Number(battle.hiepHienTai || 0) > 0;
  if (foughtByRounds) {
    result.casualties.attacker = Math.min(result.attacker.total, Number(accumulated.attacker || 0));
    result.casualties.defender = Math.min(result.defender.total, Number(accumulated.defender || 0));
  } else {
    result.casualties.attacker = Math.min(result.attacker.total, result.casualties.attacker + Number(accumulated.attacker || 0));
    result.casualties.defender = Math.min(result.defender.total, result.casualties.defender + Number(accumulated.defender || 0));
  }
  const medicineCoverage = (city, casualties) => Math.min(1, Number(city?.taiNguyen?.find((row) => row.loai === 'DUOC_LIEU')?.soLuong || 0) * 12 / Math.max(1, casualties));
  const personnelLosses = {
    attacker: { ...splitCasualties(result.casualties.attacker, { medicalLevel: medicalLevel(attackerCare?.congTrinh), medicineCoverage: medicineCoverage(attackerCare, result.casualties.attacker), morale: input.attacker.morale, victory: result.winner === 'TAN_CONG' }), deserters: Math.min(result.attacker.total - result.casualties.attacker, Number(accumulated.attackerDeserters || 0)) },
    defender: { ...splitCasualties(result.casualties.defender, { medicalLevel: medicalLevel(defenderCare?.congTrinh), medicineCoverage: medicineCoverage(defenderCare, result.casualties.defender), morale: input.defender.morale, victory: result.winner === 'PHONG_THU' }), deserters: Math.min(result.defender.total - result.casualties.defender, Number(accumulated.defenderDeserters || 0)) },
  };
  const attackerName = battle.thanhTanCong?.ten || 'Phe công';
  const defenderName = battle.thanhPhongThu?.ten || 'Phe thủ';
  const winnerName = result.winner === 'TAN_CONG' ? attackerName : defenderName;
  return prisma.$transaction(async (tx) => {
    const allocateExact = (capacities, wanted) => {
      const keys = Object.keys(capacities); const total = keys.reduce((sum, key) => sum + capacities[key], 0); const target = Math.min(total, Math.max(0, Math.floor(wanted))); const output = Object.fromEntries(keys.map((key) => [key, 0]));
      const ranked = keys.map((key) => { const ideal = target * capacities[key] / Math.max(1, total); const base = Math.min(capacities[key], Math.floor(ideal)); output[key] = base; return { key, fraction: ideal - base }; }).sort((a, b) => b.fraction - a.fraction);
      let left = target - Object.values(output).reduce((sum, value) => sum + value, 0); for (const item of ranked) { const add = Math.min(capacities[item.key] - output[item.key], left); output[item.key] += add; left -= add; if (!left) break; }
      return output;
    };
    const allocatePersonnel = (army, breakdown) => {
      const capacities = Object.fromEntries(Object.entries(army || {}).map(([key, amount]) => [key, Math.max(0, Number(amount) || 0)])); const dead = allocateExact(capacities, breakdown.dead); const afterDead = Object.fromEntries(Object.keys(capacities).map((key) => [key, capacities[key] - dead[key]])); const wounded = allocateExact(afterDead, breakdown.wounded); const afterWounded = Object.fromEntries(Object.keys(capacities).map((key) => [key, afterDead[key] - wounded[key]])); const deserters = allocateExact(afterWounded, breakdown.deserters); return Object.fromEntries(Object.keys(capacities).map((key) => [key, { dead: dead[key], wounded: wounded[key], deserters: deserters[key], total: dead[key] + wounded[key] + deserters[key] }]));
    };
    const applyLosses = async (cityId, army, breakdown, defender = false) => {
      const allocations = allocatePersonnel(army, breakdown);
      for (const [stackKey, allocation] of Object.entries(allocations)) {
        if (!allocation.total) continue;
        let row = await tx.daoQuan.findUnique({ where: armyStackWhere(cityId, stackKey) });
        if (!row && !String(stackKey).includes('@')) row = await tx.daoQuan.findFirst({ where: { thanhId: cityId, binhChung: stackKey }, orderBy: { capDo: 'desc' } });
        if (!row) continue;
        const actualTotal = Math.min(row.soLuong, allocation.total); const actualWounded = Math.min(allocation.wounded, actualTotal); const actualDeserters = Math.min(allocation.deserters, actualTotal - actualWounded); const actualDead = actualTotal - actualWounded - actualDeserters;
        await tx.daoQuan.update({ where: { id: row.id }, data: { soLuong: { decrement: actualTotal }, thuongBinh: { increment: actualWounded }, tuTranTichLuy: { increment: actualDead }, daoNguTichLuy: { increment: actualDeserters }, ...(defender ? { dangThuThanh: { decrement: Math.min(row.dangThuThanh, actualTotal) } } : {}), tinhNhue: { increment: 1 }, siKhi: { decrement: Math.min(8, Math.max(0, row.siKhi - 1)) } } });
        await tx.bienCheQuanDoan.updateMany({ where: { daoQuanId: row.id, soLuong: { gt: Math.max(0, row.soLuong - actualTotal) } }, data: { soLuong: Math.max(0, row.soLuong - actualTotal) } });
        await tx.nhatKyQuanNgu.create({ data: { thanhId: cityId, daoQuanId: row.id, loai: 'TON_THAT_TRAN_DANH', noiDung: `${row.binhChung} cấp ${row.capDo}: ${actualDead} tử trận, ${actualWounded} thương binh, ${actualDeserters} đào ngũ.`, bienDong: { battleId: battle.id, dead: actualDead, wounded: actualWounded, deserters: actualDeserters }, ngayTheGioi: battle.thanhPhongThu?.ngayHienTai || battle.thanhTanCong?.ngayHienTai || 1 } });
      }
    };
    const returnExpedition = async () => {
      const allocations = allocatePersonnel(input.attacker.army, personnelLosses.attacker);
      const expeditionState = battle.hanhQuanTanCongId ? await tx.hanhQuan.findUnique({ where: { id: battle.hanhQuanTanCongId }, select: { tinhTrang: true } }) : null;
      for (const [stackKey, amount] of Object.entries(input.attacker.army || {})) {
        const { binhChung, capDo } = parseArmyStackKey(stackKey, battle.lucLuongTanCong?.tier || 1);
        const allocation = allocations[stackKey] || { dead: 0, wounded: 0, deserters: 0, total: 0 };
        const survivors = Math.max(0, Number(amount) - allocation.total);
        const roadWounded = Math.round(Number(expeditionState?.tinhTrang?.thuongBinhDuong || 0) * Number(amount) / Math.max(1, result.attacker.total)); const roadDead = Math.round(Number(expeditionState?.tinhTrang?.tuTranDuong || 0) * Number(amount) / Math.max(1, result.attacker.total)); const roadDeserters = Math.round(Number(expeditionState?.tinhTrang?.daoNguDuong || 0) * Number(amount) / Math.max(1, result.attacker.total));
        await tx.daoQuan.upsert({
          where: { thanhId_binhChung_capDo: { thanhId: battle.thanhTanCongId, binhChung, capDo } },
          update: { soLuong: { increment: survivors }, thuongBinh: { increment: allocation.wounded + roadWounded }, tuTranTichLuy: { increment: allocation.dead + roadDead }, daoNguTichLuy: { increment: allocation.deserters + roadDeserters }, tinhNhue: { increment: 1 }, siKhi: { decrement: Math.min(8, result.winner === 'TAN_CONG' ? 0 : 5) } },
          create: { thanhId: battle.thanhTanCongId, binhChung, capDo, soLuong: survivors, thuongBinh: allocation.wounded + roadWounded, tuTranTichLuy: allocation.dead + roadDead, daoNguTichLuy: allocation.deserters + roadDeserters, tinhNhue: 36, siKhi: result.winner === 'TAN_CONG' ? 72 : 62 },
        });
      }
      if (battle.hanhQuanTanCongId) {
        const expedition = await tx.hanhQuan.findUnique({ where: { id: battle.hanhQuanTanCongId }, select: { quanDoanId: true } });
        await tx.hanhQuan.updateMany({ where: { id: battle.hanhQuanTanCongId }, data: { trangThai: 'HOAN_TAT', luongThao: 0 } });
        if (expedition?.quanDoanId) {
          const allocations = await tx.bienCheQuanDoan.findMany({ where: { quanDoanId: expedition.quanDoanId }, include: { daoQuan: true } });
          for (const allocation of allocations) if (allocation.soLuong > allocation.daoQuan.soLuong) await tx.bienCheQuanDoan.update({ where: { id: allocation.id }, data: { soLuong: allocation.daoQuan.soLuong } });
          await tx.bienCheQuanDoan.deleteMany({ where: { quanDoanId: expedition.quanDoanId, soLuong: 0 } });
          await tx.quanDoan.update({ where: { id: expedition.quanDoanId }, data: { trangThai: 'DONG_QUAN', lenhCho: null, tapKetBatDauAt: null, sanSangAt: null, phoiHop: { increment: 2 } } });
        }
      }
      const unusedFood = Math.max(0, Number(battle.luongThaoTanCong || 0) - Number(accumulated.attackerFood || 0));
      if (unusedFood) await adjustCityGrain(tx, battle.thanhTanCongId, unusedFood);
    };
    const settleAidMarches = async (aidRows, sideLossRate, victory) => {
      for (const march of aidRows) {
        const lossFactor = Math.min(.65, Math.max(0, sideLossRate * .75));
        for (const [stackKey, amountValue] of Object.entries(march.quanSo || {})) {
          const amount = Math.max(0, Number(amountValue) || 0);
          if (!amount) continue;
          const { binhChung, capDo } = parseArmyStackKey(stackKey);
          const lost = Math.round(amount * lossFactor);
          const wounded = Math.round(lost * .55);
          const dead = lost - wounded;
          const survivors = Math.max(0, amount - lost);
          await tx.daoQuan.upsert({
            where: { thanhId_binhChung_capDo: { thanhId: march.thanhXuatPhatId, binhChung, capDo } },
            update: { soLuong: { increment: survivors }, thuongBinh: { increment: wounded }, tuTranTichLuy: { increment: dead }, tinhNhue: { increment: 1 }, siKhi: { decrement: victory ? 0 : 4 } },
            create: { thanhId: march.thanhXuatPhatId, binhChung, capDo, soLuong: survivors, thuongBinh: wounded, tuTranTichLuy: dead, tinhNhue: 34, siKhi: victory ? 72 : 64 },
          });
        }
        const unusedAidFood = Math.round(Number(march.luongThao || 0) * .35);
        if (unusedAidFood > 0) await adjustCityGrain(tx, march.thanhXuatPhatId, unusedAidFood);
        await tx.hanhQuan.update({ where: { id: march.id }, data: { trangThai: 'HOAN_TAT', luongThao: 0, ghiChu: `${march.ghiChu || ''} · Đã kết thúc viện trợ trận #${battle.id} và hồi quân về thành.` } });
        if (march.quanDoanId) await tx.quanDoan.update({ where: { id: march.quanDoanId }, data: { trangThai: 'DONG_QUAN', lenhCho: null, tapKetBatDauAt: null, sanSangAt: null } });
      }
    };
    if (battle.thanhTanCongId) {
      if (battle.lucLuongDaXuatPhat) await returnExpedition();
      else await applyLosses(battle.thanhTanCongId, input.attacker.army, personnelLosses.attacker, false);
    }
    if (battle.thanhPhongThuId) await applyLosses(battle.thanhPhongThuId, input.defender.army, personnelLosses.defender, true);
    await settleAidMarches(attackerAidBundle.rows, result.casualties.attacker / Math.max(1, result.attacker.total), result.winner === 'TAN_CONG');
    await settleAidMarches(defenderAidBundle.rows, result.casualties.defender / Math.max(1, result.defender.total), result.winner === 'PHONG_THU');
    const winnerCityId = result.winner === 'TAN_CONG' ? battle.thanhTanCongId : battle.thanhPhongThuId;
    const loserCityId = result.winner === 'TAN_CONG' ? battle.thanhPhongThuId : battle.thanhTanCongId;
    const capturedEquipment = [];
    if (winnerCityId && loserCityId) {
      const loserStock = await tx.khoQuanKhi.findMany({ where: { thanhId: loserCityId, soLuong: { gt: 0 } } });
      for (const item of loserStock) {
        const captured = Math.min(item.soLuong, Math.floor(item.soLuong * (.03 + Math.random() * .07)));
        if (!captured) continue;
        await tx.khoQuanKhi.update({ where: { id: item.id }, data: { soLuong: { decrement: captured } } });
        await tx.khoQuanKhi.upsert({ where: { thanhId_ma: { thanhId: winnerCityId, ma: item.ma } }, update: { soLuong: { increment: captured } }, create: { thanhId: winnerCityId, ma: item.ma, ten: item.ten, nhom: item.nhom, soLuong: captured, chatLuong: item.chatLuong, doHiem: item.doHiem, hieuUng: item.hieuUng } });
        capturedEquipment.push({ ma: item.ma, ten: item.ten, soLuong: captured });
      }
    }
    const updated = await tx.tranDanh.update({
      where: { id: battle.id },
      data: {
        trangThai: 'DA_KET_THUC',
        cheDo: forcedWinner ? 'ADMIN_CHON' : 'NGAU_NHIEN',
        ketQua: result.winner,
        pheThang: winnerName,
        cuonNgauNhien: result.randomRoll,
        tiLeTanCong: result.attackerChance,
        diemTanCong: result.attacker.score,
        diemPhongThu: result.defender.score,
        baoCao: { reason: result.reason, upset: result.upset, casualties: result.casualties, personnelLosses, capturedEquipment, factors: { attacker: result.attacker.factors, defender: result.defender.factors } },
        vienTroTanCong: latestAttackerAid,
        vienTroPhongThu: latestDefenderAid,
        adminCanThiep: Boolean(forcedWinner),
        nguoiPhanXu: adjudicator || 'Hệ thống',
        ketThucAt: new Date(),
        giaiDoan: 'DA_KET_THUC',
      },
    });
    await tx.eventLog.create({ data: { thanhId: battle.thanhPhongThuId, loai: 'TRAN_DANH', tieuDe: `${winnerName} thắng trận`, noiDung: `${battle.ten}: ${result.reason}. Phe công ${personnelLosses.attacker.dead} tử trận, ${personnelLosses.attacker.wounded} bị thương, ${personnelLosses.attacker.deserters} đào ngũ; phe thủ ${personnelLosses.defender.dead} tử trận, ${personnelLosses.defender.wounded} bị thương, ${personnelLosses.defender.deserters} đào ngũ.`, mucDo: result.upset ? 'warning' : 'info', visibility: 'PUBLIC', ngayTheGioi: worldDay, metadata: { battleId: battle.id, adminIntervention: Boolean(forcedWinner), personnelLosses } } });
    if (battle.thanhPhongThuId) {
      const cityAfterBattle = await tx.thanh.findUnique({ where: { id: battle.thanhPhongThuId }, select: { id: true, doPhonVinh: true, phongThu: true, doBenTuongThanh: true, pheId: true, chau: true, vungKiemSoat: true, ngayHienTai: true } });
      let conquest = {};
      const canOccupy = battle.ketThucLyDo === 'MO_THANH_DAU_HANG' || Number(battle.tinhTrangCongThanh?.wallIntegrity ?? 100) <= 0 || Number(battle.luongThaoPhongThu || 0) - Number(battle.tieuHaoTichLuy?.defenderFood || 0) <= 0;
      const surrendered = battle.ketThucLyDo === 'MO_THANH_DAU_HANG';
      if (result.winner === 'TAN_CONG' && battle.thanhTanCongId && canOccupy) {
        const conqueror = await tx.thanh.findUnique({ where: { id: battle.thanhTanCongId }, select: { pheId: true, chau: true, vungKiemSoat: true, mauDanhDau: true, phe: { select: { mauChinh: true, ten: true, bieuTuong: true } } } });
        const priorOccupation = await tx.eventLog.findFirst({ where: { thanhId: battle.thanhPhongThuId, loai: 'DOI_CHU_THANH' }, select: { metadata: true }, orderBy: { createdAt: 'desc' } });
        const homelandFactionId = Number(priorOccupation?.metadata?.homelandFactionId || priorOccupation?.metadata?.formerFactionId || cityAfterBattle.pheId) || null;
        const conquerorRegion = controlledRegion(conqueror);
        conquest = { pheId: conqueror?.pheId || null, vungKiemSoat: conquerorRegion, mauDanhDau: conqueror?.phe?.mauChinh || conqueror?.mauDanhDau || null };
        await tx.eventLog.create({ data: { thanhId: battle.thanhPhongThuId, loai: 'DOI_CHU_THANH', tieuDe: `${attackerName} cắm cờ tại ${defenderName}`, noiDung: `${defenderName} đã thuộc quyền kiểm soát của ${REGION_CATALOG[conquerorRegion] || attackerName}; cờ ${conqueror?.phe?.bieuTuong || 'chiến thắng'} chỉ nhận diện vương phủ. Địa giới ${REGION_CATALOG[cityAfterBattle.chau] || cityAfterBattle.chau} không đổi.`, mucDo: 'warning', visibility: 'PUBLIC', ngayTheGioi: worldDay, metadata: { battleId: battle.id, conquerorFactionId: conqueror?.pheId, formerFactionId: cityAfterBattle.pheId, homelandFactionId, homelandRegion: cityAfterBattle.chau, formerControlRegion: cityAfterBattle.vungKiemSoat || cityAfterBattle.chau, conquerorRegion } } });
        await markCityOccupied({ city: cityAfterBattle, conqueror, surrendered, ngayTheGioi: worldDay }, tx);
      }
      const remainingWall = Math.max(5, Math.round(Number(battle.tinhTrangCongThanh?.wallIntegrity ?? 100)));
      await tx.thanh.update({ where: { id: battle.thanhPhongThuId }, data: { trangThaiAnNinh: 'CANH_BAO', doPhonVinh: Math.max(0, cityAfterBattle.doPhonVinh - (surrendered ? 0 : 1)), doBenTuongThanh: surrendered ? cityAfterBattle.doBenTuongThanh : Math.min(cityAfterBattle.doBenTuongThanh, remainingWall), phongThu: surrendered ? cityAfterBattle.phongThu : Math.max(20, cityAfterBattle.phongThu - Math.ceil((100 - remainingWall) / 8)), ...conquest } });
    }
    if (battle.thanhTanCongId) await tx.thanh.update({ where: { id: battle.thanhTanCongId }, data: { trangThaiAnNinh: 'CANH_BAO' } });
    const commanderChanges = async (side, victory) => {
      const payload = side === 'attacker' ? battle.lucLuongTanCong : battle.lucLuongPhongThu; const cityId = side === 'attacker' ? battle.thanhTanCongId : battle.thanhPhongThuId;
      let commander = payload?.commanderId ? await tx.tuongLinh.findUnique({ where: { id: payload.commanderId } }) : null;
      if (!commander && cityId) commander = await tx.tuongLinh.findFirst({ where: { thanhId: cityId, dangSong: true }, orderBy: { thongLinh: 'desc' } });
      if (!commander) return null;
      const updatedGeneral = await tx.tuongLinh.update({ where: { id: commander.id }, data: { kinhNghiem: { increment: victory ? 12 : 6 }, danhTieng: Math.max(0, commander.danhTieng + (victory ? 3 : -1)), trungThanh: Math.max(0, Math.min(100, commander.trungThanh + (victory ? 3 : -4))), thamVong: Math.max(0, Math.min(100, commander.thamVong + (victory ? 2 : 3))), uyTinQuanDoi: Math.max(0, Math.min(100, commander.uyTinQuanDoi + (victory ? 6 : -3))), chienCong: { increment: victory ? 1 : 0 }, thatBai: { increment: victory ? 0 : 1 }, capDo: Math.min(10, 1 + Math.floor((commander.kinhNghiem + (victory ? 12 : 6)) / 100)), thanhThao: { ...(commander.thanhThao || {}), [side === 'attacker' ? battle.tranDiaTanCong : battle.tranDiaPhongThu]: Number(commander.thanhThao?.[side === 'attacker' ? battle.tranDiaTanCong : battle.tranDiaPhongThu] || 0) + 1 } } });
      await tx.nhatKyQuanNgu.create({ data: { thanhId: cityId, tuongLinhId: commander.id, loai: victory ? 'TUONG_THANG_TRAN' : 'TUONG_BAI_TRAN', noiDung: `${commander.ten} ${victory ? 'lập chiến công' : 'chịu trách nhiệm bại trận'}; trung thành ${updatedGeneral.trungThanh}, tham vọng ${updatedGeneral.thamVong}, uy tín quân đội ${updatedGeneral.uyTinQuanDoi}.`, bienDong: { battleId: battle.id, victory, loyalty: updatedGeneral.trungThanh, ambition: updatedGeneral.thamVong, prestige: updatedGeneral.uyTinQuanDoi }, ngayTheGioi: battle.thanhPhongThu?.ngayHienTai || 1 } });
      return updatedGeneral;
    };
    await commanderChanges('attacker', result.winner === 'TAN_CONG');
    await commanderChanges('defender', result.winner === 'PHONG_THU');
    if (battle.thanhTanCongId && battle.lucLuongTanCong?.commanderId && battle.lucLuongTanCong?.deputyId) await evolveCommandRelationship(tx, { cityId: battle.thanhTanCongId, commanderId: battle.lucLuongTanCong.commanderId, deputyId: battle.lucLuongTanCong.deputyId, victory: result.winner === 'TAN_CONG', battleId: battle.id, ngayTheGioi: battle.thanhTanCong?.ngayHienTai || 1 });
    if (loserCityId) {
      const exposed = await tx.tuongLinh.findFirst({ where: { thanhId: loserCityId, dangSong: true }, orderBy: { thongLinh: 'desc' } });
      const casualtyRate = result.winner === 'TAN_CONG' ? result.casualties.defender / Math.max(1, result.defender.total) : result.casualties.attacker / Math.max(1, result.attacker.total);
      const rescueGear = await tx.khoQuanKhi.findMany({ where: { thanhId: loserCityId, soLuong: { gt: 0 } }, select: { soLuong: true, hieuUng: true } });
      const loserPayload = result.winner === 'TAN_CONG' ? battle.lucLuongPhongThu : battle.lucLuongTanCong;
      const deputyProtection = evaluateDeputySynergy(loserPayload?.commander?.relationship).survivalBonus || 0;
      const survivalBonus = Math.min(0.78, marketInventoryBonus(rescueGear, 'commanderSurvival') / 100 + deputyProtection);
      if (exposed && Math.random() < Math.max(.005, Math.min(.32, .025 + casualtyRate * .4 + Math.max(0, exposed.tuoi - 55) * .003) * (1 - survivalBonus))) await tx.tuongLinh.update({ where: { id: exposed.id }, data: { dangSong: false, ngayMat: new Date() } });
    }
    return updated;
  });
}

export async function processDueMarches() {
  await processRoadLogistics();
  const now = new Date();
  const ready = await prisma.hanhQuan.findMany({ where: { trangThai: 'CHUAN_BI', khoiHanhAt: { lte: now } }, select: { id: true, quanDoanId: true } });
  if (ready.length) {
    const readyIds = ready.map((row) => row.id); const corpsIds = ready.map((row) => row.quanDoanId).filter(Boolean);
    await prisma.$transaction([
      prisma.hanhQuan.updateMany({ where: { id: { in: readyIds } }, data: { trangThai: 'DANG_DI' } }),
      prisma.tranDanh.updateMany({ where: { hanhQuanTanCongId: { in: readyIds }, giaiDoan: 'CHUAN_BI' }, data: { giaiDoan: 'HANH_QUAN' } }),
      ...(corpsIds.length ? [prisma.quanDoan.updateMany({ where: { id: { in: corpsIds } }, data: { trangThai: 'HANH_QUAN', sanSangAt: now } })] : []),
    ]);
  }
  const due = await prisma.hanhQuan.findMany({ where: { trangThai: 'DANG_DI', denNoiAt: { lte: now } }, include: { thanhXuatPhat: { select: { ngayHienTai: true } } } });
  if (!due.length) return 0;
  const convoyIds = [];
  for (const march of due.filter((row) => row.tinhTrang?.supplyConvoy?.depotId)) {
    const depot = await prisma.traiQuanDuong.findFirst({ where: { id: Number(march.tinhTrang.supplyConvoy.depotId), loai: 'KHO_TIEN_TUYEN', trangThai: 'HOAT_DONG' } });
    if (!depot) {
      await prisma.$transaction(async (tx) => {
        for (const [stackKey, amount] of Object.entries(march.quanSo || {})) if (amount) { const { binhChung, capDo } = parseArmyStackKey(stackKey); await tx.daoQuan.upsert({ where: { thanhId_binhChung_capDo: { thanhId: march.thanhXuatPhatId, binhChung, capDo } }, update: { soLuong: { increment: amount } }, create: { thanhId: march.thanhXuatPhatId, binhChung, capDo, soLuong: amount } }); }
        if (march.luongThao) await adjustCityGrain(tx, march.thanhXuatPhatId, march.luongThao);
        for (const key of ['MUOI', 'GIA_SUC', 'DUOC_LIEU']) if (march.tinhTrang?.cargoRemaining?.[key]) await tx.thanhTaiNguyen.upsert({ where: { thanhId_loai: { thanhId: march.thanhXuatPhatId, loai: key } }, update: { soLuong: { increment: march.tinhTrang.cargoRemaining[key] } }, create: { thanhId: march.thanhXuatPhatId, loai: key, soLuong: march.tinhTrang.cargoRemaining[key] } });
        await tx.hanhQuan.update({ where: { id: march.id }, data: { trangThai: 'HOAN_TAT', ghiChu: `${march.ghiChu || ''} · Kho đích đã rút; đoàn mang phần hàng còn lại về thành.` } });
      });
      convoyIds.push(march.id); continue;
    }
    const cargo = { ...(march.tinhTrang?.cargoRemaining || {}), LUA_GAO: Number(march.luongThao || 0) };
    const merged = mergeDepotCargo(depot, cargo); const guards = { ...(depot.quanSo || {}) };
    for (const [key, amount] of Object.entries(march.quanSo || {})) guards[key] = Number(guards[key] || 0) + Number(amount || 0);
    await prisma.$transaction([
      prisma.traiQuanDuong.update({ where: { id: depot.id }, data: { quanNhu: merged.stock, quanSo: guards, metadata: { ...(depot.metadata || {}), lastConvoyAt: now.toISOString(), currentStock: merged.used } } }),
      prisma.hanhQuan.update({ where: { id: march.id }, data: { trangThai: 'HOAN_TAT', luongThao: 0, ghiChu: `${march.ghiChu || ''} · Đã nhập kho tiền tuyến; quân hộ tống chuyển sang giữ kho.` } }),
      prisma.eventLog.create({ data: { thanhId: march.thanhXuatPhatId, loai: 'VAN_LUONG_DEN_KHO', tieuDe: `Đoàn vận lương tới ${depot.ten}`, noiDung: `Kho nhận ${merged.used.toLocaleString('vi-VN')} đơn vị quân nhu sau khi trừ tổn thất dọc đường; sức chứa còn ${merged.free.toLocaleString('vi-VN')}.`, mucDo: 'success', visibility: 'PUBLIC', ngayTheGioi: march.thanhXuatPhat.ngayHienTai, metadata: { marchId: march.id, depotId: depot.id, accepted: merged.accepted, overflow: merged.overflow } } }),
    ]);
    convoyIds.push(march.id);
  }
  const normalDue = due.filter((row) => !convoyIds.includes(row.id));
  const ids = normalDue.map((row) => row.id);
  const campaigns = await prisma.tranDanh.findMany({ where: { hanhQuanTanCongId: { in: ids }, giaiDoan: 'HANH_QUAN' }, select: { id: true, hanhQuanTanCongId: true, tranDiaTanCong: true, tranDiaPhongThu: true, lucLuongTanCong: true } });
  const arrivedMarches = new Map(normalDue.map((row) => [row.id, row]));
  const arrivedCorpsIds = normalDue.map((row) => row.quanDoanId).filter(Boolean);
  if (ids.length) await prisma.$transaction([prisma.hanhQuan.updateMany({ where: { id: { in: ids } }, data: { trangThai: 'DA_DEN' } }), ...(arrivedCorpsIds.length ? [prisma.quanDoan.updateMany({ where: { id: { in: arrivedCorpsIds } }, data: { trangThai: 'DA_DEN' } })] : []), ...campaigns.map((battle) => { const march = arrivedMarches.get(battle.hanhQuanTanCongId); return prisma.tranDanh.update({ where: { id: battle.id }, data: { giaiDoan: battle.tranDiaTanCong === 'VAY_HAM' || battle.tranDiaPhongThu === 'CO_THU' ? 'VAY_HAM' : 'DAN_QUAN', ...(march ? { lucLuongTanCong: { ...(battle.lucLuongTanCong || {}), army: march.quanSo, fatigue: Number(march.tinhTrang?.fatigue || 0), morale: Number(march.tinhTrang?.siKhi || battle.lucLuongTanCong?.morale || 72) }, luongThaoTanCong: march.luongThao } : {}) } }); })]);
  return due.length;
}

export async function processRoadLogistics() {
  const now = new Date();
  const expired = await prisma.traiQuanDuong.findMany({ where: { trangThai: 'HOAT_DONG', ketThucAt: { lte: now } } });
  for (const camp of expired) {
    await prisma.$transaction(async (tx) => {
      for (const [stackKey, amount] of Object.entries(camp.quanSo || {})) if (amount) { const { binhChung, capDo } = parseArmyStackKey(stackKey); await tx.daoQuan.upsert({ where: { thanhId_binhChung_capDo: { thanhId: camp.thanhChuQuanId, binhChung, capDo } }, update: { soLuong: { increment: Math.max(0, Math.floor(Number(amount) * (1 - Number(camp.tiLeBenh || 0)))) } }, create: { thanhId: camp.thanhChuQuanId, binhChung, capDo, soLuong: Math.max(0, Math.floor(Number(amount) * (1 - Number(camp.tiLeBenh || 0)))) } }); }
      if (camp.loai === 'KHO_TIEN_TUYEN') {
        if (camp.quanNhu?.LUA_GAO) await adjustCityGrain(tx, camp.thanhChuQuanId, Number(camp.quanNhu.LUA_GAO));
        for (const key of ['MUOI', 'GIA_SUC', 'DUOC_LIEU']) if (camp.quanNhu?.[key]) await tx.thanhTaiNguyen.upsert({ where: { thanhId_loai: { thanhId: camp.thanhChuQuanId, loai: key } }, update: { soLuong: { increment: Number(camp.quanNhu[key]) } }, create: { thanhId: camp.thanhChuQuanId, loai: key, soLuong: Number(camp.quanNhu[key]) } });
      }
      await tx.traiQuanDuong.update({ where: { id: camp.id }, data: { trangThai: 'RUT_TRAI' } });
    });
  }
  const marches = (await prisma.hanhQuan.findMany({ where: { trangThai: 'DANG_DI' }, include: { thanhXuatPhat: true, thanhDich: { select: { id: true, ten: true, loaiDiaHinh: true } }, tuongLinh: true, quanDoan: true }, take: 100 })).filter((row) => row.loTrinh?.segments?.length);
  const allAlliances = marches.length ? await prisma.quanHeVung.findMany({ where: { quanHe: 'DONG_MINH' }, select: { vungNguon: true, vungDich: true } }) : [];
  const alliedRegionMap = new Map();
  for (const rel of allAlliances) {
    if (!alliedRegionMap.has(rel.vungNguon)) alliedRegionMap.set(rel.vungNguon, new Set([rel.vungNguon]));
    alliedRegionMap.get(rel.vungNguon).add(rel.vungDich);
  }
  let intercepted = 0; let resupplied = 0;
  for (const march of marches) {
    const state = march.tinhTrang || {}; const lastCheck = state.lastRoadCheckAt ? new Date(state.lastRoadCheckAt) : new Date(0);
    if (now - lastCheck < 4 * 3_600_000) continue;
    const roadIds = (march.loTrinh?.segments || []).map((row) => Number(row.id)).filter(Boolean);
    const roadCamps = roadIds.length ? await prisma.traiQuanDuong.findMany({ where: { tuyenDuongId: { in: roadIds }, trangThai: 'HOAT_DONG' }, include: { thanhChuQuan: true, tuyenDuong: { select: { id: true, ten: true } } } }) : [];
    const marchRegion = controlledRegion(march.thanhXuatPhat);
    const friendlyRegions = alliedRegionMap.get(marchRegion) || new Set([marchRegion]);
    const friendlyDepots = roadCamps.filter((row) => row.loai === 'KHO_TIEN_TUYEN' && friendlyRegions.has(controlledRegion(row.thanhChuQuan)));
    const camps = roadCamps.filter((row) => row.thanhChuQuanId !== march.thanhXuatPhatId && !friendlyRegions.has(controlledRegion(row.thanhChuQuan)));
    const camp = camps.find((row) => Math.random() < Math.min(.78, .18 + Object.values(row.quanSo || {}).reduce((sum, value) => sum + Number(value), 0) / 1600));
    const recommendedMedicine = Number(march.quanNhu?.recommended?.DUOC_LIEU || 0); const loadedMedicine = Number(march.quanNhu?.loaded?.DUOC_LIEU || 0);
    const diseaseRisk = Math.max(0, .015 + Number(state.tiLeBenh || 0) + Math.max(0, recommendedMedicine - loadedMedicine) / Math.max(1, recommendedMedicine) * .04);
    const army = { ...(march.quanSo || {}) }; const total = Object.values(army).reduce((sum, value) => sum + Number(value), 0);
    const lossRate = camp ? .01 + Math.random() * .035 : Math.random() < diseaseRisk ? .006 : 0;
    const afterIncident = Object.fromEntries(Object.entries(army).map(([type, amount]) => [type, Math.max(0, Math.floor(Number(amount) * (1 - lossRate)))]));
    const stolenFood = camp ? Math.min(march.luongThao, Math.ceil(march.luongThao * (.06 + Math.random() * .14))) : 0;
    let foodBeforeMeal = Math.max(0, march.luongThao - stolenFood);
    const requiredFood = Math.ceil(total * .065 * 4);
    let cargoRemaining = Object.fromEntries(Object.entries(state.cargoRemaining || {}).map(([type, amount]) => [type, camp ? Math.max(0, Math.floor(Number(amount) * (1 - stolenFood / Math.max(1, march.luongThao)))) : Number(amount)]));

    // Tự động tiếp tế khi đi ngang KHO_TIEN_TUYEN cùng vùng/đồng minh
    let depotUsed = null;
    let resupplyResult = { resupplied: false, pulled: {} };
    if (!state.supplyConvoy?.depotId && friendlyDepots.length) {
      const targetDepot = friendlyDepots.find((d) => Number(d.quanNhu?.LUA_GAO || 0) > 0 || Number(d.quanNhu?.MUOI || 0) > 0 || Number(d.quanNhu?.DUOC_LIEU || 0) > 0);
      if (targetDepot) {
        const pull = resupplyMarchFromDepot({ marchFood: foodBeforeMeal, marchCargo: cargoRemaining, recommended: march.quanNhu?.recommended || {}, depot: targetDepot, maxFoodNeed: Math.max(requiredFood * 4, Number(march.quanNhu?.recommended?.LUA_GAO || 0)) });
        if (pull.resupplied) {
          depotUsed = targetDepot;
          resupplyResult = pull;
          foodBeforeMeal = pull.nextMarchFood;
          cargoRemaining = pull.nextMarchCargo;
          resupplied += 1;
        }
      }
    }

    const hoursElapsed = Math.max(Number(state.hoursMarched || 0) + 4, march.xuatPhatAt ? Math.round((now - new Date(march.xuatPhatAt)) / 3_600_000) : 4);
    const fatigueEval = calculateMarchFatigue({ hoursElapsed, hasResupplied: resupplyResult.resupplied, currentFatigue: Number(state.fatigue || 0), terrain: march.thanhDich?.loaiDiaHinh || 'DONG_BANG', hasCampSupport: friendlyDepots.length > 0 });
    const foodConsumed = Math.min(foodBeforeMeal, requiredFood);
    const nextFood = Math.max(0, foodBeforeMeal - foodConsumed);
    const desertion = calculateDesertion({ troops: Object.values(afterIncident).reduce((sum, value) => sum + Number(value || 0), 0), requiredFood, availableFood: foodBeforeMeal, morale: Math.max(15, Number(state.siKhi || 72) + fatigueEval.moraleDelta), discipline: Number(march.quanDoan?.kyLuat || 55), loyalty: march.tuongLinh?.trungThanh, ambition: march.tuongLinh?.thamVong, hours: 4 });
    let desertersLeft = desertion.deserters;
    const nextArmy = {};
    for (const [type, amountValue] of Object.entries(afterIncident)) { const amount = Number(amountValue); const share = desertersLeft ? Math.min(amount, Math.round(desertion.deserters * amount / Math.max(1, total))) : 0; nextArmy[type] = Math.max(0, amount - share); desertersLeft -= share; }
    if (desertersLeft > 0) for (const type of Object.keys(nextArmy)) { const extra = Math.min(nextArmy[type], desertersLeft); nextArmy[type] -= extra; desertersLeft -= extra; if (!desertersLeft) break; }
    const roadCasualties = Math.max(0, total - Object.values(afterIncident).reduce((sum, value) => sum + value, 0));
    const roadBreakdown = splitCasualties(roadCasualties, { medicalLevel: 0, medicineCoverage: recommendedMedicine ? Math.min(1, loadedMedicine / recommendedMedicine) : 0, morale: Number(state.siKhi || 72) });
    await prisma.$transaction([
      prisma.hanhQuan.update({ where: { id: march.id }, data: { quanSo: nextArmy, luongThao: nextFood, tinhTrang: { ...state, cargoRemaining, hoursMarched: hoursElapsed, fatigue: fatigueEval.fatigue, fatigueNote: fatigueEval.note, resuppliedCount: Number(state.resuppliedCount || 0) + (resupplyResult.resupplied ? 1 : 0), lastResupplyDepot: depotUsed ? depotUsed.ten : state.lastResupplyDepot, lastRoadCheckAt: now.toISOString(), siKhi: Math.max(20, Math.min(100, Number(state.siKhi || 72) + fatigueEval.moraleDelta - (camp ? 6 : lossRate ? 2 : 0) - Math.ceil((1 - desertion.supplyRatio) * 12))), sucKhoe: Math.max(25, Number(state.sucKhoe || 94) - (lossRate ? 3 : 0)), tiLeBenh: Math.min(.55, Number(state.tiLeBenh || 0) + diseaseRisk), luongBiCuop: Number(state.luongBiCuop || 0) + stolenFood, luongDaDung: Number(state.luongDaDung || 0) + foodConsumed, tuTranDuong: Number(state.tuTranDuong || 0) + roadBreakdown.dead, thuongBinhDuong: Number(state.thuongBinhDuong || 0) + roadBreakdown.wounded, daoNguDuong: Number(state.daoNguDuong || 0) + desertion.deserters, thuongVongDuong: Number(state.thuongVongDuong || 0) + roadCasualties + desertion.deserters, biDanhChan: Boolean(camp) } } }),
      ...(depotUsed ? [
        prisma.traiQuanDuong.update({ where: { id: depotUsed.id }, data: { quanNhu: resupplyResult.nextDepotStock, metadata: { ...(depotUsed.metadata || {}), currentStock: resupplyResult.nextDepotUsed, lastResupplyAt: now.toISOString() } } }),
        prisma.nhatKyQuanNgu.create({ data: { thanhId: march.thanhXuatPhatId, tuongLinhId: march.tuongLinhId, loai: 'TIEP_TE_KHO_TIEN_TUYEN', noiDung: `Đạo quân đi ngang ${depotUsed.ten} đã tự động tiếp tế ${Object.entries(resupplyResult.pulled).map(([k, v]) => `${v.toLocaleString('vi-VN')} ${k}`).join(', ')}; giảm mệt mỏi viễn chinh.`, bienDong: { marchId: march.id, depotId: depotUsed.id, pulled: resupplyResult.pulled }, ngayTheGioi: march.thanhXuatPhat.ngayHienTai } }),
      ] : []),
      ...((foodConsumed || desertion.deserters) ? [prisma.nhatKyQuanNgu.create({ data: { thanhId: march.thanhXuatPhatId, tuongLinhId: march.tuongLinhId, loai: desertion.deserters ? 'DAO_NGU_HANH_QUAN' : 'TIEU_HAO_QUAN_LUONG', noiDung: `Đạo quân dùng ${foodConsumed.toLocaleString('vi-VN')} lương trong 4 giờ; còn ${nextFood.toLocaleString('vi-VN')} lương${fatigueEval.fatigue >= 30 ? `, mệt mỏi ${fatigueEval.fatigue}%` : ''}${desertion.deserters ? `, ${desertion.deserters.toLocaleString('vi-VN')} người đào ngũ` : ''}.`, bienDong: { marchId: march.id, foodConsumed, foodRemaining: nextFood, requiredFood, deserters: desertion.deserters, supplyRatio: desertion.supplyRatio, fatigue: fatigueEval.fatigue }, ngayTheGioi: march.thanhXuatPhat.ngayHienTai } })] : []),
    ]);
    if (camp) {
      await prisma.eventLog.create({ data: { thanhId: march.thanhXuatPhatId, loai: 'DA_CHIEN_QUAN_DAO', tieuDe: `${camp.ten} đánh chặn đạo quân`, noiDung: `Hai bên giao chiến ngoài thành trên ${camp.tuyenDuong?.ten || `tuyến #${camp.tuyenDuongId}`}. Đạo quân mất ${Math.round(lossRate * 100)}% quân và bị cướp ${stolenFood.toLocaleString('vi-VN')} lương; trận không có tường thành và không thể cắm cờ.`, mucDo: 'danger', visibility: 'PUBLIC', ngayTheGioi: march.thanhXuatPhat.ngayHienTai, metadata: { marchId: march.id, campId: camp.id, fieldBattle: true, roadId: camp.tuyenDuongId } } }); intercepted += 1;
    }
    if (!nextFood && march.nhiemVu !== 'DO_THAM') await prisma.$transaction(async (tx) => {
      const originalTotal = Object.values(nextArmy).reduce((sum, value) => sum + Number(value || 0), 0);
      const woundedTotal = Number(state.thuongBinhDuong || 0) + roadBreakdown.wounded; const deserterTotal = Number(state.daoNguDuong || 0) + desertion.deserters; const deadTotal = Number(state.tuTranDuong || 0) + roadBreakdown.dead;
      for (const [stackKey, amount] of Object.entries(nextArmy)) if (amount) { const { binhChung, capDo } = parseArmyStackKey(stackKey); const wounded = Math.round(woundedTotal * Number(amount) / Math.max(1, originalTotal)); const deserters = Math.round(deserterTotal * Number(amount) / Math.max(1, originalTotal)); const dead = Math.round(deadTotal * Number(amount) / Math.max(1, originalTotal)); await tx.daoQuan.upsert({ where: { thanhId_binhChung_capDo: { thanhId: march.thanhXuatPhatId, binhChung, capDo } }, update: { soLuong: { increment: amount }, thuongBinh: { increment: wounded }, tuTranTichLuy: { increment: dead }, daoNguTichLuy: { increment: deserters }, siKhi: { decrement: 8 } }, create: { thanhId: march.thanhXuatPhatId, binhChung, capDo, soLuong: amount, thuongBinh: wounded, tuTranTichLuy: dead, daoNguTichLuy: deserters, siKhi: 48 } }); }
      await tx.hanhQuan.update({ where: { id: march.id }, data: { trangThai: 'HOAN_TAT', ghiChu: `${march.ghiChu || ''} · Buộc hồi quân vì đoàn vận lương cạn sạch.` } });
      await tx.tranDanh.updateMany({ where: { hanhQuanTanCongId: march.id, trangThai: 'DANG_DIEN_RA' }, data: { trangThai: 'DA_KET_THUC', giaiDoan: 'DA_KET_THUC', ketQua: 'PHONG_THU', pheThang: march.thanhDich?.ten || 'Phe phòng thủ', ketThucLyDo: 'HET_QUAN_LUONG', ketThucAt: now } });
      if (march.quanDoanId) await tx.quanDoan.update({ where: { id: march.quanDoanId }, data: { trangThai: 'DONG_QUAN', lenhCho: null, tapKetBatDauAt: null, sanSangAt: null } });
    });
  }
  return { expired: expired.length, intercepted, resupplied };
}

function remainingArmy(army = {}, casualties = 0) {
  const total = Object.values(army).reduce((sum, value) => sum + Number(value || 0), 0);
  return Object.fromEntries(Object.entries(army).map(([type, amount]) => [type, Math.max(0, Math.round(Number(amount || 0) * (1 - Number(casualties || 0) / Math.max(1, total))))]));
}

function aiRoundOrder(side, chance, wallIntegrity, food) {
  if (food <= 0) return { tactic: 'RUT_QUAN', action: side === 'attacker' ? 'RUT_LUI' : 'TIEP_TUC', source: 'AI' };
  if (side === 'attacker') {
    if (wallIntegrity > 30) return { tactic: 'PHA_THANH', action: 'TIEP_TUC', source: 'AI' };
    return { tactic: chance >= 58 ? 'DOT_KICH' : chance < 35 ? 'THAM_DO' : 'CAT_LUONG', action: 'TIEP_TUC', source: 'AI' };
  }
  return { tactic: chance >= 65 ? 'GIU_TRAN' : chance < 35 ? 'DOT_KICH' : 'THAM_DO', action: 'TIEP_TUC', source: 'AI' };
}

function nextRoundWeather(current) {
  const transitions = {
    QUANG_DANG: ['QUANG_DANG', 'QUANG_DANG', 'GIO_MANH', 'SUONG_MU', 'MUA_LON'],
    MUA_LON: ['MUA_LON', 'MUA_LON', 'GIO_MANH', 'QUANG_DANG', 'SUONG_MU'],
    SUONG_MU: ['SUONG_MU', 'SUONG_MU', 'QUANG_DANG', 'MUA_LON'],
    GIO_MANH: ['GIO_MANH', 'QUANG_DANG', 'MUA_LON', 'SUONG_MU'],
    BAO_TUYET: ['BAO_TUYET', 'BAO_TUYET', 'GIO_MANH', 'SUONG_MU'],
    NANG_GAT: ['NANG_GAT', 'NANG_GAT', 'QUANG_DANG', 'GIO_MANH'],
  };
  const pool = transitions[current] || transitions.QUANG_DANG;
  return Math.random() < .28 ? pool[Math.floor(Math.random() * pool.length)] : current;
}

export async function liveBattle(battleId) {
  const battle = await prisma.tranDanh.findUnique({
    where: { id: Number(battleId) },
    include: { thanhTanCong: { include: { phe: true, tranPhapNghienCuu: true, tuongLinh: { where: { dangSong: true }, orderBy: { thongLinh: 'desc' } } } }, thanhPhongThu: { include: { phe: true, tranPhapNghienCuu: true, tuongLinh: { where: { dangSong: true }, orderBy: { thongLinh: 'desc' } }, vatTuThuThanh: { orderBy: { loai: 'asc' } } } }, cacHiep: { orderBy: { soHiep: 'desc' }, take: 20 } },
  });
  if (!battle) return null;
  const [attackerRelations, defenderRelations] = await Promise.all([
    battle.thanhTanCongId ? prisma.quanHeTuongLinh.findMany({ where: { thanhId: battle.thanhTanCongId }, select: { tuongAId: true, tuongBId: true, loai: true, thanThiet: true, tinCay: true, canhTranh: true } }) : [],
    battle.thanhPhongThuId ? prisma.quanHeTuongLinh.findMany({ where: { thanhId: battle.thanhPhongThuId }, select: { tuongAId: true, tuongBId: true, loai: true, thanThiet: true, tinCay: true, canhTranh: true } }) : [],
  ]);
  const losses = battle.tieuHaoTichLuy || {};
  const attackerArmy = remainingArmy(battle.lucLuongTanCong?.army, Number(losses.attacker || 0) + Number(losses.attackerDeserters || 0));
  const defenderArmy = remainingArmy(battle.lucLuongPhongThu?.army, Number(losses.defender || 0) + Number(losses.defenderDeserters || 0));
  const attackerCustom = battle.thanhTanCong?.tranPhapNghienCuu || [];
  const defenderCustom = battle.thanhPhongThu?.tranPhapNghienCuu || [];
  const attackerCommander = battle.thanhTanCong?.tuongLinh?.find((g) => g.id === battle.lucLuongTanCong?.commanderId) || battle.thanhTanCong?.tuongLinh?.[0] || battle.lucLuongTanCong?.commander;
  const defenderCommander = battle.thanhPhongThu?.tuongLinh?.find((g) => g.id === battle.lucLuongPhongThu?.commanderId) || battle.thanhPhongThu?.tuongLinh?.[0] || battle.lucLuongPhongThu?.commander;
  const attackerCmdProfile = {
    leadership: attackerCommander?.thongLinh ?? battle.lucLuongTanCong?.commander?.leadership ?? 55,
    tactics: attackerCommander?.muuLuoc ?? battle.lucLuongTanCong?.commander?.tactics ?? 55,
    intel: attackerCommander?.triLuc ?? battle.lucLuongTanCong?.commander?.intel ?? 55,
    mastery: attackerCommander?.thanhThao || battle.lucLuongTanCong?.commander?.mastery || {},
    adviserSkill: battle.lucLuongTanCong?.commander?.adviserSkill || 0,
  };
  const defenderCmdProfile = {
    leadership: defenderCommander?.thongLinh ?? battle.lucLuongPhongThu?.commander?.leadership ?? 55,
    tactics: defenderCommander?.muuLuoc ?? battle.lucLuongPhongThu?.commander?.tactics ?? 55,
    intel: defenderCommander?.triLuc ?? battle.lucLuongPhongThu?.commander?.intel ?? 55,
    mastery: defenderCommander?.thanhThao || battle.lucLuongPhongThu?.commander?.mastery || {},
    adviserSkill: battle.lucLuongPhongThu?.commander?.adviserSkill || 0,
  };
  const attackerVisualCode = resolveFormationRule(battle.tranDiaTanCong, attackerCustom)?.baseCode || battle.tranDiaTanCong;
  const defenderVisualCode = resolveFormationRule(battle.tranDiaPhongThu, defenderCustom)?.baseCode || battle.tranDiaPhongThu;
  return {
    battle,
    scene: {
      attackerBlocks: formationLayout(attackerVisualCode, battlefieldBlocks(attackerArmy), 'attacker'), defenderBlocks: formationLayout(defenderVisualCode, battlefieldBlocks(defenderArmy), 'defender'),
      wall: battle.tinhTrangCongThanh || { wallIntegrity: 100, gateIntegrity: 100, defenses: [] },
      camp: battle.tinhTrangDoanhTrai || { active: false },
    },
    formations: {
      attacker: suggestFormations(attackerArmy, attackerCustom, attackerCmdProfile, battle.tranDiaPhongThu),
      defender: suggestFormations(defenderArmy, defenderCustom, defenderCmdProfile, battle.tranDiaTanCong),
    },
    formationSchools: FORMATION_SCHOOLS,
    generalRelations: { attacker: attackerRelations, defender: defenderRelations },
    commandProfiles: { attacker: attackerCmdProfile, defender: defenderCmdProfile },
    supply: { attacker: campaignSupplyPlan(attackerArmy, 24), defender: campaignSupplyPlan(defenderArmy, 24) },
    roundSeconds: ROUND_SECONDS,
  };
}

export async function setBattleOrder(battle, side, order, actor) {
  const field = side === 'TAN_CONG' ? 'phuongAnTanCong' : 'phuongAnPhongThu';
  const current = side === 'TAN_CONG' ? battle.phuongAnTanCong : battle.phuongAnPhongThu;
  return prisma.tranDanh.update({ where: { id: battle.id }, data: { [field]: { ...(current || {}), ...order, source: 'PLAYER', actor, submittedAt: new Date().toISOString() } } });
}

export async function processBattleRound(battleOrId, actor = 'Hệ thống theo hiệp', { force = false } = {}) {
  const battle = typeof battleOrId === 'object' ? battleOrId : await prisma.tranDanh.findUnique({ where: { id: Number(battleOrId) }, include: { thanhTanCong: true, thanhPhongThu: true } });
  if (!battle || battle.trangThai !== 'DANG_DIEN_RA') return null;
  const now = new Date(); const dueAt = battle.hiepKetThucAt || battle.congKichAt;
  if (!force && dueAt && dueAt > now) return { battle, waiting: true };
  const accumulated = battle.tieuHaoTichLuy || {};
  const attackerArmy = remainingArmy(battle.lucLuongTanCong?.army, Number(accumulated.attacker || 0) + Number(accumulated.attackerDeserters || 0));
  const defenderArmy = remainingArmy(battle.lucLuongPhongThu?.army, Number(accumulated.defender || 0) + Number(accumulated.defenderDeserters || 0));
  const state = {
    round: battle.hiepHienTai || 0, maxRounds: battle.hiepToiDa || 24,
    wallIntegrity: Number(battle.tinhTrangCongThanh?.wallIntegrity ?? 100),
    gateIntegrity: Number(battle.tinhTrangCongThanh?.gateIntegrity ?? 100),
    attackerFood: Math.max(0, battle.luongThaoTanCong - Number(accumulated.attackerFood || 0)),
    defenderFood: Math.max(0, Math.min(Number(battle.thanhPhongThu?.khoLuong ?? battle.luongThaoPhongThu), battle.luongThaoPhongThu - Number(accumulated.defenderFood || 0))),
    campActive: Boolean(battle.tinhTrangDoanhTrai?.active),
    campGuard: Number(battle.tinhTrangDoanhTrai?.guard || 0),
    prevAttackerFormation: battle.hiepHienTai > 0 ? battle.tranDiaTanCong : null,
    prevDefenderFormation: battle.hiepHienTai > 0 ? battle.tranDiaPhongThu : null,
    lastOdds: Number(battle.tiLeTanCong ?? 50),
  };
  const arrivedAid = async (cityId) => {
    if (!cityId) return {};
    const rows = (await prisma.hanhQuan.findMany({ where: { thanhDichId: cityId, nhiemVu: 'VIEN_TRO', OR: [{ trangThai: 'DA_DEN' }, { trangThai: 'DANG_DI', denNoiAt: { lte: now } }] }, select: { nhiemVu: true, quanSo: true, tinhTrang: true } })).filter(isBattleAidMarch);
    return rows.reduce((all, row) => { for (const [type, amount] of Object.entries(row.quanSo || {})) all[type] = (all[type] || 0) + Number(amount || 0); return all; }, {});
  };
  const playerAttacker = battle.phuongAnTanCong?.source === 'PLAYER' ? battle.phuongAnTanCong : null;
  const playerDefender = battle.phuongAnPhongThu?.source === 'PLAYER' ? battle.phuongAnPhongThu : null;
  const findDeputyRelation = async (commanderId, deputyId) => {
    if (!commanderId || !deputyId || Number(commanderId) === Number(deputyId)) return null;
    return prisma.quanHeTuongLinh.findFirst({ where: { OR: [{ tuongAId: Number(commanderId), tuongBId: Number(deputyId) }, { tuongAId: Number(deputyId), tuongBId: Number(commanderId) }] } });
  };
  const attackerDeputyId = playerAttacker?.deputyId || battle.lucLuongTanCong?.deputyId || null;
  const defenderDeputyId = playerDefender?.deputyId || battle.lucLuongPhongThu?.deputyId || null;
  const [attackerAid, defenderAid, attackerCustomRows, defenderCustomRows, attackerDeputyRel, defenderDeputyRel] = await Promise.all([
    arrivedAid(battle.thanhTanCongId),
    arrivedAid(battle.thanhPhongThuId),
    battle.thanhTanCongId ? prisma.tranPhapThanh.findMany({ where: { thanhId: battle.thanhTanCongId } }) : [],
    battle.thanhPhongThuId ? prisma.tranPhapThanh.findMany({ where: { thanhId: battle.thanhPhongThuId } }) : [],
    findDeputyRelation(battle.lucLuongTanCong?.commanderId, attackerDeputyId),
    findDeputyRelation(battle.lucLuongPhongThu?.commanderId, defenderDeputyId),
  ]);
  const roundWeather = nextRoundWeather(battle.thoiTiet);
  const defenses = battle.tinhTrangCongThanh?.defenses || [];
  const attackerCommander = {
    ...(battle.lucLuongTanCong?.commander || {}),
    ...(attackerDeputyRel ? { relationship: attackerDeputyRel, coordinationFactor: relationCoordination([attackerDeputyRel]).factor } : {}),
  };
  const defenderCommander = {
    ...(battle.lucLuongPhongThu?.commander || {}),
    ...(defenderDeputyRel ? { relationship: defenderDeputyRel, coordinationFactor: relationCoordination([defenderDeputyRel]).factor } : {}),
  };
  const input = { terrain: battle.diaHinh, weather: roundWeather, attackerFormation: battle.tranDiaTanCong, defenderFormation: battle.tranDiaPhongThu, attacker: { ...battle.lucLuongTanCong, commander: attackerCommander, army: attackerArmy, aid: attackerAid, customFormations: customFormationMap(attackerCustomRows), food: state.attackerFood, initialFood: Math.max(1, Number(battle.luongThaoTanCong || state.attackerFood || 1)) }, defender: { ...battle.lucLuongPhongThu, commander: defenderCommander, army: defenderArmy, aid: defenderAid, customFormations: customFormationMap(defenderCustomRows), food: state.defenderFood, initialFood: Math.max(1, Number(battle.luongThaoPhongThu || state.defenderFood || 1)), fortification: Number(battle.lucLuongPhongThu?.fortification || 0) * (1 + defenses.length * .025) } };
  const baseOdds = calculateBattleOdds(input);
  const aiAttackerFormation = recommendFormation(attackerArmy, { opponentFormation: battle.tranDiaPhongThu, terrain: battle.diaHinh, weather: roundWeather, side: 'attacker', commander: attackerCommander });
  const aiDefenderFormation = recommendFormation(defenderArmy, { opponentFormation: aiAttackerFormation, terrain: battle.diaHinh, weather: roundWeather, side: 'defender', commander: defenderCommander });
  const orders = {
    attacker: { formation: playerAttacker?.formation || aiAttackerFormation, ...(playerAttacker || aiRoundOrder('attacker', baseOdds.attackerChance, state.wallIntegrity, state.attackerFood)) },
    defender: { formation: playerDefender?.formation || aiDefenderFormation, ...(playerDefender || aiRoundOrder('defender', baseOdds.attackerChance, state.wallIntegrity, state.defenderFood)) },
  };
  const defenseStocks = await prisma.vatTuThuThanh.findMany({ where: { thanhId: battle.thanhPhongThuId, soLuong: { gt: 0 } }, orderBy: { soLuong: 'desc' } });
  if (!playerDefender && orders.attacker.action === 'TIEP_TUC' && defenseStocks.length && Math.random() < .55) orders.defender.defenseSupply = defenseStocks[0].loai;
  const selectedDefense = defenseStocks.find((item) => item.loai === orders.defender.defenseSupply);
  if (!selectedDefense) delete orders.defender.defenseSupply;
  const existingCamp = battle.tinhTrangDoanhTrai || { active: false, level: 0, woodSpent: 0, guard: 0 };
  let campBuilt = false;
  if (orders.attacker.action === 'DONG_TRAI' && !existingCamp.active) {
    const wood = await prisma.thanhTaiNguyen.findUnique({ where: { thanhId_loai: { thanhId: battle.thanhTanCongId, loai: 'GO' } } });
    if (Number(wood?.soLuong || 0) >= 120) campBuilt = true;
    else orders.attacker.action = 'TIEP_TUC';
  }
  const round = resolveBattleRound(input, state, orders);
  const foodUsed = { attacker: Math.min(state.attackerFood, round.foodUsed.attacker), defender: Math.min(state.defenderFood, round.foodUsed.defender) };
  const attackerDesertion = calculateDesertion({ troops: Object.values(attackerArmy).reduce((sum, value) => sum + Number(value || 0), 0), requiredFood: Math.max(1, round.foodUsed.attacker), availableFood: state.attackerFood, morale: input.attacker.morale, discipline: battle.lucLuongTanCong?.discipline || 55, loyalty: input.attacker.commander?.loyalty, ambition: input.attacker.commander?.ambition, defeated: round.winner === 'PHONG_THU' });
  const defenderDesertion = calculateDesertion({ troops: Object.values(defenderArmy).reduce((sum, value) => sum + Number(value || 0), 0), requiredFood: Math.max(1, round.foodUsed.defender), availableFood: state.defenderFood, morale: input.defender.morale, discipline: battle.lucLuongPhongThu?.discipline || 60, loyalty: input.defender.commander?.loyalty, ambition: input.defender.commander?.ambition, defeated: round.winner === 'TAN_CONG' });
  const endsAt = new Date(now.getTime() + ROUND_SECONDS * 1000);
  const nextAccumulated = { attacker: Number(accumulated.attacker || 0) + round.casualties.attacker, defender: Number(accumulated.defender || 0) + round.casualties.defender, attackerDeserters: Number(accumulated.attackerDeserters || 0) + attackerDesertion.deserters, defenderDeserters: Number(accumulated.defenderDeserters || 0) + defenderDesertion.deserters, attackerFood: Number(accumulated.attackerFood || 0) + foodUsed.attacker, defenderFood: Number(accumulated.defenderFood || 0) + foodUsed.defender };
  const nextCamp = { ...existingCamp, active: existingCamp.active || campBuilt, level: campBuilt ? 1 : existingCamp.level || 0, woodSpent: Number(existingCamp.woodSpent || 0) + (campBuilt ? 120 : 0), guard: Math.round(Object.values(attackerArmy).reduce((sum, value) => sum + Number(value || 0), 0) * .12), lastRaidedAt: orders.defender.action === 'TAP_KICH_TRAI' ? now.toISOString() : existingCamp.lastRaidedAt };
  const endReason = orders.defender.action === 'DAU_HANG' ? 'MO_THANH_DAU_HANG' : orders.attacker.action === 'RUT_LUI' ? (orders.defender.action === 'TRUY_KICH' ? 'RUT_LUI_BI_TRUY_KICH' : 'RUT_LUI') : null;
  const updated = await prisma.$transaction(async (tx) => {
    const claimed = await tx.tranDanh.updateMany({ where: { id: battle.id, hiepHienTai: battle.hiepHienTai || 0, trangThai: 'DANG_DIEN_RA' }, data: { hiepHienTai: round.round, hiepKetThucAt: endsAt, congKichAt: endsAt, giaiDoan: orders.attacker.action === 'DONG_TRAI' ? 'DONG_TRAI' : 'GIAO_CHIEN', thoiTiet: input.weather, tranDiaTanCong: round.attackerFormation, tranDiaPhongThu: round.defenderFormation, tiLeTanCong: round.odds.attackerChance, diemTanCong: round.odds.attacker.score, diemPhongThu: round.odds.defender.score, tinhTrangCongThanh: { ...(battle.tinhTrangCongThanh || {}), ...round.state, defenses: round.defenseSupplyUsed ? [round.defenseSupplyUsed] : [] }, tinhTrangDoanhTrai: nextCamp, ketThucLyDo: endReason, tieuHaoTichLuy: nextAccumulated, phuongAnTanCong: { ...orders.attacker, source: 'AI' }, phuongAnPhongThu: { ...orders.defender, source: 'AI' } } });
    if (!claimed.count) return null;
    if (round.defenseSupplyUsed) await tx.vatTuThuThanh.update({ where: { id: selectedDefense.id }, data: { soLuong: { decrement: 1 }, daSuDung: { increment: 1 } } });
    if (foodUsed.defender > 0 && battle.thanhPhongThuId) await adjustCityGrain(tx, battle.thanhPhongThuId, -foodUsed.defender);
    if (campBuilt) await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: battle.thanhTanCongId, loai: 'GO' } }, data: { soLuong: { decrement: 120 } } });
    await tx.hiepTranDanh.create({ data: { tranDanhId: battle.id, soHiep: round.round, thoiTiet: input.weather, tranPhapTanCong: round.attackerFormation, tranPhapPhongThu: round.defenderFormation, chienThuatTanCong: round.attackerTactic, chienThuatPhongThu: round.defenderTactic, tiLeTanCong: round.odds.attackerChance, cuonNgauNhien: round.randomRoll, tonThat: { ...round.casualties, attackerDeserters: attackerDesertion.deserters, defenderDeserters: defenderDesertion.deserters }, luongTieuHao: foodUsed, satThuongTuongThanh: round.wallDamage, tinhTrangSauHiep: { ...round.state, camp: nextCamp, desertion: { attacker: attackerDesertion, defender: defenderDesertion } }, baoCao: { summary: round.summary, actor, attackerAction: round.attackerAction, defenderAction: round.defenderAction, ambushDetected: round.ambushDetected, effect: round.effect, defenseSupply: round.defenseSupplyUsed, tactics: round.tacticsReport }, batDauAt: now, ketThucAt: endsAt } });
    return tx.tranDanh.findUnique({ where: { id: battle.id }, include: { thanhTanCong: true, thanhPhongThu: true } });
  });
  if (!updated) return { battle, duplicate: true };
  if (round.decisive) return { battle: await finishBattle(updated, round.winner, actor), round, finished: true };
  return { battle: updated, round, finished: false };
}

export async function processDueBattles() {
  const due = await prisma.tranDanh.findMany({ where: { trangThai: 'DANG_DIEN_RA', OR: [{ hiepKetThucAt: { lte: new Date() } }, { hiepKetThucAt: null, congKichAt: { lte: new Date() } }] }, include: { thanhTanCong: true, thanhPhongThu: true }, take: 20 });
  for (const battle of due) await processBattleRound(battle, 'AI tự điều binh theo hiệp');
  return due.length;
}
