import { z } from 'zod';
import prisma from '../config/prisma.js';
import { canManageThanh } from '../middlewares/auth.middleware.js';
import { AppError } from '../utils/http.js';
import { serializeThanh } from '../utils/serializers.js';
import { geographySummary } from '../services/geography.rules.js';
import { cityDevelopment, getSeasonAt } from '../services/resourceEconomy.rules.js';
import { climateAt } from '../services/climate.rules.js';
import { buildMapInsights, STRENGTH_LABELS } from '../services/mapInsights.rules.js';
import { isPointInTerritory } from '../services/mapTerritory.rules.js';
import { chooseBalancedSpecialization } from '../services/citySpecialization.rules.js';
import { selectRegionLeaders, synchronizeRegionColors } from '../services/regionGovernance.service.js';
import { invalidateRoadNetworkCache } from '../services/strategicRoute.service.js';

const MAP_CACHE_TTL_MS = 12_000;
const mapResponseCache = new Map();
function invalidateMapCache() { mapResponseCache.clear(); }

const taxSchema = z.object({
  thueSuat: z.coerce.number().min(0.05).max(0.4),
});

const provinceCodes = [
  'LUONG_CHAU', 'TINH_CHAU', 'U_CHAU', 'KY_CHAU', 'THANH_CHAU', 'DUYEN_CHAU', 'TU_LE',
  'DU_CHAU', 'TU_CHAU', 'KINH_CHAU', 'DUONG_CHAU', 'ICH_CHAU', 'GIAO_CHAU',
  'TAY_VUC', 'KHUONG', 'HUNG_NO', 'TIEN_TI', 'O_HOAN', 'CAO_CAU_LY', 'SON_VIET', 'NAM_MAN', 'LAM_AP',
];
const initialRegionPalette = [
  '#c74352', '#3d78c5', '#258aa5', '#864fc4', '#2f9b73', '#d05a37', '#b23f83', '#567f35',
  '#6b5bd2', '#bd4e32', '#2d9a91', '#a84464', '#3477a8', '#a33f55', '#4f64b8', '#287f64',
  '#8f45ad', '#c14d38', '#257eaa', '#3a8b48', '#a13f78', '#5963c4',
];
function createInitialMapColors() {
  const shuffled = [...initialRegionPalette];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return Object.fromEntries(provinceCodes.map((code, index) => [code, shuffled[index]]));
}
const citySchema = z.object({
  ten: z.string().trim().min(2).max(120),
  moTa: z.string().trim().max(500).optional().nullable(),
  tenThaiThu: z.string().trim().max(120).optional().nullable(),
  khuVuc: z.string().trim().max(120).optional().nullable(),
  danSo: z.coerce.number().int().min(100).max(10_000_000).default(12000),
  soHo: z.coerce.number().int().min(25).max(3_000_000).optional(),
  thueSuat: z.coerce.number().min(0.05).max(0.4).default(0.12),
  khoLuong: z.coerce.number().int().min(0).max(2_000_000_000).default(80000),
  nganKho: z.coerce.number().int().min(0).max(2_000_000_000).default(25000),
  vang: z.coerce.number().int().min(0).max(2_000_000_000).default(250),
  danY: z.coerce.number().int().min(0).max(100).default(72),
  uyTin: z.coerce.number().int().min(0).max(100).default(50),
  loaiDiaHinh: z.enum(['SONG', 'DONG_BANG', 'NUI', 'RUNG', 'BIEN', 'HO', 'SA_MAC', 'DOI']).default('DONG_BANG'),
  trangThaiAnNinh: z.enum(['HOA_BINH', 'CANH_BAO', 'CHIEN_TRANH']).default('HOA_BINH'),
  chau: z.enum(provinceCodes).default('TU_LE'),
  loaiDiaDiem: z.enum(['DO_THANH', 'THANH_TRI', 'QUAN_AI', 'CANG_THI']).default('THANH_TRI'),
  hienNhan: z.coerce.boolean().default(false),
  mauDanhDau: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().nullable(),
  toaDoX: z.coerce.number().min(-8).max(108),
  toaDoY: z.coerce.number().min(-8).max(108),
  aiTuTri: z.coerce.boolean().default(true),
  phongCachAI: z.enum(['CAN_TRONG', 'NHAN_DUC', 'THAM_VONG', 'THUC_DUNG', 'CHIEN_LUOC', 'THUONG_GIA', 'HOC_GIA', 'DOC_DOAN']).default('CAN_TRONG'),
});

const cityUpdateSchema = citySchema.partial().refine((value) => Object.keys(value).length > 0, 'Cần ít nhất một trường để cập nhật.');
const mapColorSchema = z.object({
  colors: z.partialRecord(z.enum(provinceCodes), z.string().regex(/^#[0-9a-fA-F]{6}$/)),
}).refine((value) => Object.keys(value.colors).length > 0, 'Cần ít nhất một màu vùng để cập nhật.');

function toSlug(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function normalizeCityData(data) {
  const normalized = { ...data };
  if (normalized.danSo !== undefined && normalized.soHo === undefined) normalized.soHo = Math.max(25, Math.floor(normalized.danSo / 4));
  if (normalized.moTa === '') normalized.moTa = null;
  if (normalized.tenThaiThu === '') normalized.tenThaiThu = null;
  if (normalized.khuVuc === '') normalized.khuVuc = null;
  if (normalized.mauDanhDau === '') normalized.mauDanhDau = null;
  return normalized;
}

function assertTerritoryCoordinates(data, current = null) {
  const chau = data.chau ?? current?.chau;
  const x = data.toaDoX ?? current?.toaDoX;
  const y = data.toaDoY ?? current?.toaDoY;
  if (chau && Number.isFinite(Number(x)) && Number.isFinite(Number(y)) && !isPointInTerritory(chau, x, y)) {
    throw new AppError(400, `Tọa độ (${Number(x).toFixed(1)}, ${Number(y).toFixed(1)}) nằm ngoài ${chau.replaceAll('_', ' ')}. Hãy bấm trực tiếp vào bên trong vùng đã chọn.`);
  }
}

export async function listMapThanh(req, res) {
  const cacheKey = `${req.query.diaHinh || ''}|${req.query.anNinh || ''}`;
  const cached = mapResponseCache.get(cacheKey);
  if (cached && Date.now() - cached.at < MAP_CACHE_TTL_MS) {
    return res.json(cached.payload);
  }
  const where = {};
  if (req.query.diaHinh) where.loaiDiaHinh = req.query.diaHinh;
  if (req.query.anNinh) where.trangThaiAnNinh = req.query.anNinh;

  const [rows, worldState] = await Promise.all([
    prisma.thanh.findMany({
      where,
      orderBy: [{ trangThaiAnNinh: 'desc' }, { ten: 'asc' }],
      select: {
        id: true,
        slug: true,
        ten: true,
        danSo: true,
        danY: true,
        uyTin: true,
        loaiDiaHinh: true,
        trangThaiAnNinh: true,
        toaDoX: true,
        toaDoY: true,
        aiTuTri: true,
        phongCachAI: true,
        moTa: true,
        tenThaiThu: true,
        khuVuc: true,
        chau: true,
        vungKiemSoat: true,
        loaiDiaDiem: true,
        hienNhan: true,
        mauDanhDau: true,
        capDoThanh: true,
        chuyenMon: true,
        capChuyenMon: true,
        doPhonVinh: true,
        triAn: true,
        phongThu: true,
        nganKho: true,
        vang: true,
        khoLuong: true,
        sanLuongGio: true,
        kinhNghiemThanh: true,
        phe: { select: { id: true, ten: true, mauChinh: true, mauPhu: true, bieuTuong: true } },
        congTrinh: { select: { capDo: true } },
        daoQuan: { select: { soLuong: true, capDo: true, tinhNhue: true } },
        taiNguyen: { select: { loai: true, soLuong: true } },
      },
    }),
    prisma.worldState.findUnique({ where: { id: 1 }, select: { kinhTeBatDauAt: true, mauSacChau: true } }),
  ]);

  const regionalGovernance = [...selectRegionLeaders(rows).entries()].map(([code, leader]) => ({
    code,
    leaderCityId: leader.id,
    leaderName: leader.ten,
    color: leader.mauDanhDau || leader.phe?.mauChinh || '#c9a43b',
  }));
  const insights = buildMapInsights(rows);
  const insightByCity = new Map(insights.cities.map((item) => [item.id, item]));
  const climatePeriod = getSeasonAt(worldState?.kinhTeBatDauAt || new Date(), new Date());
  const thanhList = rows.map(({ congTrinh, daoQuan, taiNguyen, ...city }) => {
    const development = cityDevelopment(city, congTrinh, daoQuan, taiNguyen);
    return { ...city, capDoThanh: development.level, development, geography: geographySummary(city), insight: insightByCity.get(city.id), climate: climateAt(city, climatePeriod) };
  });
  let mapColors = worldState?.mauSacChau && typeof worldState.mauSacChau === 'object' && !Array.isArray(worldState.mauSacChau)
    ? worldState.mauSacChau : {};
  if (!Object.keys(mapColors).length) {
    mapColors = createInitialMapColors();
    await prisma.worldState.upsert({ where: { id: 1 }, update: { mauSacChau: mapColors }, create: { id: 1, mauSacChau: mapColors } });
  }
  const payload = { thanhList, mapColors, regionalGovernance, regionInsights: insights.regions, strengthLabels: STRENGTH_LABELS, climatePeriod };
  mapResponseCache.set(cacheKey, { at: Date.now(), payload });
  return res.json(payload);
}

export async function updateMapColorsByKing(req, res) {
  const parsed = mapColorSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Màu viền châu/vùng chưa hợp lệ.', parsed.error.flatten());

  const current = await prisma.worldState.findUnique({ where: { id: 1 }, select: { mauSacChau: true } });
  const existing = current?.mauSacChau && typeof current.mauSacChau === 'object' && !Array.isArray(current.mauSacChau)
    ? current.mauSacChau : {};
  const mapColors = { ...existing, ...parsed.data.colors };
  await prisma.$transaction([
    prisma.worldState.upsert({ where: { id: 1 }, update: { mauSacChau: mapColors }, create: { id: 1, mauSacChau: mapColors } }),
    ...Object.entries(parsed.data.colors).map(([region, color]) => prisma.thanh.updateMany({ where: { vungKiemSoat: region }, data: { mauDanhDau: color } })),
    ...Object.entries(parsed.data.colors).map(([region, color]) => prisma.diemChienLuoc.updateMany({ where: { vungSoHuu: region }, data: { mauCo: color } })),
  ]);

  invalidateMapCache();
  res.json({ message: 'Đã đổi màu thành quản vùng và đồng bộ toàn bộ thành/cờ trong vùng.', mapColors });
}

export async function createThanhByKing(req, res) {
  const parsed = citySchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Thông tin thành trì chưa hợp lệ.', parsed.error.flatten());

  const data = normalizeCityData(parsed.data);
  assertTerritoryCoordinates(data);
  const baseSlug = toSlug(data.ten) || 'thanh-moi';
  const duplicate = await prisma.thanh.findFirst({ where: { OR: [{ ten: data.ten }, { slug: baseSlug }] } });
  if (duplicate) throw new AppError(409, 'Tên thành trì này đã tồn tại.');
  const specializationCounts = Object.fromEntries((await prisma.thanh.groupBy({ by: ['chuyenMon'], _count: { _all: true } })).map((row) => [row.chuyenMon, row._count._all]));
  const chuyenMon = chooseBalancedSpecialization(specializationCounts, data.loaiDiaHinh, `${data.chau}:${baseSlug}`);

  const thanh = await prisma.$transaction(async (tx) => {
    const created = await tx.thanh.create({ data: { ...data, slug: baseSlug, vungKiemSoat: data.chau, chuyenMon } });
    await tx.eventLog.create({
      data: {
        thanhId: created.id,
        loai: 'THIEN_TU_LAP_THANH',
        tieuDe: `Thiên tử lập ${created.ten}`,
        noiDung: `${created.ten} được ghi vào thiên hạ đồ tại tọa độ (${created.toaDoX.toFixed(1)}, ${created.toaDoY.toFixed(1)}) và nhận chuyên môn ${chuyenMon.replaceAll('_', ' ').toLowerCase()} theo cơ chế cân bằng thiên hạ.`,
        mucDo: 'success',
        visibility: 'PUBLIC',
        ngayTheGioi: created.ngayHienTai,
      },
    });
    return created;
  });

  invalidateRoadNetworkCache();
  await synchronizeRegionColors();
  invalidateMapCache();
  res.status(201).json({ message: 'Đã thêm thành trì vào thiên hạ đồ.', thanh: serializeThanh(thanh) });
}

export async function updateThanhByKing(req, res) {
  const thanhId = Number(req.params.id);
  if (!Number.isInteger(thanhId)) throw new AppError(400, 'Mã thành trì không hợp lệ.');
  const parsed = cityUpdateSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Thông tin cập nhật chưa hợp lệ.', parsed.error.flatten());
  const current = await prisma.thanh.findUnique({ where: { id: thanhId } });
  if (!current) throw new AppError(404, 'Không tìm thấy thành trì.');

  const data = normalizeCityData(parsed.data);
  assertTerritoryCoordinates(data, current);
  const governorNameChanged = Object.prototype.hasOwnProperty.call(data, 'tenThaiThu')
    && data.tenThaiThu !== current.tenThaiThu;
  if (data.ten && data.ten !== current.ten) {
    const duplicate = await prisma.thanh.findFirst({ where: { ten: data.ten, NOT: { id: thanhId } } });
    if (duplicate) throw new AppError(409, 'Tên thành trì này đã tồn tại.');
    data.slug = toSlug(data.ten) || current.slug;
  }

  const thanh = await prisma.$transaction(async (tx) => {
    const updated = await tx.thanh.update({ where: { id: thanhId }, data });
    if (governorNameChanged && data.tenThaiThu) {
      const governors = await tx.thanhAssignment.findMany({
        where: { thanhId, role: 'GOVERNOR', active: true },
        select: { userId: true },
      });
      if (governors.length) {
        await tx.user.updateMany({
          where: { id: { in: governors.map((item) => item.userId) } },
          data: { displayName: data.tenThaiThu },
        });
      }
    }
    await tx.eventLog.create({
      data: {
        thanhId,
        loai: 'THIEN_TU_SUA_THANH',
        tieuDe: `Thiên tử hiệu chỉnh ${updated.ten}`,
        noiDung: `Hồ sơ và vị trí của ${updated.ten} trên thiên hạ đồ đã được cập nhật.`,
        mucDo: 'info',
        visibility: 'COURT_ONLY',
        ngayTheGioi: updated.ngayHienTai,
      },
    });
    return updated;
  });

  await synchronizeRegionColors();
  invalidateMapCache();
  res.json({ message: 'Đã cập nhật thành trì.', thanh: serializeThanh(thanh) });
}

export async function getMyThanh(req, res) {
  const assignment = req.user.assignments.find((item) => item.role === 'GOVERNOR')
    || req.user.assignments[0];
  if (!assignment) throw new AppError(404, 'Tài khoản chưa được giao quản lý thành trì nào.');

  const thanh = await prisma.thanh.findUnique({ where: { id: assignment.thanhId } });
  res.json({ thanh: serializeThanh(thanh), role: assignment.role });
}

export async function getThanhById(req, res) {
  const thanhId = Number(req.params.id);
  const thanh = await prisma.thanh.findUnique({
    where: { id: thanhId },
    include: {
      assignments: {
        where: { active: true },
        select: { role: true, user: { select: { displayName: true } } },
      },
    },
  });
  if (!thanh) throw new AppError(404, 'Không tìm thấy thành trì.');

  const canManage = canManageThanh(req.user, thanhId);
  const payload = serializeThanh(thanh);
  if (!canManage) {
    delete payload.nganKho;
    delete payload.vang;
    delete payload.khoLuong;
    delete payload.thueSuat;
  }

  res.json({ thanh: { ...payload, geography: geographySummary(thanh) }, canManage });
}

export async function updateThueSuat(req, res) {
  const thanhId = Number(req.params.id);
  if (!canManageThanh(req.user, thanhId)) throw new AppError(403, 'Bạn không có quyền điều chỉnh thuế của thành này.');

  const parsed = taxSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Thuế suất phải nằm trong khoảng 5% đến 40%.');

  const oldThanh = await prisma.thanh.findUnique({ where: { id: thanhId } });
  if (!oldThanh) throw new AppError(404, 'Không tìm thấy thành trì.');

  const thanh = await prisma.$transaction(async (tx) => {
    const updated = await tx.thanh.update({
      where: { id: thanhId },
      data: { thueSuat: parsed.data.thueSuat },
    });
    await tx.eventLog.create({
      data: {
        thanhId,
        loai: 'DIEU_CHINH_THUE',
        tieuDe: 'Công bố mức thuế mới',
        noiDung: `Thuế suất thay đổi từ ${(Number(oldThanh.thueSuat) * 100).toFixed(0)}% lên ${(parsed.data.thueSuat * 100).toFixed(0)}%. Dân chúng đang chờ xem hiệu quả của quyết định này.`,
        mucDo: parsed.data.thueSuat > 0.25 ? 'warning' : 'info',
        visibility: 'CITY_ONLY',
        ngayTheGioi: oldThanh.ngayHienTai,
      },
    });
    return updated;
  });

  res.json({ message: 'Đã ban bố mức thuế mới.', thanh: serializeThanh(thanh) });
}
