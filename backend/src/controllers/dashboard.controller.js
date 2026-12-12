import prisma from '../config/prisma.js';
import { serializeThanh } from '../utils/serializers.js';
import { calculateHourlyEconomy, getSeasonAt } from '../services/resourceEconomy.rules.js';
import { climateAt } from '../services/climate.rules.js';

export async function getDashboard(req, res) {
  const world = await prisma.worldState.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, ngayHienTai: 1 },
  });

  const cityIds = req.user.assignments.map((item) => item.thanhId);
  const isKing = req.user.systemRole === 'KING';
  const thanh = isKing || !cityIds.length
    ? null
    : await prisma.thanh.findUnique({ where: { id: cityIds[0] }, include: { congTrinh: true } });

  let taxEstimate = null;
  if (thanh) {
    const now = new Date();
    const period = getSeasonAt(world.kinhTeBatDauAt || now, now);
    const climate = climateAt(thanh, period, now);
    const currentEconomy = calculateHourlyEconomy(thanh, thanh.congTrinh || [], { ...period, slot: now, climate });
    const baseAtTenPercent = calculateHourlyEconomy({ ...thanh, thueSuat: 0.1 }, thanh.congTrinh || [], { ...period, slot: now, climate });
    const baseAtThirtyPercent = calculateHourlyEconomy({ ...thanh, thueSuat: 0.3 }, thanh.congTrinh || [], { ...period, slot: now, climate });
    taxEstimate = {
      hourlyIncome: currentEconomy.income,
      dailyIncome: currentEconomy.income * 24,
      hourlyAt10: baseAtTenPercent.income,
      hourlyAt30: baseAtThirtyPercent.income,
      silverMintedHourly: currentEconomy.currency?.silverMinted || 0,
    };
  }

  const memorialScope = isKing ? {} : { thanhId: { in: cityIds } };
  const [events, tauChuong, cityCount, populationSum, warningCount, pendingMemorials] = await Promise.all([
    prisma.eventLog.findMany({
      where: isKing
        ? {}
        : { OR: [{ visibility: 'PUBLIC' }, { visibility: 'CITY_ONLY', thanhId: { in: cityIds } }] },
      orderBy: { createdAt: 'desc' },
      take: 15,
      include: { thanh: { select: { id: true, ten: true } } },
    }),
    prisma.tauChuong.findMany({
      where: memorialScope,
      orderBy: { submittedAt: 'desc' },
      take: 8,
      include: { thanh: { select: { id: true, ten: true } } },
    }),
    prisma.thanh.count(),
    prisma.thanh.aggregate({ _sum: { danSo: true } }),
    prisma.thanh.count({ where: { trangThaiAnNinh: { not: 'HOA_BINH' } } }),
    prisma.tauChuong.count({ where: { ...memorialScope, trangThai: 'CHO_XU_LY' } }),
  ]);

  const plainThanh = thanh ? (({ congTrinh, ...rest }) => rest)(thanh) : null;
  res.json({
    world,
    thanh: serializeThanh(plainThanh),
    taxEstimate,
    events,
    tauChuong,
    overview: {
      cityCount,
      population: populationSum._sum.danSo || 0,
      warningCount,
      pendingMemorials,
    },
  });
}
