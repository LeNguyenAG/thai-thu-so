import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENA_REGIONS } from '../src/services/arena.rules.js';
import {
  CHESS_BOARD,
  CHESS_PIECES,
  applyChessAction,
  areRegionsAdjacent,
  awardPieceXp,
  buildBalancedRosterSpec,
  calculateCombatPreview,
  chooseBestAiChessMove,
  createInitialChessPieces,
  generateUniqueBorderBoard,
  getLegalActions,
  isMoveForbiddenByRepetition,
} from '../src/services/chess.rules.js';

test('tất cả 22 vùng khởi đầu công bằng ở Cấp 1 (đủ 6 Tướng + 9 Binh Chủng) và đánh ăn quân tự thăng cấp Lv.1→Lv.10', () => {
  assert.equal(areRegionsAdjacent('TU_LE', 'KINH_CHAU'), true);
  assert.equal(areRegionsAdjacent('TU_LE', 'LAM_AP'), false);

  const expectedTypes = [
    'CHU_CONG', 'DAI_TUONG', 'TIEN_PHONG', 'PHO_TUONG_1', 'PHO_TUONG_2', 'HAU_UNG',
    'BO_BINH', 'THUONG_BINH', 'CUNG_THU', 'NO_BINH', 'KY_BINH', 'KY_XA', 'THUY_BINH', 'CONG_THANH', 'HO_VE',
  ];

  for (const reg of ARENA_REGIONS) {
    const roster = buildBalancedRosterSpec(reg.code);
    assert.equal(roster.length, 16);
    for (const s of roster) {
      assert.equal(s.level, 1, `${reg.code} phải khởi đầu công bằng ở Cấp 1`);
    }
    const types = new Set(roster.map((x) => x.type));
    for (const t of expectedTypes) assert.ok(types.has(t), `${reg.code} thiếu quân ${t}`);
  }

  // Kiểm tra spawn đầy đủ 17 quân mỗi phe (16 + Thuyền Chở Quân) đều Lv.1
  const pieces = createInitialChessPieces({
    rosterA: buildBalancedRosterSpec('TU_LE'),
    rosterB: buildBalancedRosterSpec('KINH_CHAU'),
  });
  assert.equal(pieces.length, 34);
  assert.ok(pieces.every((p) => p.level === 1 && p.xp === 0));

  // Kiểm tra thăng cấp khi nhận XP (chuyên môn vùng +25% XP!)
  const specUnit = { id: 'u1', type: 'CUNG_THU', specialty: true, level: 1, xp: 0, hp: 70, maxHp: 88, atk: 46, alive: true };
  const lvRes = awardPieceXp(specUnit, 80); // 80 * 1.25 = 100 XP -> thăng cấp 2!
  assert.equal(lvRes.leveledUp, true);
  assert.equal(specUnit.level, 2);
  assert.ok(specUnit.maxHp > 88 && specUnit.atk > 46);
});

test('mỗi cặp vùng lân cận sinh bàn cờ rộng 14×12 độc nhất có Sông To 2 làn, Vịnh Biển Đông 3 cột và Đảo Đồi chiến lược', () => {
  const b1 = generateUniqueBorderBoard('TU_LE', 'KINH_CHAU');
  const b2 = generateUniqueBorderBoard('TAY_VUC', 'LUONG_CHAU');
  assert.equal(b1.grid.length, CHESS_BOARD.ROWS);
  assert.equal(b1.grid[0].length, CHESS_BOARD.COLS);
  assert.equal(b1.grid.length, 12);
  assert.equal(b1.grid[0].length, 14);
  assert.equal(b1.grid[0][6], 'THANH_TRI');
  assert.equal(b1.grid[11][6], 'THANH_TRI');
  assert.equal(b1.grid[5][12], 'DOI'); // Đảo Đồi ngoài biển Đông!
  assert.equal(b1.grid[4][13], 'BIEN'); // Biển Đông rộng cột 13
  assert.notEqual(JSON.stringify(b1.grid), JSON.stringify(b2.grid));
});

test('luật Pháo Thạch (Công thành binh) bắt buộc nhảy qua đúng 1 quân làm NGÒI như Cờ Tướng', () => {
  const grid = Array.from({ length: 12 }, () => Array(14).fill('DONG_BANG'));
  const cannon = { id: 'c1', side: 'SOUTH', type: 'CONG_THANH', row: 8, col: 6, hp: 100, maxHp: 100, atk: 70, level: 1, alive: true };
  const target = { id: 'e1', side: 'NORTH', type: 'HO_VE', row: 4, col: 6, hp: 150, maxHp: 150, atk: 40, level: 1, alive: true };

  assert.equal(getLegalActions(cannon, [cannon, target], grid).some((a) => a.kind === 'ATTACK' && a.targetId === 'e1'), false);

  const screen = { id: 's1', side: 'SOUTH', type: 'BO_BINH', row: 6, col: 6, hp: 100, maxHp: 100, atk: 40, level: 1, alive: true };
  assert.equal(getLegalActions(cannon, [cannon, screen, target], grid).some((a) => a.kind === 'ATTACK' && a.targetId === 'e1' && a.ranged), true);
});

test('Lâu Thuyền Phóng Tiễn (⛵ + 🏹) bắn thẳng từ sông/biển vào bờ địch và Thuyền chở Kỵ Binh (🚤 + 🐎) đổ bộ thần tốc 2 ô', () => {
  const grid = Array.from({ length: 12 }, () => Array(14).fill('DONG_BANG'));
  for (let c = 0; c < 14; c += 1) { grid[5][c] = 'SONG'; grid[6][c] = 'SONG'; }
  grid[5][11] = 'BIEN'; grid[6][11] = 'BIEN';

  // 1) Cung thủ lên Thủy Binh -> Lâu Thuyền bắn kiểm soát bờ Bắc!
  const ship = { id: 'sh1', side: 'SOUTH', type: 'THUY_BINH', short: 'THỦY', emoji: '⛵', row: 6, col: 11, hp: 130, maxHp: 130, atk: 46, level: 1, xp: 0, passenger: null, alive: true };
  const archer = { id: 'ar1', side: 'SOUTH', type: 'CUNG_THU', short: 'CUNG', emoji: '🏹', row: 7, col: 11, hp: 88, maxHp: 88, atk: 46, level: 1, xp: 0, passenger: null, alive: true };
  const coastEnemy = { id: 'en1', side: 'NORTH', type: 'BO_BINH', short: 'BỘ', emoji: '🗡️', row: 3, col: 11, hp: 118, maxHp: 118, atk: 48, level: 1, xp: 0, alive: true };

  const embarkAct = getLegalActions(archer, [ship, archer, coastEnemy], grid).find((a) => a.kind === 'EMBARK' && a.targetId === 'sh1');
  assert.ok(embarkAct);
  const afterEmbark = applyChessAction([ship, archer, coastEnemy], grid, 'ar1', embarkAct);
  const loadedShip = afterEmbark.pieces.find((p) => p.id === 'sh1');
  assert.equal(loadedShip.passenger?.id, 'ar1');

  // Từ (6,11) thuyền chở Cung có tầm bắn 3+1=4 ô -> bắn trúng địch ở (3,11)!
  const shipActs = getLegalActions(loadedShip, afterEmbark.pieces, grid);
  const navalFire = shipActs.find((a) => a.kind === 'ATTACK' && a.targetId === 'en1' && a.viaPassenger === true);
  assert.ok(navalFire, 'Thuyền chở Cung phải bắn được mục tiêu trên bờ!');
  const firePreview = calculateCombatPreview({ attacker: loadedShip, defender: coastEnemy, grid, pieces: afterEmbark.pieces, viaPassenger: true });
  assert.ok(firePreview.notes.some((n) => n.includes('Lâu Thuyền')));

  // 2) Kỵ binh lên Thuyền Chở Quân -> Đổ bộ thần tốc nhảy xa 2 ô vào bờ (từ hàng 5 nhảy thẳng lên hàng 3)!
  const boat = { id: 'b1', side: 'SOUTH', type: 'THUYEN_CHO', short: 'THUYỀN', emoji: '🚤', row: 5, col: 9, hp: 135, maxHp: 135, atk: 24, level: 1, xp: 0, passenger: null, alive: true };
  const cav = { id: 'kv1', side: 'SOUTH', type: 'KY_BINH', short: 'KỴ', emoji: '🐎', row: 4, col: 9, hp: 115, maxHp: 115, atk: 56, level: 1, xp: 0, passenger: null, alive: true };
  boat.passenger = { ...cav, alive: false };
  const boatActs = getLegalActions(boat, [boat], grid);
  const blitzLand = boatActs.find((a) => a.kind === 'DISEMBARK' && a.toRow === 3 && a.toCol === 9 && a.blitz === true);
  assert.ok(blitzLand, 'Thuyền chở Kỵ binh phải đổ bộ nhảy xa 2 ô được!');
  const landedState = applyChessAction([boat], grid, 'b1', blitzLand);
  const landedCav = landedState.pieces.find((p) => p.id === 'kv1');
  assert.equal(landedCav.row, 3);
  assert.equal(landedCav.blitzBonus, true);
});

test('Phục Kích Rừng Rậm (+35%), Bao Vây Gọng Kìm (+25%), Hỏa Công Thuyền (+25%) và Luật Cấm Đi Lặp hoạt động đúng', () => {
  const grid = Array.from({ length: 12 }, () => Array(14).fill('DONG_BANG'));
  grid[7][4] = 'RUNG';
  grid[5][8] = 'SONG';

  // Bộ binh đi vào Rừng -> kích hoạt ambushReady (+35% ST)
  const inf = { id: 'i1', side: 'SOUTH', type: 'BO_BINH', short: 'BỘ', emoji: '🗡️', row: 8, col: 4, hp: 118, maxHp: 118, atk: 48, level: 1, xp: 0, ambushReady: false, alive: true };
  const movedIntoForest = applyChessAction([inf], grid, 'i1', { kind: 'MOVE', toRow: 7, toCol: 4, steps: 1 });
  const ambusher = movedIntoForest.pieces.find((p) => p.id === 'i1');
  assert.equal(ambusher.ambushReady, true);

  // Kẻ địch bị 2 quân Nam kẹp (Gọng Kìm +25%) + Phục Kích (+35%)
  const ally = { id: 'a2', side: 'SOUTH', type: 'THUONG_BINH', short: 'THƯƠNG', emoji: '🔱', row: 6, col: 5, hp: 125, maxHp: 125, atk: 48, level: 1, alive: true };
  const enemy = { id: 'e2', side: 'NORTH', type: 'BO_BINH', short: 'BỘ', emoji: '🗡️', row: 6, col: 4, hp: 118, maxHp: 118, atk: 48, level: 1, alive: true };
  const ambushPrev = calculateCombatPreview({ attacker: ambusher, defender: enemy, grid, pieces: [ambusher, ally, enemy], moveSteps: 1 });
  assert.ok(ambushPrev.notes.some((n) => n.toUpperCase().includes('PHỤC KÍCH')));
  assert.ok(ambushPrev.notes.some((n) => n.includes('Gọng kìm')));

  // Cung thủ bắn Hỏa công vào thuyền địch trên sông (+25%)
  const archer = { id: 'ar2', side: 'SOUTH', type: 'CUNG_THU', row: 7, col: 8, hp: 88, maxHp: 88, atk: 46, level: 1, alive: true };
  const enemyShip = { id: 'es1', side: 'NORTH', type: 'THUY_BINH', row: 5, col: 8, hp: 130, maxHp: 130, atk: 46, level: 1, alive: true };
  const firePrev = calculateCombatPreview({ attacker: archer, defender: enemyShip, grid, pieces: [archer, enemyShip] });
  assert.ok(firePrev.notes.some((n) => n.includes('Hỏa công')));

  // Luật Cấm Đi Lặp (Trường Tróc)
  const history = [
    { pieceId: 'i1', kind: 'MOVE', fromR: 7, fromC: 5, toR: 6, toC: 5 },
    { pieceId: 'i1', kind: 'MOVE', fromR: 6, fromC: 5, toR: 7, toC: 5 },
    { pieceId: 'i1', kind: 'MOVE', fromR: 7, fromC: 5, toR: 6, toC: 5 },
    { pieceId: 'i1', kind: 'MOVE', fromR: 6, fromC: 5, toR: 7, toC: 5 },
  ];
  const mover = { id: 'i1', side: 'SOUTH', type: 'BO_BINH', row: 7, col: 5, hp: 118, maxHp: 118, atk: 48, level: 1, alive: true };
  assert.equal(isMoveForbiddenByRepetition(mover, 6, 5, history), true);
  assert.equal(getLegalActions(mover, [mover], grid, history).some((a) => a.kind === 'MOVE' && a.toRow === 6 && a.toCol === 5), false);
});

test('Hộ vệ gánh 40% sát thương Chủ Công, AI chiến thuật trả về strategyLabel và ăn Chủ Công thắng ngay', () => {
  const grid = Array.from({ length: 12 }, () => Array(14).fill('DONG_BANG'));
  const king = { id: 'kN', side: 'NORTH', type: 'CHU_CONG', category: 'GENERAL', short: 'SOÁI', emoji: '👑', row: 0, col: 6, hp: 50, maxHp: 180, atk: 50, level: 1, xp: 0, alive: true };
  const guard = { id: 'gN', side: 'NORTH', type: 'HO_VE', short: 'HỘ VỆ', emoji: '🛡️', row: 0, col: 5, hp: 160, maxHp: 160, atk: 42, level: 1, xp: 0, alive: true };
  const cav = { id: 'cS', side: 'SOUTH', type: 'KY_BINH', short: 'KỴ', emoji: '🐎', row: 2, col: 6, hp: 115, maxHp: 115, atk: 56, level: 1, xp: 0, alive: true };

  const prevWithGuard = calculateCombatPreview({ attacker: cav, defender: king, grid, pieces: [king, guard, cav], moveSteps: 2 });
  assert.ok(prevWithGuard.guardAbsorbed > 0);
  assert.equal(prevWithGuard.bodyguardId, 'gN');

  const aiMove = chooseBestAiChessMove('SOUTH', [king, cav], grid, []);
  assert.ok(aiMove);
  assert.ok(typeof aiMove.strategyLabel === 'string' && aiMove.strategyLabel.length > 0);
  assert.equal(aiMove.action.kind, 'ATTACK');
  assert.equal(aiMove.action.targetId, 'kN');
  const afterKill = applyChessAction([king, cav], grid, aiMove.pieceId, aiMove.action);
  assert.equal(afterKill.winner, 'SOUTH');
  // Ăn Chủ Công (+125 XP) giúp Kỵ binh tự thăng từ Lv.1 lên Lv.2!
  const promotedCav = afterKill.pieces.find((p) => p.id === 'cS');
  assert.equal(promotedCav.level, 2);
  assert.equal(Object.keys(CHESS_PIECES).length, 16);
});
