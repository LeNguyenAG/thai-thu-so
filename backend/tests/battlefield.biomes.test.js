import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BATTLEFIELD_BIOMES,
  ENGINEERING_RULES,
  canBuildCustomRoad,
  canBuildTempCamp,
  computeCampBuildCost,
  computeRoadBuildCost,
  getBiomeForRegion,
  resolveTheaterBiome,
} from '../src/services/battlefield.biomes.js';

test('6 sinh cảnh Tam Quốc phân loại đúng theo 22 vùng đất và có chỉ số chiến thuật khác nhau', () => {
  assert.equal(Object.keys(BATTLEFIELD_BIOMES).length, 6);
  assert.equal(getBiomeForRegion('TU_LE').code, 'TRUNG_NGUYEN');
  assert.equal(getBiomeForRegion('KINH_CHAU').code, 'GIANG_NAM');
  assert.equal(getBiomeForRegion('ICH_CHAU').code, 'BA_THUC');
  assert.equal(getBiomeForRegion('LUONG_CHAU').code, 'THAO_NGUYEN');
  assert.equal(getBiomeForRegion('U_CHAU').code, 'BAC_CUONG');
  assert.equal(getBiomeForRegion('NAM_MAN').code, 'RUNG_RAM');

  // Khi Tư Lệ (Trung Nguyên) đánh Kinh Châu (Giang Nam), chiến trường mang sinh cảnh đặc trưng Giang Nam
  assert.equal(resolveTheaterBiome(['TU_LE', 'KINH_CHAU']).code, 'GIANG_NAM');
  // Trung Nguyên giảm 15% chi phí công binh
  assert.ok(computeRoadBuildCost(BATTLEFIELD_BIOMES.TRUNG_NGUYEN) < ENGINEERING_RULES.CONQUEST.ROAD_TROOP_COST);
  assert.ok(computeCampBuildCost(BATTLEFIELD_BIOMES.TRUNG_NGUYEN) < ENGINEERING_RULES.CONQUEST.CAMP_TROOP_COST);
});

test('công binh Mở Đường Mới kiểm tra chặt khoảng cách, quân số, giới hạn tuyến và trùng đường', () => {
  const adj = new Map([
    ['A', new Set(['B'])],
    ['B', new Set(['A'])],
    ['C', new Set()],
    ['FAR', new Set()],
  ]);
  const a = { code: 'A', ownerId: 'F1', x: 100, y: 100, troops: 45 };
  const b = { code: 'B', ownerId: 'F2', x: 300, y: 100, troops: 30 };
  const c = { code: 'C', ownerId: 'F2', x: 520, y: 180, troops: 30 };
  const far = { code: 'FAR', ownerId: 'F2', x: 1800, y: 1500, troops: 30 };

  // Đã nối sẵn -> từ chối
  assert.equal(canBuildCustomRoad({ fromNode: a, toNode: b, factionId: 'F1', adjacency: adj, biome: BATTLEFIELD_BIOMES.TRUNG_NGUYEN }).ok, false);
  // Quá xa -> từ chối
  assert.equal(canBuildCustomRoad({ fromNode: a, toNode: far, factionId: 'F1', adjacency: adj, biome: BATTLEFIELD_BIOMES.TRUNG_NGUYEN }).ok, false);
  // Hợp lệ -> duyệt và trừ đúng chi phí giảm 15% tại Trung Nguyên (17 quân)
  const okRes = canBuildCustomRoad({ fromNode: a, toNode: c, factionId: 'F1', adjacency: adj, existingCustomRoads: 1, biome: BATTLEFIELD_BIOMES.TRUNG_NGUYEN });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.cost, 17);
  // Quá giới hạn 4 tuyến -> từ chối
  assert.equal(canBuildCustomRoad({ fromNode: a, toNode: c, factionId: 'F1', adjacency: adj, existingCustomRoads: 4, biome: BATTLEFIELD_BIOMES.TRUNG_NGUYEN }).ok, false);
});

test('công binh Lập Doanh Trại Tạm kiểm tra quân số tối thiểu và giới hạn tối đa 2 trại/thế lực', () => {
  const weak = { code: 'A', ownerId: 'F1', troops: 20 };
  const strong = { code: 'A', ownerId: 'F1', troops: 55 };

  assert.equal(canBuildTempCamp({ sourceNode: weak, factionId: 'F1', existingTempCamps: 0, biome: BATTLEFIELD_BIOMES.BA_THUC }).ok, false);
  assert.equal(canBuildTempCamp({ sourceNode: strong, factionId: 'F1', existingTempCamps: 2, biome: BATTLEFIELD_BIOMES.BA_THUC }).ok, false);

  const ok = canBuildTempCamp({ sourceNode: strong, factionId: 'F1', existingTempCamps: 0, biome: BATTLEFIELD_BIOMES.BA_THUC });
  assert.equal(ok.ok, true);
  assert.equal(ok.cost, ENGINEERING_RULES.CONQUEST.CAMP_TROOP_COST);
  assert.equal(ok.duration, ENGINEERING_RULES.CONQUEST.CAMP_DURATION_SEC);
});

test('Pháo Mai Phục dọc đường có tầm bắn xa hơn Cung Thủ Doanh Trại và kiểm tra giới hạn chặt chẽ', async () => {
  const { canBuildAmbushCannon, ENGINEERING_RULES: FE_ENG } = await import('../../frontend/src/data/battlefieldBiomes.js');
  const { CITY_TIER_RULES: FE_TIERS, resolveAmbushCannonClash } = await import('../../frontend/src/data/conquestEngine.js');

  assert.equal(FE_TIERS.DOANH_TRAI_TAM.turret.kind, 'ARCHER');
  assert.ok(FE_TIERS.DOANH_TRAI_TAM.turret.range < FE_ENG.CONQUEST.CANNON_RANGE);

  const adj = new Map([['A', new Set(['B'])], ['B', new Set(['A'])]]);
  const a = { code: 'A', ownerId: 'F1', troops: 40 };
  const b = { code: 'B', ownerId: 'F2', troops: 30 };

  assert.equal(canBuildAmbushCannon({ fromNode: { ...a, troops: 15 }, toNode: b, factionId: 'F1', adjacency: adj, existingCannons: 0, existingCannonOnEdge: false, biome: BATTLEFIELD_BIOMES.BA_THUC }).ok, false);
  assert.equal(canBuildAmbushCannon({ fromNode: a, toNode: b, factionId: 'F1', adjacency: adj, existingCannons: 2, existingCannonOnEdge: false, biome: BATTLEFIELD_BIOMES.BA_THUC }).ok, false);
  assert.equal(canBuildAmbushCannon({ fromNode: a, toNode: b, factionId: 'F1', adjacency: adj, existingCannons: 0, existingCannonOnEdge: true, biome: BATTLEFIELD_BIOMES.BA_THUC }).ok, false);

  const ok = canBuildAmbushCannon({ fromNode: a, toNode: b, factionId: 'F1', adjacency: adj, existingCannons: 0, existingCannonOnEdge: false, biome: BATTLEFIELD_BIOMES.BA_THUC });
  assert.equal(ok.ok, true);
  assert.equal(ok.range, FE_ENG.CONQUEST.CANNON_RANGE);

  const held = resolveAmbushCannonClash({ troops: 12 }, { hp: 26 });
  assert.equal(held.destroyed, false);
  assert.equal(held.remainingHp, 14);
  const broken = resolveAmbushCannonClash({ troops: 35 }, { hp: 26 });
  assert.equal(broken.destroyed, true);
  assert.equal(broken.remainingTroops, 9);
});

test('Máu Tường Thành chặn công kích trước khi vỡ, tự hồi máu sau khi chiếm & Tướng có HP hồi tại thành + 6 animation riêng', async () => {
  const {
    CITY_TIER_RULES: FE_TIERS,
    GENERAL_GARRISON_BUFFS: FE_GENS,
    initGeneralCombatState,
    resolveConquestArrival: feResolveArrival,
    tickCityWallRegen,
    tickGeneralHealing,
  } = await import('../../frontend/src/data/conquestEngine.js');
  const { LAM_AP_DEFAULT_CITIES, LAM_AP_DEFAULT_GENERALS } = await import('../src/services/arena.service.js');

  // 1. Lâm Ấp đủ 5 thành chuẩn form & 6 danh tướng cổ
  assert.equal(LAM_AP_DEFAULT_CITIES.length, 5);
  assert.equal(LAM_AP_DEFAULT_CITIES[0].ten, 'Khu Túc');
  assert.equal(LAM_AP_DEFAULT_GENERALS.length, 6);

  // 2. Đủ 6 loại tướng đều có animation riêng biệt, maxHp, healPerSec và tác động Phe Ta + Phe Địch
  const styles = new Set();
  for (const [role, g] of Object.entries(FE_GENS)) {
    assert.ok(g.maxHp >= 100, `${role} thiếu maxHp`);
    assert.ok(g.healPerSec > 0, `${role} thiếu healPerSec`);
    assert.ok(g.allySummary && g.enemySummary, `${role} thiếu mô tả tác động Ta/Địch`);
    styles.add(g.animStyle);
  }
  assert.equal(styles.size, 6);

  // 3. Tầng 1: Tường Thành (80 HP) chặn đứng đợt công 30 lính -> quân thủ (40) còn nguyên 40, tường giảm máu!
  const node = { code: 'C1', ownerId: 'F2', tier: 'TRONG_TRAN', trait: 'XUONG_BINH', troops: 40, wallHp: 80, wallMaxHp: 80, wallRegenDelay: 0 };
  const attF = { id: 'F1', huntedBuffs: [], generals: [] };
  const defF = { id: 'F2', huntedBuffs: [], generals: [initGeneralCombatState({ role: 'PHO_TUONG_1', name: 'Trương Liêu', status: 'SAN_SANG', stationedCode: 'C1' })] };

  const held = feResolveArrival({ targetNode: node, convoy: { ownerId: 'F1', troops: 30, attackBonus: 0 }, attackerFaction: attF, defenderFaction: defF, allNodes: [node] });
  assert.equal(held.action, 'WALL_HELD');
  assert.equal(held.captured, false);
  assert.equal(held.nextTroops, 40);
  assert.ok(held.nextWallHp < 80 && held.nextWallHp > 0);

  // 4. Đợt tổng lực Đại Tướng phá vỡ tường & chiếm thành -> tường còn ~15% rồi tự hồi dần lên ngưỡng max!
  node.wallHp = held.nextWallHp;
  const captured = feResolveArrival({
    targetNode: node,
    convoy: { ownerId: 'F1', troops: 140, attackBonus: 0.25, general: { role: 'DAI_TUONG', name: 'Quan Vũ', hp: 160, maxHp: 160 } },
    attackerFaction: attF,
    defenderFaction: defF,
    allNodes: [node],
  });
  assert.equal(captured.action, 'CAPTURE');
  assert.equal(captured.wallBroken, true);
  assert.equal(captured.nextOwnerId, 'F1');
  assert.ok(captured.nextWallHp > 0 && captured.nextWallHp < node.wallMaxHp);

  node.ownerId = 'F1';
  node.wallHp = captured.nextWallHp;
  node.wallRegenDelay = 0;
  const beforeRegen = node.wallHp;
  tickCityWallRegen(node, attF, 10);
  assert.ok(node.wallHp > beforeRegen && node.wallHp <= FE_TIERS.TRONG_TRAN.wallMaxHp);

  // 5. Tướng bị thương rút về thành tự hồi máu dần theo thời gian (và hồi nhanh hơn khi có Quân Y Phó Tướng 2!)
  const woundedGen = initGeneralCombatState({ role: 'DAI_TUONG', name: 'Quan Vũ', status: 'SAN_SANG', stationedCode: 'C1', hp: 20, recovering: true });
  const medicGen = initGeneralCombatState({ role: 'PHO_TUONG_2', name: 'Hoa Đà', status: 'SAN_SANG', stationedCode: 'C1' });
  attF.generals = [woundedGen, medicGen];
  tickGeneralHealing(attF, { C1: node }, 10);
  assert.ok(woundedGen.hp > 60);
  assert.equal(woundedGen.recovering, false);
});
