import { z } from 'zod';
import prisma from '../config/prisma.js';
import { canManageThanh } from '../middlewares/auth.middleware.js';
import { AppError } from '../utils/http.js';
import { BUILDING_RULES, MAX_BUILDING_LEVEL, buildingEffects, buildingUpgradeRequirements, calculateHourlyEconomy, checkBuildingUpgrade, cityDevelopment, getSeasonAt, upgradeCost } from '../services/resourceEconomy.rules.js';
import { ensureCityEconomy, nextSeasonAt, runEconomyCatchUp } from '../services/resourceEconomy.service.js';
import { geographySummary } from '../services/geography.rules.js';
import { climateAt } from '../services/climate.rules.js';
import { currencyExchangeQuote, normalizedLegacyGold } from '../services/currencyEconomy.rules.js';
import { collectOutstandingRoyalTaxes, deleteRoyalTreasuryHistories, deleteRoyalTreasuryHistory, ensureImperialTreasury, getImperialTreasuryDashboard, updateRoyalTaxPolicy } from '../services/imperialTreasury.service.js';

const upgradeSchema = z.object({ loai: z.enum(Object.keys(BUILDING_RULES)), donViTien: z.enum(['BAC', 'VANG']).default('BAC') });
const exchangeSchema = z.object({ direction: z.enum(['BUY_GOLD', 'SELL_GOLD']), goldAmount: z.coerce.number().int().min(1).max(100000) });
const royalTaxPolicySchema = z.object({
  tyLeDoanhThu: z.coerce.number().min(.01).max(.5),
  tyLeTaiNguyen: z.coerce.number().min(.01).max(.3),
  aiTuDieuChinh: z.boolean(),
  lyDo: z.string().trim().max(500).optional().default(''),
});
const deleteHistorySchema = z.object({ ids: z.array(z.coerce.number().int().positive()).min(1).max(100) });

function resolveCityId(req) {
  if (['KING', 'ADMIN'].includes(req.user.systemRole) && req.query.thanhId) return Number(req.query.thanhId);
  return req.user.assignments.find((item) => item.role === 'GOVERNOR')?.thanhId || req.user.assignments[0]?.thanhId;
}

export async function getEconomy(req, res) {
  await normalizeCurrencyDefaults();
  await runEconomyCatchUp({ source: `view:${req.user.id}` });
  let cityId = resolveCityId(req);
  if (!cityId && ['KING', 'ADMIN'].includes(req.user.systemRole)) cityId = (await prisma.thanh.findFirst({ orderBy: { id: 'asc' }, select: { id: true } }))?.id;
  if (!cityId) throw new AppError(404, 'Chưa có thành trì để hiển thị kinh tế.');

  let city = await prisma.thanh.findUnique({ where: { id: Number(cityId) }, include: { taiNguyen: true, congTrinh: true, daoQuan: true } });
  if (!city) throw new AppError(404, 'Không tìm thấy thành trì.');
  await ensureCityEconomy(city);
  city = await prisma.thanh.findUnique({ where: { id: city.id }, include: { taiNguyen: true, daoQuan: true, congTrinh: { orderBy: { loai: 'asc' } }, nhatKyTaiNguyen: { orderBy: { mocGio: 'desc' }, take: 12 } } });
  const development = cityDevelopment(city, city.congTrinh, city.daoQuan, city.taiNguyen);
  if (development.level !== city.capDoThanh) city = { ...city, ...(await prisma.thanh.update({ where: { id: city.id }, data: { capDoThanh: development.level } })) };
  const world = await prisma.worldState.findUnique({ where: { id: 1 } });
  const taxPolicy = await ensureImperialTreasury();
  const period = getSeasonAt(world.kinhTeBatDauAt, new Date());
  const climate = climateAt(city, period, new Date());
  const forecast = calculateHourlyEconomy(city, city.congTrinh, { ...period, slot: new Date(), allowRare: false, climate });
  const describeBuilding = (item) => {
    const access = checkBuildingUpgrade(city, city.congTrinh, item.loai, item.capDo);
    return { ...item, rule: BUILDING_RULES[item.loai], effects: buildingEffects(item.loai, item.capDo || 1), nextEffects: item.capDo < MAX_BUILDING_LEVEL ? buildingEffects(item.loai, item.capDo + 1) : [], requirements: buildingUpgradeRequirements(item.loai, item.capDo), eligible: access.eligible, missingRequirements: access.missing, nextCost: item.capDo < MAX_BUILDING_LEVEL ? upgradeCost(item.loai, item.capDo) : null };
  };
  const buildings = city.congTrinh.map(describeBuilding);
  const unbuilt = Object.entries(BUILDING_RULES).filter(([type]) => !city.congTrinh.some((item) => item.loai === type)).map(([loai, rule]) => describeBuilding({ loai, capDo: 0, rule }));
  const taxSummary = ['KING', 'ADMIN'].includes(req.user.systemRole)
    ? await prisma.thueNam.groupBy({ by: ['nam', 'trangThai'], _sum: { thuePhaiNop: true, thueDaNop: true }, _count: true, orderBy: { nam: 'desc' } })
    : await prisma.thueNam.findMany({ where: { thanhId: city.id }, orderBy: { nam: 'desc' }, take: 6 });
  const resourceTaxSummary = ['KING', 'ADMIN'].includes(req.user.systemRole)
    ? await prisma.thueTaiNguyenNam.groupBy({ by: ['nam', 'loai', 'trangThai'], _sum: { thuePhaiNop: true, thueDaNop: true }, _count: true, orderBy: { nam: 'desc' } })
    : await prisma.thueTaiNguyenNam.findMany({ where: { thanhId: city.id }, orderBy: { nam: 'desc' }, take: 12 });
  res.json({
    city: { ...city, geography: geographySummary(city), development },
    buildings: [...buildings, ...unbuilt], maxBuildingLevel: MAX_BUILDING_LEVEL,
    forecast: { ...forecast, rare: undefined },
    period: { ...period, climate, nextSeasonAt: nextSeasonAt(world.kinhTeBatDauAt), lastProducedAt: world.kinhTeLastAt, quocKho: ['KING', 'ADMIN'].includes(req.user.systemRole) ? world.quocKho : undefined, quocKhoVang: ['KING', 'ADMIN'].includes(req.user.systemRole) ? world.quocKhoVang : undefined },
    taxSummary,
    resourceTaxSummary,
    taxPolicy: {
      tyLeDoanhThu: Number(taxPolicy.tyLeDoanhThu),
      tyLeTaiNguyen: Number(taxPolicy.tyLeTaiNguyen),
      aiTuDieuChinh: taxPolicy.aiTuDieuChinh,
      lyDoCapNhat: req.user.systemRole === 'KING' ? taxPolicy.lyDoCapNhat : undefined,
      updatedAt: taxPolicy.updatedAt,
    },
    canManage: canManageThanh(req.user, city.id),
  });
}

export async function getRoyalTreasury(req, res) {
  const [treasury, cities] = await Promise.all([
    getImperialTreasuryDashboard(),
    prisma.thanh.findMany({ select: { id: true, ten: true, tenThaiThu: true, chuyenMon: true }, orderBy: { ten: 'asc' } }),
  ]);
  res.json({ ...treasury, cities });
}

export async function upgradeBuilding(req, res) {
  const cityId = Number(req.params.thanhId);
  if (!canManageThanh(req.user, cityId)) throw new AppError(403, 'Bạn không có quyền xây dựng tại thành này.');
  const parsed = upgradeSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Loại công trình không hợp lệ.');
  let city = await prisma.thanh.findUnique({ where: { id: cityId }, include: { congTrinh: true, taiNguyen: true } });
  if (!city) throw new AppError(404, 'Không tìm thấy thành trì.');
  await ensureCityEconomy(city);
  city = await prisma.thanh.findUnique({ where: { id: cityId }, include: { congTrinh: true, taiNguyen: true } });
  const building = await prisma.congTrinh.findUnique({ where: { thanhId_loai: { thanhId: cityId, loai: parsed.data.loai } } });
  const currentLevel = building?.capDo || 0;
  if (currentLevel >= MAX_BUILDING_LEVEL) throw new AppError(400, `Công trình đã đạt cấp tối đa ${MAX_BUILDING_LEVEL}.`);
  const access = checkBuildingUpgrade(city, city.congTrinh, parsed.data.loai, currentLevel);
  if (!access.eligible) throw new AppError(400, `Chưa đủ điều kiện: cần ${access.missing.join(', ')}.`);
  const cost = upgradeCost(parsed.data.loai, currentLevel);
  const inventory = Object.fromEntries(city.taiNguyen.map((item) => [item.loai, item.soLuong]));
  const payGold = parsed.data.donViTien === 'VANG';
  const moneyCost = payGold ? Math.ceil(cost.silver / 120) : cost.silver;
  if ((payGold ? city.vang : city.nganKho) < moneyCost || Object.entries(cost.resources).some(([type, amount]) => (inventory[type] || 0) < amount)) {
    throw new AppError(400, 'Thành trì chưa đủ tiền hoặc vật liệu để nâng cấp.');
  }
  const nextLevel = currentLevel + 1;
  const resourceDebits = Object.entries(cost.resources).filter(([, amount]) => amount > 0).map(([loai, amount]) => prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: cityId, loai } }, data: { soLuong: { decrement: amount } } }));
  await prisma.$transaction([
    ...resourceDebits,
    prisma.thanh.update({ where: { id: cityId }, data: { ...(payGold ? { vang: { decrement: moneyCost } } : { nganKho: { decrement: moneyCost } }), kinhNghiemThanh: { increment: Math.round(cost.silver / 30) } } }),
    prisma.congTrinh.upsert({ where: { thanhId_loai: { thanhId: cityId, loai: parsed.data.loai } }, update: { capDo: nextLevel, tongDauTu: { increment: cost.silver } }, create: { thanhId: cityId, loai: parsed.data.loai, capDo: 1, tongDauTu: cost.silver } }),
    prisma.eventLog.create({ data: { thanhId: cityId, loai: 'NANG_CAP_CONG_TRINH', tieuDe: `${BUILDING_RULES[parsed.data.loai].name} đạt cấp ${nextLevel}`, noiDung: `Công trình hoàn tất đúng quy hoạch, năng lực sản xuất sẽ tăng từ mốc giờ kế tiếp.`, mucDo: 'success', visibility: 'CITY_ONLY', ngayTheGioi: city.ngayHienTai } }),
  ]);
  res.json({ message: `${BUILDING_RULES[parsed.data.loai].name} đã lên cấp ${nextLevel}.` });
}

export async function exchangeCurrency(req, res) {
  const cityId = Number(req.params.thanhId);
  if (!canManageThanh(req.user, cityId)) throw new AppError(403, 'Bạn không có quyền đổi tiền cho thành này.');
  const parsed = exchangeSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Số lượng hoặc chiều đổi tiền không hợp lệ.');
  const quote = currencyExchangeQuote(parsed.data.direction, parsed.data.goldAmount);
  const city = await prisma.thanh.findUnique({ where: { id: cityId }, select: { id: true, ten: true, nganKho: true, vang: true, ngayHienTai: true } });
  if (!city) throw new AppError(404, 'Không tìm thấy thành trì.');
  if (quote.direction === 'BUY_GOLD' && city.nganKho < quote.silver) throw new AppError(400, `Cần ${quote.silver.toLocaleString('vi-VN')} bạc để mua số vàng này.`);
  if (quote.direction === 'SELL_GOLD' && city.vang < quote.gold) throw new AppError(400, 'Kho vàng không đủ để bán.');
  const data = quote.direction === 'BUY_GOLD'
    ? { nganKho: { decrement: quote.silver }, vang: { increment: quote.gold } }
    : { nganKho: { increment: quote.silver }, vang: { decrement: quote.gold } };
  await prisma.$transaction([
    prisma.thanh.update({ where: { id: cityId }, data }),
    prisma.eventLog.create({ data: { thanhId: cityId, loai: 'DOI_KIM_NGAN', tieuDe: `${city.ten} ${quote.direction === 'BUY_GOLD' ? 'mua vàng' : 'bán vàng'}`, noiDung: `${quote.gold.toLocaleString('vi-VN')} vàng đổi với ${quote.silver.toLocaleString('vi-VN')} bạc theo tỷ giá ${quote.rate}:1 đã gồm chênh lệch thị trường.`, mucDo: 'success', visibility: 'CITY_ONLY', ngayTheGioi: city.ngayHienTai, metadata: quote } }),
  ]);
  res.json({ message: `Đã ${quote.direction === 'BUY_GOLD' ? 'mua' : 'bán'} ${quote.gold.toLocaleString('vi-VN')} vàng.`, quote });
}

export async function normalizeCurrencyDefaults(db = prisma) {
  const world = await db.worldState.findUnique({ where: { id: 1 }, select: { tienTeDaChuanHoa: true, quocKhoVang: true } });
  if (!world || world.tienTeDaChuanHoa) return;
  const legacyCities = await db.thanh.findMany({ where: { vang: 10000 }, select: { id: true, capDoThanh: true, doPhonVinh: true } });
  await db.$transaction([
    ...legacyCities.map((row) => db.thanh.update({ where: { id: row.id }, data: { vang: normalizedLegacyGold(10000, row) } })),
    db.worldState.update({ where: { id: 1 }, data: { quocKhoVang: normalizedLegacyGold(world.quocKhoVang), tienTeDaChuanHoa: true } }),
  ]);
}

export async function collectAnnualTaxes(req, res) {
  const year = Number(req.params.year);
  if (!Number.isInteger(year) || year < 1) throw new AppError(400, 'Năm kinh tế không hợp lệ.');
  const result = await collectOutstandingRoyalTaxes(year, req.user.id);
  if (!result.silver && !result.resources) throw new AppError(400, 'Không có khoản thuế còn thiếu nào có thể thu ở thời điểm này.');
  res.json({ message: `Đã thu bổ sung ${result.silver.toLocaleString('vi-VN')} bạc và ${result.resources.toLocaleString('vi-VN')} tài nguyên vào quốc khố.`, ...result });
}

export async function patchRoyalTaxPolicy(req, res) {
  const parsed = royalTaxPolicySchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Mức thuế phải nằm trong 1–50% doanh thu và 1–30% tài nguyên.', parsed.error.flatten());
  const policy = await updateRoyalTaxPolicy({ revenueRate: parsed.data.tyLeDoanhThu, resourceRate: parsed.data.tyLeTaiNguyen, aiEnabled: parsed.data.aiTuDieuChinh, actorId: req.user.id, reason: parsed.data.lyDo });
  res.json({ message: parsed.data.aiTuDieuChinh ? 'Đã giao AI cân đối thuế từ niên khóa kế tiếp.' : 'Mức thuế do Thiên tử ấn định đã được lưu.', policy });
}

export async function removeRoyalTreasuryHistory(req, res) {
  const historyId = Number(req.params.historyId);
  if (!Number.isInteger(historyId) || historyId < 1) throw new AppError(400, 'Mã lịch sử không hợp lệ.');
  try {
    const result = await deleteRoyalTreasuryHistory(historyId, req.user.id);
    res.json({ message: 'Đã xóa bản ghi khỏi mật sử quốc khố. Thao tác xóa chỉ còn dấu kiểm toán kỹ thuật.', ...result });
  } catch (error) {
    throw new AppError(404, error.message);
  }
}

export async function removeRoyalTreasuryHistories(req, res) {
  const parsed = deleteHistorySchema.safeParse(req.body);
  if (!parsed.success) throw new AppError(400, 'Danh sách lịch sử cần xóa không hợp lệ.', parsed.error.flatten());
  try {
    const result = await deleteRoyalTreasuryHistories(parsed.data.ids, req.user.id);
    res.json({ message: `Đã xóa ${result.deletedCount} bản ghi khỏi mật sử quốc khố.`, ...result });
  } catch (error) {
    throw new AppError(404, error.message);
  }
}
