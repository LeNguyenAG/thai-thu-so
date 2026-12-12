import prisma from '../config/prisma.js';
import { recruitmentCost, unitTierRequirements, UNIT_RULES } from './military.rules.js';
import { householdAt, isPlayerAway, migrationAttractiveness, planRegionalMigration, populationStructure, volunteerPool } from './population.rules.js';
import { occupationDailyPlan } from './civilUnrest.rules.js';
import { AppError } from '../utils/http.js';

const sumArmy = (rows = []) => rows.reduce((sum, row) => sum + Number(row.soLuong || 0), 0);

export async function ensureCityPopulation(cityOrId, db = prisma, options = {}) {
  const city = typeof cityOrId === 'object' && cityOrId.congTrinh
    ? cityOrId
    : await db.thanh.findUnique({ where: { id: Number(cityOrId?.id || cityOrId) }, include: { congTrinh: true, danCu: true, tinhTrangDanChung: { select: { thanhId: true } } } });
  if (!city) return null;
  const year = Number(options.worldYear || (await db.worldState.findUnique({ where: { id: 1 }, select: { namKinhTe: true } }))?.namKinhTe || 1);
  const structure = populationStructure(city, city.congTrinh || []);
  const data = { nongDan: structure.nongDan, thoThuCong: structure.thoThuCong, thuongNhan: structure.thuongNhan, quanLai: structure.quanLai, treEm: structure.treEm, nguoiGia: structure.nguoiGia, danLuuTan: structure.danLuuTan, dinhTrang: structure.dinhTrang, tyLeConMot: structure.tyLeConMot, namCapNhat: year, nguonDinhTrang: structure.source };
  const existing = city.danCu;
  const unchanged = existing
    && existing.nongDan === data.nongDan
    && existing.thoThuCong === data.thoThuCong
    && existing.thuongNhan === data.thuongNhan
    && existing.quanLai === data.quanLai
    && existing.treEm === data.treEm
    && existing.nguoiGia === data.nguoiGia
    && existing.danLuuTan === data.danLuuTan
    && existing.dinhTrang === data.dinhTrang
    && existing.namCapNhat === year
    && Number(existing.namTuyenDinh || 1) === year;
  let demographics = unchanged
    ? existing
    : await db.danCuThanh.upsert({ where: { thanhId: city.id }, update: data, create: { thanhId: city.id, namTuyenDinh: year, ...data } });
  if (!unchanged && Number(demographics.namTuyenDinh || 1) !== year) {
    demographics = await db.danCuThanh.update({ where: { thanhId: city.id }, data: { namTuyenDinh: year, dinhDaTuyenNam: 0 } });
  }
  if (!options.hasCivilState && !city.tinhTrangDanChung) {
    await db.tinhTrangDanChung.upsert({ where: { thanhId: city.id }, update: {}, create: { thanhId: city.id, trungThanh: Math.max(30, Math.min(90, city.danY)), batMan: Math.max(5, 100 - city.danY), biChiemDong: city.vungKiemSoat !== city.chau } });
  }
  return demographics;
}

export async function populationDashboard(cityId, db = prisma) {
  let city = await db.thanh.findUnique({ where: { id: Number(cityId) }, include: { congTrinh: true, daoQuan: true, assignments: { where: { active: true }, include: { user: { select: { displayName: true, isActive: true, lastActiveAt: true } } } } } });
  if (!city) return null;
  await ensureCityPopulation(city, db);
  city = await db.thanh.findUnique({ where: { id: city.id }, include: { congTrinh: true, danCu: true, tinhTrangDanChung: true, nhatKyDanCu: { orderBy: { createdAt: 'desc' }, take: 40 }, daoQuan: true, assignments: { where: { active: true }, include: { user: { select: { displayName: true, isActive: true, lastActiveAt: true } } } } } });
  const troops = sumArmy(city.daoQuan); const garrison = city.daoQuan.reduce((sum, row) => sum + Number(row.dangThuThanh || 0), 0);
  const manpower = volunteerPool(city.danCu, troops); const away = isPlayerAway(city.assignments);
  const migrationProfile = migrationAttractiveness(city, city.congTrinh);
  const civilPlan = occupationDailyPlan(city, city.tinhTrangDanChung, garrison);
  return {
    city,
    manpower: { ...manpower, totalArmy: troops, civilianProtected: Math.max(0, city.danSo - manpower.willing) },
    migrationProfile,
    civilPlan,
    presence: { away, thresholdMinutes: 15, aiWillManage: city.aiTuTri || city.aiHoTroKhiVang && away, governors: city.assignments.map((row) => ({ name: row.user.displayName, lastActiveAt: row.user.lastActiveAt })) },
    recruitableUnits: Object.entries(UNIT_RULES).map(([code, rule]) => ({ code, name: rule.name, role: rule.role, building: rule.building, buildingName: rule.building, buildingLevel: unitTierRequirements(code, 1).buildingLevel })),
    populationPolicies: {
      birth: { HAN_CHE: 'Hạn sinh', CAN_BANG: 'Cân bằng', KHUYEN_SINH: 'Khuyến sinh mạnh' },
      education: { TU_TUC: 'Tự túc', CO_BAN: 'Giáo dục cơ bản', KHAI_HOA: 'Khai hóa toàn dân' },
    },
    source: {
      classes: 'Cơ cấu được tính từ dân số thật, chuyên môn thành, công trình, dân ý và tình trạng chiến tranh.',
      manpower: 'Đinh tráng là nam giới đủ tuổi trong nhóm lao động. Tiền nhập ngũ quyết định tỷ lệ tự nguyện; hệ thống chỉ trừ số đã tuyển trong năm, không trừ nhầm toàn bộ quân thường trực.',
      households: `Toàn bộ ${city.soHo.toLocaleString('vi-VN')} hộ được sinh ổn định theo mã thành, năm và số thứ tự. API chỉ tải từng trang để không làm nặng database.`,
    },
  };
}

export async function householdPage(cityId, { page = 1, pageSize = 24, onlyEligible = false, cursor = null } = {}, db = prisma) {
  const city = await db.thanh.findUnique({ where: { id: Number(cityId) }, include: { congTrinh: true, tinhTrangDanChung: true } });
  if (!city) return null;
  const demographics = await ensureCityPopulation(city, db); const year = Number(demographics.namTuyenDinh || 1);
  const safeSize = Math.max(6, Math.min(60, Number(pageSize) || 24)); const total = Math.max(0, Number(city.soHo || 0)); const totalPages = Math.max(1, Math.ceil(total / safeSize)); const safePage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  let offset = onlyEligible && cursor !== null ? Math.max(0, Math.min(total, Number(cursor) || 0)) : (safePage - 1) * safeSize;
  const scanStart = offset; let households = [];
  if (onlyEligible) {
    const scanLimit = Math.min(total, offset + safeSize * 40);
    while (offset < scanLimit && households.length < safeSize) { const family = householdAt(city, year, offset); offset += 1; if (family.nguonDinh.length) households.push(family); }
  } else households = Array.from({ length: Math.min(safeSize, total - offset) }, (_, index) => householdAt(city, year, offset + index));
  const householdCodes = households.map((row) => row.maHo);
  const recruited = householdCodes.length ? await db.tuyenDinhHoDan.findMany({ where: { thanhId: city.id, maHo: { in: householdCodes } }, select: { maHo: true, nguonId: true, tenNguoi: true, createdAt: true } }) : [];
  const recruitedKeys = new Set(recruited.map((row) => `${row.maHo}:${row.nguonId}`));
  households = households.map((row) => { const service = recruited.filter((item) => item.maHo === row.maHo).length; return { ...row, congHien: row.congHien + service * 500, soNguoiNhapNgu: service, hangCongHien: service >= 3 ? 'Công thần' : service >= 1 ? 'Hộ có công' : row.congHien >= 130 ? 'Thiện hộ' : 'Chưa ghi công', trungThanh: Math.max(0, Math.min(100, Math.round(Number(city.tinhTrangDanChung?.trungThanh ?? city.danY) + (row.trungThanh - 72) * .35))), nguonDinh: row.nguonDinh.map((person) => { const legacyId = person.id.replace(/_G\d+$/, ''); return { ...person, daTuyen: recruitedKeys.has(`${row.maHo}:${person.id}`) || recruitedKeys.has(`${row.maHo}:${legacyId}`) }; }) }; });
  const end = onlyEligible ? offset : Math.min(total, scanStart + safeSize);
  return { households, pagination: { page: safePage, pageSize: safeSize, total, totalPages, from: total ? scanStart + 1 : 0, to: end, cursor: scanStart, nextCursor: end < total ? end : null, hasMore: end < total, filtered: onlyEligible }, year };
}

export async function recruitHouseholdMember({ cityId, householdIndex, maHo, nguonId, binhChung = 'BO_BINH' }, db = prisma) {
  const city = await db.thanh.findUnique({ where: { id: Number(cityId) }, include: { congTrinh: true, taiNguyen: true, danCu: true } });
  if (!city) throw new AppError(404, 'Không tìm thấy thành trì.');
  const demographics = await ensureCityPopulation(city, db); const year = Number(demographics.namTuyenDinh || 1);
  if (householdIndex < 0 || householdIndex >= city.soHo) throw new AppError(400, 'Số hộ không hợp lệ.');
  const family = householdAt(city, year, householdIndex); const person = family.nguonDinh.find((row) => row.id === nguonId);
  if (family.maHo !== maHo || !person) throw new AppError(400, 'Người này không thuộc nguồn đinh đủ tuổi của hộ.');
  const legacyNguonId = nguonId.replace(/_G\d+$/, '');
  if (await db.tuyenDinhHoDan.findFirst({ where: { thanhId: city.id, maHo, nguonId: { in: [...new Set([nguonId, legacyNguonId])] } } })) throw new AppError(409, 'Người này đã nhập ngũ và không thể tuyển trùng.');
  if (volunteerPool(demographics).available < 1) throw new AppError(400, 'Hạn ngạch đinh tráng tự nguyện năm nay đã hết. Hãy tăng tiền nhập ngũ hoặc chờ sang năm kinh tế mới.');
  const rule = UNIT_RULES[binhChung]; if (!rule) throw new AppError(400, 'Binh chủng không hợp lệ.');
  const requirement = unitTierRequirements(binhChung, 1); const building = city.congTrinh.find((row) => row.loai === rule.building);
  if (Number(building?.capDo || 0) < requirement.buildingLevel) throw new AppError(400, `Cần ${rule.building} cấp ${requirement.buildingLevel} để tiếp nhận người này.`);
  const cost = recruitmentCost(binhChung, 1, 1, demographics.luongNhapNguCoBan); const stock = Object.fromEntries(city.taiNguyen.map((row) => [row.loai, Number(row.soLuong)])); const materialCosts = { ...cost.resources, ...cost.rare };
  if (city.nganKho < cost.gold || Object.entries(materialCosts).some(([code, amount]) => Number(stock[code] || 0) < amount)) throw new AppError(400, 'Ngân khố hoặc vật liệu quân nhu không đủ để tiếp nhận đinh tráng này.');
  await db.$transaction([
    db.tuyenDinhHoDan.create({ data: { thanhId: city.id, maHo, nguonId, tenNguoi: person.ten, tuoi: person.tuoi, namKinhTe: year, binhChung, tienNhapNgu: cost.enlistmentPay } }),
    db.danCuThanh.update({ where: { thanhId: city.id }, data: { dinhDaTuyenNam: { increment: 1 } } }),
    db.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: cost.gold } } }),
    ...Object.entries(materialCosts).filter(([, amount]) => amount > 0).map(([loai, amount]) => db.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai } }, data: { soLuong: { decrement: amount } } })),
    db.daoQuan.upsert({ where: { thanhId_binhChung_capDo: { thanhId: city.id, binhChung, capDo: 1 } }, update: { soLuong: { increment: 1 } }, create: { thanhId: city.id, binhChung, capDo: 1, soLuong: 1 } }),
    db.nhatKyDanCu.create({ data: { thanhId: city.id, loai: 'TUYEN_DINH_THEO_HO', ngayTheGioi: city.ngayHienTai, noiDung: `${person.ten}, ${person.tuoi} tuổi, hộ ${maHo} nhập ${rule.name.toLowerCase()}; lĩnh ${cost.enlistmentPay} bạc.`, bienDong: { maHo, nguonId, person: person.ten, binhChung, cost } } }),
  ]);
  return { family, person, cost, message: `Đã tuyển ${person.ten} từ hộ ${maHo} vào ${rule.name}.` };
}

export async function updatePopulationPolicy({ cityId, enlistmentPay, offlineAi, birthPolicy, educationPolicy, educationInvestment }, db = prisma) {
  await ensureCityPopulation(cityId, db);
  const [population, city] = await db.$transaction([
    db.danCuThanh.update({ where: { thanhId: Number(cityId) }, data: { luongNhapNguCoBan: enlistmentPay, chinhSachSinhSan: birthPolicy, chinhSachGiaoDuc: educationPolicy, dauTuGiaoDuc: educationInvestment } }),
    db.thanh.update({ where: { id: Number(cityId) }, data: { aiHoTroKhiVang: offlineAi } }),
  ]);
  return { population, city };
}

export async function processPopulationWorld(ngayTheGioi, db = prisma) {
  const [world, cities] = await Promise.all([
    db.worldState.findUnique({ where: { id: 1 }, select: { namKinhTe: true } }),
    db.thanh.findMany({ include: { congTrinh: true, daoQuan: true, taiNguyen: true, danCu: true, tinhTrangDanChung: { select: { thanhId: true } }, assignments: { where: { active: true }, include: { user: { select: { isActive: true, lastActiveAt: true } } } } } }),
  ]);
  const worldYear = Number(world?.namKinhTe || 1);
  let synchronized = 0; let recruited = 0; let managed = 0; let payChanges = 0; let births = 0; let deaths = 0; let disasters = 0;
  for (const city of cities) {
    const demographics = await ensureCityPopulation(city, db, { worldYear, hasCivilState: Boolean(city.tinhTrangDanChung) }); synchronized += 1;
    const levels = Object.fromEntries(city.congTrinh.map((row) => [row.loai, Number(row.capDo || 0)]));
    if (Number(demographics.ngayBienDongGanNhat || -1) !== Number(ngayTheGioi) && Number(ngayTheGioi) % 30 === city.id % 30) {
      const seed = (Number(ngayTheGioi) * 9301 + city.id * 49297) % 233280; const roll = seed / 233280;
      const healthProtection = Math.min(.82, (levels.Y_QUAN || 0) * .012 + (levels.Y_VIEN || 0) * .022 + (levels.KHO_CUU_TE || 0) * .01);
      const floodProtection = Math.min(.88, (levels.THUY_LOI || 0) * .01 + (levels.DE_DIEU || 0) * .025 + (levels.THIEN_VAN_DAI || 0) * .012);
      const desiredCivicCost = Math.ceil(city.danSo / 1000 * (Number(demographics.dauTuGiaoDuc || 0) * 2 + (demographics.chinhSachSinhSan === 'KHUYEN_SINH' ? 35 : 5)));
      const civicCost = Math.min(Math.max(0, Number(city.nganKho || 0)), desiredCivicCost); const budgetFactor = desiredCivicCost ? civicCost / desiredCivicCost : 1;
      const policyBirth = demographics.chinhSachSinhSan === 'KHUYEN_SINH' ? 1 + .45 * budgetFactor : demographics.chinhSachSinhSan === 'HAN_CHE' ? .72 : 1;
      const newBirths = Math.max(1, Math.floor(city.danSo * .00055 * policyBirth * (1 + (levels.NHA_HO_SINH || 0) * .012)));
      let eventDeaths = Math.max(0, Math.floor(city.danSo * .00016)); let eventType = 'SINH_TU_NAT'; let eventTitle = `Tháng này sinh ${newBirths.toLocaleString('vi-VN')} người, mất ${eventDeaths.toLocaleString('vi-VN')} người do bệnh tật và tuổi già.`;
      if (roll < .035) { eventDeaths = Math.max(1, Math.floor(city.danSo * (.003 + roll * .05) * (1 - floodProtection))); eventType = 'LU_QUET'; eventTitle = `Lũ quét làm ${eventDeaths.toLocaleString('vi-VN')} người thiệt mạng; đê điều và thủy lợi đã giảm tổn thất ${Math.round(floodProtection * 100)}%.`; disasters += 1; }
      else if (roll < .085) { eventDeaths = Math.max(1, Math.floor(city.danSo * (.002 + roll * .025) * (1 - healthProtection))); eventType = 'DICH_BENH'; eventTitle = `Dịch bệnh làm ${eventDeaths.toLocaleString('vi-VN')} người thiệt mạng; hệ thống y tế đã giảm tổn thất ${Math.round(healthProtection * 100)}%.`; disasters += 1; }
      const educationGain = Math.min(.012, (.00015 + demographics.dauTuGiaoDuc * .000025 * budgetFactor) * (1 + (levels.TRUONG_LANG || 0) * .025 + (levels.QUOC_TU_GIAM || 0) * .018));
      await db.$transaction([
        db.thanh.update({ where: { id: city.id }, data: { danSo: { increment: newBirths - eventDeaths }, soHo: { increment: Math.max(0, Math.floor(newBirths / 4.6) - Math.floor(eventDeaths / 5.2)) }, nganKho: { decrement: civicCost } } }),
        db.danCuThanh.update({ where: { thanhId: city.id }, data: { ngayBienDongGanNhat: ngayTheGioi, tyLeBietChu: Math.min(.98, Number(demographics.tyLeBietChu || .18) + educationGain), sucKhoeCongDong: Math.max(1, Math.min(100, Math.round(55 + healthProtection * 42))) } }),
        db.nhatKyDanCu.create({ data: { thanhId: city.id, loai: eventType, ngayTheGioi, noiDung: `${eventTitle} Dân sinh và giáo dục chi ${civicCost.toLocaleString('vi-VN')} bạc.`, bienDong: { births: newBirths, deaths: eventDeaths, healthProtection, floodProtection, educationGain, civicCost, budgetFactor } } }),
      ]);
      births += newBirths; deaths += eventDeaths;
    }
    const away = isPlayerAway(city.assignments); const aiManaged = city.aiTuTri || city.aiHoTroKhiVang && away;
    if (!aiManaged) continue;
    managed += 1;
    const birthPolicy = city.danSo < Math.max(6000, city.soHo * 3.6) ? 'KHUYEN_SINH' : city.khoLuong < city.danSo * .65 ? 'HAN_CHE' : 'CAN_BANG';
    const educationPolicy = Number(demographics.tyLeBietChu || .18) < .55 ? 'KHAI_HOA' : 'CO_BAN';
    const educationInvestment = educationPolicy === 'KHAI_HOA' ? Math.min(70, 18 + Math.floor(city.nganKho / 9000)) : 14;
    if (demographics.chinhSachSinhSan !== birthPolicy || demographics.chinhSachGiaoDuc !== educationPolicy || demographics.dauTuGiaoDuc !== educationInvestment) {
      await db.danCuThanh.update({ where: { thanhId: city.id }, data: { chinhSachSinhSan: birthPolicy, chinhSachGiaoDuc: educationPolicy, dauTuGiaoDuc: educationInvestment } });
      Object.assign(demographics, { chinhSachSinhSan: birthPolicy, chinhSachGiaoDuc: educationPolicy, dauTuGiaoDuc: educationInvestment });
    }
    const troops = sumArmy(city.daoQuan); const barracks = city.congTrinh.find((row) => row.loai === 'DOANH_TRAI')?.capDo || 0;
    const danger = city.trangThaiAnNinh === 'CHIEN_TRANH' ? 4 : city.trangThaiAnNinh === 'CANH_BAO' ? 2 : 0;
    const shortage = troops < city.danSo * .12 ? 2 : 0; const desiredPay = Math.max(6, Math.min(16, 8 + danger + shortage));
    if (demographics.luongNhapNguCoBan !== desiredPay) { await db.danCuThanh.update({ where: { thanhId: city.id }, data: { luongNhapNguCoBan: desiredPay } }); demographics.luongNhapNguCoBan = desiredPay; payChanges += 1; }
    if (!barracks) continue;
    const pool = volunteerPool(demographics, troops); const target = Math.min(Math.floor(demographics.dinhTrang * .82), Math.floor(city.danSo * .2));
    const amount = Math.min(180, Math.max(0, target - troops), pool.available, barracks * 35);
    if (amount < 20) continue;
    const type = city.congTrinh.some((row) => row.loai === UNIT_RULES.THUONG_BINH.building && row.capDo > 0) && city.taiNguyen.some((row) => row.loai === 'SAT' && row.soLuong > amount * 2) ? 'THUONG_BINH' : 'BO_BINH';
    const cost = recruitmentCost(type, amount, 1, desiredPay); const stock = Object.fromEntries(city.taiNguyen.map((row) => [row.loai, Number(row.soLuong)]));
    if (city.nganKho < cost.gold * 1.5 || Object.entries(cost.resources).some(([resource, value]) => Number(stock[resource] || 0) < value * 1.25)) continue;
    await db.$transaction([
      db.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: cost.gold } } }),
      db.danCuThanh.update({ where: { thanhId: city.id }, data: { dinhDaTuyenNam: { increment: amount } } }),
      ...Object.entries(cost.resources).map(([loai, value]) => db.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai } }, data: { soLuong: { decrement: value } } })),
      db.daoQuan.upsert({ where: { thanhId_binhChung_capDo: { thanhId: city.id, binhChung: type, capDo: 1 } }, update: { soLuong: { increment: amount }, siKhi: 74 }, create: { thanhId: city.id, binhChung: type, capDo: 1, soLuong: amount, siKhi: 74 } }),
      db.nhatKyDanCu.create({ data: { thanhId: city.id, loai: 'AI_TUYEN_DINH', ngayTheGioi, noiDung: `AI ${city.aiTuTri ? 'tự trị' : 'trông coi khi vắng'} tuyển ${amount.toLocaleString('vi-VN')} ${UNIT_RULES[type].name.toLowerCase()}, trả ${cost.enlistmentPay.toLocaleString('vi-VN')} bạc tiền nhập ngũ.`, bienDong: { troops: amount, type, enlistmentPay: cost.enlistmentPay, equipmentSilver: cost.equipmentSilver, payPerSoldier: desiredPay, offlineCaretaker: !city.aiTuTri } } }),
    ]);
    recruited += amount;
  }
  let migrated = 0;
  if (Number(ngayTheGioi) % 5 === 0) {
    const byChau = new Map();
    for (const city of cities) {
      const key = city.chau || 'KHAC';
      if (!byChau.has(key)) byChau.set(key, []);
      byChau.get(key).push(city);
    }
    for (const group of byChau.values()) {
      const transfers = planRegionalMigration(group);
      for (const move of transfers) {
        await db.$transaction([
          db.thanh.update({ where: { id: move.fromId }, data: { danSo: { decrement: move.migrants }, soHo: { decrement: Math.min(move.households, Math.max(0, Number(group.find((c) => c.id === move.fromId)?.soHo || 0) - 50)) } } }),
          db.thanh.update({ where: { id: move.toId }, data: { danSo: { increment: move.migrants }, soHo: { increment: move.households } } }),
          db.nhatKyDanCu.create({ data: { thanhId: move.fromId, loai: 'DI_DAN_DI', ngayTheGioi, noiDung: `${move.migrants.toLocaleString('vi-VN')} dân lưu tán bỏ thành sang ${move.toName} do ${move.fromReasons.join(', ') || 'đời sống khó khăn'}.`, bienDong: move } }),
          db.nhatKyDanCu.create({ data: { thanhId: move.toId, loai: 'DI_DAN_DEN', ngayTheGioi, noiDung: `Thu hút ${move.migrants.toLocaleString('vi-VN')} lưu dân từ ${move.fromName} về định cư nhờ ${move.toReasons.join(', ') || 'nhân trị ổn định'}.`, bienDong: move } }),
        ]);
        migrated += move.migrants;
      }
    }
  }
  return { synchronized, managed, recruited, payChanges, births, deaths, disasters, migrated };
}
