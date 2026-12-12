import { z } from 'zod';
import prisma from '../config/prisma.js';
import { env } from '../config/env.js';
import { canManageThanh } from '../middlewares/auth.middleware.js';
import { AppError } from '../utils/http.js';

const createSchema = z.object({
  thanhId: z.coerce.number().int().positive(),
  tieuDe: z.string().trim().min(4).max(180),
  noiDung: z.string().trim().min(20).max(5000),
  mucDo: z.enum(['THUONG', 'QUAN_TRONG', 'KHAN_CAP']).default('THUONG'),
});

const delayFactor = {
  THUONG: 3,
  QUAN_TRONG: 2,
  KHAN_CAP: 1,
};

export async function danhSachTauChuong(req, res) {
  const where = req.user.systemRole === 'KING'
    ? {}
    : { OR: [{ authorId: req.user.id }, { thanhId: { in: req.user.assignments.map((item) => item.thanhId) } }] };

  const tauChuong = await prisma.tauChuong.findMany({
    where,
    orderBy: { submittedAt: 'desc' },
    take: 100,
    include: {
      thanh: { select: { id: true, ten: true } },
      author: { select: { displayName: true } },
    },
  });

  res.json({ tauChuong });
}

export async function guiTauChuong(req, res) {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Nội dung tấu chương chưa hợp lệ.', parsed.error.flatten().fieldErrors);
  if (!canManageThanh(req.user, parsed.data.thanhId)) throw new AppError(403, 'Bạn không được thay mặt thành này dâng tấu.');

  const thanh = await prisma.thanh.findUnique({ where: { id: parsed.data.thanhId } });
  if (!thanh) throw new AppError(404, 'Không tìm thấy thành trì.');

  const delayMinutes = Math.max(2, env.TICK_MINUTES * delayFactor[parsed.data.mucDo]);
  const duKienXuLy = new Date(Date.now() + delayMinutes * 60_000);

  const tauChuong = await prisma.$transaction(async (tx) => {
    const created = await tx.tauChuong.create({
      data: {
        ...parsed.data,
        authorId: req.user.id,
        duKienXuLy,
      },
      include: { thanh: { select: { id: true, ten: true } } },
    });
    await tx.eventLog.create({
      data: {
        thanhId: thanh.id,
        loai: 'TAU_CHUONG',
        tieuDe: 'Sứ giả rời thành',
        noiDung: `Tấu chương “${parsed.data.tieuDe}” đã lên đường về triều. Dự kiến sớm nhất ${duKienXuLy.toLocaleString('vi-VN')}.`,
        mucDo: 'info',
        visibility: 'CITY_ONLY',
        ngayTheGioi: thanh.ngayHienTai,
      },
    });
    return created;
  });

  res.status(201).json({
    message: 'Tấu chương đã được chuyển cho sứ giả. Triều đình sẽ hồi đáp sau thời gian chờ.',
    tauChuong,
  });
}
