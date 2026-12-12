import { z } from 'zod';
import prisma from '../config/prisma.js';
import { canManageThanh } from '../middlewares/auth.middleware.js';
import { householdPage, populationDashboard, recruitHouseholdMember, updatePopulationPolicy } from '../services/population.service.js';
import { OCCUPATION_POLICIES } from '../services/civilUnrest.rules.js';
import { updateOccupationPolicy } from '../services/civilUnrest.service.js';
import { AppError } from '../utils/http.js';
import { UNIT_RULES } from '../services/military.rules.js';

const policySchema = z.object({ luongNhapNguCoBan: z.coerce.number().int().min(2).max(50), aiHoTroKhiVang: z.boolean(), chinhSachSinhSan: z.enum(['HAN_CHE', 'CAN_BANG', 'KHUYEN_SINH']).default('CAN_BANG'), chinhSachGiaoDuc: z.enum(['TU_TUC', 'CO_BAN', 'KHAI_HOA']).default('CO_BAN'), dauTuGiaoDuc: z.coerce.number().int().min(0).max(100).default(10) });
const householdRecruitSchema = z.object({ householdIndex: z.number().int().min(0), maHo: z.string().min(3).max(40), nguonId: z.string().min(2).max(50), binhChung: z.enum(Object.keys(UNIT_RULES)).default('BO_BINH') });
const occupationPolicySchema = z.object({ chinhSachCaiTri: z.enum(['AN_DAN', 'DUNG_NGUOI_CU', 'CUONG_CHE']) });

function resolveCityId(req) {
  if (['KING', 'ADMIN'].includes(req.user.systemRole) && req.query.thanhId) return Number(req.query.thanhId);
  return req.user.assignments.find((row) => row.role === 'GOVERNOR')?.thanhId || req.user.assignments[0]?.thanhId;
}

export async function getPopulation(req, res) {
  let cityId = resolveCityId(req);
  if (!cityId && ['KING', 'ADMIN'].includes(req.user.systemRole)) cityId = (await prisma.thanh.findFirst({ orderBy: { id: 'asc' }, select: { id: true } }))?.id;
  if (!cityId) throw new AppError(404, 'Chưa có thành trì để mở sổ hộ tịch.');
  const [dashboard, cities] = await Promise.all([
    populationDashboard(cityId),
    ['KING', 'ADMIN'].includes(req.user.systemRole) ? prisma.thanh.findMany({ select: { id: true, ten: true, tenThaiThu: true }, orderBy: { ten: 'asc' } }) : Promise.resolve([]),
  ]);
  if (!dashboard) throw new AppError(404, 'Không tìm thấy thành trì.');
  res.json({ ...dashboard, cities, occupationPolicies: OCCUPATION_POLICIES, canManage: canManageThanh(req.user, cityId) });
}

export async function getHouseholds(req, res) {
  const cityId = resolveCityId(req); if (!cityId) throw new AppError(404, 'Chưa có thành trì để mở hộ tịch.');
  const result = await householdPage(cityId, { page: Number(req.query.page || 1), pageSize: Number(req.query.pageSize || 24), onlyEligible: req.query.onlyEligible === 'true', cursor: req.query.cursor === undefined ? null : Number(req.query.cursor) });
  if (!result) throw new AppError(404, 'Không tìm thấy thành trì.');
  res.json(result);
}

export async function recruitFromHousehold(req, res) {
  const cityId = Number(req.params.thanhId); if (!canManageThanh(req.user, cityId)) throw new AppError(403, 'Bạn không có quyền tuyển đinh tại thành này.');
  const parsed = householdRecruitSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Hộ dân, người được tuyển hoặc binh chủng không hợp lệ.');
  res.json(await recruitHouseholdMember({ cityId, ...parsed.data }));
}

export async function patchOccupationPolicy(req, res) {
  const cityId = Number(req.params.thanhId); if (!canManageThanh(req.user, cityId)) throw new AppError(403, 'Bạn không có quyền đặt chính sách cai trị thành này.');
  const parsed = occupationPolicySchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Chính sách cai trị không hợp lệ.');
  const city = await prisma.thanh.findUnique({ where: { id: cityId }, include: { tinhTrangDanChung: true } });
  if (!city?.tinhTrangDanChung) throw new AppError(404, 'Chưa có sổ dân tâm cho thành này.');
  await updateOccupationPolicy(cityId, parsed.data.chinhSachCaiTri);
  await prisma.nhatKyDanCu.create({ data: { thanhId: cityId, loai: 'CHINH_SACH_CHIEM_DONG', ngayTheGioi: city.ngayHienTai, noiDung: `Chuyển chính sách cai trị sang ${OCCUPATION_POLICIES[parsed.data.chinhSachCaiTri].name}.`, bienDong: parsed.data } });
  res.json({ message: `Đã áp dụng chính sách ${OCCUPATION_POLICIES[parsed.data.chinhSachCaiTri].name}.` });
}

export async function patchPopulationPolicy(req, res) {
  const cityId = Number(req.params.thanhId); if (!canManageThanh(req.user, cityId)) throw new AppError(403, 'Bạn không có quyền sửa chính sách dân cư thành này.');
  const parsed = policySchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Tiền nhập ngũ hoặc cấu hình AI không hợp lệ.');
  const result = await updatePopulationPolicy({ cityId, enlistmentPay: parsed.data.luongNhapNguCoBan, offlineAi: parsed.data.aiHoTroKhiVang, birthPolicy: parsed.data.chinhSachSinhSan, educationPolicy: parsed.data.chinhSachGiaoDuc, educationInvestment: parsed.data.dauTuGiaoDuc });
  await prisma.nhatKyDanCu.create({ data: { thanhId: cityId, loai: 'CHINH_SACH_DAN_CU', ngayTheGioi: result.city.ngayHienTai, noiDung: `Tiền nhập ngũ ${parsed.data.luongNhapNguCoBan} bạc/người; sinh sản ${parsed.data.chinhSachSinhSan}; giáo dục ${parsed.data.chinhSachGiaoDuc} mức ${parsed.data.dauTuGiaoDuc}; AI khi vắng ${parsed.data.aiHoTroKhiVang ? 'bật' : 'tắt'}.`, bienDong: parsed.data } });
  res.json({ message: 'Đã cập nhật chính sách dân số, giáo dục và tuyển đinh.', policy: result.population });
}
