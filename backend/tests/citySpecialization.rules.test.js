import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseBalancedSpecialization, CITY_SPECIALIZATIONS, planRegionalSpecializations } from '../src/services/citySpecialization.rules.js';

test('thanh moi luon nhan mot chuyen mon dang it hon', () => {
  const counts = { CANH_TAC: 5, KHAI_KHOANG: 2, THU_CONG: 2, QUAN_SU: 4, THUONG_MAI: 3, HOC_THUAT: 2, HANG_HAI: 6 };
  const selected = chooseBalancedSpecialization(counts, 'BIEN', 'hai-khau');
  assert.ok(['KHAI_KHOANG', 'THU_CONG', 'HOC_THUAT'].includes(selected));
});

test('phan lien tiep giu chenh lech moi chuyen mon khong qua mot', () => {
  const counts = Object.fromEntries(CITY_SPECIALIZATIONS.map((code) => [code, 0]));
  for (let index = 0; index < 35; index += 1) {
    const selected = chooseBalancedSpecialization(counts, index % 2 ? 'BIEN' : 'DONG_BANG', `thanh-${index}`);
    counts[selected] += 1;
  }
  assert.ok(Math.max(...Object.values(counts)) - Math.min(...Object.values(counts)) <= 1);
});

test('năm thành trong một vùng được chia vai trò bổ trợ thay vì trùng chuyên môn', () => {
  const cities = [
    { id: 1, loaiDiaHinh: 'DONG_BANG', chuyenMon: 'CANH_TAC', phongThu: 90, doPhonVinh: 60 },
    { id: 2, loaiDiaHinh: 'NUI', chuyenMon: 'CANH_TAC', phongThu: 130, doPhonVinh: 45 },
    { id: 3, loaiDiaHinh: 'SONG', chuyenMon: 'CANH_TAC', phongThu: 80, doPhonVinh: 75 },
    { id: 4, loaiDiaHinh: 'RUNG', chuyenMon: 'CANH_TAC', phongThu: 85, doPhonVinh: 50 },
    { id: 5, loaiDiaHinh: 'DOI', chuyenMon: 'CANH_TAC', phongThu: 95, doPhonVinh: 55 },
  ];
  const plan = planRegionalSpecializations(cities);
  assert.equal(plan.length, 5);
  assert.equal(new Set(plan.map((row) => row.target)).size, 5);
  assert.ok(['KHAI_KHOANG', 'QUAN_SU'].includes(plan.find((row) => row.cityId === 2).target));
});
