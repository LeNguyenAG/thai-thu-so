import { z } from 'zod';
import prisma from '../config/prisma.js';
import { REGION_CATALOG } from '../services/regionDiplomacy.service.js';
import { ensureImperialDefaults } from '../services/imperialDefaults.service.js';
import { buildImperialSuccessionBoard, evaluateTitleCandidate, processAutomaticTitles, proclaimEmperor, renameTitle, titleRegalia, titleReviewSchedule, TITLE_HIERARCHY, TITLE_LABELS, TITLE_REQUIREMENTS } from '../services/title.service.js';
import { AppError } from '../utils/http.js';

const proclaimSchema = z.object({ dynastyName: z.string().trim().max(50).default('') });
const renameSchema = z.object({ danhXung: z.string().trim().min(2).max(120) });

export async function getTitles(req, res) {
  await ensureImperialDefaults();
  const world = await prisma.worldState.findUnique({ where: { id: 1 }, select: { ngayHienTai: true } });
  const currentYear = Number(world?.ngayHienTai || 1);
  const titleChanges = await processAutomaticTitles(currentYear);
  const titles = await prisma.tuocVi.findMany({
    where: { active: true },
    include: {
      nguoiNhan: { select: { id: true, displayName: true, systemRole: true, quanChuc: { where: { trangThai: 'DANG_NHIEM', NOT: { ma: { startsWith: 'THAI_THU_' } } }, select: { id: true, ten: true, phamCap: true, nganh: true }, take: 1 }, assignments: { where: { active: true, role: 'GOVERNOR' }, select: { thanh: { select: { id: true, ten: true } } }, take: 5 } } },
      nguoiPhong: { select: { id: true, displayName: true } },
      thanhTrungTam: { select: { id: true, ten: true, chau: true, vungKiemSoat: true } },
    },
    orderBy: [{ capBac: 'asc' }, { phongAt: 'asc' }],
  });
  const succession = await buildImperialSuccessionBoard();
  const powerByUser = new Map(succession.map((row) => [row.userId, row.evaluation]));
  res.json({ currentYear, titleChanges, titles: titles.map((title) => {
    const evaluation = powerByUser.get(title.userId); const schedule = titleReviewSchedule(title.userId, currentYear + 1);
    return { ...title, regalia: titleRegalia(title), currentOffice: title.nguoiNhan.quanChuc[0] || null, governedCities: title.nguoiNhan.assignments.map((row) => row.thanh), metrics: evaluation ? { powerScore: evaluation.powerScore, congLao: evaluation.congLao, armyPower: evaluation.armyPower, treasuryPower: evaluation.treasuryPower, resourcePower: evaluation.resourcePower, population: evaluation.population, influence: evaluation.influence, territoryCount: evaluation.territoryCount, victories: evaluation.victories, conquests: evaluation.conquests } : null, review: schedule };
  }), titleLabels: TITLE_LABELS, hierarchy: TITLE_HIERARCHY, requirements: TITLE_REQUIREMENTS, regions: REGION_CATALOG, succession: succession.slice(0, 30).map(({ evaluation, ...row }) => ({ ...row, victories: evaluation.victories, conquests: evaluation.conquests, congLao: evaluation.congLao, powerScore: evaluation.powerScore, armyPower: evaluation.armyPower, territoryCount: evaluation.territoryCount })), automatic: true });
}

export async function getOwnTitleEvaluation(req, res) {
  res.json({ ownEvaluation: await evaluateTitleCandidate(req.user.id) });
}

export async function proclaimOwnEmpire(req, res) {
  const parsed = proclaimSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Tên triều đại chưa hợp lệ.', parsed.error.flatten());
  try { const result = await proclaimEmperor(req.user.id, parsed.data.dynastyName); res.json({ message: `Đã tuyên cáo ${result.title.danhXung}. Bạn hiện có toàn quyền của một Vua.`, result }); }
  catch (error) { throw new AppError(400, error.message); }
}

export async function updateTitleName(req, res) {
  const parsed = renameSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Danh xưng chưa hợp lệ.', parsed.error.flatten());
  try { const title = await renameTitle({ titleId: Number(req.params.titleId), actor: req.user, danhXung: parsed.data.danhXung }); res.json({ message: `Đã đổi danh xưng thành ${title.danhXung}.`, title }); }
  catch (error) { throw new AppError(400, error.message); }
}
