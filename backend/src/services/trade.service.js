import prisma from '../config/prisma.js';
import { assessTrade, calculateCaravan, SPECIALIZATION_RULES } from './trade.rules.js';
import { findStrategicRoute } from './strategicRoute.service.js';
import { armyAvailability, armyRowKey, armyStackWhere, parseArmyStackKey } from './armyStack.rules.js';

function inventoryMap(rows = []) { return Object.fromEntries(rows.map((row) => [row.loai, row.soLuong])); }
function entries(bundle = {}) { return Object.entries(bundle).filter(([, amount]) => Number(amount) > 0); }
function mergeBundles(...bundles) { const result = {}; for (const bundle of bundles) for (const [type, amount] of entries(bundle)) result[type] = (result[type] || 0) + Number(amount); return result; }

export async function tradeDashboard(cityId) {
  const city = await prisma.thanh.findUnique({ where: { id: Number(cityId) }, include: { taiNguyen: true, daoQuan: true, nhanTai: { orderBy: [{ dangSong: 'desc' }, { nangLuc: 'desc' }] }, tuongLinh: { orderBy: [{ dangSong: 'desc' }, { thongLinh: 'desc' }] }, congTrinh: true } });
  if (!city) return null;
  const [cities, trades] = await Promise.all([
    prisma.thanh.findMany({ where: { id: { not: city.id } }, select: { id: true, ten: true, tenThaiThu: true, chuyenMon: true, capChuyenMon: true, loaiDiaHinh: true, trangThaiAnNinh: true, toaDoX: true, toaDoY: true, chau: true, vungKiemSoat: true, phe: true }, orderBy: { ten: 'asc' } }),
    prisma.thuongVu.findMany({ where: { loai: { not: 'LENH_HOANG_GIA' }, OR: [{ thanhGuiId: city.id }, { thanhNhanId: city.id }] }, include: { thanhGui: { select: { id: true, ten: true, mauDanhDau: true } }, thanhNhan: { select: { id: true, ten: true, mauDanhDau: true } }, nguoiDeXuat: { select: { displayName: true } } }, orderBy: { createdAt: 'desc' }, take: 40 }),
  ]);
  return { city, cities, trades, specializationRules: SPECIALIZATION_RULES };
}

export async function createTradeProposal({ city, target, authorId, offered, requested, moneyOffered, moneyRequested, proposedRatio, escort, note }) {
  const assessment = assessTrade({ offered, requested, moneyOffered, moneyRequested });
  const caravan = calculateCaravan(city, target, mergeBundles(offered, requested), escort);
  return prisma.thuongVu.create({ data: { thanhGuiId: city.id, thanhNhanId: target.id, nguoiDeXuatId: authorId, loai: entries(requested).length || moneyRequested ? 'TRAO_DOI' : 'BIEN_TANG', hangGui: offered, hangNhan: requested, tienGui: moneyOffered, tienNhan: moneyRequested, tiLeHeThong: assessment.systemRatio, tiLeDeXuat: proposedRatio || assessment.systemRatio, soQuanHoTong: escort, soQuanGoiY: caravan.recommendedEscort, ruiRo: caravan.risk, khoangCach: caravan.distance, tuyenDuong: caravan.route, ghiChu: note } });
}

export async function createAidConvoy({ originId, targetId, authorId = null, resources = {}, silver = 0, gold = 0, armies = {}, note = '', automatic = false }) {
  const [origin, target] = await Promise.all([
    prisma.thanh.findUnique({ where: { id: Number(originId) }, include: { taiNguyen: true, daoQuan: true } }),
    prisma.thanh.findUnique({ where: { id: Number(targetId) } }),
  ]);
  if (!origin || !target || origin.id === target.id) throw new Error('Thành gửi hoặc thành nhận viện trợ không hợp lệ.');
  const inventory = inventoryMap(origin.taiNguyen);
  if (entries(resources).some(([type, amount]) => (inventory[type] || 0) < Number(amount))) throw new Error('Kho thành không đủ tài nguyên viện trợ.');
  if (origin.nganKho < Number(silver)) throw new Error('Ngân khố không đủ bạc viện trợ.');
  if (origin.vang < Number(gold)) throw new Error('Kho thành không đủ vàng viện trợ.');
  const armyRows = armyAvailability(origin.daoQuan);
  if (entries(armies).some(([stackKey, amount]) => Number(amount) > Number(armyRows[stackKey] || 0))) throw new Error('Quân viện trợ vượt quá lực lượng không làm nhiệm vụ thủ thành.');
  const armyTotal = entries(armies).reduce((sum, [, amount]) => sum + Number(amount), 0);
  if (![...entries(resources).map(([, amount]) => amount), silver, gold, armyTotal].some((amount) => Number(amount) > 0)) throw new Error('Đoàn viện trợ phải có tài nguyên, tiền hoặc quân đội.');
  const routePlan = await findStrategicRoute(origin.id, target.id, automatic || armyTotal ? 'AN_TOAN' : 'NHANH_NHAT', { passagePolicy: 'THOA_THUAN', troopCount: armyTotal });
  if (!routePlan?.reachable) throw new Error('Không thể gửi viện trợ vì không có chuỗi quan đạo và quyền mượn đường hợp pháp tới thành nhận.');
  const base = calculateCaravan(origin, target, resources, armyTotal);
  const averageBonus = routePlan.segments.reduce((sum, row) => sum + Number(row.tocDoBonus || 0), 0) / Math.max(1, routePlan.segments.length);
  const caravan = { ...base, distance: routePlan.distance, speed: Math.round(base.speed * (1 + averageBonus) * 10) / 10, hours: Math.max(.25, Math.round(routePlan.distance / Math.max(1, base.speed * (1 + averageBonus)) * 10) / 10), route: routePlan.cities.map((row) => row.ten).join(' → ') };
  const transportCost = caravan.cost + Number(routePlan.passageFees?.silver || 0);
  if (origin.nganKho < Number(silver) + transportCost) throw new Error(`Cần thêm ${transportCost.toLocaleString('vi-VN')} bạc làm phí vận chuyển và quá cảnh viện trợ.`);
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    for (const [loai, amount] of entries(resources)) await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: origin.id, loai } }, data: { soLuong: { decrement: Number(amount) } } });
    for (const [stackKey, amount] of entries(armies)) await tx.daoQuan.update({ where: armyStackWhere(origin.id, stackKey), data: { soLuong: { decrement: Number(amount) } } });
    await tx.thanh.update({ where: { id: origin.id }, data: { nganKho: { decrement: Number(silver) + transportCost }, ...(Number(gold) ? { vang: { decrement: Number(gold) } } : {}) } });
    for (const entry of routePlan.passageFees?.entries || []) if (entry.silver && entry.cityId !== origin.id) await tx.thanh.update({ where: { id: entry.cityId }, data: { nganKho: { increment: entry.silver } } });
    return tx.thuongVu.create({
      data: {
        thanhGuiId: origin.id, thanhNhanId: target.id, nguoiDeXuatId: authorId, loai: 'BIEN_TANG', trangThai: 'DANG_VAN_CHUYEN',
        hangGui: resources, hangNhan: {}, tienGui: Number(silver), tienNhan: 0, soQuanHoTong: 0, soQuanGoiY: caravan.recommendedEscort,
        ruiRo: caravan.risk, khoangCach: caravan.distance, tuyenDuong: caravan.route, ghiChu: note || `Viện trợ ${target.ten}`,
        khoiHanhAt: now, denNoiAt: new Date(now.getTime() + caravan.hours * 3_600_000),
        ketQua: { aid: true, automatic, goldSent: Number(gold), armiesSent: armies, armyTotal, transportCost, passageCost: routePlan.passageFees?.silver || 0, speed: caravan.speed, routeCityIds: routePlan.cityIds, routeRoadIds: routePlan.segments.map((row) => row.id), routeDanger: routePlan.danger },
      },
    });
  });
}

export async function acceptTrade(trade) {
  const [origin, target] = await Promise.all([
    prisma.thanh.findUnique({ where: { id: trade.thanhGuiId }, include: { taiNguyen: true, daoQuan: true } }),
    prisma.thanh.findUnique({ where: { id: trade.thanhNhanId }, include: { taiNguyen: true } }),
  ]);
  const originInventory = inventoryMap(origin.taiNguyen); const targetInventory = inventoryMap(target.taiNguyen);
  if (entries(trade.hangGui).some(([type, amount]) => (originInventory[type] || 0) < amount)) throw new Error('Thành gửi không còn đủ hàng như đề nghị.');
  if (entries(trade.hangNhan).some(([type, amount]) => (targetInventory[type] || 0) < amount) || target.nganKho < trade.tienNhan) throw new Error('Thành nhận không còn đủ hàng hoặc tiền đối ứng.');
  const guards = origin.daoQuan.filter((row) => row.binhChung === 'HO_VE').sort((a, b) => a.capDo - b.capDo);
  const availableGuards = guards.reduce((sum, row) => sum + Math.max(0, row.soLuong - row.dangThuThanh), 0);
  if (trade.soQuanHoTong > availableGuards) throw new Error(`Chỉ còn ${availableGuards} hộ vệ có thể theo thương đoàn.`);
  const baseCaravan = calculateCaravan(origin, target, mergeBundles(trade.hangGui, trade.hangNhan), trade.soQuanHoTong);
  const routePlan = await findStrategicRoute(origin.id, target.id, 'NHANH_NHAT', { passagePolicy: 'THOA_THUAN', troopCount: trade.soQuanHoTong });
  if (!routePlan?.reachable) throw new Error('Thương đoàn không có hành lang hợp pháp hoặc thỏa thuận quá cảnh tới thành nhận.');
  const roadBonus = routePlan.segments.reduce((sum, row) => sum + Number(row.tocDoBonus || 0), 0) / Math.max(1, routePlan.segments.length);
  const caravan = { ...baseCaravan, distance: routePlan.distance, speed: Math.round(baseCaravan.speed * (1 + roadBonus) * 10) / 10, hours: Math.max(.25, Math.round(routePlan.distance / Math.max(1, baseCaravan.speed * (1 + roadBonus)) * 10) / 10), route: routePlan.cities.map((row) => row.ten).join(' → ') };
  const transportCost = caravan.cost + Number(routePlan.passageFees?.silver || 0);
  if (origin.nganKho < trade.tienGui + transportCost) throw new Error(`Thành gửi cần thêm ${transportCost.toLocaleString('vi-VN')} lượng bạc phí vận chuyển và quá cảnh.`);
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    for (const [loai, amount] of entries(trade.hangGui)) await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: origin.id, loai } }, data: { soLuong: { decrement: amount } } });
    for (const [loai, amount] of entries(trade.hangNhan)) await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: target.id, loai } }, data: { soLuong: { decrement: amount } } });
    await tx.thanh.update({ where: { id: origin.id }, data: { nganKho: { decrement: trade.tienGui + transportCost } } });
    for (const entry of routePlan.passageFees?.entries || []) if (entry.silver && entry.cityId !== origin.id) await tx.thanh.update({ where: { id: entry.cityId }, data: { nganKho: { increment: entry.silver } } });
    await tx.thanh.update({ where: { id: target.id }, data: { nganKho: { decrement: trade.tienNhan } } });
    const guardStacks = {}; let remainingGuards = trade.soQuanHoTong;
    for (const row of guards) { const amount = Math.min(remainingGuards, Math.max(0, row.soLuong - row.dangThuThanh)); if (!amount) continue; guardStacks[armyRowKey(row)] = amount; remainingGuards -= amount; await tx.daoQuan.update({ where: { id: row.id }, data: { soLuong: { decrement: amount } } }); }
    return tx.thuongVu.update({ where: { id: trade.id }, data: { trangThai: 'DANG_VAN_CHUYEN', ruiRo: caravan.risk, khoangCach: caravan.distance, tuyenDuong: caravan.route, khoiHanhAt: now, denNoiAt: new Date(now.getTime() + caravan.hours * 3_600_000), ketQua: { transportCost, passageCost: routePlan.passageFees?.silver || 0, speed: caravan.speed, guardStacks, routeCityIds: routePlan.cityIds } } });
  });
}

function remainingBundle(bundle, lossRatio) { return Object.fromEntries(entries(bundle).map(([type, amount]) => [type, Math.max(0, Math.floor(amount * (1 - lossRatio)))])); }

export async function processDueTrades() {
  const due = await prisma.thuongVu.findMany({ where: { trangThai: 'DANG_VAN_CHUYEN', denNoiAt: { lte: new Date() } }, include: { thanhGui: true, thanhNhan: true } });
  let robbedCount = 0;
  for (const trade of due) {
    const aid = Boolean(trade.ketQua?.aid);
    const aidArmies = aid ? (trade.ketQua?.armiesSent || {}) : {};
    const aidArmyTotal = entries(aidArmies).reduce((sum, [, amount]) => sum + Number(amount), 0);
    const protection = aid ? aidArmyTotal : trade.soQuanHoTong;
    const robbed = Math.random() * 100 < trade.ruiRo;
    const lossRatio = robbed ? Math.min(.72, Math.max(.08, .55 - protection / Math.max(1, trade.soQuanGoiY) * .28 + Math.random() * .18)) : 0;
    const sentArrived = remainingBundle(trade.hangGui, lossRatio);
    const receivedArrived = remainingBundle(trade.hangNhan, lossRatio);
    const guardLoss = robbed ? Math.min(trade.soQuanHoTong, Math.ceil(trade.soQuanHoTong * (.06 + lossRatio * .26))) : 0;
    const raider = robbed ? await prisma.thanh.findFirst({ where: { id: { notIn: [trade.thanhGuiId, trade.thanhNhanId] }, OR: [{ phongCachAI: 'THAM_VONG' }, { trangThaiAnNinh: 'CHIEN_TRANH' }] }, orderBy: { uyTin: 'asc' } }) : null;
    const stolenGoods = mergeBundles(
      Object.fromEntries(entries(trade.hangGui).map(([type, amount]) => [type, Number(amount) - Number(sentArrived[type] || 0)])),
      Object.fromEntries(entries(trade.hangNhan).map(([type, amount]) => [type, Number(amount) - Number(receivedArrived[type] || 0)])),
    );
    const stolenMoney = Math.floor((trade.tienGui + trade.tienNhan) * lossRatio);
    const goldSent = aid ? Number(trade.ketQua?.goldSent || 0) : 0;
    const goldArrived = Math.floor(goldSent * (1 - lossRatio));
    const armiesArrived = aid ? remainingBundle(aidArmies, lossRatio) : {};
    const armyLoss = aidArmyTotal - entries(armiesArrived).reduce((sum, [, amount]) => sum + Number(amount), 0);
    await prisma.$transaction([
      ...entries(sentArrived).map(([loai, amount]) => prisma.thanhTaiNguyen.upsert({ where: { thanhId_loai: { thanhId: trade.thanhNhanId, loai } }, update: { soLuong: { increment: amount } }, create: { thanhId: trade.thanhNhanId, loai, soLuong: amount } })),
      ...entries(receivedArrived).map(([loai, amount]) => prisma.thanhTaiNguyen.upsert({ where: { thanhId_loai: { thanhId: trade.thanhGuiId, loai } }, update: { soLuong: { increment: amount } }, create: { thanhId: trade.thanhGuiId, loai, soLuong: amount } })),
      prisma.thanh.update({ where: { id: trade.thanhNhanId }, data: { nganKho: { increment: Math.floor(trade.tienGui * (1 - lossRatio)) } } }),
      prisma.thanh.update({ where: { id: trade.thanhGuiId }, data: { nganKho: { increment: Math.floor(trade.tienNhan * (1 - lossRatio)) } } }),
      ...(goldArrived ? [prisma.thanh.update({ where: { id: trade.thanhNhanId }, data: { vang: { increment: goldArrived } } })] : []),
      ...entries(armiesArrived).map(([stackKey, amount]) => { const { binhChung, capDo } = parseArmyStackKey(stackKey); return prisma.daoQuan.upsert({ where: { thanhId_binhChung_capDo: { thanhId: trade.thanhNhanId, binhChung, capDo } }, update: { soLuong: { increment: amount }, dangThuThanh: { increment: amount }, siKhi: { set: 70 } }, create: { thanhId: trade.thanhNhanId, binhChung, capDo, soLuong: amount, dangThuThanh: amount, siKhi: 70, tinhNhue: 28 } }); }),
      ...(raider ? entries(stolenGoods).map(([loai, amount]) => prisma.thanhTaiNguyen.upsert({ where: { thanhId_loai: { thanhId: raider.id, loai } }, update: { soLuong: { increment: amount } }, create: { thanhId: raider.id, loai, soLuong: amount } })) : []),
      ...(raider ? [prisma.thanh.update({ where: { id: raider.id }, data: { ...(stolenMoney ? { nganKho: { increment: stolenMoney } } : {}), uyTin: Math.max(0, raider.uyTin - 2), trangThaiAnNinh: 'CANH_BAO' } })] : []),
      ...(!aid && trade.soQuanHoTong ? entries(trade.ketQua?.guardStacks || { 'HO_VE@1': trade.soQuanHoTong }).map(([stackKey, amount]) => { const { binhChung, capDo } = parseArmyStackKey(stackKey); const survivors = Math.max(0, Math.floor(Number(amount) * (trade.soQuanHoTong - guardLoss) / Math.max(1, trade.soQuanHoTong))); return prisma.daoQuan.upsert({ where: { thanhId_binhChung_capDo: { thanhId: trade.thanhGuiId, binhChung, capDo } }, update: { soLuong: { increment: survivors }, ...(robbed ? { tinhNhue: { increment: 1 } } : {}) }, create: { thanhId: trade.thanhGuiId, binhChung, capDo, soLuong: survivors } }); }) : []),
      prisma.thuongVu.update({ where: { id: trade.id }, data: { trangThai: robbed ? 'BI_CUOP' : 'DA_HOAN_TAT', ketQua: { ...(trade.ketQua || {}), robbed, lossRatio: Math.round(lossRatio * 100), guardLoss: aid ? armyLoss : guardLoss, armyLoss, armiesArrived, goldArrived, raiderCityId: raider?.id || null, raiderName: raider?.ten || 'Sơn tặc vô danh', stolenGoods, stolenMoney, sentArrived, receivedArrived } } }),
      prisma.eventLog.create({ data: { thanhId: trade.thanhNhanId, loai: aid ? 'VIEN_TRO_DEN_NOI' : robbed ? 'THUONG_DOAN_BI_CUOP' : 'THUONG_VU_HOAN_TAT', tieuDe: aid ? `Viện trợ từ ${trade.thanhGui.ten} đã đến` : robbed ? `Thương đoàn bị ${raider?.ten || 'sơn tặc'} tập kích` : `Thương đoàn đến ${trade.thanhNhan.ten}`, noiDung: aid ? `${entries(sentArrived).length ? 'Tài nguyên đã nhập kho. ' : ''}${trade.tienGui ? `${Math.floor(trade.tienGui * (1 - lossRatio)).toLocaleString('vi-VN')} bạc. ` : ''}${goldArrived ? `${goldArrived.toLocaleString('vi-VN')} vàng. ` : ''}${entries(armiesArrived).length ? `${entries(armiesArrived).reduce((sum, [, amount]) => sum + Number(amount), 0).toLocaleString('vi-VN')} quân đã nhập biên chế chính quy và giao cho Thái thú thành nhận.` : ''}${robbed ? ` Đoàn bị tập kích, tổn thất ${Math.round(lossRatio * 100)}%.` : ''}` : robbed ? `Đoàn hộ tống mất ${guardLoss} quân và khoảng ${Math.round(lossRatio * 100)}% hàng hóa.` : 'Hàng hóa hai thành đã nhập kho đúng khế ước.', mucDo: robbed ? 'warning' : 'success', visibility: 'PUBLIC', ngayTheGioi: trade.thanhNhan.ngayHienTai } }),
    ]);
    if (robbed) robbedCount += 1;
  }
  return { arrived: due.length, robbed: robbedCount };
}
