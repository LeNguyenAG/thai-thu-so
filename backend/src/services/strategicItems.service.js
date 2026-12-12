import prisma from '../config/prisma.js';
import { MARKET_CATALOG, mapItemCode, REGION_MAP_CATALOG } from './market.rules.js';

const controlledRegion = (city) => city?.vungKiemSoat || city?.chau;
const baseVersions = (year = 1) => Object.fromEntries(Object.keys(REGION_MAP_CATALOG).map((region) => [region, { revision: 1, year }]));

export async function ensureRegionalMapState(db = prisma) {
  const world = await db.worldState.upsert({ where: { id: 1 }, update: {}, create: { id: 1, ngayHienTai: 1 } });
  const current = world.phienBanDiaDo && typeof world.phienBanDiaDo === 'object' && !Array.isArray(world.phienBanDiaDo) ? world.phienBanDiaDo : {};
  const versions = { ...baseVersions(world.namKinhTe), ...current };
  if (Object.keys(current).length !== Object.keys(versions).length) await db.worldState.update({ where: { id: 1 }, data: { phienBanDiaDo: versions } });
  return { world, versions };
}

export async function refreshRegionalMapEditions(db = prisma) {
  const { world, versions } = await ensureRegionalMapState(db); let updated = 0; const currentItems = new Map((await db.matHangCho.findMany({ where: { ma: { in: Object.keys(REGION_MAP_CATALOG).map(mapItemCode) } }, select: { ma: true, ten: true, congDung: true } })).map((row) => [row.ma, row]));
  for (const [region, label] of Object.entries(REGION_MAP_CATALOG)) {
    const code = mapItemCode(region); const catalog = MARKET_CATALOG[code]; const edition = versions[region] || { revision: 1, year: world.namKinhTe };
    const name = `Địa đồ ${label} · niên bản năm ${world.namKinhTe} · lộ ${edition.revision}`; const current = currentItems.get(code); if (!current || current.ten === name && Number(current.congDung?.mapRevision) === Number(edition.revision) && Number(current.congDung?.editionYear) === Number(world.namKinhTe)) continue;
    const result = await db.matHangCho.updateMany({ where: { ma: code }, data: { ten: name, congDung: { ...catalog.effect, mapRevision: edition.revision, editionYear: world.namKinhTe } } });
    updated += result.count;
  }
  return updated;
}

export async function activeStrategicInventory(cityId, db = prisma) {
  const { world, versions } = await ensureRegionalMapState(db);
  const rows = await db.khoQuanKhi.findMany({ where: { thanhId: Number(cityId), soLuong: { gt: 0 }, OR: [{ namHetHan: null }, { namHetHan: { gte: world.namKinhTe } }] } });
  const valid = rows.filter((row) => !row.khuVuc || Number(row.phienBan || 0) === Number(versions[row.khuVuc]?.revision || 1));
  const maps = valid.filter((row) => row.khuVuc).map((row) => ({ region: row.khuVuc, revision: row.phienBan, expiresYear: row.namHetHan, itemCode: row.ma, name: row.ten }));
  return { world, versions, rows: valid, maps };
}

export async function cleanExpiredStrategicItems(ngayTheGioi, db = prisma) {
  const { world, versions } = await ensureRegionalMapState(db);
  const reopened = await db.tuyenDuong.updateMany({ where: { trangThai: 'DONG', namMoLai: { lte: world.namKinhTe } }, data: { trangThai: 'MO', namMoLai: null, lyDoThayDoi: 'Dịch trạm hết thời hạn phong tỏa và tự mở lại.' } });
  const expiring = await db.khoQuanKhi.findMany({ where: { OR: [{ namHetHan: { lt: world.namKinhTe } }, { khuVuc: { not: null } }] } });
  const obsolete = expiring.filter((row) => Number(row.namHetHan || Infinity) < world.namKinhTe || row.khuVuc && Number(row.phienBan || 0) !== Number(versions[row.khuVuc]?.revision || 1));
  if (!obsolete.length) return { removed: 0, reopened: reopened.count };
  await db.$transaction([
    db.khoQuanKhi.deleteMany({ where: { id: { in: obsolete.map((row) => row.id) } } }),
    db.eventLog.create({ data: { loai: 'VAT_PHAM_HET_HAN', tieuDe: 'Hệ thống thanh lý địa đồ và vật phẩm lỗi thời', noiDung: `${obsolete.length} lô vật phẩm đã hết niên hạn hoặc sai phiên bản quan lộ được xóa khỏi kho.`, mucDo: 'warning', visibility: 'PUBLIC', ngayTheGioi, metadata: { ids: obsolete.map((row) => row.id), codes: obsolete.map((row) => row.ma) } } }),
  ]);
  return { removed: obsolete.length, reopened: reopened.count };
}

function distance(a, b) { return Math.round(Math.hypot(Number(a.toaDoX) - Number(b.toaDoX), Number(a.toaDoY) - Number(b.toaDoY)) * 180) / 10; }

export async function useStrategicItem({ cityId, itemCode }, db = prisma) {
  const catalog = MARKET_CATALOG[itemCode]; const action = catalog?.effect?.action;
  if (!action) throw new Error('Vật phẩm này tự phát huy khi nằm trong kho, không cần kích hoạt thủ công.');
  const [city, owned, state] = await Promise.all([
    db.thanh.findUnique({ where: { id: Number(cityId) } }), db.khoQuanKhi.findUnique({ where: { thanhId_ma: { thanhId: Number(cityId), ma: itemCode } } }), ensureRegionalMapState(db),
  ]);
  if (!city || !owned || owned.soLuong < 1) throw new Error('Thành không sở hữu vật phẩm cần dùng.');
  const region = controlledRegion(city); const cities = await db.thanh.findMany({ where: { OR: [{ vungKiemSoat: region }, { chau: region }] }, select: { id: true, ten: true, toaDoX: true, toaDoY: true, loaiDiaHinh: true } });
  const cityIds = cities.map((row) => row.id); const roads = await db.tuyenDuong.findMany({ where: { OR: [{ thanhAId: { in: cityIds } }, { thanhBId: { in: cityIds } }] }, include: { thanhA: true, thanhB: true } });
  const oldRevision = Number(state.versions[region]?.revision || 1); const revision = oldRevision + 1; const versions = { ...state.versions, [region]: { revision, year: state.world.namKinhTe, action, cityId: city.id } };
  const reason = `${catalog.name} của ${city.ten} · lộ tuyến ${oldRevision} → ${revision}`;
  const writes = [];
  for (const road of roads) {
    const water = ['SONG', 'HO', 'BIEN'].includes(road.diaHinh) || ['SONG', 'HO', 'BIEN'].includes(road.thanhA.loaiDiaHinh) || ['SONG', 'HO', 'BIEN'].includes(road.thanhB.loaiDiaHinh);
    if (action === 'WATER_REROUTE' && !water) continue;
    const dangerDelta = action === 'DECOY_REROUTE' ? 14 : action === 'WATER_REROUTE' ? -8 : -3;
    const status = action === 'CLOSE_RELAY' && road.id === roads[0]?.id ? 'DONG' : road.trangThai;
    writes.push(db.tuyenDuong.update({ where: { id: road.id }, data: { ten: `${road.ten.replace(/ · lộ v\d+$/, '')} · lộ v${revision}`, phienBanLoTrinh: revision, khuVucAnhHuong: region, lyDoThayDoi: reason, mucNguyHiem: Math.max(4, Math.min(92, road.mucNguyHiem + dangerDelta)), tocDoBonus: Math.max(.02, Math.min(.38, road.tocDoBonus + (action === 'WATER_REROUTE' ? .04 : action === 'DECOY_REROUTE' ? -.04 : -.02))), trangThai: status, namMoLai: status === 'DONG' ? state.world.namKinhTe + Number(catalog.effect.blockadeYears || 1) : road.namMoLai } }));
  }
  const existing = new Set(roads.map((road) => [road.thanhAId, road.thanhBId].sort((a, b) => a - b).join(':'))); let alternate = null;
  const candidates = [];
  for (let a = 0; a < cities.length; a += 1) for (let b = a + 1; b < cities.length; b += 1) if (!existing.has([cities[a].id, cities[b].id].sort((x, y) => x - y).join(':'))) candidates.push({ a: cities[a], b: cities[b], distance: distance(cities[a], cities[b]) });
  alternate = candidates.sort((a, b) => a.distance - b.distance)[0];
  if (alternate && action !== 'CLOSE_RELAY') writes.push(db.tuyenDuong.create({ data: { thanhAId: Math.min(alternate.a.id, alternate.b.id), thanhBId: Math.max(alternate.a.id, alternate.b.id), ten: `Tân lộ ${alternate.a.ten}–${alternate.b.ten} · lộ v${revision}`, capDo: 1, trangThai: 'MO', khoangCach: alternate.distance, tocDoBonus: .08, chiPhi: 0, loaiDuong: action === 'WATER_REROUTE' ? 'THUY_LO' : 'DUONG_BI_MAT', diaHinh: alternate.b.loaiDiaHinh, mucNguyHiem: action === 'DECOY_REROUTE' ? 58 : 24, phienBanLoTrinh: revision, khuVucAnhHuong: region, lyDoThayDoi: reason, hoanThanhAt: new Date() } }));
  await db.$transaction([
    ...writes,
    db.worldState.update({ where: { id: 1 }, data: { phienBanDiaDo: versions } }),
    db.khoQuanKhi.update({ where: { id: owned.id }, data: { soLuong: { decrement: 1 } } }),
    db.khoQuanKhi.deleteMany({ where: { khuVuc: region, phienBan: { lt: revision } } }),
    db.eventLog.create({ data: { thanhId: city.id, loai: 'TAI_LAP_QUAN_LO', tieuDe: `${REGION_MAP_CATALOG[region] || region} đổi toàn bộ đường đi nước bước`, noiDung: `${reason}. Địa đồ phiên bản cũ đã thành phế phẩm; ${alternate ? `một tuyến mới nối ${alternate.a.ten}–${alternate.b.ten} xuất hiện trên bản đồ` : 'các tuyến hiện hữu đã đổi tốc độ và mức nguy hiểm'}.`, mucDo: 'danger', visibility: 'PUBLIC', ngayTheGioi: state.world.ngayHienTai, metadata: { region, oldRevision, revision, action, itemCode, alternate: alternate ? [alternate.a.id, alternate.b.id] : null } } }),
  ]);
  await refreshRegionalMapEditions(db);
  return { region, oldRevision, revision, action, alternate: alternate ? `${alternate.a.ten}–${alternate.b.ten}` : null, reason };
}
