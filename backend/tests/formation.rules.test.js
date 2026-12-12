import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FORMATION_FACTORS,
  FORMATION_SCHOOLS,
  evaluateFormationCommand,
  formationMatchupDetail,
  resolveFormationRule,
  suggestFormations,
} from '../src/services/formation.rules.js';
import {
  TERRAIN_FACTORS,
  TERRAIN_SUPPLY_FACTORS,
  calculateBattleOdds,
  evaluateDeputySynergy,
  resolveBattleRound,
} from '../src/services/military.rules.js';

function side(army, extra = {}) {
  return {
    army,
    morale: 80,
    elite: 60,
    equipment: 80,
    tier: 1,
    food: 50000,
    fortification: 100,
    commander: { leadership: 75, tactics: 75, intel: 75, mastery: {} },
    ...extra,
  };
}

test('Ngũ Thế 5 học phái có quan hệ tương sinh tương khắc rõ ràng và mọi trận đều thuộc một học phái', () => {
  assert.equal(Object.keys(FORMATION_SCHOOLS).length, 5);
  for (const [code, rule] of Object.entries(FORMATION_FACTORS)) {
    assert.ok(FORMATION_SCHOOLS[rule.school], `${code} không thuộc học phái hợp lệ`);
  }
  const dotPhaVsBaoVay = formationMatchupDetail(FORMATION_FACTORS.SONG_LONG, FORMATION_FACTORS.TRUONG_XA);
  assert.equal(dotPhaVsBaoVay.relation, 'SCHOOL_COUNTER');
  assert.ok(dotPhaVsBaoVay.factor > 1.05);

  const kienThuVsDotPha = formationMatchupDetail(FORMATION_FACTORS.CO_THU, FORMATION_FACTORS.SONG_LONG);
  assert.equal(kienThuVsDotPha.relation, 'SCHOOL_COUNTER');
  assert.ok(kienThuVsDotPha.factor > 1.05);
});

test('khắc chế trực tiếp theo cặp trận kinh điển (Ngư Lân > Nhạn Tự) mạnh hơn khắc học phái', () => {
  const nguLanVsNhanTu = formationMatchupDetail(FORMATION_FACTORS.NGU_LAN, FORMATION_FACTORS.NHAN_TU);
  const nhanTuVsNguLan = formationMatchupDetail(FORMATION_FACTORS.NHAN_TU, FORMATION_FACTORS.NGU_LAN);
  assert.equal(nguLanVsNhanTu.relation, 'COUNTER');
  assert.equal(nguLanVsNhanTu.factor, 1.16);
  assert.equal(nhanTuVsNguLan.relation, 'WEAK');
  assert.equal(nhanTuVsNguLan.factor, 0.86);
});

test('Bát Quái Trận gây Trận Loạn nếu Trí/Mưu thấp và kích hoạt Thiên Biến nếu Trí/Mưu >= 90', () => {
  const rule = resolveFormationRule('BAT_QUAI');
  const lowIntel = evaluateFormationCommand(rule, { intel: 55, tactics: 50 });
  assert.equal(lowIntel.disorder, true);
  assert.equal(lowIntel.status, 'TRAN_LOAN');
  assert.ok(lowIntel.factor < 0.88);
  assert.equal(lowIntel.casualtyFactor, 1.2);

  const highIntel = evaluateFormationCommand(rule, { intel: 92, tactics: 88, mastery: { BAT_QUAI: 4 } });
  assert.equal(highIntel.disorder, false);
  assert.equal(highIntel.thienBien, true);
  assert.equal(highIntel.status, 'THIEN_BIEN');
  assert.ok(highIntel.factor > 1.14);
  assert.ok(highIntel.supplyDiscount < 0.86);

  // Thiên biến hóa giải khắc chế từ Phục Kích / Nghi Binh
  const batMonRule = resolveFormationRule('BAT_MON');
  const negated = formationMatchupDetail(batMonRule, FORMATION_FACTORS.PHUC_KICH, { ownThienBien: true });
  assert.equal(negated.factor, 1);
});

test('Phương Trận khắc chế mạnh kỵ binh đối phương nhờ cavalryCounter', () => {
  const vsPhuongTran = calculateBattleOdds({
    terrain: 'DONG_BANG',
    weather: 'QUANG_DANG',
    attackerFormation: 'PHONG_THI',
    defenderFormation: 'PHUONG_TRAN',
    attacker: side({ KY_BINH: 500, KY_XA: 200, THUONG_BINH: 100 }),
    defender: side({ THUONG_BINH: 300, BO_BINH: 300, NO_BINH: 200 }),
  });
  const vsCanThan = calculateBattleOdds({
    terrain: 'DONG_BANG',
    weather: 'QUANG_DANG',
    attackerFormation: 'PHONG_THI',
    defenderFormation: 'CAN_THAN',
    attacker: side({ KY_BINH: 500, KY_XA: 200, THUONG_BINH: 100 }),
    defender: side({ THUONG_BINH: 300, BO_BINH: 300, NO_BINH: 200 }),
  });
  assert.ok(vsPhuongTran.attacker.score < vsCanThan.attacker.score);
  assert.ok(vsPhuongTran.attackerChance < vsCanThan.attackerChance);
});

test('toàn bộ 8 địa hình DB đều có hệ số binh chủng và hệ số tiêu hao lương riêng', () => {
  const terrains = ['DONG_BANG', 'NUI', 'SONG', 'RUNG', 'BIEN', 'HO', 'SA_MAC', 'DOI'];
  for (const terrain of terrains) {
    assert.ok(TERRAIN_FACTORS[terrain], `Thiếu TERRAIN_FACTORS cho ${terrain}`);
    assert.ok(TERRAIN_SUPPLY_FACTORS[terrain], `Thiếu TERRAIN_SUPPLY_FACTORS cho ${terrain}`);
  }
  assert.ok(TERRAIN_FACTORS.RUNG.KY_BINH < 0.8);
  assert.ok(TERRAIN_FACTORS.BIEN.THUY_BINH > 1.3);
  assert.ok(TERRAIN_SUPPLY_FACTORS.SA_MAC > 1.2);
});

test('Hỏa Thiêu Liên Doanh (Hỏa Công gặp Liên Hoàn + Gió Mạnh) gây thêm 45% thương vong và hiệu ứng FIRE_POT', () => {
  const baseState = { round: 2, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 50000, defenderFood: 50000 };
  const fireWind = resolveBattleRound(
    {
      terrain: 'SONG',
      weather: 'GIO_MANH',
      attackerFormation: 'HOA_CONG',
      defenderFormation: 'LIEN_HOAN',
      attacker: side({ CUNG_THU: 300, CONG_THANH: 60, BO_BINH: 200 }),
      defender: side({ THUY_BINH: 400, CUNG_THU: 100, NO_BINH: 100 }),
    },
    baseState,
    { attacker: { formation: 'HOA_CONG', tactic: 'DOT_KICH' }, defender: { formation: 'LIEN_HOAN', tactic: 'GIU_TRAN' } },
    0.5
  );
  const calmDay = resolveBattleRound(
    {
      terrain: 'SONG',
      weather: 'QUANG_DANG',
      attackerFormation: 'HOA_CONG',
      defenderFormation: 'LIEN_HOAN',
      attacker: side({ CUNG_THU: 300, CONG_THANH: 60, BO_BINH: 200 }),
      defender: side({ THUY_BINH: 400, CUNG_THU: 100, NO_BINH: 100 }),
    },
    baseState,
    { attacker: { formation: 'HOA_CONG', tactic: 'DOT_KICH' }, defender: { formation: 'LIEN_HOAN', tactic: 'GIU_TRAN' } },
    0.5
  );
  assert.equal(fireWind.effect, 'FIRE_POT');
  assert.ok(fireWind.casualties.defender > calmDay.casualties.defender * 1.4);
  assert.ok(fireWind.tacticsReport.specialEvents.some((line) => line.includes('Hỏa Thiêu Liên Doanh')));
});

test('Bão tuyết tăng 35% tiêu hao quân lương mỗi hiệp và chuyển trận nặng bị giảm hiệu suất tạm thời', () => {
  const baseInput = {
    terrain: 'NUI',
    weather: 'QUANG_DANG',
    attackerFormation: 'CAN_THAN',
    defenderFormation: 'CO_THU',
    attacker: side({ BO_BINH: 500, THUONG_BINH: 200, NO_BINH: 100 }),
    defender: side({ BO_BINH: 500, CUNG_THU: 100 }),
  };
  const clear = resolveBattleRound(baseInput, { round: 2, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 50000, defenderFood: 50000 }, {}, 0.5);
  const blizzard = resolveBattleRound({ ...baseInput, weather: 'BAO_TUYET' }, { round: 2, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 50000, defenderFood: 50000 }, {}, 0.5);
  assert.ok(blizzard.foodUsed.attacker > clear.foodUsed.attacker * 1.28);

  const transition = resolveBattleRound(
    baseInput,
    { round: 2, maxRounds: 24, wallIntegrity: 100, gateIntegrity: 100, attackerFood: 50000, defenderFood: 50000, prevAttackerFormation: 'PHUONG_TRAN' },
    { attacker: { formation: 'XUNG_PHONG', tactic: 'DOT_KICH' } },
    0.5
  );
  assert.ok(transition.tacticsReport.specialEvents.some((line) => line.includes('chuyển từ trận địa nặng')));
});

test('quan hệ Chủ–Phó tướng kích hoạt Hợp Kích Hộ Giá hoặc Bất Hòa Quân Lệnh', () => {
  const brothers = evaluateDeputySynergy({ loai: 'HUYNH_DE', thanThiet: 75, tinCay: 80 }, { underdog: true });
  assert.equal(brothers.trigger, 'HOP_KICH_HO_GIA');
  assert.equal(brothers.powerFactor, 1.08);
  assert.equal(brothers.moraleBonus, 5);
  assert.equal(brothers.survivalBonus, 0.4);

  const rivals = evaluateDeputySynergy({ loai: 'THU_DICH', thanThiet: 10, tinCay: 15 }, { randomValue: 0.05 });
  assert.equal(rivals.trigger, 'BAT_HOA_QUAN_LENH');
  assert.equal(rivals.powerFactor, 0.9);
  assert.equal(rivals.casualtyFactor, 1.12);
});

test('suggestFormations trả về matchup theo trận địch và đánh giá Trí lực chỉ huy', () => {
  const army = { BO_BINH: 300, THUONG_BINH: 150, CUNG_THU: 150, NO_BINH: 100, HO_VE: 60 };
  const list = suggestFormations(army, [], { intel: 95, tactics: 90 }, 'PHONG_THI');
  const batQuai = list.find((item) => item.code === 'BAT_QUAI');
  assert.ok(batQuai);
  assert.equal(batQuai.eligible, true);
  assert.equal(batQuai.command.thienBien, true);
  assert.equal(batQuai.matchup.relation, 'COUNTER');
});
