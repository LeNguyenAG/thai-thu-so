import crypto from 'node:crypto';
import { z } from 'zod';
import prisma from '../config/prisma.js';
import { canManageThanh } from '../middlewares/auth.middleware.js';
import { AppError } from '../utils/http.js';
import { CORPS_POSITIONS, DEFAULT_AUTONOMY_RULES, corpsReadiness } from '../services/corps.rules.js';

const positions = Object.keys(CORPS_POSITIONS);
const compositionSchema = z.array(z.object({ daoQuanId: z.number().int().positive(), soLuong: z.number().int().min(1), viTri: z.enum(positions).default('TRUNG_QUAN'), uuTien: z.number().int().min(0).max(100).default(50) })).max(30).superRefine((items, ctx) => {
  const seen = new Set();
  items.forEach((item, index) => { if (seen.has(item.daoQuanId)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, 'daoQuanId'], message: 'Một khối quân chỉ được ghi một lần trong quân đoàn.' }); seen.add(item.daoQuanId); });
}).default([]);
const rulesSchema = z.object({
  rutKhiDichManhHonPhanTram: z.number().int().min(0).max(200).default(35),
  rutKhiLuongConPhanTram: z.number().int().min(0).max(100).default(12),
  tuCuuVienDongMinh: z.boolean().default(true), duocDanhMucTieuCoHoi: z.boolean().default(false),
  khongRoiTuyenDaDuyet: z.boolean().default(true), uuTienBaoToanChuTuong: z.boolean().default(true),
}).default(DEFAULT_AUTONOMY_RULES);
const corpsSchema = z.object({ ten: z.string().trim().min(3).max(120), chuTuongId: z.number().int().positive(), phoTuongId: z.number().int().positive().nullable().optional(), quanSuId: z.number().int().positive().nullable().optional(), bienChe: compositionSchema, quyTacTuXu: rulesSchema });

function assertManage(user, cityId) { if (!canManageThanh(user, cityId)) throw new AppError(403, 'Bạn không có quyền tổ chức quân đoàn tại thành này.'); }
function corpsInclude() { return { chuTuong: true, phoTuong: true, quanSu: true, bienChe: { include: { daoQuan: true }, orderBy: [{ viTri: 'asc' }, { uuTien: 'desc' }] } }; }

async function validateCorps(cityId, data, currentId = null) {
  if (data.phoTuongId && data.phoTuongId === data.chuTuongId) throw new AppError(400, 'Chủ tướng và phó tướng phải là hai người khác nhau.');
  const [commanders, adviser, armies, used, existingCommand] = await Promise.all([
    prisma.tuongLinh.findMany({ where: { id: { in: [data.chuTuongId, data.phoTuongId].filter(Boolean) }, thanhId: cityId, dangSong: true } }),
    data.quanSuId ? prisma.nhanTai.findFirst({ where: { id: data.quanSuId, thanhId: cityId, dangSong: true } }) : null,
    prisma.daoQuan.findMany({ where: { id: { in: data.bienChe.map((row) => row.daoQuanId) }, thanhId: cityId } }),
    prisma.bienCheQuanDoan.groupBy({ by: ['daoQuanId'], where: { quanDoan: { thanhId: cityId, ...(currentId ? { id: { not: currentId } } : {}) } }, _sum: { soLuong: true } }),
    prisma.quanDoan.findFirst({ where: { thanhId: cityId, chuTuongId: data.chuTuongId, trangThai: { not: 'GIAI_TAN' }, ...(currentId ? { id: { not: currentId } } : {}) }, select: { ten: true } }),
  ]);
  if (!commanders.some((row) => row.id === data.chuTuongId) || (data.phoTuongId && !commanders.some((row) => row.id === data.phoTuongId))) throw new AppError(400, 'Chủ tướng hoặc phó tướng không thuộc thành hay không còn tại ngũ.');
  if (data.quanSuId && !adviser) throw new AppError(400, 'Quân sư không thuộc thành hoặc không còn hoạt động.');
  if (existingCommand) throw new AppError(409, `${commanders.find((row) => row.id === data.chuTuongId)?.ten || 'Tướng này'} đang làm chủ tướng ${existingCommand.ten}.`);
  const byId = new Map(armies.map((row) => [row.id, row])); const usedById = new Map(used.map((row) => [row.daoQuanId, Number(row._sum.soLuong || 0)]));
  for (const item of data.bienChe) {
    const army = byId.get(item.daoQuanId); if (!army) throw new AppError(400, `Khối quân ${item.daoQuanId} không thuộc thành.`);
    const remain = Math.max(0, army.soLuong - Number(usedById.get(army.id) || 0));
    if (item.soLuong > remain) throw new AppError(400, `${army.binhChung} cấp ${army.capDo} chỉ còn ${remain.toLocaleString('vi-VN')} quân chưa biên chế vào quân đoàn khác.`);
  }
}

export async function createCorps(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = corpsSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Hồ sơ quân đoàn hoặc biên chế không hợp lệ.', parsed.error.flatten());
  await validateCorps(cityId, parsed.data);
  const maHieu = `QD-${cityId}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const corps = await prisma.$transaction(async (tx) => {
    const row = await tx.quanDoan.create({ data: { thanhId: cityId, ten: parsed.data.ten, maHieu, chuTuongId: parsed.data.chuTuongId, phoTuongId: parsed.data.phoTuongId || null, quanSuId: parsed.data.quanSuId || null, quyTacTuXu: parsed.data.quyTacTuXu } });
    if (parsed.data.bienChe.length) await tx.bienCheQuanDoan.createMany({ data: parsed.data.bienChe.map((item) => ({ quanDoanId: row.id, ...item })) });
    return tx.quanDoan.findUnique({ where: { id: row.id }, include: corpsInclude() });
  });
  res.json({ message: `Đã lập ${corps.ten} với mã hiệu ${corps.maHieu}.`, corps: { ...corps, readiness: corpsReadiness(corps) } });
}

export async function updateCorps(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const id = Number(req.params.corpsId); const parsed = corpsSchema.safeParse(req.body);
  const current = await prisma.quanDoan.findFirst({ where: { id, thanhId: cityId }, include: { hanhQuan: { where: { trangThai: { in: ['CHUAN_BI', 'DANG_DI', 'GIAO_TRANH'] } }, take: 1 } } });
  if (!parsed.success || !current) throw new AppError(400, 'Không tìm thấy quân đoàn hoặc hồ sơ sửa đổi không hợp lệ.');
  if (current.hanhQuan.length) throw new AppError(409, 'Quân đoàn đang nhận lệnh ngoài thành, không thể đổi biên chế hoặc chỉ huy.');
  await validateCorps(cityId, parsed.data, id);
  const corps = await prisma.$transaction(async (tx) => {
    await tx.bienCheQuanDoan.deleteMany({ where: { quanDoanId: id } });
    if (parsed.data.bienChe.length) await tx.bienCheQuanDoan.createMany({ data: parsed.data.bienChe.map((item) => ({ quanDoanId: id, ...item })) });
    return tx.quanDoan.update({ where: { id }, data: { ten: parsed.data.ten, chuTuongId: parsed.data.chuTuongId, phoTuongId: parsed.data.phoTuongId || null, quanSuId: parsed.data.quanSuId || null, quyTacTuXu: parsed.data.quyTacTuXu, phoiHop: { increment: 1 } }, include: corpsInclude() });
  });
  res.json({ message: `Đã cập nhật biên chế ${corps.ten}.`, corps: { ...corps, readiness: corpsReadiness(corps) } });
}

export async function disbandCorps(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId); const id = Number(req.params.corpsId);
  const active = await prisma.hanhQuan.count({ where: { quanDoanId: id, trangThai: { in: ['CHUAN_BI', 'DANG_DI', 'GIAO_TRANH'] } } });
  const corps = await prisma.quanDoan.findFirst({ where: { id, thanhId: cityId } });
  if (!corps) throw new AppError(404, 'Không tìm thấy quân đoàn.');
  if (active) throw new AppError(409, 'Không thể giải tán quân đoàn đang tập kết hoặc ở ngoài thành.');
  await prisma.quanDoan.delete({ where: { id } });
  res.json({ message: `Đã giải tán ${corps.ten}; quân vẫn còn nguyên trong các khối biên chế của thành.` });
}

export { corpsInclude };
