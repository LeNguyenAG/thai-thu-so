import prisma from '../config/prisma.js';
import { runWorldTick } from '../services/worldTick.service.js';
import { fastForwardWorldTime } from '../services/timeAcceleration.service.js';
import { z } from 'zod';
import { AppError } from '../utils/http.js';

export async function getWorldStatus(req, res) {
  const world = await prisma.worldState.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, ngayHienTai: 1 },
  });
  res.json({ world });
}

export async function triggerWorldTick(req, res) {
  const result = await runWorldTick({ source: `manual:${req.user.id}` });
  res.json({ message: result.skipped ? result.reason : 'Chu kỳ thế giới đã hoàn tất.', result });
}

const fastForwardSchema = z.object({ hours: z.coerce.number().int().min(1).max(168) });
export async function triggerFastForward(req, res) {
  const parsed = fastForwardSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Số giờ tua phải từ 1 đến 168 giờ.');
  const result = await fastForwardWorldTime(parsed.data.hours, req.user);
  res.json({ message: result.skipped ? result.reason : `Đã tua toàn bộ thế giới ${result.hours} giờ, tương đương ${result.gameYears} năm game trọn vẹn.`, result });
}
