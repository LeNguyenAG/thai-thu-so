import prisma from '../config/prisma.js';
import { chooseAiOccupationPolicy, OCCUPATION_POLICIES, occupationDailyPlan, rebellionOutcome } from './civilUnrest.rules.js';
import { isPlayerAway } from './population.rules.js';

const garrisonTotal = (rows = []) => rows.reduce((sum, row) => sum + Number(row.dangThuThanh || 0), 0);

export async function markCityOccupied({ city, conqueror, surrendered = false, ngayTheGioi = 1 }, db = prisma) {
  const prior = await db.tinhTrangDanChung.findUnique({ where: { thanhId: city.id } });
  return db.tinhTrangDanChung.upsert({
    where: { thanhId: city.id },
    update: { biChiemDong: true, trungThanh: surrendered ? 45 : 30, batMan: surrendered ? 42 : 62, nguyCoPhanLoan: surrendered ? 28 : 48, vungKiemSoatTruoc: prior?.vungKiemSoatTruoc || city.vungKiemSoat || city.chau, pheIdTruoc: prior?.pheIdTruoc || city.pheId, ngayBiChiem: ngayTheGioi, chinhSachCaiTri: 'AN_DAN', lucLuongNoiDay: 0 },
    create: { thanhId: city.id, biChiemDong: true, trungThanh: surrendered ? 45 : 30, batMan: surrendered ? 42 : 62, nguyCoPhanLoan: surrendered ? 28 : 48, vungKiemSoatTruoc: city.vungKiemSoat || city.chau, pheIdTruoc: city.pheId, ngayBiChiem: ngayTheGioi, chinhSachCaiTri: 'AN_DAN' },
  });
}

export async function updateOccupationPolicy(cityId, policy, db = prisma) {
  if (!OCCUPATION_POLICIES[policy]) throw new Error('Chính sách cai trị không hợp lệ.');
  return db.tinhTrangDanChung.update({ where: { thanhId: Number(cityId) }, data: { chinhSachCaiTri: policy } });
}

export async function processCivilUnrestWorld(ngayTheGioi, db = prisma) {
  const cities = await db.thanh.findMany({ include: { tinhTrangDanChung: true, daoQuan: true, assignments: { where: { active: true }, include: { user: { select: { lastActiveAt: true, isActive: true } } } } } });
  let occupied = 0; let rebellions = 0; let restored = 0;
  for (const city of cities) {
    let state = city.tinhTrangDanChung || await db.tinhTrangDanChung.create({ data: { thanhId: city.id, trungThanh: city.danY, batMan: Math.max(5, 100 - city.danY), biChiemDong: city.vungKiemSoat !== city.chau } });
    const isOccupied = city.vungKiemSoat !== city.chau; const garrison = garrisonTotal(city.daoQuan);
    if (isOccupied) occupied += 1;
    if (isOccupied && (city.aiTuTri || city.aiHoTroKhiVang && isPlayerAway(city.assignments))) { const policy = chooseAiOccupationPolicy(city, state); if (policy !== state.chinhSachCaiTri) state = await db.tinhTrangDanChung.update({ where: { thanhId: city.id }, data: { chinhSachCaiTri: policy } }); }
    const plan = occupationDailyPlan(city, state, garrison); const outcome = rebellionOutcome(city, { ...state, nguyCoPhanLoan: plan.risk }, garrison);
    const writes = [db.tinhTrangDanChung.update({ where: { thanhId: city.id }, data: { biChiemDong: plan.occupied, trungThanh: plan.loyalty, batMan: plan.unrest, nguyCoPhanLoan: plan.risk, ...(outcome.shouldRise ? { lanPhanLoan: { increment: 1 }, lanPhanLoanGanNhat: ngayTheGioi, lucLuongNoiDay: outcome.rebels } : {}) } })];
    if (plan.silverCost || plan.foodCost) {
      writes.push(db.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: plan.silverCost }, khoLuong: { decrement: plan.foodCost } } }));
      if (plan.foodCost > 0) {
        const grainStock = await db.thanhTaiNguyen.findUnique({ where: { thanhId_loai: { thanhId: city.id, loai: 'LUA_GAO' } }, select: { soLuong: true } });
        if (grainStock) {
          writes.push(db.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: 'LUA_GAO' } }, data: { soLuong: Math.max(0, grainStock.soLuong - plan.foodCost) } }));
        }
      }
    }
    if (outcome.shouldRise) {
      rebellions += 1;
      if (outcome.garrisonLoss) {
        let remaining = outcome.garrisonLoss;
        for (const row of city.daoQuan.filter((item) => item.dangThuThanh > 0)) { const loss = Math.min(remaining, row.dangThuThanh, row.soLuong); if (!loss) continue; remaining -= loss; writes.push(db.daoQuan.update({ where: { id: row.id }, data: { soLuong: { decrement: loss }, dangThuThanh: { decrement: loss }, siKhi: { decrement: Math.min(8, row.siKhi) } } })); }
      }
      if (outcome.rebelVictory) {
        if (isOccupied) {
          restored += 1; const formerFaction = state.pheIdTruoc ? await db.phe.findUnique({ where: { id: state.pheIdTruoc }, select: { mauChinh: true } }) : null;
          writes.push(db.thanh.update({ where: { id: city.id }, data: { vungKiemSoat: city.chau, pheId: state.pheIdTruoc || city.pheId, mauDanhDau: formerFaction?.mauChinh || city.mauDanhDau, trangThaiAnNinh: 'CANH_BAO', danY: { decrement: Math.min(8, city.danY) } } }));
          writes.push(db.tinhTrangDanChung.update({ where: { thanhId: city.id }, data: { biChiemDong: false, trungThanh: 58, batMan: 35, nguyCoPhanLoan: 12, lucLuongNoiDay: 0 } }));
        } else {
          // Khởi nghĩa Nông dân / Khăn Vàng ở thành bản địa: phá kho lương/ngân khố, buộc hạ thuế
          const silverLoss = Math.floor(Number(city.nganKho || 0) * 0.18);
          const grainLoss = Math.floor(Number(city.khoLuong || 0) * 0.15);
          writes.push(db.thanh.update({ where: { id: city.id }, data: { nganKho: { decrement: silverLoss }, khoLuong: { decrement: grainLoss }, thueSuat: Math.min(Number(city.thueSuat || 0.1), 0.1), triAn: { decrement: Math.min(18, city.triAn) }, doPhonVinh: { decrement: Math.min(10, city.doPhonVinh) }, trangThaiAnNinh: 'CANH_BAO' } }));
          if (grainLoss > 0) {
            const grainStock = await db.thanhTaiNguyen.findUnique({ where: { thanhId_loai: { thanhId: city.id, loai: 'LUA_GAO' } }, select: { soLuong: true } });
            if (grainStock) writes.push(db.thanhTaiNguyen.update({ where: { thanhId_loai: { thanhId: city.id, loai: 'LUA_GAO' } }, data: { soLuong: Math.max(0, grainStock.soLuong - grainLoss) } }));
          }
          writes.push(db.tinhTrangDanChung.update({ where: { thanhId: city.id }, data: { batMan: 40, nguyCoPhanLoan: 18, lucLuongNoiDay: 0 } }));
        }
      } else writes.push(db.tinhTrangDanChung.update({ where: { thanhId: city.id }, data: { batMan: Math.max(15, plan.unrest - 18), nguyCoPhanLoan: Math.max(8, plan.risk - 25), lucLuongNoiDay: 0 } }));
      const eventType = !isOccupied ? 'KHOI_NGHIA_NONG_DAN' : outcome.rebelVictory ? 'PHAN_LOAN_THANH_CONG' : 'PHAN_LOAN_BI_DEP';
      const eventTitle = !isOccupied
        ? (outcome.rebelVictory ? `${city.ten} bùng phát Khởi nghĩa Nông dân!` : `${city.ten} trấn áp được bạo loạn nông dân`)
        : (outcome.rebelVictory ? `${city.ten} nổi dậy giành lại thành` : `${city.ten} dẹp một cuộc phản loạn`);
      const eventBody = !isOccupied
        ? `${outcome.rebels.toLocaleString('vi-VN')} dân đói và nghĩa quân Khăn Vàng nổi dậy do ${plan.factors.join(', ') || 'sưu cao thuế nặng'}. ${outcome.rebelVictory ? 'Quân thủ thành bị đánh tan; kho bạc, kho lương bị phá và thuế bị ép hạ về 10%.' : 'Quân thủ thành giữ được nha môn nhưng trị an và dân tâm suy giảm.'}`
        : `${outcome.rebels.toLocaleString('vi-VN')} nghĩa quân nổi dậy; quân chiếm đóng có ${garrison.toLocaleString('vi-VN')} quân thủ thành. ${outcome.rebelVictory ? 'Nghĩa quân thắng và khôi phục quyền kiểm soát bản địa.' : 'Quân thủ thành giữ được thành nhưng dân chúng còn tổn thương.'}`;
      writes.push(db.eventLog.create({ data: { thanhId: city.id, loai: eventType, tieuDe: eventTitle, noiDung: eventBody, mucDo: 'danger', visibility: 'PUBLIC', ngayTheGioi, metadata: { ...outcome, nativeRevolt: !isOccupied, factors: plan.factors } } }));
    }
    await db.$transaction(writes);
  }
  return { occupied, rebellions, restored };
}
