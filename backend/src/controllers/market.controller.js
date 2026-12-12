import { z } from 'zod';
import prisma from '../config/prisma.js';
import { canManageThanh } from '../middlewares/auth.middleware.js';
import { AppError } from '../utils/http.js';
import { bidMarketAuction, buyFromMarket, createMarketAuction, marketDashboard, sellToMarket } from '../services/market.service.js';
import { marketQuote } from '../services/market.rules.js';
import { useStrategicItem } from '../services/strategicItems.service.js';

function resolveCityId(req) { if (['KING', 'ADMIN'].includes(req.user.systemRole) && req.query.thanhId) return Number(req.query.thanhId); return req.user.assignments.find((row) => row.role === 'GOVERNOR')?.thanhId || req.user.assignments[0]?.thanhId; }
function assertManage(user, cityId) { if (!canManageThanh(user, cityId)) throw new AppError(403, 'Bạn không có quyền dùng ngân khố và kho hàng của thành này.'); }

export async function getMarket(req, res) {
  let cityId = resolveCityId(req); if (!cityId && ['KING', 'ADMIN'].includes(req.user.systemRole)) cityId = (await prisma.thanh.findFirst({ select: { id: true }, orderBy: { id: 'asc' } }))?.id;
  if (!cityId) throw new AppError(404, 'Chưa có thành để giao dịch.'); const data = await marketDashboard(cityId); if (!data) throw new AppError(404, 'Không tìm thấy thành.'); res.json({ ...data, canManage: canManageThanh(req.user, cityId) });
}

const quoteSchema = z.object({ ma: z.string().min(1).max(80), soLuong: z.number().int().min(1).max(1_000_000), loaiLenh: z.enum(['MUA', 'BAN']), donViTien: z.enum(['BAC', 'VANG']).default('BAC') });
export async function quoteMarket(req, res) { const parsed = quoteSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Yêu cầu định giá không hợp lệ.'); const item = await prisma.matHangCho.findUnique({ where: { ma: parsed.data.ma } }); if (!item) throw new AppError(404, 'Mặt hàng không tồn tại.'); if (item.chiCho && parsed.data.loaiLenh === 'BAN') throw new AppError(400, 'Vật phẩm độc quyền này chỉ do Chợ cung cấp.'); res.json({ item: { id: item.id, ma: item.ma, ten: item.ten, soLuong: item.soLuong }, quote: marketQuote(item, parsed.data.soLuong, parsed.data.loaiLenh === 'MUA' ? 'BUY' : 'SELL', parsed.data.donViTien) }); }

const orderSchema = z.object({ ma: z.string().min(1).max(80), soLuong: z.number().int().min(1).max(1_000_000), donViTien: z.enum(['BAC', 'VANG']).default('BAC') });
export async function buyMarket(req, res) { const cityId = Number(req.params.thanhId); assertManage(req.user, cityId); const parsed = orderSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Lệnh mua không hợp lệ.'); try { const order = await buyFromMarket({ cityId, itemCode: parsed.data.ma, quantity: parsed.data.soLuong, currency: parsed.data.donViTien }); res.json({ message: `Đã đặt mua ${parsed.data.soLuong.toLocaleString('vi-VN')} đơn vị. Chợ ngoài thế giới đang giao nhanh và an toàn về thành.`, order }); } catch (error) { throw new AppError(400, error.message); } }
export async function sellMarket(req, res) { const cityId = Number(req.params.thanhId); assertManage(req.user, cityId); const parsed = orderSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Lệnh bán không hợp lệ.'); try { const order = await sellToMarket({ cityId, itemCode: parsed.data.ma, quantity: parsed.data.soLuong, currency: parsed.data.donViTien }); res.json({ message: `Chợ đã mua ${parsed.data.soLuong.toLocaleString('vi-VN')} đơn vị theo đúng giá hệ thống; tiền đã nhập ngân khố.`, order }); } catch (error) { throw new AppError(400, error.message); } }

const auctionSchema = z.object({ ma: z.string().min(1).max(80), soLuong: z.number().int().min(1).max(1000), donViTien: z.enum(['BAC', 'VANG']).default('VANG'), giaKhoiDiem: z.number().int().min(1), thoiGianPhut: z.number().int().min(10).max(240).default(30) });
export async function createAuction(req, res) { const cityId = Number(req.params.thanhId); assertManage(req.user, cityId); const parsed = auctionSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Thông tin đấu giá không hợp lệ.'); try { const auction = await createMarketAuction({ cityId, itemCode: parsed.data.ma, quantity: parsed.data.soLuong, currency: parsed.data.donViTien, startingPrice: parsed.data.giaKhoiDiem, durationMinutes: parsed.data.thoiGianPhut }); res.json({ message: 'Đã giữ vật phẩm và mở phiên đấu giá công khai cho toàn thế giới.', auction }); } catch (error) { throw new AppError(400, error.message); } }

const bidSchema = z.object({ thanhId: z.number().int().positive(), gia: z.number().int().min(1) });
export async function bidAuction(req, res) { const parsed = bidSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Mức trả giá không hợp lệ.'); assertManage(req.user, parsed.data.thanhId); try { const auction = await bidMarketAuction({ cityId: parsed.data.thanhId, auctionId: Number(req.params.auctionId), amount: parsed.data.gia }); res.json({ message: `Đã giữ tiền và trả giá ${parsed.data.gia.toLocaleString('vi-VN')}. Người dẫn trước cũ được hoàn tiền ngay.`, auction }); } catch (error) { throw new AppError(400, error.message); } }

const useItemSchema = z.object({ ma: z.string().min(1).max(80) });
export async function useMarketItem(req, res) { const cityId = Number(req.params.thanhId); assertManage(req.user, cityId); const parsed = useItemSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Vật phẩm cần dùng không hợp lệ.'); try { const result = await useStrategicItem({ cityId, itemCode: parsed.data.ma }); res.json({ message: `Đã kích hoạt vật phẩm. ${result.reason}. Bản đồ và mọi phép tìm đường đã cập nhật theo lộ tuyến ${result.revision}.`, result }); } catch (error) { throw new AppError(400, error.message); } }
