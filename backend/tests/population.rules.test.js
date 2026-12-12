import test from 'node:test';
import assert from 'node:assert/strict';
import { isPlayerAway, populationStructure, representativeHouseholds, volunteerPool } from '../src/services/population.rules.js';
import { recruitmentCost } from '../src/services/military.rules.js';

test('cơ cấu tầng lớp cộng đúng bằng dân số thành', () => {
  const result = populationStructure({ danSo: 20_000, danY: 72, trangThaiAnNinh: 'HOA_BINH', chuyenMon: 'CANH_TAC', doPhonVinh: 60 }, [{ loai: 'NONG_TRAI', capDo: 4 }]);
  const total = result.nongDan + result.thoThuCong + result.thuongNhan + result.quanLai + result.treEm + result.nguoiGia + result.danLuuTan;
  assert.equal(total, 20_000);
  assert.ok(result.dinhTrang > 0 && result.dinhTrang < 20_000);
});

test('hộ dân sinh ổn định và lưu rõ con một, giới tính, tuổi', () => {
  const city = { id: 7, chuyenMon: 'KHAI_KHOANG' };
  const first = representativeHouseholds(city, 3); const second = representativeHouseholds(city, 3);
  assert.deepEqual(first, second);
  assert.equal(first.length, 12);
  assert.ok(first.every((row) => row.soCon === row.soConTrai + row.soConGai));
  assert.ok(first.every((row) => row.conMot === (row.soCon === 1)));
  assert.ok(first.flatMap((row) => row.conCai).every((child) => ['NAM', 'NU'].includes(child.gioiTinh) && child.tuoi >= 0));
  assert.notEqual(representativeHouseholds(city, 3, 1, 2000)[0].maHo, first[0].maHo);
  assert.ok(first.every((row) => row.nguonDinh.every((person) => person.tuoi >= 18)));
  const nextYear = representativeHouseholds(city, 4);
  assert.equal(nextYear[0].maHo, first[0].maHo);
  assert.equal(nextYear[0].tenChuHo, first[0].tenChuHo);
  assert.equal(nextYear[0].tuoiChuHo, first[0].tuoiChuHo + 1);
  for (const year of [1, 17, 18, 145, 500]) {
    const households = representativeHouseholds(city, year, 240, 0);
    assert.ok(households.every((row) => row.tuoiChuHo >= 23 && row.tuoiChuHo <= 72));
    assert.ok(households.flatMap((row) => row.conCai).every((child) => child.tuoi >= 0 && child.tuoi <= 41));
    assert.ok(households.some((row) => row.nguonDinh.length > 0), `năm ${year} phải có hộ còn trai đinh`);
    assert.ok(households.every((row) => row.tenGiaCanh && row.hocVan >= 0 && row.hocVan <= 100));
  }
});

test('tiền nhập ngũ cao thu hút thêm người nhưng được trừ thật vào chi phí', () => {
  const low = volunteerPool({ dinhTrang: 3000, luongNhapNguCoBan: 4 }, 1000);
  const high = volunteerPool({ dinhTrang: 3000, luongNhapNguCoBan: 14 }, 1000);
  assert.ok(high.available > low.available);
  const exhausted = volunteerPool({ dinhTrang: 3000, luongNhapNguCoBan: 14, dinhDaTuyenNam: high.willing });
  assert.equal(exhausted.available, 0);
  const cost = recruitmentCost('BO_BINH', 100, 1, 12);
  assert.equal(cost.enlistmentPay, 1200);
  assert.equal(cost.gold, cost.equipmentSilver + cost.enlistmentPay);
});

test('AI chỉ coi người chơi vắng sau ngưỡng hoạt động', () => {
  const now = new Date('2026-09-02T12:00:00Z');
  const row = (lastActiveAt) => [{ active: true, role: 'GOVERNOR', user: { isActive: true, lastActiveAt } }];
  assert.equal(isPlayerAway(row('2026-09-02T11:58:00Z'), now, 15), false);
  assert.equal(isPlayerAway(row('2026-09-02T11:30:00Z'), now, 15), true);
  assert.equal(isPlayerAway([], now, 15), true);
});
