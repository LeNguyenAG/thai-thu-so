import prisma from '../config/prisma.js';
import {
  ARENA_CONSTANTS,
  ARENA_GENERALS_CATALOG,
  ARENA_ITEMS_CATALOG,
  ARENA_MATCHUPS,
  ARENA_REGION_BUFFS,
  ARENA_REGIONS,
  createInitialRegionState,
  simulateArenaBattleAI,
} from './arena.rules.js';

export async function getArenaBootstrap(db = prisma) {
  const [cities, activeBattles, world] = await Promise.all([
    db.thanh.findMany({
      include: {
        phe: { select: { ten: true, mauChinh: true, bieuTuong: true } },
        tuongLinh: { where: { dangSong: true }, orderBy: { thongLinh: 'desc' }, select: { id: true, ten: true, thongLinh: true, muuLuoc: true, triLuc: true } },
        daoQuan: { select: { soLuong: true } },
      },
      orderBy: [{ capDoThanh: 'desc' }, { danSo: 'desc' }],
    }),
    db.tranDanh.findMany({
      where: { trangThai: 'DANG_DIEN_RA' },
      include: {
        thanhTanCong: { select: { id: true, ten: true, chau: true, vungKiemSoat: true } },
        thanhPhongThu: { select: { id: true, ten: true, chau: true, vungKiemSoat: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 12,
    }),
    db.worldState.findUnique({ where: { id: 1 }, select: { ngayHienTai: true, namKinhTe: true } }),
  ]);

  const byRegion = new Map();
  for (const city of cities) {
    const key = city.chau || city.vungKiemSoat;
    if (!key) continue;
    if (!byRegion.has(key)) byRegion.set(key, []);
    byRegion.get(key).push(city);
  }

  const regions = ARENA_REGIONS.map((regionMeta) => {
    const list = byRegion.get(regionMeta.code) || [];
    const capital = list[0] || null;
    const generalNames = [];
    const seen = new Set();
    for (const city of list) {
      for (const general of city.tuongLinh || []) {
        if (!general?.ten || seen.has(general.ten)) continue;
        seen.add(general.ten);
        generalNames.push(general.ten);
        if (generalNames.length >= 6) break;
      }
      if (generalNames.length >= 6) break;
    }
    const dbSummary = {
      capitalName: capital?.ten || regionMeta.name,
      governorName: capital?.tenThaiThu || `Thái thú ${regionMeta.short}`,
      color: capital?.phe?.mauChinh || capital?.mauDanhDau || regionMeta.color,
      citiesCount: list.length,
      totalDbPopulation: list.reduce((sum, c) => sum + Number(c.danSo || 0), 0),
      totalDbArmy: list.reduce((sum, c) => sum + c.daoQuan.reduce((s, d) => s + Number(d.soLuong || 0), 0), 0),
      generalNames,
      cityNames: list.slice(0, 4).map((c) => c.ten),
    };
    const regionCities = list.map((c, idx) => ({
      id: c.id,
      code: `CITY_${c.id}`,
      ten: c.ten,
      chau: regionMeta.code,
      toaDoX: Number(c.toaDoX ?? 50),
      toaDoY: Number(c.toaDoY ?? 50),
      capDoThanh: Number(c.capDoThanh || 1),
      danSo: Number(c.danSo || 5000),
      phongThu: Number(c.phongThu || 50),
      loaiDiaHinh: c.loaiDiaHinh || 'DONG_BANG',
      tenThaiThu: c.tenThaiThu || '',
      isCapital: idx === 0,
    }));
    return {
      ...createInitialRegionState(regionMeta, dbSummary),
      cities: regionCities,
      dbMeta: {
        totalDbPopulation: dbSummary.totalDbPopulation,
        totalDbArmy: dbSummary.totalDbArmy,
        cityNames: dbSummary.cityNames,
      },
    };
  });

  const liveWars = activeBattles
    .map((row) => ({
      battleId: row.id,
      name: row.ten,
      attackerRegion: row.thanhTanCong?.vungKiemSoat || row.thanhTanCong?.chau,
      defenderRegion: row.thanhPhongThu?.vungKiemSoat || row.thanhPhongThu?.chau,
      attackerCity: row.thanhTanCong?.ten,
      defenderCity: row.thanhPhongThu?.ten,
    }))
    .filter((row) => row.attackerRegion && row.defenderRegion && row.attackerRegion !== row.defenderRegion);

  return {
    constants: ARENA_CONSTANTS,
    worldDay: Number(world?.ngayHienTai || 1),
    worldYear: Number(world?.namKinhTe || 1),
    regions,
    matchups: ARENA_MATCHUPS,
    regionBuffs: ARENA_REGION_BUFFS,
    generalsCatalog: ARENA_GENERALS_CATALOG,
    itemsCatalog: ARENA_ITEMS_CATALOG,
    liveWars,
  };
}

export async function runParallelAiSkirmishes({ regions = [], lockedCodes = [], count = 3 }) {
  const locked = new Set(lockedCodes);
  const byCode = new Map(regions.map((r) => [r.code, structuredClone(r)]));
  const candidates = ARENA_MATCHUPS
    .filter((m) => {
      if (locked.has(m.a) || locked.has(m.b)) return false;
      const ra = byCode.get(m.a);
      const rb = byCode.get(m.b);
      if (!ra || !rb) return false;
      if (ra.ownerCode === rb.ownerCode) return false;
      return (ra.normalSoldiers + ra.eliteSoldiers) >= 6 && (rb.normalSoldiers + rb.eliteSoldiers) >= 6;
    })
    .sort(() => Math.random() - 0.5);

  const busy = new Set(locked);
  const results = [];
  for (const matchup of candidates) {
    if (results.length >= Math.min(6, Math.max(1, Number(count) || 3))) break;
    if (busy.has(matchup.a) || busy.has(matchup.b)) continue;
    busy.add(matchup.a);
    busy.add(matchup.b);
    const res = simulateArenaBattleAI(byCode.get(matchup.a), byCode.get(matchup.b), { matchupLabel: matchup.label });
    byCode.set(matchup.a, res.attackerAfter);
    byCode.set(matchup.b, res.defenderAfter);
    results.push(res);
  }
  return {
    regions: Array.from(byCode.values()),
    results,
  };
}

export async function recordArenaMatchLog({ thanhId = null, title, content, metadata = {} }, db = prisma) {
  const world = await db.worldState.findUnique({ where: { id: 1 }, select: { ngayHienTai: true } });
  return db.eventLog.create({
    data: {
      thanhId: thanhId ? Number(thanhId) : null,
      loai: 'SA_BAN_RUT_GO',
      tieuDe: String(title || 'Kết quả Sa Bàn Rút Gỗ').slice(0, 180),
      noiDung: String(content || '').slice(0, 800),
      mucDo: 'info',
      visibility: 'PUBLIC',
      ngayTheGioi: Number(world?.ngayHienTai || 1),
      metadata,
    },
  });
}
