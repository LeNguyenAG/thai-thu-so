import prisma from '../config/prisma.js';
import { isSessionValid, verifyToken } from '../services/auth.service.js';
import { AppError, asyncHandler } from '../utils/http.js';

export const requireAuth = asyncHandler(async (req, res, next) => {
  const authorization = req.headers.authorization || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : null;

  if (!token) throw new AppError(401, 'Bạn cần đăng nhập để tiếp tục.');

  try {
    const payload = verifyToken(token);
    if (payload.sid && !isSessionValid(payload.sub, payload.sid)) {
      throw new AppError(401, 'Tài khoản này vừa được đăng nhập ở thiết bị khác — phiên cũ đã tự động đăng xuất.');
    }
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        assignments: {
          where: { active: true },
          include: { thanh: true },
        },
        tuocViSoHuu: {
          where: { active: true },
          include: { thanhTrungTam: { select: { id: true, ten: true, chau: true, vungKiemSoat: true } } },
          orderBy: { phongAt: 'desc' },
        },
      },
    });

    if (!user || !user.isActive) throw new AppError(401, 'Tài khoản không còn hiệu lực.');
    const now = new Date();
    if (!user.lastActiveAt || now.getTime() - new Date(user.lastActiveAt).getTime() > 60_000) {
      await prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: now } });
      user.lastActiveAt = now;
    }
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
  }
});

export function requireSystemRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.systemRole)) {
      return next(new AppError(403, 'Bạn không có quyền thực hiện thao tác này.'));
    }
    return next();
  };
}

export function canManageThanh(user, thanhId) {
  if (user.systemRole === 'KING' || user.systemRole === 'ADMIN') return true;
  return user.assignments.some(
    (assignment) => assignment.thanhId === Number(thanhId)
      && assignment.active
      && assignment.role === 'GOVERNOR',
  );
}
