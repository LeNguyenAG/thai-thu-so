import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateImperialSeasonTax } from '../src/services/resourceEconomy.service.js';

test('thuế Tương Dương theo mùa tăng theo dân, phồn vinh và sản lượng', () => {
  const modest = calculateImperialSeasonTax({ nganKho: 50000, danSo: 12000, doPhonVinh: 55, sanLuongGio: 1000 });
  const prosperous = calculateImperialSeasonTax({ nganKho: 50000, danSo: 36000, doPhonVinh: 85, sanLuongGio: 5000 });
  assert.ok(modest >= 300);
  assert.ok(prosperous > modest);
});

test('thuế mùa không thể vượt số bạc thành đang có', () => {
  assert.equal(calculateImperialSeasonTax({ nganKho: 127, danSo: 100000, doPhonVinh: 100, sanLuongGio: 9000 }), 127);
});
