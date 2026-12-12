import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AMBUSH_RULES,
  CONQUEST_CONSTANTS,
  CONQUEST_WEATHER_EVENTS,
  FOG_OF_WAR_RULES,
  buildTacticalTerrainFeatures,
  canDeployAmbushSquad,
  computePointTerrainEffect,
  evaluateNodeVisibility,
} from '../../frontend/src/data/conquestEngine.js';

test('Sương Mù Chiến Tranh: ẩn quân số địch mặc định, lộ khi quân ta áp sát/mai phục và kích hoạt Thám Báo 7s khi địch áp đảo >= 1.5x', () => {
  const nodes = [
    { code: 'A', ownerId: 'F1', x: 400, y: 500, troops: 30 },
    { code: 'B', ownerId: 'F2', x: 900, y: 500, troops: 35 }, // Chưa gấp 1.5x (cần >= 45)
    { code: 'C', ownerId: 'F2', x: 1500, y: 500, troops: 80 }, // Không giáp biên F1
  ];
  const adjacency = new Map([
    ['A', new Set(['B'])],
    ['B', new Set(['A', 'C'])],
    ['C', new Set(['B'])],
  ]);
  const intelMemory = {};
  const factionById = { F1: { id: 'F1', teamId: 'FFA' }, F2: { id: 'F2', teamId: 'FFA' } };

  // Thành mình luôn thấy; thành địch B (35 < 45) và C bị ẩn!
  assert.equal(evaluateNodeVisibility({ node: nodes[0], viewerFactionId: 'F1', factionById, nodes, adjacency, intelMemory, elapsed: 10 }).visible, true);
  assert.equal(evaluateNodeVisibility({ node: nodes[1], viewerFactionId: 'F1', factionById, nodes, adjacency, intelMemory, elapsed: 10 }).visible, false);
  assert.equal(evaluateNodeVisibility({ node: nodes[2], viewerFactionId: 'F1', factionById, nodes, adjacency, intelMemory, elapsed: 10 }).visible, false);

  // Khi quân ta đi lại gần thành B trong tầm trinh sát -> lộ rõ + lưu ký ức 8s!
  const nearVis = evaluateNodeVisibility({
    node: nodes[1], viewerFactionId: 'F1', factionById, nodes, adjacency, intelMemory, elapsed: 12,
    convoys: [{ ownerId: 'F1', isBandit: false, x: 760, y: 500, toCode: 'A' }],
  });
  assert.equal(nearVis.visible, true);
  assert.equal(nearVis.reason, 'SCOUT');

  // Khi thành B địch tích lên 50 quân (>= 1.5 * 30 = 45) -> Thám báo khẩn cấp lộ đúng 7s rồi ẩn lại!
  nodes[1].troops = 50;
  const freshMem = {};
  const overwhelm = evaluateNodeVisibility({
    node: nodes[1], viewerFactionId: 'F1', factionById, nodes, adjacency, intelMemory: freshMem, elapsed: 30,
  });
  assert.equal(overwhelm.visible, true);
  assert.equal(overwhelm.reason, 'OVERWHELM_INTEL');
  assert.equal(overwhelm.remainingSec, FOG_OF_WAR_RULES.OVERWHELM_REVEAL_SEC);

  // Sau 8 giây (elapsed = 38 > 30 + 7), thành B phải tự ẨN LẠI về '?' trong lúc hồi chiêu 18s!
  const hiddenAgain = evaluateNodeVisibility({
    node: nodes[1], viewerFactionId: 'F1', factionById, nodes, adjacency, intelMemory: freshMem, elapsed: 38,
  });
  assert.equal(hiddenAgain.visible, false);
});

test('Địa hình Sông Chắn Ngang, Núi Hiểm Yếu & Thời Tiết Động ảnh hưởng chuẩn xác tốc độ hành quân', () => {
  assert.ok(CONQUEST_CONSTANTS.BASE_MARCH_SPEED <= 42);
  const tf = buildTacticalTerrainFeatures(3200, 1800, { id: 'GIANG_NAM' }, []);
  assert.ok(tf.river.points.length >= 10);
  assert.equal(tf.mountains.length, 3);

  const midRiver = tf.river.points[Math.floor(tf.river.points.length / 2)];
  const clearRiver = computePointTerrainEffect(midRiver.x, midRiver.y, 1, tf, CONQUEST_WEATHER_EVENTS.QUANG_DANG);
  const floodRiver = computePointTerrainEffect(midRiver.x, midRiver.y, 1, tf, CONQUEST_WEATHER_EVENTS.NUOC_LEN);
  assert.equal(clearRiver.onRiver, true);
  assert.equal(floodRiver.onRiver, true);
  assert.ok(floodRiver.speedMult < clearRiver.speedMult);

  const m0 = tf.mountains[0];
  const snowMtn = computePointTerrainEffect(m0.x, m0.y, 1, tf, CONQUEST_WEATHER_EVENTS.BAO_TUYET);
  assert.equal(snowMtn.onMountain, true);
  assert.ok(snowMtn.speedMult < 0.6);
});

test('Mai Phục Dọc Đường kiểm tra chặt thành nối liền, quân tối thiểu và giới hạn tối đa 3 đạo/phe', () => {
  const fromNode = { code: 'A', ownerId: 'F1', troops: 30 };
  const toNode = { code: 'B', ownerId: 'F2', troops: 20 };
  const adjacency = new Map([['A', new Set(['B'])], ['B', new Set(['A'])]]);

  const ok = canDeployAmbushSquad({ fromNode, toNode, factionId: 'F1', adjacency, existingAmbushes: 0, ratio: 0.5 });
  assert.equal(ok.ok, true);
  assert.equal(ok.sendCount, 15);

  const maxOut = canDeployAmbushSquad({ fromNode, toNode, factionId: 'F1', adjacency, existingAmbushes: AMBUSH_RULES.MAX_PER_FACTION, ratio: 0.5 });
  assert.equal(maxOut.ok, false);
});
