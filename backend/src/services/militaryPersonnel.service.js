import prisma from '../config/prisma.js';
import { classifyRelation, evaluateWarlordThreat, politicalRisk, relationCoordination, treatmentPlan } from './militaryPersonnel.rules.js';

const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(Number(value) || 0)));
const pairIds = (a, b) => Number(a) < Number(b) ? [Number(a), Number(b)] : [Number(b), Number(a)];

function seededPair(a, b) {
  const seed = (Number(a) * 73 + Number(b) * 131) % 101;
  const closeness = clamp(seed - 45, -45, 55);
  const trust = clamp(42 + (seed * 7) % 37, 30, 79);
  const rivalry = clamp(((Number(a) + Number(b)) * 17) % 48, 0, 48);
  return { closeness, trust, rivalry, type: classifyRelation({ closeness, trust, rivalry }) };
}

export async function ensureGeneralRelations(cityId, db = prisma) {
  const generals = await db.tuongLinh.findMany({ where: { thanhId: Number(cityId), dangSong: true }, select: { id: true, ten: true } });
  if (generals.length < 2) return [];
  const existing = await db.quanHeTuongLinh.findMany({ where: { thanhId: Number(cityId) } });
  const keys = new Set(existing.map((row) => `${row.tuongAId}:${row.tuongBId}`));
  const creates = [];
  for (let i = 0; i < generals.length; i += 1) for (let j = i + 1; j < generals.length; j += 1) {
    const [tuongAId, tuongBId] = pairIds(generals[i].id, generals[j].id);
    if (keys.has(`${tuongAId}:${tuongBId}`)) continue;
    const relation = seededPair(tuongAId, tuongBId);
    creates.push({ thanhId: Number(cityId), tuongAId, tuongBId, loai: relation.type, thanThiet: relation.closeness, tinCay: relation.trust, canhTranh: relation.rivalry, lyDo: 'Quan hệ hình thành từ thời gian cùng phục vụ trong quân.' });
  }
  if (creates.length) await db.quanHeTuongLinh.createMany({ data: creates, skipDuplicates: true });
  return db.quanHeTuongLinh.findMany({ where: { thanhId: Number(cityId) }, include: { tuongA: { select: { id: true, ten: true } }, tuongB: { select: { id: true, ten: true } } }, orderBy: [{ loai: 'asc' }, { updatedAt: 'desc' }] });
}

export async function generalPolitics(cityId, db = prisma) {
  const [relations, generals, armies, corpsList] = await Promise.all([
    ensureGeneralRelations(cityId, db),
    db.tuongLinh.findMany({ where: { thanhId: Number(cityId) }, orderBy: [{ dangSong: 'desc' }, { thongLinh: 'desc' }] }),
    db.daoQuan.findMany({ where: { thanhId: Number(cityId) }, select: { soLuong: true } }),
    db.quanDoan.findMany({ where: { thanhId: Number(cityId) }, select: { chuTuongId: true, bienChe: { select: { soLuong: true } } } }),
  ]);
  const totalCityArmy = armies.reduce((sum, row) => sum + Number(row.soLuong || 0), 0);
  const troopsByGeneral = new Map();
  for (const corps of corpsList) {
    if (!corps.chuTuongId) continue;
    const sum = corps.bienChe.reduce((acc, row) => acc + Number(row.soLuong || 0), 0);
    troopsByGeneral.set(corps.chuTuongId, (troopsByGeneral.get(corps.chuTuongId) || 0) + sum);
  }
  const topLivingId = generals.find((row) => row.dangSong)?.id || null;
  return generals.map((general) => {
    const ownRelations = relations.filter((row) => row.tuongAId === general.id || row.tuongBId === general.id);
    const risk = politicalRisk(general, ownRelations);
    const warlordThreat = evaluateWarlordThreat(general, {
      totalCityArmy,
      commandedTroops: troopsByGeneral.get(general.id) || 0,
      isTopCommander: general.id === topLivingId,
      relations: ownRelations,
    });
    return { ...general, politicalRisk: risk, warlordThreat, relations: ownRelations };
  });
}

export function medicalLevel(buildings = []) {
  return buildings.reduce((sum, row) => sum + (row.loai === 'Y_VIEN' ? row.capDo * 2 : row.loai === 'Y_QUAN' ? row.capDo : row.loai === 'THAO_DUOC_VIEN' ? Math.ceil(row.capDo / 2) : 0), 0);
}

async function treatCityWounded(tx, city, { urgent = false, passive = false, armyId = null, ngayTheGioi = city.ngayHienTai || 1 } = {}) {
  const medicine = city.taiNguyen.find((row) => row.loai === 'DUOC_LIEU');
  const rows = city.daoQuan.filter((row) => row.thuongBinh > 0 && (!armyId || row.id === Number(armyId)));
  let medicineLeft = Number(medicine?.soLuong || 0); let foodLeft = Number(city.khoLuong || 0); let silverLeft = Number(city.nganKho || 0);
  const level = medicalLevel(city.congTrinh); const totals = { treated: 0, recovered: 0, died: 0, remaining: rows.reduce((sum, row) => sum + row.thuongBinh, 0), medicineUsed: 0, foodUsed: 0, silverUsed: 0 };
  for (const row of rows) {
    const plan = treatmentPlan({ wounded: row.thuongBinh, medicalLevel: level, medicineAvailable: medicineLeft, foodAvailable: foodLeft, silverAvailable: silverLeft, urgent, passive });
    if (!plan.treated && !plan.died) continue;
    medicineLeft -= plan.medicineUsed; foodLeft -= plan.foodUsed; silverLeft -= plan.silverUsed;
    totals.treated += plan.treated; totals.recovered += plan.recovered; totals.died += plan.died; totals.medicineUsed += plan.medicineUsed; totals.foodUsed += plan.foodUsed; totals.silverUsed += plan.silverUsed;
    await tx.daoQuan.update({ where: { id: row.id }, data: { thuongBinh: { decrement: plan.recovered + plan.died }, soLuong: { increment: plan.recovered }, tuTranTichLuy: { increment: plan.died }, siKhi: { increment: plan.recovered ? 1 : 0 } } });
    await tx.nhatKyQuanNgu.create({ data: { thanhId: city.id, daoQuanId: row.id, loai: 'DIEU_TRI_THUONG_BINH', noiDung: `${plan.recovered.toLocaleString('vi-VN')} quân ${row.binhChung} hồi phục, ${plan.died.toLocaleString('vi-VN')} người không qua khỏi.`, bienDong: plan, ngayTheGioi } });
  }
  totals.remaining = Math.max(0, totals.remaining - totals.recovered - totals.died);
  if (totals.medicineUsed && medicine) await tx.thanhTaiNguyen.update({ where: { id: medicine.id }, data: { soLuong: { decrement: totals.medicineUsed } } });
  if (totals.foodUsed || totals.silverUsed) await tx.thanh.update({ where: { id: city.id }, data: { khoLuong: { decrement: totals.foodUsed }, nganKho: { decrement: totals.silverUsed } } });
  return { ...totals, medicalLevel: level, urgent };
}

export async function treatWounded({ cityId, armyId = null, urgent = false }, db = prisma) {
  return db.$transaction(async (tx) => {
    const city = await tx.thanh.findUnique({ where: { id: Number(cityId) }, include: { daoQuan: true, congTrinh: true, taiNguyen: true } });
    if (!city) throw new Error('Không tìm thấy thành.');
    return treatCityWounded(tx, city, { armyId, urgent });
  });
}

export async function processWoundedRecovery(ngayTheGioi, db = prisma) {
  const cities = await db.thanh.findMany({ where: { daoQuan: { some: { thuongBinh: { gt: 0 } } } }, include: { daoQuan: true, congTrinh: true, taiNguyen: true } });
  const total = { cities: 0, recovered: 0, died: 0, remaining: 0 };
  for (const city of cities) {
    const result = await db.$transaction((tx) => treatCityWounded(tx, city, { urgent: false, passive: true, ngayTheGioi }));
    total.cities += 1; total.recovered += result.recovered; total.died += result.died; total.remaining += result.remaining;
  }
  return total;
}

export async function manageGeneral({ cityId, generalId, action, actor = 'Triều đình' }, db = prisma) {
  const actions = {
    KHEN_THUONG: { silver: 700, loyalty: 7, ambition: 2, prestige: 5, text: 'ban thưởng chiến công' },
    BAN_BAC: { silver: 1800, loyalty: 12, ambition: 4, prestige: 3, text: 'ban bạc phủ dụ' },
    CANH_CAO: { silver: 0, loyalty: -5, ambition: -7, prestige: -4, text: 'cảnh cáo trước quân môn' },
    GIAO_BINH_QUYEN: { silver: 350, loyalty: 4, ambition: 7, prestige: 9, text: 'giao thêm binh quyền' },
    THU_BINH_QUYEN: { silver: 0, loyalty: -8, ambition: -5, prestige: -12, text: 'thu bớt binh quyền' },
  };
  const policy = actions[action]; if (!policy) throw new Error('Mệnh lệnh đối với tướng không hợp lệ.');
  return db.$transaction(async (tx) => {
    const [city, general] = await Promise.all([tx.thanh.findUnique({ where: { id: Number(cityId) } }), tx.tuongLinh.findUnique({ where: { id: Number(generalId) } })]);
    if (!city || !general || general.thanhId !== city.id || !general.dangSong) throw new Error('Tướng không thuộc thành hoặc không còn tại ngũ.');
    if (city.nganKho < policy.silver) throw new Error(`Cần ${policy.silver.toLocaleString('vi-VN')} bạc trong ngân khố.`);
    if (policy.silver) await tx.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: policy.silver } } });
    const updated = await tx.tuongLinh.update({ where: { id: general.id }, data: { trungThanh: clamp(general.trungThanh + policy.loyalty), thamVong: clamp(general.thamVong + policy.ambition), uyTinQuanDoi: clamp(general.uyTinQuanDoi + policy.prestige) } });
    await tx.nhatKyQuanNgu.create({ data: { thanhId: city.id, tuongLinhId: general.id, loai: `TUONG_${action}`, noiDung: `${actor} ${policy.text} cho ${general.ten}. Trung thành ${updated.trungThanh}, tham vọng ${updated.thamVong}, uy tín quân đội ${updated.uyTinQuanDoi}.`, bienDong: { action, silver: policy.silver, loyalty: policy.loyalty, ambition: policy.ambition, prestige: policy.prestige }, ngayTheGioi: city.ngayHienTai } });
    return { general: updated, cost: policy.silver };
  });
}

export async function processGeneralPoliticsWorld(ngayTheGioi, db = prisma) {
  const candidates = await db.tuongLinh.findMany({
    where: { dangSong: true, trungThanh: { lte: 45 }, thamVong: { gte: 55 } },
    include: {
      thanh: {
        include: {
          daoQuan: true,
          quanDoan: { include: { bienChe: { select: { soLuong: true } } } },
          tuongLinh: { where: { dangSong: true }, orderBy: { thongLinh: 'desc' }, take: 1, select: { id: true } },
        },
      },
    },
    take: 40,
  });
  let warnings = 0; let appeased = 0; let mutinies = 0;
  for (const general of candidates) {
    const city = general.thanh;
    if (!city) continue;
    const totalCityArmy = city.daoQuan.reduce((sum, row) => sum + Number(row.soLuong || 0), 0);
    if (totalCityArmy < 200) continue;
    const commandedTroops = city.quanDoan.filter((c) => c.chuTuongId === general.id).reduce((sum, c) => sum + c.bienChe.reduce((acc, b) => acc + Number(b.soLuong || 0), 0), 0);
    const relations = await db.quanHeTuongLinh.findMany({ where: { thanhId: city.id, OR: [{ tuongAId: general.id }, { tuongBId: general.id }] } });
    const threat = evaluateWarlordThreat(general, { totalCityArmy, commandedTroops, isTopCommander: city.tuongLinh?.[0]?.id === general.id, relations });
    if (!threat.isWarlordRisk) continue;

    // Giới hạn tối đa 1 sự kiện kiêu binh mỗi 5 ngày/tướng để tránh spam nhật ký
    const recent = await db.nhatKyQuanNgu.findFirst({
      where: { thanhId: city.id, tuongLinhId: general.id, loai: { in: ['TUONG_KIEU_DOI_THUONG', 'TUONG_KIEU_BINH_BIEN'] }, ngayTheGioi: { gte: Math.max(1, Number(ngayTheGioi) - 5) } },
      select: { id: true },
    });
    if (recent) continue;

    if (city.aiTuTri && Number(city.nganKho || 0) >= 1800) {
      await db.$transaction([
        db.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: 1800 } } }),
        db.tuongLinh.update({ where: { id: general.id }, data: { trungThanh: clamp(general.trungThanh + 12), thamVong: clamp(general.thamVong + 2) } }),
        db.nhatKyQuanNgu.create({ data: { thanhId: city.id, tuongLinhId: general.id, loai: 'TUONG_KIEU_DOI_THUONG', noiDung: `${general.ten} nắm ${threat.troopSharePercent}% binh quyền tỏ ý bất mãn; thành AI đã xuất 1.800 bạc phủ dụ kịp thời.`, bienDong: { threat, appeased: true }, ngayTheGioi } }),
      ]);
      appeased += 1;
      continue;
    }

    if (threat.severeMutinyRisk) {
      const targetRow = [...city.daoQuan].sort((a, b) => b.soLuong - a.soLuong)[0];
      const deserted = targetRow ? Math.min(Math.max(10, Math.floor(targetRow.soLuong * 0.05)), Math.max(0, targetRow.soLuong - targetRow.dangThuThanh)) : 0;
      await db.$transaction([
        ...(targetRow ? [db.daoQuan.update({ where: { id: targetRow.id }, data: { soLuong: { decrement: deserted }, daoNguTichLuy: { increment: deserted }, siKhi: { decrement: Math.min(8, targetRow.siKhi) } } })] : []),
        db.nhatKyQuanNgu.create({ data: { thanhId: city.id, tuongLinhId: general.id, loai: 'TUONG_KIEU_BINH_BIEN', noiDung: `${general.ten} cậy công nắm ${threat.troopSharePercent}% binh quyền, quân sĩ xôn xao đòi thưởng khiến ${deserted.toLocaleString('vi-VN')} quân bỏ ngũ và sĩ khí tụt mạnh!`, bienDong: { threat, deserted }, ngayTheGioi } }),
        db.eventLog.create({ data: { thanhId: city.id, loai: 'TUONG_KIEU_DOI_THUONG', tieuDe: `Cảnh báo kiêu binh tại ${city.ten}`, noiDung: `${general.ten} (nguy cơ ${threat.score}/100) đang cầm ${threat.troopSharePercent}% quân số và gây rối loạn kỷ luật. Hãy ban bạc phủ dụ hoặc thu bớt binh quyền tại Tướng phủ.`, mucDo: 'danger', visibility: 'CITY_ONLY', ngayTheGioi, metadata: { generalId: general.id, threat, deserted } } }),
      ]);
      mutinies += 1;
    } else {
      await db.$transaction([
        db.nhatKyQuanNgu.create({ data: { thanhId: city.id, tuongLinhId: general.id, loai: 'TUONG_KIEU_DOI_THUONG', noiDung: `${general.ten} nắm ${threat.troopSharePercent}% binh quyền, tham vọng cao (${general.thamVong}) và trung thành thấp (${general.trungThanh}); tướng sĩ đòi thưởng ${threat.demandSilver.toLocaleString('vi-VN')} bạc.`, bienDong: { threat }, ngayTheGioi } }),
        db.eventLog.create({ data: { thanhId: city.id, loai: 'TUONG_KIEU_DOI_THUONG', tieuDe: `${general.ten} tỏ ý kiêu binh đòi thưởng`, noiDung: threat.warning, mucDo: 'warning', visibility: 'CITY_ONLY', ngayTheGioi, metadata: { generalId: general.id, threat } } }),
      ]);
      warnings += 1;
    }
  }
  return { checked: candidates.length, warnings, appeased, mutinies };
}

export async function evolveCommandRelationship(tx, { cityId, commanderId, deputyId, victory, battleId, ngayTheGioi = 1 }) {
  if (!commanderId || !deputyId || commanderId === deputyId) return null;
  const [tuongAId, tuongBId] = pairIds(commanderId, deputyId);
  const current = await tx.quanHeTuongLinh.findUnique({ where: { tuongAId_tuongBId: { tuongAId, tuongBId } } });
  if (!current) return null;
  const trust = clamp(current.tinCay + (victory ? 4 : -3));
  const closeness = clamp(current.thanThiet + (victory ? 3 : -1), -100, 100);
  const rivalry = clamp(current.canhTranh + (victory ? -1 : 3));
  const type = classifyRelation({ closeness, trust, rivalry });
  const history = [...(Array.isArray(current.lichSu) ? current.lichSu : []), { battleId, victory, at: new Date().toISOString() }].slice(-20);
  const updated = await tx.quanHeTuongLinh.update({ where: { id: current.id }, data: { loai: type, thanThiet: closeness, tinCay: trust, canhTranh: rivalry, lichSu: history, lyDo: victory ? 'Cùng chia chiến công ngoài trận.' : 'Bất đồng trách nhiệm sau thất bại.' } });
  await tx.nhatKyQuanNgu.create({ data: { thanhId: cityId, tuongLinhId: commanderId, loai: 'QUAN_HE_TUONG', noiDung: `Quan hệ trong bộ chỉ huy chuyển thành ${type}; tin cậy ${trust}, cạnh tranh ${rivalry}.`, bienDong: { battleId, tuongAId, tuongBId, type, trust, closeness, rivalry }, ngayTheGioi } });
  return { ...updated, coordination: relationCoordination([updated]) };
}
