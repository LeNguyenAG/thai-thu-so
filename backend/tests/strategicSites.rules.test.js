import test from 'node:test';
import assert from 'node:assert/strict';
import { canShareSite, capturePower, extractionPlan, siteSeed, SITE_RULES } from '../src/services/strategicSites.rules.js';

test('điểm chiến lược sinh ổn định và phù hợp địa hình thành', () => {
  const city = { slug: 'thu-nghiem', ten: 'Thử Nghiệm', khuVuc: 'Sơn cốc', chau: 'ICH_CHAU', loaiDiaHinh: 'NUI', toaDoX: 30, toaDoY: 40 };
  const first = siteSeed(city, 1); const second = siteSeed(city, 1);
  assert.deepEqual(first, second);
  assert.ok(SITE_RULES[first.loai].terrains.includes('NUI'));
  assert.ok(first.truLuong > first.sanLuongCoBan);
});

test('liên minh được chia điểm nhưng vùng thù địch không được khai thác chung', () => {
  assert.equal(canShareSite('ICH_CHAU', 'ICH_CHAU', false), true);
  assert.equal(canShareSite('ICH_CHAU', 'KINH_CHAU', true), true);
  assert.equal(canShareSite('ICH_CHAU', 'KINH_CHAU', false), false);
});

test('sản lượng chia theo tỷ lệ và không vượt sản lượng điểm', () => {
  const site = { loai: 'MO_SAT', sanLuongCoBan: 101, truLuong: 1000 };
  const plan = extractionPlan(site, [{ thanhId: 1, tyLeChia: 60, dangKhaiThac: true }, { thanhId: 2, tyLeChia: 40, dangKhaiThac: true }]);
  assert.deepEqual(plan.map((row) => row.amount), [60, 40]);
  assert.ok(plan.reduce((sum, row) => sum + row.amount, 0) <= 101);
});

test('chỉ huy, quân số và tính cách làm thay đổi sức cắm cờ', () => {
  const cautious = capturePower({ troops: 200, commander: 70, distance: 8, defense: 40, style: 'CAN_TRONG' });
  const strategic = capturePower({ troops: 200, commander: 70, distance: 8, defense: 40, style: 'CHIEN_LUOC' });
  assert.ok(strategic > cautious);
});
