import prisma from '../config/prisma.js';
import { env } from '../config/env.js';
import { chooseAiTax, decideMemorial } from './worldTick.rules.js';
import { runEconomyCatchUp } from './resourceEconomy.service.js';
import { processDueBattles, processDueInfrastructure, processDueMarches } from './military.service.js';
import { processDueTrades } from './trade.service.js';
import { processTalentWorld } from './talent.service.js';
import { runAiWorld } from './aiWorld.service.js';
import { processAutomaticTitles } from './title.service.js';
import { runAiOperations } from './aiOperations.service.js';
import { aiContestStrategicSites, processStrategicSiteExtraction } from './strategicSites.service.js';
import { processCourtWorld } from './court.service.js';
import { refreshAiDeclarations } from './ranking.service.js';
import { synchronizeRegionColors } from './regionGovernance.service.js';
import { runAiMarket } from './marketAi.service.js';
import { cleanExpiredStrategicItems } from './strategicItems.service.js';
import { processPopulationWorld } from './population.service.js';
import { processCivilUnrestWorld } from './civilUnrest.service.js';
import { processGeneralPoliticsWorld, processWoundedRecovery } from './militaryPersonnel.service.js';

const randomEvents = [
  {
    type: 'MUA_THUAN_GIO_HOA',
    title: 'Mưa thuận gió hòa',
    content: 'Ruộng đồng được tưới đủ nước, vụ mùa hứa hẹn bội thu.',
    level: 'success',
    data: { khoLuong: { increment: 2500 }, danY: { increment: 2 } },
  },
  {
    type: 'DICH_BENH',
    title: 'Dịch bệnh lẻ tẻ',
    content: 'Một số phường xuất hiện dịch bệnh. Quan y đang khoanh vùng, dân chúng có phần bất an.',
    level: 'warning',
    data: { danY: { decrement: 3 }, danSo: { decrement: 35 } },
  },
  {
    type: 'THUONG_DOAN',
    title: 'Thương đoàn ghé thành',
    content: 'Một thương đoàn phương xa nộp phí qua cổng và mua lương thực địa phương.',
    level: 'info',
    data: { nganKho: { increment: 1800 }, khoLuong: { decrement: 450 } },
  },
  {
    type: 'CUOP_NHO',
    title: 'Thổ phỉ quấy phá ngoại thành',
    content: 'Một toán thổ phỉ cướp lương trên đường quan. Tuần binh đã được điều đi truy bắt.',
    level: 'danger',
    data: { khoLuong: { decrement: 1200 }, danY: { decrement: 2 }, trangThaiAnNinh: 'CANH_BAO' },
  },
];

async function acquireTickLock() {
  await prisma.worldState.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, ngayHienTai: 1 },
  });
  const staleAt = new Date(Date.now() - 30 * 60_000);
  await prisma.worldState.updateMany({ where: { id: 1, timeSkipRunning: true, OR: [{ timeSkipStartedAt: null }, { timeSkipStartedAt: { lt: staleAt } }] }, data: { timeSkipRunning: false, timeSkipStartedAt: null, timeSkipProgress: 0, timeSkipError: 'Đã tự giải phóng lệnh tua quá hạn.' } });
  const result = await prisma.worldState.updateMany({
    where: { id: 1, timeSkipRunning: false, OR: [{ isTickRunning: false }, { tickLockAt: null }, { tickLockAt: { lt: staleAt } }] },
    data: { isTickRunning: true, tickLockAt: new Date() },
  });
  return result.count === 1;
}

export async function processDueMemorials(ngayTheGioi, now = new Date()) {
  const due = await prisma.tauChuong.findMany({
    where: { trangThai: 'CHO_XU_LY', duKienXuLy: { lte: now } },
    include: { thanh: true },
    orderBy: { duKienXuLy: 'asc' },
    take: 50,
  });

  for (const tauChuong of due) {
    const decision = decideMemorial(tauChuong, tauChuong.thanh);
    await prisma.$transaction([
      prisma.tauChuong.update({
        where: { id: tauChuong.id },
        data: {
          trangThai: decision.trangThai,
          phanHoiTrieuDinh: decision.phanHoi,
          reviewedAt: now,
        },
      }),
      prisma.eventLog.create({
        data: {
          thanhId: tauChuong.thanhId,
          loai: 'CHIEU_CHI',
          tieuDe: `Triều đình hồi đáp: ${tauChuong.tieuDe}`,
          noiDung: decision.phanHoi,
          mucDo: decision.eventLevel,
          visibility: 'CITY_ONLY',
          ngayTheGioi,
        },
      }),
    ]);
  }
  return due.length;
}

async function runAiGovernors(ngayTheGioi) {
  const aiCities = await prisma.thanh.findMany({ where: { aiTuTri: true } });
  let changed = 0;

  for (const thanh of aiCities) {
    const nextTax = chooseAiTax(thanh);
    if (Math.abs(nextTax - Number(thanh.thueSuat)) < 0.001) continue;
    await prisma.$transaction([
      prisma.thanh.update({ where: { id: thanh.id }, data: { thueSuat: nextTax } }),
      prisma.eventLog.create({
        data: {
          thanhId: thanh.id,
          loai: 'AI_CAI_TRI',
          tieuDe: 'Quan lại địa phương điều chỉnh thuế',
          noiDung: `${thanh.ten} tự điều chỉnh thuế lên ${(nextTax * 100).toFixed(0)}% theo phong cách ${thanh.phongCachAI.toLowerCase().replace('_', ' ')}.`,
          mucDo: nextTax > 0.25 ? 'warning' : 'info',
          visibility: 'PUBLIC',
          ngayTheGioi,
        },
      }),
    ]);
    changed += 1;
  }
  return changed;
}

async function createRandomEvent(ngayTheGioi) {
  const count = await prisma.thanh.count();
  if (!count) return 0;

  const skip = Math.floor(Math.random() * count);
  const [thanh] = await prisma.thanh.findMany({ skip, take: 1, orderBy: { id: 'asc' } });
  const event = randomEvents[Math.floor(Math.random() * randomEvents.length)];

  const safeData = { ...event.data };
  if (thanh.khoLuong < 1500 && safeData.khoLuong?.decrement) delete safeData.khoLuong;
  if (thanh.danY < 4 && safeData.danY?.decrement) delete safeData.danY;

  await prisma.$transaction([
    prisma.thanh.update({ where: { id: thanh.id }, data: safeData }),
    prisma.eventLog.create({
      data: {
        thanhId: thanh.id,
        loai: event.type,
        tieuDe: event.title,
        noiDung: event.content,
        mucDo: event.level,
        ngayTheGioi,
      },
    }),
  ]);
  return 1;
}

export async function runWorldTick({ source = 'cron', lockAlreadyHeld = false, releaseLock = true } = {}) {
  const acquired = lockAlreadyHeld || await acquireTickLock();
  if (!acquired) return { skipped: true, reason: 'Một chu kỳ khác đang chạy.' };

  const startedAt = new Date();
  try {
    const world = await prisma.worldState.findUnique({ where: { id: 1 } });
    const nextDay = world.ngayHienTai + 1;

    try {
      await prisma.$executeRaw`
        UPDATE Thanh
        SET
          danY = LEAST(100, GREATEST(0, danY + CASE WHEN thueSuat > 0.25 THEN -2 WHEN thueSuat < 0.10 THEN 1 ELSE 0 END)),
          ngayHienTai = ngayHienTai + 1,
          lastTickAt = ${startedAt}
      `;
    } catch (sqlError) {
      if (!/doesn't exist|1146|Unknown table/i.test(sqlError?.message || '')) throw sqlError;
      await prisma.$executeRaw`
        UPDATE thanh
        SET
          danY = LEAST(100, GREATEST(0, danY + CASE WHEN thueSuat > 0.25 THEN -2 WHEN thueSuat < 0.10 THEN 1 ELSE 0 END)),
          ngayHienTai = ngayHienTai + 1,
          lastTickAt = ${startedAt}
      `;
    }

    const updatedCities = await prisma.thanh.findMany();
    await prisma.dailySnapshot.createMany({
      data: updatedCities.map((thanh) => ({
        thanhId: thanh.id,
        ngayTheGioi: thanh.ngayHienTai,
        danSo: thanh.danSo,
        khoLuong: thanh.khoLuong,
        nganKho: thanh.nganKho,
        danY: thanh.danY,
        thueSuat: thanh.thueSuat,
      })),
      skipDuplicates: true,
    });

    const memorialsProcessed = await processDueMemorials(nextDay);
    const aiChanges = await runAiGovernors(nextDay);
    const eventsCreated = await createRandomEvent(nextDay);
    const economy = await runEconomyCatchUp({ source: `world-tick:${source}` });
    const marchesArrived = await processDueMarches();
    const infrastructure = await processDueInfrastructure();
    const battlesResolved = await processDueBattles();
    const woundedRecovery = await processWoundedRecovery(nextDay);
    const generalPoliticsEvents = await processGeneralPoliticsWorld(nextDay);
    const trade = await processDueTrades();
    const talents = await processTalentWorld();
    const strategicExtraction = await processStrategicSiteExtraction(nextDay);
    const population = await processPopulationWorld(nextDay);
    const civilUnrest = await processCivilUnrestWorld(nextDay);
    const aiOperations = await runAiOperations(nextDay);
    const aiWorld = await runAiWorld(nextDay);
    const expiredStrategicItems = await cleanExpiredStrategicItems(nextDay);
    const market = await runAiMarket(nextDay);
    const strategicContest = await aiContestStrategicSites(nextDay);
    const court = await processCourtWorld(nextDay);
    const declarations = await refreshAiDeclarations(nextDay);
    const regionalGovernance = await synchronizeRegionColors();
    const titlesAwarded = await processAutomaticTitles(nextDay);
    const nextTickAt = new Date(Date.now() + env.TICK_MINUTES * 60_000);

    await prisma.worldState.update({
      where: { id: 1 },
      data: {
        ngayHienTai: nextDay,
        lastTickAt: startedAt,
        nextTickAt,
        isTickRunning: releaseLock ? false : true,
        tickLockAt: releaseLock ? null : startedAt,
      },
    });

    return {
      skipped: false,
      source,
      ngayTheGioi: nextDay,
      citiesUpdated: updatedCities.length,
      memorialsProcessed,
      aiChanges,
      eventsCreated,
      economy,
      marchesArrived,
      infrastructure,
      battlesResolved,
      woundedRecovery,
      generalPoliticsEvents,
      trade,
      market,
      expiredStrategicItems,
      talents,
      population,
      civilUnrest,
      aiWorld,
      aiOperations,
      strategicExtraction,
      strategicContest,
      court,
      declarations,
      regionalGovernance,
      titlesAwarded,
      nextTickAt,
    };
  } catch (error) {
    if (releaseLock) await prisma.worldState.update({ where: { id: 1 }, data: { isTickRunning: false, tickLockAt: null } }).catch(() => {});
    throw error;
  }
}
