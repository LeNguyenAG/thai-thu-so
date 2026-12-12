import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMapInsights } from '../src/services/mapInsights.rules.js';

test('ban do xep hang the manh thanh va tong hop theo vung', () => {
  const cities = [
    { id: 1, chau: 'KY_CHAU', nganKho: 100000, doPhonVinh: 85, danSo: 20000, khoLuong: 5000, sanLuongGio: 200, phongThu: 30, daoQuan: [], taiNguyen: [{ loai: 'SAT', soLuong: 8000 }] },
    { id: 2, chau: 'KY_CHAU', nganKho: 10000, doPhonVinh: 40, danSo: 80000, khoLuong: 80000, sanLuongGio: 100, phongThu: 180, daoQuan: [{ soLuong: 10000, capDo: 5, tinhNhue: 90 }], taiNguyen: [{ loai: 'LUA_GAO', soLuong: 90000 }] },
    { id: 3, chau: 'ICH_CHAU', nganKho: 30000, doPhonVinh: 60, danSo: 35000, khoLuong: 25000, sanLuongGio: 150, phongThu: 90, daoQuan: [], taiNguyen: [{ loai: 'GO', soLuong: 12000 }] },
  ];
  const result = buildMapInsights(cities);
  const cityInsights = new Map(result.cities.map((row) => [row.id, row]));
  assert.equal(cityInsights.size, 3);
  assert.equal(result.regions.length, 2);
  assert.equal(cityInsights.get(2).primary, 'QUAN_SU');
  assert.equal(cityInsights.get(1).dominantResource, 'SAT');
});

test('nhan the manh va tai nguyen troi duoc phan deu tren tap thanh', () => {
  const specialties = ['CANH_TAC','KHAI_KHOANG','THU_CONG','QUAN_SU','THUONG_MAI','HOC_THUAT','HANG_HAI'];
  const resources = ['LUA_GAO','GO','DA','SAT','CA','VAI','MUOI','DUOC_LIEU','GIA_SUC','DO_GOM'];
  const cities = Array.from({ length: 18 }, (_, index) => ({
    id: index + 1, chau: `VUNG_${Math.floor(index / 2)}`, chuyenMon: specialties[index % specialties.length], loaiDiaDiem: index % 4 === 0 ? 'CANG_THI' : 'THANH_TRI',
    nganKho: 20000 + index * 1300, vang: 100 + index, doPhonVinh: 50 + index, danSo: 15000 + index * 900, khoLuong: 30000 + index * 1700,
    sanLuongGio: 100 + index * 7, phongThu: 70 + index * 3, triAn: 60 + index,
    daoQuan: [{ soLuong: 700 + index * 80, capDo: 1 + index % 4, tinhNhue: 30 + index }],
    taiNguyen: resources.map((loai, resourceIndex) => ({ loai, soLuong: 1200 + ((index + resourceIndex) % 7) * 130 })),
  }));
  const result = buildMapInsights(cities);
  const strengthCounts = Object.values(result.cities.reduce((counts, row) => ({ ...counts, [row.primary]: (counts[row.primary] || 0) + 1 }), {}));
  const resourceCounts = Object.values(result.cities.reduce((counts, row) => ({ ...counts, [row.dominantResource]: (counts[row.dominantResource] || 0) + 1 }), {}));
  assert.equal(new Set(result.cities.map((row) => row.primary)).size, 6);
  assert.equal(new Set(result.cities.map((row) => row.dominantResource)).size, 10);
  assert.ok(Math.max(...strengthCounts) - Math.min(...strengthCounts) <= 1);
  assert.ok(Math.max(...resourceCounts) - Math.min(...resourceCounts) <= 1);
});
