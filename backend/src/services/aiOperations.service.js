import prisma from '../config/prisma.js';
import { aiPriorities, AI_PERSONALITIES } from './aiPlanner.rules.js';
import { BUILDING_RULES, MAX_BUILDING_LEVEL, checkBuildingUpgrade, upgradeCost } from './resourceEconomy.rules.js';
import { createAidConvoy } from './trade.service.js';
import { regionPair } from './aiWorld.rules.js';
import { planRegionalSpecializations } from './citySpecialization.rules.js';
import { currencyExchangeQuote } from './currencyEconomy.rules.js';

const armyPower = (city) => (city.daoQuan || []).reduce((sum, row) => sum + Number(row.soLuong) * (1 + Number(row.capDo) * .1 + Number(row.tinhNhue) * .006), 0);
const inventory = (city) => Object.fromEntries((city.taiNguyen || []).map((row) => [row.loai, Number(row.soLuong)]));
const distance = (a, b) => Math.hypot(Number(a.toaDoX) - Number(b.toaDoX), Number(a.toaDoY) - Number(b.toaDoY));
const supplyTargets = { LUA_GAO: 4200, GO: 2200, DA: 1800, SAT: 850, CA: 900, VAI: 380, MUOI: 300, DUOC_LIEU: 260, GIA_SUC: 280, DO_GOM: 320 };

function preferredBuildings(style) {
  return {
    CAN_TRONG: ['TUONG_THANH', 'DE_DIEU', 'THAP_CANH', 'KHO_CUU_TE', 'KHO_LON', 'NONG_TRAI'], NHAN_DUC: ['NHA_DAN', 'NHA_HO_SINH', 'Y_VIEN', 'TRUONG_LANG', 'Y_QUAN', 'THUY_LOI', 'NONG_TRAI'],
    THAM_VONG: ['DOANH_TRAI', 'KHO_VU_KHI', 'XUONG_CONG_THANH', 'XUONG_REN'], THUC_DUNG: ['CHO', 'KHO_LON', 'DICH_TRAM', 'NONG_TRAI'],
    CHIEN_LUOC: ['THIEN_VAN_DAI', 'THAP_CANH', 'HOC_PHU', 'DOANH_TRAI', 'DICH_TRAM'], THUONG_GIA: ['CHO', 'CANG_THI', 'DICH_TRAM', 'KHO_LON'],
    HOC_GIA: ['TRUONG_LANG', 'HOC_PHU', 'QUOC_TU_GIAM', 'THIEN_VAN_DAI', 'Y_VIEN'], DOC_DOAN: ['DOANH_TRAI', 'LAU_DAI', 'KHO_VU_KHI', 'CONG_DUONG', 'PHU_THAI_THU'],
  }[style] || ['NONG_TRAI', 'KHO_LON'];
}

async function developCity(city, ngayTheGioi, db = prisma) {
  const resources = inventory(city);
  const preferred = city.chuyenMon === 'KHAI_KHOANG'
    ? ['MO_BAC', 'XUONG_DUC_BAC', 'MO_VANG', 'LO_LUYEN_VANG', ...preferredBuildings(city.phongCachAI)]
    : preferredBuildings(city.phongCachAI);
  const current = new Map(city.congTrinh.map((row) => [row.loai, row]));
  const candidates = Object.keys(BUILDING_RULES).map((loai) => current.get(loai) || { id: null, loai, capDo: 0, tongDauTu: 0 }).filter((row) => row.capDo < MAX_BUILDING_LEVEL).sort((a, b) => {
    const rank = (type) => preferred.includes(type) ? preferred.indexOf(type) : 999;
    return rank(a.loai) - rank(b.loai) || a.capDo - b.capDo;
  });
  for (const building of candidates) {
    if (!checkBuildingUpgrade(city, city.congTrinh, building.loai, building.capDo).eligible) continue;
    const cost = upgradeCost(building.loai, building.capDo);
    const profile = AI_PERSONALITIES[city.phongCachAI] || AI_PERSONALITIES.CAN_TRONG;
    const reserve = Math.max(1800, city.nganKho * profile.reserve);
    if (city.nganKho - cost.silver < reserve || Object.entries(cost.resources).some(([type, amount]) => (resources[type] || 0) < amount)) continue;
    await db.$transaction([
      db.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: cost.silver } } }),
      ...Object.entries(cost.resources).map(([loai, amount]) => db.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai } }, data: { soLuong: { decrement: amount } } })),
      building.id
        ? db.congTrinh.update({ where: { id: building.id }, data: { capDo: { increment: 1 }, tongDauTu: { increment: cost.silver } } })
        : db.congTrinh.create({ data: { thanhId: city.id, loai: building.loai, capDo: 1, tongDauTu: cost.silver } }),
      db.eventLog.create({ data: { thanhId: city.id, loai: 'AI_PHAT_TRIEN', tieuDe: `${city.ten} tự nâng ${BUILDING_RULES[building.loai]?.name || building.loai}`, noiDung: `AI ${city.phongCachAI.toLowerCase()} so sánh dự trữ, thiếu hụt và lợi ích biên trước khi đầu tư ${cost.silver.toLocaleString('vi-VN')} bạc.`, mucDo: 'info', visibility: 'CITY_ONLY', ngayTheGioi, metadata: { building: building.loai, nextLevel: building.capDo + 1, cost } } }),
    ]);
    return 1;
  }
  return 0;
}

async function aidShortage(city, allCities, alliances, ngayTheGioi, db = prisma) {
  if (city.khoLuong < city.danSo * 2 || city.nganKho < 5000) return 0;
  const region = city.vungKiemSoat || city.chau;
  const target = allCities.filter((row) => row.id !== city.id && ((row.vungKiemSoat || row.chau) === region || alliances.has(regionPair(region, row.vungKiemSoat || row.chau))) && row.khoLuong < row.danSo * .7).sort((a, b) => distance(city, a) - distance(city, b))[0];
  if (!target) return 0;
  const amount = Math.min(5000, Math.floor((city.khoLuong - city.danSo * 1.5) / 100) * 100);
  if (amount < 500) return 0;
  try { await createAidConvoy({ originId: city.id, targetId: target.id, resources: { LUA_GAO: amount }, automatic: true, note: `AI cứu đói khoa học: giữ mức dự trữ an toàn rồi viện trợ ${target.ten}.` }); return 1; } catch { return 0; }
}

async function balanceCurrency(city, ngayTheGioi, db = prisma) {
  if (Number(city.vang || 0) < 80 && Number(city.nganKho || 0) > 18000) {
    const amount = Math.min(40, Math.floor((Number(city.nganKho) - 14000) / 126));
    if (amount < 5) return 0;
    const quote = currencyExchangeQuote('BUY_GOLD', amount);
    await db.$transaction([
      db.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: quote.silver }, vang: { increment: quote.gold } } }),
      db.eventLog.create({ data: { thanhId: city.id, loai: 'AI_DOI_KIM_NGAN', tieuDe: `${city.ten} bổ sung dự trữ vàng`, noiDung: `AI mua ${quote.gold} vàng bằng ${quote.silver.toLocaleString('vi-VN')} bạc nhưng vẫn giữ ít nhất 14.000 bạc vận hành.`, mucDo: 'info', visibility: 'CITY_ONLY', ngayTheGioi, metadata: quote } }),
    ]);
    return 1;
  }
  if (Number(city.nganKho || 0) < 4500 && Number(city.vang || 0) > 120) {
    const quote = currencyExchangeQuote('SELL_GOLD', Math.min(30, Number(city.vang) - 100));
    await db.thanh.update({ where: { id: city.id }, data: { nganKho: { increment: quote.silver }, vang: { decrement: quote.gold } } });
    return 1;
  }
  return 0;
}

async function expandCity(city, ngayTheGioi, db = prisma) {
  const level = Number(city.capDoThanh || 1); if (level >= 30) return 0;
  const buildingLevels = city.congTrinh.reduce((sum, row) => sum + Number(row.capDo || 0), 0);
  if (buildingLevels < level * 5) return 0;
  const recent = await db.eventLog.findFirst({ where: { thanhId: city.id, loai: 'AI_MO_RONG_THANH', ngayTheGioi: { gte: Math.max(1, ngayTheGioi - 8) } } });
  if (recent) return 0;
  const cost = { gold: 4000 * level, GO: 450 * level, DA: 650 * level, SAT: 90 * level };
  const resources = inventory(city);
  if (city.nganKho < cost.gold * 1.3 || ['GO', 'DA', 'SAT'].some((type) => Number(resources[type] || 0) < cost[type] * 1.1)) return 0;
  try {
    await db.$transaction([
      db.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: cost.gold }, capDoThanh: { increment: 1 }, capTuongThanh: { increment: 1 }, doBenTuongThanh: Math.min(180, 105 + level * 5), phongThu: Math.min(200, Number(city.phongThu || 0) + 10), kinhNghiemThanh: { increment: 600 * level } } }),
      ...['GO', 'DA', 'SAT'].map((type) => db.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: type } }, data: { soLuong: { decrement: cost[type] } } })),
      db.eventLog.create({ data: { thanhId: city.id, loai: 'AI_MO_RONG_THANH', tieuDe: `${city.ten} tự mở rộng thành trì`, noiDung: `AI mở rộng sau khi tổng cấp công trình đạt ${buildingLevels}, vẫn giữ 30% bạc và 10% vật liệu dự phòng; thành và tường cùng tăng một cấp.`, mucDo: 'success', visibility: 'PUBLIC', ngayTheGioi, metadata: { previousLevel: level, nextLevel: level + 1, cost } } }),
    ]);
    return 1;
  } catch { return 0; }
}

async function gatherIntelligence(city, targets, ngayTheGioi, db = prisma) {
  if (!['CHIEN_LUOC', 'THAM_VONG', 'DOC_DOAN', 'CAN_TRONG'].includes(city.phongCachAI) || Math.random() > .24) return 0;
  const target = targets.filter((row) => row.id !== city.id && (row.vungKiemSoat || row.chau) !== (city.vungKiemSoat || city.chau)).sort((a, b) => distance(city, a) - distance(city, b))[0];
  if (!target) return 0;
  const accuracy = Math.min(92, 48 + Math.round((city.tuongLinh?.[0]?.muuLuoc || 40) * .45));
  await db.baoCaoDoTham.create({ data: { thanhXuatPhatId: city.id, thanhMucTieuId: target.id, doChinhXac: accuracy, noiDung: { estimatedArmy: Math.round(armyPower(target) * accuracy / 100), treasuryBand: target.nganKho > 60000 ? 'DỒI_DÀO' : target.nganKho > 25000 ? 'TRUNG_BÌNH' : 'THIẾU', purpose: 'AI_TARGET_ASSESSMENT' }, phatHien: Math.random() > accuracy / 115, hetHanAt: new Date(Date.now() + 6 * 3_600_000), sanSangAt: new Date() } });
  await db.eventLog.create({ data: { thanhId: city.id, loai: 'AI_TINH_BAO', tieuDe: `Mật thám dò xét ${target.ten}`, noiDung: `AI lập báo cáo độ tin cậy ${accuracy}% để cập nhật đánh giá mục tiêu, không dùng trực tiếp số liệu tuyệt đối.`, mucDo: 'info', visibility: 'CITY_ONLY', ngayTheGioi, metadata: { targetCityId: target.id, accuracy } } });
  return 1;
}

async function coordinateRegionalEconomies(cities, ngayTheGioi, db = prisma) {
  const recent = await db.eventLog.findMany({ where: { loai: 'AI_QUY_HOACH_VUNG', ngayTheGioi: { gte: Math.max(1, ngayTheGioi - 12) } }, select: { thanhId: true } });
  const cooldown = new Set(recent.map((row) => row.thanhId));
  const groups = new Map();
  for (const city of cities.filter((row) => row.aiTuTri)) {
    const region = city.vungKiemSoat || city.chau;
    if (!groups.has(region)) groups.set(region, []);
    groups.get(region).push(city);
  }
  let specialized = 0; let convoys = 0;
  for (const [region, members] of groups) {
    const rolePlan = planRegionalSpecializations(members);
    const change = rolePlan.find((row) => row.current !== row.target && !cooldown.has(row.cityId));
    if (change) {
      const city = members.find((row) => row.id === change.cityId);
      await db.$transaction([
        db.thanh.update({ where: { id: city.id }, data: { chuyenMon: change.target, capChuyenMon: 1, diemChuyenMon: 0 } }),
        db.eventLog.create({ data: { thanhId: city.id, loai: 'AI_QUY_HOACH_VUNG', tieuDe: `${region} phân lại vai trò cho ${city.ten}`, noiDung: `${city.ten} chuyển từ ${change.current.replaceAll('_', ' ').toLowerCase()} sang ${change.target.replaceAll('_', ' ').toLowerCase()}; các thành còn lại giữ vai trò bổ trợ để vùng không cùng sản xuất một thứ.`, mucDo: 'info', visibility: 'PUBLIC', ngayTheGioi, metadata: { region, plan: rolePlan } } }),
      ]);
      specialized += 1;
    }
    const active = await db.thuongVu.count({ where: { trangThai: 'DANG_VAN_CHUYEN', thanhGuiId: { in: members.map((row) => row.id) }, thanhNhanId: { in: members.map((row) => row.id) } } });
    if (active) continue;
    const stocks = members.map((city) => ({ city, inventory: inventory(city) }));
    let shipment = null;
    for (const [type, baseTarget] of Object.entries(supplyTargets)) {
      const needy = [...stocks].map((row) => ({ ...row, target: type === 'LUA_GAO' ? Math.max(baseTarget, Math.floor(row.city.danSo * .35)) : baseTarget })).filter((row) => Number(row.inventory[type] || 0) < row.target * .45).sort((a, b) => Number(a.inventory[type] || 0) / a.target - Number(b.inventory[type] || 0) / b.target)[0];
      if (!needy) continue;
      const donor = [...stocks].filter((row) => row.city.id !== needy.city.id && Number(row.inventory[type] || 0) > (type === 'LUA_GAO' ? Math.max(baseTarget, Math.floor(row.city.danSo * .35)) : baseTarget) * 1.5).sort((a, b) => Number(b.inventory[type] || 0) - Number(a.inventory[type] || 0))[0];
      if (!donor) continue;
      const donorReserve = type === 'LUA_GAO' ? Math.max(baseTarget, Math.floor(donor.city.danSo * .35)) : baseTarget;
      const amount = Math.max(100, Math.min(type === 'LUA_GAO' ? 2400 : 900, Math.floor((Number(donor.inventory[type]) - donorReserve) / 100) * 100, Math.ceil(needy.target - Number(needy.inventory[type] || 0))));
      if (amount >= 100) { shipment = { donor: donor.city, needy: needy.city, type, amount }; break; }
    }
    if (shipment) {
      try {
        await createAidConvoy({ originId: shipment.donor.id, targetId: shipment.needy.id, resources: { [shipment.type]: shipment.amount }, automatic: true, note: `Điều phối nội vùng ${region}: thành dư cấp cho thành thiếu, vẫn giữ kho dự phòng riêng.` });
        await db.eventLog.create({ data: { thanhId: shipment.donor.id, loai: 'AI_DIEU_PHOI_VUNG', tieuDe: `${shipment.donor.ten} tiếp tế ${shipment.needy.ten}`, noiDung: `${shipment.amount.toLocaleString('vi-VN')} ${shipment.type.replaceAll('_', ' ').toLowerCase()} được điều đi sau khi AI so mức tồn kho của toàn vùng; thành gửi vẫn giữ dự trữ an toàn.`, mucDo: 'success', visibility: 'PUBLIC', ngayTheGioi, metadata: { region, targetCityId: shipment.needy.id, resource: shipment.type, amount: shipment.amount } } });
        convoys += 1;
      } catch { /* Một tác vụ trước có thể vừa dùng kho; thử lại vào chu kỳ sau. */ }
    }
  }
  return { specialized, convoys, regions: groups.size };
}

async function evolveDiplomacy(cities, relations, ngayTheGioi, db = prisma) {
  const leaders = new Map();
  for (const city of cities) { const region = city.vungKiemSoat || city.chau; const current = leaders.get(region); if (!current || city.capDoThanh > current.capDoThanh || city.danSo > current.danSo) leaders.set(region, city); }
  const regions = [...leaders.keys()];
  if (regions.length < 2 || Math.random() > .2) return 0;
  const source = leaders.get(regions[Math.floor(Math.random() * regions.length)]);
  if (!source?.aiTuTri) return 0;
  const recent = await db.eventLog.findFirst({ where: { loai: 'AI_NGOAI_GIAO', thanhId: source.id, ngayTheGioi: { gte: Math.max(1, ngayTheGioi - 18) } } });
  if (recent) return 0;
  const candidates = regions.filter((row) => row !== (source.vungKiemSoat || source.chau)).map((region) => leaders.get(region)).sort((a, b) => distance(source, a) - distance(source, b));
  const target = candidates[0]; if (!target) return 0;
  const sourceRegion = source.vungKiemSoat || source.chau; const targetRegion = target.vungKiemSoat || target.chau;
  const pair = regionPair(sourceRegion, targetRegion).split('::');
  const current = relations.find((row) => regionPair(row.vungNguon, row.vungDich) === pair.join('::'));
  const profile = AI_PERSONALITIES[source.phongCachAI] || AI_PERSONALITIES.CAN_TRONG;
  const sourceCities = cities.filter((row) => (row.vungKiemSoat || row.chau) === sourceRegion);
  const targetCities = cities.filter((row) => (row.vungKiemSoat || row.chau) === targetRegion);
  const sourcePower = sourceCities.reduce((sum, row) => sum + armyPower(row), 0); const targetPower = targetCities.reduce((sum, row) => sum + armyPower(row), 0);
  const sourceWealth = sourceCities.reduce((sum, row) => sum + Number(row.nganKho || 0), 0); const targetWealth = targetCities.reduce((sum, row) => sum + Number(row.nganKho || 0), 0);
  const sharedEnemy = relations.some((row) => row.quanHe === 'THU_DICH' && row.vungNguon === sourceRegion && relations.some((other) => other.quanHe === 'THU_DICH' && other.vungNguon === targetRegion && row.vungDich === other.vungDich));
  const strengthRatio = sourcePower / Math.max(1, targetPower);
  let relation = 'TRUNG_LAP'; let reason = 'cân bằng quyền lực và giữ đường lui ngoại giao';
  if (current?.quanHe === 'THU_DICH' && !sharedEnemy && Math.random() < .72) { relation = 'THU_DICH'; reason = 'mối thù hiện tại chưa có điều kiện hòa giải'; }
  else if (sharedEnemy || profile.diplomacy > 1.08 && strengthRatio > .4 && strengthRatio < 2.5 && (sourceWealth + targetWealth) > 50000) { relation = 'DONG_MINH'; reason = sharedEnemy ? 'hai vùng có kẻ thù chung nên lập minh ước phòng thủ' : 'sức mạnh cân bằng và giao thương hai bên cùng có lợi'; }
  else if (profile.military > 1.18 && strengthRatio > 1.25) { relation = 'THU_DICH'; reason = 'AI nhận thấy ưu thế quân lực đủ lớn để gây sức ép'; }
  if (current?.quanHe === relation) return 0;
  const payload = { quanHe: relation, choMuonQuan: relation === 'DONG_MINH', ghiChu: `AI ${source.phongCachAI}: ${reason}.` };
  await db.$transaction([
    db.quanHeVung.upsert({ where: { vungNguon_vungDich: { vungNguon: pair[0], vungDich: pair[1] } }, update: payload, create: { vungNguon: pair[0], vungDich: pair[1], ...payload } }),
    db.quanHeVung.upsert({ where: { vungNguon_vungDich: { vungNguon: pair[1], vungDich: pair[0] } }, update: payload, create: { vungNguon: pair[1], vungDich: pair[0], ...payload } }),
  ]);
  await db.eventLog.create({ data: { thanhId: source.id, loai: 'AI_NGOAI_GIAO', tieuDe: `${pair[0]} chuyển quan hệ với ${pair[1]}`, noiDung: `Quan hệ mới: ${relation}; ${reason}. Tương quan quân lực ${strengthRatio.toFixed(2)}, cùng xét ngân khố vùng và kẻ thù chung; cờ Vương phủ không quyết định bang giao.`, mucDo: relation === 'THU_DICH' ? 'warning' : 'info', visibility: 'PUBLIC', ngayTheGioi, metadata: { sourceRegion: pair[0], targetRegion: pair[1], strengthRatio, sharedEnemy } } });
  return 1;
}

export async function runAiOperations(ngayTheGioi, db = prisma) {
  const [cities, relations, sites] = await Promise.all([
    db.thanh.findMany({ include: { daoQuan: true, congTrinh: true, taiNguyen: true, tuongLinh: { where: { dangSong: true }, orderBy: { muuLuoc: 'desc' } } } }),
    db.quanHeVung.findMany(), db.diemChienLuoc.findMany({ where: { truLuong: { gt: 0 } } }),
  ]);
  const alliances = new Set(relations.filter((row) => row.quanHe === 'DONG_MINH').map((row) => regionPair(row.vungNguon, row.vungDich)));
  let developed = 0; let expanded = 0; let aid = 0; let intelligence = 0; let currencyBalanced = 0; const plans = [];
  for (const city of cities.filter((row) => row.aiTuTri)) {
    currencyBalanced += await balanceCurrency(city, ngayTheGioi, db);
    const nearestSite = sites.sort((a, b) => distance(city, a) - distance(city, b))[0];
    const enemyPower = Math.max(0, ...cities.filter((row) => (row.vungKiemSoat || row.chau) !== (city.vungKiemSoat || city.chau)).map(armyPower));
    const priorities = aiPriorities(city, { ownPower: armyPower(city), enemyPower, bestSiteValue: nearestSite ? nearestSite.sanLuongCoBan * nearestSite.doHiem / Math.max(2, distance(city, nearestSite)) : 0 });
    plans.push({ cityId: city.id, top: priorities[0].action, priorities: priorities.slice(0, 3) });
    const built = await developCity(city, ngayTheGioi, db); developed += built;
    if (!built) expanded += await expandCity(city, ngayTheGioi, db);
    aid += await aidShortage(city, cities, alliances, ngayTheGioi, db);
    intelligence += await gatherIntelligence(city, cities, ngayTheGioi, db);
  }
  const regionalEconomy = await coordinateRegionalEconomies(cities, ngayTheGioi, db);
  const diplomacy = await evolveDiplomacy(cities, relations, ngayTheGioi, db);
  return { developed, expanded, aid, intelligence, currencyBalanced, diplomacy, regionalEconomy, plans };
}
