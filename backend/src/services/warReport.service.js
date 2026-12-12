import prisma from '../config/prisma.js';
import { REGION_CATALOG } from './regionDiplomacy.service.js';
import { buildWarOverview, presentBattle } from './warReport.rules.js';

const cityBattleSelect = {
  id: true, ten: true, tenThaiThu: true, chau: true, vungKiemSoat: true,
  mauDanhDau: true, phe: { select: { id: true, ten: true, tenChuCong: true, mauChinh: true, bieuTuong: true } },
};

export async function warReport(section = 'all') {
  const needsBattles = section === 'all' || section === 'primary';
  const needsControl = section === 'all' || section === 'control';
  const [battles, ownershipEvents, cities] = await Promise.all([
    needsBattles ? prisma.tranDanh.findMany({
      include: { thanhTanCong: { select: cityBattleSelect }, thanhPhongThu: { select: cityBattleSelect } },
      orderBy: [{ trangThai: 'asc' }, { createdAt: 'desc' }],
      take: 250,
    }) : [],
    needsControl ? prisma.eventLog.findMany({
      where: { loai: 'DOI_CHU_THANH', visibility: 'PUBLIC' },
      include: { thanh: { select: cityBattleSelect } },
      orderBy: { createdAt: 'desc' },
      take: 150,
    }) : [],
    needsControl ? prisma.thanh.findMany({
      select: {
        id: true, ten: true, tenThaiThu: true, chau: true, vungKiemSoat: true, trangThaiAnNinh: true,
        capDoThanh: true, danSo: true, mauDanhDau: true,
        phe: { select: { id: true, ten: true, tenChuCong: true, mauChinh: true, bieuTuong: true } },
      },
      orderBy: [{ chau: 'asc' }, { capDoThanh: 'desc' }, { ten: 'asc' }],
    }) : [],
  ]);

  const latestOwnership = new Map();
  for (const event of ownershipEvents) if (event.thanhId && !latestOwnership.has(event.thanhId)) latestOwnership.set(event.thanhId, event);
  const presented = battles.map(presentBattle);
  const completed = presented.filter((battle) => battle.trangThai === 'DA_KET_THUC');
  const active = presented.filter((battle) => battle.trangThai === 'DANG_DIEN_RA');

  const result = {
    generatedAt: new Date(),
  };
  if (needsBattles) Object.assign(result, { overview: buildWarOverview(battles), active, completed });
  if (needsControl) Object.assign(result, {
    overviewPatch: { occupiedCities: latestOwnership.size, controlledCities: cities.filter((city) => city.pheId || city.phe).length },
    ownershipHistory: ownershipEvents,
    cityControl: cities.map((city) => ({
      ...city,
      regionName: REGION_CATALOG[city.vungKiemSoat || city.chau] || city.vungKiemSoat || city.chau,
      homelandName: REGION_CATALOG[city.chau] || city.chau,
      latestOwnership: latestOwnership.get(city.id) || null,
    })),
  });
  if (section === 'all') result.overview = { ...result.overview, ...result.overviewPatch };
  return result;
}
