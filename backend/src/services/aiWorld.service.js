import prisma from '../config/prisma.js';
import { createAidConvoy } from './trade.service.js';
import { createBattleFromCities, ensureCityMilitary } from './military.service.js';
import { campaignLogistics, ensureStrategicRoadNetwork, findStrategicRoute } from './strategicRoute.service.js';
import { MILITARY_EQUIPMENT, UNIT_LOADOUTS } from './equipment.rules.js';
import { DEFENSE_SUPPLY_RULES, manpowerSummary, recruitmentCost, unitTierRequirements, UNIT_RULES } from './military.rules.js';
import { alliancePairs, canAttackTarget, expeditionUnits, planArmyLifecycle, regionPair, targetScore, warChance } from './aiWorld.rules.js';
import { armyRowKey, armyStackWhere } from './armyStack.rules.js';
import { commanderCapacity, corpsArmyObject, corpsReadiness, DEFAULT_AUTONOMY_RULES } from './corps.rules.js';
import { politicalRisk } from './militaryPersonnel.rules.js';
import { ensureGeneralRelations, manageGeneral } from './militaryPersonnel.service.js';

const primaryRecruitTypes = ['BO_BINH', 'THUONG_BINH', 'CUNG_THU'];
const MAX_ACTIVE_AI_WARS = 18;
const MAX_NEW_AI_WARS_PER_TICK = 5;
const WAR_COOLDOWN_DAYS = 1;
const sumArmy = (units = {}) => Object.values(units).reduce((sum, amount) => sum + Number(amount || 0), 0);
const distance = (a, b) => Math.hypot(Number(a.toaDoX) - Number(b.toaDoX), Number(a.toaDoY) - Number(b.toaDoY));
const inventory = (city) => Object.fromEntries((city.taiNguyen || []).map((row) => [row.loai, Number(row.soLuong || 0)]));
const generalScore = (general) => Number(general.thongLinh || 0) * .55 + Number(general.muuLuoc || 0) * .28 + Number(general.trungThanh || 0) * .22 - Math.max(0, Number(general.thamVong || 0) - Number(general.trungThanh || 0)) * .18;

async function organizeAiCorps(ngayTheGioi) {
  const cities = await prisma.thanh.findMany({ where: { aiTuTri: true }, include: { daoQuan: true, tuongLinh: true, nhanTai: true, quanDoan: { where: { trangThai: { not: 'GIAI_TAN' } }, include: { bienChe: true } } } });
  let created = 0;
  for (const city of cities) {
    if (city.quanDoan.length || !city.tuongLinh.length) continue;
    const commander = city.tuongLinh.filter((row) => row.dangSong).sort((a, b) => generalScore(b) - generalScore(a))[0];
    if (!commander) continue;
    const deputy = city.tuongLinh.filter((row) => row.dangSong && row.id !== commander.id).sort((a, b) => generalScore(b) - generalScore(a))[0];
    const adviser = city.nhanTai.filter((row) => row.dangSong).sort((a, b) => b.nangLuc - a.nangLuc)[0];
    let remaining = Math.min(commanderCapacity(commander, deputy, adviser, 35), 4200);
    const composition = [];
    for (const row of [...city.daoQuan].sort((a, b) => b.capDo - a.capDo || b.tinhNhue - a.tinhNhue)) {
      const mobile = Math.max(0, row.soLuong - row.dangThuThanh);
      const amount = Math.min(remaining, Math.floor(mobile * .45 / 10) * 10);
      if (amount < 10) continue;
      composition.push({ daoQuanId: row.id, soLuong: amount, viTri: row.binhChung === 'CONG_THANH' ? 'HAU_QUAN' : ['KY_BINH', 'KY_XA'].includes(row.binhChung) ? 'HUU_QUAN' : composition.length ? 'TRUNG_QUAN' : 'TIEN_QUAN', uuTien: Math.min(100, 50 + row.capDo * 4) });
      remaining -= amount;
      if (remaining < 10 || composition.length >= 8) break;
    }
    if (composition.reduce((sum, row) => sum + row.soLuong, 0) < 260) continue;
    const sequence = city.id.toString(36).toUpperCase();
    try {
      await prisma.$transaction(async (tx) => {
        const corps = await tx.quanDoan.create({ data: { thanhId: city.id, ten: `${city.ten} Trấn quân`, maHieu: `AI-${sequence}-${ngayTheGioi}`, chuTuongId: commander.id, phoTuongId: deputy?.id, quanSuId: adviser?.id, quyTacTuXu: { ...DEFAULT_AUTONOMY_RULES, duocDanhMucTieuCoHoi: city.phongCachAI !== 'CAN_TRONG' } } });
        await tx.bienCheQuanDoan.createMany({ data: composition.map((row) => ({ ...row, quanDoanId: corps.id })) });
        await tx.eventLog.create({ data: { thanhId: city.id, loai: 'AI_LAP_QUAN_DOAN', tieuDe: `${city.ten} lập quân đoàn thường trực`, noiDung: `${commander.ten} nhận chức chủ tướng; ${composition.reduce((sum, row) => sum + row.soLuong, 0).toLocaleString('vi-VN')} quân được biên chế theo từng binh chủng và cấp huấn luyện.`, mucDo: 'info', visibility: 'PUBLIC', ngayTheGioi } });
      });
      created += 1;
    } catch { /* Một chu kỳ khác có thể vừa lập quân đoàn; thử lại ở năm sau. */ }
  }
  return created;
}

async function occupationState() {
  const logs = await prisma.eventLog.findMany({ where: { loai: 'DOI_CHU_THANH' }, select: { thanhId: true, metadata: true, thanh: { select: { chau: true, vungKiemSoat: true } } }, orderBy: { createdAt: 'desc' }, take: 300 });
  const occupied = new Map();
  for (const log of logs) {
    if (!log.thanhId || occupied.has(log.thanhId)) continue;
    const homelandRegion = log.metadata?.homelandRegion || log.thanh?.chau;
    const currentRegion = log.thanh?.vungKiemSoat || log.metadata?.conquerorRegion || log.thanh?.chau;
    if (homelandRegion && currentRegion && homelandRegion !== currentRegion) occupied.set(log.thanhId, homelandRegion);
  }
  return occupied;
}

export async function processArmyLifecycle(ngayTheGioi) {
  const cities = await prisma.thanh.findMany({ where: { aiTuTri: true }, include: { daoQuan: true, congTrinh: true, danCu: true } });
  let recruited = 0; let retired = 0; let citiesChanged = 0;
  for (const city of cities) {
    if (!city.daoQuan.length) continue;
    const barracksLevel = city.congTrinh.find((row) => row.loai === 'DOANH_TRAI')?.capDo || 0;
    const plan = planArmyLifecycle(city, city.daoQuan, barracksLevel);
    const eligible = barracksLevel ? city.daoQuan.filter((row) => row.capDo === 1 && primaryRecruitTypes.includes(row.binhChung) && city.congTrinh.some((building) => building.loai === UNIT_RULES[row.binhChung].building && building.capDo > 0)) : [];
    let remaining = eligible.length ? plan.recruits : 0;
    const writes = [];
    for (const [index, row] of city.daoQuan.entries()) {
      const deaths = Number(plan.deaths[armyRowKey(row)] || 0);
      const slots = eligible.findIndex((item) => item.id === row.id);
      const newTroops = slots >= 0 ? Math.floor(remaining / Math.max(1, eligible.length - slots)) : 0;
      if (slots >= 0) remaining -= newTroops;
      const nextAmount = Math.max(0, row.soLuong - deaths + newTroops);
      if (nextAmount === row.soLuong) continue;
      const dilution = newTroops ? Math.min(2, Math.ceil(newTroops / Math.max(1, row.soLuong) * 10)) : 0;
      writes.push(prisma.daoQuan.update({ where: { id: row.id }, data: { soLuong: nextAmount, dangThuThanh: Math.min(nextAmount, row.dangThuThanh), tinhNhue: Math.max(15, row.tinhNhue - dilution), siKhi: Math.max(45, Math.min(100, row.siKhi + (newTroops ? 1 : 0))) } }));
      recruited += newTroops; retired += deaths;
    }
    const actualRecruits = Math.max(0, plan.recruits - remaining);
    if (!writes.length) continue;
    if (actualRecruits) writes.push(prisma.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: actualRecruits * (3 + plan.enlistmentPayPerSoldier) }, khoLuong: { decrement: actualRecruits * 4 } } }));
    if (actualRecruits) writes.push(prisma.danCuThanh.update({ where: { thanhId: city.id }, data: { dinhDaTuyenNam: { increment: actualRecruits } } }));
    if (actualRecruits) writes.push(prisma.nhatKyDanCu.create({ data: { thanhId: city.id, loai: 'AI_TUYEN_DINH', noiDung: `AI tuyển ${actualRecruits.toLocaleString('vi-VN')} đinh tráng, trả ${plan.enlistmentPayPerSoldier.toLocaleString('vi-VN')} bạc/người từ ngân khố.`, bienDong: { dinhTrang: -actualRecruits, nganKho: -actualRecruits * (3 + plan.enlistmentPayPerSoldier), tienNhapNgu: actualRecruits * plan.enlistmentPayPerSoldier }, ngayTheGioi } }));
    if (actualRecruits + plan.totalDeaths >= 5) writes.push(prisma.eventLog.create({ data: { thanhId: city.id, loai: 'VONG_DOI_QUAN_NGU', tieuDe: 'Quân ngũ thay phiên và bổ sung tân binh', noiDung: `${plan.totalDeaths.toLocaleString('vi-VN')} quân già yếu, bệnh mất hoặc giải ngũ; ${actualRecruits.toLocaleString('vi-VN')} tân binh hoàn tất huấn luyện và nhập ngũ, đã lĩnh ${plan.enlistmentPayPerSoldier.toLocaleString('vi-VN')} bạc/người.`, mucDo: 'info', visibility: 'CITY_ONLY', ngayTheGioi } }));
    await prisma.$transaction(writes);
    citiesChanged += 1;
  }
  return { citiesChanged, recruited, retired };
}

async function runAiPostBattleRecovery(ngayTheGioi) {
  const cities = await prisma.thanh.findMany({ where: { aiTuTri: true }, include: { daoQuan: true, congTrinh: true, taiNguyen: true, vatTuThuThanh: true } });
  let citiesRecovered = 0; let troopsReassigned = 0; let wallsRepaired = 0; let trapsCrafted = 0; let unitsModernized = 0;
  for (const city of cities) {
    const total = city.daoQuan.reduce((sum, row) => sum + Number(row.soLuong || 0), 0);
    if (!total) continue;
    const currentGarrison = city.daoQuan.reduce((sum, row) => sum + Number(row.dangThuThanh || 0), 0);
    const threatened = city.trangThaiAnNinh !== 'HOA_BINH' || Number(city.doBenTuongThanh || 100) < 80;
    const desiredRatio = threatened ? .68 : .48;
    const desiredGarrison = Math.min(total, Math.max(Math.min(total, 180), Math.floor(total * desiredRatio)));
    const writes = [];
    let changed = false;
    if (currentGarrison < desiredGarrison * .92) {
      let assigned = 0;
      const ordered = [...city.daoQuan].sort((a, b) => ['NO_BINH', 'CUNG_THU', 'THUONG_BINH', 'BO_BINH', 'HO_VE'].indexOf(a.binhChung) - ['NO_BINH', 'CUNG_THU', 'THUONG_BINH', 'BO_BINH', 'HO_VE'].indexOf(b.binhChung));
      for (const [index, row] of ordered.entries()) {
        const target = index === ordered.length - 1 ? Math.min(row.soLuong, desiredGarrison - assigned) : Math.min(row.soLuong, Math.floor(desiredGarrison * row.soLuong / total));
        assigned += Math.max(0, target);
        if (target !== row.dangThuThanh) writes.push(prisma.daoQuan.update({ where: { id: row.id }, data: { dangThuThanh: Math.max(0, target) } }));
      }
      troopsReassigned += Math.max(0, assigned - currentGarrison); changed = writes.length > 0;
    }
    const resources = inventory(city);
    const wallTarget = Math.min(180, 100 + Number(city.capTuongThanh || 1) * 5);
    const missingWall = Math.max(0, wallTarget - Number(city.doBenTuongThanh || 0));
    const repairPoints = Math.min(missingWall, Math.floor(Number(resources.GO || 0) / 4), Math.floor(Number(resources.DA || 0) / 7), Math.floor(Number(resources.SAT || 0)));
    if (repairPoints >= 3) {
      writes.push(
        prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: 'GO' } }, data: { soLuong: { decrement: repairPoints * 4 } } }),
        prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: 'DA' } }, data: { soLuong: { decrement: repairPoints * 7 } } }),
        prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: 'SAT' } }, data: { soLuong: { decrement: repairPoints } } }),
        prisma.thanh.update({ where: { id: city.id }, data: { doBenTuongThanh: { increment: repairPoints }, phongThu: Math.min(200, Number(city.phongThu || 0) + Math.max(1, Math.floor(repairPoints / 8))) } }),
      );
      resources.GO -= repairPoints * 4; resources.DA -= repairPoints * 7; resources.SAT -= repairPoints; wallsRepaired += repairPoints; changed = true;
    }
    const hasArmory = city.congTrinh.some((row) => row.loai === 'KHO_VU_KHI' && row.capDo > 0);
    if (hasArmory && threatened) {
      const defenseType = Object.keys(DEFENSE_SUPPLY_RULES).find((type) => Number(city.vatTuThuThanh.find((row) => row.loai === type)?.soLuong || 0) < 3 && Object.entries(DEFENSE_SUPPLY_RULES[type].cost).every(([resource, amount]) => Number(resources[resource] || 0) >= amount));
      if (defenseType) {
        for (const [resource, amount] of Object.entries(DEFENSE_SUPPLY_RULES[defenseType].cost)) { writes.push(prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: resource } }, data: { soLuong: { decrement: amount } } })); resources[resource] -= amount; }
        writes.push(prisma.vatTuThuThanh.upsert({ where: { thanhId_loai: { thanhId: city.id, loai: defenseType } }, update: { soLuong: { increment: 1 } }, create: { thanhId: city.id, loai: defenseType, soLuong: 1 } }));
        trapsCrafted += 1; changed = true;
      }
    }
    const manpower = manpowerSummary(city, city.daoQuan, city.congTrinh);
    if (threatened && manpower.available >= 20 && currentGarrison < desiredGarrison) {
      const recruitType = ['THUONG_BINH', 'CUNG_THU', 'BO_BINH'].find((type) => city.congTrinh.some((row) => row.loai === UNIT_RULES[type].building && row.capDo >= 1));
      const amount = Math.min(120, manpower.available, Math.max(20, desiredGarrison - currentGarrison));
      const cost = recruitType ? recruitmentCost(recruitType, amount, 1) : null;
      if (cost && city.nganKho >= cost.gold && Object.entries(cost.resources).every(([type, value]) => Number(resources[type] || 0) >= value)) {
        for (const [resource, value] of Object.entries(cost.resources)) writes.push(prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: resource } }, data: { soLuong: { decrement: value } } }));
        writes.push(prisma.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: cost.gold } } }), prisma.daoQuan.upsert({ where: { thanhId_binhChung_capDo: { thanhId: city.id, binhChung: recruitType, capDo: 1 } }, update: { soLuong: { increment: amount }, dangThuThanh: { increment: amount }, siKhi: 70 }, create: { thanhId: city.id, binhChung: recruitType, capDo: 1, soLuong: amount, dangThuThanh: amount, siKhi: 70 } }));
        troopsReassigned += amount; changed = true;
      }
    }
    // CANH_BAO là giai đoạn tái tổ chức sau trận, không được khóa huấn luyện cấp cao vĩnh viễn.
    // Chỉ hoãn hiện đại hóa khi đang chiến tranh thật sự hoặc tường chưa phục hồi an toàn.
    const canModernize = city.trangThaiAnNinh !== 'CHIEN_TRANH' && Number(city.doBenTuongThanh || 100) >= 80;
    const modernization = [...city.daoQuan].filter((row) => row.soLuong - row.dangThuThanh >= 40 && row.capDo < 10).sort((a, b) => a.capDo - b.capDo).find((row) => {
      const requirement = unitTierRequirements(row.binhChung, row.capDo + 1);
      return city.capDoThanh >= requirement.cityLevel && city.congTrinh.some((building) => building.loai === requirement.building && building.capDo >= requirement.buildingLevel);
    });
    if (canModernize && modernization) {
      const promoteAmount = Math.min(60, Math.max(0, modernization.soLuong - modernization.dangThuThanh)); const nextTier = modernization.capDo + 1; const cost = recruitmentCost(modernization.binhChung, promoteAmount, nextTier);
      const allCosts = { ...cost.resources, ...cost.rare };
      if (city.nganKho >= cost.gold * 1.5 && Object.entries(allCosts).every(([type, value]) => Number(resources[type] || 0) >= value * 1.2)) {
        for (const [resource, value] of Object.entries(allCosts)) if (value) writes.push(prisma.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: resource } }, data: { soLuong: { decrement: value } } }));
        writes.push(prisma.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: cost.gold } } }), prisma.daoQuan.update({ where: { id: modernization.id }, data: { soLuong: { decrement: promoteAmount } } }), prisma.daoQuan.upsert({ where: { thanhId_binhChung_capDo: { thanhId: city.id, binhChung: modernization.binhChung, capDo: nextTier } }, update: { soLuong: { increment: promoteAmount }, trangBi: Math.min(100, modernization.trangBi + 5), tinhNhue: Math.min(100, modernization.tinhNhue + 4) }, create: { thanhId: city.id, binhChung: modernization.binhChung, capDo: nextTier, soLuong: promoteAmount, trangBi: Math.min(100, modernization.trangBi + 5), tinhNhue: Math.min(100, modernization.tinhNhue + 4), siKhi: modernization.siKhi } }));
        unitsModernized += 1; changed = true;
      }
    }
    if (!changed) continue;
    writes.push(prisma.eventLog.create({ data: { thanhId: city.id, loai: 'AI_TAI_LAP_PHONG_THU', tieuDe: `${city.ten} tái lập thế thủ`, noiDung: `AI kiểm quân sau biến động: mục tiêu ${desiredGarrison.toLocaleString('vi-VN')} quân thủ; tường được sửa theo vật liệu sẵn có, kho bẫy và quân cấp cao được bổ sung khi đủ điều kiện.`, mucDo: threatened ? 'warning' : 'info', visibility: 'PUBLIC', ngayTheGioi, metadata: { desiredGarrison, previousGarrison: currentGarrison, repairPoints, threatened } } }));
    await prisma.$transaction(writes); citiesRecovered += 1;
  }
  return { citiesRecovered, troopsReassigned, wallsRepaired, trapsCrafted, unitsModernized };
}

async function runAiDefenseAid(ngayTheGioi, alliances, occupied) {
  const battles = await prisma.tranDanh.findMany({ where: { trangThai: 'DANG_DIEN_RA' }, include: { thanhTanCong: true, thanhPhongThu: true }, orderBy: { congKichAt: 'asc' }, take: 12 });
  if (!battles.length) return 0;
  const [cities, activeConvoys] = await Promise.all([
    prisma.thanh.findMany({ where: { aiTuTri: true }, include: { daoQuan: true, phe: true } }),
    prisma.thuongVu.findMany({ where: { trangThai: 'DANG_VAN_CHUYEN' }, select: { thanhGuiId: true, thanhNhanId: true, ketQua: true } }),
  ]);
  let sent = 0;
  for (const battle of battles) {
    const defender = battle.thanhPhongThu;
    if (!defender || activeConvoys.some((row) => row.thanhNhanId === defender.id && row.ketQua?.aid)) continue;
    const candidates = cities.filter((city) => city.id !== defender.id && city.id !== battle.thanhTanCongId && !occupied.has(defender.id) && (
      (city.vungKiemSoat || city.chau) === (defender.vungKiemSoat || defender.chau)
      || alliances.has(regionPair(city.vungKiemSoat || city.chau, defender.vungKiemSoat || defender.chau))
    )).sort((a, b) => distance(a, defender) - distance(b, defender));
    const helper = candidates.find((city) => sumArmy(expeditionUnits(city.daoQuan, 'CAN_TRONG')) >= 120 && city.nganKho > 1200 && Math.random() < 0.48);
    if (!helper) continue;
    const planned = expeditionUnits(helper.daoQuan, 'CAN_TRONG');
    const armies = Object.fromEntries(Object.entries(planned).map(([type, amount]) => [type, Math.min(350, Math.max(0, Math.floor(amount * 0.55 / 10) * 10))]).filter(([, amount]) => amount >= 10));
    if (sumArmy(armies) < 80) continue;
    try {
      await createAidConvoy({ originId: helper.id, targetId: defender.id, armies, automatic: true, note: `AI ${helper.ten} đưa quân bảo vệ đồng minh ${defender.ten} trong trận ${battle.ten}.` });
      await prisma.eventLog.create({ data: { thanhId: helper.id, loai: 'AI_VIEN_TRO', tieuDe: `${helper.ten} xuất quân cứu ${defender.ten}`, noiDung: `${sumArmy(armies).toLocaleString('vi-VN')} quân đang đi theo tuyến gần nhất. Khi tới nơi, quân sẽ nhập biên chế chính quy của ${defender.ten}.`, mucDo: 'warning', visibility: 'PUBLIC', ngayTheGioi, metadata: { battleId: battle.id, targetCityId: defender.id } } });
      sent += 1;
    } catch { /* Thành có thể vừa tiêu tài nguyên ở một tác vụ AI khác; bỏ qua chu kỳ này. */ }
  }
  return sent;
}

async function runAiWar(ngayTheGioi, alliances, occupied) {
  await ensureStrategicRoadNetwork();
  const activeCount = await prisma.tranDanh.count({ where: { trangThai: 'DANG_DIEN_RA' } });
  if (activeCount >= MAX_ACTIVE_AI_WARS) return 0;
  const [cities, relations, histories, recentOrders] = await Promise.all([
    prisma.thanh.findMany({ include: { daoQuan: true, tuongLinh: true, congTrinh: true, phe: true, quanDoan: { include: { chuTuong: true, phoTuong: true, quanSu: true, bienChe: { include: { daoQuan: true } } } } } }),
    prisma.quanHeVung.findMany(),
    prisma.tranDanh.findMany({ where: { trangThai: 'DA_KET_THUC' }, select: { thanhTanCongId: true, thanhPhongThuId: true, ketQua: true }, orderBy: { ketThucAt: 'desc' }, take: 160 }),
    prisma.eventLog.findMany({ where: { loai: 'AI_KHAI_CHIEN', ngayTheGioi: { gte: Math.max(1, ngayTheGioi - WAR_COOLDOWN_DAYS) } }, select: { thanhId: true } }),
  ]);
  const relationByPair = new Map(relations.map((row) => [regionPair(row.vungNguon, row.vungDich), row.quanHe]));
  const onCooldown = new Set(recentOrders.map((row) => row.thanhId));
  const activeCities = new Set((await prisma.tranDanh.findMany({ where: { trangThai: 'DANG_DIEN_RA' }, select: { thanhTanCongId: true, thanhPhongThuId: true } })).flatMap((row) => [row.thanhTanCongId, row.thanhPhongThuId]).filter(Boolean));
  const attackers = cities.filter((city) => city.aiTuTri && (city.vungKiemSoat || city.chau) && !onCooldown.has(city.id) && !activeCities.has(city.id)).sort(() => Math.random() - 0.5);
  const warBudget = Math.min(MAX_NEW_AI_WARS_PER_TICK, MAX_ACTIVE_AI_WARS - activeCount);
  let warsStarted = 0;
  for (const attacker of attackers) {
    if (warsStarted >= warBudget) break;
    if (activeCities.has(attacker.id)) continue;
    const attackerCorps = attacker.quanDoan.find((row) => ['DONG_QUAN', 'DA_DEN'].includes(row.trangThai) && corpsReadiness(row).ready) || null;
    const army = attackerCorps ? corpsArmyObject(attackerCorps) : expeditionUnits(attacker.daoQuan, attacker.phongCachAI);
    if (sumArmy(army) < 220 || attacker.khoLuong < 800 || !attacker.tuongLinh.some((row) => row.dangSong)) continue;
    const choices = cities.filter((target) => !activeCities.has(target.id) && canAttackTarget(attacker, target, { alliances, occupied }));
    if (!choices.length) continue;
    const scored = choices.map((target) => {
      const pair = regionPair(attacker.vungKiemSoat || attacker.chau, target.vungKiemSoat || target.chau);
      const grudge = histories.filter((row) => (row.thanhTanCongId === attacker.id && row.thanhPhongThuId === target.id && row.ketQua === 'PHONG_THU') || (row.thanhPhongThuId === attacker.id && row.thanhTanCongId === target.id && row.ketQua === 'TAN_CONG')).length;
      const recapture = occupied.get(target.id) === (attacker.vungKiemSoat || attacker.chau);
      return { target, grudge, recapture, score: targetScore(attacker, target, { hostile: relationByPair.get(pair) === 'THU_DICH', grudge, recapture }) };
    }).sort((a, b) => b.score - a.score);
    let intention = null; let routePlan = null;
    // Duyệt toàn bộ danh sách đã chấm điểm: mục tiêu giàu ở sâu trong nội địa có thể
    // không tới được, trong khi thành biên giới phía sau vẫn có quan đạo hợp pháp.
    for (const candidate of scored) {
      const passagePolicy = ['CAN_TRONG', 'NHAN_DUC'].includes(attacker.phongCachAI) ? 'AN_TOAN' : 'THOA_THUAN';
      const candidateRoute = await findStrategicRoute(attacker.id, candidate.target.id, attacker.phongCachAI === 'CAN_TRONG' ? 'AN_TOAN' : 'NHANH_NHAT', { passagePolicy, troopCount: sumArmy(army) });
      if (candidateRoute?.reachable && Number(candidateRoute.passageFees?.silver || 0) <= Math.max(0, attacker.nganKho - 1200)) { intention = candidate; routePlan = candidateRoute; break; }
    }
    if (!intention) continue;
    const targetPair = regionPair(attacker.vungKiemSoat || attacker.chau, intention.target.vungKiemSoat || intention.target.chau);
    if (Math.random() > warChance(attacker, { hostile: relationByPair.get(targetPair) === 'THU_DICH', hasGrudge: intention.grudge > 0, hasOccupiedHomeland: intention.recapture })) continue;
    const selected = Object.fromEntries(Object.entries(army).filter(([, amount]) => amount > 0));
    const supporter = cities.filter((city) => city.aiTuTri && city.id !== attacker.id && city.id !== intention.target.id && !activeCities.has(city.id) && (
      (city.vungKiemSoat || city.chau) === (attacker.vungKiemSoat || attacker.chau)
      || alliances.has(regionPair(city.vungKiemSoat || city.chau, attacker.vungKiemSoat || attacker.chau))
    ) && !alliances.has(regionPair(city.vungKiemSoat || city.chau, intention.target.vungKiemSoat || intention.target.chau))).sort((a, b) => distance(a, attacker) - distance(b, attacker)).find(() => Math.random() < 0.34);
    const supportPlan = supporter ? expeditionUnits(supporter.daoQuan, 'CAN_TRONG') : {};
    const supportUnits = Object.fromEntries(Object.entries(supportPlan).map(([type, amount]) => [type, Math.min(220, Math.floor(Number(amount) * .35 / 10) * 10)]).filter(([, amount]) => amount >= 10));
    const combined = { ...selected };
    for (const [type, amount] of Object.entries(supportUnits)) combined[type] = (combined[type] || 0) + amount;
    const total = sumArmy(combined);
    const logistics = campaignLogistics(combined, Math.max(24, routePlan.distance / 18 + 24));
    // Cấp đúng lượng hậu cần đã tính theo số ngày. Công thức cũ dùng total*2.2 nên
    // luôn thiếu so với yêu cầu tối thiểu của hành trình >24 giờ và mọi cuộc chiến bị hủy.
    const food = Math.min(attacker.khoLuong, Math.max(600, logistics.recommended.LUA_GAO));
    if (food < logistics.recommended.LUA_GAO) continue;
    const commander = attackerCorps?.chuTuong || attacker.tuongLinh.filter((row) => row.dangSong).sort((a, b) => generalScore(b) - generalScore(a))[0];
    const reason = intention.recapture ? `Tái chiếm cố thổ ${intention.target.ten}, rửa nhục mất thành.` : intention.grudge ? `Báo thù ${intention.target.ten} sau ${intention.grudge} lần binh biến cũ.` : `Mở rộng ảnh hưởng qua vùng biên gần ${intention.target.ten}.`;
    try {
      await Promise.all([ensureCityMilitary(attacker), ensureCityMilitary(intention.target)]);
      const battle = await prisma.$transaction(async (tx) => {
        for (const [stackKey, amount] of Object.entries(selected)) await tx.daoQuan.update({ where: armyStackWhere(attacker.id, stackKey), data: { soLuong: { decrement: amount } } });
        if (supporter) for (const [stackKey, amount] of Object.entries(supportUnits)) await tx.daoQuan.update({ where: armyStackWhere(supporter.id, stackKey), data: { soLuong: { decrement: amount } } });
        await tx.thanh.update({ where: { id: attacker.id }, data: { khoLuong: { decrement: food }, trangThaiAnNinh: 'CHIEN_TRANH' } });
        if (routePlan.passageFees?.silver) {
          await tx.thanh.update({ where: { id: attacker.id }, data: { nganKho: { decrement: routePlan.passageFees.silver } } });
          for (const entry of routePlan.passageFees.entries || []) if (entry.silver && entry.cityId !== attacker.id) await tx.thanh.update({ where: { id: entry.cityId }, data: { nganKho: { increment: entry.silver } } });
        }
        await tx.thanh.update({ where: { id: intention.target.id }, data: { trangThaiAnNinh: 'CHIEN_TRANH' } });
        if (attackerCorps) await tx.quanDoan.update({ where: { id: attackerCorps.id }, data: { trangThai: 'TAP_KET', tapKetBatDauAt: new Date(), lenhCho: { targetId: intention.target.id, mission: 'CONG_THANH', urgency: 'BINH_THUONG' } } });
        return createBattleFromCities({ attackerCity: attacker, defenderCity: intention.target, reason, weather: 'QUANG_DANG', attackerFormation: intention.recapture ? 'XUNG_PHONG' : attacker.phongCachAI === 'CAN_TRONG' ? 'CAN_THAN' : 'VAY_HAM', defenderFormation: 'CO_THU', attackerUnits: combined, attackerFood: food, attackerCommanderId: commander.id, attackerCorps, reserveExpedition: true, skipEnsure: true, routePlan, logistics }, tx);
      });
      await prisma.eventLog.create({ data: { thanhId: attacker.id, loai: 'AI_KHAI_CHIEN', tieuDe: `${attacker.ten} tự chủ động tiến công ${intention.target.ten}`, noiDung: `${reason} AI chọn lộ trình ${routePlan.cities.map((row) => row.ten).join(' → ')}, dài ${routePlan.distance}; đã xuất ${total.toLocaleString('vi-VN')} quân${supporter ? `, trong đó ${sumArmy(supportUnits).toLocaleString('vi-VN')} quân do ${supporter.ten} hợp binh` : ''}.`, mucDo: 'danger', visibility: 'PUBLIC', ngayTheGioi, metadata: { battleId: battle.id, targetCityId: intention.target.id, route: routePlan.cityIds, roadIds: routePlan.segments.map((row) => row.id), supporterCityId: supporter?.id || null, recapture: intention.recapture, grudge: intention.grudge } } });
      activeCities.add(attacker.id);
      activeCities.add(intention.target.id);
      if (supporter) activeCities.add(supporter.id);
      warsStarted += 1;
    } catch { /* Trạng thái có thể đổi trong cùng tick; không ép tạo chiến tranh lỗi. */ }
  }
  return warsStarted;
}

async function runAiLogistics(ngayTheGioi) {
  const cities = await prisma.thanh.findMany({ where: { aiTuTri: true }, include: { daoQuan: true, taiNguyen: true, congTrinh: true, khoQuanKhi: true, traiQuanDuong: { where: { trangThai: 'HOAT_DONG' }, include: { tuyenDuong: { include: { thanhA: true, thanhB: true } } } }, tuongLinh: true } });
  let produced = 0; let camps = 0; let depots = 0; let convoys = 0;
  for (const city of cities) {
    const inventory = Object.fromEntries(city.khoQuanKhi.map((row) => [row.ma, row.soLuong]));
    const neededCode = city.daoQuan.flatMap((army) => (UNIT_LOADOUTS[army.binhChung] || []).map((code) => ({ code, missing: Math.max(0, Math.min(400, army.soLuong) - Number(inventory[code] || 0)) }))).filter((row) => row.missing > 20).sort((a, b) => b.missing - a.missing)[0];
    if (neededCode) {
      const rule = MILITARY_EQUIPMENT[neededCode.code]; const workshop = city.congTrinh.some((row) => row.loai === rule.building && row.capDo > 0); const stock = Object.fromEntries(city.taiNguyen.map((row) => [row.loai, row.soLuong]));
      const batch = Math.min(50, neededCode.missing); const costs = Object.fromEntries(Object.entries(rule.cost).map(([type, amount]) => [type, Math.ceil(amount * batch)]));
      if (workshop && Object.entries(costs).every(([type, amount]) => Number(stock[type] || 0) >= amount * 1.4)) {
        await prisma.$transaction(async (tx) => { for (const [loai, amount] of Object.entries(costs)) await tx.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai } }, data: { soLuong: { decrement: amount } } }); await tx.khoQuanKhi.upsert({ where: { thanhId_ma: { thanhId: city.id, ma: neededCode.code } }, update: { soLuong: { increment: batch } }, create: { thanhId: city.id, ma: neededCode.code, ten: rule.name, nhom: rule.group, soLuong: batch } }); }); produced += batch;
      }
    }
    const depot = city.traiQuanDuong.find((row) => row.loai === 'KHO_TIEN_TUYEN');
    if (depot && city.khoLuong > 7000 && Number(depot.quanNhu?.LUA_GAO || 0) < Number(depot.metadata?.capacity || 8000) * .35 && Math.random() < .28) {
      const army = city.daoQuan.find((row) => row.binhChung === 'BO_BINH' && row.soLuong - row.dangThuThanh >= 70); const road = depot.tuyenDuong;
      if (army && road && [road.thanhAId, road.thanhBId].includes(city.id)) {
        const amount = Math.min(2600, city.khoLuong - 4500, Math.max(0, Number(depot.metadata?.capacity || 8000) - Object.values(depot.quanNhu || {}).reduce((sum, value) => sum + Number(value || 0), 0)));
        if (amount >= 500) { const units = { [armyRowKey(army)]: 50 }; const target = road.thanhAId === city.id ? road.thanhB : road.thanhA; const distanceValue = Math.max(8, Number(road.khoangCach || 20) * .55); const speed = Math.max(7, 13 + Number(road.tocDoBonus || 0) * 12 - Number(road.mucNguyHiem || 20) / 35); const now = new Date();
          await prisma.$transaction([prisma.daoQuan.update({ where: { id: army.id }, data: { soLuong: { decrement: 50 } } }), prisma.thanh.update({ where: { id: city.id }, data: { khoLuong: { decrement: amount } } }), prisma.hanhQuan.create({ data: { thanhXuatPhatId: city.id, thanhDichId: target.id, nhiemVu: 'VIEN_TRO', trangThai: 'DANG_DI', quanSo: units, luongThao: amount, khoangCach: distanceValue, tocDo: speed, tuyenDuong: `${city.ten} → ${depot.ten}`, ghiChu: 'AI tiếp tế kho tiền tuyến theo mức dự trữ', chienLuocTuyen: 'AN_TOAN', loTrinh: { cityIds: [city.id, target.id], segments: [{ id: road.id, ten: road.ten, danger: road.mucNguyHiem }] }, quanNhu: { loaded: { LUA_GAO: amount } }, tinhTrang: { siKhi: 75, sucKhoe: 95, tiLeBenh: 0, supplyConvoy: { depotId: depot.id }, cargoRemaining: {}, nguyCoCuopLuong: road.mucNguyHiem, automatic: true }, khoiHanhAt: now, denNoiAt: new Date(now.getTime() + distanceValue / speed * 3_600_000) } })]); convoys += 1; }
      }
    }
    if (city.doPhonVinh >= 68 && city.traiQuanDuong.length < 1 && city.khoLuong > 5000 && Math.random() < .12) {
      const road = await prisma.tuyenDuong.findFirst({ where: { trangThai: 'MO', OR: [{ thanhAId: city.id }, { thanhBId: city.id }] }, orderBy: { mucNguyHiem: 'desc' } });
      const army = city.daoQuan.find((row) => row.binhChung === 'BO_BINH' && row.soLuong - row.dangThuThanh >= 140);
      if (road && army) { const units = { [armyRowKey(army)]: 120 }; const buildDepot = city.khoLuong > 9000 && Math.random() < .6; const supply = buildDepot ? { LUA_GAO: Math.min(3000, city.khoLuong - 5000), MUOI: 0, GIA_SUC: 0, DUOC_LIEU: 0, DUNG_CU: 0, LEU_BAT: 0 } : campaignLogistics(units, 7 * 24, 1).recommended; await prisma.$transaction([prisma.daoQuan.update({ where: { id: army.id }, data: { soLuong: { decrement: 120 } } }), prisma.thanh.update({ where: { id: city.id }, data: { khoLuong: { decrement: Math.min(city.khoLuong, supply.LUA_GAO) } } }), prisma.traiQuanDuong.create({ data: { tuyenDuongId: road.id, thanhChuQuanId: city.id, tuongLinhId: city.tuongLinh[0]?.id, ten: buildDepot ? `AI kho tiền tuyến ${city.ten}` : `AI phục binh bảo vệ ${city.ten}`, loai: buildDepot ? 'KHO_TIEN_TUYEN' : 'MAI_PHUC', quanSo: units, quanNhu: supply, ketThucAt: new Date(Date.now() + (buildDepot ? 30 : 7) * 86_400_000), metadata: buildDepot ? { automatic: true, ngayTheGioi, capacity: 8000, currentStock: supply.LUA_GAO, security: 45, purpose: 'AI tích lương trước chiến dịch' } : { automatic: true, ngayTheGioi } } })]); if (buildDepot) depots += 1; else camps += 1; }
    }
  }
  return { produced, camps, depots, convoys };
}

async function runAiGeneralPolitics() {
  const cities = await prisma.thanh.findMany({ where: { aiTuTri: true }, include: { tuongLinh: { where: { dangSong: true } } } });
  let rewarded = 0; let restrained = 0;
  for (const city of cities) {
    const relations = await ensureGeneralRelations(city.id);
    const target = city.tuongLinh.map((general) => ({ general, risk: politicalRisk(general, relations.filter((row) => row.tuongAId === general.id || row.tuongBId === general.id)) })).sort((a, b) => b.risk.score - a.risk.score)[0];
    if (!target) continue;
    try {
      if (target.general.trungThanh < 48 && city.nganKho >= 1800 && Math.random() < .55) { await manageGeneral({ cityId: city.id, generalId: target.general.id, action: 'BAN_BAC', actor: 'AI triều đình' }); rewarded += 1; }
      else if (target.risk.score >= 72 && target.general.thamVong > target.general.trungThanh + 25 && Math.random() < .45) { await manageGeneral({ cityId: city.id, generalId: target.general.id, action: 'THU_BINH_QUYEN', actor: 'AI triều đình' }); restrained += 1; }
      else if (target.general.trungThanh < 65 && city.nganKho >= 700 && Math.random() < .25) { await manageGeneral({ cityId: city.id, generalId: target.general.id, action: 'KHEN_THUONG', actor: 'AI triều đình' }); rewarded += 1; }
    } catch { /* Kho hoặc hồ sơ tướng có thể đổi trong cùng tick. */ }
  }
  return { rewarded, restrained };
}

export async function runAiWorld(ngayTheGioi) {
  const [relations, occupied, aiCities, armyGroups, generalGroups] = await Promise.all([
    prisma.quanHeVung.findMany(),
    occupationState(),
    prisma.thanh.findMany({ where: { aiTuTri: true } }),
    prisma.daoQuan.groupBy({ by: ['thanhId', 'binhChung'] }),
    prisma.tuongLinh.groupBy({ by: ['thanhId'], _count: { _all: true } }),
  ]);
  const armyTypesByCity = new Map();
  for (const row of armyGroups) {
    if (!armyTypesByCity.has(row.thanhId)) armyTypesByCity.set(row.thanhId, new Set());
    armyTypesByCity.get(row.thanhId).add(row.binhChung);
  }
  const generalCountByCity = new Map(generalGroups.map((row) => [row.thanhId, row._count._all]));
  const totalUnitTypes = Object.keys(UNIT_RULES).length;
  for (const city of aiCities) {
    if ((armyTypesByCity.get(city.id)?.size || 0) < totalUnitTypes || (generalCountByCity.get(city.id) || 0) === 0) {
      await ensureCityMilitary(city);
    }
  }
  const alliances = alliancePairs(relations);
  const armyAlliances = alliancePairs(relations.filter((row) => row.choMuonQuan));
  const armyLifecycle = await processArmyLifecycle(ngayTheGioi);
  const logistics = await runAiLogistics(ngayTheGioi);
  const recovery = await runAiPostBattleRecovery(ngayTheGioi);
  const generalPolitics = await runAiGeneralPolitics();
  const corpsCreated = await organizeAiCorps(ngayTheGioi);
  const warsStarted = await runAiWar(ngayTheGioi, alliances, occupied);
  const aidConvoys = await runAiDefenseAid(ngayTheGioi, armyAlliances, occupied);
  return { armyLifecycle, logistics, recovery, generalPolitics, corpsCreated, aidConvoys, warsStarted };
}
