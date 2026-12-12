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
