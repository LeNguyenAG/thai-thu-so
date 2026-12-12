import test from 'node:test';
import assert from 'node:assert/strict';
import { assessTrade, calculateCaravan, specializationMultiplier } from '../src/services/trade.rules.js';

const origin = { toaDoX: 20, toaDoY: 30, loaiDiaHinh: 'DONG_BANG', trangThaiAnNinh: 'HOA_BINH' };
const near = { toaDoX: 24, toaDoY: 32, loaiDiaHinh: 'DONG_BANG', trangThaiAnNinh: 'HOA_BINH' };
const farMountain = { toaDoX: 78, toaDoY: 75, loaiDiaHinh: 'NUI', trangThaiAnNinh: 'CHIEN_TRANH' };

test('hệ thống định giá khế ước theo giá trị sử dụng của từng tài nguyên', () => {
  const fair = assessTrade({ offered: { LUA_GAO: 400 }, requested: { SAT: 100 } });
  const unfair = assessTrade({ offered: { LUA_GAO: 40 }, requested: { SAT: 100 } });
  assert.equal(fair.systemRatio, 1);
  assert.equal(fair.fairness, 100);
  assert.ok(unfair.fairness < fair.fairness);
});

test('đường xa, núi và chiến tranh cần nhiều hộ vệ hơn và có rủi ro cao hơn', () => {
  const shortTrip = calculateCaravan(origin, near, { LUA_GAO: 1000 }, 20);
  const dangerousTrip = calculateCaravan(origin, farMountain, { LUA_GAO: 1000 }, 20);
  assert.ok(dangerousTrip.distance > shortTrip.distance);
  assert.ok(dangerousTrip.recommendedEscort > shortTrip.recommendedEscort);
  assert.ok(dangerousTrip.risk > shortTrip.risk);
  assert.ok(dangerousTrip.cost > shortTrip.cost);
});

test('hộ vệ đủ làm giảm nguy cơ cướp nhưng không xóa sạch rủi ro', () => {
  const unguarded = calculateCaravan(origin, farMountain, { DA_QUY: 20 }, 0);
  const guarded = calculateCaravan(origin, farMountain, { DA_QUY: 20 }, unguarded.recommendedEscort);
  assert.ok(guarded.risk < unguarded.risk);
  assert.ok(guarded.risk >= 2);
});

test('chuyên môn tăng dần theo cấp và bị giới hạn ở 70 phần trăm', () => {
  const city = { chuyenMon: 'CANH_TAC', loaiDiaHinh: 'SA_MAC' };
  assert.equal(specializationMultiplier({ ...city, capChuyenMon: 1 }, 'SAT'), 1);
  assert.equal(specializationMultiplier({ ...city, capChuyenMon: 1 }, 'LUA_GAO'), 1.07);
  assert.equal(specializationMultiplier({ ...city, capChuyenMon: 99 }, 'LUA_GAO'), 1.7);
});

test('hướng chuyên môn được địa thế khuyên chọn nhận thêm hệ số', () => {
  const forestCraft = specializationMultiplier({ chuyenMon: 'THU_CONG', capChuyenMon: 3, loaiDiaHinh: 'RUNG' }, 'GO');
  const desertCraft = specializationMultiplier({ chuyenMon: 'THU_CONG', capChuyenMon: 3, loaiDiaHinh: 'SA_MAC' }, 'GO');
  assert.ok(forestCraft > desertCraft);
});
