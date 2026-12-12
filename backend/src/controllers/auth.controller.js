import { z } from 'zod';
import prisma from '../config/prisma.js';
import { hashPassword, signToken, verifyPassword } from '../services/auth.service.js';
import { AppError } from '../utils/http.js';
import { serializeThanh } from '../utils/serializers.js';
import { toSlug } from '../utils/slug.js';
import { territoryAt } from '../services/mapTerritory.rules.js';

const registerSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(72),
  tenThanh: z.string().trim().min(2).max(120),
});

const loginSchema = z.object({
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(1),
});

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    systemRole: user.systemRole,
    lastActiveAt: user.lastActiveAt,
    tuocVi: user.tuocViSoHuu?.[0] || null,
    assignments: user.assignments?.map((assignment) => ({
      role: assignment.role,
      thanh: serializeThanh(assignment.thanh),
    })) || [],
  };
}

export async function register(req, res) {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Thông tin đăng ký chưa hợp lệ.', parsed.error.flatten().fieldErrors);

  const { displayName, email, password, tenThanh } = parsed.data;
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) throw new AppError(409, 'Email này đã được sử dụng.');

  const baseSlug = toSlug(tenThanh) || `thanh-${Date.now()}`;
  const existingThanh = await prisma.thanh.findFirst({
    where: { OR: [{ ten: tenThanh }, { slug: baseSlug }] },
  });
  if (existingThanh) throw new AppError(409, 'Tên thành trì này đã tồn tại.');

  const cityCount = await prisma.thanh.count();
  const toaDoX = 10 + ((cityCount * 17) % 80);
  const toaDoY = 12 + ((cityCount * 29) % 76);
  const passwordHash = await hashPassword(password);

  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: { displayName, email, passwordHash, systemRole: 'GOVERNOR' },
    });
    const thanh = await tx.thanh.create({
      data: {
        ten: tenThanh,
        slug: baseSlug,
        toaDoX,
        toaDoY,
        chau: territoryAt(toaDoX, toaDoY),
        vungKiemSoat: territoryAt(toaDoX, toaDoY),
        aiTuTri: false,
        tenThaiThu: displayName,
        moTa: `Thành trì do ${displayName} cai quản.`,
      },
    });
    await tx.thanhAssignment.create({
      data: { userId: createdUser.id, thanhId: thanh.id, role: 'GOVERNOR' },
    });
    await tx.eventLog.create({
      data: {
        thanhId: thanh.id,
        loai: 'BO_NHIEM',
        tieuDe: 'Tân thái thú nhậm chức',
        noiDung: `${displayName} nhận ấn tín và chính thức cai quản ${tenThanh}.`,
        mucDo: 'success',
        ngayTheGioi: 1,
      },
    });
    return tx.user.findUnique({
      where: { id: createdUser.id },
      include: { assignments: { include: { thanh: true } }, tuocViSoHuu: { where: { active: true }, include: { thanhTrungTam: true } } },
    });
  });

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}

export async function login(req, res) {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Email hoặc mật khẩu chưa hợp lệ.');

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    include: {
      assignments: {
        where: { active: true },
        include: { thanh: true },
      },
      tuocViSoHuu: {
        where: { active: true },
        include: { thanhTrungTam: true },
        orderBy: { phongAt: 'desc' },
      },
    },
  });

  if (!user || !user.isActive || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    throw new AppError(401, 'Email hoặc mật khẩu không đúng.');
  }

  user.lastActiveAt = new Date();
  await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: user.lastActiveAt } });

  const governedCityIds = user.assignments.filter((item) => item.role === 'GOVERNOR').map((item) => item.thanhId);
  if (governedCityIds.length) {
    await prisma.thanh.updateMany({ where: { id: { in: governedCityIds } }, data: { aiTuTri: false } });
    for (const assignment of user.assignments) if (governedCityIds.includes(assignment.thanhId)) assignment.thanh.aiTuTri = false;
  }

  res.json({ token: signToken(user), user: publicUser(user) });
}

const aiControlSchema = z.object({ enabled: z.boolean() });
export async function setCityAiControl(req, res) {
  const parsed = aiControlSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Trạng thái AI không hợp lệ.');
  const cityIds = req.user.assignments.filter((item) => item.role === 'GOVERNOR').map((item) => item.thanhId);
  if (!cityIds.length) throw new AppError(400, 'Tài khoản không trực tiếp quản lý thành nào.');
  await prisma.thanh.updateMany({ where: { id: { in: cityIds } }, data: { aiTuTri: parsed.data.enabled } });
  res.json({ message: parsed.data.enabled ? 'AI sẽ thay bạn duy trì thành sau khi đăng xuất.' : 'Thành tiếp tục chờ người chơi điều hành.', enabled: parsed.data.enabled });
}

export async function me(req, res) {
  res.json({ user: publicUser(req.user) });
}
