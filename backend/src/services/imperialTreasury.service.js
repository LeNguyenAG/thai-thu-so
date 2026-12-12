import prisma from '../config/prisma.js';
import { RESOURCE_TYPES } from './resourceEconomy.rules.js';
import { calculateAnnualRoyalTax, chooseAiRoyalTaxRates } from './imperialTreasury.rules.js';

const entries = (bundle = {}) => Object.entries(bundle).filter(([, amount]) => Number(amount) > 0);
const inventoryMap = (rows = []) => Object.fromEntries(rows.map((row) => [row.loai, Number(row.soLuong || 0)]));

export async function ensureImperialTreasury(db = prisma) {
  const policy = await db.chinhSachThueHoangGia.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, tyLeDoanhThu: .18, tyLeTaiNguyen: .08, aiTuDieuChinh: true },
  });
  const existing = new Set((await db.quocKhoTaiNguyen.findMany({ select: { loai: true } })).map((row) => row.loai));
  const missing = RESOURCE_TYPES.filter((loai) => !existing.has(loai)).map((loai) => ({ loai, soLuong: 0 }));
  if (missing.length) await db.quocKhoTaiNguyen.createMany({ data: missing, skipDuplicates: true });
  return policy;
}

export function aggregateAnnualProduction(logs = []) {
  const byCity = new Map();
  for (const log of logs) {
    const production = byCity.get(log.thanhId) || {};
    for (const [type, amount] of Object.entries(log.sanLuong || {})) production[type] = (production[type] || 0) + Math.max(0, Number(amount || 0));
    byCity.set(log.thanhId, production);
  }
  return byCity;
}

export async function getImperialTreasuryDashboard(db = prisma) {
  const policy = await ensureImperialTreasury(db);
  const [world, resources, history, outstandingMoneyTaxes, outstandingResourceTaxes] = await Promise.all([
    db.worldState.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } }),
    db.quocKhoTaiNguyen.findMany({ orderBy: [{ soLuong: 'desc' }, { loai: 'asc' }] }),
    db.lichSuQuocKho.findMany({
      include: { thanh: { select: { id: true, ten: true } }, user: { select: { id: true, displayName: true } } },
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
    db.thueNam.findMany({ where: { trangThai: 'CHO_THU' }, include: { thanh: { select: { id: true, ten: true } } }, orderBy: [{ nam: 'desc' }, { thanhId: 'asc' }], take: 100 }),
    db.thueTaiNguyenNam.findMany({ where: { trangThai: 'NO_THUE' }, include: { thanh: { select: { id: true, ten: true } } }, orderBy: [{ nam: 'desc' }, { thanhId: 'asc' }], take: 100 }),
  ]);
  return {
    quocKho: world.quocKho,
    quocKhoVang: world.quocKhoVang,
    namThueHoangGia: world.namThueHoangGia,
    muaThueHoangGia: world.muaThueHoangGia,
    policy: { ...policy, tyLeDoanhThu: Number(policy.tyLeDoanhThu), tyLeTaiNguyen: Number(policy.tyLeTaiNguyen) },
    resources,
    resourceMap: Object.fromEntries(resources.map((row) => [row.loai, row.soLuong])),
    vatPhamHoangGia: Object.fromEntries(resources.map((row) => [row.loai, row.soLuong])),
    history,
    outstandingMoneyTaxes,
    outstandingResourceTaxes,
  };
}

export async function updateRoyalTaxPolicy({ revenueRate, resourceRate, aiEnabled, actorId, reason = '' }, db = prisma) {
  const world = await db.worldState.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  await ensureImperialTreasury(db);
  const policy = await db.$transaction(async (tx) => {
    const updated = await tx.chinhSachThueHoangGia.update({
      where: { id: 1 },
      data: { tyLeDoanhThu: revenueRate, tyLeTaiNguyen: resourceRate, aiTuDieuChinh: aiEnabled, nguoiCapNhatId: actorId, lyDoCapNhat: reason || (aiEnabled ? 'Thiên tử giao AI tự cân đối từ niên khóa kế tiếp.' : 'Thiên tử trực tiếp ấn định mức thuế.') },
    });
    await tx.lichSuQuocKho.create({
      data: {
        userId: actorId,
        hanhDong: 'DIEU_CHINH_CHINH_SACH',
        noiDung: `${aiEnabled ? 'Bật AI tự điều chỉnh' : 'Vua ấn định'}: thuế doanh thu ${(Number(revenueRate) * 100).toFixed(1)}%, thuế tài nguyên ${(Number(resourceRate) * 100).toFixed(1)}%. ${reason || ''}`.trim(),
        ngayTheGioi: world.ngayHienTai,
      },
    });
    return updated;
  });
  return { ...policy, tyLeDoanhThu: Number(policy.tyLeDoanhThu), tyLeTaiNguyen: Number(policy.tyLeTaiNguyen) };
}

async function resolvePolicyForYear(year, db = prisma) {
  let policy = await ensureImperialTreasury(db);
  if (!policy.aiTuDieuChinh || policy.lanDieuChinhNam === year) return policy;
  const [world, cityCount, resourceTotals] = await Promise.all([
    db.worldState.findUnique({ where: { id: 1 } }),
    db.thanh.count(),
    db.quocKhoTaiNguyen.aggregate({ _sum: { soLuong: true } }),
  ]);
  const rates = chooseAiRoyalTaxRates({ cityCount, treasurySilver: world?.quocKho, treasuryGold: world?.quocKhoVang, treasuryResourceTotal: resourceTotals._sum.soLuong });
  policy = await db.$transaction(async (tx) => {
    const updated = await tx.chinhSachThueHoangGia.update({
      where: { id: 1 },
      data: { tyLeDoanhThu: rates.revenueRate, tyLeTaiNguyen: rates.resourceRate, lanDieuChinhNam: year, nguoiCapNhatId: null, lyDoCapNhat: rates.reason },
    });
    await tx.lichSuQuocKho.create({ data: { hanhDong: 'AI_DIEU_CHINH_THUE', noiDung: `Niên khóa ${year}: thuế doanh thu ${(rates.revenueRate * 100).toFixed(1)}%, tài nguyên ${(rates.resourceRate * 100).toFixed(1)}%. ${rates.reason}`, ngayTheGioi: world?.ngayHienTai || 1 } });
    return updated;
  });
  return policy;
}

export async function assessAnnualRoyalTaxes(year, assessedAt = new Date(), db = prisma) {
  const policy = await resolvePolicyForYear(year, db);
  const [cities, logs] = await Promise.all([
    db.thanh.findMany({ include: { taiNguyen: true } }),
    db.nhatKyTaiNguyen.findMany({ where: { nam: year }, select: { thanhId: true, sanLuong: true } }),
  ]);
  const productionByCity = aggregateAnnualProduction(logs);
  let silverCollected = 0;
  let resourceCollected = 0;
  let assessedCities = 0;

  for (const city of cities) {
    const existing = await db.thueNam.findUnique({ where: { thanhId_nam: { thanhId: city.id, nam: year } }, select: { id: true } });
    if (existing) continue;
    const production = productionByCity.get(city.id) || {};
    const tax = calculateAnnualRoyalTax({
      annualIncome: city.thuNhapNam,
      citySilver: city.nganKho,
      inventory: inventoryMap(city.taiNguyen),
      production,
      specialization: city.chuyenMon,
      revenueRate: policy.tyLeDoanhThu,
      resourceRate: policy.tyLeTaiNguyen,
    });
    const resourceBundle = tax.resource?.paid ? { [tax.resource.type]: tax.resource.paid } : {};
    await db.$transaction([
      db.thueNam.create({ data: { thanhId: city.id, nam: year, thuNhapTinhThue: city.thuNhapNam, thuePhaiNop: tax.silverDue, thueDaNop: tax.silverPaid, trangThai: tax.silverPaid >= tax.silverDue ? 'DA_THU' : 'CHO_THU', danhGiaAt: assessedAt, thuAt: tax.silverPaid >= tax.silverDue ? assessedAt : null } }),
      db.thanh.update({ where: { id: city.id }, data: { ...(tax.silverPaid ? { nganKho: { decrement: tax.silverPaid } } : {}), ...(tax.resource?.type === 'LUA_GAO' && tax.resource.paid ? { khoLuong: { decrement: Math.min(city.khoLuong, tax.resource.paid) } } : {}), thuNhapNam: 0 } }),
      ...(tax.silverPaid ? [db.worldState.update({ where: { id: 1 }, data: { quocKho: { increment: tax.silverPaid } } })] : []),
      ...(tax.resource ? [db.thueTaiNguyenNam.create({ data: { thanhId: city.id, nam: year, loai: tax.resource.type, sanLuongTinhThue: tax.resource.production, tyLeApDung: tax.resourceRate, thuePhaiNop: tax.resource.due, thueDaNop: tax.resource.paid, trangThai: tax.resource.paid >= tax.resource.due ? 'DA_THU' : 'NO_THUE', danhGiaAt: assessedAt, thuAt: tax.resource.paid >= tax.resource.due ? assessedAt : null } })] : []),
      ...(tax.resource?.paid ? [
        db.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: tax.resource.type } }, data: { soLuong: { decrement: tax.resource.paid } } }),
        db.quocKhoTaiNguyen.update({ where: { loai: tax.resource.type }, data: { soLuong: { increment: tax.resource.paid }, tongDaThu: { increment: tax.resource.paid } } }),
      ] : []),
      db.lichSuQuocKho.create({ data: { thanhId: city.id, hanhDong: 'THU_THUE_NAM', bienDongBac: tax.silverPaid, taiNguyen: resourceBundle, noiDung: `Niên khóa ${year}: ${city.ten} nộp ${(tax.revenueRate * 100).toFixed(1)}% doanh thu và ${(tax.resourceRate * 100).toFixed(1)}% ${tax.resource?.type || 'tài nguyên sở trường'}.`, ngayTheGioi: city.ngayHienTai } }),
      db.eventLog.create({ data: { thanhId: city.id, loai: 'KHOA_THUE_NAM', tieuDe: `Khóa sổ thuế năm ${year}`, noiDung: `${tax.silverPaid.toLocaleString('vi-VN')} bạc${tax.resource?.paid ? ` và ${tax.resource.paid.toLocaleString('vi-VN')} ${tax.resource.type.replaceAll('_', ' ').toLowerCase()}` : ''} đã dâng vào quốc khố.`, mucDo: tax.silverPaid < tax.silverDue || Number(tax.resource?.debt || 0) > 0 ? 'warning' : 'success', visibility: 'CITY_ONLY', ngayTheGioi: city.ngayHienTai } }),
    ]);
    silverCollected += tax.silverPaid;
    resourceCollected += Number(tax.resource?.paid || 0);
    assessedCities += 1;
  }
  return { year, assessedCities, silverCollected, resourceCollected, policy: { revenueRate: Number(policy.tyLeDoanhThu), resourceRate: Number(policy.tyLeTaiNguyen), aiEnabled: policy.aiTuDieuChinh } };
}

export async function collectOutstandingRoyalTaxes(year, actorId = null, db = prisma) {
  await ensureImperialTreasury(db);
  const [moneyRows, resourceRows, world] = await Promise.all([
    db.thueNam.findMany({ where: { nam: year, trangThai: 'CHO_THU' }, include: { thanh: true } }),
    db.thueTaiNguyenNam.findMany({ where: { nam: year, trangThai: 'NO_THUE' }, include: { thanh: { include: { taiNguyen: true } } } }),
    db.worldState.findUnique({ where: { id: 1 } }),
  ]);
  let silver = 0;
  let resources = 0;
  for (const row of moneyRows) {
    const debt = Math.max(0, row.thuePhaiNop - row.thueDaNop);
    const paid = Math.min(debt, row.thanh.nganKho);
    if (!paid) continue;
    await db.$transaction([
      db.thanh.update({ where: { id: row.thanhId }, data: { nganKho: { decrement: paid } } }),
      db.worldState.update({ where: { id: 1 }, data: { quocKho: { increment: paid } } }),
      db.thueNam.update({ where: { id: row.id }, data: { thueDaNop: { increment: paid }, ...(paid >= debt ? { trangThai: 'DA_THU', thuAt: new Date() } : {}) } }),
      db.lichSuQuocKho.create({ data: { userId: actorId, thanhId: row.thanhId, hanhDong: 'THU_NO_THUE', bienDongBac: paid, noiDung: `Thu phần bạc còn thiếu của niên khóa ${year} từ ${row.thanh.ten}.`, ngayTheGioi: world?.ngayHienTai || row.thanh.ngayHienTai } }),
    ]);
    silver += paid;
  }
  for (const row of resourceRows) {
    const debt = Math.max(0, row.thuePhaiNop - row.thueDaNop);
    const inventory = row.thanh.taiNguyen.find((item) => item.loai === row.loai);
    const paid = Math.min(debt, Number(inventory?.soLuong || 0));
    if (!paid) continue;
    await db.$transaction([
      db.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: row.thanhId, loai: row.loai } }, data: { soLuong: { decrement: paid } } }),
      ...(row.loai === 'LUA_GAO' ? [db.thanh.update({ where: { id: row.thanhId }, data: { khoLuong: { decrement: Math.min(row.thanh.khoLuong, paid) } } })] : []),
      db.quocKhoTaiNguyen.update({ where: { loai: row.loai }, data: { soLuong: { increment: paid }, tongDaThu: { increment: paid } } }),
      db.thueTaiNguyenNam.update({ where: { id: row.id }, data: { thueDaNop: { increment: paid }, ...(paid >= debt ? { trangThai: 'DA_THU', thuAt: new Date() } : {}) } }),
      db.lichSuQuocKho.create({ data: { userId: actorId, thanhId: row.thanhId, hanhDong: 'THU_NO_THUE_TAI_NGUYEN', taiNguyen: { [row.loai]: paid }, noiDung: `Thu phần ${row.loai.replaceAll('_', ' ').toLowerCase()} còn thiếu của niên khóa ${year} từ ${row.thanh.ten}.`, ngayTheGioi: world?.ngayHienTai || row.thanh.ngayHienTai } }),
    ]);
    resources += paid;
  }
  return { silver, resources, remaining: moneyRows.length + resourceRows.length };
}

export async function executeRoyalTreasuryAction({ actorId, cityId, action, currency, money = 0, resourceType = null, resourceAmount = 0, reason }, db = prisma) {
  await ensureImperialTreasury(db);
  const [world, city, treasuryResource] = await Promise.all([
    db.worldState.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } }),
    db.thanh.findUnique({ where: { id: cityId }, include: { taiNguyen: true } }),
    resourceType ? db.quocKhoTaiNguyen.findUnique({ where: { loai: resourceType } }) : null,
  ]);
  if (!city) throw new Error('Không tìm thấy thành.');
  const grant = action === 'BAN_THUONG';
  const cityMoneyField = currency === 'VANG' ? 'vang' : 'nganKho';
  const worldMoneyField = currency === 'VANG' ? 'quocKhoVang' : 'quocKho';
  if (grant && Number(world[worldMoneyField]) < money) throw new Error(`Quốc khố không đủ ${currency === 'VANG' ? 'vàng' : 'bạc'} để ban thưởng.`);
  if (!grant && Number(city[cityMoneyField]) < money) throw new Error(`Thành không đủ ${currency === 'VANG' ? 'vàng' : 'bạc'} để thi hành chiếu chỉ.`);
  const cityInventory = inventoryMap(city.taiNguyen);
  if (grant && resourceAmount > Number(treasuryResource?.soLuong || 0)) throw new Error('Quốc khố không đủ tài nguyên để ban thưởng.');
  if (!grant && resourceAmount > Number(cityInventory[resourceType] || 0)) throw new Error('Kho thành không đủ tài nguyên để nộp theo chiếu.');
  const itemBundle = resourceType && resourceAmount ? { [resourceType]: resourceAmount } : {};
  const actionLabel = { BAN_THUONG: 'Ban thưởng', THU_THUE: 'Thu thuế gấp', XU_PHAT: 'Xử phạt', TRUNG_THU: 'Trưng thu' }[action] || action;
  const result = await db.$transaction(async (tx) => {
    if (money) {
      await tx.worldState.update({ where: { id: 1 }, data: { [worldMoneyField]: grant ? { decrement: money } : { increment: money } } });
      await tx.thanh.update({ where: { id: city.id }, data: { [cityMoneyField]: grant ? { increment: money } : { decrement: money } } });
    }
    if (resourceAmount) {
      await tx.quocKhoTaiNguyen.update({ where: { loai: resourceType }, data: { soLuong: grant ? { decrement: resourceAmount } : { increment: resourceAmount }, ...(grant ? { tongDaChi: { increment: resourceAmount } } : { tongDaThu: { increment: resourceAmount } }) } });
      if (grant) await tx.thanhTaiNguyen.upsert({ where: { thanhId_loai: { thanhId: city.id, loai: resourceType } }, update: { soLuong: { increment: resourceAmount } }, create: { thanhId: city.id, loai: resourceType, soLuong: resourceAmount } });
      else await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: resourceType } }, data: { soLuong: { decrement: resourceAmount } } });
      if (resourceType === 'LUA_GAO') await tx.thanh.update({ where: { id: city.id }, data: { khoLuong: grant ? { increment: resourceAmount } : { decrement: Math.min(city.khoLuong, resourceAmount) } } });
    }
    if (grant) await tx.thanh.update({ where: { id: city.id }, data: { danY: Math.min(100, city.danY + 1), uyTin: Math.min(100, city.uyTin + 1) } });
    if (action === 'XU_PHAT') await tx.thanh.update({ where: { id: city.id }, data: { danY: Math.max(0, city.danY - Math.min(5, Math.ceil((money + resourceAmount * 10) / 10000))), uyTin: Math.max(0, city.uyTin - 2) } });
    const trade = await tx.thuongVu.create({ data: { thanhGuiId: city.id, thanhNhanId: city.id, nguoiDeXuatId: actorId, loai: 'LENH_HOANG_GIA', trangThai: 'DA_HOAN_TAT', hanhDongHoangGia: action, hangGui: grant ? itemBundle : {}, hangNhan: grant ? {} : itemBundle, tienGui: grant && currency === 'BAC' ? money : 0, tienNhan: !grant && currency === 'BAC' ? money : 0, ghiChu: reason, ketQua: { privateImperialTransfer: true, currency, amount: money, itemBundle } } });
    const history = await tx.lichSuQuocKho.create({ data: { userId: actorId, thanhId: city.id, thuongVuId: trade.id, hanhDong: action, bienDongBac: currency === 'BAC' ? (grant ? -money : money) : 0, bienDongVang: currency === 'VANG' ? (grant ? -money : money) : 0, taiNguyen: resourceAmount ? { [resourceType]: grant ? -resourceAmount : resourceAmount } : undefined, noiDung: `${actionLabel} tại ${city.ten}: ${reason}`, ngayTheGioi: world.ngayHienTai } });
    return { trade, history };
  });
  return { ...result, message: `${actionLabel} đã thi hành tại ${city.ten}; chi tiết chỉ lưu trong mật sử quốc khố.` };
}

export async function deleteRoyalTreasuryHistory(historyId, actorId, db = prisma) {
  const result = await deleteRoyalTreasuryHistories([historyId], actorId, db);
  return { deletedId: result.deletedIds[0] };
}

export async function deleteRoyalTreasuryHistories(historyIds, actorId, db = prisma) {
  const ids = [...new Set(historyIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))];
  if (!ids.length) throw new Error('Chưa chọn bản ghi mật sử cần xóa.');
  const histories = await db.lichSuQuocKho.findMany({ where: { id: { in: ids } }, select: { id: true, thuongVuId: true } });
  if (!histories.length) throw new Error('Không tìm thấy bản ghi mật sử quốc khố.');
  const deletedIds = histories.map((row) => row.id);
  const tradeIds = histories.map((row) => row.thuongVuId).filter(Boolean);
  await db.$transaction([
    db.lichSuQuocKho.deleteMany({ where: { id: { in: deletedIds } } }),
    ...(tradeIds.length ? [db.thuongVu.deleteMany({ where: { id: { in: tradeIds }, loai: 'LENH_HOANG_GIA' } })] : []),
    db.adminAuditLog.create({
      data: {
        userId: actorId,
        hanhDong: deletedIds.length > 1 ? 'XOA_NHIEU_LICH_SU_QUOC_KHO' : 'XOA_LICH_SU_QUOC_KHO',
        doiTuong: 'LichSuQuocKho',
        doiTuongId: deletedIds.length > 1 ? 'BULK' : String(deletedIds[0]),
        chiTiet: { confidentialRecordsRemoved: deletedIds.length },
      },
    }),
  ]);
  return { deletedIds, deletedCount: deletedIds.length };
}
