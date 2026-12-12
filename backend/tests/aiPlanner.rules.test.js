import test from 'node:test';
import assert from 'node:assert/strict';
import { aiPriorities, AI_PERSONALITIES, declaredRatio } from '../src/services/aiPlanner.rules.js';

test('tám tính cách AI có hồ sơ lợi ích khác nhau', () => {
  assert.equal(Object.keys(AI_PERSONALITIES).length, 8);
  assert.ok(AI_PERSONALITIES.THUONG_GIA.economy > AI_PERSONALITIES.THUONG_GIA.military);
  assert.ok(AI_PERSONALITIES.DOC_DOAN.military > AI_PERSONALITIES.NHAN_DUC.military);
});

test('AI đổi ưu tiên theo thiếu lương và áp lực quân sự', () => {
  const city = { phongCachAI: 'NHAN_DUC', khoLuong: 100, danSo: 30000, triAn: 35 };
  assert.equal(aiPriorities(city, { ownPower: 1000, enemyPower: 1500 })[0].action, 'ON_DINH');
  const strategist = { phongCachAI: 'CHIEN_LUOC', khoLuong: 90000, danSo: 20000, triAn: 85 };
  const priorities = aiPriorities(strategist, { ownPower: 1200, enemyPower: 2400, bestSiteValue: 200 });
  assert.ok(priorities.some((row) => row.action === 'QUAN_SU'));
  assert.ok(priorities.some((row) => row.action === 'CHIEM_DIEM'));
});

test('AI chỉ khai đúng hoặc thấp hơn số thật', () => {
  for (const style of Object.keys(AI_PERSONALITIES)) for (const seed of [0, .2, .7, 1]) {
    const ratio = declaredRatio(style, seed);
    assert.ok(ratio >= .28 && ratio <= 1);
  }
});
