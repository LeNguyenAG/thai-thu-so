import { z } from 'zod';
import prisma from '../config/prisma.js';
import { AppError } from '../utils/http.js';
import { createBattleFromCities, finishBattle } from '../services/military.service.js';
import { toSlug } from '../utils/slug.js';
import { hashPassword } from '../services/auth.service.js';
import { getSeasonAt } from '../services/resourceEconomy.rules.js';
import { climateAt } from '../services/climate.rules.js';
import { FORMATION_FACTORS } from '../services/military.rules.js';
import { listOpenRooms } from '../services/multiplayer.service.js';

const formationTypes = Object.keys(FORMATION_FACTORS);

const createSchema = z.object({
  thanhTanCongId: z.number().int().positive(),
  thanhPhongThuId: z.number().int().positive(),
  lyDo: z.string().trim().min(5).max(500),
  tranDiaTanCong: z.enum(formationTypes),
  tranDiaPhongThu: z.enum(formationTypes),
});

export async function getAdminConsole(req, res) {
  const [cities, battles, logs, users, world] = await Promise.all([
    prisma.thanh.findMany({ include: { phe: true, daoQuan: true, assignments: { where: { active: true, role: 'GOVERNOR' }, include: { user: { select: { id: true, email: true, displayName: true } } } } }, orderBy: { ten: 'asc' } }),
    prisma.tranDanh.findMany({ include: { thanhTanCong: { select: { ten: true, phe: true } }, thanhPhongThu: { select: { ten: true, phe: true } } }, orderBy: { createdAt: 'desc' }, take: 40 }),
    prisma.adminAuditLog.findMany({ include: { user: { select: { displayName: true } } }, orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.user.findMany({
      select: {
        id: true,
        email: true,
        displayName: true,
        systemRole: true,
        isActive: true,
        assignments: { where: { active: true }, include: { thanh: { select: { id: true, ten: true, chau: true } } } },
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.worldState.upsert({ where: { id: 1 }, update: {}, create: { id: 1, ngayHienTai: 1 } }),
  ]);
  res.json({ cities, battles, logs, users, world, onlineRooms: listOpenRooms() });
}

export async function adminDeleteBattle(req, res) {
  const battleId = Number(req.params.battleId);
  if (!Number.isInteger(battleId) || battleId <= 0) throw new AppError(400, 'Mã trận đánh không hợp lệ.');
  const battle = await prisma.tranDanh.findUnique({ where: { id: battleId } });
  if (!battle) throw new AppError(404, 'Không tìm thấy trận đánh cần xóa.');

  await prisma.$transaction(async (tx) => {
    await tx.hiepTranDanh.deleteMany({ where: { tranDanhId: battleId } });
    await tx.tranDanh.delete({ where: { id: battleId } });
    await tx.adminAuditLog.create({
      data: {
        userId: req.user.id,
        hanhDong: 'XOA_TRAN_DANH',
        doiTuong: 'TranDanh',
        doiTuongId: String(battleId),
        chiTiet: { ten: battle.ten, trangThai: battle.trangThai },
      },
    });
  });

  res.json({ message: `Đã xóa trận "${battle.ten}" (#${battleId}) khỏi hệ thống.` });
}

export async function adminCreateBattle(req, res) {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success || parsed.data.thanhTanCongId === parsed.data.thanhPhongThuId) throw new AppError(400, 'Thiết lập trận đánh của quản trò không hợp lệ.');
  const [attackerCity, defenderCity] = await Promise.all([
    prisma.thanh.findUnique({ where: { id: parsed.data.thanhTanCongId } }),
    prisma.thanh.findUnique({ where: { id: parsed.data.thanhPhongThuId } }),
  ]);
  if (!attackerCity || !defenderCity) throw new AppError(404, 'Không tìm thấy một trong hai thành tham chiến.');
  const world = await prisma.worldState.findUnique({ where: { id: 1 }, select: { kinhTeBatDauAt: true } });
  const climate = climateAt(defenderCity, getSeasonAt(world?.kinhTeBatDauAt || new Date(), new Date()));
  const weather = climate.weather;
  const battle = await createBattleFromCities({ attackerCity, defenderCity, reason: parsed.data.lyDo, weather, attackerFormation: parsed.data.tranDiaTanCong, defenderFormation: parsed.data.tranDiaPhongThu, adminMode: true });
  await prisma.adminAuditLog.create({ data: { userId: req.user.id, hanhDong: 'TAO_TRAN_DANH', doiTuong: 'TranDanh', doiTuongId: String(battle.id), chiTiet: { attacker: attackerCity.ten, defender: defenderCity.ten, ...parsed.data } } });
  res.json({ message: `Quản trò đã dựng chiến trường trong điều kiện ${climate.weatherLabel.toLowerCase()}, ${climate.temperature}°C do hệ thống khí hậu tính. Chưa bên nào được ấn định thắng.`, battle });
}

const resolveSchema = z.object({ winner: z.enum(['RANDOM', 'TAN_CONG', 'PHONG_THU']) });
export async function adminResolveBattle(req, res) {
  const parsed = resolveSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Cách phán xử không hợp lệ.');
  const battle = await prisma.tranDanh.findUnique({ where: { id: Number(req.params.battleId) }, include: { thanhTanCong: true, thanhPhongThu: true } });
  if (!battle) throw new AppError(404, 'Không tìm thấy trận đánh.');
  if (battle.trangThai === 'DA_KET_THUC') throw new AppError(400, 'Trận đánh đã kết thúc, không thể phán xử lại.');
  const forcedWinner = parsed.data.winner === 'RANDOM' ? null : parsed.data.winner;
  const result = await finishBattle(battle, forcedWinner, forcedWinner ? req.user.displayName : 'Hệ thống ngẫu nhiên theo lệnh Admin');
  await prisma.adminAuditLog.create({ data: { userId: req.user.id, hanhDong: forcedWinner ? 'AN_DINH_PHE_THANG' : 'PHAN_XU_NGAU_NHIEN', doiTuong: 'TranDanh', doiTuongId: String(battle.id), chiTiet: { requestedWinner: parsed.data.winner, actualWinner: result.ketQua, probability: result.tiLeTanCong } } });
  res.json({ message: forcedWinner ? `${result.pheThang} thắng theo phán quyết quản trò; dấu can thiệp đã được công khai.` : `${result.pheThang} thắng theo phép ngẫu nhiên có trọng số.`, battle: result });
}

const cityAdminSchema = z.object({ tenThaiThu: z.string().trim().min(2).max(120).optional(), ten: z.string().trim().min(2).max(120).optional(), doPhonVinh: z.number().int().min(0).max(100).optional(), triAn: z.number().int().min(0).max(100).optional(), phongThu: z.number().int().min(0).max(200).optional() });
export async function adminUpdateCity(req, res) {
  const parsed = cityAdminSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Thông số quản trị thành không hợp lệ.');
  const cityId = Number(req.params.thanhId);
  const current = await prisma.thanh.findUnique({ where: { id: cityId } });
  if (!current) throw new AppError(404, 'Không tìm thấy thành trì.');
  const data = { ...parsed.data };
  if (data.ten && data.ten !== current.ten) {
    if (await prisma.thanh.findFirst({ where: { ten: data.ten, NOT: { id: cityId } } })) throw new AppError(409, 'Tên thành trì này đã tồn tại.');
    data.slug = toSlug(data.ten) || current.slug;
  }
  const city = await prisma.$transaction(async (tx) => {
    const updated = await tx.thanh.update({ where: { id: cityId }, data });
    if (data.tenThaiThu && data.tenThaiThu !== current.tenThaiThu) {
      const assignments = await tx.thanhAssignment.findMany({ where: { thanhId: cityId, role: 'GOVERNOR', active: true }, select: { userId: true } });
      if (assignments.length) await tx.user.updateMany({ where: { id: { in: assignments.map((row) => row.userId) } }, data: { displayName: data.tenThaiThu } });
    }
    await tx.adminAuditLog.create({ data: { userId: req.user.id, hanhDong: 'CAP_NHAT_THANH', doiTuong: 'Thanh', doiTuongId: String(updated.id), chiTiet: data } });
    return updated;
  });
  res.json({ message: 'Tên/chức vụ và chỉ số thành đã được cập nhật đồng bộ.', city });
}

const cityAccountSchema = z.object({ thanhId: z.number().int().positive(), displayName: z.string().trim().min(2).max(120), email: z.email().transform((value) => value.toLowerCase()), password: z.string().min(8).max(72) });
export async function adminCreateCityAccount(req, res) {
  const parsed = cityAccountSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Tên, email, mật khẩu hoặc thành được giao chưa hợp lệ.');
  const city = await prisma.thanh.findUnique({ where: { id: parsed.data.thanhId }, include: { assignments: { where: { active: true, role: 'GOVERNOR' } } } });
  if (!city) throw new AppError(404, 'Không tìm thấy thành được giao.');
  if (city.assignments.length) throw new AppError(409, 'Thành này đã có tài khoản Thái thú đang hoạt động.');
  if (await prisma.user.findUnique({ where: { email: parsed.data.email } })) throw new AppError(409, 'Email này đã được sử dụng.');
  const passwordHash = await hashPassword(parsed.data.password);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({ data: { email: parsed.data.email, displayName: parsed.data.displayName, passwordHash, systemRole: 'GOVERNOR' } });
    await tx.thanhAssignment.create({ data: { userId: created.id, thanhId: city.id, role: 'GOVERNOR' } });
    await tx.thanh.update({ where: { id: city.id }, data: { aiTuTri: false, tenThaiThu: parsed.data.displayName } });
    await tx.adminAuditLog.create({ data: { userId: req.user.id, hanhDong: 'GIAO_THANH_CHO_NGUOI_CHOI', doiTuong: 'Thanh', doiTuongId: String(city.id), chiTiet: { accountId: created.id, email: created.email } } });
    return created;
  });
  res.json({ message: `Đã tạo tài khoản riêng cho ${city.ten}; AI tạm dừng khi người chơi cai trị.`, user: { id: user.id, email: user.email, displayName: user.displayName } });
}

const aiSchema = z.object({ aiTuTri: z.boolean() });
export async function adminSetCityAI(req, res) {
  const parsed = aiSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Trạng thái AI không hợp lệ.');
  const city = await prisma.thanh.update({ where: { id: Number(req.params.thanhId) }, data: { aiTuTri: parsed.data.aiTuTri } });
  await prisma.adminAuditLog.create({ data: { userId: req.user.id, hanhDong: parsed.data.aiTuTri ? 'BAT_AI_THANH' : 'TAT_AI_THANH', doiTuong: 'Thanh', doiTuongId: String(city.id), chiTiet: { aiTuTri: city.aiTuTri } } });
  res.json({ message: city.aiTuTri ? `AI đã tiếp quản ${city.ten}.` : `AI đã dừng tại ${city.ten}.`, city });
}
