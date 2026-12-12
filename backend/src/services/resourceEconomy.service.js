import prisma from '../config/prisma.js';
import {
  BUILDING_RULES, INITIAL_RESOURCES, RESOURCE_TYPES, calculateHourlyEconomy,
  cityDevelopment, defaultBuildingsForTerrain, getSeasonAt,
} from './resourceEconomy.rules.js';
import { calculateHourlyUpkeep } from './military.rules.js';
import { retryWriteConflict } from '../utils/prismaRetry.js';
import { climateAt } from './climate.rules.js';
import { assessAnnualRoyalTaxes } from './imperialTreasury.service.js';

function floorHour(date = new Date()) {
  const value = new Date(date);
  value.setMinutes(0, 0, 0);
  return value;
}

export async function adjustCityGrain(db, cityId, delta) {
  const amount = Math.round(Number(delta) || 0);
  if (!cityId || !amount) return;
  const id = Number(cityId);
  if (amount > 0) {
    await db.thanh.update({ where: { id }, data: { khoLuong: { increment: amount } } });
    await db.thanhTaiNguyen.upsert({
      where: { thanhId_loai: { thanhId: id, loai: 'LUA_GAO' } },
      update: { soLuong: { increment: amount } },
      create: { thanhId: id, loai: 'LUA_GAO', soLuong: amount },
    });
    return;
  }
  const needed = Math.abs(amount);
  const [city, stock] = await Promise.all([
    db.thanh.findUnique({ where: { id }, select: { khoLuong: true } }),
    db.thanhTaiNguyen.findUnique({ where: { thanhId_loai: { thanhId: id, loai: 'LUA_GAO' } }, select: { soLuong: true } }),
  ]);
  const nextStockGrain = stock
    ? Math.max(0, Number(stock.soLuong || 0) - needed)
    : Math.max(0, Number(city?.khoLuong || 0) - needed);
  await db.thanh.update({ where: { id }, data: { khoLuong: nextStockGrain } });
  await db.thanhTaiNguyen.upsert({
    where: { thanhId_loai: { thanhId: id, loai: 'LUA_GAO' } },
    update: { soLuong: nextStockGrain },
    create: { thanhId: id, loai: 'LUA_GAO', soLuong: nextStockGrain },
  });
}

export async function ensureCityEconomy(city, db = prisma) {
  await retryWriteConflict(async () => {
    const [resources, buildings] = await Promise.all([
      db.thanhTaiNguyen.findMany({ where: { thanhId: city.id }, select: { loai: true } }),
      db.congTrinh.findMany({ where: { thanhId: city.id }, select: { loai: true } }),
    ]);
    const resourceTypes = new Set(resources.map((row) => row.loai));
    const buildingTypes = new Set(buildings.map((row) => row.loai));
    const missingResources = RESOURCE_TYPES.filter((loai) => !resourceTypes.has(loai)).map((loai) => ({ thanhId: city.id, loai, soLuong: INITIAL_RESOURCES[loai] || 0 }));
    const missingBuildings = defaultBuildingsForTerrain(city.loaiDiaHinh).filter((loai) => !buildingTypes.has(loai)).map((loai) => ({ thanhId: city.id, loai, capDo: 1 }));
    if (missingResources.length) await db.thanhTaiNguyen.createMany({ data: missingResources, skipDuplicates: true });
    if (missingBuildings.length) await db.congTrinh.createMany({ data: missingBuildings, skipDuplicates: true });
  });
}

async function ensureAllCitiesEconomy(db = prisma) {
  await retryWriteConflict(async () => {
    const [cities, resources, buildings] = await Promise.all([
      db.thanh.findMany({ select: { id: true, loaiDiaHinh: true } }),
      db.thanhTaiNguyen.findMany({ select: { thanhId: true, loai: true } }),
      db.congTrinh.findMany({ select: { thanhId: true, loai: true } }),
    ]);
    const resSet = new Set(resources.map((r) => `${r.thanhId}:${r.loai}`));
    const bldSet = new Set(buildings.map((b) => `${b.thanhId}:${b.loai}`));
    const missingResources = [];
    const missingBuildings = [];
    for (const city of cities) {
      for (const loai of RESOURCE_TYPES) {
        if (!resSet.has(`${city.id}:${loai}`)) {
          missingResources.push({ thanhId: city.id, loai, soLuong: INITIAL_RESOURCES[loai] || 0 });
        }
      }
      for (const loai of defaultBuildingsForTerrain(city.loaiDiaHinh)) {
        if (!bldSet.has(`${city.id}:${loai}`)) {
          missingBuildings.push({ thanhId: city.id, loai, capDo: 1 });
        }
      }
    }
    if (missingResources.length) await db.thanhTaiNguyen.createMany({ data: missingResources, skipDuplicates: true });
    if (missingBuildings.length) await db.congTrinh.createMany({ data: missingBuildings, skipDuplicates: true });
  });
}

async function loadEconomyStates(db = prisma) {
  const cities = await db.thanh.findMany({ include: { congTrinh: true, daoQuan: true, taiNguyen: true } });
  return cities.map((city) => {
    const inventory = Object.fromEntries(city.taiNguyen.map((row) => [row.loai, Number(row.soLuong || 0)]));
    const producedTotal = Object.fromEntries(city.taiNguyen.map((row) => [row.loai, Number(row.tongDaTao || 0)]));
    return {
      city: { ...city },
      congTrinh: city.congTrinh,
      daoQuan: city.daoQuan.map((row) => ({ ...row })),
      inventory,
      producedTotal,
      dirty: false,
      moralePenalty: 0,
      changedResources: new Set(),
    };
  });
}

async function flushEconomyStates(states, pendingLogs, db = prisma) {
  if (pendingLogs.length) {
    for (let i = 0; i < pendingLogs.length; i += 500) {
      await db.nhatKyTaiNguyen.createMany({ data: pendingLogs.slice(i, i + 500), skipDuplicates: true });
    }
    pendingLogs.length = 0;
  }
  const dirtyStates = states.filter((s) => s.dirty);
  for (let i = 0; i < dirtyStates.length; i += 15) {
    const chunk = dirtyStates.slice(i, i + 15);
    const writes = [];
    for (const st of chunk) {
      const c = st.city;
      for (const loai of st.changedResources) {
        const nextQty = Math.max(0, Math.round(Number(st.inventory[loai] || 0)));
        const nextCreated = Math.max(0, Math.round(Number(st.producedTotal[loai] || 0)));
        writes.push(db.thanhTaiNguyen.upsert({
          where: { thanhId_loai: { thanhId: c.id, loai } },
          update: { soLuong: nextQty, tongDaTao: nextCreated },
          create: { thanhId: c.id, loai, soLuong: nextQty, tongDaTao: nextCreated },
        }));
      }
      writes.push(db.thanh.update({
        where: { id: c.id },
        data: {
          danSo: c.danSo,
          soHo: c.soHo,
          nganKho: c.nganKho,
          vang: c.vang,
          khoLuong: Math.max(0, Math.round(Number(st.inventory.LUA_GAO ?? c.khoLuong ?? 0))),
          thuNhapNam: c.thuNhapNam,
          kinhNghiemThanh: c.kinhNghiemThanh,
          capDoThanh: c.capDoThanh,
          sanLuongGio: c.sanLuongGio,
          doPhonVinh: c.doPhonVinh,
          diemChuyenMon: c.diemChuyenMon,
          capChuyenMon: c.capChuyenMon,
        },
      }));
      if (st.moralePenalty > 0 && st.daoQuan.length) {
        for (const unit of st.daoQuan) {
          writes.push(db.daoQuan.update({ where: { id: unit.id }, data: { siKhi: unit.siKhi } }));
        }
      }
      st.dirty = false;
      st.moralePenalty = 0;
      st.changedResources.clear();
    }
    if (writes.length) await retryWriteConflict(() => db.$transaction(writes));
  }
}

function simulateHourInMemory(states, existingLogKeys, pendingLogs, slot, period, periodTime) {
  let totalProduction = 0;
  let rareDrops = 0;
  const slotMs = slot.getTime();

  for (const st of states) {
    const c = st.city;
    const logKey = `${c.id}:${slotMs}`;
    if (existingLogKeys.has(logKey)) continue;
    existingLogKeys.add(logKey);

    const climate = climateAt(c, period, periodTime);
    const result = calculateHourlyEconomy(c, st.congTrinh, { ...period, slot, climate });
    const currencyConsumes = result.currency?.consumes || {};
    const changedTypes = new Set([...Object.keys(result.output), ...Object.keys(currencyConsumes)]);

    for (const loai of changedTypes) {
      const produced = Number(result.output[loai] || 0);
      const consumed = Number(currencyConsumes[loai] || 0);
      st.inventory[loai] = Math.max(0, Number(st.inventory[loai] || 0) + produced - consumed);
      st.producedTotal[loai] = Number(st.producedTotal[loai] || 0) + produced;
      st.changedResources.add(loai);
    }

    const hourlyProduction = Object.values(result.output).reduce((sum, value) => sum + value, 0);
    const nextXp = c.kinhNghiemThanh + result.xp;
    const silverGain = result.income + result.currency.silverMinted;
    const upkeep = calculateHourlyUpkeep(st.daoQuan);
    const supplied = c.nganKho + silverGain >= upkeep.gold
      && Object.entries(upkeep.resources).every(([type, amount]) => Number(st.inventory[type] || 0) >= amount);

    if (supplied) {
      for (const [loai, amount] of Object.entries(upkeep.resources)) {
        if (amount > 0) {
          st.inventory[loai] = Math.max(0, Number(st.inventory[loai] || 0) - amount);
          st.changedResources.add(loai);
        }
      }
    } else if (st.daoQuan.length) {
      st.moralePenalty += 2;
      for (const unit of st.daoQuan) {
        if (unit.siKhi > 1) unit.siKhi = Math.max(1, unit.siKhi - 2);
      }
    }

    const prosperityLevels = st.congTrinh
      .filter((item) => ['CHO', 'QUAN_AN', 'TUU_QUAN', 'Y_QUAN', 'HOC_PHU', 'CANG_THI'].includes(item.loai))
      .reduce((sum, item) => sum + item.capDo, 0);
    const nextProsperity = Math.max(0, Math.min(100, c.doPhonVinh + (prosperityLevels >= 8 ? 1 : 0) - (c.trangThaiAnNinh === 'CHIEN_TRANH' ? 2 : 0)));
    const specializationXp = Math.max(1, Math.floor(hourlyProduction / 900));
    const nextSpecializationXp = c.diemChuyenMon + specializationXp;
    const nextSpecializationLevel = Math.min(10, 1 + Math.floor(Math.sqrt(nextSpecializationXp) / 16));

    c.danSo += result.populationGrowth;
    c.soHo += Math.floor(result.populationGrowth / 4);
    c.nganKho += silverGain - (supplied ? upkeep.gold : 0);
    c.vang += result.currency.goldSmelted;
    c.khoLuong = Math.max(0, Math.round(Number(st.inventory.LUA_GAO || 0)));
    c.thuNhapNam += silverGain;
    c.kinhNghiemThanh = nextXp;
    c.sanLuongGio = hourlyProduction;
    c.doPhonVinh = nextProsperity;
    c.diemChuyenMon = nextSpecializationXp;
    c.capChuyenMon = nextSpecializationLevel;
    const taiNguyenSnapshot = Object.entries(st.inventory).map(([loai, soLuong]) => ({ loai, soLuong }));
    c.capDoThanh = cityDevelopment(c, st.congTrinh, st.daoQuan, taiNguyenSnapshot).level;
    st.dirty = true;

    pendingLogs.push({
      thanhId: c.id,
      mocGio: slot,
      mua: period.season,
      nam: period.year,
      sanLuong: result.output,
      thuNhap: result.income,
      bacDuc: result.currency.silverMinted,
      vangLuyen: result.currency.goldSmelted,
      nguyenLieuTienTe: Object.keys(currencyConsumes).length ? currencyConsumes : undefined,
      tangDanSo: result.populationGrowth,
      vatPhamHiem: Object.keys(result.rare).length ? result.rare : undefined,
    });

    totalProduction += hourlyProduction;
    rareDrops += Object.values(result.rare).reduce((sum, value) => sum + value, 0);
  }
  return { ...period, cities: states.length, totalProduction, rareDrops };
}

async function processHoursBatch(entries, originalEpoch, initialWorldYear, { updateWorldMeta }) {
  if (!entries.length) return [];
  await ensureAllCitiesEconomy();
  const minSlot = entries[0].slot;
  const maxSlot = entries[entries.length - 1].slot;
  const [initialStates, existingLogs] = await Promise.all([
    loadEconomyStates(),
    prisma.nhatKyTaiNguyen.findMany({
      where: { mocGio: { gte: minSlot, lte: maxSlot } },
      select: { thanhId: true, mocGio: true },
    }),
  ]);
  let states = initialStates;
  const existingLogKeys = new Set(existingLogs.map((row) => `${row.thanhId}:${new Date(row.mocGio).getTime()}`));
  const pendingLogs = [];
  let currentWorldYear = initialWorldYear;
  let lastSeasonKey = null;
  const runs = [];

  for (const entry of entries) {
    const period = getSeasonAt(originalEpoch, entry.periodTime);
    if (period.year > currentWorldYear) {
      await flushEconomyStates(states, pendingLogs);
      await assessAnnualRoyalTaxes(period.year - 1, entry.slot);
      states = await loadEconomyStates();
      currentWorldYear = period.year;
    }
    const result = simulateHourInMemory(states, existingLogKeys, pendingLogs, entry.slot, period, entry.periodTime);
    runs.push(result);
    const seasonKey = `${period.year}:${period.season}`;
    if (seasonKey !== lastSeasonKey) {
      await flushEconomyStates(states, pendingLogs);
      await collectImperialSeasonTax(result, entry.slot);
      const capitalState = states.find((st) => st.city.slug === 'tuong-duong');
      if (capitalState) {
        const freshCapital = await prisma.thanh.findUnique({ where: { id: capitalState.city.id }, select: { nganKho: true } });
        if (freshCapital) capitalState.city.nganKho = freshCapital.nganKho;
      }
      lastSeasonKey = seasonKey;
    }
  }

  await flushEconomyStates(states, pendingLogs);
  const lastEntry = entries[entries.length - 1];
  const lastRun = runs[runs.length - 1];
  await updateWorldMeta(lastEntry, lastRun);
  return runs;
}

async function acquireEconomyLock() {
  await prisma.worldState.upsert({ where: { id: 1 }, update: {}, create: { id: 1, ngayHienTai: 1 } });
  const staleAt = new Date(Date.now() - 10 * 60_000);
  const result = await prisma.worldState.updateMany({
    where: { id: 1, OR: [{ kinhTeDangChay: false }, { kinhTeLockAt: null }, { kinhTeLockAt: { lt: staleAt } }] },
    data: { kinhTeDangChay: true, kinhTeLockAt: new Date() },
  });
  return result.count === 1;
}

async function releaseEconomyLock() {
  await prisma.worldState.update({ where: { id: 1 }, data: { kinhTeDangChay: false, kinhTeLockAt: null } });
}

export function calculateImperialSeasonTax(city) {
  return Math.min(city.nganKho, Math.max(300, Math.floor(city.danSo * .02 + city.doPhonVinh * 15 + city.sanLuongGio * .08)));
}

export async function collectImperialSeasonTax(period, collectedAt = new Date()) {
  const world = await prisma.worldState.findUnique({ where: { id: 1 } });
  if (!world || (world.namThueHoangGia === period.year && world.muaThueHoangGia === period.season)) return { collected: false, amount: 0 };
  const capital = await prisma.thanh.findUnique({ where: { slug: 'tuong-duong' } });
  if (!capital) {
    await prisma.worldState.update({ where: { id: 1 }, data: { namThueHoangGia: period.year, muaThueHoangGia: period.season } });
    return { collected: false, amount: 0 };
  }
  const seasonalTax = calculateImperialSeasonTax(capital);
  await prisma.$transaction([
    prisma.thanh.update({ where: { id: capital.id }, data: { nganKho: { decrement: seasonalTax } } }),
    prisma.worldState.update({ where: { id: 1 }, data: { quocKho: { increment: seasonalTax }, namThueHoangGia: period.year, muaThueHoangGia: period.season } }),
    prisma.eventLog.create({ data: { thanhId: capital.id, loai: 'THUE_MUA_HOANG_DO', tieuDe: `Tương Dương nộp thuế mùa ${period.season}`, noiDung: `${seasonalTax.toLocaleString('vi-VN')} lượng bạc đã nhập quốc khố theo lệ một mùa một lần.`, mucDo: 'success', visibility: 'PUBLIC', ngayTheGioi: capital.ngayHienTai, metadata: { year: period.year, season: period.season, collectedAt } } }),
  ]);
  return { collected: true, amount: seasonalTax, city: capital.ten };
}

export async function runEconomyCatchUp({ source = 'system' } = {}) {
  if (!await acquireEconomyLock()) return { skipped: true, reason: 'Kinh tế đang được quyết toán.' };
  try {
    const world = await prisma.worldState.findUnique({ where: { id: 1 } });
    const currentHour = floorHour();
    const recordedHour = world.kinhTeLastAt ? floorHour(world.kinhTeLastAt) : new Date(currentHour.getTime() - 3_600_000);
    const totalDueHours = Math.max(0, Math.floor((currentHour.getTime() - recordedHour.getTime()) / 3_600_000));
    const dueHours = Math.min(168, totalDueHours);
    const lastHour = totalDueHours > 168 ? new Date(currentHour.getTime() - 168 * 3_600_000) : recordedHour;
    const entries = Array.from({ length: dueHours }, (_, idx) => {
      const slot = new Date(lastHour.getTime() + (idx + 1) * 3_600_000);
      return { slot, periodTime: slot };
    });
    const runs = await processHoursBatch(entries, new Date(world.kinhTeBatDauAt), world.namKinhTe, {
      updateWorldMeta: (lastEntry, lastRun) => prisma.worldState.update({
        where: { id: 1 },
        data: { kinhTeLastAt: lastEntry.slot, namKinhTe: lastRun.year, muaKinhTe: lastRun.season },
      }),
    });
    await releaseEconomyLock();
    return { skipped: false, source, hoursProcessed: runs.length, latest: runs.at(-1) || null };
  } catch (error) {
    await releaseEconomyLock().catch(() => {});
    throw error;
  }
}

export async function runEconomyFastForward(hours, { source = 'admin' } = {}) {
  if (!await acquireEconomyLock()) return { skipped: true, reason: 'Kinh tế đang được quyết toán.' };
  try {
    const world = await prisma.worldState.findUnique({ where: { id: 1 } });
    const originalEpoch = new Date(world.kinhTeBatDauAt);
    const baseTime = new Date();
    const currentHour = floorHour(baseTime);
    const entries = Array.from({ length: hours }, (_, idx) => {
      const index = idx + 1;
      return {
        index,
        slot: new Date(baseTime.getTime() + index),
        periodTime: new Date(baseTime.getTime() + index * 3_600_000),
      };
    });
    const runs = await processHoursBatch(entries, originalEpoch, world.namKinhTe, {
      updateWorldMeta: (lastEntry, lastRun) => prisma.worldState.update({
        where: { id: 1 },
        data: {
          kinhTeLastAt: currentHour,
          kinhTeBatDauAt: new Date(originalEpoch.getTime() - lastEntry.index * 3_600_000),
          namKinhTe: lastRun.year,
          muaKinhTe: lastRun.season,
        },
      }),
    });
    await releaseEconomyLock();
    return { skipped: false, source, hoursProcessed: runs.length, latest: runs.at(-1) || null };
  } catch (error) {
    await releaseEconomyLock().catch(() => {});
    throw error;
  }
}

export function nextSeasonAt(epoch, now = new Date()) {
  const elapsedSeasons = Math.max(0, Math.floor((now.getTime() - epoch.getTime()) / (6 * 3_600_000)));
  return new Date(epoch.getTime() + (elapsedSeasons + 1) * 6 * 3_600_000);
}

export { BUILDING_RULES };
