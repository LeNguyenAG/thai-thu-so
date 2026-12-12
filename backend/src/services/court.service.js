import prisma from '../config/prisma.js';
import { BRIBE_RULES, COURT_OFFICES, OFFICE_GRADE_RULES, courtOfficeDefinition, courtReviewDecision, officeCapacity, officeEligibility, officialMerit, successionDecision } from './court.rules.js';
import { ensureImperialDefaults } from './imperialDefaults.service.js';

const titleRanks = { NAM: 1, TU: 2, BA: 3, HAU: 4, CONG: 5, VUONG: 6, THIEN_TU: 7 };

const parentByOffice = {
  PHIEU_KY: 'DAI_TU_MA', DAI_TUONG_QUAN: 'DAI_TU_MA', BINH_BO: 'DAI_TU_MA', CHINH_DONG: 'BINH_BO', CHINH_TAY: 'BINH_BO', CHINH_NAM: 'BINH_BO', CHINH_BAC: 'BINH_BO', VE_UY: 'DAI_TU_MA', THAI_BOC: 'DAI_TU_MA',
  NGU_SU_DAI_PHU: 'THUA_TUONG', THUONG_THU_LENH: 'THUA_TUONG', TRUNG_THU_LENH: 'THUA_TUONG', HO_BO: 'THUONG_THU_LENH', HINH_BO: 'THUONG_THU_LENH', LAI_BO: 'THUONG_THU_LENH', LE_BO: 'THUONG_THU_LENH', CONG_BO: 'THUONG_THU_LENH',
  DAI_LY_TU: 'HINH_BO', DINH_UY: 'HINH_BO', DAI_TU_NONG: 'HO_BO', THIEU_PHU: 'HO_BO', THAI_THUONG: 'LE_BO', DAI_HONG_LU: 'LE_BO', TONG_CHINH: 'LE_BO', QUANG_LOC_HUAN: 'TU_DO', GIAN_NGHI: 'NGU_SU_DAI_PHU',
  DO_UY: 'BINH_BO', TRUONG_SU: 'LAI_BO', HUYEN_LENH: 'TRUONG_SU', HUYEN_UY: 'DO_UY', CONG_TAO: 'TRUONG_SU', CHU_BO: 'HUYEN_LENH', THU_TA: 'CHU_BO',
};

export async function ensureCourtOffices(db = prisma) {
  await ensureImperialDefaults(db);
  const sovereignOffices = await db.quanChuc.findMany({ where: { trangThai: 'DANG_NHIEM', user: { systemRole: { in: ['KING', 'ADMIN'] } } }, select: { id: true } });
  if (sovereignOffices.length) {
    const ids = sovereignOffices.map((row) => row.id);
    await db.nhiemKyQuanChuc.updateMany({ where: { quanChucId: { in: ids }, ketThucAt: null }, data: { ketThucAt: new Date(), lyDoRoi: 'XOA_XUNG_DOT_VUONG_QUYEN' } });
    await db.quanChuc.updateMany({ where: { id: { in: ids } }, data: { userId: null, tenNguoiGiu: null, trangThai: 'KHUYET', nhiemKyKetThuc: new Date() } });
  }
  const offices = {};
  for (const rule of COURT_OFFICES.filter((row) => row.scope === 'CENTRAL')) {
    offices[rule.ma] = await db.quanChuc.upsert({ where: { ma: rule.ma }, update: { ten: rule.ten, phamCap: rule.phamCap, nganh: rule.nganh, quyenHan: rule.rights, hanMucQuan: rule.hanMucQuan, bongLoc: rule.bongLoc, quyenLuc: rule.quyenLuc }, create: { ma: rule.ma, ten: rule.ten, phamCap: rule.phamCap, nganh: rule.nganh, quyenHan: rule.rights, hanMucQuan: rule.hanMucQuan, bongLoc: rule.bongLoc, quyenLuc: rule.quyenLuc } });
  }
  for (const [ma, parentMa] of Object.entries(parentByOffice)) if (offices[ma] && offices[parentMa] && offices[ma].capTrenId !== offices[parentMa].id) {
    offices[ma] = await db.quanChuc.update({ where: { id: offices[ma].id }, data: { capTrenId: offices[parentMa].id } });
  }
  const localRules = COURT_OFFICES.filter((row) => row.scope === 'CITY' && row.ma !== 'THAI_THU');
  const cities = await db.thanh.findMany({ select: { id: true, ten: true, slug: true } });
  await db.quanChuc.updateMany({ where: { ma: { startsWith: 'THAI_THU_' } }, data: { userId: null, tenNguoiGiu: null, trangThai: 'KHUYET', nhiemKyKetThuc: new Date() } });
  for (const city of cities) {
    const localOffices = {};
    for (const rule of localRules) {
      const parent = localOffices[parentByOffice[rule.ma]] || offices[parentByOffice[rule.ma]] || null;
      localOffices[rule.ma] = await db.quanChuc.upsert({ where: { ma: `${rule.ma}_${city.id}` }, update: { ten: `${rule.ten} ${city.ten}`, phamCap: rule.phamCap, nganh: rule.nganh, thanhId: city.id, capTrenId: parent?.id || null, quyenHan: rule.rights, hanMucQuan: rule.hanMucQuan, bongLoc: rule.bongLoc, quyenLuc: rule.quyenLuc }, create: { ma: `${rule.ma}_${city.id}`, ten: `${rule.ten} ${city.ten}`, phamCap: rule.phamCap, nganh: rule.nganh, thanhId: city.id, capTrenId: parent?.id || null, quyenHan: rule.rights, hanMucQuan: rule.hanMucQuan, bongLoc: rule.bongLoc, quyenLuc: rule.quyenLuc } });
    }
  }
  return db.quanChuc.count();
}

export async function courtCandidates(db = prisma) {
  const [users, talents] = await Promise.all([
    db.user.findMany({ where: { isActive: true, systemRole: { in: ['GOVERNOR', 'OFFICIAL'] } }, include: { assignments: { where: { active: true }, include: { thanh: true } }, tuocViSoHuu: { where: { active: true }, orderBy: { phongAt: 'desc' }, take: 1 } } }),
    db.nhanTai.findMany({ where: { dangSong: true }, include: { thanh: true } }),
  ]);
  const cityIds = users.flatMap((user) => user.assignments.map((row) => row.thanhId));
  const [battles, armies] = cityIds.length ? await Promise.all([
    db.tranDanh.findMany({
      where: { trangThai: 'DA_KET_THUC', OR: [{ thanhTanCongId: { in: cityIds } }, { thanhPhongThuId: { in: cityIds } }] },
      select: { thanhTanCongId: true, thanhPhongThuId: true, ketQua: true },
    }),
    db.daoQuan.findMany({ where: { thanhId: { in: cityIds } }, select: { thanhId: true, soLuong: true, capDo: true, tinhNhue: true } }),
  ]) : [[], []];
  return [
    ...users.map((user) => {
      const governed = new Set(user.assignments.map((row) => row.thanhId));
      const primary = user.assignments.find((row) => row.role === 'GOVERNOR') || user.assignments[0];
      const victories = battles.filter((battle) => battle.ketQua === 'TAN_CONG' ? governed.has(battle.thanhTanCongId) : governed.has(battle.thanhPhongThuId)).length;
      const conquests = battles.filter((battle) => battle.ketQua === 'TAN_CONG' && governed.has(battle.thanhTanCongId)).length;
      const governedCities = user.assignments.map((row) => row.thanh);
      const armyPower = Math.round(armies.filter((row) => governed.has(row.thanhId)).reduce((sum, row) => sum + Number(row.soLuong || 0) * (1 + Number(row.capDo || 1) * .08 + Number(row.tinhNhue || 0) / 250), 0));
      const financialPower = Math.round(governedCities.reduce((sum, city) => sum + Number(city.nganKho || 0) + Number(city.vang || 0) * 120 + Number(city.khoLuong || 0) * .18, 0));
      const influence = governedCities.reduce((sum, city) => sum + Number(city.uyTin || 0) * 5 + Number(city.doPhonVinh || 0) * 4 + Number(city.triAn || 0) * 2, 0);
      return { kind: 'USER', userId: user.id, systemRole: user.systemRole, ten: user.displayName, cityId: primary?.thanhId || null, cityName: primary?.thanh?.ten || null, isGovernor: Boolean(primary), cityPrestige: primary?.thanh?.uyTin || 40, nangLuc: 58, kinhNghiem: (primary?.thanh?.kinhNghiemThanh || 0) + victories * 90 + conquests * 140, danhTieng: (primary?.thanh?.doPhonVinh || 40) + victories * 4, trungThanh: 68, giaToc: user.displayName.split(' ')[0], titleRank: titleRanks[user.tuocViSoHuu[0]?.capBac] || 0, danhXung: user.tuocViSoHuu[0]?.danhXung || null, victories, conquests, armyPower, financialPower, territoryCount: governed.size, influence, quanSu: 48 + victories * 5 + conquests * 8 + Math.min(35, Math.round(Math.sqrt(armyPower) / 5)), hanhChinh: Math.round(((primary?.thanh?.uyTin || 40) + (primary?.thanh?.doPhonVinh || 40) + (primary?.thanh?.triAn || 50)) / 3) };
    }),
    ...talents.map((talent) => ({ kind: 'TALENT', talentId: talent.id, ten: talent.ten, cityId: talent.thanhId, cityPrestige: talent.thanh?.uyTin || 40, nangLuc: talent.nangLuc, kinhNghiem: talent.kinhNghiem, danhTieng: talent.danhTieng, trungThanh: talent.trungThanh, giaToc: talent.ten.split(' ')[0], loai: talent.loai })),
  ];
}

function branchFit(office, candidate) {
  if (office.nganh === 'QUAN_SU') return candidate.loai === 'QUAN_HUNG' ? 180 : candidate.kind === 'USER' ? 45 + Number(candidate.quanSu || 0) : 0;
  if (['HANH_CHINH', 'TAI_CHINH', 'TU_PHAP', 'GIAM_SAT', 'LE_NGHI', 'DAN_CHINH', 'CONG_TRINH'].includes(office.nganh)) return candidate.loai === 'QUAN_VAN' || candidate.loai === 'HOC_GIA' ? 160 : candidate.kind === 'USER' ? 45 + Number(candidate.hanhChinh || 0) : 0;
  return 35;
}

export async function appointOfficial(officeId, candidate, { reason = 'HE_THONG_KHAO_CONG', price = 0, hereditary = false, ngayTheGioi = 1, paymentCityId = null, paymentCurrency = null, paymentAmount = 0 } = {}, db = prisma) {
  const office = await db.quanChuc.findUnique({ where: { id: Number(officeId) } });
  if (!office) throw new Error('Không tìm thấy chức quan.');
  const previous = office.tenNguoiGiu;
  return db.$transaction(async (tx) => {
    if (candidate.userId) {
      const previousOffices = await tx.quanChuc.findMany({ where: { userId: candidate.userId, trangThai: 'DANG_NHIEM', id: { not: office.id } }, select: { id: true } });
      if (previousOffices.length) {
        const ids = previousOffices.map((row) => row.id);
        await tx.nhiemKyQuanChuc.updateMany({ where: { quanChucId: { in: ids }, ketThucAt: null }, data: { ketThucAt: new Date(), lyDoRoi: 'THANG_CHUYEN' } });
        await tx.quanChuc.updateMany({ where: { id: { in: ids } }, data: { userId: null, tenNguoiGiu: null, trangThai: 'KHUYET', nhiemKyKetThuc: new Date() } });
      }
    }
    if (paymentCityId && paymentCurrency && Number(paymentAmount) > 0) {
      const field = paymentCurrency === 'VANG' ? 'vang' : 'nganKho';
      const paid = await tx.thanh.updateMany({ where: { id: Number(paymentCityId), [field]: { gte: Number(paymentAmount) } }, data: { [field]: { decrement: Number(paymentAmount) } } });
      if (paid.count !== 1) throw new Error(`Không đủ ${paymentCurrency === 'VANG' ? 'vàng' : 'bạc'} để lo lót.`);
    }
    await tx.nhiemKyQuanChuc.updateMany({ where: { quanChucId: office.id, ketThucAt: null }, data: { ketThucAt: new Date(), lyDoRoi: previous ? reason === 'AM_SAT_TRANH_QUYEN' ? 'BI_AM_SAT' : 'THAY_NGUOI' : 'KHUYET' } });
    const updated = await tx.quanChuc.update({ where: { id: office.id }, data: { userId: candidate.userId || null, thanhId: candidate.cityId || office.thanhId, tenNguoiGiu: candidate.ten, giaToc: candidate.giaToc || null, chaTruyenConNoi: hereditary, trangThai: 'DANG_NHIEM', nhiemKyBatDau: new Date(), nhiemKyKetThuc: null, thanhTich: Math.round(officialMerit(candidate)), taiSanRieng: { increment: Math.max(0, Number(price)) }, thamNhung: { increment: reason === 'MUA_QUAN' ? Math.min(100, Math.ceil(Number(price) / 1000)) : 0 }, metadata: { talentId: candidate.talentId || null, appointedBy: reason, appointedYear: Number(ngayTheGioi) || 1, victories: candidate.victories || 0, conquests: candidate.conquests || 0 } } });
    await tx.nhiemKyQuanChuc.create({ data: { quanChucId: office.id, tenNguoi: candidate.ten, userId: candidate.userId || null, lyDoNhan: reason, giaMuaBan: Math.max(0, Number(price)), metadata: { talentId: candidate.talentId || null, previous, paymentCurrency, paymentAmount } } });
    await tx.eventLog.create({ data: { thanhId: candidate.cityId || office.thanhId, loai: 'BO_NHIEM_QUAN_CHUC', tieuDe: `${candidate.ten} giữ chức ${office.ten}`, noiDung: `${reason === 'MUA_QUAN' ? `Đã vận động và chi ${Number(price).toLocaleString('vi-VN')} bạc để mua ảnh hưởng.` : reason === 'CHA_TRUYEN_CON_NOI' ? 'Kế nhiệm theo gia tộc nhưng vẫn qua chấm điểm năng lực.' : reason === 'AM_SAT_TRANH_QUYEN' ? `Người giữ chức trước là ${previous || 'khuyết danh'} bị ám sát trong cuộc tranh quyền; triều đình phải công nhận người thắng thế.` : 'Hệ thống khảo công, năng lực, danh tiếng và trung thành rồi tự bổ nhiệm.'}`, mucDo: ['MUA_QUAN', 'AM_SAT_TRANH_QUYEN'].includes(reason) ? 'warning' : 'success', visibility: 'PUBLIC', ngayTheGioi, metadata: { officeId: office.id, userId: candidate.userId || null, talentId: candidate.talentId || null, reason, previous } } });
    return updated;
  });
}

export async function processCourtWorld(ngayTheGioi = 1, db = prisma) {
  await ensureCourtOffices(db);
  const [offices, candidates] = await Promise.all([
    db.quanChuc.findMany({ where: { NOT: { ma: { startsWith: 'THAI_THU_' } } }, orderBy: [{ phamCap: 'asc' }, { id: 'asc' }] }),
    courtCandidates(db),
  ]);
  let appointed = 0; let reviewed = 0; const changes = [];
  const payrollRows = offices.filter((row) => row.trangThai === 'DANG_NHIEM' && row.tenNguoiGiu).map((row) => ({ id: row.id, amount: Math.max(1, Math.floor(row.bongLoc / 24)) }));
  const world = await db.worldState.findUnique({ where: { id: 1 }, select: { quocKho: true } });
  const payroll = Math.min(Number(world?.quocKho || 0), payrollRows.reduce((sum, row) => sum + row.amount, 0));
  if (payroll > 0) {
    let remaining = payroll;
    const payments = payrollRows.map((row) => { const amount = Math.min(row.amount, remaining); remaining -= amount; return { ...row, amount }; }).filter((row) => row.amount > 0);
    await db.$transaction([
      db.worldState.update({ where: { id: 1 }, data: { quocKho: { decrement: payroll } } }),
      ...payments.map((row) => db.quanChuc.update({ where: { id: row.id }, data: { taiSanRieng: { increment: row.amount } } })),
    ]);
  }
  const occupiedUsers = new Set(offices.filter((row) => row.trangThai === 'DANG_NHIEM' && row.userId).map((row) => row.userId));
  const occupiedTalents = new Set(offices.filter((row) => row.trangThai === 'DANG_NHIEM' && row.metadata?.talentId).map((row) => Number(row.metadata.talentId)));
  for (const office of offices.filter((row) => row.trangThai !== 'DANG_NHIEM' || !row.tenNguoiGiu)) {
    let pool = candidates.filter((candidate) => (!candidate.userId || !occupiedUsers.has(candidate.userId)) && (!candidate.talentId || !occupiedTalents.has(candidate.talentId)));
    if (office.thanhId) pool = pool.filter((candidate) => candidate.cityId === office.thanhId);
    const selected = pool.map((candidate) => ({ candidate, eligibility: officeEligibility(office, candidate), score: officialMerit(candidate) + branchFit(office, candidate) + Number(candidate.titleRank || 0) * 85 })).filter((row) => row.eligibility.baseQualified).sort((a, b) => b.score - a.score)[0];
    if (!selected) continue;
    await appointOfficial(office.id, selected.candidate, { ngayTheGioi }, db);
    if (selected.candidate.userId) occupiedUsers.add(selected.candidate.userId);
    if (selected.candidate.talentId) occupiedTalents.add(selected.candidate.talentId);
    appointed += 1;
  }
  const current = offices.filter((row) => row.trangThai === 'DANG_NHIEM' && row.tenNguoiGiu);
  const central = current.filter((row) => !row.thanhId || row.phamCap <= 4);
  const local = current.filter((row) => row.thanhId && row.phamCap > 4);
  const localSlice = local.filter((_, index) => index % 7 === Math.abs(Number(ngayTheGioi) || 1) % 7);
  for (const office of [...central, ...localSlice]) {
    let pool = candidates.filter((candidate) => office.phamCap <= 4 || !office.thanhId || candidate.cityId === office.thanhId);
    const incumbent = pool.find((candidate) => candidate.userId ? candidate.userId === office.userId : Number(candidate.talentId) === Number(office.metadata?.talentId));
    const incumbentScore = incumbent ? officialMerit(incumbent) + branchFit(office, incumbent) + Number(incumbent.titleRank || 0) * 85 : Number(office.thanhTich || 0);
    await db.quanChuc.update({ where: { id: office.id }, data: { thanhTich: Math.round(incumbentScore), metadata: { ...(office.metadata || {}), lastReviewedYear: Number(ngayTheGioi) || 1, victories: incumbent?.victories || 0, conquests: incumbent?.conquests || 0 } } });
    reviewed += 1;
    pool = pool.filter((candidate) => candidate.ten !== office.tenNguoiGiu && (!candidate.userId || !occupiedUsers.has(candidate.userId)) && (!candidate.talentId || !occupiedTalents.has(candidate.talentId)) && officeEligibility(office, candidate).baseQualified);
    const result = successionDecision(office, pool, 0);
    if (!result) continue;
    const appointedYear = Number(office.metadata?.appointedYear || Math.max(1, Number(ngayTheGioi) - 4));
    const decision = courtReviewDecision({ incumbentScore, challengerScore: result.score + branchFit(office, result.candidate) + Number(result.candidate.titleRank || 0) * 85, yearsInOffice: Math.max(0, Number(ngayTheGioi) - appointedYear), corruption: office.thamNhung });
    if (!incumbent || decision.replace) {
      const reason = office.chaTruyenConNoi && result.candidate.giaToc === office.giaToc ? 'CHA_TRUYEN_CON_NOI' : 'HE_THONG_KHAO_CONG';
      await appointOfficial(office.id, result.candidate, { reason, hereditary: reason === 'CHA_TRUYEN_CON_NOI', ngayTheGioi }, db);
      if (result.candidate.userId) occupiedUsers.add(result.candidate.userId);
      if (result.candidate.talentId) occupiedTalents.add(result.candidate.talentId);
      changes.push({ officeId: office.id, office: office.ten, previous: office.tenNguoiGiu, successor: result.candidate.ten, reason });
    }
  }
  return { appointed, reviewed, changed: changes.length, changes, payroll, total: offices.length };
}

export async function courtDirectory(db = prisma) {
  await ensureCourtOffices(db);
  const rows = await db.quanChuc.findMany({ where: { NOT: { ma: { startsWith: 'THAI_THU_' } } }, include: { thanh: { select: { id: true, ten: true, tenThaiThu: true } }, user: { select: { id: true, displayName: true, tuocViSoHuu: { where: { active: true }, orderBy: { phongAt: 'desc' }, take: 1 } } }, capTren: { select: { id: true, ten: true, tenNguoiGiu: true } }, capDuoi: { select: { id: true, ten: true, tenNguoiGiu: true, phamCap: true } }, lichSu: { orderBy: { batDauAt: 'desc' }, take: 5 } }, orderBy: [{ phamCap: 'asc' }, { nganh: 'asc' }, { ten: 'asc' }] });
  return rows.map((row) => ({ ...row, tuocVi: row.user?.tuocViSoHuu?.[0] || null, definition: courtOfficeDefinition(row), hanMucQuanHieuLuc: officeCapacity(row.hanMucQuan, titleRanks[row.user?.tuocViSoHuu?.[0]?.capBac] || 0, row.thanhTich) }));
}

const courtListRelations = {
  thanh: { select: { id: true, ten: true, tenThaiThu: true } },
  user: { select: { id: true, displayName: true, tuocViSoHuu: { where: { active: true }, orderBy: { phongAt: 'desc' }, take: 1 } } },
  capTren: { select: { id: true, ten: true, tenNguoiGiu: true } },
  _count: { select: { capDuoi: true, lichSu: true } },
};

const courtListSelect = {
  id: true, ma: true, ten: true, phamCap: true, nganh: true, userId: true, thanhId: true,
  tenNguoiGiu: true, trangThai: true, quyenLuc: true, hanMucQuan: true, bongLoc: true, thanhTich: true, updatedAt: true,
  ...courtListRelations,
};

function presentCourtOffice(row) {
  const title = row.user?.tuocViSoHuu?.[0] || null;
  return { ...row, tuocVi: title, definition: courtOfficeDefinition(row), hanMucQuanHieuLuc: officeCapacity(row.hanMucQuan, titleRanks[title?.capBac] || 0, row.thanhTich) };
}

export async function courtDirectoryPage({ cursor = null, limit = 10, search = '', cityId = null, branch = '', grade = null, sort = 'RANK_ASC' } = {}, db = prisma) {
  if (await db.quanChuc.count() === 0) await ensureCourtOffices(db);
  const take = Math.max(4, Math.min(20, Number(limit) || 10));
  const keyword = String(search || '').trim();
  const where = {
    NOT: { ma: { startsWith: 'THAI_THU_' } },
    ...(cityId ? { thanhId: Number(cityId) } : {}),
    ...(branch ? { nganh: String(branch) } : {}),
    ...(grade ? { phamCap: Number(grade) } : {}),
    ...(keyword ? { OR: [{ ten: { contains: keyword } }, { tenNguoiGiu: { contains: keyword } }, { user: { displayName: { contains: keyword } } }, { thanh: { OR: [{ ten: { contains: keyword } }, { tenThaiThu: { contains: keyword } }] } }] } : {}),
  };
  const orderMap = {
    RANK_ASC: [{ phamCap: 'asc' }, { quyenLuc: 'desc' }, { id: 'asc' }], RANK_DESC: [{ phamCap: 'desc' }, { id: 'asc' }],
    SALARY_DESC: [{ bongLoc: 'desc' }, { phamCap: 'asc' }, { id: 'asc' }], POWER_DESC: [{ quyenLuc: 'desc' }, { phamCap: 'asc' }, { id: 'asc' }],
    MERIT_DESC: [{ thanhTich: 'desc' }, { phamCap: 'asc' }, { id: 'asc' }], NAME_ASC: [{ ten: 'asc' }, { id: 'asc' }],
  };
  const rows = await db.quanChuc.findMany({
    ...(cursor ? { cursor: { id: Number(cursor) }, skip: 1 } : {}),
    where,
    select: courtListSelect,
    orderBy: orderMap[sort] || orderMap.RANK_ASC,
    take: take + 1,
  });
  const hasMore = rows.length > take;
  const page = rows.slice(0, take);
  const total = await db.quanChuc.count({ where });
  return { offices: page.map(presentCourtOffice), nextCursor: hasMore ? page.at(-1)?.id || null : null, hasMore, total };
}

export async function governorDirectory(db = prisma) {
  const rows = await db.thanhAssignment.findMany({
    where: { active: true, role: 'GOVERNOR' },
    include: {
      thanh: { select: { id: true, ten: true, slug: true, chau: true, uyTin: true, doPhonVinh: true, mauDanhDau: true } },
      user: { select: {
        id: true, displayName: true, systemRole: true,
        tuocViSoHuu: { where: { active: true }, orderBy: { phongAt: 'desc' }, take: 1 },
        quanChuc: { where: { trangThai: 'DANG_NHIEM', NOT: { ma: { startsWith: 'THAI_THU_' } } }, select: { id: true, ten: true, phamCap: true, nganh: true, bongLoc: true }, take: 1 },
      } },
    },
    orderBy: [{ thanh: { ten: 'asc' } }, { claimedAt: 'asc' }],
  });
  return rows.map((row) => ({ userId: row.userId, cityId: row.thanhId, ten: row.user.displayName, systemRole: row.user.systemRole, city: row.thanh, title: row.user.tuocViSoHuu[0] || null, office: row.user.quanChuc[0] || null, territorialRole: row.user.systemRole === 'KING' ? 'Vua kiêm người đứng đầu thành' : 'Thái thú · người đứng đầu thành' }));
}

export async function courtOfficeDetail(officeId, db = prisma) {
  const row = await db.quanChuc.findUnique({
    where: { id: Number(officeId) },
    include: {
      ...courtListRelations,
      capDuoi: { select: { id: true, ten: true, tenNguoiGiu: true, phamCap: true }, orderBy: [{ phamCap: 'asc' }, { id: 'asc' }] },
      lichSu: { orderBy: { batDauAt: 'desc' }, take: 5 },
    },
  });
  return row ? presentCourtOffice(row) : null;
}

export async function manualAppointOfficial({ officeId, userId, talentId, hereditary = false, actorId, ngayTheGioi = 1 }, db = prisma) {
  let candidate;
  if (userId) {
    const user = await db.user.findUnique({ where: { id: userId }, include: { assignments: { where: { active: true }, include: { thanh: true } } } });
    if (!user) throw new Error('Không tìm thấy người chơi.');
    if (['KING', 'ADMIN'].includes(user.systemRole)) throw new Error('Vua và Quản trò không thuộc ngạch quan lại để bổ nhiệm vào chức triều đình.');
    candidate = { userId: user.id, ten: user.displayName, cityId: user.assignments[0]?.thanhId || null, cityPrestige: user.assignments[0]?.thanh?.uyTin || 50, nangLuc: 65, kinhNghiem: user.assignments[0]?.thanh?.kinhNghiemThanh || 0, danhTieng: user.assignments[0]?.thanh?.doPhonVinh || 50, trungThanh: 70, giaToc: user.displayName.split(' ')[0] };
  } else {
    const talent = await db.nhanTai.findUnique({ where: { id: Number(talentId) } });
    if (!talent || !talent.dangSong) throw new Error('Không tìm thấy nhân tài còn sống.');
    candidate = { talentId: talent.id, ten: talent.ten, cityId: talent.thanhId, nangLuc: talent.nangLuc, kinhNghiem: talent.kinhNghiem, danhTieng: talent.danhTieng, trungThanh: talent.trungThanh, giaToc: talent.ten.split(' ')[0] };
  }
  const result = await appointOfficial(officeId, candidate, { reason: 'THIEN_TU_BO_NHIEM', hereditary, ngayTheGioi }, db);
  await db.adminAuditLog.create({ data: { userId: actorId, hanhDong: 'BO_NHIEM_QUAN_CHUC', doiTuong: 'QuanChuc', doiTuongId: String(officeId), chiTiet: { userId, talentId, hereditary } } }).catch(() => {});
  return result;
}

export async function officialCommandLimit(user, city, db = prisma) {
  if (['KING', 'ADMIN'].includes(user?.systemRole)) return Number.MAX_SAFE_INTEGER;
  const base = 10000 + Number(city?.capDoThanh || 1) * 500;
  const offices = await db.quanChuc.findMany({ where: { userId: user?.id, trangThai: 'DANG_NHIEM' }, select: { hanMucQuan: true, thanhTich: true } });
  const title = user?.tuocViSoHuu?.[0];
  const rank = titleRanks[title?.capBac] || 0;
  return Math.max(base, ...offices.map((office) => officeCapacity(office.hanMucQuan, rank, office.thanhTich)));
}

export function courtSystemCatalog() {
  return { grades: OFFICE_GRADE_RULES, bribeRules: BRIBE_RULES, offices: COURT_OFFICES.filter((row) => row.ma !== 'THAI_THU').map((row) => ({ ...row, definition: courtOfficeDefinition(row) })), reviewCadence: 'Khảo công diễn ra mỗi năm thế giới; nhiệm kỳ, thành tích, tham nhũng và ứng viên mạnh hơn có thể làm chức vụ đổi chủ.', territorialRoles: { GOVERNOR: 'Thái thú/người đứng đầu thành — tách khỏi quan chế', KING: 'Vua/người đứng đầu triều — không thuộc ngạch quan lại' } };
}

export async function buildCourtForecast({ userId = null } = {}, db = prisma) {
  await ensureCourtOffices(db);
  const [world, offices, candidates, incumbencies] = await Promise.all([
    db.worldState.findUnique({ where: { id: 1 }, select: { ngayHienTai: true } }),
    db.quanChuc.findMany({ where: { NOT: { ma: { startsWith: 'THAI_THU_' } } }, select: { id: true, ma: true, ten: true, phamCap: true, nganh: true, thanhId: true, tenNguoiGiu: true }, orderBy: [{ phamCap: 'asc' }, { id: 'asc' }] }),
    courtCandidates(db),
    db.quanChuc.findMany({ where: { trangThai: 'DANG_NHIEM', NOT: { ma: { startsWith: 'THAI_THU_' } }, OR: [{ userId: { not: null } }, { tenNguoiGiu: { not: null } }] }, select: { userId: true, tenNguoiGiu: true, ten: true, phamCap: true } }),
  ]);
  const rows = candidates.map((candidate) => {
    const choices = offices.filter((office) => !office.thanhId || office.thanhId === candidate.cityId).map((office) => ({ office, eligibility: officeEligibility(office, candidate), fit: branchFit(office, candidate) })).filter((row) => row.eligibility.baseQualified || row.eligibility.canLobby).sort((a, b) => a.office.phamCap - b.office.phamCap || Number(b.eligibility.baseQualified) - Number(a.eligibility.baseQualified) || b.fit - a.fit);
    const recommended = choices[0] || null;
    const current = incumbencies.find((row) => candidate.userId ? row.userId === candidate.userId : row.tenNguoiGiu === candidate.ten);
    const waitYears = recommended ? Math.max(1, Math.ceil(Math.max(0, recommended.eligibility.missing.merit) / 180) + Math.max(0, Number(current?.phamCap || 9) - Number(recommended.office.phamCap) - 1)) : null;
    return { kind: candidate.kind, userId: candidate.userId || null, talentId: candidate.talentId || null, ten: candidate.ten, cityName: candidate.cityName || candidate.thanh?.ten || null, isGovernor: Boolean(candidate.isGovernor), danhXung: candidate.danhXung || null, merit: Math.round(officialMerit(candidate)), victories: candidate.victories || 0, conquests: candidate.conquests || 0, armyPower: candidate.armyPower || 0, financialPower: candidate.financialPower || 0, territoryCount: candidate.territoryCount || 0, influence: candidate.influence || 0, currentOffice: current?.ten || null, currentGrade: current?.phamCap || null, expectedYear: recommended ? Number(world?.ngayHienTai || 1) + waitYears : null, recommendedOffice: recommended ? { id: recommended.office.id, ten: recommended.office.ten, phamCap: recommended.office.phamCap, nganh: recommended.office.nganh, qualified: recommended.eligibility.baseQualified, canLobby: recommended.eligibility.canLobby, minimumSilver: recommended.eligibility.minimumSilver, missing: recommended.eligibility.missing } : null };
  }).sort((a, b) => b.merit - a.merit);
  return { nextYear: Number(world?.ngayHienTai || 1) + 1, candidates: rows.slice(0, 30), ownCandidate: userId ? rows.find((row) => row.userId === userId) || null : null, system: courtSystemCatalog() };
}

export async function lobbyForOffice({ officeId, userId, currency = 'BAC', amount = 0, ngayTheGioi = 1 }, db = prisma) {
  await ensureCourtOffices(db);
  const [office, allCandidates] = await Promise.all([db.quanChuc.findUnique({ where: { id: Number(officeId) }, include: { thanh: { select: { slug: true, ten: true } } } }), courtCandidates(db)]);
  if (!office) throw new Error('Không tìm thấy chức quan muốn vận động.');
  if (office.thanh?.slug === 'tuong-duong' && office.ma.startsWith('THAI_THU_')) throw new Error('Thái thú Tương Dương mặc định là Thiên tử, không thể mua chức.');
  const candidate = allCandidates.find((row) => row.userId === userId);
  if (!candidate) throw new Error('Bạn chưa có thành hoặc hồ sơ công trạng để ứng cử.');
  if (candidate.systemRole === 'KING') throw new Error('Thiên tử đã ở ngôi cao nhất, không tham gia mua quan.');
  if (office.thanhId && office.thanhId !== candidate.cityId) throw new Error('Chức địa phương chỉ nhận ứng viên đang phục vụ tại chính thành đó.');
  const paymentAmount = Math.max(0, Math.floor(Number(amount) || 0));
  const silverEquivalent = currency === 'VANG' ? paymentAmount * BRIBE_RULES.goldSilverValue : paymentAmount;
  const eligibility = officeEligibility(office, candidate, silverEquivalent);
  if (!eligibility.canLobby) throw new Error('Thiếu chiến công, tước vị hoặc nền công lao tối thiểu; tiền không thể bù các điều kiện cứng này.');
  if (!eligibility.qualified) throw new Error(`Chưa đủ ảnh hưởng. Cần tối thiểu ${eligibility.minimumSilver.toLocaleString('vi-VN')} bạc tương đương.`);
  const updated = await appointOfficial(office.id, candidate, { reason: 'MUA_QUAN', price: silverEquivalent, ngayTheGioi, paymentCityId: candidate.cityId, paymentCurrency: currency, paymentAmount }, db);
  return { office: updated, eligibility, paid: { currency, amount: paymentAmount, silverEquivalent }, corruptionAdded: Math.min(100, Math.ceil(silverEquivalent / 1000)) };
}
