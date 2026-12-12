import prisma from '../config/prisma.js';
import { runEconomyFastForward } from './resourceEconomy.service.js';
import { processDueBattles, processDueInfrastructure, processDueMarches } from './military.service.js';
import { processDueTrades } from './trade.service.js';
import { processMarketDue } from './market.service.js';
import { processDueMemorials, runWorldTick } from './worldTick.service.js';
import { fullWorldDays, shiftDateBack } from './timeAcceleration.rules.js';


async function shiftActiveClocks(hours) {
  const now = new Date();
  const [marches, trades, battles, memorials, scouts, roads, trenches, auctions, marketOrders, roadCamps, corps] = await Promise.all([
    prisma.hanhQuan.findMany({ where: { trangThai: { in: ['CHUAN_BI', 'DANG_DI'] } }, select: { id: true, khoiHanhAt: true, denNoiAt: true } }),
    prisma.thuongVu.findMany({ where: { trangThai: 'DANG_VAN_CHUYEN', khoiHanhAt: { not: null }, denNoiAt: { not: null } }, select: { id: true, khoiHanhAt: true, denNoiAt: true } }),
    prisma.tranDanh.findMany({ where: { trangThai: 'DANG_DIEN_RA', OR: [{ congKichAt: { not: null } }, { hiepKetThucAt: { not: null } }] }, select: { id: true, batDauAt: true, congKichAt: true, hiepKetThucAt: true } }),
    prisma.tauChuong.findMany({ where: { trangThai: 'CHO_XU_LY' }, select: { id: true, duKienXuLy: true } }),
    prisma.baoCaoDoTham.findMany({ where: { hetHanAt: { gt: now } }, select: { id: true, hetHanAt: true, sanSangAt: true } }),
    prisma.tuyenDuong.findMany({ where: { trangThai: 'DANG_XAY', hoanThanhAt: { not: null } }, select: { id: true, hoanThanhAt: true } }),
    prisma.thanh.findMany({ where: { haoHoanThanhAt: { not: null } }, select: { id: true, haoHoanThanhAt: true } }),
    prisma.dauGiaCho.findMany({ where: { trangThai: 'DANG_DAU_GIA' }, select: { id: true, ketThucAt: true } }),
    prisma.lenhCho.findMany({ where: { trangThai: { in: ['CHO_XU_LY', 'DANG_GIAO'] }, giaoAt: { not: null } }, select: { id: true, giaoAt: true } }),
    prisma.traiQuanDuong.findMany({ where: { trangThai: 'HOAT_DONG', ketThucAt: { not: null } }, select: { id: true, ketThucAt: true } }),
    prisma.quanDoan.findMany({ where: { OR: [{ tapKetBatDauAt: { not: null } }, { sanSangAt: { not: null } }] }, select: { id: true, tapKetBatDauAt: true, sanSangAt: true } }),
  ]);
  const writes = [
    ...marches.map((row) => prisma.hanhQuan.update({ where: { id: row.id }, data: { khoiHanhAt: shiftDateBack(row.khoiHanhAt, hours), denNoiAt: shiftDateBack(row.denNoiAt, hours) } })),
    ...trades.map((row) => prisma.thuongVu.update({ where: { id: row.id }, data: { khoiHanhAt: shiftDateBack(row.khoiHanhAt, hours), denNoiAt: shiftDateBack(row.denNoiAt, hours) } })),
    ...battles.map((row) => prisma.tranDanh.update({ where: { id: row.id }, data: { batDauAt: shiftDateBack(row.batDauAt, hours), ...(row.congKichAt ? { congKichAt: shiftDateBack(row.congKichAt, hours) } : {}), ...(row.hiepKetThucAt ? { hiepKetThucAt: shiftDateBack(row.hiepKetThucAt, hours) } : {}) } })),
    ...memorials.map((row) => prisma.tauChuong.update({ where: { id: row.id }, data: { duKienXuLy: shiftDateBack(row.duKienXuLy, hours) } })),
    ...scouts.map((row) => prisma.baoCaoDoTham.update({ where: { id: row.id }, data: { sanSangAt: shiftDateBack(row.sanSangAt, hours), hetHanAt: shiftDateBack(row.hetHanAt, hours) } })),
    ...roads.map((row) => prisma.tuyenDuong.update({ where: { id: row.id }, data: { hoanThanhAt: shiftDateBack(row.hoanThanhAt, hours) } })),
    ...trenches.map((row) => prisma.thanh.update({ where: { id: row.id }, data: { haoHoanThanhAt: shiftDateBack(row.haoHoanThanhAt, hours) } })),
    ...auctions.map((row) => prisma.dauGiaCho.update({ where: { id: row.id }, data: { ketThucAt: shiftDateBack(row.ketThucAt, hours) } })),
    ...marketOrders.map((row) => prisma.lenhCho.update({ where: { id: row.id }, data: { giaoAt: shiftDateBack(row.giaoAt, hours) } })),
    ...roadCamps.map((row) => prisma.traiQuanDuong.update({ where: { id: row.id }, data: { ketThucAt: shiftDateBack(row.ketThucAt, hours) } })),
    ...corps.map((row) => prisma.quanDoan.update({ where: { id: row.id }, data: { ...(row.tapKetBatDauAt ? { tapKetBatDauAt: shiftDateBack(row.tapKetBatDauAt, hours) } : {}), ...(row.sanSangAt ? { sanSangAt: shiftDateBack(row.sanSangAt, hours) } : {}) } })),
  ];
  for (let index = 0; index < writes.length; index += 80) await prisma.$transaction(writes.slice(index, index + 80));
  return { marches: marches.length, trades: trades.length, battles: battles.length, memorials: memorials.length, scouts: scouts.length, roads: roads.length, trenches: trenches.length, auctions: auctions.length, marketOrders: marketOrders.length, roadCamps: roadCamps.length, corps: corps.length };
}

export async function fastForwardWorldTime(hours, user) {
  await prisma.worldState.upsert({ where: { id: 1 }, update: {}, create: { id: 1, ngayHienTai: 1 } });
  const startedAt = new Date();
  const staleAt = new Date(startedAt.getTime() - 10 * 60_000);
  await prisma.worldState.updateMany({
    where: { id: 1, OR: [
      { AND: [{ timeSkipRunning: true }, { OR: [{ timeSkipStartedAt: null }, { timeSkipStartedAt: { lt: staleAt } }] }] },
      { AND: [{ isTickRunning: true }, { OR: [{ tickLockAt: null }, { tickLockAt: { lt: staleAt } }] }] },
    ] },
    data: { timeSkipRunning: false, timeSkipStartedAt: null, timeSkipProgress: 0, isTickRunning: false, tickLockAt: null, timeSkipError: 'Đã tự phục hồi khóa tua thời gian quá hạn.' },
  });
  await prisma.worldState.updateMany({
    where: { id: 1, kinhTeDangChay: true, OR: [{ kinhTeLockAt: null }, { kinhTeLockAt: { lt: staleAt } }] },
    data: { kinhTeDangChay: false, kinhTeLockAt: null },
  });
  const lock = await prisma.worldState.updateMany({
    where: { id: 1, timeSkipRunning: false, isTickRunning: false, kinhTeDangChay: false },
    data: { timeSkipRunning: true, timeSkipStartedAt: startedAt, timeSkipProgress: 1, timeSkipError: null, isTickRunning: true, tickLockAt: startedAt },
  });
  if (lock.count !== 1) return { skipped: true, reason: 'Hệ thống đang chạy chu kỳ kinh tế hoặc một lệnh tua thời gian khác. Vui lòng thử lại sau vài giây.' };
  try {
    await prisma.worldState.update({ where: { id: 1 }, data: { timeSkipProgress: 8 } });
    const economy = await runEconomyFastForward(hours, { source: `admin:${user.id}` });
    if (economy.skipped) {
      await prisma.worldState.update({ where: { id: 1 }, data: { timeSkipRunning: false, timeSkipStartedAt: null, timeSkipProgress: 0, timeSkipError: null, isTickRunning: false, tickLockAt: null } });
      return { skipped: true, reason: 'Kinh tế đang tự quyết toán bù giờ. Vui lòng thử lại sau vài giây.' };
    }
    await prisma.worldState.update({ where: { id: 1 }, data: { timeSkipProgress: 42 } });
    const shifted = await shiftActiveClocks(hours);
    const world = await prisma.worldState.findUnique({ where: { id: 1 } });
    await prisma.worldState.update({ where: { id: 1 }, data: { timeSkipProgress: 55 } });
    const marchesArrived = await processDueMarches();
    const infrastructure = await processDueInfrastructure();
    const trade = await processDueTrades();
    const marketDue = await processMarketDue();
    let battlesResolved = 0;
    const maxBattlePasses = Math.min(24, Math.max(1, Math.floor(hours * 12)));
    for (let pass = 0; pass < maxBattlePasses; pass += 1) {
      const processed = await processDueBattles();
      battlesResolved += processed;
      if (!processed) break;
    }
    const memorialsProcessed = await processDueMemorials(world.ngayHienTai, new Date());
    const dailyTicks = [];
    const gameYears = fullWorldDays(hours);
    for (let day = 0; day < gameYears; day += 1) {
      dailyTicks.push(await runWorldTick({ source: `admin-fast-forward:${user.id}`, lockAlreadyHeld: true, releaseLock: false }));
      await prisma.worldState.update({ where: { id: 1 }, data: { timeSkipProgress: Math.min(94, 62 + Math.round(((day + 1) / Math.max(1, gameYears)) * 32)), tickLockAt: new Date() } });
    }
    const courtReviews = dailyTicks.reduce((sum, tick) => sum + Number(tick.court?.reviewed || 0), 0);
    const courtChanges = dailyTicks.flatMap((tick) => tick.court?.changes || []);
    const titlesAwarded = dailyTicks.flatMap((tick) => tick.titlesAwarded || []);
    const result = { skipped: false, hours, days: gameYears, gameYears, shifted, economy, marchesArrived, infrastructure, trade, marketDue, battlesResolved, memorialsProcessed, dailyTicks: dailyTicks.length, courtReviews, courtChanges, titlesAwarded };
    await prisma.$transaction([
      prisma.worldState.update({ where: { id: 1 }, data: { timeSkipRunning: false, timeSkipStartedAt: null, timeSkipProgress: 100, timeSkipError: null, isTickRunning: false, tickLockAt: null, totalSkippedHours: { increment: hours }, lastSkippedAt: new Date() } }),
      prisma.adminAuditLog.create({ data: { userId: user.id, hanhDong: 'TUA_THOI_GIAN', doiTuong: 'WorldState', doiTuongId: '1', chiTiet: result } }),
    ]);
    return result;
  } catch (error) {
    await prisma.worldState.update({ where: { id: 1 }, data: { timeSkipRunning: false, timeSkipStartedAt: null, timeSkipProgress: 0, timeSkipError: String(error.message || error).slice(0, 500), isTickRunning: false, tickLockAt: null } }).catch(() => {});
    throw error;
  }
}
