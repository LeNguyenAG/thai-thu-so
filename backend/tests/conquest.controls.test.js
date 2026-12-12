import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTROL_ACTIONS,
  CONTROL_PRESETS,
  applyPresetToProfile,
  collectAllBoundKeys,
  formatBindingLabel,
  rebindProfileAction,
  resolveActionForInput,
} from '../../frontend/src/data/conquestControls.js';

test('đủ 3 bộ điều khiển chuẩn: Bàn Phím Trái (WASD), Bàn Phím Phải (↑↓←→) và Chuột Toàn Năng (Scroll + 2 nút hông)', () => {
  assert.ok(CONTROL_PRESETS.LEFT_KB);
  assert.ok(CONTROL_PRESETS.RIGHT_KB);
  assert.ok(CONTROL_PRESETS.MOUSE);
  assert.equal(CONTROL_ACTIONS.length, 14);

  const left = applyPresetToProfile('LEFT_KB');
  assert.equal(left.usesMouseAim, false);
  assert.equal(resolveActionForInput(left, 'KeyW'), 'up');
  assert.equal(resolveActionForInput(left, 'Space'), 'selectSend');
  assert.equal(resolveActionForInput(left, 'KeyF'), 'selectSend'); // phím phụ F vẫn ăn
  assert.equal(resolveActionForInput(left, 'KeyB'), 'buildCannon');
  assert.equal(resolveActionForInput(left, 'KeyX'), 'deployAmbush');

  const right = applyPresetToProfile('RIGHT_KB');
  assert.equal(resolveActionForInput(right, 'ArrowRight'), 'right');
  assert.equal(resolveActionForInput(right, 'Numpad0'), 'selectSend');
  assert.equal(resolveActionForInput(right, 'Enter'), 'selectSend');
  assert.equal(resolveActionForInput(right, 'Numpad2'), 'buildCannon');

  const mouse = applyPresetToProfile('MOUSE');
  assert.equal(mouse.usesMouseAim, true);
  assert.equal(resolveActionForInput(mouse, 'Mouse0'), 'selectSend');
  assert.equal(resolveActionForInput(mouse, 'Mouse2'), 'deployGeneral');
  assert.equal(resolveActionForInput(mouse, 'Mouse1'), 'massRally');
  assert.equal(resolveActionForInput(mouse, 'WheelUp'), 'ratioUp');
  assert.equal(resolveActionForInput(mouse, 'WheelDown'), 'ratioDown');
  assert.equal(resolveActionForInput(mouse, 'Mouse4'), 'useItem');
  assert.equal(resolveActionForInput(mouse, 'Mouse3'), 'buildRoad');
});

import {
  ARENA_CONTROL_PRESETS,
  applyArenaPreset,
  isArenaActionHeld,
  rebindArenaAction,
  resolveArenaActionForInput,
} from '../../frontend/src/data/arenaControls.js';
import { ARENA_CONSTANTS, buildGridFromPreset } from '../../frontend/src/data/arenaEngine.js';
import { CITY_TIER_RULES, CONQUEST_CONSTANTS, computeCitadelTurretDamage } from '../../frontend/src/data/conquestEngine.js';

test('tự tùy chỉnh gán lại từng thao tác (cả phím lẫn chuột/scroll/nút hông) tự động xóa trùng nút trong cùng hồ sơ', () => {
  const base = applyPresetToProfile('MOUSE');
  const rebound = rebindProfileAction(base, 'buildCamp', 'Mouse4');

  assert.equal(rebound.preset, 'CUSTOM');
  assert.equal(rebound.bindings.buildCamp, 'Mouse4');
  assert.equal(rebound.bindings.useItem, ''); // tự gỡ trùng khỏi thao tác cũ!
  assert.equal(resolveActionForInput(rebound, 'Mouse4'), 'buildCamp');
  assert.equal(formatBindingLabel('Mouse4'), '🖱️ Hông Trên (Fwd)');
  assert.equal(formatBindingLabel('Mouse3'), '🖱️ Hông Dưới (Back)');
  assert.equal(formatBindingLabel('WheelUp'), '🖱️ Cuộn Lên');

  const keySet = collectAllBoundKeys({ F1: applyPresetToProfile('LEFT_KB'), F2: applyPresetToProfile('MOUSE') }, ['F1', 'F2']);
  assert.equal(keySet.has('KeyW'), true);
  assert.equal(keySet.has('Mouse0'), false); // boundKeySet chỉ chứa phím bàn phím
});

test('Game 2 Chiến Thế Lực: thành trì trâu hơn, Đô Thành có Đại Bác bắn dọc đường và tốc hành quân chậm chiến thuật', () => {
  assert.ok(CONQUEST_CONSTANTS.BASE_MARCH_SPEED <= 55);
  assert.ok(CITY_TIER_RULES.DO_THANH.defenseBonus >= 0.3);
  assert.equal(CITY_TIER_RULES.DO_THANH.turret.kind, 'CANNON');
  assert.ok(CITY_TIER_RULES.DO_THANH.turret.range >= 320);
  assert.ok(CITY_TIER_RULES.DO_THANH.turret.splashRadius >= 70);

  const grandCity = { tier: 'DO_THANH', ownerId: 'F1', troops: 90 };
  const dmgBase = computeCitadelTurretDamage(grandCity, false);
  const dmgPho1 = computeCitadelTurretDamage(grandCity, true);
  assert.ok(dmgBase >= 5);
  assert.equal(dmgPho1, dmgBase + 1);
});

test('Game 1 Sa Bàn Rút Gỗ: lưới mở rộng 6×7 (42 ô) dàn được đại quân và đủ 3 bộ điều khiển Chuột / Trái / Phải', () => {
  assert.equal(ARENA_CONSTANTS.GRID_COLS, 6);
  assert.equal(ARENA_CONSTANTS.GRID_ROWS, 7);
  const grid = buildGridFromPreset({ presetKey: 'PHUONG_TRAN', normalCount: 28, eliteCount: 3, fortCount: 4, generalRoles: ['DAI_TUONG', 'PHO_TUONG_1', 'CHU_CONG'] });
  assert.equal(grid.length, 42);
  assert.equal(grid.filter((c) => c.type === 'NORMAL').length, 28);
  assert.equal(grid.filter((c) => c.type === 'ELITE').length, 3);
  assert.equal(grid.filter((c) => c.type === 'FORT').length, 4);

  const mouseP = applyArenaPreset('MOUSE');
  assert.equal(mouseP.usesMouseAim, true);
  assert.equal(resolveArenaActionForInput(mouseP, 'Mouse0'), 'fire');
  assert.equal(resolveArenaActionForInput(mouseP, 'Mouse2'), 'mouseMove');
  assert.equal(resolveArenaActionForInput(mouseP, 'WheelUp'), 'skill');
  assert.equal(resolveArenaActionForInput(mouseP, 'Mouse4'), 'buildRoad');
  assert.equal(resolveArenaActionForInput(mouseP, 'Mouse3'), 'buildCamp');

  const rightP = applyArenaPreset('RIGHT_KB');
  assert.equal(isArenaActionHeld(rightP, 'fire', new Set(['Enter'])), true);
  assert.equal(isArenaActionHeld(rightP, 'fire', new Set(['Numpad0'])), true);
  assert.equal(isArenaActionHeld(rightP, 'up', new Set(['ArrowUp'])), true);

  const customP = rebindArenaAction(mouseP, 'precision', 'Mouse4');
  assert.equal(customP.bindings.precision, 'Mouse4');
  assert.equal(customP.bindings.buildRoad, '');
  assert.equal(Object.keys(ARENA_CONTROL_PRESETS).length, 3);
});
