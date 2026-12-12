import prisma from '../config/prisma.js';
import { regionName } from './regionDiplomacy.service.js';

export const TITLE_ORDER = ['NAM', 'TU', 'BA', 'HAU', 'CONG', 'VUONG', 'THIEN_TU'];
export const TITLE_LABELS = {
  NAM: 'Nam tước', TU: 'Tử tước', BA: 'Bá tước', HAU: 'Hầu tước',
  CONG: 'Công tước', VUONG: 'Vương tước', THIEN_TU: 'Thiên tử',
};

export const TITLE_REQUIREMENTS = {
  NAM: { congLao: 500, quyenLuc: 1200, capDoThanh: 2, uyTin: 55, doPhonVinh: 55, chienThang: 1, chiemThanh: 0, quanLuc: 800, taiLuc: 70000, anhHuong: 450, lanhTho: 1 },
  TU: { congLao: 900, quyenLuc: 2000, capDoThanh: 3, uyTin: 60, doPhonVinh: 58, chienThang: 2, chiemThanh: 0, quanLuc: 1800, taiLuc: 130000, anhHuong: 650, lanhTho: 1 },
  BA: { congLao: 1400, quyenLuc: 3200, capDoThanh: 4, uyTin: 65, doPhonVinh: 62, chienThang: 4, chiemThanh: 1, quanLuc: 4000, taiLuc: 240000, anhHuong: 900, lanhTho: 1 },
  HAU: { congLao: 2100, quyenLuc: 4700, capDoThanh: 5, uyTin: 70, doPhonVinh: 68, chienThang: 7, chiemThanh: 2, quanLuc: 7500, taiLuc: 400000, anhHuong: 1250, lanhTho: 2 },
  CONG: { congLao: 3200, quyenLuc: 6500, capDoThanh: 7, uyTin: 78, doPhonVinh: 74, chienThang: 12, chiemThanh: 4, quanLuc: 13000, taiLuc: 650000, anhHuong: 1800, lanhTho: 2 },
  VUONG: { congLao: 5000, quyenLuc: 8500, capDoThanh: 8, uyTin: 82, doPhonVinh: 76, chienThang: 15, chiemThanh: 5, quanLuc: 22000, taiLuc: 1000000, anhHuong: 2600, lanhTho: 3 },
  THIEN_TU: { congLao: 8500, quyenLuc: 15000, capDoThanh: 10, uyTin: 90, doPhonVinh: 84, chienThang: 24, chiemThanh: 8, quanLuc: 40000, taiLuc: 1800000, anhHuong: 4200, lanhTho: 5, canVuongTuoc: true, tuQuyetDinh: true, chiTruyenVi: false },
};

export const TITLE_HIERARCHY = [
  { capBac: 'THIEN_TU', kyHieu: '帝', tang: 7, sac: 'hoang-kim', moTa: 'Tự lập một triều khi thế lực đã sánh ngang các đế quyền hiện hữu.', quyenLoi: ['Toàn quyền như Vua', 'Ngọc tỷ và cấm quân riêng', 'Ban chiếu và bổ nhiệm'], dieuKienThem: 'Hệ thống chỉ gợi ý riêng; chính người chơi quyết định có xưng đế hay không.' },
  { capBac: 'VUONG', kyHieu: '王', tang: 6, sac: 'tu-kim', moTa: 'Đứng đầu một Vương phủ hình thành từ lãnh thổ và thực lực.', quyenLoi: ['Vương phủ và ấn riêng', 'Tăng hạn mức điều quân', 'Đủ tư cách xưng đế'], dieuKienThem: 'Có thể tự sinh ở bất kỳ nơi nào khi quyền lực sánh ngang Vương hiện hữu.' },
  { capBac: 'CONG', kyHieu: '公', tang: 5, sac: 'xich-kim', moTa: 'Đại quý tộc có thực ấp lớn, đủ tư cách dự hàng trọng thần.', quyenLoi: ['Ưu tiên nhất phẩm', 'Tăng 40% hạn quân'], dieuKienThem: 'Trị dân hoặc quân công đều được xét.' },
  { capBac: 'HAU', kyHieu: '侯', tang: 4, sac: 'xich', moTa: 'Quý tộc cao cấp có chiến công hoặc công trị dân nổi bật.', quyenLoi: ['Ưu tiên nhị–tam phẩm', 'Tăng 32% hạn quân'] },
  { capBac: 'BA', kyHieu: '伯', tang: 3, sac: 'lam', moTa: 'Trụ cột một quận, bắt đầu có ảnh hưởng rõ trong triều.', quyenLoi: ['Ứng cử tam–tứ phẩm', 'Tăng 24% hạn quân'] },
  { capBac: 'TU', kyHieu: '子', tang: 2, sac: 'ngoc', moTa: 'Tước trung cấp cho người có công ổn định.', quyenLoi: ['Ứng cử ngũ–lục phẩm', 'Tăng 16% hạn quân'] },
  { capBac: 'NAM', kyHieu: '男', tang: 1, sac: 'dong', moTa: 'Bậc khởi đầu của hàng quý tộc.', quyenLoi: ['Ứng cử thất–cửu phẩm', 'Tăng 8% hạn quân'] },
];
const FIXED_VUONG_TITLES = { 'thanh-do': 'Ngưu Vương', 'nghiep-thanh': 'Win Vương', 'son-duong': 'Ma Vương' };
const ROYAL_EPITHETS = ['Hùng', 'Thiên', 'Long', 'Uy', 'Thịnh', 'Võ', 'Minh', 'Hạo', 'Lân', 'Phong', 'Sơn', 'Hải'];
const REGALIA_GLYPHS = ['璽', '龍', '凰', '虎', '麒', '玄', '乾', '坤', '曜', '辰'];
const REGALIA_COLORS = [['#f0c968','#7b2027'],['#9f7aea','#25184b'],['#58b7a3','#143e3a'],['#d9785f','#4d201c'],['#68a6d9','#172d4b']];

function titleRank(value) { return Math.max(0, TITLE_ORDER.indexOf(value)); }

export function meetsTitleRequirement(capBac, { congLao = 0, bestCity = null, victories = 0, conquests = 0, armyPower = 0, financialPower = 0, influence = 0, territoryCount = 0 } = {}) {
  const rule = TITLE_REQUIREMENTS[capBac];
  if (!rule || rule.chiTruyenVi || !bestCity) return false;
  if (congLao < rule.congLao) return false;
  const governancePath = bestCity.capDoThanh >= rule.capDoThanh && bestCity.uyTin >= rule.uyTin && bestCity.doPhonVinh >= rule.doPhonVinh;
  const militaryPath = victories >= rule.chienThang && conquests >= rule.chiemThanh
    && bestCity.capDoThanh >= Math.max(2, rule.capDoThanh - 2)
    && bestCity.uyTin >= Math.max(50, rule.uyTin - 8)
    && bestCity.doPhonVinh >= Math.max(50, rule.doPhonVinh - 8);
  const economicPath = financialPower >= Number(rule.taiLuc || Number.MAX_SAFE_INTEGER)
    && influence >= Number(rule.anhHuong || Number.MAX_SAFE_INTEGER)
    && territoryCount >= Number(rule.lanhTho || 1)
    && bestCity.capDoThanh >= Math.max(2, rule.capDoThanh - 1);
  const forcePath = armyPower >= Number(rule.quanLuc || Number.MAX_SAFE_INTEGER)
    && victories >= Math.max(1, Math.ceil(Number(rule.chienThang || 0) * .6))
    && conquests >= Math.floor(Number(rule.chiemThanh || 0) * .6)
    && bestCity.capDoThanh >= Math.max(2, rule.capDoThanh - 1);
  return governancePath || militaryPath || economicPath || forcePath;
}

export async function evaluateTitleCandidate(userId, db = prisma) {
  const assignments = await db.thanhAssignment.findMany({
    where: { userId, active: true, role: 'GOVERNOR' },
    include: { thanh: true },
  });
  const cities = assignments.map((row) => row.thanh);
  const cityIds = cities.map((city) => city.id);
  const [battles, aidCount, taxes, armies, resources] = cityIds.length ? await Promise.all([
    db.tranDanh.findMany({
      where: { trangThai: 'DA_KET_THUC', OR: [{ thanhTanCongId: { in: cityIds } }, { thanhPhongThuId: { in: cityIds } }] },
      select: { thanhTanCongId: true, thanhPhongThuId: true, ketQua: true },
    }),
    db.thuongVu.count({ where: { thanhGuiId: { in: cityIds }, loai: 'BIEN_TANG', trangThai: 'DA_HOAN_TAT' } }),
    db.thueNam.aggregate({ where: { thanhId: { in: cityIds }, trangThai: 'DA_THU' }, _sum: { thueDaNop: true } }),
    db.daoQuan.findMany({ where: { thanhId: { in: cityIds } }, select: { soLuong: true, capDo: true, tinhNhue: true } }),
    db.thanhTaiNguyen.aggregate({ where: { thanhId: { in: cityIds } }, _sum: { soLuong: true } }),
  ]) : [[], 0, { _sum: { thueDaNop: 0 } }, [], { _sum: { soLuong: 0 } }];
  const victories = battles.filter((battle) => (
    battle.ketQua === 'TAN_CONG' ? cityIds.includes(battle.thanhTanCongId) : cityIds.includes(battle.thanhPhongThuId)
  )).length;
  const conquests = battles.filter((battle) => battle.ketQua === 'TAN_CONG' && cityIds.includes(battle.thanhTanCongId)).length;
  const cityScore = cities.reduce((sum, city) => sum
    + Math.max(0, city.capDoThanh - 1) * 180
    + Math.floor(city.kinhNghiemThanh / 8)
    + city.uyTin * 6
    + city.doPhonVinh * 5
    + city.triAn * 3, 0);
  const taxPoints = Math.floor(Number(taxes._sum.thueDaNop || 0) / 250);
  const congLao = cityScore + victories * 180 + conquests * 140 + aidCount * 50 + taxPoints;
  const armyPower = Math.round(armies.reduce((sum, row) => sum + Number(row.soLuong || 0) * (1 + Number(row.capDo || 1) * .08 + Number(row.tinhNhue || 0) / 250), 0));
  const treasuryPower = cities.reduce((sum, city) => sum + Number(city.nganKho || 0) + Number(city.vang || 0) * 120 + Number(city.khoLuong || 0) * .18, 0);
  const resourcePower = Number(resources._sum.soLuong || 0);
  const population = cities.reduce((sum, city) => sum + Number(city.danSo || 0), 0);
  const influence = cities.reduce((sum, city) => sum + Number(city.uyTin || 0) * 5 + Number(city.doPhonVinh || 0) * 4 + Number(city.triAn || 0) * 2, 0);
  const powerScore = Math.round(congLao + cities.length * 900 + armyPower / 7 + treasuryPower / 900 + resourcePower / 2200 + population / 240 + influence);
  const bestCity = [...cities].sort((a, b) => (
    b.capDoThanh - a.capDoThanh || b.uyTin - a.uyTin || b.doPhonVinh - a.doPhonVinh
  ))[0] || null;
  const currentTitle = await db.tuocVi.findFirst({ where: { userId, active: true }, orderBy: { phongAt: 'desc' } });
  const financialPower = Math.round(treasuryPower + resourcePower);
  const eligible = Object.fromEntries(TITLE_ORDER.map((capBac) => {
    const rule = TITLE_REQUIREMENTS[capBac];
    const dat = meetsTitleRequirement(capBac, { congLao, bestCity, victories, conquests, armyPower, financialPower, influence, territoryCount: cities.length });
    const governancePath = Boolean(bestCity && bestCity.capDoThanh >= rule.capDoThanh && bestCity.uyTin >= rule.uyTin && bestCity.doPhonVinh >= rule.doPhonVinh);
    const militaryPath = Boolean(bestCity && victories >= Number(rule.chienThang || 0) && conquests >= Number(rule.chiemThanh || 0)
      && bestCity.capDoThanh >= Math.max(2, rule.capDoThanh - 2) && bestCity.uyTin >= Math.max(50, rule.uyTin - 8) && bestCity.doPhonVinh >= Math.max(50, rule.doPhonVinh - 8));
    const economicPath = Boolean(bestCity && financialPower >= Number(rule.taiLuc || Number.MAX_SAFE_INTEGER) && influence >= Number(rule.anhHuong || Number.MAX_SAFE_INTEGER) && cities.length >= Number(rule.lanhTho || 1) && bestCity.capDoThanh >= Math.max(2, rule.capDoThanh - 1));
    const forcePath = Boolean(bestCity && armyPower >= Number(rule.quanLuc || Number.MAX_SAFE_INTEGER) && victories >= Math.max(1, Math.ceil(Number(rule.chienThang || 0) * .6)) && conquests >= Math.floor(Number(rule.chiemThanh || 0) * .6) && bestCity.capDoThanh >= Math.max(2, rule.capDoThanh - 1));
    const titleGate = !rule.canVuongTuoc || currentTitle?.capBac === 'VUONG' || currentTitle?.capBac === 'THIEN_TU';
    const powerGate = !rule.quyenLuc || powerScore >= rule.quyenLuc;
    return [capBac, { ...rule, dat: dat && titleGate && powerGate, governancePath, militaryPath, economicPath, forcePath, congLaoDat: congLao >= rule.congLao, titleGate, powerGate }];
  }));
  return { userId, congLao, powerScore, armyPower, treasuryPower: Math.round(treasuryPower), resourcePower, population, influence, territoryCount: cities.length, victories, conquests, aidCount, taxPoints, cities, bestCity, currentTitle, eligible, imperialSuggestion: { visible: Boolean(eligible.THIEN_TU?.dat && currentTitle?.capBac === 'VUONG'), eligible: Boolean(eligible.THIEN_TU?.dat), message: eligible.THIEN_TU?.dat ? 'Thế lực của bạn đã đủ để tự lập triều đình. Quyết định xưng đế hoàn toàn thuộc về bạn.' : 'Tiếp tục mở rộng lãnh thổ, quân đội, tài nguyên, công lao và ảnh hưởng để nhận quyền tự xưng đế.' } };
}

function hashNumber(value = '') { return [...String(value)].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 2166136261); }
export function titleReviewSchedule(userId, currentYear = 1) {
  const seed = hashNumber(userId); const cycleYears = 2 + (seed % 3); const offset = seed % cycleYears;
  let nextReviewYear = Math.max(1, Number(currentYear) || 1);
  while (nextReviewYear % cycleYears !== offset) nextReviewYear += 1;
  return { cycleYears, nextReviewYear, due: Number(currentYear) >= 1 && Number(currentYear) % cycleYears === offset };
}
export function titleRegalia(title = {}) {
  const seed = hashNumber(`${title.userId || ''}:${title.id || ''}:${title.danhXung || ''}`); const colors = REGALIA_COLORS[seed % REGALIA_COLORS.length];
  return { sealGlyph: REGALIA_GLYPHS[seed % REGALIA_GLYPHS.length], sealName: title.capBac === 'THIEN_TU' ? `${title.danhXung} Ngọc Tỷ` : `${title.danhXung} Kim Ấn`, tokenGlyph: ['令','兵','虎','龍'][seed % 4], tokenName: title.capBac === 'THIEN_TU' ? 'Hoàng gia binh phù' : 'Vương phủ binh phù', royalArmy: title.capBac === 'THIEN_TU' ? `${ROYAL_EPITHETS[seed % ROYAL_EPITHETS.length]} Long Cấm Quân` : `${ROYAL_EPITHETS[seed % ROYAL_EPITHETS.length]} Vệ Quân`, primary: colors[0], secondary: colors[1] };
}

export async function buildImperialSuccessionBoard(db = prisma) {
  const users = await db.user.findMany({ where: { isActive: true, systemRole: { in: ['KING', 'GOVERNOR', 'OFFICIAL'] } }, select: { id: true, displayName: true, systemRole: true } });
  const candidates = [];
  for (const user of users) {
    const evaluation = await evaluateTitleCandidate(user.id, db);
    const score = evaluation.powerScore + (evaluation.currentTitle?.capBac === 'THIEN_TU' ? 1600 : evaluation.currentTitle?.capBac === 'VUONG' ? 800 : 0);
    candidates.push({ userId: user.id, ten: user.displayName, systemRole: user.systemRole, danhXung: evaluation.currentTitle?.danhXung || 'Chưa có tước', score, eligible: Boolean(evaluation.eligible.THIEN_TU?.dat), evaluation });
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}

export async function processImperialSuccession(ngayTheGioi = 1, db = prisma) {
  const board = await buildImperialSuccessionBoard(db);
  return { changed: false, automaticTransferDisabled: true, suggested: board.filter((row) => row.systemRole !== 'KING' && row.eligible).map((row) => ({ userId: row.userId, ten: row.ten, score: row.score })) };
}

function automaticTitleName(capBac, city, regionName, userName = '') {
  if (capBac === 'VUONG') return FIXED_VUONG_TITLES[city.slug] || `${regionName.replace(/ Châu$/, '')} Vương`;
  return `${city.ten} ${TITLE_LABELS[capBac]}`;
}

async function uniqueAutomaticTitleName(capBac, city, regionLabel, userName, db) {
  const preferred = capBac === 'VUONG' && !FIXED_VUONG_TITLES[city.slug] ? `${String(userName).trim().split(/\s+/).at(-1) || city.ten} Vương` : automaticTitleName(capBac, city, regionLabel, userName);
  const exists = await db.tuocVi.findFirst({ where: { active: true, danhXung: preferred } });
  if (!exists) return preferred;
  const seed = hashNumber(`${userName}:${city.id}:${preferred}`);
  for (let offset = 0; offset < ROYAL_EPITHETS.length; offset += 1) {
    const candidate = `${ROYAL_EPITHETS[(seed + offset) % ROYAL_EPITHETS.length]} ${capBac === 'VUONG' ? 'Vương' : TITLE_LABELS[capBac]}`;
    if (!(await db.tuocVi.findFirst({ where: { active: true, danhXung: candidate } }))) return candidate;
  }
  return `${preferred} ${city.id}`;
}

let automaticTitleProcess = null;
async function runAutomaticTitles(ngayTheGioi = 1, db = prisma) {
  const users = await db.user.findMany({
    where: { isActive: true, systemRole: { in: ['GOVERNOR', 'OFFICIAL'] } },
    select: { id: true, displayName: true },
  });
  for (const user of users) {
    const activeTitles = await db.tuocVi.findMany({ where: { userId: user.id, active: true }, select: { id: true, capBac: true, phongAt: true }, orderBy: { phongAt: 'desc' } });
    if (activeTitles.length > 1) {
      const keep = [...activeTitles].sort((a, b) => titleRank(b.capBac) - titleRank(a.capBac) || new Date(b.phongAt) - new Date(a.phongAt))[0];
      await db.tuocVi.updateMany({ where: { userId: user.id, active: true, id: { not: keep.id } }, data: { active: false, thuHoiAt: new Date(), ghiChu: 'Thu hồi bản ghi trùng khi đồng bộ một người chỉ giữ một tước hiệu lực.' } });
    }
  }
  const evaluated = [];
  for (const user of users) evaluated.push({ user, evaluation: await evaluateTitleCandidate(user.id, db) });
  evaluated.sort((a, b) => b.evaluation.congLao - a.evaluation.congLao);
  const incumbentRoyalPowers = evaluated.filter((row) => row.evaluation.currentTitle?.capBac === 'VUONG').map((row) => row.evaluation.powerScore).filter((value) => value > 0);
  const royalBenchmark = incumbentRoyalPowers.length ? Math.max(6500, Math.round(Math.min(...incumbentRoyalPowers) * .92)) : TITLE_REQUIREMENTS.VUONG.quyenLuc;
  const changes = [];

  for (const row of evaluated) {
    const { user, evaluation } = row;
    if (!evaluation.bestCity) continue;
    const dynamicRoyalQualified = evaluation.powerScore >= royalBenchmark && evaluation.congLao >= TITLE_REQUIREMENTS.CONG.congLao && evaluation.bestCity.capDoThanh >= 7 && evaluation.bestCity.uyTin >= 75;
    if (dynamicRoyalQualified) evaluation.eligible.VUONG.dat = true;
    const current = await db.tuocVi.findFirst({ where: { userId: user.id, active: true }, orderBy: { phongAt: 'desc' } });
    const fixedRoyal = current?.capBac === 'VUONG' && evaluation.cities.some((city) => city.id === current.thanhTrungTamId && FIXED_VUONG_TITLES[city.slug] === current.danhXung);
    if (current?.capBac === 'THIEN_TU' || fixedRoyal) continue;
    const desiredLevel = [...TITLE_ORDER].reverse().find((level) => level !== 'THIEN_TU' && evaluation.eligible[level]?.dat) || null;
    const schedule = titleReviewSchedule(user.id, ngayTheGioi);
    if (current && !schedule.due) continue;
    if (!desiredLevel) {
      if (!current) continue;
      await db.tuocVi.update({ where: { id: current.id }, data: { active: false, thuHoiAt: new Date(), ghiChu: `Hệ thống thu hồi ở năm ${ngayTheGioi} vì thực lực không còn đạt nền Nam tước.` } });
      await db.eventLog.create({ data: { thanhId: evaluation.bestCity.id, loai: 'HE_THONG_DIEU_CHINH_TUOC', tieuDe: `Thu hồi ${current.danhXung}`, noiDung: `${user.displayName} không còn đạt nền công lao, quyền lực, quân lực, tài lực và ảnh hưởng tối thiểu ở kỳ xét năm ${ngayTheGioi}.`, mucDo: 'warning', visibility: 'PUBLIC', ngayTheGioi, metadata: { titleId: current.id, action: 'THU_HOI', previousRank: current.capBac } } });
      changes.push({ action: 'THU_HOI', userId: user.id, displayName: user.displayName, titleId: current.id, previousRank: current.capBac, capBac: null, danhXung: 'Chưa có tước', congLao: evaluation.congLao, powerScore: evaluation.powerScore });
      continue;
    }
    if (current?.capBac === desiredLevel) continue;
    const regionCode = evaluation.bestCity.vungKiemSoat || evaluation.bestCity.chau;
    const regionLabel = regionName(regionCode);
    const generatedName = await uniqueAutomaticTitleName(desiredLevel, evaluation.bestCity, regionLabel, user.displayName, db);
    const action = !current ? 'PHONG_MOI' : titleRank(desiredLevel) > titleRank(current.capBac) ? 'THANG_TUOC' : 'GIANG_TUOC';
    const title = await db.$transaction(async (tx) => {
      await tx.tuocVi.updateMany({ where: { userId: user.id, active: true }, data: { active: false, thuHoiAt: new Date(), ghiChu: `Kết thúc khi hệ thống ${action === 'GIANG_TUOC' ? 'giáng' : 'điều chỉnh'} tước ở năm ${ngayTheGioi}.` } });
      return tx.tuocVi.create({ data: {
        userId: user.id, capBac: desiredLevel, danhXung: generatedName, thucAp: evaluation.bestCity.ten,
        phamViVung: desiredLevel === 'VUONG' ? `CITY:${evaluation.bestCity.id}` : null, thanhTrungTamId: evaluation.bestCity.id,
        congLaoLucPhong: evaluation.congLao, nguoiPhongId: null,
        ghiChu: `Hệ thống xét năm ${ngayTheGioi}: ${evaluation.powerScore} quyền lực, ${evaluation.congLao} công, ${evaluation.territoryCount} thành, ${evaluation.armyPower} quân lực quy đổi, ${evaluation.treasuryPower + evaluation.resourcePower} tài lực. Chu kỳ xét lại ${schedule.cycleYears} năm.`,
      } });
    });
    await db.eventLog.create({ data: {
      thanhId: title.thanhTrungTamId, loai: 'HE_THONG_DIEU_CHINH_TUOC',
      tieuDe: `${action === 'GIANG_TUOC' ? 'Giáng' : action === 'THANG_TUOC' ? 'Thăng' : 'Sắc phong'} ${title.danhXung}`,
      noiDung: `${user.displayName} được xếp ${TITLE_LABELS[desiredLevel]} theo thực lực năm ${ngayTheGioi}: ${evaluation.congLao.toLocaleString('vi-VN')} công, ${evaluation.territoryCount} thành, ${evaluation.armyPower.toLocaleString('vi-VN')} quân lực và ${evaluation.powerScore.toLocaleString('vi-VN')} quyền lực.`,
      mucDo: action === 'GIANG_TUOC' ? 'warning' : 'success', visibility: 'PUBLIC', ngayTheGioi,
      metadata: { titleId: title.id, action, previousTitleId: current?.id || null, previousRank: current?.capBac || null, capBac: desiredLevel, powerScore: evaluation.powerScore, nextReviewYear: titleReviewSchedule(user.id, ngayTheGioi + 1).nextReviewYear },
    } });
    changes.push({ action, userId: user.id, displayName: user.displayName, titleId: title.id, previousRank: current?.capBac || null, capBac: desiredLevel, danhXung: title.danhXung, congLao: evaluation.congLao, powerScore: evaluation.powerScore });
  }
  return changes;
}

export async function processAutomaticTitles(ngayTheGioi = 1, db = prisma) {
  if (automaticTitleProcess) return automaticTitleProcess;
  automaticTitleProcess = runAutomaticTitles(ngayTheGioi, db);
  try { return await automaticTitleProcess; }
  finally { automaticTitleProcess = null; }
}

export async function awardTitle({ targetUserId, capBac, danhXung, thucAp, phamViVung, thanhTrungTamId, nguoiPhongId, ghiChu }, db = prisma) {
  const evaluation = await evaluateTitleCandidate(targetUserId, db);
  if (capBac === 'THIEN_TU') throw new Error('Ngôi Thiên tử chỉ được thay đổi bằng quy trình truyền ngôi riêng.');
  if (!evaluation.eligible[capBac]?.dat) throw new Error(`Chưa đạt tiêu chuẩn ${TITLE_LABELS[capBac]}.`);
  if (capBac === 'VUONG' && !phamViVung) phamViVung = `CITY:${thanhTrungTamId || evaluation.bestCity?.id}`;
  const current = await db.tuocVi.findFirst({ where: { userId: targetUserId, active: true }, orderBy: { phongAt: 'desc' } });
  if (current && titleRank(capBac) <= titleRank(current.capBac)) throw new Error('Tước mới phải cao hơn tước đang giữ; muốn giáng hoặc thu hồi hãy dùng lệnh thu hồi.');
  return db.$transaction(async (tx) => {
    await tx.tuocVi.updateMany({ where: { userId: targetUserId, active: true }, data: { active: false, thuHoiAt: new Date() } });
    return tx.tuocVi.create({ data: {
      userId: targetUserId, capBac, danhXung, thucAp: thucAp || null, phamViVung: phamViVung || null,
      thanhTrungTamId: thanhTrungTamId || evaluation.bestCity?.id || null,
      congLaoLucPhong: evaluation.congLao, nguoiPhongId, ghiChu: ghiChu || null,
    } });
  });
}

export async function proclaimEmperor(userId, dynastyName = '', db = prisma) {
  const [user, evaluation] = await Promise.all([db.user.findUnique({ where: { id: userId }, select: { id: true, displayName: true, systemRole: true } }), evaluateTitleCandidate(userId, db)]);
  if (!user) throw new Error('Không tìm thấy người chơi.');
  if (user.systemRole === 'KING' || evaluation.currentTitle?.capBac === 'THIEN_TU') throw new Error('Bạn đã là Vua của một triều đình.');
  if (!evaluation.imperialSuggestion.visible || !evaluation.eligible.THIEN_TU?.dat) throw new Error('Thế lực chưa đủ điều kiện tự xưng đế. Hệ thống chỉ mở quyết định này cho Vương đạt chuẩn quyền lực.');
  const cleanName = String(dynastyName || '').trim().replace(/\s+/g, ' ').slice(0, 50);
  const titleName = cleanName ? `${cleanName} Thiên tử` : `${evaluation.bestCity?.ten || user.displayName} Thiên tử`;
  const world = await db.worldState.findUnique({ where: { id: 1 }, select: { ngayHienTai: true } });
  return db.$transaction(async (tx) => {
    const heldOffices = await tx.quanChuc.findMany({ where: { userId, trangThai: 'DANG_NHIEM' }, select: { id: true } });
    if (heldOffices.length) {
      const officeIds = heldOffices.map((row) => row.id);
      await tx.nhiemKyQuanChuc.updateMany({ where: { quanChucId: { in: officeIds }, ketThucAt: null }, data: { ketThucAt: new Date(), lyDoRoi: 'XUNG_DE' } });
      await tx.quanChuc.updateMany({ where: { id: { in: officeIds } }, data: { userId: null, tenNguoiGiu: null, trangThai: 'KHUYET', nhiemKyKetThuc: new Date() } });
    }
    await tx.user.update({ where: { id: userId }, data: { systemRole: 'KING' } });
    await tx.tuocVi.updateMany({ where: { userId, active: true }, data: { active: false, thuHoiAt: new Date() } });
    const title = await tx.tuocVi.create({ data: { userId, thanhTrungTamId: evaluation.bestCity?.id || null, capBac: 'THIEN_TU', danhXung: titleName, thucAp: evaluation.bestCity?.ten || 'Tự lập lãnh thổ', phamViVung: `REALM:${userId}`, congLaoLucPhong: evaluation.congLao, ghiChu: `Tự xưng đế với ${evaluation.powerScore} quyền lực; ngọc tỷ, binh phù và cấm quân do hệ thống tạo riêng.` } });
    await tx.eventLog.create({ data: { thanhId: evaluation.bestCity?.id || null, loai: 'TU_XUNG_DE', tieuDe: `${user.displayName} tự xưng ${titleName}`, noiDung: `Một triều đình mới ra đời với ${evaluation.territoryCount} thành, ${evaluation.armyPower.toLocaleString('vi-VN')} quân lực quy đổi và ${evaluation.powerScore.toLocaleString('vi-VN')} điểm quyền lực. Triều mới có toàn quyền ngang các Vua hiện hữu.`, mucDo: 'danger', visibility: 'PUBLIC', ngayTheGioi: world?.ngayHienTai || 1, metadata: { userId, titleId: title.id, powerScore: evaluation.powerScore } } });
    return { title, regalia: titleRegalia(title), evaluation };
  });
}

export async function renameTitle({ titleId, actor, danhXung }, db = prisma) {
  const title = await db.tuocVi.findFirst({ where: { id: Number(titleId), active: true } });
  if (!title) throw new Error('Tước vị không tồn tại hoặc đã hết hiệu lực.');
  if (title.userId !== actor.id && !['KING', 'ADMIN'].includes(actor.systemRole)) throw new Error('Bạn chỉ được đổi danh xưng của chính mình.');
  const cleanName = String(danhXung || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  if (cleanName.length < 2) throw new Error('Danh xưng quá ngắn.');
  const duplicate = await db.tuocVi.findFirst({ where: { active: true, danhXung: cleanName, id: { not: title.id } } });
  if (duplicate) throw new Error('Danh xưng này đang được người khác sử dụng.');
  return db.tuocVi.update({ where: { id: title.id }, data: { danhXung: cleanName, ghiChu: `${title.ghiChu || ''}\nDanh xưng được đổi bởi ${actor.displayName}.`.trim() } });
}

export async function revokeTitle(titleId, nguoiPhongId, reason, db = prisma) {
  const title = await db.tuocVi.findFirst({ where: { id: titleId, active: true } });
  if (!title) throw new Error('Tước vị không tồn tại hoặc đã được thu hồi.');
  if (title.capBac === 'THIEN_TU') throw new Error('Không thể thu hồi ngôi Thiên tử bằng lệnh phong tước thông thường.');
  return db.$transaction(async (tx) => {
    const updated = await tx.tuocVi.update({ where: { id: title.id }, data: { active: false, thuHoiAt: new Date(), ghiChu: reason || title.ghiChu } });
    const world = await tx.worldState.findUnique({ where: { id: 1 }, select: { ngayHienTai: true } });
    await tx.eventLog.create({ data: { thanhId: title.thanhTrungTamId, loai: 'THU_HOI_TUOC_VI', tieuDe: `Thu hồi ${title.danhXung}`, noiDung: reason, mucDo: 'warning', visibility: 'PUBLIC', ngayTheGioi: world?.ngayHienTai || 1, metadata: { titleId: title.id, targetUserId: title.userId, nguoiPhongId } } });
    return updated;
  });
}
