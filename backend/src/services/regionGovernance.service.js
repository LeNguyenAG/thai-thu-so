import prisma from '../config/prisma.js';

function leadershipScore(city) {
  return Number(city.capDoThanh || 1) * 1_000_000
    + Number(city.danSo || 0) * 10
    + Number(city.doPhonVinh || 0) * 1000
    + Number(city.uyTin || 0) * 500
    + Number(city.phongThu || 0);
}

export function selectRegionLeaders(cities = []) {
  const leaders = new Map();
  for (const city of cities) {
    const region = city.vungKiemSoat || city.chau;
    const current = leaders.get(region);
    if (!current || leadershipScore(city) > leadershipScore(current) || (leadershipScore(city) === leadershipScore(current) && city.id < current.id)) leaders.set(region, city);
  }
  return leaders;
}

export async function synchronizeRegionColors(db = prisma) {
  const cities = await db.thanh.findMany({ orderBy: { id: 'asc' } });
  const leaders = selectRegionLeaders(cities);
  const regions = [];
  for (const [code, leader] of leaders) {
    const color = leader.mauDanhDau || leader.phe?.mauChinh || '#c9a43b';
    await db.thanh.updateMany({ where: { vungKiemSoat: code, mauDanhDau: { not: color } }, data: { mauDanhDau: color } });
    await db.diemChienLuoc.updateMany({ where: { vungSoHuu: code }, data: { mauCo: color, kyHieuCo: String(leader.ten || code).slice(0, 1) } });
    regions.push({ code, leaderCityId: leader.id, leaderName: leader.ten, color, score: leadershipScore(leader) });
  }
  const mapColors = Object.fromEntries(regions.map((row) => [row.code, row.color]));
  if (regions.length) await db.worldState.upsert({ where: { id: 1 }, update: { mauSacChau: mapColors }, create: { id: 1, mauSacChau: mapColors } });
  return regions;
}
