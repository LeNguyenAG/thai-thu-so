import { z } from 'zod';
import prisma from '../config/prisma.js';
import { canManageThanh } from '../middlewares/auth.middleware.js';
import { AppError } from '../utils/http.js';
import { buildCourtForecast, courtDirectoryPage, courtOfficeDetail, courtSystemCatalog, governorDirectory, lobbyForOffice, manualAppointOfficial } from '../services/court.service.js';
import { buildRankings, RANKING_METRICS, submitRankingDeclaration } from '../services/ranking.service.js';
import { claimStrategicSite, listStrategicSites, reinforceStrategicSite } from '../services/strategicSites.service.js';
import { SITE_RULES } from '../services/strategicSites.rules.js';
import { synchronizeRegionColors } from '../services/regionGovernance.service.js';
import { ensureImperialDefaults } from '../services/imperialDefaults.service.js';
import { processAutomaticTitles } from '../services/title.service.js';

const claimSchema = z.object({ cityId: z.number().int().positive(), troops: z.number().int().min(20).max(100000).default(80) });
const reinforceSchema = z.object({ cityId: z.number().int().positive(), troops: z.number().int().min(1).max(100000) });
const declarationSchema = z.object({ cityId: z.number().int().positive(), metric: z.enum(Object.keys(RANKING_METRICS)), resource: z.string().max(40).default(''), value: z.number().int().min(0), note: z.string().trim().max(300).default('') });
const appointmentSchema = z.object({ userId: z.string().optional(), talentId: z.number().int().positive().optional(), hereditary: z.boolean().default(false) }).refine((row) => Boolean(row.userId) !== Boolean(row.talentId), 'Chọn đúng một người chơi hoặc nhân tài.');
const lobbySchema = z.object({ currency: z.enum(['BAC', 'VANG']).default('BAC'), amount: z.number().int().positive().max(100000000) });

function assertManage(req, cityId) {
  if (!canManageThanh(req.user, cityId)) throw new AppError(403, 'Bạn không có quyền điều động thành này.');
}

export async function getStrategicSites(req, res) {
  const regions = await synchronizeRegionColors();
  const sites = await listStrategicSites();
  res.json({ sites, rules: SITE_RULES, regions });
}

export async function claimSite(req, res) {
  const parsed = claimSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Lực lượng cắm cờ chưa hợp lệ.', parsed.error.flatten());
  assertManage(req, parsed.data.cityId);
  try { const result = await claimStrategicSite({ siteId: Number(req.params.siteId), cityId: parsed.data.cityId, troops: parsed.data.troops, userId: req.user.id }); res.json({ message: result.shared ? 'Đồng minh đã cùng tham gia khai thác.' : result.captured ? 'Đã cắm cờ và lập đồn bảo vệ.' : 'Cuộc tranh chấp chưa thành công.', result }); }
  catch (error) { throw new AppError(400, error.message); }
}

export async function reinforceSite(req, res) {
  const parsed = reinforceSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Lực lượng tăng viện chưa hợp lệ.', parsed.error.flatten());
  assertManage(req, parsed.data.cityId);
  try { const result = await reinforceStrategicSite({ siteId: Number(req.params.siteId), cityId: parsed.data.cityId, troops: parsed.data.troops }); res.json({ message: 'Đã bổ sung quân canh giữ điểm chiến lược.', result }); }
  catch (error) { throw new AppError(400, error.message); }
}

export async function getCourt(req, res) {
  const high = ['KING', 'ADMIN'].includes(req.user.systemRole);
  const requestedCursor = Number(req.query.cursor);
  await ensureImperialDefaults();
  const world = await prisma.worldState.findUnique({ where: { id: 1 }, select: { ngayHienTai: true } });
  await processAutomaticTitles(Number(world?.ngayHienTai || 1));
  const [ownAuthority, page, governors] = await Promise.all([
    high ? Promise.resolve([]) : prisma.quanChuc.findMany({ where: { userId: req.user.id, trangThai: 'DANG_NHIEM' }, select: { quyenHan: true } }),
    courtDirectoryPage({ cursor: Number.isInteger(requestedCursor) && requestedCursor > 0 ? requestedCursor : null, limit: Number(req.query.limit || 10), search: req.query.search, cityId: req.query.cityId ? Number(req.query.cityId) : null, branch: req.query.branch, grade: req.query.grade ? Number(req.query.grade) : null, sort: req.query.sort }),
    governorDirectory(),
  ]);
  const canInvestigate = high || ownAuthority.some((row) => (row.quyenHan || []).some((right) => ['DIEU_TRA_QUAN_LAI', 'DAN_HACH', 'DIEU_TRA_AN', 'PHUC_THAM', 'XET_AN'].includes(right)));
  res.json({ ...page, governors, canAppoint: high, canInvestigate, system: courtSystemCatalog() });
}

export async function getCourtForecast(req, res) { res.json(await buildCourtForecast({ userId: req.user.id })); }

export async function lobbyOffice(req, res) {
  const parsed = lobbySchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Số tiền vận động chưa hợp lệ.', parsed.error.flatten());
  const world = await prisma.worldState.findUnique({ where: { id: 1 }, select: { ngayHienTai: true } });
  try { const result = await lobbyForOffice({ officeId: Number(req.params.officeId), userId: req.user.id, ...parsed.data, ngayTheGioi: world?.ngayHienTai || 1 }); res.json({ message: `Vận động thành công: ${result.office.tenNguoiGiu} được xếp giữ chức ${result.office.ten}. Hồ sơ tham nhũng đã tăng và có thể bị Ngự sử điều tra.`, result }); }
  catch (error) { throw new AppError(400, error.message); }
}

export async function getCourtCandidates(req, res) {
  const [users, talents] = await Promise.all([
    prisma.user.findMany({ where: { isActive: true, systemRole: { in: ['GOVERNOR', 'OFFICIAL'] } }, select: { id: true, displayName: true }, orderBy: { displayName: 'asc' } }),
    prisma.nhanTai.findMany({ where: { dangSong: true }, select: { id: true, ten: true, loai: true, nangLuc: true, thanh: { select: { ten: true } } }, orderBy: [{ nangLuc: 'desc' }, { ten: 'asc' }] }),
  ]);
  res.json({ users, talents });
}

export async function getCourtOffice(req, res) {
  const office = await courtOfficeDetail(req.params.officeId);
  if (!office) throw new AppError(404, 'Không tìm thấy chức quan.');
  res.json({ office });
}

export async function investigateOffice(req, res) {
  const high = ['KING', 'ADMIN'].includes(req.user.systemRole);
  const authority = await prisma.quanChuc.findMany({ where: { userId: req.user.id, trangThai: 'DANG_NHIEM' }, select: { quyenHan: true } });
  const allowed = high || authority.some((row) => (row.quyenHan || []).some((right) => ['DIEU_TRA_QUAN_LAI', 'DAN_HACH', 'DIEU_TRA_AN', 'PHUC_THAM', 'XET_AN'].includes(right)));
  if (!allowed) throw new AppError(403, 'Chỉ Ngự sử, Hình bộ, Đại Lý Tự, Thiên tử hoặc Quản trò được điều tra quan lại.');
  const target = await courtOfficeDetail(req.params.officeId);
  if (!target) throw new AppError(404, 'Không tìm thấy chức quan cần điều tra.');
  const suspicion = Math.min(100, Math.round(target.thamNhung * .7 + Math.max(0, target.taiSanRieng - target.bongLoc * 8) / 1200 + Math.random() * 18));
  const finding = suspicion >= 65 ? 'CO_DAU_HIEU_THAM_NHUNG' : suspicion >= 38 ? 'CAN_GIAM_SAT_THEM' : 'CHUA_PHAT_HIEN_VI_PHAM';
  const world = await prisma.worldState.findUnique({ where: { id: 1 }, select: { ngayHienTai: true } });
  await prisma.eventLog.create({ data: { thanhId: target.thanhId, loai: 'DIEU_TRA_QUAN_LAI', tieuDe: `Điều tra ${target.tenNguoiGiu || target.ten}`, noiDung: `Kết luận: ${finding.replaceAll('_', ' ').toLowerCase()}. Hồ sơ đối chiếu tài sản, bổng lộc, quyền lực và lịch sử nhiệm kỳ; mức nghi vấn ${suspicion}/100.`, mucDo: suspicion >= 65 ? 'danger' : suspicion >= 38 ? 'warning' : 'info', visibility: 'COURT_ONLY', ngayTheGioi: world?.ngayHienTai || 1, metadata: { officeId: target.id, suspicion, finding, investigatorId: req.user.id } } });
  res.json({ message: `Đã kết án sơ bộ: ${finding.replaceAll('_', ' ').toLowerCase()} (${suspicion}/100).`, result: { officeId: target.id, suspicion, finding } });
}

export async function appointOffice(req, res) {
  const parsed = appointmentSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Ứng viên bổ nhiệm chưa hợp lệ.', parsed.error.flatten());
  const world = await prisma.worldState.findUnique({ where: { id: 1 }, select: { ngayHienTai: true } });
  try { const office = await manualAppointOfficial({ officeId: Number(req.params.officeId), ...parsed.data, actorId: req.user.id, ngayTheGioi: world?.ngayHienTai || 1 }); res.json({ message: `Đã bổ nhiệm ${office.tenNguoiGiu} giữ chức ${office.ten}.`, office }); }
  catch (error) { throw new AppError(400, error.message); }
}

export async function getRankings(req, res) {
  try { res.json(await buildRankings({ metric: String(req.query.metric || 'ARMY'), resource: String(req.query.resource || ''), admin: req.user.systemRole === 'ADMIN' })); }
  catch (error) { throw new AppError(400, error.message); }
}

export async function declareRanking(req, res) {
  const parsed = declarationSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Bản khai chưa hợp lệ.', parsed.error.flatten());
  assertManage(req, parsed.data.cityId);
  try { const declaration = await submitRankingDeclaration({ ...parsed.data, userId: req.user.id }); res.json({ message: 'Đã niêm yết bản khai. Số công khai không vượt thực lực thật.', declaration }); }
  catch (error) { throw new AppError(400, error.message); }
}
