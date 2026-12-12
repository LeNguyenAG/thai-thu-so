import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateEconomy, chooseAiTax, decideMemorial } from '../src/services/worldTick.rules.js';

test('thuế cao tăng ngân khố nhưng giảm dân ý', () => {
  const result = calculateEconomy({ danSo: 10_000, thueSuat: 0.3, khoLuong: 50_000, nganKho: 10_000, danY: 70 });
  assert.equal(result.sanLuong, 1000);
  assert.equal(result.luongNop, 300);
  assert.equal(result.thuNganKho, 600);
  assert.equal(result.khoLuong, 50_700);
  assert.equal(result.nganKho, 10_600);
  assert.equal(result.danY, 68);
});

test('AI nhân đức hạ thuế khi có thể', () => {
  const next = chooseAiTax({
    thueSuat: 0.18,
    khoLuong: 100_000,
    danSo: 10_000,
    danY: 70,
    nganKho: 60_000,
    phongCachAI: 'NHAN_DUC',
  });
  assert.equal(next, 0.17);
});

test('tấu xin cứu đói từ thành thiếu lương có cơ hội được chuẩn', () => {
  const result = decideMemorial(
    { id: 7, tieuDe: 'Xin cứu đói', noiDung: 'Dân thiếu lương vì thiên tai', mucDo: 'KHAN_CAP' },
    { uyTin: 75, khoLuong: 10_000, danY: 35, trangThaiAnNinh: 'HOA_BINH' },
  );
  assert.equal(result.trangThai, 'DA_CHAP_THUAN');
});
