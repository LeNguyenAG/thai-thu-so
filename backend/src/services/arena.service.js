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

export const LAM_AP_DEFAULT_CITIES = Object.freeze([
  {
    id: 'LAM_AP_1',
    code: 'LAM_AP_KHU_TUC',
    slug: 'lam-ap-khu-tuc',
    ten: 'Khu Túc',
    chau: 'LAM_AP',
    loaiDiaDiem: 'DO_THANH',
    toaDoX: -4.8,
    toaDoY: 58.2,
    capDoThanh: 6,
    danSo: 19500,
    phongThu: 115,
    loaiDiaHinh: 'BIEN',
    tenThaiThu: 'Khu Liên',
    isCapital: true,
    moTa: 'Kinh đô cổ Lâm Ấp nhìn ra hải vực phương Nam, tường thành kiên cố ven vịnh.',
  },
  {
    id: 'LAM_AP_2',
    code: 'LAM_AP_TUONG_LAM',
    slug: 'lam-ap-tuong-lam',
    ten: 'Tượng Lâm',
    chau: 'LAM_AP',
    loaiDiaDiem: 'THANH_TRI',
    toaDoX: -2.4,
    toaDoY: 63.5,
    capDoThanh: 4,
    danSo: 13200,
    phongThu: 95,
    loaiDiaHinh: 'RUNG',
    tenThaiThu: 'Phạm Hùng',
    isCapital: false,
    moTa: 'Trọng trấn cổ quận Tượng Lâm ẩn giữa rừng rậm nhiệt đới trù phú.',
  },
  {
    id: 'LAM_AP_3',
    code: 'LAM_AP_TAY_QUYEN',
    slug: 'lam-ap-tay-quyen',
    ten: 'Tây Quyển',
    chau: 'LAM_AP',
    loaiDiaDiem: 'QUAN_AI',
    toaDoX: 0.4,
    toaDoY: 59.5,
    capDoThanh: 3,
    danSo: 10800,
    phongThu: 105,
    loaiDiaHinh: 'NUI',
    tenThaiThu: 'Phạm Dật',
    isCapital: false,
    moTa: 'Cửa ải hiểm yếu giáp ranh Giao Châu, án ngữ con đường Bắc–Nam.',
  },
  {
    id: 'LAM_AP_4',
    code: 'LAM_AP_NHAT_NAM',
    slug: 'lam-ap-nhat-nam',
    ten: 'Nhật Nam',
    chau: 'LAM_AP',
    loaiDiaDiem: 'CANG_THI',
    toaDoX: -5.2,
    toaDoY: 51.5,
    capDoThanh: 3,
    danSo: 9800,
    phongThu: 85,
    loaiDiaHinh: 'BIEN',
    tenThaiThu: 'Phạm Văn',
    isCapital: false,
    moTa: 'Hải cảng thương thuyền sầm uất của xứ Lâm Ấp.',
  },
  {
    id: 'LAM_AP_5',
    code: 'LAM_AP_TRA_KIEU',
    slug: 'lam-ap-tra-kieu',
    ten: 'Trà Kiệu',
    chau: 'LAM_AP',
    loaiDiaDiem: 'THANH_TRI',
    toaDoX: -6.4,
    toaDoY: 65.5,
    capDoThanh: 2,
    danSo: 8900,
    phongThu: 88,
    loaiDiaHinh: 'SONG',
    tenThaiThu: 'Phạm Phật',
    isCapital: false,
    moTa: 'Sư Tử Thành bên dòng sông xanh, căn cứ hậu cần vững chắc phương Nam.',
  },
]);

export const LAM_AP_DEFAULT_GENERALS = Object.freeze([
  'Khu Liên', 'Phạm Hùng', 'Phạm Dật', 'Phạm Văn', 'Phạm Phật', 'Khu Đạt',
]);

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
    const dbList = byRegion.get(regionMeta.code) || [];
    const useLamApFallback = regionMeta.code === 'LAM_AP' && dbList.length === 0;
    const list = dbList;
    const capital = list[0] || (useLamApFallback ? LAM_AP_DEFAULT_CITIES[0] : null);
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
    if (useLamApFallback || (regionMeta.code === 'LAM_AP' && generalNames.length < 6)) {
      for (const name of LAM_AP_DEFAULT_GENERALS) {
        if (!seen.has(name)) {
          seen.add(name);
          generalNames.push(name);
        }
        if (generalNames.length >= 6) break;
      }
    }
    const sourceCities = useLamApFallback ? LAM_AP_DEFAULT_CITIES : list;
    const dbSummary = {
      capitalName: capital?.ten || regionMeta.name,
      governorName: capital?.tenThaiThu || `Thái thú ${regionMeta.short}`,
      color: capital?.phe?.mauChinh || capital?.mauDanhDau || regionMeta.color,
      citiesCount: sourceCities.length,
      totalDbPopulation: sourceCities.reduce((sum, c) => sum + Number(c.danSo || 0), 0),
      totalDbArmy: list.reduce((sum, c) => sum + (c.daoQuan || []).reduce((s, d) => s + Number(d.soLuong || 0), 0), 0),
      generalNames,
      cityNames: sourceCities.slice(0, 5).map((c) => c.ten),
    };
    const regionCities = sourceCities.map((c, idx) => ({
      id: c.id,
      code: c.code || `CITY_${c.id}`,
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
