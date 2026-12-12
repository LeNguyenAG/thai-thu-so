import test from 'node:test';
import assert from 'node:assert/strict';
import { equipmentCoverage, UNIT_LOADOUTS } from '../src/services/equipment.rules.js';

test('kỵ binh chỉ hữu dụng theo món thiếu nhất là ngựa hoặc đao', () => {
  const result = equipmentCoverage('KY_BINH', 1000, { CHIEN_MA: 400, DAO_KY: 800 });
  assert.equal(result.usable, 400);
  assert.equal(result.missing, 600);
  assert.equal(result.coverage, 40);
  assert.match(result.fallback, /bộ binh/);
});

test('mọi binh chủng đều có bộ trang bị cụ thể', () => {
  assert.deepEqual(Object.keys(UNIT_LOADOUTS).sort(), ['BO_BINH', 'CONG_THANH', 'CUNG_THU', 'HO_VE', 'KY_BINH', 'KY_XA', 'NO_BINH', 'THUONG_BINH', 'THUY_BINH'].sort());
  assert.ok(Object.values(UNIT_LOADOUTS).every((items) => items.length >= 2));
});
