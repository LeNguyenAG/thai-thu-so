import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMarchFatigue, resupplyMarchFromDepot } from '../src/services/logisticsIntel.rules.js';
import { resolveBattleRound } from '../src/services/military.rules.js';
import { evaluateWarlordThreat } from '../src/services/militaryPersonnel.rules.js';
import { occupationDailyPlan } from '../src/services/civilUnrest.rules.js';
import { migrationAttractiveness, planRegionalMigration } from '../src/services/population.rules.js';

test('hành quân xa trên 12 giờ tích lũy mệt mỏi viễn chinh và hồi phục khi được tiếp tế kho tiền tuyến', () => {
  const shortMarch = calculateMarchFatigue({ hoursElapsed: 8, currentFatigue: 0, terrain: 'DONG_BANG' });
  assert.equal(shortMarch.fatigue, 0);
  assert.equal(shortMarch.moraleDelta, 0);

  const longDesert = calculateMarchFatigue({ hoursElapsed: 16, currentFatigue: 20, terrain: 'SA_MAC' });
  assert.ok(longDesert.fatigue > 28);
  assert.ok(longDesert.moraleDelta < 0);
  assert.ok(longDesert.speedPenalty > 0);

  const resupplied = calculateMarchFatigue({ hoursElapsed: 20, hasResupplied: true, currentFatigue: 55, terrain: 'NUI' });
  assert.equal(resupplied.fatigue, 20);
  assert.equal(resupplied.moraleDelta, 6);
});

test('đạo quân đi ngang kho tiền tuyến tự động rút lương, muối và dược liệu từ kho', () => {
  const depot = {
    metadata: { capacity: 10000 },
    quanNhu: { LUA_GAO: 3000, MUOI: 200, GIA_SUC: 50, DUOC_LIEU: 120, DUNG_CU: 0, LEU_BAT: 0 },
  };
  const pull = resupplyMarchFromDepot({
    marchFood: 400,
    marchCargo: { MUOI: 20, DUOC_LIEU: 10 },
    recommended: { LUA_GAO: 2000, MUOI: 100, DUOC_LIEU: 60 },
    depot,
  });
  assert.equal(pull.resupplied, true);
  assert.equal(pull.pulled.LUA_GAO, 1600);
  assert.equal(pull.pulled.MUOI, 80);
  assert.equal(pull.pulled.DUOC_LIEU, 50);
  assert.equal(pull.nextMarchFood, 2000);
  assert.equal(pull.nextDepotStock.LUA_GAO, 1400);
  assert.equal(pull.nextDepotStock.MUOI, 120);
});

test('lương tụt dưới 20% kích hoạt Lòng quân dao động và mệt mỏi viễn chinh làm giảm sức chiến đấu', () => {
  const baseSide = { army: { BO_BINH: 500, CUNG_THU: 200 }, morale: 80, elite: 60, equipment: 80, tier: 1, food: 5000, initialFood: 5000, commander: { leadership: 70, tactics: 70, intel: 70 } };
  const healthy = resolveBattleRound(
    { terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'CAN_THAN', defenderFormation: 'CO_THU', attacker: baseSide, defender: { ...baseSide, fortification: 100 } },
    { round: 1, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 4500, defenderFood: 4500 },
    {},
    0.5
  );
  const starvingTired = resolveBattleRound(
    { terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'CAN_THAN', defenderFormation: 'CO_THU', attacker: { ...baseSide, fatigue: 70 }, defender: { ...baseSide, fortification: 100 } },
    { round: 1, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 500, defenderFood: 4500 },
    {},
    0.5
  );
  assert.ok(starvingTired.odds.attackerChance < healthy.odds.attackerChance);
  assert.ok(starvingTired.tacticsReport.specialEvents.some((line) => line.includes('Lòng quân dao động')));
  assert.ok(starvingTired.tacticsReport.specialEvents.some((line) => line.includes('Viễn chinh mệt mỏi')));
});

test('cảnh báo Kiêu binh kích hoạt khi tướng nguy cơ >= 75 nắm từ 50% binh quyền trở lên', () => {
  const rebelGeneral = { ten: 'Lữ Bố', trungThanh: 18, thamVong: 92, uyTinQuanDoi: 88 };
  const threat = evaluateWarlordThreat(rebelGeneral, { totalCityArmy: 2000, commandedTroops: 1200 });
  assert.equal(threat.isWarlordRisk, true);
  assert.equal(threat.troopSharePercent, 60);
  assert.ok(threat.warning.includes('Lữ Bố'));

  const loyalGeneral = { ten: 'Triệu Vân', trungThanh: 95, thamVong: 30, uyTinQuanDoi: 85 };
  const safe = evaluateWarlordThreat(loyalGeneral, { totalCityArmy: 2000, commandedTroops: 1500 });
  assert.equal(safe.isWarlordRisk, false);
});

test('thành bản địa thuế nặng + thiếu lương + dân ý < 30 có nguy cơ Khởi nghĩa Nông dân thật', () => {
  const crisisNative = { danSo: 20000, danY: 22, thueSuat: 0.35, khoLuong: 1000, nganKho: 5000, chau: 'ICH_CHAU', vungKiemSoat: 'ICH_CHAU' };
  const plan = occupationDailyPlan(crisisNative, { trungThanh: 25, batMan: 72 }, 50);
  assert.equal(plan.occupied, false);
  assert.equal(plan.isPeasantRevolt, true);
  assert.ok(plan.risk >= 60);
  assert.ok(plan.factors.includes('Thuế cao'));
  assert.ok(plan.factors.includes('Dân ý kiệt quệ'));

  const calmNative = { danSo: 20000, danY: 82, thueSuat: 0.1, khoLuong: 30000, nganKho: 20000, chau: 'ICH_CHAU', vungKiemSoat: 'ICH_CHAU' };
  const calmPlan = occupationDailyPlan(calmNative, { trungThanh: 80, batMan: 10 }, 200);
  assert.equal(calmPlan.isPeasantRevolt, false);
  assert.ok(calmPlan.risk <= 20);
});

test('di dân liên thành chuyển lưu dân từ thành sưu cao chiến loạn sang thành nhân trị cùng châu', () => {
  const harshCity = { id: 1, ten: 'Thành Khắc Nghiệt', chau: 'KINH_CHAU', danSo: 18000, soHo: 3600, thueSuat: 0.35, danY: 28, khoLuong: 1500, trangThaiAnNinh: 'CHIEN_TRANH', congTrinh: [] };
  const gentleCity = { id: 2, ten: 'Thành Nhân Trị', chau: 'KINH_CHAU', danSo: 12000, soHo: 2400, thueSuat: 0.1, danY: 84, khoLuong: 20000, trangThaiAnNinh: 'BINH_YEN', congTrinh: [{ loai: 'KHO_CUU_TE', capDo: 3 }, { loai: 'TRUONG_LANG', capDo: 2 }] };
  assert.equal(migrationAttractiveness(harshCity, harshCity.congTrinh).status, 'LUU_TAN');
  assert.equal(migrationAttractiveness(gentleCity, gentleCity.congTrinh).status, 'THU_HUT');

  const moves = planRegionalMigration([harshCity, gentleCity]);
  assert.equal(moves.length, 1);
  assert.equal(moves[0].fromId, 1);
  assert.equal(moves[0].toId, 2);
  assert.ok(moves[0].migrants >= 15 && moves[0].migrants <= 450);
});
