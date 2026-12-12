import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregateArmyByType, armyAvailability, armyRowsToObject, armyStackKey, parseArmyStackKey } from '../src/services/armyStack.rules.js';
import { calculateBattleOdds, evaluateFormation } from '../src/services/military.rules.js';

test('mỗi binh chủng và cấp lính có khóa, quân số và quân thủ riêng', () => {
  const rows = [
    { binhChung: 'BO_BINH', capDo: 1, soLuong: 500, dangThuThanh: 200 },
    { binhChung: 'BO_BINH', capDo: 4, soLuong: 100, dangThuThanh: 20 },
  ];
  assert.equal(armyStackKey('BO_BINH', 4), 'BO_BINH@4');
  assert.deepEqual(parseArmyStackKey('BO_BINH@4'), { binhChung: 'BO_BINH', capDo: 4 });
  assert.deepEqual(armyRowsToObject(rows), { 'BO_BINH@1': 500, 'BO_BINH@4': 100 });
  assert.deepEqual(armyAvailability(rows), { 'BO_BINH@1': 300, 'BO_BINH@4': 80 });
});

test('trận pháp cộng quân cùng loại nhưng chiến lực vẫn tính riêng từng cấp', () => {
  const mixed = { 'BO_BINH@1': 100, 'BO_BINH@5': 100 };
  assert.deepEqual(aggregateArmyByType(mixed), { BO_BINH: 200 });
  assert.equal(evaluateFormation('XUNG_PHONG', mixed).eligible, true);
  const base = { army: { 'BO_BINH@1': 200 }, elite: 50, morale: 70, equipment: 70, food: 5000, commander: { leadership: 60, tactics: 60 } };
  const elite = { ...base, army: mixed };
  const defender = { ...base, army: { 'BO_BINH@1': 200 } };
  const context = { terrain: 'DONG_BANG', weather: 'QUANG_DANG', attackerFormation: 'CAN_THAN', defenderFormation: 'CAN_THAN' };
  assert.ok(calculateBattleOdds({ ...context, attacker: elite, defender }).attacker.score > calculateBattleOdds({ ...context, attacker: base, defender }).attacker.score);
});
