import prisma from '../config/prisma.js';
import { regionPair } from './aiWorld.rules.js';
import { capturePower, canShareSite, extractionPlan, siteSeed, SITE_RULES } from './strategicSites.rules.js';
import { synchronizeRegionColors } from './regionGovernance.service.js';
import { fitPointToTerritory } from './mapTerritory.rules.js';

const distance = (a, b) => Math.hypot(Number(a.toaDoX) - Number(b.toaDoX), Number(a.toaDoY) - Number(b.toaDoY));

export async function ensureStrategicSites(db = prisma) {
  const cities = await db.thanh.findMany({ orderBy: { id: 'asc' } });
  let created = 0;
  for (const city of cities) {
    const count = city.loaiDiaDiem === 'DO_THANH' ? 3 : 2;
    for (let index = 0; index < count; index += 1) {
      const data = siteSeed(city, index);
      const fitted = fitPointToTerritory(city.chau, data.toaDoX, data.toaDoY);
      data.toaDoX = fitted.x; data.toaDoY = fitted.y;
      const result = await db.diemChienLuoc.upsert({ where: { slug: data.slug }, update: {}, create: data });
      if (result.createdAt.getTime() === result.updatedAt.getTime()) created += 1;
    }
  }
  return { total: await db.diemChienLuoc.count(), created };
}

export async function listStrategicSites(db = prisma) {
  await ensureStrategicSites(db);
  return db.diemChienLuoc.findMany({
    include: {
      thanhQuanLy: { select: { id: true, ten: true, vungKiemSoat: true, chau: true } },
      thanhKhaiThac: { include: { thanh: { select: { id: true, ten: true, vungKiemSoat: true, chau: true } } }, orderBy: { tyLeChia: 'desc' } },
    },
    orderBy: [{ chau: 'asc' }, { doHiem: 'desc' }, { id: 'asc' }],
  });
}

async function regionsAllied(a, b, db = prisma) {
  if (a === b) return true;
  const pair = [a, b].sort();
  return Boolean(await db.quanHeVung.findFirst({ where: { vungNguon: pair[0], vungDich: pair[1], quanHe: 'DONG_MINH' } }));
}

export async function claimStrategicSite({ siteId, cityId, troops = 0, userId = null, automatic = false }, db = prisma) {
  const [site, city] = await Promise.all([
    db.diemChienLuoc.findUnique({ where: { id: Number(siteId) }, include: { thanhKhaiThac: true } }),
    db.thanh.findUnique({ where: { id: Number(cityId) }, include: { daoQuan: true, tuongLinh: true } }),
  ]);
  if (!site || !city) throw new Error('Không tìm thấy điểm chiến lược hoặc thành xuất quân.');
  const region = city.vungKiemSoat || city.chau;
  const allied = site.vungSoHuu ? await regionsAllied(site.vungSoHuu, region, db) : false;
  if (site.vungSoHuu && canShareSite(site.vungSoHuu, region, allied)) return joinStrategicSite({ site, city, troops }, db);
  const unit = city.daoQuan.find((row) => row.binhChung === 'HO_VE') || city.daoQuan.find((row) => row.binhChung === 'BO_BINH');
  const available = Math.max(0, Number(unit?.soLuong || 0) - Number(unit?.dangThuThanh || 0));
  const committed = Math.max(20, Math.min(available, Number(troops || (automatic ? Math.min(260, Math.floor(available * .22)) : 0))));
  if (!unit || committed > available || committed < 20) throw new Error('Cần ít nhất 20 quân rảnh để cắm cờ và giữ điểm.');
  const commander = city.tuongLinh.filter((row) => row.dangSong).sort((a, b) => b.thongLinh - a.thongLinh)[0];
  const attack = capturePower({ troops: committed, commander: commander?.thongLinh || 30, distance: distance(city, site), defense: site.phongThu, style: city.phongCachAI });
  const defended = Number(site.phongThu || 0) + site.thanhKhaiThac.reduce((sum, row) => sum + Number(row.quanBaoVe || 0), 0);
  if (site.vungSoHuu && attack <= defended) {
    const loss = Math.max(5, Math.floor(committed * .18));
    await db.$transaction([
      db.daoQuan.update({ where: { id: unit.id }, data: { soLuong: { decrement: loss } } }),
      db.diemChienLuoc.update({ where: { id: site.id }, data: { tranhChap: { increment: 1 }, trangThai: 'TRANH_CHAP' } }),
      db.eventLog.create({ data: { thanhId: city.id, loai: 'TRANH_CHAP_DIEM', tieuDe: `${city.ten} thất bại tại ${site.ten}`, noiDung: `Đội cắm cờ bị tuyến phòng vệ đẩy lui, tổn thất ${loss} quân.`, mucDo: 'danger', visibility: 'PUBLIC', ngayTheGioi: city.ngayHienTai, metadata: { siteId: site.id, attack, defended } } }),
    ]);
    return { captured: false, attack, defended, loss };
  }
  const previousRegion = site.vungSoHuu;
  const color = city.mauDanhDau || '#c9a43b';
  await db.$transaction(async (tx) => {
    await tx.daoQuan.update({ where: { id: unit.id }, data: { soLuong: { decrement: committed } } });
    await tx.khaiThacDiem.deleteMany({ where: { diemId: site.id } });
    await tx.diemChienLuoc.update({ where: { id: site.id }, data: { vungSoHuu: region, thanhQuanLyId: city.id, mauCo: color, kyHieuCo: city.ten.slice(0, 1), phongThu: Math.floor(committed * .45), trangThai: 'KHAI_THAC', tranhChap: previousRegion ? { increment: 1 } : 0 } });
    await tx.khaiThacDiem.create({ data: { diemId: site.id, thanhId: city.id, tyLeChia: 100, quanBaoVe: committed, dangKhaiThac: true } });
    await tx.eventLog.create({ data: { thanhId: city.id, loai: 'CAM_CO_DIEM', tieuDe: `${city.ten} cắm cờ tại ${site.ten}`, noiDung: `${committed} quân được bố trí đồn trú. ${previousRegion ? `Điểm bị đoạt từ vùng ${previousRegion}.` : 'Điểm vô chủ bắt đầu được khai thác.'}`, mucDo: 'warning', visibility: 'PUBLIC', ngayTheGioi: city.ngayHienTai, metadata: { siteId: site.id, region, previousRegion, userId, automatic } } });
  });
  await synchronizeRegionColors(db);
  return { captured: true, siteId: site.id, region, troops: committed };
}

async function joinStrategicSite({ site, city, troops }, db = prisma) {
  const unit = city.daoQuan.find((row) => row.binhChung === 'HO_VE') || city.daoQuan.find((row) => row.binhChung === 'BO_BINH');
  const available = Math.max(0, Number(unit?.soLuong || 0) - Number(unit?.dangThuThanh || 0));
  const committed = Math.max(0, Math.min(available, Number(troops || 0)));
  const participants = site.thanhKhaiThac.length + 1;
  const share = Math.max(10, Math.floor(100 / participants));
  await db.$transaction(async (tx) => {
    if (committed) await tx.daoQuan.update({ where: { id: unit.id }, data: { soLuong: { decrement: committed } } });
    await tx.khaiThacDiem.updateMany({ where: { diemId: site.id }, data: { tyLeChia: share } });
    await tx.khaiThacDiem.upsert({ where: { diemId_thanhId: { diemId: site.id, thanhId: city.id } }, update: { dangKhaiThac: true, tyLeChia: share, quanBaoVe: { increment: committed } }, create: { diemId: site.id, thanhId: city.id, tyLeChia: share, quanBaoVe: committed } });
  });
  return { captured: false, shared: true, share, troops: committed };
}

export async function reinforceStrategicSite({ siteId, cityId, troops }, db = prisma) {
  const city = await db.thanh.findUnique({ where: { id: Number(cityId) }, include: { daoQuan: true } });
  const participation = await db.khaiThacDiem.findUnique({ where: { diemId_thanhId: { diemId: Number(siteId), thanhId: Number(cityId) } } });
  if (!city || !participation) throw new Error('Thành chưa được quyền khai thác điểm này.');
  const unit = city.daoQuan.find((row) => row.binhChung === 'HO_VE') || city.daoQuan.find((row) => row.binhChung === 'BO_BINH');
  const amount = Math.max(1, Number(troops));
  const available = Math.max(0, Number(unit?.soLuong || 0) - Number(unit?.dangThuThanh || 0));
  if (!unit || amount > available) throw new Error('Không đủ quân rảnh để tăng viện điểm khai thác.');
  await db.$transaction([
    db.daoQuan.update({ where: { id: unit.id }, data: { soLuong: { decrement: amount } } }),
    db.khaiThacDiem.update({ where: { diemId_thanhId: { diemId: Number(siteId), thanhId: Number(cityId) } }, data: { quanBaoVe: { increment: amount } } }),
    db.diemChienLuoc.update({ where: { id: Number(siteId) }, data: { phongThu: { increment: Math.floor(amount * .35) } } }),
  ]);
  return { siteId: Number(siteId), troops: amount };
}

export async function processStrategicSiteExtraction(ngayTheGioi, db = prisma) {
  await ensureStrategicSites(db);
  const sites = await db.diemChienLuoc.findMany({ where: { trangThai: 'KHAI_THAC', truLuong: { gt: 0 }, vungSoHuu: { not: null } }, include: { thanhKhaiThac: true } });
  let extracted = 0;
  for (const site of sites) {
    const plans = extractionPlan(site, site.thanhKhaiThac);
    const total = plans.reduce((sum, row) => sum + row.amount, 0);
    if (!total) continue;
    await db.$transaction([
      ...plans.map((row) => db.thanhTaiNguyen.upsert({ where: { thanhId_loai: { thanhId: row.thanhId, loai: row.resource } }, update: { soLuong: { increment: row.amount }, tongDaTao: { increment: row.amount } }, create: { thanhId: row.thanhId, loai: row.resource, soLuong: row.amount, tongDaTao: row.amount } })),
      ...plans.map((row) => db.khaiThacDiem.update({ where: { diemId_thanhId: { diemId: site.id, thanhId: row.thanhId } }, data: { tongThuHoach: { increment: row.amount } } })),
      db.diemChienLuoc.update({ where: { id: site.id }, data: { truLuong: { decrement: total }, khaiThacLanCuoi: new Date(), ...(site.truLuong <= total ? { trangThai: 'TAM_DUNG' } : {}) } }),
    ]);
    extracted += total;
  }
  return { sites: sites.length, extracted, ngayTheGioi };
}

export async function aiContestStrategicSites(ngayTheGioi, db = prisma) {
  const [sites, cities, relations] = await Promise.all([
    listStrategicSites(db),
    db.thanh.findMany({ where: { aiTuTri: true }, include: { daoQuan: true, tuongLinh: true } }),
    db.quanHeVung.findMany({ where: { quanHe: 'DONG_MINH' } }),
  ]);
  const allies = new Set(relations.map((row) => regionPair(row.vungNguon, row.vungDich)));
  let actions = 0;
  for (const city of cities) {
    const region = city.vungKiemSoat || city.chau;
    const candidate = sites.filter((site) => site.truLuong > 0 && site.vungSoHuu !== region && !allies.has(regionPair(region, site.vungSoHuu || 'VO_CHU'))).sort((a, b) => {
      const value = (row) => Number(row.sanLuongCoBan) * Number(row.doHiem) / Math.max(2, distance(city, row));
      return value(b) - value(a);
    })[0];
    if (!candidate || Math.random() > ({ THAM_VONG: .32, DOC_DOAN: .3, CHIEN_LUOC: .25, THUONG_GIA: .18 }[city.phongCachAI] || .1)) continue;
    try { await claimStrategicSite({ siteId: candidate.id, cityId: city.id, automatic: true }, db); actions += 1; } catch { /* Không đủ quân hoặc trạng thái vừa đổi. */ }
  }
  return { actions, ngayTheGioi };
}
