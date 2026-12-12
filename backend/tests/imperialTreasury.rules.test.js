import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAnnualRoyalTax, chooseAiRoyalTaxRates, chooseSpecialtyTaxResource } from '../src/services/imperialTreasury.rules.js';

test('thành khai khoáng nộp tài nguyên mạnh nhất đúng theo sản lượng thật', () => {
  const selected = chooseSpecialtyTaxResource('KHAI_KHOANG', { LUA_GAO: 90_000, DA: 42_000, SAT: 18_000, BAC_THO: 900 });
  assert.deepEqual(selected, { type: 'DA', production: 42_000, matchedSpecialization: true });
});

test('thuế năm tính riêng phần doanh thu và tài nguyên sở trường', () => {
  const tax = calculateAnnualRoyalTax({ annualIncome: 100_000, citySilver: 50_000, inventory: { DA: 9_000 }, production: { DA: 40_000, SAT: 12_000 }, specialization: 'KHAI_KHOANG', revenueRate: .15, resourceRate: .08 });
  assert.equal(tax.silverDue, 15_000);
  assert.equal(tax.silverPaid, 15_000);
  assert.equal(tax.resource.type, 'DA');
  assert.equal(tax.resource.due, 3_200);
  assert.equal(tax.resource.paid, 3_200);
});

test('không trừ âm kho thành và phần thiếu được ghi thành nợ thuế', () => {
  const tax = calculateAnnualRoyalTax({ annualIncome: 100_000, citySilver: 3_000, inventory: { LUA_GAO: 200 }, production: { LUA_GAO: 20_000 }, specialization: 'CANH_TAC', revenueRate: .12, resourceRate: .1 });
  assert.equal(tax.silverDue, 12_000);
  assert.equal(tax.silverPaid, 3_000);
  assert.equal(tax.resource.paid, 200);
  assert.equal(tax.resource.debt, 1_800);
});

test('AI tăng thuế khi dự trữ thấp và giảm khi quốc khố dư dả', () => {
  const low = chooseAiRoyalTaxRates({ cityCount: 10, treasurySilver: 20_000, treasuryGold: 0, treasuryResourceTotal: 1_000 });
  const high = chooseAiRoyalTaxRates({ cityCount: 10, treasurySilver: 800_000, treasuryGold: 2_000, treasuryResourceTotal: 60_000 });
  assert.ok(low.revenueRate > high.revenueRate);
  assert.ok(low.resourceRate > high.resourceRate);
  assert.equal(low.revenueRate, .22);
  assert.equal(high.revenueRate, .12);
});
