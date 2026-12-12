import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_CONSTANTS,
  ARENA_GENERALS_CATALOG,
  ARENA_ITEMS_CATALOG,
  ARENA_MATCHUPS,
  ARENA_REGION_BUFFS,
  ARENA_REGIONS,
  applyGeneralDamage,
  applySurrenderCapture,
  calculatePostBattleRecovery,
  canDeclareSurrender,
  computeOwnedRegionBuffs,
  createInitialRegionState,
  eligibleGeneralsForRound,
  evaluateAiExperience,
  evaluateGrainStatus,
  ransomCapturedGeneral,
  recoverGeneralsAfterBattle,
  simulateArenaBattleAI,
  totalRegionSoldiers,
} from '../src/services/arena.rules.js';

test('đủ chính xác 22 vùng đất, 52 trận giáp biên, 6 vị trí tướng và 7 Item thực tế', () => {
  assert.equal(ARENA_REGIONS.length, 22);
  assert.equal(ARENA_MATCHUPS.length, 52);
  assert.equal(Object.keys(ARENA_GENERALS_CATALOG).length, 6);
  assert.equal(Object.keys(ARENA_ITEMS_CATALOG).length, 7);
  const codes = new Set(ARENA_REGIONS.map((r) => r.code));
  for (const m of ARENA_MATCHUPS) {
    assert.ok(codes.has(m.a), `Mã vùng không hợp lệ: ${m.a}`);
    assert.ok(codes.has(m.b), `Mã vùng không hợp lệ: ${m.b}`);
    assert.notEqual(m.a, m.b);
  }
});

test('khởi tạo cân bằng hoàn hảo cho mọi vùng đất (45 lính, 6 tướng 2 mạng, 3 công sự)', () => {
  const r1 = createInitialRegionState(ARENA_REGIONS[0]);
  const r2 = createInitialRegionState(ARENA_REGIONS[9]);
  assert.equal(totalRegionSoldiers(r1), ARENA_CONSTANTS.INITIAL_TOTAL_SOLDIERS);
  assert.equal(totalRegionSoldiers(r2), ARENA_CONSTANTS.INITIAL_TOTAL_SOLDIERS);
  assert.equal(r1.normalSoldiers, 42);
  assert.equal(r1.eliteSoldiers, 3);
  assert.equal(r1.fortifications, 3);
  assert.equal(r1.generals.length, 6);
  assert.ok(r1.generals.every((g) => g.lives === 2 && g.status === 'SAN_SANG'));
});

test('cooldown tướng nghiêm ngặt: đánh Hiệp 1 bắt buộc nghỉ Hiệp 2, được trở lại Hiệp 3', () => {
  const region = createInitialRegionState(ARENA_REGIONS[9]);
  const round2 = eligibleGeneralsForRound(region.generals, 2, ['DAI_TUONG', 'PHO_TUONG_1']);
  assert.equal(round2.find((g) => g.role === 'DAI_TUONG').eligible, false);
  assert.equal(round2.find((g) => g.role === 'PHO_TUONG_1').eligible, false);
  assert.equal(round2.find((g) => g.role === 'PHO_TUONG_2').eligible, true);

  const round3 = eligibleGeneralsForRound(region.generals, 3, ['PHO_TUONG_2']);
  assert.equal(round3.find((g) => g.role === 'DAI_TUONG').eligible, true);
  assert.equal(round3.find((g) => g.role === 'PHO_TUONG_2').eligible, false);
});

test('cơ chế 2 mạng tướng: trọng thương lần 1 nghỉ 1 trận, lần 2 hy sinh vĩnh viễn', () => {
  const region = createInitialRegionState(ARENA_REGIONS[3]);
  const gen = region.generals[0];
  const wounded = applyGeneralDamage(gen);
  assert.equal(wounded.lives, 1);
  assert.equal(wounded.status, 'TRONG_THUONG');
  assert.equal(wounded.injuredBattlesLeft, 1);
  assert.equal(eligibleGeneralsForRound([wounded], 1, [])[0].eligible, false);

  const healed = recoverGeneralsAfterBattle([wounded])[0];
  assert.equal(healed.status, 'SAN_SANG');
  assert.equal(healed.lives, 1);

  const fallen = applyGeneralDamage(healed);
  assert.equal(fallen.lives, 0);
  assert.equal(fallen.status, 'HY_SINH');
  assert.equal(eligibleGeneralsForRound([fallen], 1, [])[0].eligible, false);
});

test('cơ chế hồi lính sau 3 hiệp cộng thưởng Chủ Công sống sót (+2) và giới hạn trần 50', () => {
  const rec = calculatePostBattleRecovery({ enemyTroopsKnocked: 10, chuCongSurvived: true, currentTotal: 35, random: () => 0.5 });
  assert.equal(rec.randomRecovered, 5);
  assert.equal(rec.chuCongBonus, 2);
  assert.equal(rec.totalRecovered, 7);

  const capped = calculatePostBattleRecovery({ enemyTroopsKnocked: 20, chuCongSurvived: true, currentTotal: 48, random: () => 0.9 });
  assert.equal(capped.totalRecovered, 2);
});

test('đầu hàng chỉ được phép trước Hiệp 2 hoặc 3, bảo toàn quân nhưng mất Chủ tướng và tốn 5 lính chuộc', () => {
  assert.equal(canDeclareSurrender(1), false);
  assert.equal(canDeclareSurrender(2), true);
  assert.equal(canDeclareSurrender(3), true);

  const region = createInitialRegionState(ARENA_REGIONS[9]);
  const beforeSoldiers = totalRegionSoldiers(region);
  const surrendered = applySurrenderCapture(region, 'ICH_CHAU');
  assert.equal(totalRegionSoldiers(surrendered.region), beforeSoldiers);
  assert.equal(surrendered.capturedRole, 'DAI_TUONG');

  const ransomed = ransomCapturedGeneral(surrendered.region, 'DAI_TUONG');
  assert.equal(ransomed.ok, true);
  assert.equal(totalRegionSoldiers(ransomed.region), beforeSoldiers - 5);
  assert.equal(ransomed.region.generals.find((g) => g.role === 'DAI_TUONG').status, 'SAN_SANG');
});

test('AI mô phỏng trọn vẹn trận 3 hiệp song song, tăng kinh nghiệm AI và ưu thế chênh lệch quân số', () => {
  const ich = createInitialRegionState(ARENA_REGIONS.find((r) => r.code === 'ICH_CHAU'));
  const kinh = createInitialRegionState(ARENA_REGIONS.find((r) => r.code === 'KINH_CHAU'));
  const result = simulateArenaBattleAI(ich, kinh, { matchupLabel: 'Trận 10', random: () => 0.5 });
  assert.ok(['ICH_CHAU', 'KINH_CHAU'].includes(result.winnerCode));
  assert.ok(result.roundLogs.length >= 1 && result.roundLogs.length <= 3);
  assert.equal(result.attackerAfter.ownerCode, result.defenderAfter.ownerCode);
  const winnerAfter = result.winnerCode === 'ICH_CHAU' ? result.attackerAfter : result.defenderAfter;
  assert.equal(winnerAfter.aiExp, 1);

  // Chênh lệch quân số áp đảo (45 vs 10) giúp phe đông thắng chắc
  const bigArmy = createInitialRegionState(ARENA_REGIONS.find((r) => r.code === 'KY_CHAU'));
  const smallArmy = { ...createInitialRegionState(ARENA_REGIONS.find((r) => r.code === 'U_CHAU')), normalSoldiers: 8, eliteSoldiers: 2 };
  const stomp = simulateArenaBattleAI(bigArmy, smallArmy, { matchupLabel: 'Trận 34', random: () => 0.5 });
  assert.equal(stomp.winnerCode, 'KY_CHAU');
});

test('dư lương tăng hiệu suất, thiếu lương bị phạt, và kinh nghiệm AI + buff 22 vùng tính chính xác', () => {
  assert.equal(Object.keys(ARENA_REGION_BUFFS).length, 5);
  const surplus = evaluateGrainStatus(1600, 2000);
  const starving = evaluateGrainStatus(300, 2000);
  assert.equal(surplus.code, 'DU_LUONG');
  assert.ok(surplus.reloadFactor > 1);
  assert.equal(starving.code, 'THIEU_LUONG');
  assert.ok(starving.reloadFactor < 0.85);
  assert.ok(starving.speedFactor < 0.9);

  const rookie = evaluateAiExperience(0);
  const veteran = evaluateAiExperience(10);
  assert.equal(rookie.level, 1);
  assert.equal(veteran.level, 4);
  assert.ok(veteran.aimSpread < rookie.aimSpread);
  assert.ok(veteran.dodgeSkill > rookie.dodgeSkill);

  const sampleRegions = [
    { ...createInitialRegionState(ARENA_REGIONS.find((r) => r.code === 'ICH_CHAU')), ownerCode: 'ICH_CHAU' },
    { ...createInitialRegionState(ARENA_REGIONS.find((r) => r.code === 'LUONG_CHAU')), ownerCode: 'ICH_CHAU' },
    { ...createInitialRegionState(ARENA_REGIONS.find((r) => r.code === 'TU_LE')), ownerCode: 'ICH_CHAU' },
  ];
  const buffs = computeOwnedRegionBuffs('ICH_CHAU', sampleRegions);
  assert.equal(buffs.ownedCount, 3);
  assert.equal(buffs.grainBonus, 250);
  assert.ok(buffs.speedBonus > 0);
  assert.equal(buffs.fortBonus, 1);
});
