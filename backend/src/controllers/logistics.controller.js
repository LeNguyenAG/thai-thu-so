import { z } from 'zod';
import prisma from '../config/prisma.js';
import { canManageThanh } from '../middlewares/auth.middleware.js';
import { AppError } from '../utils/http.js';
import { analyzeStrategicCorridor, campaignLogistics } from '../services/strategicRoute.service.js';
import { equipmentCoverage, MILITARY_EQUIPMENT, UNIT_LOADOUTS } from '../services/equipment.rules.js';
import { marketInventoryBonus } from '../services/market.rules.js';
import { armyAvailability, armyRowKey, armyStackWhere } from '../services/armyStack.rules.js';
import { depotSnapshot, FIELD_SUPPLY_KEYS, supplyTotal } from '../services/logisticsIntel.rules.js';

function assertManage(user, cityId) { if (!canManageThanh(user, cityId)) throw new AppError(403, 'Bạn không có quyền quản lý quân nhu tại thành này.'); }
function resourceMap(rows) { return Object.fromEntries(rows.map((row) => [row.loai, Number(row.soLuong)])); }

export async function planStrategicRoute(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = z.object({ thanhDichId: z.coerce.number().int().positive(), chienLuocTuyen: z.enum(['NHANH_NHAT', 'AN_TOAN', 'PHUC_KICH']).default('NHANH_NHAT'), xuLyQuaDuong: z.enum(['AN_TOAN', 'THOA_THUAN', 'GIAO_CHIEN']).default('AN_TOAN'), quanSo: z.string().default('{}').transform((value) => { try { return JSON.parse(value); } catch { return {}; } }), thoiGianDongQuanGio: z.coerce.number().min(1).max(720).default(24) }).safeParse(req.query);
  if (!parsed.success || parsed.data.thanhDichId === cityId) throw new AppError(400, 'Thiếu thành đích hoặc thời gian chiến dịch không hợp lệ.');
  const troopCount = Object.values(parsed.data.quanSo || {}).reduce((sum, amount) => sum + Math.max(0, Number(amount || 0)), 0);
  const analysis = await analyzeStrategicCorridor(cityId, parsed.data.thanhDichId, { strategy: parsed.data.chienLuocTuyen, passagePolicy: parsed.data.xuLyQuaDuong, troopCount }); const route = analysis.route;
  if (!route?.reachable) return res.json({ message: 'Tuyến đang chọn bị chặn. Hệ thống đã tìm các phương án đi vòng, thỏa thuận hoặc giao chiến.', ...analysis, estimatedHours: null, logistics: null });
  const estimatedHours = Math.max(1, route.distance / 18);
  const gear = await prisma.khoQuanKhi.findMany({ where: { thanhId: cityId, soLuong: { gt: 0 } }, select: { soLuong: true, hieuUng: true } }); const reduction = marketInventoryBonus(gear, 'marchSupplyReduction'); const penalty = marketInventoryBonus(gear, 'supplyPenalty'); const logistics = campaignLogistics(parsed.data.quanSo, estimatedHours + parsed.data.thoiGianDongQuanGio); logistics.recommended = Object.fromEntries(Object.entries(logistics.recommended).map(([type, amount]) => [type, Math.ceil(amount * (1 - reduction / 100 + penalty / 100))])); logistics.marketBonus = { marchSupplyReduction: reduction, supplyPenalty: penalty };
  res.json({ ...analysis, estimatedHours: Math.round(estimatedHours * 10) / 10, logistics });
}

export async function getLogistics(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const [city, inventory, camps] = await Promise.all([
    prisma.thanh.findUnique({ where: { id: cityId }, include: { daoQuan: true, congTrinh: true } }),
    prisma.khoQuanKhi.findMany({ where: { thanhId: cityId }, orderBy: [{ nhom: 'asc' }, { ten: 'asc' }] }),
    prisma.traiQuanDuong.findMany({ where: { thanhChuQuanId: cityId, trangThai: 'HOAT_DONG' }, include: { tuyenDuong: { include: { thanhA: { select: { ten: true } }, thanhB: { select: { ten: true } } } }, tuongLinh: { select: { ten: true } } }, orderBy: { createdAt: 'desc' } }),
  ]);
  if (!city) throw new AppError(404, 'Không tìm thấy thành trì.');
  const amounts = Object.fromEntries(inventory.map((row) => [row.ma, row.soLuong]));
  const coverage = Object.fromEntries(city.daoQuan.map((row) => [armyRowKey(row), equipmentCoverage(row.binhChung, row.soLuong, amounts)]));
  res.json({ equipmentRules: MILITARY_EQUIPMENT, loadouts: UNIT_LOADOUTS, inventory, coverage, camps: camps.map((camp) => camp.loai === 'KHO_TIEN_TUYEN' ? { ...camp, depot: depotSnapshot(camp) } : camp) });
}

const produceSchema = z.object({ ma: z.enum(Object.keys(MILITARY_EQUIPMENT)), soLuong: z.number().int().min(1).max(5000) });
export async function produceEquipment(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = produceSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Loại quân khí hoặc số lượng không hợp lệ.');
  const rule = MILITARY_EQUIPMENT[parsed.data.ma];
  const city = await prisma.thanh.findUnique({ where: { id: cityId }, include: { taiNguyen: true, congTrinh: true } });
  const workshop = city?.congTrinh.find((row) => row.loai === rule.building && row.capDo > 0);
  if (!workshop) throw new AppError(400, `Cần ${rule.building} trước khi sản xuất ${rule.name}.`);
  const resources = resourceMap(city.taiNguyen); const costs = Object.fromEntries(Object.entries(rule.cost).map(([type, amount]) => [type, Math.ceil(amount * parsed.data.soLuong)]));
  const missing = Object.entries(costs).filter(([type, amount]) => Number(resources[type] || 0) < amount);
  if (missing.length) throw new AppError(400, `Thiếu vật liệu: ${missing.map(([type, amount]) => `${type} ${amount - Number(resources[type] || 0)}`).join(', ')}.`);
  const item = await prisma.$transaction(async (tx) => {
    for (const [loai, amount] of Object.entries(costs)) await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: cityId, loai } }, data: { soLuong: { decrement: amount } } });
    return tx.khoQuanKhi.upsert({ where: { thanhId_ma: { thanhId: cityId, ma: parsed.data.ma } }, update: { soLuong: { increment: parsed.data.soLuong }, hieuUng: rule.effect }, create: { thanhId: cityId, ma: parsed.data.ma, ten: rule.name, nhom: rule.group, soLuong: parsed.data.soLuong, doHiem: rule.rare ? 'SIEU_HIEM' : 'THUONG', hieuUng: rule.effect } });
  });
  res.json({ message: `Đã rèn ${parsed.data.soLuong.toLocaleString('vi-VN')} ${rule.name}; nhập kho để cấp phát, viện trợ hoặc làm chiến lợi phẩm.`, item, costs });
}

const campSchema = z.object({ tuyenDuongId: z.number().int().positive(), tuongLinhId: z.number().int().positive().optional(), quanSo: z.record(z.string(), z.number().int().min(0)), soNgay: z.number().int().min(1).max(30), quanNhu: z.record(z.string(), z.number().int().min(0)).default({}) });
export async function establishRoadCamp(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = campSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Lệnh lập trại mai phục không hợp lệ.');
  const [city, road] = await Promise.all([prisma.thanh.findUnique({ where: { id: cityId }, include: { daoQuan: true, taiNguyen: true, tuongLinh: true } }), prisma.tuyenDuong.findUnique({ where: { id: parsed.data.tuyenDuongId }, include: { thanhA: true, thanhB: true } })]);
  if (!city || !road || ![road.thanhAId, road.thanhBId].includes(cityId)) throw new AppError(400, 'Chỉ thành ở đầu tuyến mới được bố trí trại trên quan đạo này.');
  const available = armyAvailability(city.daoQuan);
  if (!Object.values(parsed.data.quanSo).some(Boolean) || Object.entries(parsed.data.quanSo).some(([type, amount]) => amount > Number(available[type] || 0))) throw new AppError(400, 'Quân mai phục vượt lực lượng cơ động hiện có.');
  const logistics = campaignLogistics(parsed.data.quanSo, parsed.data.soNgay * 24, 1);
  const supplies = { ...logistics.recommended, ...parsed.data.quanNhu };
  const stocks = { LUA_GAO: city.khoLuong, ...resourceMap(city.taiNguyen) };
  const missing = Object.entries(supplies).filter(([type, amount]) => !['DUNG_CU', 'LEU_BAT'].includes(type) && Number(stocks[type] || 0) < Number(amount || 0));
  if (missing.length) throw new AppError(400, `Kho không đủ quân nhu: ${missing.map(([type]) => type).join(', ')}.`);
  const camp = await prisma.$transaction(async (tx) => {
    for (const [stackKey, amount] of Object.entries(parsed.data.quanSo)) if (amount) await tx.daoQuan.update({ where: armyStackWhere(cityId, stackKey), data: { soLuong: { decrement: amount } } });
    await tx.thanh.update({ where: { id: cityId }, data: { khoLuong: { decrement: Number(supplies.LUA_GAO || 0) } } });
    for (const type of ['MUOI', 'GIA_SUC', 'DUOC_LIEU']) if (supplies[type]) await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: cityId, loai: type } }, data: { soLuong: { decrement: supplies[type] } } });
    return tx.traiQuanDuong.create({ data: { tuyenDuongId: road.id, thanhChuQuanId: cityId, tuongLinhId: parsed.data.tuongLinhId, ten: `Trại ${city.ten} tại ${road.ten}`, quanSo: parsed.data.quanSo, quanNhu: supplies, ketThucAt: new Date(Date.now() + parsed.data.soNgay * 86_400_000), metadata: { recommendation: logistics.recommended, purpose: 'Chặn quân, bảo vệ vận lương và thành kinh tế mũi nhọn' } } });
  });
  res.json({ message: `Đã lập trại mai phục ${parsed.data.soNgay} ngày trên ${road.ten}. AI sẽ theo dõi bệnh, sĩ khí, lương và đánh chặn đoàn địch đi qua.`, camp, logistics });
}

const supplySchema = z.object(Object.fromEntries(FIELD_SUPPLY_KEYS.map((key) => [key, z.number().int().min(0).default(0)])));
const depotSchema = z.object({ tuyenDuongId: z.number().int().positive(), ten: z.string().trim().min(3).max(180).optional(), sucChua: z.number().int().min(1000).max(100000), soNgay: z.number().int().min(3).max(90).default(30), quanGiuKho: z.record(z.string(), z.number().int().min(0)), quanNhu: supplySchema });
export async function establishForwardDepot(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = depotSchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Lệnh lập kho tiền tuyến không hợp lệ.');
  const [city, road] = await Promise.all([
    prisma.thanh.findUnique({ where: { id: cityId }, include: { daoQuan: true, taiNguyen: true } }),
    prisma.tuyenDuong.findUnique({ where: { id: parsed.data.tuyenDuongId }, include: { thanhA: true, thanhB: true } }),
  ]);
  if (!city || !road || road.trangThai !== 'MO' || ![road.thanhAId, road.thanhBId].includes(cityId)) throw new AppError(400, 'Kho tiền tuyến chỉ được lập trên quan đạo đang mở nối trực tiếp với thành.');
  const guardTotal = Object.values(parsed.data.quanGiuKho).reduce((sum, amount) => sum + Number(amount || 0), 0);
  const available = armyAvailability(city.daoQuan);
  if (guardTotal < 40 || Object.entries(parsed.data.quanGiuKho).some(([key, amount]) => amount > Number(available[key] || 0))) throw new AppError(400, 'Kho cần ít nhất 40 quân giữ và không được vượt quân cơ động hiện có.');
  if (supplyTotal(parsed.data.quanNhu) > parsed.data.sucChua) throw new AppError(400, 'Quân nhu ban đầu vượt sức chứa kho.');
  const stocks = { LUA_GAO: city.khoLuong, ...resourceMap(city.taiNguyen) };
  const missing = Object.entries(parsed.data.quanNhu).filter(([key, amount]) => !['DUNG_CU', 'LEU_BAT'].includes(key) && amount > Number(stocks[key] || 0));
  if (missing.length) throw new AppError(400, `Kho thành không đủ: ${missing.map(([key]) => key).join(', ')}.`);
  const camp = await prisma.$transaction(async (tx) => {
    for (const [key, amount] of Object.entries(parsed.data.quanGiuKho)) if (amount) await tx.daoQuan.update({ where: armyStackWhere(cityId, key), data: { soLuong: { decrement: amount } } });
    if (parsed.data.quanNhu.LUA_GAO) await tx.thanh.update({ where: { id: cityId }, data: { khoLuong: { decrement: parsed.data.quanNhu.LUA_GAO } } });
    for (const key of ['MUOI', 'GIA_SUC', 'DUOC_LIEU']) if (parsed.data.quanNhu[key]) await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: cityId, loai: key } }, data: { soLuong: { decrement: parsed.data.quanNhu[key] } } });
    return tx.traiQuanDuong.create({ data: { tuyenDuongId: road.id, thanhChuQuanId: cityId, ten: parsed.data.ten || `Kho tiền tuyến ${city.ten} · ${road.ten}`, loai: 'KHO_TIEN_TUYEN', quanSo: parsed.data.quanGiuKho, quanNhu: parsed.data.quanNhu, ketThucAt: new Date(Date.now() + parsed.data.soNgay * 86_400_000), metadata: { capacity: parsed.data.sucChua, currentStock: supplyTotal(parsed.data.quanNhu), security: Math.min(100, 25 + Math.round(guardTotal / 12)), purpose: 'Tiếp tế chiến dịch và làm điểm trung chuyển trên quan đạo' } } });
  });
  res.json({ message: `Đã lập ${camp.ten}, sức chứa ${parsed.data.sucChua.toLocaleString('vi-VN')}; hàng chỉ vào kho khi đoàn vận lương tới nơi.`, camp: { ...camp, depot: depotSnapshot(camp) } });
}

const convoySchema = z.object({ khoTienTuyenId: z.number().int().positive(), quanHoTong: z.record(z.string(), z.number().int().min(0)), quanNhu: supplySchema });
export async function dispatchSupplyConvoy(req, res) {
  const cityId = Number(req.params.thanhId); assertManage(req.user, cityId);
  const parsed = convoySchema.safeParse(req.body); if (!parsed.success) throw new AppError(400, 'Lệnh vận lương không hợp lệ.');
  const [city, depot] = await Promise.all([
    prisma.thanh.findUnique({ where: { id: cityId }, include: { daoQuan: true, taiNguyen: true, congTrinh: true } }),
    prisma.traiQuanDuong.findFirst({ where: { id: parsed.data.khoTienTuyenId, thanhChuQuanId: cityId, loai: 'KHO_TIEN_TUYEN', trangThai: 'HOAT_DONG' }, include: { tuyenDuong: { include: { thanhA: true, thanhB: true } } } }),
  ]);
  if (!city || !depot) throw new AppError(404, 'Không tìm thấy kho tiền tuyến đang hoạt động của thành này.');
  const cargoTotal = supplyTotal(parsed.data.quanNhu); const snapshot = depotSnapshot(depot);
  if (cargoTotal < 100 || cargoTotal > snapshot.free) throw new AppError(400, `Đoàn phải chở ít nhất 100 và không vượt ${snapshot.free.toLocaleString('vi-VN')} sức chứa còn trống.`);
  const guardTotal = Object.values(parsed.data.quanHoTong).reduce((sum, amount) => sum + Number(amount || 0), 0); const available = armyAvailability(city.daoQuan);
  if (guardTotal < 20 || Object.entries(parsed.data.quanHoTong).some(([key, amount]) => amount > Number(available[key] || 0))) throw new AppError(400, 'Đoàn vận lương cần ít nhất 20 quân hộ tống hợp lệ.');
  const stocks = { LUA_GAO: city.khoLuong, ...resourceMap(city.taiNguyen) }; const missing = Object.entries(parsed.data.quanNhu).filter(([key, amount]) => !['DUNG_CU', 'LEU_BAT'].includes(key) && amount > Number(stocks[key] || 0));
  if (missing.length) throw new AppError(400, `Kho thành không đủ hàng vận chuyển: ${missing.map(([key]) => key).join(', ')}.`);
  const road = depot.tuyenDuong; const target = road.thanhAId === cityId ? road.thanhB : road.thanhA; const distance = Math.max(8, Number(road.khoangCach || 20) * .55); const speed = Math.max(7, 13 + Number(road.tocDoBonus || 0) * 12 - Number(road.mucNguyHiem || 20) / 35); const now = new Date();
  const march = await prisma.$transaction(async (tx) => {
    for (const [key, amount] of Object.entries(parsed.data.quanHoTong)) if (amount) await tx.daoQuan.update({ where: armyStackWhere(cityId, key), data: { soLuong: { decrement: amount } } });
    if (parsed.data.quanNhu.LUA_GAO) await tx.thanh.update({ where: { id: cityId }, data: { khoLuong: { decrement: parsed.data.quanNhu.LUA_GAO } } });
    for (const key of ['MUOI', 'GIA_SUC', 'DUOC_LIEU']) if (parsed.data.quanNhu[key]) await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: cityId, loai: key } }, data: { soLuong: { decrement: parsed.data.quanNhu[key] } } });
    return tx.hanhQuan.create({ data: { thanhXuatPhatId: cityId, thanhDichId: target.id, nhiemVu: 'VIEN_TRO', trangThai: 'DANG_DI', quanSo: parsed.data.quanHoTong, luongThao: parsed.data.quanNhu.LUA_GAO, khoangCach: distance, tocDo: speed, tuyenDuong: `${city.ten} → ${depot.ten}`, ghiChu: `Đoàn vận lương tới kho #${depot.id}`, chienLuocTuyen: 'AN_TOAN', loTrinh: { cityIds: [city.id, target.id], segments: [{ id: road.id, ten: road.ten, danger: road.mucNguyHiem }] }, quanNhu: { loaded: parsed.data.quanNhu }, tinhTrang: { siKhi: 75, sucKhoe: 95, tiLeBenh: 0, supplyConvoy: { depotId: depot.id }, cargoRemaining: Object.fromEntries(Object.entries(parsed.data.quanNhu).filter(([key]) => key !== 'LUA_GAO')), nguyCoCuopLuong: road.mucNguyHiem }, khoiHanhAt: now, denNoiAt: new Date(now.getTime() + distance / speed * 3_600_000) } });
  });
  res.json({ message: `Đoàn vận lương đã rời ${city.ten}; có thể bị phục kích và hàng chỉ nhập ${depot.ten} khi tới nơi.`, march });
}
