import prisma from '../config/prisma.js';
import { declaredRatio } from './aiPlanner.rules.js';
import { seededNumber } from './strategicSites.rules.js';

export const RANKING_METRICS = {
  ARMY: 'Tổng quân số', ARMY_POWER: 'Binh lực tổng hợp', TREASURY: 'Ngân khố', GOLD: 'Vàng', POPULATION: 'Dân số',
  VICTORIES: 'Chiến thắng', PROSPERITY: 'Phồn vinh', RESOURCE: 'Tài nguyên', SITE_OUTPUT: 'Sản lượng điểm chiến lược',
};

export function validateDeclarationValue(actual, requested) {
  const real = Math.max(0, Math.floor(Number(actual) || 0));
  const declared = Math.max(0, Math.floor(Number(requested) || 0));
  if (declared > real) throw new Error(`Chỉ được khai đúng hoặc thấp hơn thực lực ${real.toLocaleString('vi-VN')}; không thể khai khống cao hơn.`);
  return declared;
}

export async function actualCityMetric(cityId, metric, resource = '', db = prisma) {
  const city = await db.thanh.findUnique({ where: { id: Number(cityId) }, include: { daoQuan: true, taiNguyen: true, khaiThacDiem: { include: { diem: true } } } });
  if (!city) throw new Error('Không tìm thấy thành.');
  if (metric === 'ARMY') return city.daoQuan.reduce((sum, row) => sum + row.soLuong, 0) + city.khaiThacDiem.reduce((sum, row) => sum + row.quanBaoVe, 0);
  if (metric === 'ARMY_POWER') return Math.round(city.daoQuan.reduce((sum, row) => sum + row.soLuong * (1 + row.capDo * .1 + row.tinhNhue * .008 + row.trangBi * .004), 0));
  if (metric === 'TREASURY') return city.nganKho;
  if (metric === 'GOLD') return city.vang;
  if (metric === 'POPULATION') return city.danSo;
  if (metric === 'PROSPERITY') return city.doPhonVinh;
  if (metric === 'RESOURCE') return city.taiNguyen.find((row) => row.loai === resource)?.soLuong || 0;
  if (metric === 'SITE_OUTPUT') return city.khaiThacDiem.filter((row) => row.dangKhaiThac).reduce((sum, row) => sum + Math.floor(row.diem.sanLuongCoBan * row.tyLeChia / 100), 0);
  if (metric === 'VICTORIES') {
    const battles = await db.tranDanh.findMany({ where: { trangThai: 'DA_KET_THUC', OR: [{ thanhTanCongId: city.id }, { thanhPhongThuId: city.id }] }, select: { thanhTanCongId: true, thanhPhongThuId: true, ketQua: true } });
    return battles.filter((row) => row.ketQua === 'TAN_CONG' ? row.thanhTanCongId === city.id : row.ketQua === 'PHONG_THU' && row.thanhPhongThuId === city.id).length;
  }
  throw new Error('Chỉ số xếp hạng không được hỗ trợ.');
}

export async function submitRankingDeclaration({ cityId, userId, metric, resource = '', value, note = '' }, db = prisma) {
  const actual = await actualCityMetric(cityId, metric, resource, db);
  const declared = validateDeclarationValue(actual, value);
  return db.khaiBaoXepHang.upsert({ where: { thanhId_chiSo_taiNguyen: { thanhId: Number(cityId), chiSo: metric, taiNguyen: resource || '' } }, update: { nguoiKhaiBaoId: userId, giaTriKhaiBao: declared, giaTriThucLuc: actual, ghiChuCongKhai: note || null, khaiBaoAt: new Date() }, create: { thanhId: Number(cityId), nguoiKhaiBaoId: userId, chiSo: metric, taiNguyen: resource || '', giaTriKhaiBao: declared, giaTriThucLuc: actual, ghiChuCongKhai: note || null } });
}

export async function buildRankings({ metric = 'ARMY', resource = '', admin = false }, db = prisma) {
  if (!RANKING_METRICS[metric]) throw new Error('Chỉ số xếp hạng không hợp lệ.');
  const [cities, declarations] = await Promise.all([
    db.thanh.findMany({ select: { id: true, ten: true, tenThaiThu: true, chau: true, vungKiemSoat: true, phongCachAI: true, aiTuTri: true, mauDanhDau: true } }),
    db.khaiBaoXepHang.findMany({ where: { chiSo: metric, taiNguyen: resource || '' } }),
  ]);
  const declarationByCity = new Map(declarations.map((row) => [row.thanhId, row]));
  const rows = [];
  for (const city of cities) {
    const actual = await actualCityMetric(city.id, metric, resource, db);
    const declaration = declarationByCity.get(city.id);
    const ratio = declaredRatio(city.phongCachAI, seededNumber(`${city.id}:${metric}:${resource}:report`));
    const publicValue = declaration ? Math.min(actual, declaration.giaTriKhaiBao) : city.aiTuTri ? Math.floor(actual * ratio) : actual;
    rows.push({ cityId: city.id, city: city.ten, governor: city.tenThaiThu, region: city.vungKiemSoat || city.chau, color: city.mauDanhDau, publicValue, declared: Boolean(declaration), note: declaration?.ghiChuCongKhai || null, ...(admin ? { actualValue: actual, concealed: actual - publicValue, truthRate: actual ? Math.round(publicValue / actual * 100) : 100 } : {}) });
  }
  rows.sort((a, b) => (admin ? b.actualValue - a.actualValue : b.publicValue - a.publicValue) || a.city.localeCompare(b.city, 'vi'));
  return { metric, metricLabel: RANKING_METRICS[metric], resource: resource || null, adminView: admin, rows: rows.map((row, index) => ({ ...row, rank: index + 1 })) };
}

export async function refreshAiDeclarations(ngayTheGioi = 1, db = prisma) {
  const cities = await db.thanh.findMany({ where: { aiTuTri: true }, select: { id: true, phongCachAI: true } });
  const metrics = ['ARMY', 'ARMY_POWER', 'TREASURY', 'GOLD', 'POPULATION', 'VICTORIES', 'PROSPERITY', 'SITE_OUTPUT'];
  let updated = 0;
  const fallbackReporter = await db.user.findFirst({ where: { systemRole: 'ADMIN' }, select: { id: true } });
  for (const city of cities) {
    const reporter = await db.thanhAssignment.findFirst({ where: { thanhId: city.id, active: true }, select: { userId: true } });
    if (!reporter?.userId && !fallbackReporter?.id) continue;
    for (const metric of metrics) {
    const actual = await actualCityMetric(city.id, metric, '', db);
    const ratio = declaredRatio(city.phongCachAI, seededNumber(`${city.id}:${metric}:${ngayTheGioi}`));
    await db.khaiBaoXepHang.upsert({ where: { thanhId_chiSo_taiNguyen: { thanhId: city.id, chiSo: metric, taiNguyen: '' } }, update: { giaTriKhaiBao: Math.floor(actual * ratio), giaTriThucLuc: actual, khaiBaoAt: new Date() }, create: { thanhId: city.id, nguoiKhaiBaoId: reporter?.userId || fallbackReporter.id, chiSo: metric, taiNguyen: '', giaTriKhaiBao: Math.floor(actual * ratio), giaTriThucLuc: actual, ghiChuCongKhai: 'Báo cáo do bộ máy AI địa phương lập.' } });
    updated += 1;
    }
  }
  return updated;
}
