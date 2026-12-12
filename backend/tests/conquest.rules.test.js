import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CITY_TIER_RULES,
  CONQUEST_CONSTANTS,
  CONQUEST_HUNT_BUFFS,
  CONQUEST_NODE_TRAITS,
  buildAdjacencyMap,
  calculateMilitaryScoreGain,
  chooseAiConquestMove,
  chooseBanditRaidMove,
  classifyCityTier,
  computeFactionModifiers,
  computeNodeCap,
  computeNodeRegenPerSec,
  evaluateRegionLegacyBuffs,
  nodeTraitForRegion,
  resolveBarricadeImpact,
  resolveConquestArrival,
  resolveMidRoadClash,
} from '../src/services/conquest.rules.js';

test('tốc độ hồi lính theo giây tăng đúng theo Trọng Trấn, Buff săn được và Tướng đóng trú', () => {
  const adj = buildAdjacencyMap();
  const baseNode = { code: 'KY_CHAU', ownerId: 'F1', trait: 'XUONG_BINH', troops: 20 };
  const hubNode = { code: 'ICH_CHAU', ownerId: 'F1', trait: 'TRONG_TRAN', troops: 30 };
  const factionPlain = { id: 'F1', huntedBuffs: [], generals: [] };
  const regenPlain = computeNodeRegenPerSec(baseNode, factionPlain, [baseNode], adj);
  assert.ok(regenPlain >= 1.2);

  const factionBuffed = {
    id: 'F1',
    huntedBuffs: [CONQUEST_HUNT_BUFFS[0]], // +0.5/s
    generals: [{ role: 'CHU_CONG', status: 'SAN_SANG', stationedCode: 'ICH_CHAU' }], // +0.8/s
  };
  const regenHub = computeNodeRegenPerSec(hubNode, factionBuffed, [baseNode, hubNode], adj);
  assert.ok(regenHub > regenPlain * 2);
});

test('viện quân vào thành đồng minh cộng dồn VÔ HẠN không bị giới hạn trần, riêng Kho Lương/Dịch Trạm sinh thêm dự bị', () => {
  const faction = { id: 'F1', huntedBuffs: [], generals: [] };
  const node = { code: 'KY_CHAU', ownerId: 'F1', tier: 'DO_THANH', trait: 'XUONG_BINH', troops: 240 };
  const cap = computeNodeCap(node);
  assert.equal(cap, Infinity);

  const res = resolveConquestArrival({
    targetNode: node,
    convoy: { ownerId: 'F1', troops: 120, attackBonus: 0 },
    attackerFaction: faction,
    defenderFaction: faction,
    allNodes: [node],
  });
  assert.equal(res.action, 'REINFORCE');
  assert.equal(res.nextTroops, 360); // Tích dồn vô hạn!

  const depot = { code: 'DEPOT_NORTH', ownerId: 'F1', tier: 'KHO_LUONG', trait: 'VUA_LUONG', troops: 50 };
  const resDepot = resolveConquestArrival({
    targetNode: depot,
    convoy: { ownerId: 'F1', troops: 40, attackBonus: 0 },
    attackerFaction: faction,
    defenderFaction: faction,
    allNodes: [node, depot],
  });
  assert.equal(resDepot.nextTroops, 90);
  assert.equal(resDepot.reserveAdded, 4);
});

test('công chiếm vùng có Hậu Ứng sơ tán 40% quân, Quan Ải +25% thủ và Phó Tướng 2 tăng thương binh', () => {
  const attF = { id: 'F1', huntedBuffs: [], generals: [] };
  const defF = {
    id: 'F2',
    huntedBuffs: [],
    generals: [
      { role: 'PHO_TUONG_2', status: 'SAN_SANG', stationedCode: 'TINH_CHAU' },
      { role: 'HAU_UNG', status: 'SAN_SANG', stationedCode: 'TINH_CHAU' },
    ],
  };
  const target = { code: 'TINH_CHAU', ownerId: 'F2', trait: nodeTraitForRegion('TINH_CHAU'), troops: 30 };
  assert.equal(target.trait, 'QUAN_AI');

  // Đợt đánh nhỏ bị đẩy lùi nhờ phòng thủ Quan Ải + tướng, tạo thương binh hồi phục
  const repelled = resolveConquestArrival({
    targetNode: target,
    convoy: { ownerId: 'F1', troops: 20, attackBonus: 0 },
    attackerFaction: attF,
    defenderFaction: defF,
    allNodes: [target],
  });
  assert.equal(repelled.action, 'REPELLED');
  assert.ok(repelled.woundedAdded > 0);

  // Đợt tổng lực chiếm thành → Hậu Ứng sơ tán 40% quân dư & đánh trúng tướng thủ thành
  const captured = resolveConquestArrival({
    targetNode: target,
    convoy: { ownerId: 'F1', troops: 90, attackBonus: 0.25 },
    attackerFaction: attF,
    defenderFaction: defF,
    allNodes: [target],
  });
  assert.equal(captured.action, 'CAPTURE');
  assert.equal(captured.nextOwnerId, 'F1');
  assert.equal(captured.evacuated, 12);
  assert.equal(captured.generalHit, 'PHO_TUONG_2');
});

test('AI Chiến Thế Lực ưu tiên săn Buff hiếm hoặc chiếm Trọng Trấn giáp biên', () => {
  const adj = buildAdjacencyMap();
  const faction = { id: 'F3', aiExp: 6, huntedBuffs: [], generals: [] };
  const nodes = [
    { code: 'ICH_CHAU', ownerId: 'F3', trait: 'TRONG_TRAN', troops: 55, huntBuff: null },
    { code: 'KINH_CHAU', ownerId: null, trait: 'TRONG_TRAN', troops: 15, huntBuff: CONQUEST_HUNT_BUFFS[0] },
    { code: 'NAM_MAN', ownerId: null, trait: 'QUAN_AI', troops: 15, huntBuff: null },
  ];
  const move = chooseAiConquestMove(faction, nodes, adj);
  assert.ok(move);
  assert.equal(move.fromCode, 'ICH_CHAU');
  assert.equal(move.toCode, 'KINH_CHAU');
  assert.equal(Object.keys(CONQUEST_NODE_TRAITS).length, 5);
});

test('phân hạng thành trì (Đô Thành / Trọng Trấn / Huyện Thành) cấp đúng quân nền và buff toàn phe', () => {
  const capital = classifyCityTier({ ten: 'Lạc Dương', isCapital: true, capDoThanh: 8, danSo: 24000 }, 0);
  const fort = classifyCityTier({ ten: 'Trường An', capDoThanh: 4, danSo: 12000 }, 1);
  const county = classifyCityTier({ ten: 'Hàm Cốc Quan', capDoThanh: 1, danSo: 4000 }, 4);

  assert.equal(capital.tier, 'DO_THANH');
  assert.equal(capital.defaultTroops, CITY_TIER_RULES.DO_THANH.defaultTroops);
  assert.equal(fort.tier, 'TRONG_TRAN');
  assert.equal(county.tier, 'HUYEN_THANH');

  const mods = computeFactionModifiers(
    { id: 'F1', militaryScore: 0, huntedBuffs: [], generals: [] },
    [{ code: 'LAC_DUONG', ownerId: 'F1', tier: 'DO_THANH', trait: 'TRONG_TRAN' }]
  );
  assert.equal(mods.bigCitiesCount, 1);
  assert.ok(mods.globalRegenPct >= 0.15);
  assert.ok(mods.attackBonus >= 0.1);
});

test('chặn đánh dọc đường (resolveMidRoadClash) cho bên đông và công mạnh hơn thắng rồi đi tiếp', () => {
  const clash = resolveMidRoadClash(
    { ownerId: 'F1', troops: 40, attackBonus: 0.2 }, // 48 power
    { ownerId: 'F2', troops: 30, attackBonus: 0 }    // 30 power
  );
  assert.equal(clash.winner, 'F1');
  assert.equal(clash.remainingB, 0);
  assert.equal(clash.remainingA, 15); // (48 - 30) / 1.2 = 15

  const draw = resolveMidRoadClash(
    { ownerId: 'F1', troops: 20, attackBonus: 0 },
    { ownerId: 'F2', troops: 20, attackBonus: 0 }
  );
  assert.equal(draw.winner, null);
  assert.equal(draw.remainingA, 0);
  assert.equal(draw.remainingB, 0);
});

test('tích Điểm Quân Đội vùng mở khóa đúng Buff Lịch Sử (Quân Uy, Bách Chiến, Thiết Bích, Kỵ Đạo)', () => {
  const gain = calculateMilitaryScoreGain({ won: true, citiesCaptured: 4, enemyTroopsDefeated: 120, bigCitiesHeld: 2 });
  assert.equal(gain, 120 + 100 + 40 + 20); // 280

  const leg0 = evaluateRegionLegacyBuffs(80);
  assert.equal(leg0.active.length, 0);

  const leg2 = evaluateRegionLegacyBuffs(280);
  assert.equal(leg2.active.length, 2); // Quân Uy I + Bách Chiến
  assert.ok(leg2.attackBonus > 0);
  assert.ok(leg2.regenBonus > 0);

  const legMax = evaluateRegionLegacyBuffs(750);
  assert.equal(legMax.active.length, 4);
  assert.ok(legMax.speedBonus >= 0.12);
});

test('Trại Sơn Tặc AI tự phát (lúc đánh lúc không), Kho Lương/Dịch Trạm cộng buff & Cự Mã Chặn Đường chặn quân địch', () => {
  const adj = new Map([
    ['BANDIT_1', new Set(['CITY_A', 'CITY_B'])],
    ['CITY_A', new Set(['BANDIT_1'])],
    ['CITY_B', new Set(['BANDIT_1'])],
  ]);
  const bandit = { code: 'BANDIT_1', ownerId: CONQUEST_CONSTANTS.BANDIT_FACTION_ID, tier: 'TRAI_SON_TAC', troops: 26 };
  const cityA = { code: 'CITY_A', ownerId: 'F1', tier: 'HUYEN_THANH', troops: 15 };
  const cityB = { code: 'CITY_B', ownerId: 'F2', tier: 'DO_THANH', troops: 60 };

  // Lúc không đánh (rng > 0.45)
  assert.equal(chooseBanditRaidMove([bandit], [bandit, cityA, cityB], adj, () => 0.8), null);
  // Lúc đột kích (rng < 0.45) -> nhắm thành yếu hơn (CITY_A)
  const raid = chooseBanditRaidMove([bandit], [bandit, cityA, cityB], adj, () => 0.2);
  assert.ok(raid);
  assert.equal(raid.fromCode, 'BANDIT_1');
  assert.equal(raid.toCode, 'CITY_A');

  // Kho Lương + Dịch Trạm cộng buff toàn thế lực
  const mods = computeFactionModifiers(
    { id: 'F1', militaryScore: 0, huntedBuffs: [], generals: [] },
    [
      { code: 'DEPOT_1', ownerId: 'F1', tier: 'KHO_LUONG', trait: 'VUA_LUONG' },
      { code: 'RELAY_1', ownerId: 'F1', tier: 'DICH_TRAM', trait: 'KY_MA' },
    ]
  );
  assert.equal(mods.depotsCount, 1);
  assert.equal(mods.relaysCount, 1);
  assert.ok(mods.globalRegenPct >= 0.25);
  assert.ok(mods.marchSpeedPct >= 0.18);

  // Vật phẩm Cự Mã Chặn Đường chặn đứng đạo nhỏ & làm tổn thất nặng đạo lớn
  const blocked = resolveBarricadeImpact({ troops: 25 }, { hp: 40 });
  assert.equal(blocked.blocked, true);
  assert.equal(blocked.remainingHp, 15);
  assert.equal(blocked.remainingTroops, 0);

  const broke = resolveBarricadeImpact({ troops: 70 }, { hp: 40 });
  assert.equal(broke.blocked, false);
  assert.equal(broke.destroyed, true);
  assert.equal(broke.remainingTroops, 30);
});
