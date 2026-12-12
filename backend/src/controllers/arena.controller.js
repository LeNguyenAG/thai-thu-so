import { z } from 'zod';
import { getArenaBootstrap, recordArenaMatchLog, runParallelAiSkirmishes } from '../services/arena.service.js';
import { AppError } from '../utils/http.js';

export async function bootstrapArena(req, res) {
  const data = await getArenaBootstrap();
  res.json(data);
}

const parallelSchema = z.object({
  regions: z.array(z.any()).min(2).max(22),
  lockedCodes: z.array(z.string()).default([]),
  count: z.number().int().min(1).max(6).default(3),
});

export async function simulateParallelArena(req, res) {
  const parsed = parallelSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Dữ liệu mô phỏng chiến sự song song không hợp lệ.');
  const output = await runParallelAiSkirmishes(parsed.data);
  res.json(output);
}

const recordSchema = z.object({
  title: z.string().trim().min(3).max(180),
  content: z.string().trim().min(3).max(800),
  metadata: z.record(z.string(), z.any()).optional(),
});

export async function saveArenaMatchLog(req, res) {
  const parsed = recordSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Dữ liệu chiến báo không hợp lệ.');
  const primaryCityId = req.user?.assignments?.find((a) => a.active)?.thanhId || null;
  const log = await recordArenaMatchLog({ thanhId: primaryCityId, ...parsed.data });
  res.json({ message: 'Đã ghi chiến báo vào sử ký.', log });
}
