import prisma from '../config/prisma.js';
import { campaignLogistics, findRouteGraph, pairKey, passageDecision } from './strategicRoute.rules.js';
import { marketInventoryBonus } from './market.rules.js';
import { activeStrategicInventory } from './strategicItems.service.js';
export { campaignLogistics, findRouteGraph, passageDecision } from './strategicRoute.rules.js';
const physicalDistance = (a, b) => Math.round(Math.hypot(Number(a.toaDoX) - Number(b.toaDoX), Number(a.toaDoY) - Number(b.toaDoY)) * 180) / 10;

const ROAD_NETWORK_CACHE_MS = 5 * 60_000;
let roadNetworkSyncedAt = 0;

export function invalidateRoadNetworkCache() {
  roadNetworkSyncedAt = 0;
}

export async function ensureStrategicRoadNetwork(db = prisma, { force = false } = {}) {
  if (!force && db === prisma && Date.now() - roadNetworkSyncedAt < ROAD_NETWORK_CACHE_MS) return 0;
  const [cities, existingRoads] = await Promise.all([
    db.thanh.findMany({ select: { id: true, ten: true, toaDoX: true, toaDoY: true, loaiDiaHinh: true } }),
    db.tuyenDuong.findMany({ select: { thanhAId: true, thanhBId: true } }),
  ]);
  const existing = new Set(existingRoads.map((row) => pairKey(row.thanhAId, row.thanhBId)));
  const additions = [];
  for (const city of cities) {
    const nearest = cities.filter((row) => row.id !== city.id).map((row) => ({ city: row, distance: physicalDistance(city, row) })).sort((a, b) => a.distance - b.distance).slice(0, 5);
    for (const item of nearest) {
      const [thanhAId, thanhBId] = [city.id, item.city.id].sort((a, b) => a - b); const key = pairKey(thanhAId, thanhBId);
      if (existing.has(key) || item.distance > 520) continue; existing.add(key);
      additions.push({ thanhAId, thanhBId, ten: `${city.ten}–${item.city.ten}`, capDo: item.distance < 170 ? 2 : 1, trangThai: 'MO', khoangCach: item.distance, tocDoBonus: item.distance < 170 ? .16 : .1, chiPhi: 0, loaiDuong: item.distance < 170 ? 'QUAN_DAO' : 'DUONG_LIEN_THANH', diaHinh: item.city.loaiDiaHinh, mucNguyHiem: Math.min(80, 12 + Math.round(item.distance / 9)), hoanThanhAt: new Date() });
    }
  }
  if (additions.length) await db.tuyenDuong.createMany({ data: additions, skipDuplicates: true });
  if (db === prisma) roadNetworkSyncedAt = Date.now();
  return additions.length;
}

async function routeContext(originId, db = prisma) {
  await ensureStrategicRoadNetwork(db);
  const [cities, roads, relations, inventory] = await Promise.all([db.thanh.findMany({ select: { id: true, ten: true, toaDoX: true, toaDoY: true, chau: true, vungKiemSoat: true, capDoThanh: true, doPhonVinh: true, phongThu: true, danSo: true, nganKho: true, vang: true, trangThaiAnNinh: true } }), db.tuyenDuong.findMany(), db.quanHeVung.findMany(), activeStrategicInventory(originId, db)]);
  const access = { mapRegions: new Set(inventory.maps.map((row) => row.region)), neutralPassage: marketInventoryBonus(inventory.rows, 'neutralPassage') > 0, routeSpeed: marketInventoryBonus(inventory.rows, 'routeSpeed'), routeSpeedPenalty: marketInventoryBonus(inventory.rows, 'routeSpeedPenalty'), routeDangerReduction: marketInventoryBonus(inventory.rows, 'routeDangerReduction'), routeDangerPenalty: marketInventoryBonus(inventory.rows, 'routeDangerPenalty'), summary: inventory.rows.filter((row) => row.hieuUng?.regionMap || row.hieuUng?.routeSpeed || row.hieuUng?.routeDangerReduction || row.hieuUng?.neutralPassage).map((row) => row.ten) };
  return { cities, roads, relations, access };
}

export async function findStrategicRoute(originId, targetId, strategy = 'NHANH_NHAT', optionsOrDb = {}, fallbackDb = prisma) {
  const isDb = optionsOrDb?.thanh && optionsOrDb?.tuyenDuong; const db = isDb ? optionsOrDb : fallbackDb; const options = isDb ? {} : optionsOrDb;
  const context = await routeContext(originId, db);
  return findRouteGraph({ ...context, originId, targetId, strategy, access: { ...context.access, passagePolicy: options.passagePolicy || 'AN_TOAN', troopCount: Number(options.troopCount || 0) } });
}

export async function analyzeStrategicCorridor(originId, targetId, { strategy = 'NHANH_NHAT', passagePolicy = 'AN_TOAN', troopCount = 0 } = {}, db = prisma) {
  const context = await routeContext(originId, db);
  const build = (policy, destinationId = targetId) => findRouteGraph({ ...context, originId, targetId: destinationId, strategy, access: { ...context.access, passagePolicy: policy, troopCount } });
  const route = build(passagePolicy);
  const alternatives = ['AN_TOAN', 'THOA_THUAN', 'GIAO_CHIEN'].map((policy) => ({ policy, route: build(policy) })).filter((item) => item.route?.reachable).map((item) => ({ policy: item.policy, distance: item.route.distance, danger: item.route.danger, cities: item.route.cities, corridor: item.route.corridor, passageFees: item.route.passageFees, hostileEncounters: item.route.hostileEncounters }));
  const [origin, target, histories] = [context.cities.find((row) => row.id === originId), context.cities.find((row) => row.id === targetId), await db.tranDanh.findMany({ where: { trangThai: 'DA_KET_THUC', OR: [{ thanhTanCongId: originId }, { thanhPhongThuId: originId }] }, select: { thanhTanCongId: true, thanhPhongThuId: true, ketQua: true }, orderBy: { ketThucAt: 'desc' }, take: 120 })];
  const relationMap = new Map(context.relations.map((row) => [pairKey(row.vungNguon, row.vungDich), row])); const sourceRegion = origin?.vungKiemSoat || origin?.chau;
  const candidates = context.cities.filter((city) => city.id !== originId && (city.vungKiemSoat || city.chau) !== sourceRegion && relationMap.get(pairKey(sourceRegion, city.vungKiemSoat || city.chau))?.quanHe !== 'DONG_MINH').map((city) => {
    const candidateRoute = build('GIAO_CHIEN', city.id); if (!candidateRoute?.reachable) return null;
    const region = city.vungKiemSoat || city.chau; const relation = relationMap.get(pairKey(sourceRegion, region));
    const grudges = histories.filter((row) => row.thanhTanCongId === city.id || row.thanhPhongThuId === city.id).length;
    const score = (relation?.quanHe === 'THU_DICH' ? 55 : 0) + grudges * 22 + Number(city.trangThaiAnNinh === 'CHIEN_TRANH') * 18 + Number(city.capDoThanh || 1) * 2 + Math.min(20, Number(city.nganKho || 0) / 12000) - candidateRoute.distance / 28;
    return { cityId: city.id, city: city.ten, region, score: Math.round(score * 10) / 10, distance: candidateRoute.distance, relation: relation?.quanHe || 'TRUNG_LAP', historyCount: grudges, corridorColor: candidateRoute.corridor?.some((row) => row.mau === 'DO') ? 'DO' : candidateRoute.corridor?.some((row) => row.mau === 'VANG') ? 'VANG' : 'XANH', reason: grudges ? `Có ${grudges} lần đối đầu trong lịch sử.` : relation?.quanHe === 'THU_DICH' ? 'Mục tiêu thuộc vùng thù địch.' : city.id === target?.id ? 'Mục tiêu đang chọn.' : 'Mục tiêu nằm trong tầm quan đạo chiến lược.' };
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 8);
  return { route, alternatives, suggestions: candidates, selectedPolicy: passagePolicy };
}
