import test from 'node:test';
import assert from 'node:assert/strict';
import { bulkDiscount, deliveryMinutes, GOLD_TO_SILVER, MARKET_CATALOG, marketInventoryBonus, marketQuote, marketRestockPlan, priceTrend, REGION_MAP_CATALOG } from '../src/services/market.rules.js';
import { MILITARY_EQUIPMENT } from '../src/services/equipment.rules.js';

const item = { soLuong: 10_000, tonKhoMucTieu: 10_000, giaGocBac: 100, nhuCau: 1 };

test('giá Chợ chỉ tăng theo tồn kho Chợ và nhu cầu của chính mặt hàng', () => {
  const abundant = marketQuote({ ...item, soLuong: 20_000 });
  const scarce = marketQuote({ ...item, soLuong: 700 });
  assert.ok(scarce.silverUnit > abundant.silverUnit * 2);
  assert.equal(marketQuote({ ...item, worldStock: 999_999 }).silverUnit, marketQuote(item).silverUnit);
});

test('mua lô lớn được giảm giá nhưng bán lại luôn thấp hơn giá mua', () => {
  assert.deepEqual([bulkDiscount(49), bulkDiscount(50), bulkDiscount(200), bulkDiscount(1000), bulkDiscount(5000)], [0, .035, .065, .1, .14]);
  assert.ok(marketQuote(item, 1, 'SELL').silverUnit < marketQuote(item, 1, 'BUY').silverUnit);
  assert.ok(marketQuote(item, 1000, 'BUY').silverUnit < marketQuote(item, 1, 'BUY').silverUnit);
});

test('giao hàng Chợ nhanh hơn 25% nhưng vẫn giữ tối thiểu một phút', () => {
  assert.equal(deliveryMinutes(1, 'TRANG'), 1);
  assert.equal(deliveryMinutes(1, 'DO'), 3);
  assert.equal(deliveryMinutes(20_000, 'LAP_LANH'), 9);
});

test('Chợ hồi kho theo phẩm cấp và luôn cứu tài nguyên thiết yếu cạn đáy', () => {
  const common = marketRestockPlan({ soLuong: 0, tonKhoMucTieu: 50_000, phamCap: 'TRANG', loaiKho: 'TAI_NGUYEN' }, 1);
  const rareMiss = marketRestockPlan({ soLuong: 2, tonKhoMucTieu: 30, phamCap: 'DEN', loaiKho: 'QUAN_KHI' }, .99);
  const full = marketRestockPlan({ soLuong: 100, tonKhoMucTieu: 100, phamCap: 'TRANG', loaiKho: 'TAI_NGUYEN' }, 0);
  assert.equal(common.emergency, true);
  assert.ok(common.amount >= 800 && common.amount <= 50_000);
  assert.equal(rareMiss.amount, 0);
  assert.equal(full.amount, 0);
});

test('quy đổi vàng, xu hướng và hiệu ứng vật phẩm độc quyền nhất quán', () => {
  const silver = marketQuote(item, 25, 'BUY', 'BAC');
  const gold = marketQuote(item, 25, 'BUY', 'VANG');
  assert.equal(gold.total, Math.ceil(silver.silverTotal / GOLD_TO_SILVER));
  assert.deepEqual(priceTrend(125, 100), { direction: 'UP', delta: 25, percent: 25 });
  assert.equal(marketInventoryBonus([{ soLuong: 1, hieuUng: { scoutingAccuracy: 15 } }], 'scoutingAccuracy'), 15);
});

test('Chợ có toàn bộ quân khí hiện hành và hàng chỉ bán tại Chợ', () => {
  for (const code of Object.keys(MILITARY_EQUIPMENT)) assert.ok(MARKET_CATALOG[code], `Thiếu quân khí ${code}`);
  for (const code of ['LUA_GAO', 'MUOI', 'DUOC_LIEU', 'HUYEN_SAT', 'NGUA_THIEN_LY', 'THIEN_CO_HOP']) assert.ok(MARKET_CATALOG[code], `Thiếu mặt hàng ${code}`);
  assert.equal(MARKET_CATALOG.THIEN_CO_HOP.marketOnly, true);
});

test('v1.24 giữ 40 vật phẩm chiến lược và thêm hai nguyên liệu kim ngân, tổng 84', () => {
  assert.equal(Object.keys(MARKET_CATALOG).length, 84);
  const maps = Object.values(MARKET_CATALOG).filter((row) => row.effect?.regionMap);
  assert.equal(maps.length, Object.keys(REGION_MAP_CATALOG).length);
  assert.equal(maps.length, 13);
  const newStrategic = Object.values(MARKET_CATALOG).filter((row) => row.marketOnly && (row.effect?.regionMap || row.group !== 'DOC_QUYEN_CHO'));
  assert.equal(newStrategic.length, 40);
  for (const row of newStrategic) { assert.ok(row.effect?.advantage, `${row.name} thiếu ưu điểm`); assert.ok(row.effect?.drawback, `${row.name} thiếu nhược điểm`); }
});
