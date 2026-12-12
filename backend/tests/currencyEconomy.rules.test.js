import test from 'node:test';
import assert from 'node:assert/strict';
import { currencyExchangeQuote, currencyWorkshopForecast, normalizedLegacyGold } from '../src/services/currencyEconomy.rules.js';

test('kim ngân chỉ được luyện tại thành chuyên môn khai khoáng', () => {
  const buildings = [{ loai: 'XUONG_DUC_BAC', capDo: 2 }, { loai: 'LO_LUYEN_VANG', capDo: 2 }];
  const inventory = { BAC_THO: 100, SA_KHOANG_VANG: 20, GO: 100 };
  const blocked = currencyWorkshopForecast({ chuyenMon: 'THUONG_MAI' }, buildings, inventory);
  assert.equal(blocked.silverMinted, 0);
  assert.equal(blocked.goldSmelted, 0);
  const active = currencyWorkshopForecast({ chuyenMon: 'KHAI_KHOANG' }, buildings, inventory);
  assert.equal(active.silverMinted, 416);
  assert.equal(active.goldSmelted, 4);
  assert.deepEqual(active.consumes, { BAC_THO: 16, GO: 16, SA_KHOANG_VANG: 4 });
});

test('đổi kim ngân có chênh lệch và không thể tạo tiền vòng', () => {
  const buy = currencyExchangeQuote('BUY_GOLD', 10);
  const sell = currencyExchangeQuote('SELL_GOLD', 10);
  assert.equal(buy.silver, 1260);
  assert.equal(sell.silver, 1140);
  assert.ok(sell.silver < buy.silver);
});

test('chỉ chuẩn hóa sentinel vàng 10000 cũ', () => {
  assert.equal(normalizedLegacyGold(10000), 2500);
  assert.equal(normalizedLegacyGold(777), 777);
  assert.equal(normalizedLegacyGold(10000, { capDoThanh: 5, doPhonVinh: 70 }), 505);
});
