import prisma from '../config/prisma.js';
import { ensureCityEconomy } from './resourceEconomy.service.js';
import { MARKET_CATALOG, MARKET_GRADES, deliveryMinutes, inferredGrade, marketQuote, marketRestockPlan, priceTrend } from './market.rules.js';
import { ensureRegionalMapState, refreshRegionalMapEditions } from './strategicItems.service.js';

const moneyField = (currency) => currency === 'VANG' ? 'vang' : 'nganKho';
const catalogItem = (code) => MARKET_CATALOG[code];

export async function ensureWorldMarket(db = prisma) {
  const existing = new Set((await db.matHangCho.findMany({ select: { ma: true } })).map((row) => row.ma));
  const missing = Object.values(MARKET_CATALOG).filter((item) => !existing.has(item.code)).map((item) => {
    const grade = MARKET_GRADES[item.grade] || MARKET_GRADES.TRANG; const initial = item.marketOnly ? Math.max(grade.stock, 24) : grade.stock;
    return { ma: item.code, ten: item.name, nhom: item.group, loaiKho: item.kind, phamCap: item.grade, soLuong: initial, tonKhoMucTieu: grade.target, giaGocBac: Math.max(1, Math.ceil(item.base * grade.multiplier)), giaHienTaiBac: Math.max(1, Math.ceil(item.base * grade.multiplier)), giaTruocBac: Math.max(1, Math.ceil(item.base * grade.multiplier)), giaHienTaiVang: Math.max(1, Math.ceil(item.base * grade.multiplier / 120)), chiCho: Boolean(item.marketOnly), moTa: item.description, congDung: item.effect, bieuTuong: item.icon, mau: grade.color };
  });
  if (missing.length) await db.matHangCho.createMany({ data: missing, skipDuplicates: true });
  await refreshMarketPrices(db, missing.length > 0);
  await refreshRegionalMapEditions(db);
  await ensureSystemAuctions(db);
  return missing.length;
}

export async function refreshMarketPrices(db = prisma, force = false) {
  const staleAt = new Date(Date.now() - 10 * 60_000); const items = await db.matHangCho.findMany({ where: force ? {} : { lastPriceAt: { lt: staleAt } } });
  for (const item of items) {
    const quote = marketQuote(item); const recentBuy = Number(item.luotMua || 0); const recentSell = Number(item.luotBan || 0);
    const demand = Math.min(2.1, Math.max(.72, Number(item.nhuCau || 1) * .88 + (recentBuy + 20) / (recentSell + 40) * .12));
    const price = marketQuote({ ...item, nhuCau: demand }).silverUnit;
    await db.matHangCho.update({ where: { id: item.id }, data: { giaTruocBac: item.giaHienTaiBac, giaHienTaiBac: price, giaHienTaiVang: Math.max(1, Math.ceil(price / 120)), nhuCau: demand, dangChayHang: item.soLuong <= Math.max(3, Math.floor(item.tonKhoMucTieu * .08)), lastPriceAt: new Date() } });
    await db.lichSuGiaCho.create({ data: { matHangId: item.id, giaBac: price, giaVang: Math.max(1, Math.ceil(price / 120)), tonKho: item.soLuong, nhuCau: demand } });
  }
  return items.length;
}

export async function replenishWorldMarket(db = prisma, random = Math.random) {
  const items = await db.matHangCho.findMany();
  let restocked = 0; let quantity = 0; let emergency = 0;
  for (const item of items) {
    const plan = marketRestockPlan(item, random());
    if (!plan.amount) continue;
    const nextStock = Math.min(item.tonKhoMucTieu, item.soLuong + plan.amount);
    await db.matHangCho.update({ where: { id: item.id }, data: { soLuong: nextStock, nhuCau: Math.max(.72, Number(item.nhuCau || 1) - Math.min(.08, plan.amount / Math.max(1, item.tonKhoMucTieu) * .2)), dangChayHang: nextStock <= Math.max(3, Math.floor(item.tonKhoMucTieu * .08)) } });
    restocked += 1; quantity += nextStock - item.soLuong; if (plan.emergency) emergency += 1;
  }
  return { restocked, quantity, emergency };
}

async function ensureSystemAuctions(db = prisma) {
  const active = await db.dauGiaCho.count({ where: { trangThai: 'DANG_DAU_GIA' } }); if (active >= 5) return 0;
  const rare = await db.matHangCho.findMany({ where: { phamCap: { in: ['DO', 'DEN', 'LAP_LANH'] }, soLuong: { gt: 0 } }, orderBy: [{ phamCap: 'desc' }, { giaHienTaiBac: 'desc' }], take: 8 });
  let created = 0;
  for (const item of rare.slice(0, 5 - active)) {
    const currency = ['DEN', 'LAP_LANH'].includes(item.phamCap) ? 'VANG' : 'BAC'; const quote = marketQuote(item, 1, 'BUY', currency); const start = Math.max(1, Math.ceil(quote.total * .75));
    const reserved = await db.matHangCho.updateMany({ where: { id: item.id, soLuong: { gte: 1 } }, data: { soLuong: { decrement: 1 } } }); if (!reserved.count) continue;
    await db.dauGiaCho.create({ data: { matHangId: item.id, soLuong: 1, donViTien: currency, giaKhoiDiem: start, giaHienTai: start, buocGia: Math.max(1, Math.ceil(start * .05)), ketThucAt: new Date(Date.now() + (20 + created * 7) * 60_000), metadata: { systemAuction: true } } }); created += 1;
  }
  return created;
}

export async function marketDashboard(cityId) {
  await ensureWorldMarket(); await processMarketDue();
  let city = await prisma.thanh.findUnique({ where: { id: Number(cityId) }, include: { taiNguyen: true, khoQuanKhi: true, congTrinh: true } }); if (!city) return null;
  await ensureCityEconomy(city); city = await prisma.thanh.findUnique({ where: { id: city.id }, include: { taiNguyen: true, khoQuanKhi: true, congTrinh: true } });
  const [items, orders, auctions, histories] = await Promise.all([
    prisma.matHangCho.findMany({ orderBy: [{ dangChayHang: 'desc' }, { luotMua: 'desc' }, { ten: 'asc' }] }),
    prisma.lenhCho.findMany({ where: { thanhId: city.id }, include: { matHang: true }, orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.dauGiaCho.findMany({ where: { trangThai: 'DANG_DAU_GIA' }, include: { matHang: true, thanhBan: { select: { id: true, ten: true } }, thanhDanDau: { select: { id: true, ten: true } }, traGia: { orderBy: { gia: 'desc' }, take: 5, include: { thanh: { select: { ten: true } } } } }, orderBy: { ketThucAt: 'asc' }, take: 20 }),
    prisma.lichSuGiaCho.findMany({ orderBy: { createdAt: 'desc' }, take: 300 }),
  ]);
  const historyByItem = histories.reduce((all, row) => { (all[row.matHangId] ||= []).push(row); return all; }, {});
  const decorated = items.map((item) => ({ ...item, gradeNow: inferredGrade(item), trend: priceTrend(item.giaHienTaiBac, item.giaTruocBac), buyQuote: marketQuote(item, 1, 'BUY'), sellQuote: marketQuote(item, 1, 'SELL'), priceHistory: (historyByItem[item.id] || []).slice(0, 12).reverse().map((row) => row.giaBac) }));
  return { city, items: decorated, orders, auctions, grades: MARKET_GRADES, exchangeRate: 120, stats: { totalStock: items.reduce((sum, row) => sum + row.soLuong, 0), hot: items.filter((row) => row.dangChayHang).length, wanted: items.filter((row) => row.soLuong < row.tonKhoMucTieu * .35).length, bestSellers: [...decorated].sort((a, b) => b.luotMua - a.luotMua).slice(0, 6) } };
}

async function takeCityItem(tx, city, item, quantity) {
  if (item.loaiKho === 'TAI_NGUYEN') {
    const row = city.taiNguyen.find((entry) => entry.loai === item.ma); if (Number(row?.soLuong || 0) < quantity) throw new Error(`Kho ${item.ten} không đủ số lượng bán.`);
    await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: item.ma } }, data: { soLuong: { decrement: quantity } } });
    if (item.ma === 'LUA_GAO') await tx.thanh.update({ where: { id: city.id }, data: { khoLuong: { decrement: Math.min(city.khoLuong, quantity) } } });
  } else {
    const row = city.khoQuanKhi.find((entry) => entry.ma === item.ma); if (Number(row?.soLuong || 0) < quantity) throw new Error(`Kho ${item.ten} không đủ số lượng bán.`);
    await tx.khoQuanKhi.update({ where: { id: row.id }, data: { soLuong: { decrement: quantity } } });
  }
}

async function giveCityItem(tx, cityId, item, quantity) {
  if (item.loaiKho === 'TAI_NGUYEN') {
    await tx.thanhTaiNguyen.upsert({ where: { thanhId_loai: { thanhId: cityId, loai: item.ma } }, update: { soLuong: { increment: quantity } }, create: { thanhId: cityId, loai: item.ma, soLuong: quantity } });
    if (item.ma === 'LUA_GAO') await tx.thanh.update({ where: { id: cityId }, data: { khoLuong: { increment: quantity } } });
  } else {
    const catalog = catalogItem(item.ma); let edition = {};
    if (catalog?.effect?.regionMap || catalog?.effect?.validYears) {
      const { world, versions } = await ensureRegionalMapState(tx); const region = catalog.effect.regionMap;
      edition = { khuVuc: region || null, phienBan: region ? Number(versions[region]?.revision || 1) : null, namHetHan: world.namKinhTe + Number(catalog.effect.validYears || 0), hieuUng: { ...(item.congDung || catalog.effect), ...(region ? { mapRevision: Number(versions[region]?.revision || 1), editionYear: world.namKinhTe } : {}) } };
    }
    await tx.khoQuanKhi.upsert({ where: { thanhId_ma: { thanhId: cityId, ma: item.ma } }, update: { soLuong: { increment: quantity }, ten: item.ten, hieuUng: edition.hieuUng || item.congDung || catalog?.effect, ...edition }, create: { thanhId: cityId, ma: item.ma, ten: item.ten, nhom: item.nhom, soLuong: quantity, doHiem: item.phamCap, hieuUng: edition.hieuUng || item.congDung || catalog?.effect, ...edition } });
    if (catalog?.marketOnly && catalog.effect) { const city = await tx.thanh.findUnique({ where: { id: cityId }, select: { doPhonVinh: true, uyTin: true } }); await tx.thanh.update({ where: { id: cityId }, data: { doPhonVinh: Math.min(100, city.doPhonVinh + Math.min(3, Number(catalog.effect.prosperity || 0))), uyTin: Math.min(100, city.uyTin + Math.min(2, Number(catalog.effect.influence || 0))) } }); }
  }
}

export async function buyFromMarket({ cityId, itemCode, quantity, currency = 'BAC', automatic = false }, db = prisma) {
  quantity = Number(quantity);
  await ensureWorldMarket(db); const item = await db.matHangCho.findUnique({ where: { ma: itemCode } }); const city = await db.thanh.findUnique({ where: { id: Number(cityId) }, include: { taiNguyen: true, khoQuanKhi: true } });
  if (!item || !city || !Number.isInteger(quantity) || quantity < 1) throw new Error('Mặt hàng, thành mua hoặc số lượng không hợp lệ.'); if (quantity > item.soLuong) throw new Error(`Chợ chỉ còn ${item.soLuong.toLocaleString('vi-VN')} ${item.ten}.`);
  if (item.congDung?.maxPerCity) { const [owned, pending] = await Promise.all([db.khoQuanKhi.findUnique({ where: { thanhId_ma: { thanhId: city.id, ma: item.ma } } }), db.lenhCho.count({ where: { thanhId: city.id, matHangId: item.id, loaiLenh: 'MUA', trangThai: 'DANG_GIAO' } })]); if (quantity !== 1 || Number(owned?.soLuong || 0) > 0 || pending > 0) throw new Error('Mỗi thành chỉ được giữ một niên bản địa đồ còn hiệu lực của vùng này.'); }
  const quote = marketQuote(item, quantity, 'BUY', currency); const field = moneyField(currency); if (Number(city[field]) < quote.total) throw new Error(`${city.ten} không đủ ${currency === 'VANG' ? 'vàng' : 'bạc'} thanh toán.`);
  const deliveryAt = new Date(Date.now() + deliveryMinutes(quantity, item.phamCap) * 60_000);
  return db.$transaction(async (tx) => {
    const reserved = await tx.matHangCho.updateMany({ where: { id: item.id, soLuong: { gte: quantity } }, data: { soLuong: { decrement: quantity }, luotMua: { increment: quantity }, nhuCau: { increment: Math.min(.18, quantity / Math.max(1000, item.tonKhoMucTieu)) } } }); if (!reserved.count) throw new Error('Mặt hàng vừa hết do một lệnh mua khác.');
    await tx.thanh.update({ where: { id: city.id }, data: { [field]: { decrement: quote.total } } });
    return tx.lenhCho.create({ data: { thanhId: city.id, matHangId: item.id, loaiLenh: 'MUA', soLuong: quantity, donViTien: currency, donGia: quote.unit, tongTien: quote.total, chietKhau: quote.discount, trangThai: 'DANG_GIAO', giaoAt: deliveryAt, metadata: { automatic, safeExternalTrade: true, deliveryMinutes: deliveryMinutes(quantity, item.phamCap), quote } } });
  });
}

export async function sellToMarket({ cityId, itemCode, quantity, currency = 'BAC', automatic = false }, db = prisma) {
  quantity = Number(quantity);
  await ensureWorldMarket(db); const item = await db.matHangCho.findUnique({ where: { ma: itemCode } }); const city = await db.thanh.findUnique({ where: { id: Number(cityId) }, include: { taiNguyen: true, khoQuanKhi: true } });
  if (!item || !city || !Number.isInteger(quantity) || quantity < 1 || item.chiCho) throw new Error('Mặt hàng không thể bán hoặc số lượng không hợp lệ.'); const quote = marketQuote(item, quantity, 'SELL', currency); const field = moneyField(currency);
  return db.$transaction(async (tx) => { await takeCityItem(tx, city, item, quantity); await tx.matHangCho.update({ where: { id: item.id }, data: { soLuong: { increment: quantity }, luotBan: { increment: quantity }, nhuCau: { decrement: Math.min(.12, quantity / Math.max(1000, item.tonKhoMucTieu)) } } }); await tx.thanh.update({ where: { id: city.id }, data: { [field]: { increment: quote.total } } }); return tx.lenhCho.create({ data: { thanhId: city.id, matHangId: item.id, loaiLenh: 'BAN', soLuong: quantity, donViTien: currency, donGia: quote.unit, tongTien: quote.total, trangThai: 'DA_HOAN_TAT', hoanTatAt: new Date(), metadata: { automatic, systemPrice: true, quote } } }); });
}

export async function createMarketAuction({ cityId, itemCode, quantity = 1, currency = 'VANG', startingPrice, durationMinutes = 30 }, db = prisma) {
  quantity = Number(quantity); durationMinutes = Number(durationMinutes);
  await ensureWorldMarket(db); const item = await db.matHangCho.findUnique({ where: { ma: itemCode } }); const city = await db.thanh.findUnique({ where: { id: Number(cityId) }, include: { taiNguyen: true, khoQuanKhi: true } });
  if (!item || !city || !Number.isInteger(quantity) || quantity < 1 || !Number.isFinite(durationMinutes) || durationMinutes < 10 || durationMinutes > 240 || !['TIM', 'VANG', 'DO', 'DEN', 'LAP_LANH'].includes(item.phamCap)) throw new Error('Chỉ hàng quý hiếm từ bậc tím trở lên mới được đấu giá trong 10–240 phút.');
  const start = Math.max(1, Number(startingPrice || marketQuote(item, quantity, 'BUY', currency).total));
  return db.$transaction(async (tx) => { await takeCityItem(tx, city, item, quantity); return tx.dauGiaCho.create({ data: { matHangId: item.id, thanhBanId: city.id, soLuong: quantity, donViTien: currency, giaKhoiDiem: start, giaHienTai: start, buocGia: Math.max(1, Math.ceil(start * .05)), ketThucAt: new Date(Date.now() + durationMinutes * 60_000) } }); });
}

export async function bidMarketAuction({ cityId, auctionId, amount }, db = prisma) {
  const auction = await db.dauGiaCho.findUnique({ where: { id: Number(auctionId) }, include: { thanhDanDau: true } }); const city = await db.thanh.findUnique({ where: { id: Number(cityId) } });
  if (!auction || !city || auction.trangThai !== 'DANG_DAU_GIA' || auction.ketThucAt <= new Date()) throw new Error('Phiên đấu giá đã đóng.'); if (auction.thanhBanId === city.id) throw new Error('Thành bán không thể tự nâng giá.');
  const minimum = auction.giaHienTai + auction.buocGia; if (amount < minimum) throw new Error(`Giá mới phải từ ${minimum.toLocaleString('vi-VN')} ${auction.donViTien.toLowerCase()}.`); const field = moneyField(auction.donViTien); if (Number(city[field]) < amount) throw new Error('Ngân khố không đủ để giữ tiền đấu giá.');
  return db.$transaction(async (tx) => { await tx.thanh.update({ where: { id: city.id }, data: { [field]: { decrement: amount } } }); if (auction.thanhDanDauId) { await tx.thanh.update({ where: { id: auction.thanhDanDauId }, data: { [field]: { increment: auction.giaHienTai } } }); await tx.traGiaCho.updateMany({ where: { dauGiaId: auction.id, thanhId: auction.thanhDanDauId, daHoanTien: false }, data: { daHoanTien: true } }); } await tx.traGiaCho.create({ data: { dauGiaId: auction.id, thanhId: city.id, gia: amount, donViTien: auction.donViTien } }); return tx.dauGiaCho.update({ where: { id: auction.id }, data: { giaHienTai: amount, thanhDanDauId: city.id } }); });
}

export async function processMarketDue(db = prisma) {
  const now = new Date(); const orders = await db.lenhCho.findMany({ where: { trangThai: 'DANG_GIAO', giaoAt: { lte: now } }, include: { matHang: true } }); let delivered = 0;
  for (const order of orders) await db.$transaction(async (tx) => { await giveCityItem(tx, order.thanhId, order.matHang, order.soLuong); await tx.lenhCho.update({ where: { id: order.id }, data: { trangThai: 'DA_HOAN_TAT', hoanTatAt: now } }); delivered += 1; });
  const auctions = await db.dauGiaCho.findMany({ where: { trangThai: 'DANG_DAU_GIA', ketThucAt: { lte: now } }, include: { matHang: true } }); let settled = 0;
  for (const auction of auctions) await db.$transaction(async (tx) => { if (auction.thanhDanDauId) { await giveCityItem(tx, auction.thanhDanDauId, auction.matHang, auction.soLuong); if (auction.thanhBanId) await tx.thanh.update({ where: { id: auction.thanhBanId }, data: { [moneyField(auction.donViTien)]: { increment: Math.floor(auction.giaHienTai * .97) } } }); } else if (auction.thanhBanId) { const seller = await tx.thanh.findUnique({ where: { id: auction.thanhBanId }, include: { taiNguyen: true, khoQuanKhi: true } }); await giveCityItem(tx, seller.id, auction.matHang, auction.soLuong); } else await tx.matHangCho.update({ where: { id: auction.matHangId }, data: { soLuong: { increment: auction.soLuong } } }); await tx.dauGiaCho.update({ where: { id: auction.id }, data: { trangThai: auction.thanhDanDauId ? 'DA_KET_THUC' : 'KHONG_CO_GIA' } }); settled += 1; });
  await ensureSystemAuctions(db); return { delivered, settled };
}
