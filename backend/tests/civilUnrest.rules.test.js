import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseAiOccupationPolicy, occupationDailyPlan, rebellionOutcome } from '../src/services/civilUnrest.rules.js';

const city = { danSo: 20000, danY: 40, thueSuat: .3, khoLuong: 3000, nganKho: 5000, phongThu: 80, chau: 'ICH_CHAU', vungKiemSoat: 'KINH_CHAU' };

test('thành bị chiếm thiếu lương và thuế cao tăng nguy cơ phản loạn', () => {
  const plan = occupationDailyPlan(city, { trungThanh: 30, batMan: 65, chinhSachCaiTri: 'DUNG_NGUOI_CU' }, 100);
  assert.equal(plan.occupied, true); assert.ok(plan.unrest > 65); assert.ok(plan.risk >= 60); assert.ok(plan.factors.includes('Thuế cao'));
});

test('an dân có hiệu quả hơn cưỡng chế về lòng trung thành', () => {
  const base = { trungThanh: 35, batMan: 60 };
  const gentle = occupationDailyPlan({ ...city, khoLuong: 50000, nganKho: 50000, thueSuat: .12 }, { ...base, chinhSachCaiTri: 'AN_DAN' }, 500);
  const harsh = occupationDailyPlan({ ...city, khoLuong: 50000, nganKho: 50000, thueSuat: .12 }, { ...base, chinhSachCaiTri: 'CUONG_CHE' }, 500);
  assert.ok(gentle.loyalty > harsh.loyalty); assert.ok(gentle.unrest < harsh.unrest);
});

test('nguy cơ cực cao chắc chắn phát động và quân nổi dậy mạnh có thể thắng', () => {
  const result = rebellionOutcome(city, { nguyCoPhanLoan: 95, batMan: 95 }, 10, 0);
  assert.equal(result.shouldRise, true); assert.equal(result.rebelVictory, true);
});

test('AI dùng an dân khi nguy cơ cao và còn đủ ngân khố', () => {
  assert.equal(chooseAiOccupationPolicy({ ...city, nganKho: 100000, khoLuong: 100000 }, { nguyCoPhanLoan: 75, batMan: 70 }), 'AN_DAN');
});
