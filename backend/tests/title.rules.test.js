import test from 'node:test';
import assert from 'node:assert/strict';
import { meetsTitleRequirement, TITLE_REQUIREMENTS } from '../src/services/title.service.js';

test('đường trị dân cần đủ công lao, cấp thành, uy tín và phồn vinh', () => {
  const qualified = { congLao: 2100, bestCity: { capDoThanh: 5, uyTin: 70, doPhonVinh: 68 } };
  assert.equal(meetsTitleRequirement('HAU', qualified), true);
  assert.equal(meetsTitleRequirement('HAU', { ...qualified, congLao: 2099 }), false);
  assert.equal(meetsTitleRequirement('HAU', { ...qualified, bestCity: { ...qualified.bestCity, uyTin: 69 } }), false);
});

test('đường quân công cho phép bù một phần tiêu chuẩn thành nhưng không bỏ nền tảng cai trị', () => {
  const warHero = { congLao: 2100, victories: 7, conquests: 2, bestCity: { capDoThanh: 3, uyTin: 62, doPhonVinh: 60 } };
  assert.equal(meetsTitleRequirement('HAU', warHero), true);
  assert.equal(meetsTitleRequirement('HAU', { ...warHero, victories: 6 }), false);
  assert.equal(meetsTitleRequirement('HAU', { ...warHero, bestCity: { ...warHero.bestCity, uyTin: 61 } }), false);
});

test('Vương có ngưỡng cao và Thiên tử có chuẩn tranh ngôi riêng', () => {
  assert.equal(meetsTitleRequirement('VUONG', { congLao: 5000, bestCity: { capDoThanh: 9, uyTin: 85, doPhonVinh: 80 } }), true);
  assert.equal(meetsTitleRequirement('THIEN_TU', { congLao: 9000, bestCity: { capDoThanh: 11, uyTin: 92, doPhonVinh: 88 } }), true);
  assert.equal(TITLE_REQUIREMENTS.THIEN_TU.canVuongTuoc, true);
});

test('có thành không còn mặc định nhận Nam tước nếu chưa đủ thực lực', () => {
  assert.equal(meetsTitleRequirement('NAM', { congLao: 900, bestCity: { capDoThanh: 1, uyTin: 80, doPhonVinh: 80 }, territoryCount: 1 }), false);
  assert.equal(meetsTitleRequirement('NAM', { congLao: 900, bestCity: { capDoThanh: 2, uyTin: 55, doPhonVinh: 55 }, territoryCount: 1 }), true);
});

test('tài lực hoặc quân lực mở đường thăng tước nhưng vẫn cần công lao và nền thành', () => {
  const city = { capDoThanh: 4, uyTin: 60, doPhonVinh: 58 };
  assert.equal(meetsTitleRequirement('HAU', { congLao: 2100, bestCity: city, financialPower: 400000, influence: 1250, territoryCount: 2 }), true);
  assert.equal(meetsTitleRequirement('HAU', { congLao: 2100, bestCity: city, armyPower: 7500, victories: 5, conquests: 1 }), true);
  assert.equal(meetsTitleRequirement('HAU', { congLao: 2099, bestCity: city, financialPower: 900000, influence: 3000, territoryCount: 4 }), false);
});
