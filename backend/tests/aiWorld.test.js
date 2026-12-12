import test from 'node:test';
import assert from 'node:assert/strict';
import { alliancePairs, canAttackTarget, expeditionUnits, planArmyLifecycle, targetScore, warChance } from '../src/services/aiWorld.rules.js';

test('AI never attacks its controlled region or an explicit regional alliance', () => {
  const alliances = alliancePairs([{ vungNguon: 'KINH_CHAU', vungDich: 'DU_CHAU', quanHe: 'DONG_MINH' }]);
  const base = { id: 1, pheId: 1, chau: 'KINH_CHAU', vungKiemSoat: 'KINH_CHAU' };
  assert.equal(canAttackTarget(base, { id: 2, pheId: 9, chau: 'DUONG_CHAU', vungKiemSoat: 'KINH_CHAU' }, { alliances }), false);
  assert.equal(canAttackTarget(base, { id: 3, pheId: 2, chau: 'DU_CHAU', vungKiemSoat: 'DU_CHAU' }, { alliances }), false);
});

test('faction flags do not create alliances; control region enables recapture', () => {
  const attacker = { id: 1, pheId: 7, chau: 'KINH_CHAU', vungKiemSoat: 'KINH_CHAU' };
  const target = { id: 2, pheId: 7, chau: 'KINH_CHAU', vungKiemSoat: 'DU_CHAU' };
  assert.equal(canAttackTarget(attacker, target), true);
  const sameControl = { ...target, vungKiemSoat: 'KINH_CHAU' };
  assert.equal(canAttackTarget(attacker, sameControl), false);
  const sameFlagDifferentRegions = { id: 3, pheId: 7, chau: 'DUONG_CHAU', vungKiemSoat: 'DUONG_CHAU' };
  assert.equal(canAttackTarget(attacker, sameFlagDifferentRegions), true);
});

test('legacy occupation records remain compatible before migration', () => {
  const attacker = { id: 1, pheId: 7, chau: 'KINH_CHAU' };
  const target = { id: 2, pheId: 9, chau: 'KINH_CHAU' };
  assert.equal(canAttackTarget(attacker, target), false);
  assert.equal(canAttackTarget(attacker, target, { occupied: new Map([[2, 7]]) }), true);
});

test('recapture and grudges outweigh an ordinary distant target', () => {
  const attacker = { toaDoX: 10, toaDoY: 10, phongThu: 100 };
  const near = { toaDoX: 20, toaDoY: 10, phongThu: 100 };
  assert.ok(targetScore(attacker, near, { recapture: true, grudge: 2, random: 0 }) > targetScore(attacker, near, { random: 0 }));
  assert.ok(warChance({ phongCachAI: 'CAN_TRONG' }, { hasOccupiedHomeland: true }) > warChance({ phongCachAI: 'THAM_VONG' }));
});

test('AI hiếu chiến thường xuyên hơn nhưng vẫn phân biệt tính cách và thù địch', () => {
  const cautious = warChance({ phongCachAI: 'CAN_TRONG' });
  const ambitious = warChance({ phongCachAI: 'THAM_VONG' });
  const hostile = warChance({ phongCachAI: 'THAM_VONG' }, { hostile: true });
  assert.ok(cautious >= .15);
  assert.ok(ambitious > cautious);
  assert.ok(hostile > ambitious);
  assert.ok(hostile <= .9);
});

test('army lifecycle and expedition preserve garrison constraints', () => {
  const armies = [{ binhChung: 'BO_BINH', soLuong: 1000, dangThuThanh: 700, tinhNhue: 40 }];
  assert.deepEqual(expeditionUnits(armies, 'THAM_VONG'), { 'BO_BINH@1': 140 });
  const plan = planArmyLifecycle({ danSo: 20000, nganKho: 10000, khoLuong: 10000, danCu: { dinhTrang: 4400, luongNhapNguCoBan: 12 } }, armies, 2, 0);
  assert.ok(plan.recruits >= 0);
  assert.ok(plan.silverCost <= 10000 && plan.foodCost <= 10000);
  assert.equal(plan.enlistmentPay, plan.recruits * 12);
  assert.equal(plan.silverCost, plan.recruits * 15);
  assert.ok(plan.recruits >= 70);
});

test('AI toàn quyền cũng không tuyển vượt nguồn đinh tráng sẵn lòng', () => {
  const plan = planArmyLifecycle({ danSo: 100000, nganKho: 100000, khoLuong: 100000, danCu: { dinhTrang: 120, luongNhapNguCoBan: 8 } }, [], 10, 0);
  assert.ok(plan.capacity <= 120);
  assert.ok(plan.recruits <= plan.capacity);
});
