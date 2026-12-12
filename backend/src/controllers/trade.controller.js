import { z } from 'zod';
import prisma from '../config/prisma.js';
import { canManageThanh } from '../middlewares/auth.middleware.js';
import { AppError } from '../utils/http.js';
import { acceptTrade, createAidConvoy, createTradeProposal, tradeDashboard } from '../services/trade.service.js';
import { assessTrade, SPECIALIZATION_RULES } from '../services/trade.rules.js';
import { geographySummary, terrainSpecializationFit } from '../services/geography.rules.js';
import { controlledRegion } from '../services/regionDiplomacy.service.js';
import { RESOURCE_TYPES } from '../services/resourceEconomy.rules.js';
import { executeRoyalTreasuryAction } from '../services/imperialTreasury.service.js';

const resourceBundle = z.record(z.string(), z.number().int().min(0)).default({});
const high = (user) => ['KING', 'ADMIN'].includes(user.systemRole);
function cityIdFor(req) { return high(req.user) && req.query.thanhId ? Number(req.query.thanhId) : req.user.assignments[0]?.thanhId; }

export async function getTrade(req, res) {
  let cityId = cityIdFor(req); if (!cityId && high(req.user)) cityId = (await prisma.thanh.findFirst({ select: { id: true }, orderBy: { id: 'asc' } }))?.id;
  const data = await tradeDashboard(cityId); if (!data) throw new AppError(404, 'Không tìm thấy thành để mở thương cục.');
  res.json({ ...data, city: { ...data.city, geography: geographySummary(data.city) }, canManage: canManageThanh(req.user, cityId), isKing: req.user.systemRole === 'KING' });
}

const proposalSchema = z.object({ thanhNhanId: z.number().int().positive(), hangGui: resourceBundle, hangNhan: resourceBundle, tienGui: z.number().int().min(0).default(0), tienNhan: z.number().int().min(0).default(0), tiLeDeXuat: z.number().min(.1).max(10).optional(), soQuanHoTong: z.number().int().min(0).max(5000).default(0), ghiChu: z.string().max(500).optional() });
export async function proposeTrade(req, res) {
  const cityId = Number(req.params.thanhId); if (!canManageThanh(req.user, cityId)) throw new AppError(403, 'Bạn không thể thay mặt thành này giao dịch.');
  const parsed = proposalSchema.safeParse(req.body); if (!parsed.success || parsed.data.thanhNhanId === cityId) throw new AppError(400, 'Đề nghị giao dịch không hợp lệ.');
  if (![...Object.values(parsed.data.hangGui), ...Object.values(parsed.data.hangNhan), parsed.data.tienGui, parsed.data.tienNhan].some((x) => x > 0)) throw new AppError(400, 'Khế ước phải có ít nhất một khoản hàng hoặc tiền.');
  const [city, target] = await Promise.all([prisma.thanh.findUnique({ where: { id: cityId } }), prisma.thanh.findUnique({ where: { id: parsed.data.thanhNhanId } })]); if (!target) throw new AppError(404, 'Không tìm thấy thành đối tác.');
  const trade = await createTradeProposal({ city, target, authorId: req.user.id, offered: parsed.data.hangGui, requested: parsed.data.hangNhan, moneyOffered: parsed.data.tienGui, moneyRequested: parsed.data.tienNhan, proposedRatio: parsed.data.tiLeDeXuat, escort: parsed.data.soQuanHoTong, note: parsed.data.ghiChu });
  const assessment = assessTrade({ offered: parsed.data.hangGui, requested: parsed.data.hangNhan, moneyOffered: parsed.data.tienGui, moneyRequested: parsed.data.tienNhan });
  res.json({ message: `Đã gửi khế ước đến ${target.ten}; độ công bằng hệ thống ${assessment.fairness}%.`, trade, assessment });
}

const respondSchema = z.object({ accept: z.boolean() });
export async function respondTrade(req, res) {
  const parsed = respondSchema.safeParse(req.body); const trade = await prisma.thuongVu.findUnique({ where: { id: Number(req.params.tradeId) }, include: { thanhGui: true, thanhNhan: true } });
  if (!parsed.success || !trade || trade.trangThai !== 'CHO_PHAN_HOI') throw new AppError(400, 'Khế ước không còn chờ phản hồi.');
  if (!canManageThanh(req.user, trade.thanhNhanId)) throw new AppError(403, 'Chỉ Thái thú thành nhận mới được phản hồi.');
  if (!parsed.data.accept) { await prisma.thuongVu.update({ where: { id: trade.id }, data: { trangThai: 'TU_CHOI' } }); return res.json({ message: `Đã từ chối đề nghị của ${trade.thanhGui.ten}.` }); }
  try { const updated = await acceptTrade(trade); return res.json({ message: `Đã chấp thuận. Thương đoàn đang đi theo ${updated.tuyenDuong.toLowerCase()}.`, trade: updated }); } catch (error) { throw new AppError(400, error.message); }
}

const aidArmyTypes = ['BO_BINH', 'THUONG_BINH', 'CUNG_THU', 'NO_BINH', 'KY_BINH', 'KY_XA', 'THUY_BINH', 'CONG_THANH', 'HO_VE'];
const aidSchema = z.object({
  thanhNhanId: z.number().int().positive(),
  taiNguyen: resourceBundle,
  bac: z.number().int().min(0).max(100_000_000).default(0),
  vang: z.number().int().min(0).max(10_000_000).default(0),
  quanDoi: z.record(z.string().min(1).max(40), z.number().int().min(0).max(100_000)).default({}),
  ghiChu: z.string().trim().max(500).optional(),
});
export async function sendAid(req, res) {
  const cityId = Number(req.params.thanhId);
  if (!canManageThanh(req.user, cityId)) throw new AppError(403, 'Bạn không thể thay mặt thành này điều viện trợ.');
  const parsed = aidSchema.safeParse(req.body);
  if (!parsed.success || parsed.data.thanhNhanId === cityId) throw new AppError(400, 'Lệnh viện trợ không hợp lệ.', parsed.error?.flatten());
  const [origin, target] = await Promise.all([
    prisma.thanh.findUnique({ where: { id: cityId }, select: { id: true, ten: true, chau: true, vungKiemSoat: true } }),
    prisma.thanh.findUnique({ where: { id: parsed.data.thanhNhanId }, select: { id: true, ten: true, chau: true, vungKiemSoat: true } }),
  ]);
  if (!origin || !target) throw new AppError(404, 'Không tìm thấy thành gửi hoặc thành nhận viện trợ.');
  const armyTotal = Object.values(parsed.data.quanDoi).reduce((sum, amount) => sum + Number(amount || 0), 0);
  if (armyTotal > 0 && target.chau === controlledRegion(origin) && controlledRegion(target) !== target.chau) {
    throw new AppError(400, 'Thành này đang bị vùng khác kiểm soát; không thể giao quân chính quy cho lực lượng chiếm đóng. Hãy dùng chiến dịch tái chiếm.');
  }
  if (armyTotal > 0 && controlledRegion(origin) !== controlledRegion(target)) {
    const relation = await prisma.quanHeVung.findUnique({ where: { vungNguon_vungDich: { vungNguon: controlledRegion(origin), vungDich: controlledRegion(target) } } });
    if (!relation || relation.quanHe !== 'DONG_MINH' || !relation.choMuonQuan) throw new AppError(400, 'Chỉ được viện trợ quân trong cùng vùng kiểm soát hoặc sang vùng đồng minh cho phép điều quân.');
  }
  try {
    const convoy = await createAidConvoy({ originId: origin.id, targetId: target.id, authorId: req.user.id, resources: parsed.data.taiNguyen, silver: parsed.data.bac, gold: parsed.data.vang, armies: parsed.data.quanDoi, note: parsed.data.ghiChu });
    return res.json({ message: `Đoàn viện trợ đã rời ${origin.ten}, dự kiến đến ${target.ten} lúc ${convoy.denNoiAt.toLocaleString('vi-VN')}. Quân sống sót sẽ nhập biên chế chính quy của thành nhận.`, convoy });
  } catch (error) {
    throw new AppError(400, error.message);
  }
}

const specializationSchema = z.object({ chuyenMon: z.enum(Object.keys(SPECIALIZATION_RULES)) });
export async function setSpecialization(req, res) {
  const cityId = Number(req.params.thanhId); if (!canManageThanh(req.user, cityId)) throw new AppError(403, 'Bạn không có quyền định hướng thành.');
  const parsed = specializationSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Chuyên môn không hợp lệ.');
  const city = await prisma.thanh.update({ where: { id: cityId }, data: { chuyenMon: parsed.data.chuyenMon, capChuyenMon: 1, diemChuyenMon: 0 } });
  const fit = terrainSpecializationFit(city.loaiDiaHinh, city.chuyenMon);
  res.json({ message: `${city.ten} chuyển sang chuyên môn ${SPECIALIZATION_RULES[city.chuyenMon].name}. ${fit.label}; hệ số địa thế x${fit.multiplier.toFixed(2)}.` });
}

const royalSchema = z.object({ thanhId: z.number().int().positive(), hanhDong: z.enum(['BAN_THUONG', 'THU_THUE', 'XU_PHAT', 'TRUNG_THU']), donViTien: z.enum(['BAC', 'VANG']).default('BAC'), soTien: z.number().int().min(0).max(100000000).default(0), vatPham: z.enum(RESOURCE_TYPES).optional().nullable(), soLuongVatPham: z.number().int().min(0).max(1000000).default(0), lyDo: z.string().trim().min(5).max(500) }).refine((value) => value.soTien > 0 || (value.vatPham && value.soLuongVatPham > 0), 'Chiếu chỉ phải có tiền hoặc tài nguyên.');
export async function royalAction(req, res) {
  const parsed = royalSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Chiếu chỉ tài chính không hợp lệ.');
  try {
    const result = await executeRoyalTreasuryAction({ actorId: req.user.id, cityId: parsed.data.thanhId, action: parsed.data.hanhDong, currency: parsed.data.donViTien, money: parsed.data.soTien, resourceType: parsed.data.vatPham || null, resourceAmount: parsed.data.vatPham ? parsed.data.soLuongVatPham : 0, reason: parsed.data.lyDo });
    res.json(result);
  } catch (error) {
    throw new AppError(400, error.message);
  }
}
